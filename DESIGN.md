---
name: Unify
description: Campus life, with room to breathe. A warm student-life app with well-being at its centre.
colors:
  ground: "#F6F5F1"
  surface: "#FFFFFF"
  surface-2: "#EFEDE7"
  tint: "#EAF5EE"
  band: "#1F6B41"
  band-ink: "#FFFFFF"
  band-ink-2: "#CFE9D9"
  line: "#E4E1D9"
  outline: "#8F897E"
  ink: "#23211D"
  ink-2: "#5E5A51"
  ink-3: "#6B665C"
  primary: "#237848"
  primary-pressed: "#1D6040"
  on-primary: "#FFFFFF"
  primary-soft: "#DCF1E3"
  on-primary-soft: "#17482F"
  primary-text: "#237848"
  accent: "#F98733"
  on-accent: "#2A1608"
  accent-soft: "#FFE8D4"
  on-accent-soft: "#7A3412"
  danger: "#B03628"
  danger-soft: "#FBE3DE"
  pomegranate: "#A9372A"
  pomegranate-soft: "#FBE3DE"
  honey: "#8A5A10"
  honey-soft: "#FAEFD8"
  sea: "#28627D"
  sea-soft: "#E1EEF4"
  dark-ground: "#121310"
  dark-surface: "#1B1C18"
  dark-surface-2: "#24251F"
  dark-tint: "#15261B"
  dark-band: "#163A26"
  dark-ink: "#F2F1EA"
  dark-ink-2: "#BDB9AD"
  dark-primary: "#5BBF86"
  dark-on-primary: "#06210F"
  dark-accent: "#FF9D52"
typography:
  display:
    fontFamily: "Rubik_700Bold, Rubik, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: "40px"
    letterSpacing: "-0.6px"
  title:
    fontFamily: "Rubik_700Bold, Rubik, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: "34px"
    letterSpacing: "-0.4px"
  heading:
    fontFamily: "Rubik_600SemiBold, Rubik, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 600
    lineHeight: "28px"
    letterSpacing: "-0.2px"
  subheading:
    fontFamily: "Rubik_600SemiBold, Rubik, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: "24px"
    letterSpacing: "-0.1px"
  body:
    fontFamily: "Rubik_400Regular, Rubik, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
    letterSpacing: "0px"
  body-strong:
    fontFamily: "Rubik_500Medium, Rubik, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: "24px"
    letterSpacing: "0px"
  label:
    fontFamily: "Rubik_500Medium, Rubik, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: "20px"
    letterSpacing: "0px"
  caption:
    fontFamily: "Rubik_400Regular, Rubik, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
    letterSpacing: "0.1px"
  micro:
    fontFamily: "Rubik_500Medium, Rubik, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
    letterSpacing: "0.2px"
rounded:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "32px"
  full: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
  4xl: "40px"
  5xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "48px"
  button-primary-pressed:
    backgroundColor: "{colors.primary-pressed}"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.on-primary-soft}"
    rounded: "{rounded.md}"
    height: "48px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "56px"
    padding: "0 16px"
  tab-indicator:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.on-primary-soft}"
    rounded: "{rounded.full}"
    size: "64px x 32px"
  rail-item-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "48px"
  week-band:
    backgroundColor: "{colors.band}"
    textColor: "{colors.band-ink}"
    rounded: "{rounded.2xl}"
    padding: "20px"
---

# Design System: Unify

## Overview

Unify is a mosaic. Every day, club and student is one soft tile, and the app is where they fit together. The world is a Tunisian bitter-orange grove: fresh leaf green as the calm anchor, the warm orange of "zhar" for energy, and limestone neutrals underneath. The brief pinned a warm, friendly, rounded, never-childish personality with a green primary and a warm accent. Everything below is how that landed in the built app.

The interface is an Operate surface: students come to get things done between classes. Navigation, controls and layout follow platform habits (bottom tab bar on phones, a side rail on wide screens, native stack headers for pushed screens). The brand lives in the palette, the type, the soft continuous corners and one signature move, the mosaic tile.

Source of truth in code: `src/theme/palette.js` (colours), `src/theme/tokens.ts` (type, space, radius, motion, elevation), `tailwind.config.js` (classes), `src/components/ui/*` (components).

## Colors

The strategy is committed but calm: neutral limestone grounds, with green owning whole regions (the week band, the side rail tint, active states) instead of sprinkled accents. Every text pairing passes WCAG AA in both themes (`npm run check:contrast`).

### Primary
- **Leaf green** `primary #237848` fills buttons and marks active states. `primary-soft #DCF1E3` is the tab pill and icon tiles. `band #1F6B41` is the deep green field behind the week strip and the welcome mosaic.

### Secondary
- **Zhar orange** `accent #F98733` is used sparingly: the warm tile in the logo, the Health tile in the welcome mosaic, and avatars (`accent-soft`). Never for text on light grounds.

### Tertiary
- **Flags** for announcements: pomegranate (Important), honey (Deadline), leaf (Opportunity), sea (Info). Each has a `-soft` field. Icons and words always carry the meaning with the colour.

### Neutral
- Light: `ground #F6F5F1` (app background), `surface #FFFFFF` (cards, bars), `surface-2 #EFEDE7` (tracks, pressed states), `line #E4E1D9` (hairlines), `outline #8F897E` (input borders, 3:1), and ink at three levels (`ink`, `ink-2`, `ink-3`).
- Dark: warm olive-black `#121310` ground and `#1B1C18` surfaces. Greens lighten (`#5BBF86`) and carry dark text. Never pure black, never cold grey.

### Data colour: mood
- Health has exactly one data scale, mood, as a **diverging** scale: very low `#256583` → low `#77A6BC` → okay `#EFEAE2` → good `#FDB270` → great `#D27830` (dark theme: `#4EB8E9`, `#47768A`, `#3B3731`, `#90633C`, `#F49752`). Rainy sea blue for harder days, warm limestone for "okay", sunny zhar for good days.
- Chosen and validated with the dataviz method (`palette.js → mood`): adjacent steps clear CVD ΔE 14.7 and normal-vision ΔE 16 on light, 18.3 and 20.9 on dark. Each fill has its own label ink (white or near-black), checked at 4.5:1.
- On the green band the tiles are framed in `band-ink` and use the light steps inside the frame. Sleep and stress are never coloured; they are drawn as lines in `primary`.

### Named Rules
- **One anchor.** Green is the only colour that fills large regions. Orange is a spark, at most one per view. (The mood scale is data, not decoration: it appears only where check-ins are shown.)
- **Tint from the hue.** Secondary text on the green band uses `band-ink-2`, never grey.
- **Arabic, French and English share every colour.** Nothing in the palette depends on reading direction.

## Typography

Rubik, one family in four weights (400, 500, 600, 700), loaded per weight. It covers Latin (English, French accents) and Arabic, so all three languages share one voice. Its slightly rounded corners match the soft shape language.

### Hierarchy
- `display` 34/40 bold: welcome headline only.
- `title` 28/34 bold: page titles and the Home greeting.
- `heading` 21/28 semibold, `subheading` 17/24 semibold: section titles.
- `body` 16/24 and `body-strong`: running text, list titles.
- `label` 15/20 medium: buttons, fields, segmented options.
- `caption` 13/18 and `micro` 12/16 medium: hints, tab labels, weekday letters. 12 is the floor.

### Named Rules
- **Arabic gets zero tracking** and about 15% more line height (tracking breaks joined letters). The `Text` component does this automatically.
- **Text scales with the OS setting**, capped per variant (micro 1.3×, titles 1.6×, body 2×) so layouts survive.
- **No all-caps labels, no eyebrows above headings, no single-word accents in headlines.**

## Layout

- 4-point rhythm (`spacing`). Page gutters are 20 px on phones, 28 px from 600 px, 32 px with the rail, 48 px at 1100 px and up.
- Content columns cap at 1120 px (`max-w-content`), 680 px for reading screens (`max-w-reading`) and 440 px for forms (`max-w-form`).
- Below 840 px: bottom tab bar. From 840 px: a 256 px side rail on the start side (it moves to the right in Arabic). From 1100 px: Home splits into two columns.
- More space above a section title (32 px) than below it (12 px).
- Layout uses logical properties (`ms-`, `pe-`, `start-`) so Arabic mirrors for free. The logo and the welcome mosaic never mirror.

## Elevation & Depth

Depth is soft and warm: offset shadows tinted with the palette's warm brown, never black halos. Only two levels exist.

### Shadow Vocabulary
- `raised`: `0 1px 2px rgba(43,36,24,.06), 0 3px 10px rgba(43,36,24,.06)` for cards, the selected segment and the active rail item.
- `floating`: `0 2px 6px rgba(43,36,24,.08), 0 14px 32px rgba(43,36,24,.10)`, reserved for sheets and popovers.
- The bottom tab bar casts a faint upward shadow in light mode and gets a hairline in dark mode.

### Named Rules
- **Never nest surfaces.** One raised panel per group. Empty states are a sentence (under a small decorative tile cluster), not cards.
- **Dark mode leans on lighter surfaces, not shadows.**

## Shapes

Generous, continuous corners (`borderCurve: continuous` on iOS): 12 px for small controls, 16 px for buttons and inputs, 24 px for cards, 32 px for the green bands. Pills (full radius) only for the tab indicator, avatars and banners. Mosaic tiles are rounded squares at 26% of their side.

## Components

### Buttons
Primary (green fill, white label), secondary (soft green), outline (1.5 px outline border on surface), ghost (green text). 48 px tall, 56 px for main calls to action. They sink to 0.97 scale on a short spring when pressed (off under Reduce Motion) and darken. On the web, hover deepens the fill (primary) or tints the ground (outline, ghost). Loading keeps the label and adds a spinner. When a button's icon changes to confirm something (Copy → Copied), the new icon pops in on the press spring.

### Inputs / Fields
The label is always visible above the field. 56 px tall, 1.5 px `outline` border. Focus turns the border green and adds a 3 px soft ring. Errors replace the hint with an icon and a sentence that says how to fix the problem. Passwords get a 48 px show/hide button. Every field supports autofill and paste.

### Navigation
- **Bottom bar:** five tabs with icon and label. The active tab gets a filled icon on a soft green pill that springs open, plus a semibold label. iOS and Android get a selection haptic.
- **Side rail:** logo, five full-width rows (the active row is a white raised row with a filled green icon), and the account button pinned at the bottom.
- The Announcements tab is labelled "News" on the narrow bar and "Announcements" on the rail. On the bar, screen readers hear "News, Announcements".
- **Rows and options** (list rows, chips, choice rows) tint `surface-2` at 60% on hover (web) and fully when pressed.
- **Pull to refresh** (iOS, Android) on the main lists: the five student tabs, the staff lists, the club studio and Chats. The spinner is leaf green.

### Segmented control
A `surface-2` track with the selected option raised in white. Switching grows the new white thumb in (scale 0.92 → 1 with opacity, on the indicator spring) while the old one fades, so the change reads as one movement in either reading direction; Reduce Motion switches it at once. Unselected options tint on hover. Used for theme, language, the announcement streams, Campus and Study sections, and form choices. Exposed as a radio group. An option whose label won't fit on a phone gives a `shortLabel` (shown below 600 px); screen readers always hear the full label.

### Week strip (signature)
The deep green band on Home and Health: a title, a caption, seven rounded tiles for Monday to Sunday, and one action (Check in, or Open Health). A day with a check-in becomes a framed tile glazed in its mood colour; a missed day stays translucent; days still to come are a thin outline on the band (numbers at full contrast); today is outlined until it is filled. The trends view grows the same tiles into a month mosaic.

### Check-in
Full screen, one question per screen, three tiny progress pills. Each answer is a 64 px row: a 44 px tile with its glyph (mood is weather from rain to sun, sleep a battery, stress wind from a feather to a whirlwind), the word, and a radio mark. Mood tiles wear the mood colours, so students learn the scale where they choose it. Picking an answer moves on after a 260 ms beat; the next question slides in from the reading direction (240 ms, strong ease-out). The last answer saves, then today's tile drops into the week on the "gentle" spring with a success haptic. Harder days get a softer message and a "Need to talk?" button. No confetti, no streaks, no scores.

### Mosaic calendar and trend charts
The month (or week, or a case's four weeks) as rounded tiles: a day with a check-in is glazed in its mood colour with the date on it; a day without one is just its number. A legend of the five words sits underneath. Trends add three small line charts (mood, sleep, stress): hairline grid at 1, 3 and 5, a 2 px `primary` line that breaks where a day was missed, 8 px dots with a 2 px surface ring, the two end glyphs instead of axis words, and higher always meaning an easier day. Tap or hover finds the nearest day; a list view gives every value without the charts.

### Welcome mosaic (signature)
Soft tiles on the green band. Five white tiles carry the five sections' icons, and the Health tile is the warm one. On wide screens it becomes a panel on the start side of every auth screen. The first time it appears in a session, the tiles settle into place along the diagonals from the top-left corner (each diagonal starts 45 ms after the one before, from 55% scale, on the gentle spring; about 0.8 s in all). This is the app's one orchestrated moment: it doesn't replay beside the next sign-in step, and Reduce Motion shows the finished mosaic.

### Loading and empty states
- **Loading** is a skeleton in the shape of what's coming: a list is rows with a 44 px tile and two bars on one raised panel; a page is a title bar, a short line and a paragraph of lines. Only the shapes breathe (opacity 1 to 0.5 over 900 ms; still at 0.75 under Reduce Motion). Screen readers hear one "Loading" progress indicator, not the shapes. Spinners remain only inside buttons and on the start-up splash.
- **Empty lists** show a small cluster of mosaic tiles (26% corners; accent-soft, tint, surface-2 and primary-soft, with the list's icon in duotone on the green one) above one centred, balanced sentence that invites the next step. Decorative only, and it never mirrors. Sections inside a page (Home's lists, a club's posts) keep a single line of text.

### Posts and events
A post row leads with a 44 px tile: the flag's icon for administration posts (Important is pomegranate with a warning sign, Opportunity leaf green with a sparkle, Deadline honey with an hourglass, Info sea blue), the category's icon for club posts. Then the title, the club or "Administration", and for events only the start time, so the row never wraps into a third line. Flags and categories are tags with a word as well as a colour. The post page puts the event's when, where and sign-up link in a framed block above the body. Hidden posts show their author why, in a notice.

### Campus rows
Lost and found and reports share one row shape: a 44 px tile with the category or kind icon, the title, and a caption line with the place and date. A lost-and-found post with a photo shows the photo in that tile (the mosaic again), and its page leads with the photo at 4:3 with the card's 24 px corners. Report status is a tag (open in sea blue, in progress in honey, resolved in leaf green, closed in neutral), and the staff note sits in a framed block on the report page.

### Study
- **Folders:** green folder tile for shared, grey lock tile for private, then the name, the tags (Shared or Private, Yours), and "course, date" on its own line.
- **Files:** a file-type icon, the name, size and date; Open (soft green) and Download (ghost) on one line, and for the owner a red bin at the end of the name row.
- **Focus timer:** a full-screen field in the chosen background (Grove is the band green, Sea and Dusk come from `palette.focus`, Paper is the ground) with a 2-colour ring that empties as time passes, round tiles (done ones filled, the current one outlined), and three round controls. Media controls keep their order and don't mirror in Arabic.

### Destructive actions
Every delete starts as a red outline button (`danger`) and asks once in place before it acts. Small inline deletes (a file in a list) are a 44 px red bin with a label for screen readers.

## Do's and Don'ts

### Do:
- Use palette tokens through classes (`bg-surface`, `text-ink-2`). Raw hex belongs only in `palette.js`.
- Put new strings in `en.json` first, then `fr.json` and `ar.json`.
- Pass every number that a word counts as `count`, and give that string its plural forms (all six in Arabic). For a second number in the same sentence, nest a counted unit (`docs/HANDOFF.md`, decision 28).
- Join translated pieces with translated punctuation: `common.labelValue` for "label: value" and `common.listSeparator` for lists (Arabic uses "،", French a no-break space before the colon). Print times on the 24-hour clock through `clock` in `src/lib/format.ts`.
- Use `Icon` names from the registry and add new glyphs there (Phosphor, one family).
- Write empty states as an invitation, and write errors as what happened plus how to fix it.

### Don't:
- Don't use emoji, gradients on text, glassmorphism, purple, or a coloured border-left on cards.
- Don't add eyebrow or kicker labels above headings, or numbered section markers.
- Don't diagnose or label students anywhere in copy. Health language is gentle and descriptive. Say "harder days", never "bad", "at risk" or "flagged" to a student.
- Don't use faces for moods.
- Don't use `left` and `right` in layout. Use `start` and `end`.
- Don't give an element with a `className` a style array. On the web the classes pile up (HANDOFF → Gotchas); write one object or `StyleSheet.flatten`. `npm run typecheck` checks it.
