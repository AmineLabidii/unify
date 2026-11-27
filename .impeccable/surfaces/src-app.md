---
version: 1
slug: "src-app"
primary_target: "src/app"
related_targets: []
---

## Scope

The Unify app shell and its first surfaces: auth (welcome, sign in, sign up, verify), the student five-tab shell (Home, Health, Study, Campus, Announcements), staff area shells (admin, care, owner, club), settings. Visitor mode: **Operate** (students and staff complete tasks). Audience, job and constraints live in PRODUCT.md.

## Direction contract

THESIS: Unify is a mosaic. Every day, club and student is one soft tile, and the app is where they fit together. Well-being sits at the centre of the shell, not in a corner. It refuses the category defaults: pastel-lavender wellness blobs with mood emoji, and the grey campus portal with one accent colour.

OWN-WORLD: A citrus-grove palette from Tunisian bitter-orange trees. Fresh leaf green is the anchor (fills #237848, tints #EEF8F1), bitter-orange "zhar" (#F98733) brings energy, and pomegranate, honey and sea are the announcement flags. They sit on warm limestone neutrals (#F5F3EE ground, white surfaces) and on warm olive-black in dark mode (#141511). Rubik across Latin and Arabic. Soft continuous-corner tiles (14–24 radius), soft warm-tinted shadows, Phosphor icons (regular, fill on active).

STORY: Students see what matters today at a glance, trust that Health is private, and reach any section in one tap.

FIRST VIEWPORT: Phone: greeting and date at top start, avatar button at top end. A green "today" band holds this week's seven mosaic tiles (today outlined), then important announcements and coming-up lists. Five-tab bar with a green pill indicator. Web ≥1024 px: a tinted side rail (logo, five sections, account) and a two-column Home.

FORM: Operate shell. seed: none (pinned). Quoted pins: "A warm, cheerful palette built on ONE friendly primary (a fresh, calming green as the well-being anchor) plus a warm secondary accent for energy; soft, warm neutrals"; "A soft, rounded visual language: generously rounded corners, gentle elevation/soft shadows"; "Mobile-first with a friendly five-tab bottom navigation"; "Optional tasteful spot illustrations or a subtle recurring motif". The open dimensions (exact hues, typeface, motif) were decided under the user's standing instruction "make the reasonable choice, state it, and continue", because the decision page cannot reach the user's browser from this cloud session. Signature move: the mosaic tile, used for the Home week strip, the check-in tile that settles into place (M3), the trends mosaic calendar (M3) and tile-built empty-state illustrations.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Product name: Unify vs CampusNest (using Unify).
- Native screenshots need the Simulator or emulator; this session can only verify the web build.
