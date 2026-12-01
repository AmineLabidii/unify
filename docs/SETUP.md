# Setting up Clerk and Supabase

About 20 minutes. You need a Clerk account and a Supabase project, both free tier.
Copy `.env.example` to `.env` as you go. Never commit `.env`.

## 1. Clerk: create the application

Dashboard names below are from Clerk's dashboard as of November 2026.

1. In the Clerk dashboard, create an application with **Email** and **Password**. Turn off phone, username and social logins for now.
2. **User & authentication → Email**: keep **Sign-up with email**, **Verify at sign-up** and the **Email verification code** method on (the app's verify screen expects a 6-digit code).
3. **User & authentication → Password**: keep it on. New Clerk apps require **15 characters** (NIST's minimum for a password used on its own) and refuse breached passwords. The app checks the same number before it asks Clerk (`PASSWORD_MIN_LENGTH` in `src/lib/auth/errors.ts`); if you change one, change the other, and the `auth.newPasswordHint` and `auth.errors.password_short` strings.
4. **User & authentication → Multi-factor**: turn on **Authenticator application** and **Backup codes**, and save. Administration accounts and the owner must set up two-step sign-in before their console opens. Leave **Require multi-factor authentication** off: it would force it on students too. Clerk marks both options **Pro**: free on a development instance, part of a paid plan on a production one.
5. **Developer → API keys**: copy the **Publishable key** into `.env` as `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, and the **Secret key** (named "default") as `CLERK_SECRET_KEY`. The secret key is only used by the invitation Edge Function and never ships in the app. Note the **Frontend API URL** on the same page (like `https://your-app.clerk.accounts.dev`); step 3 needs it.

## 2. Clerk: connect it to Supabase

1. **Developer → Integrations → Supabase**: switch it on. Clerk's session tokens then carry `"role": "authenticated"`, which Supabase needs.
2. **Developer → Sessions → Customize session token**: put this in **Claims** and save. The database uses it to check the university domain on first sign-in:

   ```json
   {
     "email": "{{user.primary_email_address}}"
   }
   ```

   Without it, the app says "The sign-in token has no email".

## 3. Supabase: create the project and trust Clerk

1. Create a Supabase project, in Europe (the closest region to Tunisia). Keep **Enable Data API** on and **Enable RLS on new tables automatically** on. **Grant API access to new tables automatically** can stay off: the migrations grant exactly what each table needs (`20261205000100_explicit_grants.sql`). Leave GitHub unconnected, or keep its **Deploy to production** off, so migrations don't run twice.
2. **Authentication → Sign In / Providers → Third-Party Auth → Add provider → Clerk**, paste the Frontend API URL from step 1.5 and create the connection.
3. Clerk is the only identity provider, so close Supabase Auth's own door: **Authentication → Sign In / Providers → Supabase Auth → Allow new users to sign up: off**, then save.
4. **Project Settings → API Keys**: copy the **Project URL** to `EXPO_PUBLIC_SUPABASE_URL` and the **Publishable key** (`sb_publishable_…`) to `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Copy the **Secret key** (`sb_secret_…`) to `SUPABASE_SERVICE_ROLE_KEY`: it's for the seed scripts only, never the app, and never a chat. (Older projects have the legacy `anon` and `service_role` keys instead; both work, but Supabase retires them in 2027.)

## 4. Supabase: create the tables

Pick one:

- **SQL editor (no tools needed):** run `npm run db:bundle`, open `supabase/.temp/migrations.sql`, paste all of it into **SQL editor → New query** and run it once. It's one transaction, so it applies everything or nothing, and it records each migration the way the Supabase CLI does. If the editor warns about destructive operations and a table without RLS, choose **Run and enable RLS** (the table it means is the CLI's migration history). For later migrations: `npm run db:bundle -- --from <first new version>`.
- **Supabase CLI:**
  ```bash
  npx supabase login
  npx supabase link --project-ref <your-project-ref>   # asks for the database password
  npx supabase db push
  ```

Then check **Storage**: the buckets `resources` and `lost-photos` should exist.

## 5. Add your university

Fill these in `.env`:

```bash
UNIVERSITY_NAME="Institut Supérieur d'Informatique"
UNIVERSITY_SHORT_NAME=ISI
UNIVERSITY_SLUG=isi
UNIVERSITY_EMAIL_DOMAINS=isi.utm.tn
```

Then run `npm run db:seed`. It saves the university and its student email domains, and writes an audit event. A domain also accepts its subdomains (`isi.utm.tn` accepts `etudiant.isi.utm.tn`). Run it again for each extra university.

## 6. Run the app

```bash
npm install
npm start          # press w for web; scan the QR code with Expo Go on your phone
```

Create an account with an allowlisted email, enter the code from the email, and you land on Home as a student.

## 7. Invitation emails (club, administration and psychologist accounts)

Approving an application, or inviting a psychologist, creates an invitation. Clerk then emails a
link that opens the app's `/accept-invite` page, where the person sets a password and gets their
account type. **The link is the only way in for these accounts:** the sign-up form takes student
addresses only, and club, staff and psychologist addresses aren't student addresses. So deploy the
small server function that holds your Clerk secret key (no Docker needed):

```bash
npx supabase login
npx supabase functions deploy send-invitation --no-verify-jwt --project-ref <your-project-ref>
npx supabase secrets set --project-ref <your-project-ref> APP_URL=http://localhost:8081 \
  CLERK_SECRET_KEY="$(grep '^CLERK_SECRET_KEY=' .env | cut -d= -f2-)"
```

`APP_URL` is where the links open: `http://localhost:8081` while you test with `npm run web`, and
your hosted web app later (set it again then). `--no-verify-jwt` is right here: the function
forwards the admin's Clerk token to Postgres, which checks it on every query.

## 8. The owner account (it approves every account that isn't a student)

The owner is the Unify team's account: it adds universities, approves every club, administration
and psychologist application, moderates, and keeps the audit log (decision 36 in HANDOFF). A
university's administration account only posts its news and follows up on maintenance reports.
With the app running (`npm run web`), run once:

```bash
OWNER_EMAIL=you@example.com UNIVERSITY_SLUG=insat npm run owner:invite
```

It saves the owner invitation and, because `CLERK_SECRET_KEY` is in `.env`, has Clerk email the
owner an invitation link. (`npm run invite -- --role owner --email you@example.com --university insat` does the same;
`npm run invite` also makes an administration, a psychologist or a club account, see step 11.) Open the link on the computer running the app, set a password, then
set up two-step sign-in when the console asks. Running the command again re-sends the email.

### Two-step sign-in, enforced by the database

Admin and owner accounts must turn on two-step sign-in before the console opens. The database can enforce it too, so a session that skipped the code has no admin powers at all. This switch starts **off**, because it depends on a claim in Clerk's session token:

1. Sign in as an admin with your password and a code from the authenticator app.
2. Get the session token: in the web app, open the browser console and run `await Clerk.session.getToken()`. Decode it at jwt.io and look for `"fva": [n, m]` with `m` at 0 or more.
3. If it's there, turn the switch on in the SQL editor:
   ```sql
   update public.app_settings set value = 'true' where key = 'require_admin_second_factor';
   ```
   Admins whose session started before they turned on two-step must sign in again. To turn it off, set the value back to `'false'`.

## 9. Health (nothing to deploy)

Health runs entirely in Postgres (migration `20261129000100_health_core.sql`, applied with the others in step 4). Every university starts with placeholder values for the rule that decides when a sharing student appears to the psychologists (the last 7 days; low mood on 4, poor sleep on 5 or high stress on 5 of them). Once a psychologist account exists (they apply, or the owner invites one: People → Invite a psychologist), they:

1. open **Rule** and adjust the values to how their service works;
2. open **Settings → Service details** and fill in the service's name, place, hours and contact, which students see on "Need to talk?".

Neither the owner nor a university's administration ever sees anything about health, not even anonymous averages: no screen, no function, no table (`supabase/tests/health.test.mjs` calls every health function as an admin and as the owner and expects a refusal). The earlier optional campus-trends view is removed by `20261202000100_no_campus_trends.sql`.

## 10. News, Campus and Study (nothing to deploy)

These run on the migrations from step 4 (`20261130000100_announcements.sql`, `…0200_campus.sql`, `…0300_study.sql`).

- **File storage:** the study migration creates a private Storage bucket named `resources` (50 MB per file) and its access rules. Check in Supabase → Storage that the bucket exists. If you applied the migrations through a tool that skipped Storage, run the last block of `20261130000300_study.sql` again in the SQL editor.
- **Lost-and-found photos:** `20261204000100_lost_photos.sql` creates a second private bucket, `lost-photos` (JPEG, 5 MB), with its own rules. Check it exists too; if not, run that file's last block again.
- **Clubs** appear once an approved club account signs in for the first time (step 7). Students follow them from News → Clubs.
- **Focus-timer sounds** are already in `assets/sounds/`. To regenerate them: `npm run sounds`.

## 11. Demo data (optional, for a presentation)

`supabase/seed/demo.sql` creates **Demo University of Tunis** with everything a demo needs: administration news (one post per flag), four clubs with upcoming events, lost-and-found posts, maintenance reports, study groups, and three students who share their check-ins. Two of them had a hard week, so a psychologist at the demo university sees them by name. Everything is fictional, and the seeded people can't sign in.

1. In Supabase → SQL editor, paste `supabase/seed/demo.sql` and run it.
2. Sign up to the demo university with any `@example.org` address (student). With a Clerk **development** instance, use test addresses like `amira+clerk_test@example.org`: Clerk sends no email and the code is always `424242`.
3. For the staff side, use addresses that reach your own inbox (most email services deliver `you+anything@…` to you), because these accounts come in through an emailed link. With the app running:
   ```bash
   npm run invite -- --role psychologist --email you+psy@gmail.com  --university demo --name "Dr. Leila Ben Salah"
   npm run invite -- --role club         --email you+club@gmail.com --university demo --club "Robotics Club"
   ```
   Open each link on the computer running the app and set a password. The psychologist sees Sami and Ines, who had a hard week; the club account posts as the Robotics Club. The owner can also approve applications and invite psychologists from the console, for any university.

**Four test accounts (development instance only).** After the demo data, run `supabase/seed/test-accounts.sql` in the SQL editor. Then sign up in the app (Create an account → Student) with each address, any password of 15 characters or more, and the code `424242` (Clerk development instances accept it for `+clerk_test` addresses and send no email):

| Address | Becomes |
|---|---|
| `unify.student+clerk_test@example.org` | a student at Demo University |
| `unify.club+clerk_test@example.org` | the club account of "Test Club" |
| `unify.admin+clerk_test@example.org` | the administration of Demo University: posts news, follows up on reports (sets up two-step sign-in with an authenticator app first) |
| `unify.psychologist+clerk_test@example.org` | a psychologist, who sees Sami and Ines |

Never run it on a production instance: anyone who knows the addresses could claim them.

To start over, or to take the demo out, run `supabase/seed/remove-demo.sql`. It removes everything seeded, including follows, group memberships and messages that real accounts made with seeded ones. The demo university stays only if real accounts have joined it.

## 12. Push notifications for club posts (optional)

Students who follow a club get a notification when it posts, on phones only. The app asks for permission the first time a student follows a club, and each student can switch it off in Settings → Notifications. The notification carries the club's name and the post's title, nothing else. Expo Go on Android can't receive remote pushes (SDK 53 and later), so test on a `preview` build: `npx eas-cli login`, `npx eas-cli init`, then `npx eas-cli build --profile preview` (an installable APK; no development client needed).

1. **The database** is ready once the migrations from step 4 ran (`20261203000100_club_push.sql`).
2. **The EAS project:** `npx eas-cli init` writes `extra.eas.projectId` into `app.json`. The app needs it to get a push token.
3. **Android (FCM):** in the Firebase console, create a project, add an Android app with the package `org.unify.app`, download `google-services.json` into the repo root and add `"googleServicesFile": "./google-services.json"` under `android` in `app.json`. Then upload the FCM V1 service-account key to EAS: `npx eas-cli credentials` → Android → production → Google Service Account → FCM V1.
4. **iOS (APNs):** `npx eas-cli credentials` → iOS → Push Notifications: let EAS create the key (needs the Apple Developer account).
5. **The Edge Function:** `npx supabase functions deploy notify-club-post --no-verify-jwt`, then `npx supabase secrets set PUSH_WEBHOOK_SECRET=<a long random string>`. Keep that string in your own notes or `.env`; never paste it into chat. If you turned on "Enhanced push security" at expo.dev, also set `EXPO_ACCESS_TOKEN`.
6. **The webhook:** Supabase → Database → Webhooks → Create a new hook: table `public.announcements`, event **Insert**, type **Supabase Edge Functions**, function `notify-club-post`, method POST, and add the HTTP header `x-unify-webhook-secret` with the same string as in step 5.
7. **Try it:** on a phone with a preview build, sign in as a student, follow a club and allow notifications; then post as that club. The function's logs (Supabase → Edge Functions → notify-club-post) show how many phones it sent to.

Each post is sent once, only to active students at the post's university who follow the club, and only within a day of posting. Phones that Expo reports as no longer registered are forgotten. Signing out unlinks the phone.

## Troubleshooting

| You see | Fix |
|---|---|
| "Add your keys to start" | One of the three `EXPO_PUBLIC_*` values is empty. Restart `npm start` after editing `.env`. |
| "The database didn't accept the sign-in token" | Step 3.2 (Clerk as third-party auth in Supabase) or step 2.1 (Supabase integration in Clerk) is missing. |
| "The sign-in token has no email" | Step 2.2: add the `email` claim. Then sign out and back in. |
| "The database tables aren't there yet" | Step 4. |
| "permission denied for table …" (in the app or from `npm run db:seed`) | The grants are missing: apply every migration, including `20261205000100_explicit_grants.sql` (step 4). |
| A lost-and-found photo won't upload ("new row violates row-level security policy for table objects") | Apply `20261205000200_storage_read_rules.sql` (step 4). |
| The app still shows "Preview mode" | `EXPO_PUBLIC_DEV_PREVIEW_ROLE` in `.env` must be empty. Restart `npm start`. |
| "This email isn't on the list" | The domain isn't seeded (step 5), or it's a typo. |
| Approving works but "the email function isn't set up yet" | Step 7. Meanwhile the person can sign up with the invited email. |
| An administration application says "Use your official staff address" | Add the university's staff domain: `insert into university_domains (domain, university_id, kind) values ('staff.example.tn', '<university id>', 'staff');` |
| Arabic doesn't flip the layout on Android in Expo Go | Close Expo Go fully and reopen it. Native RTL switches on a cold start. |

## Previewing without keys (development only)

Set `EXPO_PUBLIC_DEV_PREVIEW_ROLE` in `.env` to `student`, `admin`, `psychologist`, `club`, `owner` or `signed-out`. The app renders the real screens with a stand-in session and no backend, under a "Preview mode" strip. Production builds ignore it (`__DEV__` is false there).
