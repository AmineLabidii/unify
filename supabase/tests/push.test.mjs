// Push notifications for club posts: each person manages only their own devices, and only the
// Edge Function (service role) can claim a post and read who should get it, once per post.
// Run: npm run test:db
import { buildMessages, inBatches, newClubPost, unregisteredTokens } from '../functions/notify-club-post/messages.mjs';
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase();
const { check, done } = createChecks();

const ISI = '00000000-0000-0000-0000-000000000001';
const ENIT = '00000000-0000-0000-0000-000000000002';
const ROBOTICS = '00000000-0000-0000-0000-0000000000c1';
const CHESS = '00000000-0000-0000-0000-0000000000c2';
await db.exec(`
  insert into universities (id, slug, name) values ('${ISI}', 'isi', 'ISI'), ('${ENIT}', 'enit', 'ENIT');
  insert into clubs (id, university_id, name) values ('${ROBOTICS}', '${ISI}', 'Robotics Club'), ('${CHESS}', '${ISI}', 'Chess Club');
  insert into user_profiles (id, university_id, role, email, club_id) values
    ('student_1', '${ISI}', 'student', 'yasmine@isi.utm.tn', null),
    ('student_2', '${ISI}', 'student', 'sami@isi.utm.tn', null),
    ('student_3', '${ENIT}', 'student', 'nour@enit.utm.tn', null),
    ('student_4', '${ISI}', 'student', 'ines@isi.utm.tn', null),
    ('club_robotics', '${ISI}', 'club', 'robotics@gmail.com', '${ROBOTICS}'),
    ('admin_1', '${ISI}', 'admin', 'a1@admin.isi.tn', null),
    ('psych_1', '${ISI}', 'psychologist', 'p1@isi.utm.tn', null),
    ('owner_1', '${ISI}', 'owner', 'owner@unify.tn', null);
`);
const user = (sub, sql, params) => as('authenticated', { sub }, sql, params);
const service = (sql, params) => as('service_role', {}, sql, params);
const value = (r, key) => r.rows?.[0]?.[key];

const PHONE_A = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]';
const PHONE_B = 'ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]';
const PHONE_C = 'ExpoPushToken[cccccccccccccccccccccc]';
const PHONE_D = 'ExponentPushToken[dddddddddddddddddddddd]';
const register = 'select register_push_token($1, $2)';

// ── Registering devices ──────────────────────────────────────────────────────
let r = await user('student_1', register, [PHONE_A, 'android']);
check('a student registers their phone', !r.error, r.error);
r = await user('student_1', 'select token, platform from push_tokens');
check('they see it', r.rows?.length === 1 && r.rows[0].token === PHONE_A && r.rows[0].platform === 'android', JSON.stringify(r));
r = await user('student_1', register, [PHONE_A, 'android']);
check('registering the same phone again is fine', !r.error, r.error);
r = await user('student_1', register, ['not-a-token', 'android']);
check('only Expo push tokens are accepted', r.error?.includes('invalid_input'), r.error);
r = await user('student_1', register, [PHONE_B, 'windows']);
check('only iOS and Android', r.error?.includes('invalid_input'), r.error);
for (const who of ['club_robotics', 'admin_1', 'psych_1', 'owner_1']) {
  r = await user(who, register, [PHONE_D, 'ios']);
  check(`${who.split('_')[0]} accounts get no club-post pushes`, r.error?.includes('not_allowed'), r.error);
}
r = await as('anon', {}, register, [PHONE_D, 'ios']);
check('signed-out visitors cannot register', /permission denied|not_allowed/.test(r.error ?? ''), r.error);

r = await user('student_2', 'select count(*)::int as n from push_tokens');
check("nobody sees someone else's devices", value(r, 'n') === 0, JSON.stringify(r));
r = await user('student_2', 'insert into push_tokens (token, user_id, platform) values ($1, $2, $3)', [PHONE_B, 'student_1', 'ios']);
check('devices are added only through register_push_token', r.error?.includes('permission denied'), r.error);
r = await user('student_2', 'delete from push_tokens returning token');
check("nobody can remove someone else's devices", r.rows?.length === 0, JSON.stringify(r));
r = await user('student_2', 'select unregister_push_token($1)', [PHONE_A]);
r = await db.query('select user_id from push_tokens where token = $1', [PHONE_A]);
check("unregistering someone else's token does nothing", value(r, 'user_id') === 'student_1', JSON.stringify(r.rows));

// The same phone, now signed in as someone else.
r = await user('student_2', register, [PHONE_A, 'android']);
r = await db.query('select user_id from push_tokens where token = $1', [PHONE_A]);
check('a phone that changes hands moves to the new account', value(r, 'user_id') === 'student_2', JSON.stringify(r.rows));
r = await user('student_1', 'select count(*)::int as n from push_tokens');
check('the previous account no longer sees it', value(r, 'n') === 0, JSON.stringify(r));
r = await user('student_2', 'select unregister_push_token($1)', [PHONE_A]);
r = await db.query('select count(*)::int as n from push_tokens where token = $1', [PHONE_A]);
check('a student switches their phone off', value(r, 'n') === 0, JSON.stringify(r.rows));

// ── Claiming a club post (the Edge Function) ─────────────────────────────────
await user('student_1', register, [PHONE_A, 'android']);
await user('student_2', register, [PHONE_B, 'ios']);
await user('student_4', register, [PHONE_C, 'ios']);
await db.exec(`
  insert into club_follows (student_id, club_id) values ('student_1', '${ROBOTICS}'), ('student_4', '${ROBOTICS}'), ('student_3', '${ROBOTICS}');
  insert into push_tokens (token, user_id, platform) values ('${PHONE_D}', 'student_3', 'android');
`);
const post = async (fields) => {
  const { rows } = await db.query(
    `insert into announcements (university_id, stream, club_id, author_id, title, body, category, flag, status, hidden_at, created_at)
     values ($1, $2, $3, $4, $5, 'Details inside.', $6, $7, $8, $9, coalesce($10, now())) returning id`,
    [ISI, fields.stream ?? 'club', fields.stream === 'admin' ? null : (fields.club ?? ROBOTICS), fields.author ?? 'club_robotics',
     fields.title ?? 'Robotics hackathon', fields.stream === 'admin' ? null : 'hackathon', fields.stream === 'admin' ? 'info' : null,
     fields.hidden ? 'hidden' : 'published', fields.hidden ? new Date().toISOString() : null, fields.createdAt ?? null],
  );
  return rows[0].id;
};
const claim = 'select claim_club_post_push($1) as p';

const hackathon = await post({});
for (const who of ['student_1', 'club_robotics', 'admin_1', 'owner_1']) {
  r = await user(who, claim, [hackathon]);
  check(`${who.split('_')[0]} accounts cannot claim a post or read who follows`, r.error?.includes('permission denied'), r.error);
}
await db.exec("update user_profiles set status = 'suspended' where id = 'student_4'");
r = await service(claim, [hackathon]);
let push = value(r, 'p');
check('the function claims a new club post', push?.post === hackathon && push.club === 'Robotics Club' && push.title === 'Robotics hackathon', r.error ?? JSON.stringify(push));
check('it goes to the followers who registered a phone', JSON.stringify(push?.tokens) === JSON.stringify([PHONE_A]), JSON.stringify(push?.tokens));
check('not to students who don\'t follow the club', !push?.tokens?.includes(PHONE_B), JSON.stringify(push?.tokens));
check('not to paused accounts', !push?.tokens?.includes(PHONE_C), JSON.stringify(push?.tokens));
check('not to anyone at another university', !push?.tokens?.includes(PHONE_D), JSON.stringify(push?.tokens));
r = await service(claim, [hackathon]);
check('a post is pushed once, even if the webhook calls again', value(r, 'p') === null, JSON.stringify(r));

r = await service(claim, [await post({ stream: 'admin', author: 'admin_1', title: 'Library hours' })]);
check('administration posts are not pushed', value(r, 'p') === null, JSON.stringify(r));
r = await service(claim, [await post({ hidden: true, title: 'Hidden at once' })]);
check('hidden posts are not pushed', value(r, 'p') === null, JSON.stringify(r));
r = await service(claim, [await post({ title: 'An old post', createdAt: new Date(Date.now() - 3 * 86400e3).toISOString() })]);
check('old posts are not pushed', value(r, 'p') === null, JSON.stringify(r));
r = await service(claim, [await post({ club: CHESS, title: 'Chess night' })]);
check("a club nobody follows reaches nobody", JSON.stringify(value(r, 'p')?.tokens) === '[]', JSON.stringify(r));

// ── Forgetting tokens Expo no longer knows ───────────────────────────────────
r = await user('student_1', 'select forget_push_tokens($1)', [[PHONE_B]]);
check('people cannot drop other devices through the function', r.error?.includes('permission denied'), r.error);
r = await service('select forget_push_tokens($1) as n', [[PHONE_A, 'ExponentPushToken[unknown]']]);
check('the function drops unregistered tokens', value(r, 'n') === 1, JSON.stringify(r));
r = await db.query('select count(*)::int as n from push_tokens where token = $1', [PHONE_A]);
check('that phone gets nothing more', value(r, 'n') === 0, JSON.stringify(r.rows));

// ── Accounts going away ──────────────────────────────────────────────────────
await db.exec("delete from user_profiles where id = 'student_2'");
r = await db.query('select count(*)::int as n from push_tokens where token = $1', [PHONE_B]);
check('a deleted account takes its devices with it', value(r, 'n') === 0, JSON.stringify(r.rows));

// ── The Edge Function's messages (pure code shared with Deno) ────────────────
const webhook = (record, extra = {}) => ({ type: 'INSERT', table: 'announcements', schema: 'public', record, old_record: null, ...extra });
check('the function reacts to a new club post', newClubPost(webhook({ id: 'p1', stream: 'club', status: 'published' }))?.id === 'p1');
check('and ignores administration posts', newClubPost(webhook({ id: 'p2', stream: 'admin', status: 'published' })) === null);
check('and edits', newClubPost(webhook({ id: 'p3', stream: 'club', status: 'published' }, { type: 'UPDATE' })) === null);
check('and other tables', newClubPost({ ...webhook({ id: 'p4', stream: 'club', status: 'published' }), table: 'lost_items' }) === null);
check('and junk', newClubPost('hello') === null && newClubPost(null) === null);
const messages = buildMessages({ post: 'p1', title: 'Robotics hackathon', club: 'Robotics Club', tokens: [PHONE_A, PHONE_B] });
check('one message per phone: the club as the title, the post as the body',
  messages.length === 2 && messages[0].to === PHONE_A && messages[0].title === 'Robotics Club' && messages[0].body === 'Robotics hackathon');
check('tapping it opens the post', messages[0].data.url === '/announcements/p1' && messages[0].data.kind === 'club-post' && messages[0].channelId === 'club-posts');
const many = Array.from({ length: 250 }, (_, i) => i);
check('Expo gets at most 100 messages at a time', JSON.stringify(inBatches(many).map((b) => b.length)) === '[100,100,50]');
const tickets = { data: [{ status: 'ok', id: 't1' }, { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } }] };
check('phones Expo no longer knows are forgotten', JSON.stringify(unregisteredTokens(messages, tickets)) === JSON.stringify([PHONE_B]));
check('a reply without tickets forgets nothing', unregisteredTokens(messages, { errors: [{ code: 'PUSH_TOO_MANY_EXPERIENCE_IDS' }] }).length === 0);

done();
