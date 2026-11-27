# Prompt for the next Claude session

Paste this into a new Claude session (Claude Code or a cloud session) to continue exactly where the
last one stopped. Edit the two bracketed parts first.

---

I'm continuing a project that another Claude session started. Pick it up as if you were that
session.

**Repo:** https://github.com/AmineLabidii/unify (attach it with push access and clone it).

**Read these first, in order, before writing any code:**
1. `docs/HANDOFF.md`: status, decisions, gotchas, and the plan for the next milestones.
2. `docs/BRIEF.md`: my original brief, word for word. It's the source of truth and wins over everything else.
3. `PRODUCT.md`, `DESIGN.md` and `.impeccable/surfaces/src-app.md`: product truth, the design system, and the direction contract. New screens extend this visual world; don't invent a new one.

**Where we are:** milestones 1 (skeleton) and 2 (trust layer) are built and pushed; `docs/HANDOFF.md` → Status says exactly where milestone 3 (health core) stands. [Write "I approve milestones 1 and 2", or list your feedback.]

**What to do now:**
1. `npm install`, then run `npm run typecheck`, `npm run test:db` and `npm run check:contrast` to confirm the baseline is green.
2. Fix anything from my feedback first.
3. Then continue with the first unfinished milestone in `docs/HANDOFF.md` → Status (milestone 3, health core, unless it says otherwise), following its plan and checklist. Club posting and following come in milestone 4; see `docs/BRIEF.md` → Owner additions.

**Keep the brief's rules:**
- Before UI work, load the skills the brief lists: taste-skill:design-taste-frontend, anthropic-skills:impeccable, anthropic-skills:ui-ux-pro-max, anthropic-skills:emil-design-eng, anthropic-skills:frontend-design, dataviz (health charts), and anthropic-skills:webapp-testing (check the web build in a real browser).
- Stop after each milestone and summarize for my approval before starting the next.
- At the end of each milestone, update `docs/HANDOFF.md` and this file, commit, and push to the repo.
- If something is ambiguous, make the reasonable choice, state it, and continue.
- Ask me for environment values when a milestone needs them. Public values (Clerk publishable key, Supabase URL, Supabase anon key) are fine to give you. Secret keys go into my local `.env` and into Supabase Edge Function secrets, not into chat.

**Environment notes:**
- A cloud workspace can usually reach npm and GitHub but **not** Supabase or Clerk, so it can't apply migrations or deploy Edge Functions itself. Give me the exact steps (SQL editor or `npx supabase db push`) or, if the session is linked to my computer, run them there.
- Use `EXPO_OFFLINE=1 npx expo install …` if `expo install` fails on the network.
- To preview screens without keys: `EXPO_PUBLIC_DEV_PREVIEW_ROLE=student` (or `signed-out`) in `.env`.

[Optional: paste your public keys here: EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY, EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY, plus UNIVERSITY_EMAIL_DOMAINS.]
