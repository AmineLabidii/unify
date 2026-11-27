# Handoff: read this first

This file is how work on Unify continues across sessions and people. Update it at the end of
every milestone: status, decisions, gotchas, next steps.

## Status

| Milestone | State |
|---|---|
| 1. Skeleton (Expo on web + phone, Clerk login, role routing, i18n/RTL shell, design system, five tabs) | **Built, waiting for the owner's approval.** Verified on the web in a real browser. Not yet run against real Clerk/Supabase keys or on a phone in Expo Go. |
| 2. Trust layer | **Built** (the owner said to keep going). Not yet run against real keys. See "Milestone 2 progress" below. |
| 3. Health core | Not started. Notes below. |
| 4. Other tabs on the real backend | Not started. |
| 5. Finish (a11y pass, full AR/FR, seed data, README, handover) | Not started. |

**Working rule from the brief:** after each milestone, stop and summarize for approval before
starting the next. Ask the owner for environment values when a milestone needs them. When
something is ambiguous, make the reasonable choice, state it, and continue.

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
npm run typecheck        # tsc --noEmit (keep it clean)
npm run test:db          # runs every migration in an in-process Postgres and tests RLS
npm run check:contrast   # WCAG AA for every palette pairing, both themes
npm run icons            # regenerates app icons from the mark
npm run db:seed          # adds a university + email domains from .env (service-role key)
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
9. **Announcements tab label**: "News" on the narrow bottom bar (the full word doesn't fit 5 tabs at 360 px), "Announcements" on the rail, the screen title and for screen readers.
10. **Web output is `single`** (static SPA). It can be hosted anywhere cheap, with SPA fallback to `index.html`.
11. **Data fetching: TanStack Query.** The cache is cleared whenever the signed-in user changes.
12. **Dates:** weeks start on Monday, and formatting goes through `Intl` with `en-GB`, `fr-TN` and `ar-TN` (Latin digits in Arabic, as in Tunisia).
13. **Device language is the default**, then the saved choice. Strings missing in fr/ar fall back to English until milestone 5 fills them.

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

## What's in the repo

```
src/app/                      Expo Router routes
  _layout.tsx                 providers: fonts → language → theme → auth → query → navigation
  index.tsx                   the gate: session + profile → role home, or an explanation
  (auth)/                     welcome, sign-in, sign-up, verify-email (signed-out only)
  (student)/                  five tabs: home (+settings), health, study, campus, announcements
  admin/ care/ owner/ club/   staff areas (guarded by role), each with settings
  not-eligible.tsx, account-status.tsx, +not-found.tsx
src/lib/
  auth/                       the auth facade (index.ts) + Clerk implementation + dev preview
  supabase.ts                 one client; sends the Clerk token on every request
  profile.ts                  useProfile(): ensure_my_profile RPC, typed errors
  roles.ts, env.ts, query.tsx, storage.ts, universities.ts
src/theme/                    palette.js (colour truth), tokens.ts, ThemeProvider, fonts, web styles
src/i18n/                     i18next setup, LanguageProvider (RTL), locales/en|fr|ar.json
src/components/               ui/ (Text, Button, TextField, Segmented, ListRow, Notice…),
                              layout/, navigation/ (TabBar: bottom bar + rail), brand/ (Logo, Mosaic),
                              home/WeekStrip, auth/, area/, settings/, system/
supabase/migrations/          SQL migrations (run in order)
supabase/tests/               PGlite harness + RLS tests (npm run test:db)
scripts/                      seed-university, generate-icons, check-contrast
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
- [ ] **Follow-up (security):** enforce two-step server-side too. Clerk session tokens carry `fva` (factor-verification age); add a check in `app.can_manage()` that the second factor was verified (`(auth.jwt()->'fva'->>1)::int >= 0`), once the claim is confirmed in real tokens. Today the console is gated client-side, and Clerk requires the code at every sign-in once it's enabled.
- [ ] Verify end to end with real keys: apply → approve → invitation email → accept → role; two-step setup on a real phone.

How an approved account gets its role: approval creates an `account_invitations` row for the applicant's email. The first time anyone signs in with that verified email, `ensure_my_profile()` turns the invitation into a profile with that role (and `club_id` for clubs). Club accounts need their own email address (the club's), separate from any student account.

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

## Milestone 3 notes: health core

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
- Default threshold values for psychologists to start from (milestone 3).
