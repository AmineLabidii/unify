# Unify

A student-life app for Tunisian universities, with mental well-being at its centre. One
Expo codebase for iOS, Android and the web. Built for the IEEE SIGHT "Vision 17.0" challenge
(SDG 3, supporting SDG 4).

Students get five sections: **Home**, **Health**, **Study**, **Campus** and **Announcements**.
Health is a short daily check-in that stays private by default. A university psychologist sees
a student only if that student opted in and their own check-ins cross a threshold the
psychologist set. Nothing ever diagnoses or labels anyone, and neither the owner nor a university's administration ever sees health data.

> **Status:** milestones 1 to 4 are built and checked in the dev preview, and milestone 5 is done
> as far as a cloud session can take it: accessibility, translations, demo data, moderation,
> server-side two-step, build profiles, an offline cache, the focus-timer notification, club-post
> push notifications and lost-and-found photos. What's left needs real Clerk and Supabase keys, a
> phone, or a native speaker. See [docs/HANDOFF.md](docs/HANDOFF.md) → "Next steps"

## What's inside

- **Students:** a daily check-in (mood, sleep, stress) with private trends; opt-in sharing with the university's psychologists, in the brief's exact words; "Need to talk?" with emergency numbers; News from the administration and clubs (follow clubs, upcoming events on Home); Lost and found and maintenance reports; shared and private study folders, a study-group finder and a focus timer with sounds (on phones, a notification when time is up). Home, News, Campus and Study open offline with the last data; health data is never stored on the device.
- **Clubs:** a studio to post events (hackathons, competitions, workshops, shows, talks).
- **Administration** (a university's own account, like a club's): posts the administration's news (Important, Opportunity, Deadline, Info) and follows up on maintenance reports. Two-step sign-in required. No health data, ever.
- **Psychologists:** the students who share and meet the rule (which they set), by name; reach out with times to choose from; booked chats; private notes.
- **Owner** (the Unify team, one or more accounts): approves every club, administration and psychologist account, sends and withdraws invitations, pauses and closes accounts, moderates posts, lost-and-found and shared folders, keeps the audit log, and manages universities and their email domains, across the whole platform. Two-step sign-in required. No health data, ever.

## Quick start

```bash
npm install
cp .env.example .env     # then fill it in: docs/SETUP.md walks through it
npm start                # w = web, or scan the QR code with Expo Go
```

No keys yet? Put `EXPO_PUBLIC_DEV_PREVIEW_ROLE=student` (or `signed-out`) in `.env` to look
around the real screens without a backend. Development builds only.

## Stack

| Layer | Choice | Why |
|---|---|---|
| App | Expo SDK 58, Expo Router, TypeScript | One codebase for iOS, Android and web |
| Styling | NativeWind 4 (Tailwind) with CSS-variable themes | Light and dark from one palette file |
| Identity | Clerk (`@clerk/expo`), behind `src/lib/auth` | Email verification, sessions, 2FA, Organizations. Swappable. |
| Data | Supabase (Postgres, Storage, RLS) | Open source and self-hostable. RLS keys off the Clerk user ID. |
| Language | i18next + expo-localization | English, French and Arabic with full RTL |

## Scripts

| Command | What it does |
|---|---|
| `npm start` / `npm run web` | Dev server (all platforms / web only) |
| `npm run typecheck` | TypeScript check |
| `npm run test:db` | Runs the migrations in an in-process Postgres and tests the RLS policies |
| `npm run check:contrast` | Checks every colour pairing against WCAG AA, light and dark |
| `npm run check:i18n` | Checks French and Arabic against English (keys, variables, plural forms, nesting) and the plural rules used on phones |
| `python3 scripts/a11y-scan.py <role>` | axe-core accessibility scan of every screen of a role (dev preview) |
| `npm run sounds` | Regenerates the focus-timer sounds |
| `npm run db:seed` | Adds a university and its email domains from `.env` |
| `npm run icons` | Regenerates the app icons from the logo mark |
| `npm run export:web` | Static web build in `dist/` |

## Project map

- `src/app`: screens and routes (Expo Router)
- `src/lib`: auth facade, Supabase client, profile and roles, env
- `src/theme`: palette, tokens, theme provider, fonts
- `src/i18n`: translations and RTL handling
- `src/components`: the design system and shared pieces
- `supabase/migrations`: the database, with tests in `supabase/tests` and demo data in `supabase/seed`
- `docs/`: [BRIEF](docs/BRIEF.md) (the original brief), [SETUP](docs/SETUP.md), [HANDOFF](docs/HANDOFF.md)
- `PRODUCT.md`, `DESIGN.md`: product truth and the design system

## Privacy, in one paragraph

Check-ins belong to the student. Postgres row-level security means only the student can read
them. If a student opts in, a psychologist can see their name and a summary, and only after
the psychologist's own threshold is crossed. Every privileged action writes to an append-only
audit log that even the database owner can't edit.

## License

Not chosen yet. Original work by the Unify team.
