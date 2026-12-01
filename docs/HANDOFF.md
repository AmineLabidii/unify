# Handoff: read this first

This file is how work on Unify continues across sessions and people. Update it at the end of
every milestone: status, decisions, gotchas, next steps.

## Status

| Milestone | State |
|---|---|
| 1. Skeleton (Expo on web + phone, Clerk login, role routing, i18n/RTL shell, design system, five tabs) | **Built, waiting for the owner's approval.** Verified on the web in a real browser. Not yet run against real Clerk/Supabase keys or on a phone in Expo Go. |
| 2. Trust layer | **Built** (the owner said to keep going). Not yet run against real keys. See "Milestone 2 progress" below. |
| 3. Health core | **Built** (the owner said to keep going until the session limit). Verified in the dev preview and with 106 database tests; not yet run against real keys. See "Milestone 3 progress" below. |
| 4. Other tabs on the real backend | **Built** and checked in the dev preview: Announcements (two streams, clubs, following, moderation, admin news), Campus (lost and found, maintenance reports), Study (shared and private folders, study groups, focus timer). 264 database tests pass. Not yet run against real keys. |
| 5. Finish (a11y pass, full AR/FR, seed data, README, handover) | **Done as far as a cloud session can go** (2026-11-29), plus the owner's additions: offline cache, focus-timer notification, club-post pushes, lost-and-found photos. Left: the real-key run, a phone check, a native speaker's read. See "Next steps". |

**Working rule:** the brief says to stop for approval after each milestone, but the owner has
since said to keep working without stopping, until the session's limit. Commit and push after
every finished step, and keep "Next steps" below current in the same commit (tick what's done,
add what you found), so the next session can start from wherever you stop. Ask the owner for
environment values only when a step needs them. When something is ambiguous, make the
reasonable choice, state it, and continue.

**Pushing:** the Claude GitHub app on the owner's account must have access to
`AmineLabidii/unify` (GitHub → Settings → Applications → Installed GitHub Apps → Claude →
Configure → Repository access), and the Claude session needs GitHub connected (claude.ai →
Settings → Connectors). Without it, the git proxy answers 403 ("not in this session's authorized
repository set"); then make a bundle (`git bundle create unify.bundle main`) and send it to the
owner with the push commands.

**Package installs:** if `npm install` fails with `ENOTFOUND registry.npmjs.org`, that session's
account has package installs switched off, so nothing can be type-checked, tested against the
database or opened in a browser. Only `check:i18n` and `check:contrast` run without packages. Do
only work those two can check, and leave the rest for a session that can install.

## Next steps (in order)

Work top to bottom. Each item says where to look.

**Where things stand (2026-11-29):** everything a cloud session can do is done and pushed. What's
left needs the owner: (1) apply the migrations and walk SETUP steps 1–8, 11 and 12 with the real
keys (this workspace can't reach Supabase, Clerk or Expo); (2) the end-to-end run below, on a
phone with a `preview` build; (3) VoiceOver/TalkBack, the largest text size and Reduce Motion on
that phone; (4) a native speaker reads every screen in French and Arabic. A next session can help
with (1) and (2) if it is linked to the owner's computer, or by walking the owner through them.

1. **Study polish** (found in the screenshot review on 2026-11-28, `src/app/(student)/study/`):
   - [x] `folder/[id].tsx`: the folder name shows twice (header and page title). Keep the page title; give the header the section name (`study.resources.title`).
   - [x] `components/study/StudyRows.tsx` → `FileRow`: Open / Download / Delete wrap onto two lines at 390 px, and Delete is green. Make Delete a red icon button at the end of the file's name row; keep Open and Download on one line.
   - [x] `folder/[id].tsx`: "Delete this folder" is a green ghost button. Make it red (destructive), still quiet.
   - [x] `groups/new.tsx`: the third "How you meet" segment ("In person and online") is cut off on phones. Give it a `shortLabel` ("Both", "Les deux", "كلاهما").
   - [x] `index.tsx` focus card: "25 min focus, 5 min break" wraps beside the button on phones. Put the button under the text on narrow screens.
   - [x] `index.tsx` → `GroupCard`: a full group the student hasn't joined shows a faded Join button. Hide it; the "Full" tag already says so.
   - [x] `FolderRow`: the tags and the "course, date" line wrap differently from row to row. Keep the tags on one line and "course, date" on its own line.
   - [x] `focus.tsx`: in round 1 the four round tiles look identical. Outline the current round's tile.
2. [x] **Back button on deep links.** Opening a form directly (for example `/study/folder/new`) shows no back arrow, because the stack has nothing under it. Export the stack's anchor from every layout whose first screen is a list: `(student)/home`, `health`, `study`, `campus`, `announcements`; `admin/applications`, `people`, `news`, `reports`; `care/people`, `care/settings`; `club`. Expo Router 58 reads it in `node_modules/expo-router/build/layoutAnchor.js`; check there whether the key is `unstable_settings.initialRouteName` or `anchor`. Done with `unstable_settings = { anchor: 'index' }` (Expo Router 58 warns on `initialRouteName`).
3. [x] Re-run the Study screenshots (phone and desktop, light and dark, English and Arabic) and fix what they show.
4. [x] **Milestone 4 wrap-up:** the list in "Milestone 4 progress", README status, DESIGN.md notes for posts, campus rows, Study and destructive actions.
5. **Milestone 5 (Finish):**
   - [x] **The plurals fix, checked in a browser** (2026-11-29). Every counted word listed here reads right in English, French and Arabic (Rule steppers at 0, 1, 2 and 11 days, focus steppers, group sizes 2 to 50, group cards, chart labels, the owner's counts; the owner's Universities now has preview data). The check turned up five more things, all fixed: (1) the switches were broken in Arabic on the web (see Gotchas, "react-native-web needs `dir` on a view"); (2) French and Arabic printed 12-hour times ("09:30 PM", "09:30 م"), now 24-hour everywhere (decision 30); (3) six places joined a label and a value with `": "` in code, and six joined parts with `", "`, so French lost its space before the colon and Arabic got a Latin comma; they now use `common.labelValue` and `common.listSeparator` (decision 31); (4) French has a no-break space before `: ? ! ;` and inside guillemets, so the mark never wraps alone; (5) the Rule's condition lines read "Mood: low or lower, …" (the French "Humeur bas" didn't agree, and Arabic doubled its noun, "النوم نوم متقطع"). The axe scan is clean for every role in Arabic, and for student, psychologist and owner in all three languages.
   - [x] Accessibility pass, automated part: `scripts/a11y-scan.py` (axe-core, WCAG 2.2 A and AA) is clean for every screen of every role, and nothing overflows at 320 px in English, French or Arabic. See "Accessibility" below.
   - [ ] Accessibility pass, by hand: VoiceOver and TalkBack on a real phone (reading order, the adjustable steppers, the check-in), the largest OS text size, and Reduce Motion. Needs a device; do it with the real-key run.
   - [ ] On the same phone, check Arabic plurals: a club with 2 followers says "متابعان", and the Rule tab says "14 يومًا". Hermes has no `Intl.PluralRules`, so `src/i18n/plural-rules.js` fills it in (decision 29); it hasn't run on a device yet.
   - [x] French and Arabic, structural: `npm run check:i18n` (every key, every `{{variable}}`, the plural forms of each language, every `$t()` nesting, and the phone plural rules against Node's) passes for 1,015 strings; the axe scan and the 320 px check pass in Arabic and French.
   - [x] Counted words agree in all three languages (2026-11-28): Arabic uses CLDR's forms (يوم واحد، يومين، 5 أيام، 14 يومًا) for days, minutes, rounds, people, check-ins, admins and students, and English and French say "1 check-in", "1 day", "0 jour". See decision 28 and "Gotchas".
   - [ ] French and Arabic, by a native speaker: read every screen once in each language. Ask the owner, who can read both.
   - [x] Demo seed: `supabase/seed/demo.sql` and `remove-demo.sql` (25 checks in `supabase/tests/seed.test.mjs`), documented in SETUP step 11. No shared folders are seeded, because files need real Storage objects; add some by hand in a demo.
   - [x] Admin moderation: Reports tab → Moderation → **Lost and found** and **Shared folders**, each with Remove and a required reason (audited). Removing a shared folder also deletes its files (new Storage rule "Admins delete files at their university" in the study migration).
   - [x] The anonymous campus-trends card: **the owner said no** (2026-11-28): admins never see health numbers, not even anonymous ones. Not built.
   - [x] **Removed what was left of the campus trends** (2026-11-29). `20261202000100_no_campus_trends.sql` drops `campus_wellbeing()`, the `care_settings.share_aggregates` switch and that parameter of `update_care_service()` (now five arguments). `health.test.mjs` proves it, and more: it reads the database catalog for every function a signed-in person can call that reads a health table (directly or through another function), calls each one as an admin and as the owner with the ids of a real case, offer and time, and expects a refusal. A function added later is swept too (tried with a leaky probe: it fails). Service details lost the switch, and `care.service.aggregates*` left all three locale files. **Owner:** apply the new migration like the others (SETUP step 4).
   - [x] **The audit log names every action** (2026-11-29, found while removing the trends). Ten actions from milestones 3 and 4 (posts published, edited, deleted, hidden and restored, club details, lost-and-found and shared-folder removals, report status, the psychologists' rule) showed their raw database names. They have labels in all three languages and icons; a report row shows "Sent → Being fixed" (Arabic "←"), and posts and lost items show their title. New test `audit-labels.test.mjs` reads every action the current functions write and fails when one has no label. The admin preview now has sample audit events.
   - [x] Server-side admin two-step check, behind a switch that starts off (`20261201000100_admin_second_factor.sql`, 11 checks): with `app_settings.require_admin_second_factor` on, an admin or owner whose token has no verified second factor (`fva[1] < 0`) gets no role, so no admin powers anywhere. Two-step setup now ends with a sign-out, so the next session passes the code. **To do with real keys:** decode an admin token, confirm `"fva": [n, m]` with `m >= 0` after signing in with a code, then turn the switch on (SETUP step 8).
   - [x] Builds: icons and splash are set in `app.json`; `eas.json` has `preview` (internal APK) and `production` profiles; the audio plugin asks for no microphone and no background audio; `npm run export:web` passes. To build: `npx eas-cli login`, `npx eas-cli init`, set the `EXPO_PUBLIC_*` values with `eas env:create` for each environment, then `npx eas-cli build --profile preview`.
   - [x] A notification when a focus session ends while the app is in the background (2026-11-29; see step 6 and decision 32).
   - [ ] **End-to-end with real keys** (needs the owner's public values; secret keys go into their local `.env` and Supabase secrets, never into chat): sign-up → approval → invitation → check-in → sharing → flag → outreach → booking; a club posts an event, a student follows and sees it on Home and gets the push; a file upload and download; a lost-and-found photo from the camera; airplane mode opens Home and News; the focus timer's notification with the app in the background; signing out unlinks the phone and deletes the device cache.
   - [x] README and handover docs (this file, NEXT_SESSION, SETUP) are current as of 2026-11-28.
6. **While waiting for the owner** (keys, a phone, decisions), in this order:
   - [ ] Ask the owner for the public values (Clerk publishable key, Supabase URL and anon key, the university's email domains) and walk them through SETUP steps 1–8, 11 and 12; then do the end-to-end run in step 5 above. (2026-11-29: not asked yet, because this cloud workspace can't reach Supabase, Clerk or Expo, so the run can't happen from here. Do it from a session linked to the owner's computer, or have the owner run it with SETUP open.)
   - [x] **End-of-session notification for the focus timer** (2026-11-29). `src/lib/focusAlert.native.ts` asks for permission once, the first time a timer starts, schedules one local notification at the part's end time ("Focus timer: Nice work. Time for a break.") and cancels it on pause, reset, skip, finish or closing the timer; once the student is back, a notice already shown is cleared too. The web file is a no-op (expo-notifications can't schedule there, and nothing of it reaches the web bundle). Android gets a notification icon (`npm run icons` → `assets/images/notification-icon.png`) and the `expo-notifications` plugin in `app.json`. Checked: Android and web bundles build; the web timer runs without errors; the scheduling logic was run in Node against a mock (asks once, a pause during the prompt still cancels, quiet channel when the end sound is off). **Still to check on a phone** (Expo Go runs local notifications): the prompt on Android 13+ and iOS, the notice arriving with the app in the background, and no duplicate while the timer is open.
   - [x] **Keep the last data on the device** (2026-11-29; decision 33). Home, News, Campus and Study open offline with the last data; health, care, admin and account data are never written to storage, and neither are queued mutations. Checked in the browser: after visiting every student tab, Health and trends, storage holds only the allowed queries and no health data (the word "mood" never appears); a planted save is restored into the screens; a save that belongs to someone else is discarded unread; offline, the strip appears, News keeps its list, an unvisited screen waits and loads when the connection returns. Android and web bundles build. **Still to check on a phone:** open the app in airplane mode after using it (Clerk's resource cache + the restore), and that signing out deletes the save.
   - [x] **Push notifications when a followed club posts** (2026-11-29; decision 34). Migration `20261203000100_club_push.sql` (`push_tokens`, `register_push_token`, `unregister_push_token`, and for the Edge Function only `claim_club_post_push` and `forget_push_tokens`), 45 checks in `push.test.mjs` (own devices only, staff can't register, a phone that changes hands moves, each post pushed once, only to active followers at the same university, admin/hidden/old posts never, plus the function's message logic). Edge Function `supabase/functions/notify-club-post` (webhook on new posts, Expo in batches of 100, forgets unregistered phones). App: `src/lib/push.native.ts` (web: `push.ts`, a no-op); permission is asked after the first follow; Settings → Notifications → Club posts (students); a tapped notification opens the post; signing out unlinks the phone (`beforeSignOut` in the auth facade). Checked: Android and web bundles build, the web follow flow and Settings show no errors, and the phone logic ran in Node against mocks (asks once, a "no" is kept, off unlinks, sign-out forgets). **Owner:** SETUP step 12 (EAS project, FCM and APNs, deploy the function, the webhook with its secret), then try it on a `preview` build.
   - [x] **Lost-and-found photos, with moderation** (2026-11-29; decision 35). Migration `20261204000100_lost_photos.sql` (`lost_items.photo_path`, the private `lost-photos` bucket, `remove_lost_item_photo`), 27 checks in `lost-photos.test.mjs`. One optional photo per post: taken or chosen (`expo-image-picker`), shrunk to 1600 px and re-encoded as JPEG on the device (`expo-image-manipulator`; this drops EXIF, including GPS), uploaded, shown through signed links. The photo is the row's tile, leads the post page, and the poster can change or remove it; admins get "Remove photo" with a required reason (audited) next to "Remove post". Checked in the browser: a 3000×2250 JPEG with GPS data becomes 1600×1200 with no EXIF, posts and lists; admin removal needs a reason and takes the photo off; axe is clean for student and admin in English and Arabic. **Still to check with real keys:** an upload from a phone (camera and library) and a signed link.

7. **The real-key run, with the owner (2026-11-30).** The owner chose INSAT (`insat.ucar.tn`) as the first university, no daily limit on club pushes, and an iPhone for the phone checks. Claude drives the Clerk and Supabase dashboards in the Claude app's browser pane on the owner's laptop (the owner signs in; Claude never types a password, key or token there).
   - [x] **Edge Functions read Supabase's new API keys.** Projects made since late 2025 only have publishable and secret keys, which Edge Functions receive as JSON objects of named keys (`SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEYS`). `send-invitation` and `notify-club-post` read only the legacy `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY`, so on the owner's project they would have crashed. `supabase/functions/_shared/keys.mjs` reads both kinds (new first); the push function trusts the shared header or one of the project's secret keys (on `apikey`, or as a Bearer token). 24 checks in `function-keys.test.mjs`; both functions type-check with Deno (`npx deno check`).
   - [x] **Explicit grants** (`20261205000100_explicit_grants.sql`). Since 30 May 2026 new Supabase projects grant nothing in `public` to anon, authenticated or service_role automatically (existing projects' new tables since 30 October 2026). The migrations relied on the old defaults, so the owner's project would have answered "permission denied for table user_profiles" to every screen, and `db:seed` would have failed too. The migration grants exactly what the old defaults left after the earlier revokes. The test database now has the new defaults (and is stricter than Supabase: PUBLIC can't execute new functions in `public` either), and `grants.test.mjs` builds the database both ways and compares every table, column and function privilege of the three roles (identical), checks that no health table opens and nobody but the server can TRUNCATE, and runs `db:seed` and `owner:invite`'s statements with the secret key. Without the new migration, 5 foundation checks fail with "permission denied".
   - [x] **Storage, tested for the first time** (`storage.test.mjs`, 36 checks). The harness can now add a stand-in for Supabase Storage (`createDatabase({ storage: true })`: its tables, `foldername()`, grants), so the migrations' Storage blocks run and the test drives them the way the Storage API does (upload = `insert … returning`, open = `select`, remove = `delete … returning`). It found that a lost-and-found photo upload would fail on a real project ("new row violates row-level security policy": a new file isn't anyone's current photo, so nobody could read it back), and that replaced or removed photos, and an admin's removed folders, would stay in Storage forever. Fixed with two read rules (`20261205000200_storage_read_rules.sql`, decision 35) and by deleting a removed folder's files before the folder (`useDeleteFolder` in `src/lib/study.ts`).
   - [x] **Scripts and keys:** `db:seed` and `owner:invite` take `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY`, refuse a publishable key, and say which SETUP step fixes an error (`scripts/lib/service-client.mjs`); the app takes `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `EXPO_PUBLIC_SUPABASE_ANON_KEY`; `.env.example` says to leave `EXPO_PUBLIC_DEV_PREVIEW_ROLE` empty for the real backend.
   - [x] **Passwords: 15 characters.** New Clerk apps require 15 (NIST's minimum for a password used alone), but the app checked 8 and told people "Use at least 8 characters" when Clerk refused a 10-character one. `PASSWORD_MIN_LENGTH` in `src/lib/auth/errors.ts` (sign-up and accepting an invitation) and the hint and errors in all three languages now say 15. If the Clerk setting changes, change both.
   - [x] **Clerk app `mature-horse-3415`** (the owner's account; the earlier keys belonged to an app outside it), configured in the dashboard: email sign-up with a 6-digit code (already on), passwords (15 characters, breached passwords refused), **Multi-factor → Authenticator application and Backup codes on** (Clerk marks both "Pro": free in development, a production instance needs a paid plan; see Open questions), **Sessions → Customize session token** `{"email": "{{user.primary_email_address}}"}`, and **Integrations → Supabase** on. Clerk's "Device Trust" (an email code on a new device) is on by default; the app's sign-in handles it.
   - [x] **The owner's live project, as of 2026-11-30 evening.** Supabase trusts Clerk (third-party auth; Supabase's own sign-ups are off). Every migration up to `20261206000100` is applied through the SQL editor and recorded in the CLI's migration history (`npm run db:bundle`). INSAT is seeded, and the demo data and the four test accounts are loaded. Checked in the SQL editor: a signed-in user reads profiles, anon reads no health table, every table has RLS. The owner's own INSAT address is the **owner** account (he set the role himself in the SQL editor; checked: owner, active). Opening the console asks him to set up two-step sign-in first.
   - [ ] Deploy `send-invitation` and `notify-club-post` with their secrets (the owner runs the CLI on his laptop: SETUP step 7), then add the club-post webhook (SETUP step 12). Until then, the console can't email invitations (`npm run invite` on the laptop can).
   - [ ] The web run with real accounts: the owner's console (two-step setup, Universities), then each of the four test accounts (SETUP step 11), and the flows in step 5's end-to-end item.
   - [ ] The iPhone checks (step 5's accessibility and plural items), in Expo Go if it supports SDK 58, otherwise in a development build (needs an Apple Developer account).

8. **The owner's requests of 2026-11-30 (evening)**: psychologists next to student, club and administration; a more beautiful, interactive UX; four test accounts.
   - [x] **Psychologists can apply** (`20261206000100_psychologist_applications.sql`). "Create an account" now offers Student, Club, Administration and **Psychologist**. A psychologist's application takes any email address (counsellors often work for a partner centre), requires credentials (registration or licence number and diploma, at least 10 characters, checked in the app and the database), finds duplicates by email rather than centre name, and its approval creates a psychologist invitation in the applicant's name. The admin review screen warns that an approved psychologist sees the students who share their check-ins. Admins can still invite psychologists directly. 18 checks in `psychologist-applications.test.mjs`. This replaces decision 7's "nobody applies" for psychologists.
   - [x] **Four test accounts** (`supabase/seed/test-accounts.sql`, after `demo.sql`): `unify.{student,club,admin,psychologist}+clerk_test@example.org` at Demo University. example.org is a student domain, so all four use the normal sign-up form with code 424242; invitations turn three of them into the Test Club account, an admin and a psychologist at first sign-in. Idempotent; 11 checks in `test-accounts.test.mjs` (including that the psychologist sees the demo's flagged students and the admin can't). SETUP step 11 lists them.
   - [x] **A more beautiful, interactive UX** (2026-11-30, DESIGN.md → Components). The welcome mosaic assembles tile by tile along the diagonals on the gentle spring (once per app session, so wide screens don't replay it beside every sign-in step; Reduce Motion shows it finished): the app's one orchestrated moment. The segmented control's white thumb now springs in under the new option while the old one fades. Loading is a skeleton in the shape of what's coming (rows with a tile and two bars, or a title and lines; only the shapes breathe, still under Reduce Motion, one "Loading" for screen readers) on 33 screens that had a lone spinner. Empty lists on 16 screens show a small cluster of mosaic tiles with the list's icon above the sentence. On the web, buttons, rows, chips and options get hover states; a button whose icon changes (Copy → Copied) pops the new icon in. The main lists (the five student tabs, the staff lists, the club studio, Chats) refresh when pulled down on iOS and Android. axe passes for signed-out, student (English and Arabic), psychologist, admin and club.
   - [x] **Found while doing it: on the web, old classes stuck to elements** (fixed for every component; `npm run check:styles`, which `typecheck` now runs). After picking a day on the trends calendar, every day picked before kept its ring; the segmented control's newly chosen label stayed grey (in every segmented control, from before today's changes); a text field's style array grew by one entry per keystroke (6 → 25 after typing an email address; it now stays at 2). Cause: NativeWind's web runtime adds the element's classes to its style array in place, and the React Compiler keeps that array between renders, so the classes from earlier renders never left. `Text`, `Surface`, `TextField`, the calendar day, the week tile and the rail item now pass one style object. See Gotchas.

9. **The owner's request of 2026-12-01: the owner runs the app, the administration posts and fixes** (decision 36).
   - [x] Migration `20261207000100_owner_runs_the_app.sql`: `app.can_manage` is the owner's alone, so applications, invitations, moderation (posts, lost and found, photos, shared folders) and their Storage rules follow; people (`set_account_status`, other people's profiles) and the audit trail are the owner's; `invite_psychologist(email, name, university)` is the owner's; the owner reads every lost-and-found board and every shared folder (never a private one) to moderate; the administration reads its own news stream, hidden posts included, and still moves maintenance reports along. 567 database checks pass (27 new; the checks where an admin used to decide now prove the administration is refused and the owner isn't).
   - [x] Console: the owner's tabs are Applications (each with its university), Moderation (Posts, Lost and found, Shared folders), People (inviting a psychologist asks which university), Universities and Audit log; the administration's are News (Post news, then its own news) and Reports. Each stack checks its role, and the console opens on the role's home (`ROLE_HOME`). The owner preview has three sample applications. Texts say "the Unify team" where people read "an administrator" (applying, account status, two-step), in English, French and Arabic; "Admin" became "Administration".
   - [x] Checked: typecheck, test:db, contrast and i18n; axe is clean for owner and admin in English and Arabic; the new screens at 390 and 1440 px, light and dark, English and Arabic.
   - [ ] **Owner:** apply the new migration in the SQL editor (`npm run db:bundle`, SETUP step 4). Until then, the live project still lets administration accounts approve. After it, the test administration account (`unify.admin+clerk_test@example.org`) sees News and Reports only, and your owner account approves everything.

## Read before you change anything

1. `docs/BRIEF.md`: the original brief, verbatim. It wins over everything else.
2. `PRODUCT.md`: product truth (users, roles, health model, principles).
3. `DESIGN.md` and `.impeccable/surfaces/src-app.md`: the visual system and the direction contract (THESIS / OWN-WORLD / signature move). New screens extend this world; they don't invent a new one.
4. This file.

The brief asks every UI session to load these skills: `taste-skill:design-taste-frontend`,
`anthropic-skills:impeccable`, `anthropic-skills:ui-ux-pro-max`, `anthropic-skills:emil-design-eng`,
`anthropic-skills:frontend-design`, `dataviz` (health charts), and `anthropic-skills:webapp-testing`
(browser verification). taste-skill targets marketing sites, so for app screens use its copy and
anti-slop rules, not its page gate.

## Commands

```bash
npm install
npm start                # Expo dev server: w = web, QR code = Expo Go
npm run web              # web only
npm run typecheck        # tsc --noEmit, then check:styles (keep both clean)
npm run check:styles     # no element gets a className and a style array (see Gotchas)
npm run test:db          # runs every migration in an in-process Postgres and tests RLS
npm run check:contrast   # WCAG AA for every palette pairing, both themes
npm run check:i18n       # French and Arabic match English (keys, variables, plurals, nesting, phone plural rules)
python3 scripts/a11y-scan.py <role> [en|fr|ar]   # axe-core on every screen of a role (see Accessibility)
npm run icons            # regenerates app icons from the mark
npm run sounds           # regenerates the focus-timer sounds in assets/sounds/
npm run db:seed          # adds a university + email domains from .env (service-role key)
npm run db:bundle        # all migrations in one file for the Supabase SQL editor (SETUP step 4)
npm run export:web       # static web build in dist/ (any static host, with SPA fallback)
```

Without keys, set `EXPO_PUBLIC_DEV_PREVIEW_ROLE=student` (or `signed-out`, `admin`…) in `.env`
to preview the real screens. Production builds ignore it.

## Decisions (and why)

1. **Name: Unify.** The brief uses both "Unify" (title) and "CampusNest" (body); the title won. The name appears in `app.json` (`name`), the `app.name` i18n key, and the wordmark in `src/components/brand/Logo.tsx`.
2. **`@clerk/expo` instead of `@clerk/clerk-expo`.** The old package is deprecated (Clerk Core 3). Core 3 hooks are signal-based: `signIn.password()`, `signIn.mfa.sendEmailCode()`, `signIn.finalize()`, `signUp.verifications.sendEmailCode()`. All of it lives in `src/lib/auth/clerk.tsx`, and nothing else imports Clerk.
3. **Clerk → Supabase through Supabase third-party auth**, not JWT templates (deprecated). RLS reads `auth.jwt() ->> 'sub'` (the Clerk user ID). An `email` claim is added to the Clerk session token (docs/SETUP.md, step 2) so the database can check the university domain.
4. **The role's source of truth is `public.user_profiles`**, not Clerk metadata. Suspension and revocation take effect immediately in RLS (`app.my_role()` returns null unless the account is active). The client routes by role for navigation only; RLS does the enforcing.
5. **Staff roles get their own areas** (`/admin`, `/care`, `/owner`, `/club`) instead of the student tabs, so admins never load a Health route. Each area's layout is guarded by `RoleGate`.
6. **NativeWind 4.2.7 + Tailwind 3.4** (v5 is still RC). `darkMode: 'class'` works around a NativeWind web bug (see Gotchas). Theming runs on CSS variables generated from `src/theme/palette.js`, not `dark:` variants.
7. **Rubik** for all three languages: one family covers Latin and Arabic.
8. **Phosphor icons** (rounded, with fill and duotone weights), imported one by one through `src/components/ui/Icon.tsx` to keep the bundle small.
9. **Announcements tab label**: "News" on the narrow bottom bar (the full word doesn't fit 5 tabs at 360 px), "Announcements" on the rail and the screen title. Screen readers hear "News, Announcements" on the bottom bar: the visible word comes first so voice control finds it (WCAG 2.5.3).
10. **Web output is `single`** (static SPA). It can be hosted anywhere cheap, with SPA fallback to `index.html`.
11. **Data fetching: TanStack Query.** The cache is cleared whenever the signed-in user changes.
12. **Dates:** weeks start on Monday, and formatting goes through `Intl` with `en-GB`, `fr-TN` and `ar-TN` (Latin digits in Arabic, as in Tunisia).
13. **Device language is the default**, then the saved choice. Strings missing in fr/ar fall back to English until milestone 5 fills them.
14. **Health charts use react-native-svg directly, not victory-native.** Current victory-native draws with Skia, which needs CanvasKit (a multi-megabyte WebAssembly download) on the web, and the charts here are small (three small multiples and a mosaic). `src/components/health/TrendChart.tsx` and `MonthMosaic.tsx` follow the dataviz skill: one axis, higher always means an easier day (stress is flipped for the chart only), gaps where a day was missed, a hover/tap crosshair, and a list view as the table-view twin. The brief named victory-native; **the owner agreed to react-native-svg** on 2026-11-28.
15. **Mood colours are a diverging scale** (rainy sea blue → warm limestone "okay" → sunny zhar orange), validated with the dataviz validator: adjacent CVD ΔE 14.7 / normal-vision ΔE 16 on light, 18.3 / 20.9 on dark. They live in `palette.js → mood` and are checked for label contrast by `npm run check:contrast`.
16. **Answers are words with glyphs, never faces:** mood is weather (rain to sun), sleep a battery, stress wind (a feather to a whirlwind). Scales are 1 to 5; stress 5 is the hardest answer.
17. **Care actions are logged in `care_events`, not `audit_events`,** because admins can read the audit trail. The only care entries in `audit_events` are rule changes, which contain no personal data. Students see their own care history (shared, opened by whom, messages); psychologists see a case's history.
18. **Sharing asks for the name the psychologist will see** (the brief: "will see your name"), since student sign-up doesn't collect one. Psychologists also get the university email, so they can reach out outside the app.
19. **"Assigned psychologist"** = the psychologist who takes the case (or reaches out first). Unassigned cases are visible to every psychologist of the university; taken ones only to their owner.
20. **Turning sharing off:** open cases close (reason `sharing_off`), summaries are erased, unanswered offers are withdrawn, and the student leaves every psychologist's list. A chat the student already booked stays booked; either side can cancel it.
21. **One `announcements` table with two streams.** Administration posts carry a flag (Important, Opportunity, Deadline, Info); club posts carry a category (hackathon, competition, workshop, show, talk, other) and can be events (start, end, place, sign-up link). Moderation happens after publishing, as the brief says: posts appear at once, admins hide one with a reason (audited), and the author sees why.
22. **Following:** students follow clubs (`club_follows`). The "Following" stream shows followed clubs' posts; Home's "Coming up" lists upcoming events, followed clubs first.
23. **Lost and found:** a post has a title, description, place, a contact line and, since milestone 5, one optional photo (decision 35).
24. **Maintenance reports** go open → in progress → resolved or closed, with a staff note the reporter can read. The university's admins handle them, so the owner's console has no Reports tab.
25. **Study files live in the private Storage bucket `resources`** at `<university>/<folder>/<time>-<file name>`, at most 50 MB. Storage policies mirror the folder's rules, and files open through signed links that last an hour. The bucket and its policies are created by the study migration (skipped where Supabase Storage doesn't exist, as in the tests).
26. **Study groups:** anyone at the university can browse them; the contact line (a chat link, a room) is shown only to members. When the last member leaves, the group is deleted.
27. **Focus-timer sounds are generated** by `scripts/generate-sounds.mjs` (a chime, a bell, rain, waves, soft brown noise, and "calm keys", a 12-second music loop of four slow chords for the brief's "music"), so there are no licences to track. The timer counts down to a clock time, so it stays right if the phone sleeps; the screen stays awake while it runs; each person's settings are saved in `pomodoro_prefs`.
28. **Counted words live in the translations, not in code.** A string with one number passes it as `count` and has plural keys (`_one`, `_other`; Arabic all six). When the noun follows a different number than `count` ("4 of 14 days": Arabic agrees with 14, French with 4), or a sentence has two numbers, the language that needs it nests a counted unit: `$t(units.days, {"count": {{days}} })`. This is i18next's documented nesting, needs no code change, and lets each language choose which number its noun follows. The Arabic forms are CLDR's unit patterns (Node's `Intl.NumberFormat(..., { style: 'unit' })` prints them).
29. **Plural rules on phones come from `src/i18n/plural-rules.js`,** a small CommonJS module with CLDR's rules for English, French and Arabic that `src/i18n/index.ts` installs only when `Intl.PluralRules` is missing (Hermes). It avoids a new dependency; `npm run check:i18n` compares it with Node's ICU on about 4,000 numbers, cardinal and ordinal. If a fourth language comes, add its rules there or switch to `@formatjs/intl-pluralrules` (`polyfill-force` plus locale data).
30. **Times are on the 24-hour clock in every language** ("21:10"), as Tunisian timetables write them. CLDR gives `fr-TN` and `ar-TN` a 12-hour clock, so every time goes through `clock` in `src/lib/format.ts` (`hourCycle: 'h23'`). Use it for any new `Intl.DateTimeFormat` with an hour.
31. **Punctuation between translated pieces lives in the translations.** Join a label and a value with `t('common.labelValue', { label, value })` ("Deadline: …", "Échéance : …") and parts of a list with `t('common.listSeparator')` (", " or Arabic "، "). For a date with a time, let `Intl` join them (`formatWhen` in `PostBits.tsx`): it uses each language's own separator.
32. **The focus timer's end notice is local and phone-only.** No server is involved: the phone schedules it when the timer starts. There's no foreground handler, so the notice never shows on top of the open timer (whose own sound and message already say it); the handler that `src/lib/push.native.ts` sets shows club posts in the foreground and keeps returning no banner for `data.kind === 'focus-end'`. Android delivery is the default `bestEffort`: exact alarms need `SCHEDULE_EXACT_ALARM`, which Google Play reserves for alarm-clock apps. Sound follows the student's end-sound choice (Android: two channels, `focus-end` and the quiet `focus-end-quiet`).
33. **What the device keeps, and for whom.** `src/lib/query.tsx` saves an allow-list of queries (`SAVED_ON_DEVICE`: the profile, posts and clubs, campus posts and reports, study folders and groups, focus settings) with TanStack's persister in AsyncStorage (localStorage on the web), for 7 days. A second lock, `NEVER_SAVED`, refuses any key starting with `checkins`, `health` or `care`, and mutations are never saved (a paused check-in would hold the answers). The save belongs to the signed-in user (its buster is the user ID): anyone else's is discarded unread, signing out deletes it, and writes only land while someone is signed in. Phones learn online/offline from `expo-network` (`onlineManager`), so offline queries keep their data instead of failing; mutations use `networkMode: 'always'` so saving still fails at once with each screen's offline message. Clerk gets its resource cache on phones (`__experimental_resourceCache`), so the session is known offline. A quiet strip (`OfflineFrame`) says when the device is offline.
34. **Club-post pushes: the database decides, the phone chooses.** Each phone keeps its own choice (on/off) and token; the database only has a phone's token while it wants club posts. The Edge Function is called by a Supabase database webhook on new `announcements` rows and authenticates it with a shared secret header (`PUSH_WEBHOOK_SECRET`) or the service key; it uses the service key Supabase injects, and only the service role can run `claim_club_post_push` (each post once, within a day, to active followers at the post's university) and `forget_push_tokens`. A notification carries only the club's name and the post's title. Testing needs a real build because Expo Go on Android has no remote push since SDK 53; the existing `preview` profile (an installable APK) is enough, so there's no `development` profile and no `expo-dev-client` (which would make `npm start` stop targeting Expo Go). There is no per-club rate limit yet (see Open questions).
35. **Other students see a lost-and-found photo only while it's the post's current photo.** Files live in the private `lost-photos` bucket at `<university>/<post>/<time>.jpg` (JPEG, 5 MB at most). The Storage read rule asks `app.can_see_lost_photo(name)`: is this file some post's `photo_path`, and can the reader see that post (same university, open or theirs, or an admin)? So clearing `photo_path` ends access at once, before the file is even deleted, and resolved posts' photos disappear for everyone but the poster and admins. Only the poster uploads into a post's folder; the poster and the university's admins delete. Photos are re-encoded on the device, which drops EXIF (location, camera). The picker never asks for the microphone (`microphonePermission: false` in `app.json`). Since 2026-11-30 (`20261205000200_storage_read_rules.sql`), the poster also reads every file in their own post's folder and the university's admins every lost-and-found file at their university: Storage needs read access to upload a file (the upload returns the new row) and to delete one, so without these rules uploads failed and replaced or removed photos stayed in Storage for good. Other students' access is unchanged. Since 2026-12-01 (decision 36), moderation and removals are the owner's, for every university; a university's administration sees the board like everyone else.
36. **The owner runs the app; a university's administration posts and fixes.** The owner, 2026-12-01: "the admin is us (or future admins), their role is to manage the app and accept administration and club accounts; the administration is the university's administration, they have an account like the clubs one where they can post". Asked what else the administration does, the owner chose posting news (opportunities and study news) and updating maintenance reports, nothing else. So role `owner` is the Unify team (several accounts are fine) and decides for every university: applications of every kind, invitations (including psychologists, for the university the owner picks), people, moderation, universities and the audit trail. Role `admin`, shown as "Administration", belongs to one university: its news stream (it reads its own stream's hidden posts, like a club) and its maintenance reports. In the database this is one change: `app.can_manage(university)` now means "is the owner", and every decision function and policy already asks it (`20261207000100_owner_runs_the_app.sql`). Texts for people outside say "the Unify team" (they don't know the word "owner"); the console and role labels say Owner and Administration. This replaces the brief's "admin approves" and "owner bootstraps the first admin" (BRIEF.md, trust layer) and changes decision 35.

## Gotchas found the hard way

- **Expo Router 58 vendors React Navigation.** A custom tab bar receives `{ state, descriptors, emitter, navigateToTab, insets }`, not `navigation`. Import `Tabs` from `expo-router/js-tabs`.
- **`npx expo install` fails on restricted networks** (it calls React Native Directory). Use `EXPO_OFFLINE=1 npx expo install …`.
- **NativeWind's web runtime throws** ("Cannot manually set color scheme…") when anything adds a `<style>` tag while `darkMode` is `media`. Keep `darkMode: 'class'`.
- **Reanimated 4 with the React Compiler:** use `sharedValue.get()` and `.set()`, not `.value`.
- **RN 0.88:** the TextInput ref type is `TextInputInstance`.
- **react-native-svg on the web** passes props to the DOM, so don't put `accessibility*` props on `<Svg>`.
- **The logo and the welcome mosaic must not mirror in Arabic.** They set `direction: 'ltr'`. Everything else uses logical `start`/`end`.
- **Native RTL switches on reload.** `LanguageProvider` calls `I18nManager.forceRTL` and then `Updates.reloadAsync()`, with a 30-second guard against reload loops.
- **For browser screenshots use `expo start --web`**, not `expo export --dev` served statically (lazy modules break).
- **`gen_random_uuid()` is core Postgres**, so no pgcrypto extension is needed.
- **NativeWind classes don't reach `Animated.View`** from Reanimated. Put layout classes on a plain `View` around it and style the animated view with `style` (see `WeekStrip.tsx` → `BandTile`).
- **One notification handler for the whole app**, set when `src/lib/push.native.ts` loads (the student layout imports it). Don't call `Notifications.setNotificationHandler` anywhere else; add new kinds of notification to that handler, and never put health information in a notification.
- **A new query is not saved on the device unless you add its first key to `SAVED_ON_DEVICE`** in `src/lib/query.tsx`. Never add health or care data; give their keys a `checkins`, `health` or `care` prefix so `NEVER_SAVED` blocks them anyway.
- **A new audited action needs a label** in `admin.audit.actions` (all three languages; `audit-labels.test.mjs` fails without one) and, for a new prefix, an icon in `ICONS` in `src/app/admin/audit.tsx`. These keys do contain dots (they mirror the database names); i18next finds them because `ignoreJSONStructure` is on.
- **i18n keys can't contain dots** (i18next splits on them). Database actions like `flag.viewed` map to keys like `flag_viewed`.
- **In PL/pgSQL, `text_array || 'mood'` is read as array concatenation** and fails; use `array_append()`.
- **Browser checks:** start `CI=1 EXPO_OFFLINE=1 npx expo start --web` once in the background and point Playwright at it; the first page load can take a while, so wait until the page has text before acting. CI mode doesn't reload, so restart the server after code changes. RN Web exposes tab-bar items with role `tab`. Playwright matches accessible names by substring: use `exact=True` ("Start" also matches "Start over").
- **RLS and `insert … returning`:** the new row must also pass a SELECT policy. A SELECT policy that calls a function which queries the same table can't see the new row yet, so write the column checks inline in the policy (see `resource_folders`, `study_groups`).
- **Subqueries inside a policy are filtered by the other table's RLS.** If the other table hides the rows, the policy quietly fails.
- **A `*.preview.ts` file may only `import type` from its main module.** A value import makes a require cycle, and the web bundle crashes with "Cannot access … before initialization".
- **Numbers in strings:** i18next only picks a plural form from `count`. For any other number (`days`, `capacity`, `admins`), nest a counted key and give it the number as its count, as in `care.people.rules.*` in ar.json. Put only numbers inside nesting options: `escapeValue` is off, so a quote in a string value could rewrite the options. `npm run check:i18n` catches a nested key that doesn't exist, options that aren't JSON, and a plural nested without a count.
- **Arabic duals change with the grammar around them.** `units.days`, `units.people` and `care.rule.windowValue` sit after آخر, من, عن or انتظر, so their dual is يومين / شخصين. Stand-alone values use the -ان dual (شخصان, دقيقتان, جولتان). Check the sentence before reusing a unit somewhere new.
- **`units.*` exists for French and Arabic nesting.** English doesn't use those keys, but `check:i18n` needs every key in English, so keep them.
- **react-native-web needs `dir` on a view.** `<html dir="rtl">` mirrors flexbox and NativeWind's logical classes (they are CSS), but react-native-web turns `start`/`end` style props into left or right from its own locale context, which only a `View` with a `dir` prop sets. Its `Switch` (and React Navigation's header margins) used left-to-right values in Arabic, so the thumb sat off its track. `DirectionRoot` in `src/app/_layout.tsx` sets `dir` on a root view on the web; keep it. In app code, prefer NativeWind classes (`ms-2`) over `style={{ marginStart }}` anyway.
- **French spaces before `: ? ! ;` and inside « » are no-break spaces (U+00A0)** in `fr.json`, so the mark never wraps onto a line of its own. Keep that in new strings.
- **Every new table, view and function needs explicit grants.** Supabase stopped granting anything in `public` to `anon`, `authenticated` and `service_role` automatically (decided per project since 30 May 2026). Write `grant select … on public.x to authenticated;` (and `service_role` for server code) in the same migration, and `grant execute on function …` for each RPC; RLS still filters rows. The tests run with these defaults, so a forgotten grant shows up as "permission denied".
- **Supabase's new API keys** (`sb_publishable_…`, `sb_secret_…`) aren't JWTs. supabase-js handles them; raw HTTP calls send them on `apikey` only. In Edge Functions read them with `supabase/functions/_shared/keys.mjs`, never `Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')` alone. A secret key answers 401 to a browser, so anything that uses it runs in Node or an Edge Function.
- **Storage needs read access to write.** An upload returns the new row and a removal returns the removed rows, so both need a SELECT policy that matches the file, not just INSERT or DELETE. Delete files while the row that grants access still exists (or give the people who clean up their own read rule), and test new buckets in `storage.test.mjs`.
- **On the web, an element with a className must get one style object, never a style array.** NativeWind's web runtime (react-native-css-interop 0.2) pushes the element's classes into its style array in place, and the React Compiler (`"reactCompiler": true` in `app.json`) reuses that array while its inputs stay the same. Classes from earlier renders then stay on the element: a ring stays on a deselected day, a label keeps its old colour, an input's style grows with every keystroke. Write one object (`{ a, b: cond ? x : undefined }`) or `StyleSheet.flatten([...])`. `npm run check:styles` (run by `typecheck`) fails on `className` plus `style={[...]}` in the same element; a component that forwards `style` to an element with a className should flatten it, as `Text` and `Surface` do.
- **Hermes has no `Intl.PluralRules`.** Without it, i18next 27 only resolves `_one` and `_other`, so Arabic stops at two forms and French says "0 jours". `src/i18n/plural-rules.js` covers it (decision 29); don't remove the `install()` call in `src/i18n/index.ts`.

## What's in the repo

```
src/app/                      Expo Router routes
  _layout.tsx                 providers: fonts → language → theme → auth → query → navigation
  index.tsx                   the gate: session + profile → role home, or an explanation
  (auth)/                     welcome, sign-in, sign-up, verify-email (signed-out only)
  (student)/                  five tabs: home (+settings), health (+trends, sharing, support,
                              outreach/[id]), study (+folder/[id], folder/new, groups/new, focus),
                              campus (+item/[id], post, report/new, report/[id]),
                              announcements (+[id], clubs, club/[id])
  check-in.tsx                the daily check-in (full screen, students only)
  apply/                      club and administration applications (signed out)
  admin/                      admin and owner console (applications, people, news, reports,
                              universities, audit)
  care/                       psychologists: people (+case, reach), chats, rule, settings (+service)
  club/                       club studio: its posts, compose, edit
  not-eligible.tsx, account-status.tsx, +not-found.tsx
src/lib/
  auth/                       the auth facade (index.ts) + Clerk implementation + dev preview
  health.ts, care.ts          Health data for students and psychologists (+ *.preview.ts stand-ins)
  announcements.ts            posts, clubs, following, moderation (+ preview)
  campus.ts                   lost and found, maintenance reports (+ preview)
  study.ts, sounds.ts         folders, files, study groups, focus-timer settings and sounds (+ preview)
  focusAlert(.native).ts      the focus timer's end notification on phones (web: no-op)
  push(.native).ts            club-post push notifications on phones (web: no-op)
  days.ts                     calendar days as YYYY-MM-DD in the device's time zone
  supabase.ts                 one client; sends the Clerk token on every request
  query.tsx                   TanStack Query: the device cache (what's saved, for whom), online status
  profile.ts                  useProfile(): ensure_my_profile RPC, typed errors
  roles.ts, env.ts, storage.ts, universities.ts
src/theme/                    palette.js (colour truth), tokens.ts, ThemeProvider, fonts, web styles
src/i18n/                     i18next setup, LanguageProvider (RTL), plural-rules.js (for Hermes),
                              locales/en|fr|ar.json
src/components/               ui/ (Text, Button, TextField, Segmented, ListRow, Notice…),
                              layout/, navigation/ (TabBar: bottom bar + rail), brand/ (Logo, Mosaic),
                              health/ (WeekStrip, LevelOption, MonthMosaic, TrendChart, scales),
                              posts/ (PostRow, PostDetail, PostComposer, FollowButton…),
                              campus/ (CampusRows), study/ (StudyRows),
                              care/, admin/, auth/, area/, settings/, system/
supabase/functions/           Edge Functions: send-invitation, notify-club-post
supabase/migrations/          SQL migrations (run in order)
supabase/tests/               PGlite harness + RLS tests (npm run test:db)
supabase/seed/                demo.sql and remove-demo.sql (SETUP step 11)
scripts/                      seed-university, generate-icons, generate-sounds, check-contrast
assets/sounds/                generated focus-timer sounds (npm run sounds)
docs/                         BRIEF, SETUP, HANDOFF
```

## Verified in milestone 1

- `npm run typecheck` clean. `npm run test:db`: 20/20 RLS checks pass. `npm run check:contrast`: all pairs pass AA in both themes.
- The web build checked in Chrome at 390×844 and 1440×900, light and dark, in English, French and Arabic (RTL): welcome, sign-in, sign-up (validation errors), verify-email, Home (week strip, rail, two columns), Health, Announcements, Settings. No console errors.
- Both `expo export -p web` and `expo export -p android` bundle successfully.

**Not verified yet:** a real Clerk sign-up and sign-in round trip (no keys yet), iOS and Android in Expo Go, the largest OS text size, VoiceOver/TalkBack. Do these first once keys arrive.

## Milestone 2 progress

- [x] Database: `clubs`, `account_applications`, `account_invitations`, plus the RPCs `submit_application`, `get_application_status`, `review_application`, `invite_psychologist`, `revoke_invitation` and `mark_invitation_sent`. `ensure_my_profile()` now claims an open invitation by email (migration `20261128000100_trust_layer.sql`, 36 tests in `supabase/tests/trust.test.mjs`).
- [x] Welcome → **Create an account** → Student / Club / Administration (`src/app/(auth)/create-account.tsx`).
- [x] Application form for clubs and administration, plus a confirmation with a reference (`src/app/apply/`). Administration must use a `kind = 'staff'` domain of the university.
- [x] Admin console (`src/app/admin/`): tabs Applications / People / Audit log on the bottom bar or rail; review queue (Waiting / Decided); application detail with approve, ask for more info and decline (a note is required for the last two, and the applicant can read it); invitations list with send / resend / withdraw; invite a psychologist; audit log with readable labels. Data hooks live in `src/lib/admin.ts`.
- [x] `supabase/functions/send-invitation` (Deno): forwards the admin's Clerk token to Postgres (`invitation_for_sending`, `mark_invitation_sent`), then calls the Clerk Invitations API with the secret key. Deploy steps: docs/SETUP.md step 7. Not deployable or testable from a cloud session (no network to Supabase or Clerk). Until it's deployed, invitees can simply sign up with the invited email.
- [x] Owner: uses the admin console across all universities, plus a **Universities** tab (add universities, add or remove student and staff email domains). Bootstrap: `npm run owner:invite` (docs/SETUP.md step 8).
- [x] Accounts: People → search → account page to **pause / resume / close**, with a required reason (in the audit log). Closing is final. Admins can't act on admins; only the owner can (migration `20261128000200_owner_and_status.sql`, 21 tests in `owner.test.mjs`).
- [x] Accept-invite route `/accept-invite?__clerk_ticket=…` (set a password; existing users continue to sign in).
- [x] Admin two-step sign-in: the admin console won't open until an authenticator app is set up (QR code + key, then backup codes). Sign-in asks for the authenticator code (or a backup code) when the account has two-step on.
- [x] **Follow-up (security), done in milestone 5 behind a switch:** enforce two-step server-side too. Clerk session tokens carry `fva` (factor-verification age); add a check in `app.can_manage()` that the second factor was verified (`(auth.jwt()->'fva'->>1)::int >= 0`), once the claim is confirmed in real tokens. Today the console is gated client-side, and Clerk requires the code at every sign-in once it's enabled.
- [ ] Verify end to end with real keys: apply → approve → invitation email → accept → role; two-step setup on a real phone.

How an approved account gets its role: approval creates an `account_invitations` row for the applicant's email. The first time anyone signs in with that verified email, `ensure_my_profile()` turns the invitation into a profile with that role (and `club_id` for clubs). Club accounts need their own email address (the club's), separate from any student account.

## Milestone 3 progress

- [x] Database (`20261129000100_health_core.sql`, 106 tests in `supabase/tests/health.test.mjs`): `health_checkins`, `health_consent` (versioned, revocable), `burnout_thresholds` (one row per university, placeholder defaults), `care_settings` (the service students see; its anonymous-trends switch was removed in milestone 5), `psych_flags`, `care_outreach` + `care_slots`, and `care_events` (append-only care trail). The threshold check runs in a trigger after every check-in and when sharing is turned on.
- [x] **Privacy proven in tests:** admins and the owner get zero rows and `not_allowed` from every health table and function; nothing about a student's health reaches `audit_events`; psychologists only see sharing students at their university, and a case taken by one psychologist leaves the others' lists; turning sharing off closes open cases, erases their summaries and withdraws unanswered offers at once; "delete my check-ins" deletes everything.
- [x] Student: Health tab (week band with today's question, any message from the wellbeing team, the last four weeks as a mood mosaic, privacy and support), the check-in at `/check-in` (three one-tap questions, the tile settles into the week, success haptic, a gentler message on harder days), trends (week/month, mosaic, three small SVG charts, list view), sharing (the brief's exact sentence, what is and isn't seen, history, delete everything), "Need to talk?" (SAMU 190, police 197, the university's service), and the message screen (book a time, not now, cancel).
- [x] Home: the week band shows real check-ins with a Check in button, and a card when a psychologist reached out or a chat is booked.
- [x] Psychologist (`/care`): People (open/closed cases by name with the condition they met), the case page (why they appeared, four weeks of answers, messages, private note, take/close), reaching out with one to three times, Chats (booked times), the Rule editor, and Service details.
- [x] English, French and Arabic strings for everything above.
- [x] ~~Optional: the admin view of anonymous campus trends.~~ The owner said no on 2026-11-28; milestone 5 removed `campus_wellbeing()` and its switch.
- [ ] Verify with real keys: a check-in round trip, sharing on, a flag raised for a seeded psychologist, outreach and booking end to end.

**Verified for milestone 3:** `npm run typecheck` clean; `npm run test:db` 185/185 (20 foundation, 38 trust, 21 owner, 106 health); `npm run check:contrast` passes, including the label on every mood colour. In the dev preview, checked in Chrome with Playwright at 390×844 and 1440×900, light and dark, English and Arabic (RTL): the whole check-in (each step, the tile landing, the done screen), Health, trends by week and month, sharing, "Need to talk?", booking a time, Home, and the psychologist's People, case, reach out, Chats, Rule and Service details. No console errors.

**How the threshold works:** within the last `window_days` days (default 7), a sharing student appears when any enabled condition is met: mood at or below `mood_at_most` (default "Low") on at least `mood_days` days (4), sleep at or below `sleep_at_most` ("Restless") on at least 5 days, or stress at or above `stress_at_least` ("Very stressed") on at least 5 days. After a psychologist closes a case, the same student can't reappear for `cooldown_days` (14). These are the brief's "sensible placeholders"; psychologists change them in the Rule tab, and changes apply from each student's next check-in.

## Accessibility

- **Run the scan:** put a role in `.env`, start the web server, then `python3 scripts/a11y-scan.py <role> [en|fr|ar]` (student, admin, psychologist, club, owner, signed-out). It runs axe-core on every screen of that role at 390 px and prints the violations; `{}` means clean. Add new routes to its list.
- **State props:** use `aria-checked`, `aria-selected`, `aria-disabled`, `aria-busy` and `aria-expanded`, not `accessibilityState`. React Native reads both, but React Native Web 0.21 only reads the `aria-*` ones, so `accessibilityState` silently does nothing on the web.
- **Names:** a pressable row takes its accessible name from its visible text, so don't give rows a composed `accessibilityLabel`. When a label is needed (icon buttons, the avatar), it must contain the visible words, without parentheses (axe ignores text in parentheses).
- **Radios and choices:** radio groups (`Segmented`, chips, mosaic days, time slots) use `accessibilityRole="radio"` with `aria-checked`. A role that needs a value (progress, adjustable) gets one: the check-in progress has `aria-valuenow`; the `Stepper` is one adjustable control on phones and a labelled group of two buttons on the web, where there's no adjustable role.
- **Loading:** use `SkeletonList` (lists) or `SkeletonDetail` (a single page) from `components/ui/Skeleton`, which say "Loading" once to screen readers and hide their shapes. A spinner inside a busy `Button` is hidden; the button has `aria-busy`.
- **Narrow screens:** rows that hold a title and a button wrap (`flexWrap` with a `flexBasis` on the text, not `flex-1`), and `TextField` inputs have `minWidth: 0` so they can shrink.

## Milestone 4 progress

- [x] **Announcements** (`20261130000100_announcements.sql`, 34 tests): the two streams with flags and categories, events with time, place and sign-up link, clubs and following, post-moderation (hide with a reason, audited). Students: News tab (Administration / Clubs / Following), post page, club directory and club pages. Clubs: a studio at `/club` (their posts, compose with preview, edit, delete, club description). Admins: a News tab (their posts, moderation of club posts).
- [x] **Campus** (`20261130000200_campus.sql`, 23 tests): Lost and found (lost or found, place, contact, mark resolved; admins can remove a post with a reason) and maintenance reports (category, place, description; status and staff note from the admins' Reports tab).
- [x] **Study** (`20261130000300_study.sql`, 22 tests): private and shared folders with upload, open, download and delete (Storage bucket `resources`); the study-group finder (start, join, leave, members-only contact); the focus timer (lengths, rounds, end sound, background sound, four backgrounds, saved per person).
- [x] Home: important posts, upcoming events (followed clubs first) and the student's open reports.
- [x] English, French and Arabic strings for all of the above.
- [x] The polish items in "Next steps" 1–3 (also: media controls keep their left-to-right order and don't mirror in Arabic; every first-step delete button is red).

**Verified for milestone 4 so far:** `npm run typecheck` clean; `npm run test:db` 264/264 (20 foundation, 38 trust, 21 owner, 106 health, 34 announcements, 23 campus, 22 study); in the dev preview, checked in Chrome with Playwright at 390 px and 1440 px, light and dark, English and Arabic, for News, club pages, the club studio, admin news and moderation, Campus, admin reports and Study. No console errors.

## Owner additions after milestone 1 (2026-11-28)

The owner asked for three account types (Student, Club, Administration), clubs posting events
that students can follow, and Administration posting news. The exact message and how it's read
are in `docs/BRIEF.md` → "Owner additions". In short: club and administration accounts stay
verified (apply, then approval, then invitation), as the original brief says. Tell the owner
this, and switch to open sign-up only if they explicitly ask for it. The work slots into
milestone 2 (account types) and milestone 4 (posting, following), as below.

## Milestone 2 plan: trust layer

- **Tables:** `account_applications` (kind club|admin|psychologist, university, organisation, contact name and email, proof text + a private Storage path, status pending|needs_info|approved|rejected, reviewer, notes, timestamps) and `account_invitations` (email, role, university, club org ID, Clerk invitation ID, status, expiry). All with RLS. Writes go through security-definer RPCs that call `app.audit()`.
- **Account-type chooser (owner addition):** Welcome → "Create account" → choose **Student** (the existing sign-up), **Club** or **Administration** (the application form, kind preset). Every card says what happens next, e.g. "Your university checks club accounts before they can post".
- **Public application form** (signed out): `submit_application` RPC for anon, proof upload to a private bucket, basic rate limiting. Administration applicants must use an email on a `kind = 'staff'` domain. After submitting, show a "pending" screen that explains the review.
- **Admin console**: queue → detail → approve / reject / request more info. Approval calls a Supabase Edge Function (`approve-application`, Deno) that checks the caller is an active admin (forward the JWT, call an `assert_admin` RPC), creates the Clerk invitation through the Backend API (`CLERK_SECRET_KEY` as an Edge Function secret), creates the Clerk Organization for clubs, records the invitation, and writes the audit event.
- **Accepting an invitation**: the Clerk link carries `__clerk_ticket`. Add an `/accept-invite` route using `signUp.ticket()` plus a password (forced password setup). Extend `ensure_my_profile()` to claim a pending invitation by email and assign its role (the comment in the migration marks the spot).
- **Admin 2FA**: if the role is admin and TOTP isn't set up, route to a setup screen (`user.createTOTP()` / `verifyTOTP`) before the console. Edge Functions also check the token's factor-verification claim for admin actions.
- **Owner bootstrap**: a script (`npm run owner:create`, OWNER_EMAIL) and an owner console to create universities and invite each first admin, restricted to `university_domains` rows with `kind = 'staff'`.
- **Suspend / revoke**: an admin action that updates `user_profiles.status`, bans or locks the user in Clerk, and writes an audit event. The account-status screen already handles both states.
- **Audit log viewer** for admins (their university) and the owner (everything). Policies already exist.
- **Tests**: extend `supabase/tests` for every new policy and RPC.

## Milestone 4 notes: posting and following (owner addition)

- **Tables:** `clubs` (university, Clerk Organization ID, name, short description, logo in Storage, created_at); `club_follows` (student, club, created_at; unique pair); `announcements` (author kind admin|club, club_id, university, title, body, admin flag Important|Opportunity|Deadline|Info, club category hackathon|competition|workshop|show|talk|other, optional event start/end, place or online, sign-up link, status published|hidden, created_at).
- **RLS:** students read published posts from their own university; club members (through `club_org_id` on their profile) create and edit their club's posts; admins create admin posts and hide anything (post-moderation, audited); students insert and delete only their own follows.
- **Screens:** Announcements gets the two streams plus a "Following" filter; a club profile with a Follow button and its events; a composer for clubs and admins (title, body, category or flag, optional date, place and link) with a preview; Home's "Coming up" lists upcoming events from followed clubs first, then everything else.
- **Later (milestone 5, optional):** push notifications when a followed club posts (`expo-notifications`).

## Milestone 3 notes: health core (the plan it was built from)

- **Tables:** `health_checkins` (one per user per day: mood, sleep, stress), `health_consent` (opt-in, timestamped, revocable, stores the version of the consent text), `burnout_thresholds` (per university, editable by psychologists: window days, low-day count, cut-offs; seeded with gentle placeholders), `psych_flags` (student, summary JSON, status open|reviewed|contacted|closed, notes), and a small outreach/appointments table.
- **RLS:** check-ins are readable and writable only by their owner. Psychologists get summaries only through a security-definer function, and only for students who are consented, flagged and in their university. **Admins: no policy at all.** Add tests proving admins get zero rows.
- **Flagging:** a trigger after each check-in evaluates the thresholds when consent is active.
- **The consent screen must use the brief's exact sentence.**
- **Charts:** victory-native v43 is Skia-based and needs CanvasKit on the web. Consider SVG instead: the mosaic calendar (week strip → month) plus a small SVG line with `react-native-svg`. Follow the `dataviz` skill, and tell the owner whichever way you go, since the brief named victory-native.
- **Celebration:** today's tile settles into the week strip (the "gentle" spring in DESIGN.md) with a success haptic.

## Open questions for the owner

- The final name: Unify or CampusNest?
- Club and administration accounts: keep verification (current plan) or allow open sign-up?
- The first university and its student email domains (`UNIVERSITY_EMAIL_DOMAINS`), plus a staff domain for admin invitations.
- Default threshold values for psychologists to start from (milestone 3). Placeholders are in place (see "How the threshold works"); send real ones if the university has them.
- The university's wellbeing service details (name, place, hours, contact) to pre-fill, if psychologists shouldn't type them in themselves.

- Two-step sign-in for admins uses Clerk's authenticator-app and backup-code options, which Clerk lists as Pro features: free on the development instance, paid on a production one. Before going to production, either take Clerk's paid plan or switch admins to email codes as the second factor (the app's code path exists for Device Trust).
- ~~Club-post pushes: a daily limit per club?~~ **No limit** (the owner, 2026-11-30).

**Answered on 2026-11-28 (night):** no anonymous campus-trends card, because admins never see
health numbers, not even anonymous ones; yes to a push notification when a followed club posts;
yes to lost-and-found photos, with admin moderation; keep react-native-svg for the charts.
