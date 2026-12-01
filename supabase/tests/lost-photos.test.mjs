// Lost-and-found photos: the poster sets the photo of their own post only, a file is readable
// only while it is the current photo of a post you can see, and the owner takes photos down with a
// reason on the audit trail. (Storage's own policies run only on Supabase; these check the
// column and the functions those policies call.) Run: npm run test:db
import { createChecks, createDatabase } from './harness.mjs';

const { db, as } = await createDatabase();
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
    ('owner_1', '${ISI}', 'owner', 'owner@unify.tn');
`);
const user = (sub, sql, params) => as('authenticated', { sub }, sql, params);
const value = (r, key) => r.rows?.[0]?.[key];

let r = await user('student_1', "insert into lost_items (kind, title, place) values ('found', 'Blue water bottle', 'Amphi A') returning id");
const bottle = value(r, 'id');
check('a student posts a found item', !!bottle, r.error);
const photo = `${ISI}/${bottle}/1764370000000.jpg`;
const setPhoto = (who, path, id = bottle) => user(who, 'update lost_items set photo_path = $1 where id = $2 returning photo_path', [path, id]);

// ── Setting the photo ────────────────────────────────────────────────────────
r = await setPhoto('student_1', photo);
check('the poster adds a photo to their post', value(r, 'photo_path') === photo, r.error);
r = await setPhoto('student_1', `${ISI}/${'0'.repeat(8)}-0000-0000-0000-${'0'.repeat(12)}/1764370000000.jpg`);
check("a path in another post's folder is refused", r.error?.includes('lost_items_photo_path'), r.error);
r = await setPhoto('student_1', `${ENIT}/${bottle}/1764370000000.jpg`);
check("a path in another university's folder is refused", r.error?.includes('lost_items_photo_path'), r.error);
r = await setPhoto('student_1', `${ISI}/${bottle}/photo.png`);
check('only <time>.jpg names are accepted', r.error?.includes('lost_items_photo_path'), r.error);
r = await setPhoto('student_2', null);
check("nobody changes the photo of someone else's post", r.rows?.length === 0, JSON.stringify(r));
r = await db.query('select photo_path from lost_items where id = $1', [bottle]);
check('so it is still there', value(r, 'photo_path') === photo, JSON.stringify(r.rows));

// ── Who may see the file ─────────────────────────────────────────────────────
const sees = async (who, path = photo) => value(await user(who, 'select app.can_see_lost_photo($1) as ok', [path]), 'ok');
check('the poster sees the photo', (await sees('student_1')) === true);
check('so does another student at the university', (await sees('student_2')) === true);
check("and the university's administration, like everyone there", (await sees('admin_1')) === true);
check('a student at another university does not', (await sees('student_3')) === false);
check('an admin at another university does not', (await sees('admin_2')) === false);
r = await as('anon', {}, 'select app.can_see_lost_photo($1) as ok', [photo]);
check('signed-out visitors do not', r.error?.includes('permission denied') || value(r, 'ok') === false, JSON.stringify(r));
check('a file that is not the current photo is seen by nobody', (await sees('student_1', `${ISI}/${bottle}/1764360000000.jpg`)) === false);

const owns = async (who) => value(await user(who, 'select app.owns_lost_item($1) as ok', [bottle]), 'ok');
check('only the poster may add or delete files in the post folder', (await owns('student_1')) === true && (await owns('student_2')) === false && (await owns('admin_1')) === false);

await user('student_1', "update lost_items set status = 'resolved', resolved_at = now() where id = $1", [bottle]);
check('once resolved, other students no longer see the photo', (await sees('student_2')) === false);
check('the poster still does; the administration no longer does (the owner moderates)', (await sees('student_1')) === true && (await sees('admin_1')) === false);
await user('student_1', "update lost_items set status = 'open', resolved_at = null where id = $1", [bottle]);

await db.exec("update user_profiles set status = 'suspended' where id = 'student_2'");
check('a paused account sees nothing', (await sees('student_2')) === false);
await db.exec("update user_profiles set status = 'active' where id = 'student_2'");

// ── The owner takes a photo down ─────────────────────────────────────────────
const removePhoto = 'select remove_lost_item_photo($1, $2) as path';
r = await user('student_2', removePhoto, [bottle, 'Not appropriate']);
check('students cannot take photos down', r.error?.includes('not_found'), r.error);
r = await user('admin_1', removePhoto, [bottle, 'Not appropriate']);
check("the university's administration cannot either", r.error?.includes('not_found'), r.error);
r = await user('admin_2', removePhoto, [bottle, 'Not appropriate']);
check('nor can another university\'s administration', r.error?.includes('not_found'), r.error);
r = await user('owner_1', removePhoto, [bottle, '  ']);
check('a reason is required', r.error?.includes('note_required'), r.error);
r = await user('owner_1', removePhoto, [bottle, 'Shows a student ID number']);
check('the owner takes the photo down and gets its path to delete the file', value(r, 'path') === photo, r.error);
r = await db.query('select photo_path, title from lost_items where id = $1', [bottle]);
check('the post stays, without the photo', value(r, 'photo_path') === null && value(r, 'title') === 'Blue water bottle', JSON.stringify(r.rows));
check('nobody can read the old file any more, before it is even deleted',
  (await sees('student_1')) === false && (await sees('student_2')) === false && (await sees('admin_1')) === false);
r = await user('owner_1', "select details from audit_events where action = 'lost_item.photo_removed'");
check('the removal and its reason are on the audit trail',
  r.rows?.length === 1 && r.rows[0].details.reason === 'Shows a student ID number' && r.rows[0].details.title === 'Blue water bottle', JSON.stringify(r));
r = await user('owner_1', removePhoto, [bottle, 'Again']);
check('a post without a photo has nothing to take down', r.error?.includes('not_found'), r.error);

done();
