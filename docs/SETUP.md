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

## Troubleshooting

| You see | Fix |
|---|---|
| "Add your keys to start" | One of the three `EXPO_PUBLIC_*` values is empty. Restart `npm start` after editing `.env`. |
| "The database didn't accept the sign-in token" | Step 3.2 (Clerk as third-party auth in Supabase) or step 2.1 (Supabase integration in Clerk) is missing. |
| "The sign-in token has no email" | Step 2.2: add the `email` claim. Then sign out and back in. |
| "The database tables aren't there yet" | Step 4. |
| "This email isn't on the list" | The domain isn't seeded (step 5), or it's a typo. |
| Arabic doesn't flip the layout on Android in Expo Go | Close Expo Go fully and reopen it. Native RTL switches on a cold start. |

## Previewing without keys (development only)

Set `EXPO_PUBLIC_DEV_PREVIEW_ROLE` in `.env` to `student`, `admin`, `psychologist`, `club`, `owner` or `signed-out`. The app renders the real screens with a stand-in session and no backend, under a "Preview mode" strip. Production builds ignore it (`__DEV__` is false there).
