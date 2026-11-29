# Setting up Clerk and Supabase

About 20 minutes. You need a Clerk account and a Supabase project, both free tier.
Copy `.env.example` to `.env` as you go. Never commit `.env`.

## 1. Clerk: create the application

1. In the Clerk dashboard, create an application. Sign-in options: **Email** with **Password**. Turn off phone, username and social logins for now.
2. **User & authentication → Email**: require **email verification at sign-up**, with the **email verification code** method (the app's verify screen expects a 6-digit code).
3. Copy the **Publishable key** into `.env` as `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`.
4. Copy the **Secret key** into `.env` as `CLERK_SECRET_KEY`. It's only used by server code (milestone 2 Edge Functions) and never ships in the app.

## 2. Clerk: connect it to Supabase

1. **Integrations → Supabase**: activate it. Clerk's session tokens then carry `"role": "authenticated"`, which Supabase needs. Note the **Clerk domain** it shows (like `your-app.clerk.accounts.dev`).
2. **Sessions → Customize session token**: add the email claim. The database uses it to check the university domain on first sign-in:

   ```json
   {
     "email": "{{user.primary_email_address}}"
   }
   ```

   Without it, the app says "The sign-in token has no email".

## 3. Supabase: trust Clerk

1. Create a Supabase project (pick the region closest to Tunisia, e.g. Frankfurt).
2. **Authentication → Sign In / Providers → Third-party auth → Add provider → Clerk**, and paste the Clerk domain from step 2.
3. Clerk is the only identity provider, so **turn off Supabase Auth's own sign-ups** (disable the Email provider), and no second door exists.
4. **Project Settings → API**: copy the **Project URL** to `EXPO_PUBLIC_SUPABASE_URL` and the **anon** key (or the newer **publishable** key) to `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Copy the **service_role** key to `SUPABASE_SERVICE_ROLE_KEY` (scripts only, never the app).

## 4. Supabase: create the tables

Pick one:

- **SQL editor (simplest):** open each file in `supabase/migrations/` in name order, paste it into the SQL editor and run it.
- **Supabase CLI:**
  ```bash
  npx supabase login
  npx supabase init            # keeps the existing supabase/migrations folder
  npx supabase link --project-ref <your-project-ref>
  npx supabase db push
  ```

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

Approving an application creates an invitation. To have Clerk email it, deploy the small
server function that holds your Clerk secret key:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase functions deploy send-invitation --no-verify-jwt
npx supabase secrets set CLERK_SECRET_KEY=sk_... APP_URL=https://<where the web app is hosted>
```

`--no-verify-jwt` is right here: the function forwards the admin's Clerk token to Postgres,
which checks it on every query. Until the function is deployed, approved people can still
sign up with the invited email address, and they get their account type automatically.

## 8. The first admin of a university (owner bootstrap)

The owner approves each university's first administration account. Create the owner's
invitation once, then sign up with that email:

```bash
OWNER_EMAIL=you@example.com UNIVERSITY_SLUG=isi npm run owner:invite
```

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

Health runs entirely in Postgres (migration `20261129000100_health_core.sql`, applied with the others in step 4). Every university starts with placeholder values for the rule that decides when a sharing student appears to the psychologists (the last 7 days; low mood on 4, poor sleep on 5 or high stress on 5 of them). Once a psychologist account exists (invite one from the admin console: People → Invite a psychologist), they:

1. open **Rule** and adjust the values to how their service works;
2. open **Settings → Service details** and fill in the service's name, place, hours and contact, which students see on "Need to talk?".

Admins and the owner never see anything about health, not even anonymous averages: no screen, no function, no table (`supabase/tests/health.test.mjs` calls every health function as an admin and as the owner and expects a refusal). The earlier optional campus-trends view is removed by `20261202000100_no_campus_trends.sql`.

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
3. For the staff side, invite yourself from the admin console with a `@staff.example.org` address (for example `care+clerk_test@staff.example.org` as a psychologist), or make the first admin with `npm run owner:invite` (step 8).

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
| "This email isn't on the list" | The domain isn't seeded (step 5), or it's a typo. |
| Approving works but "the email function isn't set up yet" | Step 7. Meanwhile the person can sign up with the invited email. |
| An administration application says "Use your official staff address" | Add the university's staff domain: `insert into university_domains (domain, university_id, kind) values ('staff.example.tn', '<university id>', 'staff');` |
| Arabic doesn't flip the layout on Android in Expo Go | Close Expo Go fully and reopen it. Native RTL switches on a cold start. |

## Previewing without keys (development only)

Set `EXPO_PUBLIC_DEV_PREVIEW_ROLE` in `.env` to `student`, `admin`, `psychologist`, `club`, `owner` or `signed-out`. The app renders the real screens with a stand-in session and no backend, under a "Preview mode" strip. Production builds ignore it (`__DEV__` is false there).
