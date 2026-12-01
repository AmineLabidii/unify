// Supabase Storage: the policies the migrations put on storage.objects, driven the way the Storage
// API does it. An upload is `insert … returning`, a download or signed link is a `select`, and a
// removal is `delete … returning`, so removing a file also needs read access to it. The harness's
// stand-in has Supabase's storage tables, functions and grants.
// Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase({ storage: true });
const { check, done } = createChecks();

const ISI = '00000000-0000-0000-0000-000000000001';
const ENIT = '00000000-0000-0000-0000-000000000002';
await db.exec(`
  insert into universities (id, slug, name) values ('${ISI}', 'isi', 'ISI'), ('${ENIT}', 'enit', 'ENIT');
  insert into user_profiles (id, university_id, role, email) values
    ('student_1', '${ISI}', 'student', 'yasmine@isi.utm.tn'),
    ('student_2', '${ISI}', 'student', 'sami@isi.utm.tn'),
    ('student_3', '${ENIT}', 'student', 'nour@enit.utm.tn'),
    ('admin_1', '${ISI}', 'admin', 'a1@admin.isi.tn'),
    ('admin_2', '${ENIT}', 'admin', 'a2@admin.enit.tn'),
    ('unify_owner', '${ISI}', 'owner', 'owner@unify.tn');
`);
const user = (sub, sql, params) => as('authenticated', { sub }, sql, params);
const value = (r, key) => r.rows?.[0]?.[key];

// The Storage API's operations, as the signed-in person.
const upload = (who, bucket, name) =>
  user(who, 'insert into storage.objects (bucket_id, name, owner_id) values ($1, $2, $3) returning name', [bucket, name, who]);
const opens = async (who, bucket, name) =>
  (await user(who, 'select name from storage.objects where bucket_id = $1 and name = $2', [bucket, name])).rows?.length === 1;
const remove = async (who, bucket, names) =>
  (await user(who, 'delete from storage.objects where bucket_id = $1 and name = any($2) returning name', [bucket, names])).rows?.length ?? 0;
const stored = async (bucket, name) =>
  (await db.query('select 1 from storage.objects where bucket_id = $1 and name = $2', [bucket, name])).rows.length === 1;

// ── Lost-and-found photos ─────────────────────────────────────────────────────
const PHOTOS = 'lost-photos';
let r = await user('student_1', "insert into lost_items (kind, title, place) values ('found', 'Blue water bottle', 'Amphi A') returning id");
const bottle = value(r, 'id');
const photoPath = (time, post = bottle) => `${ISI}/${post}/${time}.jpg`;
const setPhoto = (who, path) => user(who, 'update lost_items set photo_path = $1 where id = $2', [path, bottle]);

const first = photoPath(1764370000000);
r = await upload('student_1', PHOTOS, first);
check('the poster uploads a photo into their post (insert … returning)', !r.error, r.error);
await setPhoto('student_1', first);
check('students at the university open the current photo', (await opens('student_2', PHOTOS, first)) && (await opens('student_1', PHOTOS, first)));
check("so does the university's administration, like everyone there", await opens('admin_1', PHOTOS, first));
check('and the owner, who moderates every university', await opens('unify_owner', PHOTOS, first));
check('nobody at another university does', !(await opens('student_3', PHOTOS, first)) && !(await opens('admin_2', PHOTOS, first)));
r = await upload('student_2', PHOTOS, photoPath(1764370000001));
check("nobody uploads into someone else's post", !!r.error, JSON.stringify(r));
check("nobody deletes someone else's photo", (await remove('student_2', PHOTOS, [first])) === 0 && (await stored(PHOTOS, first)));
check("no university's administration deletes anything", (await remove('admin_2', PHOTOS, [first])) === 0 && (await remove('admin_1', PHOTOS, [first])) === 0);

// The poster replaces the photo: the new one becomes current, then the old file goes.
const second = photoPath(1764380000000);
r = await upload('student_1', PHOTOS, second);
check('the poster uploads a replacement before it is the current photo', !r.error, r.error);
check('other students cannot open the replacement until it is the current photo', !(await opens('student_2', PHOTOS, second)));
await setPhoto('student_1', second);
check('once it is, they can', await opens('student_2', PHOTOS, second));
check('and the old photo is closed to them at once', !(await opens('student_2', PHOTOS, first)));
check('the poster deletes the old file after the switch', (await remove('student_1', PHOTOS, [first])) === 1 && !(await stored(PHOTOS, first)));

// The poster takes the photo down: the post stops pointing at it, then the file goes.
await setPhoto('student_1', null);
check('a photo taken down is closed to other students at once', !(await opens('student_2', PHOTOS, second)));
check('the poster deletes it afterwards', (await remove('student_1', PHOTOS, [second])) === 1);

// The owner takes a photo down with a reason: the post stays, then the file goes.
const third = photoPath(1764390000000);
await upload('student_1', PHOTOS, third);
await setPhoto('student_1', third);
r = await user('admin_1', 'select public.remove_lost_item_photo($1, $2) as path', [bottle, 'Shows a student card']);
check("the university's administration cannot take it down", r.error?.includes('not_found'), r.error);
r = await user('unify_owner', 'select public.remove_lost_item_photo($1, $2) as path', [bottle, 'Shows a student card']);
check('the owner takes the photo down (audited)', value(r, 'path') === third, r.error);
check('nobody but the poster and the owner can open it now', !(await opens('student_2', PHOTOS, third)) && !(await opens('admin_1', PHOTOS, third)));
check('the owner deletes the file afterwards', (await remove('unify_owner', PHOTOS, [third])) === 1 && !(await stored(PHOTOS, third)));

// The owner removes the whole post: the row goes first (audited), then its photo.
const fourth = photoPath(1764400000000);
await upload('student_1', PHOTOS, fourth);
await setPhoto('student_1', fourth);
r = await user('unify_owner', 'select public.remove_lost_item($1, $2)', [bottle, 'Not a real item']);
check('the owner removes the post', !r.error, r.error);
check("the removed post's photo is closed to students", !(await opens('student_2', PHOTOS, fourth)) && !(await opens('student_1', PHOTOS, fourth)));
check('the owner still deletes its photo afterwards', (await remove('unify_owner', PHOTOS, [fourth])) === 1 && !(await stored(PHOTOS, fourth)));

// The poster deletes their own post: the photo first, while the post still exists.
r = await user('student_1', "insert into lost_items (kind, title, place) values ('lost', 'Black umbrella', 'Library') returning id");
const umbrella = value(r, 'id');
const umbrellaPhoto = photoPath(1764410000000, umbrella);
await upload('student_1', PHOTOS, umbrellaPhoto);
await user('student_1', 'update lost_items set photo_path = $1 where id = $2', [umbrellaPhoto, umbrella]);
check('the poster deletes the photo of their own post', (await remove('student_1', PHOTOS, [umbrellaPhoto])) === 1);
r = await user('student_1', 'delete from lost_items where id = $1 returning id', [umbrella]);
check('then the post', r.rows?.length === 1, r.error);
r = await upload('student_1', PHOTOS, `${ISI}/${umbrella}/1764420000000.jpg`);
check('no uploads into a post that no longer exists', !!r.error, JSON.stringify(r));

// ── Study files ──────────────────────────────────────────────────────────────
const FILES = 'resources';
r = await user('student_1', "insert into resource_folders (name, subject, visibility) values ('Algebra notes', 'Algebra', 'public') returning id");
const shared = value(r, 'id');
r = await user('student_1', "insert into resource_folders (name, subject, visibility) values ('My drafts', 'Algebra', 'private') returning id");
const mine = value(r, 'id');
const sharedFile = `${ISI}/${shared}/1764370000000-Chapter 1.pdf`;
const privateFile = `${ISI}/${mine}/1764370000000-Draft.pdf`;

r = await upload('student_1', FILES, sharedFile);
check('the owner uploads into their shared folder', !r.error, r.error);
r = await upload('student_1', FILES, privateFile);
check('and into their private folder', !r.error, r.error);
r = await upload('student_2', FILES, `${ISI}/${shared}/1764370000001-Spam.pdf`);
check("nobody uploads into someone else's folder", !!r.error, JSON.stringify(r));
r = await upload('student_1', FILES, `${ENIT}/${shared}/1764370000002-Wrong.pdf`);
check("nobody uploads under another university's path", !!r.error, JSON.stringify(r));

check('students at the university open files in shared folders', await opens('student_2', FILES, sharedFile));
check('nobody else opens files in a private folder', !(await opens('student_2', FILES, privateFile)) && (await opens('student_1', FILES, privateFile)));
check("the university's administration opens shared files like any member, never a student's private files", (await opens('admin_1', FILES, sharedFile)) && !(await opens('admin_1', FILES, privateFile)));
check('nobody at another university opens anything', !(await opens('student_3', FILES, sharedFile)) && !(await opens('admin_2', FILES, sharedFile)));
check("nobody deletes someone else's files", (await remove('student_2', FILES, [sharedFile])) === 0 && (await remove('admin_1', FILES, [privateFile])) === 0);
check('the owner deletes their own file', (await remove('student_1', FILES, [privateFile])) === 1);

// The owner removes a shared folder: its files go first, while they can still be found, then the
// folder (audited). In the other order the files would be left behind for good.
check("the university's administration deletes none of its files", (await remove('admin_1', FILES, [sharedFile])) === 0);
check('the owner deletes the files of a shared folder', (await remove('unify_owner', FILES, [sharedFile])) === 1 && !(await stored(FILES, sharedFile)));
r = await user('unify_owner', 'select public.remove_resource_folder($1, $2)', [shared, 'Copyrighted book scans']);
check('then removes the folder', !r.error, r.error);
const orphan = `${ISI}/${mine}/1764370000003-Notes.pdf`;
await upload('student_1', FILES, orphan);
await user('student_1', 'delete from resource_folders where id = $1', [mine]);
check('a file whose folder is gone can be opened by nobody', !(await opens('student_1', FILES, orphan)) && !(await opens('admin_1', FILES, orphan)));

done();
