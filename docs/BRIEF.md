# Original build brief (verbatim)

> This is the brief the project was started from, kept word for word so every session works
> from the same source. Where the build made a choice the brief left open, see
> docs/HANDOFF.md → "Decisions".

---

# BUILD: Unify— cross-platform student-life app (iOS + Android + Web)

You are a senior full-stack engineer and product designer. Build a working prototype of CampusNest, a student-life platform for Tunisian universities with mental well-being at its core. Work in milestones; after each, STOP and summarize for my approval before starting the next. Produce a real, runnable app — never mockups.

## Context & values to honor
IEEE SIGHT "Vision 17.0" challenge. Primary SDG 3 (well-being), supporting SDG 4 (education). Architecture and copy must respect: low cost, community-hostable, easy to maintain, original work, equity, privacy, transparency, and scalability across universities of different size/budget. Team is 2–3 students on a tight timeline — favor a few genuinely working features over many stubs, but wire every screen to the real backend.

## Platforms
One codebase targeting iOS, Android, and Web.

## Stack (use this unless you hit a hard blocker — then explain and choose)
- Expo (latest SDK) + Expo Router + TypeScript — single codebase for all three platforms.
- NativeWind (Tailwind for React Native) for cross-platform styling.
- Clerk (@clerk/clerk-expo) for auth/identity: email verification, sessions, 2FA for admins, and Organizations (for clubs).
- Supabase (Postgres + Storage + Row-Level Security) for all data and files — open-source/self-hostable (satisfies "community-hosted"), instant cross-platform APIs, file storage for study resources, RLS for privacy. Integrate Clerk → Supabase via Clerk-issued JWTs so RLS keys off the Clerk user ID.
- i18n: expo-localization + react-i18next; full RTL via I18nManager. Author English first; structure for Arabic + French.
- Charts: victory-native + react-native-svg for health trends.
- Put all auth calls behind one thin internal module so the provider can be swapped later.

## Roles
- Student — self-signup with a verified university email (domain allowlist); uses all tabs; outside Health, chooses alias or real name.
- Club — one account per club (a Clerk Organization); posts to the club announcement stream (post-moderation).
- Admin — approves accounts, moderates, manages announcements; 2FA required; NO access to health data, ever.
- Psychologist — university-provided; sees only opted-in students flagged past threshold; no admin powers.
- Owner — bootstraps the first admin per university (gated by an official university email); root of the audit trail.

## Auth & approval flow
Student: Clerk sign-up → email domain checked against the university allowlist → in.
Club/Admin are NOT self-service: public application form (organization, contact, proof of legitimacy, university) → pending queue → admin approves / rejects / requests more info → approval issues a Clerk invitation → invitee completes forced password setup. Owner creates the first admin the same way, gated by an official university email. Every privileged action writes an audit event; support suspension and revocation; make the audit log viewable (transparency).

## Health model (sensitive core — implement exactly)
- Daily check-in: mood, sleep, stress. Private to the student BY DEFAULT.
- Personal weekly/monthly trends shown ONLY to the student.
- NO diagnosis, ever — the app never labels a student; it only raises a gentle signal.
- Opt-in: a student may allow the university psychologist to review their check-ins. The opt-in screen must state plainly: "If your check-ins suggest you're struggling, a university psychologist will see your name and summary and may reach out to you."
- Threshold: a simple rule over self-reports (e.g., sustained low mood/sleep), with values CONFIGURABLE BY THE PSYCHOLOGIST, not hard-coded — the human owns the judgment.
- When an opted-in student crosses the threshold, they surface to the psychologist BY NAME with a summary, for human review and optional outreach/booking (built for shy students who won't book themselves).
- Admins see NOTHING about health. (Optional, behind a flag: anonymized aggregates only for groups ≥ 20, never individuals.)
- Health data lives in Supabase under RLS so only the student — and, for opted-in flagged students, the assigned psychologist — can read it.

## Tabs & features (FIVE tabs)
- Home — a friendly dashboard pulling from everything else: important announcements, reminders, wellbeing status, upcoming events, report status. Every item deep-links to its section.
- Health — the full flow above (check-in → trends → opt-in → threshold → psychologist dashboard with named flags + reach-out/booking).
- Study — Resources (public/private folders of many files, view-in-app + download); study-group finder; customizable Pomodoro (sounds, music, backgrounds).
- Campus — Lost & Found; maintenance Reports.
- Announcements — its OWN tab, with two streams: administration (flags: Important / Opportunity / Deadline / Info) and clubs (hackathons / workshops / shows), with post-moderation.

## Fidelity
Fully working: auth + approval + audit; the entire Health flow. Real screens on the real backend with lighter logic: Home, Study, Campus, Announcements. It must be one real app on a live database, not mock screens, with the well-being core the most complete.

## DESIGN DIRECTION — cool, warm, friendly, and NOT AI-generated (top priority)
Students should feel this app is made for them — approachable, human, and a little delightful — while still looking polished and intentional, never a generic "AI SaaS" template. LOAD AND FOLLOW these skills and apply their principles across native and web: taste-skill:design-taste-frontend, anthropic-skills:impeccable, anthropic-skills:ui-ux-pro-max, anthropic-skills:emil-design-eng, anthropic-skills:frontend-design, and dataviz (health charts). Verify the web build in a real browser with anthropic-skills:webapp-testing.

Feel & personality:
- Warm and friendly, not institutional or austere. Confident and modern with a touch of playfulness — friendly, never childish.
- Friendly, human microcopy throughout — encouraging and supportive, especially in Health ("How are you feeling today?" not "Submit daily metrics").
- A soft, rounded visual language: generously rounded corners, gentle elevation/soft shadows, comfortable touch targets, cozy spacing.

Color & type:
- A warm, cheerful palette built on ONE friendly primary (a fresh, calming green as the well-being anchor) plus a warm secondary accent for energy; soft, warm neutrals rather than cold grays. Full light AND dark themes, both feeling warm.
- Typography with character and warmth — a friendly, highly readable typeface, strong but approachable hierarchy, never cramped.
- Optional tasteful spot illustrations or a subtle recurring motif for warmth. ICON-ONLY, NO EMOJI (use a friendly, rounded icon set).

Layout & motion:
- Mobile-first with a friendly five-tab bottom navigation (clear active state, large tap targets). On web, a spacious, welcoming layout — never a stretched phone screen.
- Smooth, gently rewarding micro-interactions (soft springs, subtle celebratory feedback on a completed check-in) — delightful but never distracting.
- One clear focus per screen. Real, friendly content — never lorem.

Non-negotiables:
- Have a genuine point of view; avoid purple gradients, glassmorphism clichés, and centered-everything hero screens.
- Accessibility: WCAG AA contrast, correct RTL mirroring, dynamic type, screen-reader labels — friendliness must never cost usability.

## Data model (Supabase/Postgres — refine as needed)
user_profiles, account_applications, audit_events, health_checkins, health_consent, burnout_thresholds, psych_flags, announcements, resources (+ Storage), lost_items, maintenance_reports, study_groups, pomodoro_prefs. All user-linked rows key off the Clerk user ID; apply RLS everywhere, strictest on health_*.

## Environment (I will provide real values)
CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, UNIVERSITY_EMAIL_DOMAINS, and default threshold values (use sensible placeholders the psychologist can edit).

## Milestones (STOP for my approval after each)
1. Skeleton — Expo app runs on web + phone (Expo Go); Clerk login; role-based routing; i18n/RTL shell; the friendly design system + five-tab navigation.
2. Trust layer — application → pending → approve/invite → forced setup; audit log; owner bootstrap; suspend/revoke.
3. Health core — check-in, trends, opt-in consent, psychologist-configurable threshold, psychologist dashboard (named flags + booking/reach-out), RLS locked down.
4. Other tabs — Home, Study, Campus, Announcements on the real backend.
5. Finish — accessibility pass, Arabic + French strings, seed data, README + handover.

## Rules
Keep it runnable at every milestone (npm install, then a documented start command). Prefer clarity and maintainability — students will maintain this. If something is ambiguous, make the reasonable choice, state it, and continue. Ask me for the environment values when you reach the milestone that needs them.

---

## Owner additions (2026-11-28, after milestone 1)

The owner's message, verbatim:

> ALSO we can create whether student club or administration account
> for clubs they post their new events hackatons competiotons ect and students can follow them and for administration they sign in and post what is new and everything

How the build reads it (a stated choice; the owner can change it):

1. **Three account types at sign-up.** "Create account" opens a chooser: **Student**, **Club**, **Administration**, each with one line on what happens next.
   - **Student:** self-signup with a university email (already built).
   - **Club** and **Administration:** verified before they can post, as the original brief requires ("Club/Admin are NOT self-service"). The choice opens the application form, the university approves it, and approval sends the invitation. Without that check, anyone could post as "the administration".
2. **Clubs post events:** hackathons, competitions, workshops, shows, talks and more, each with a date and time, a place or "online", and an optional sign-up link.
3. **Students follow clubs.** A club profile has a Follow button, Announcements gets a "Following" filter, and Home's "Coming up" shows upcoming events from followed clubs first.
4. **Administration signs in and posts news** with the brief's flags (Important, Opportunity, Deadline, Info).
