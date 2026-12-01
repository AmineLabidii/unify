# Product

<!-- impeccable:product-schema 1 -->

> Source: the build brief in `docs/BRIEF.md` (IEEE SIGHT "Vision 17.0"). Facts below come from that brief. Lines marked *(inferred)* are reasonable choices made without a separate interview, because the brief says "make the reasonable choice, state it, and continue". Confirm or correct them at a milestone review.

## Platform

adaptive

One Expo codebase ships to iOS, Android and the web. One brand language across all three, with each OS keeping its own guarantees: safe areas, system Back and edge-swipe back, Reduce Motion, font scaling, touch-target minimums.

## Stack

Brief-pinned: Expo (latest SDK, currently 58) + Expo Router + TypeScript, NativeWind, Clerk (`@clerk/expo`, the renamed `@clerk/clerk-expo`), Supabase (Postgres, Storage, RLS), i18next with expo-localization, victory-native for health charts (built with react-native-svg instead, which the owner agreed to; see docs/HANDOFF.md, decision 14). Auth calls sit behind one internal module so the provider can be swapped.

## Users

- **Students** at Tunisian universities (primary). They sign up with a verified university email, use all five tabs, and pick an alias or their real name outside Health. They live between Arabic, French and English, mostly on Android phones *(inferred)*, often on campus Wi-Fi or mobile data.
- **Clubs**: one account per club (a Clerk Organization). They post events (hackathons, competitions, workshops, shows) to the club stream, and students can follow them.
- **Administration** (role `admin`): a university's own account, like a club's, one or more per university. It posts the administration's news (Important, Opportunity, Deadline, Info) and moves maintenance reports along. 2FA required. Never sees health data. (Changed by the owner on 2026-12-01: it no longer approves accounts, moderates or reads the audit log. See HANDOFF, decision 36.)
- **Psychologists**: university-provided. They see only opted-in students whose check-ins cross a threshold that the psychologist configures.
- **Owner** (role `owner`): the Unify team, one or more accounts. Approves every club, administration and psychologist account, sends and withdraws invitations, pauses and closes accounts, moderates posts, lost-and-found and shared folders, manages universities, and reads the whole audit trail. 2FA required. Never sees health data.

## Product Purpose

A student-life app with mental well-being at its core (SDG 3, supporting SDG 4). Everyday campus life (announcements, study resources and groups, lost and found, maintenance reports) brings students in daily. A private daily check-in sits at the centre. Success means students check in honestly because they trust the privacy model, and shy students who would never book a psychologist still get a human reaching out when they are struggling, but only if they chose that.

## Positioning

Well-being is the core, and the privacy model is the mechanism: check-ins are private by default, nothing ever diagnoses or labels a student, and a gentle, human-reviewed signal reaches a psychologist only after explicit opt-in. The threshold belongs to the psychologist, not the code. Admins never see health data. A campus portal that bolts on a mood tracker cannot truthfully copy this.

## Operating Context

- Daily rituals: checking announcements (exam dates, deadlines, opportunities), a short check-in (mood, sleep, stress), finding a study group before exams, reporting broken equipment, looking for a lost item.
- Universities differ a lot in size and budget. The app must be low-cost, community-hostable (open-source Supabase, static web build), and maintainable by a 2–3 student team.
- Trust layer: club and admin accounts are never self-service. A public application goes to a pending queue, the owner (the Unify team) approves, rejects or asks for more information, and approval sends a Clerk invitation followed by forced password setup. Every privileged action writes an audit event, and the audit log is viewable for transparency.

## Capabilities and Constraints

- Five tabs: Home, Health, Study, Campus, Announcements.
- Account types at sign-up: Student (self-signup with a university email), Club, Administration and Psychologist (apply, the Unify team verifies, then an invitation). Added by the owner on 2026-11-28; see docs/BRIEF.md → Owner additions.
- Students follow clubs. Followed clubs' events lead Home's "Coming up" and get a "Following" filter in Announcements.
- Health: daily check-in → personal weekly and monthly trends (visible only to the student) → opt-in consent → threshold set by the psychologist → psychologist dashboard with named flags and reach-out or booking.
- The consent screen must state exactly: "If your check-ins suggest you're struggling, a university psychologist will see your name and summary and may reach out to you."
- No diagnosis, ever. The brief allowed optional anonymized aggregates for groups of 20 or more, behind a flag; the owner said no on 2026-11-28, so admins get no health numbers at all.
- RLS everywhere, strictest on `health_*`. All user-linked rows are keyed by the Clerk user ID.
- English first. Arabic and French follow, with full RTL.
- Original work. No lorem ipsum.
- Open: the product name. The brief uses both "Unify" (title) and "CampusNest" (body). The build uses **Unify**, kept in one constant *(inferred)*.

## Brand Commitments

Pinned by the brief: warm, friendly, approachable, a little delightful, confident and modern, never childish, never institutional. Human microcopy ("How are you feeling today?", not "Submit daily metrics"). One friendly primary, a fresh calming green as the well-being anchor, plus a warm secondary accent, on soft warm neutrals. Full light and dark themes, both warm. A soft, rounded visual language with gentle elevation. A friendly, readable typeface with character. Icon-only with a rounded icon set, no emoji. Mobile-first five-tab bottom navigation, and a spacious web layout that is never a stretched phone screen. Anti-references: purple gradients, glassmorphism clichés, centered-everything hero screens, generic "AI SaaS" templates.

## Evidence on Hand

None yet: no real university data, logos, partner names, testimonials or statistics. Do not invent any. University names and email domains come from configuration (`UNIVERSITY_EMAIL_DOMAINS`) and seed data.

## Product Principles

1. Private by default, and say so plainly. Every sharing boundary is explicit, reversible and written in human words.
2. Never label a student. The app raises a gentle signal and a human makes the judgment.
3. Humans own the thresholds. Psychologists configure them; nothing sensitive is hard-coded.
4. Cheap to run and easy to hand over. Prefer boring, open, self-hostable parts that a student team can maintain.
5. Every screen does one real job on the real backend. Fewer working features beat many stubs.

## Accessibility & Inclusion

WCAG AA contrast in both themes, correct RTL mirroring for Arabic, dynamic type (OS font scaling), screen-reader labels on every control, comfortable touch targets (44 pt iOS / 48 dp Android minimum). Friendliness must never cost usability.
