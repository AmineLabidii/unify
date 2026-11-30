# Prompt for the next Claude session

Paste the text between the lines into a new Claude session (Claude Code, or a cloud session with
the repo attached). It continues exactly where the last session stopped.

---

I'm continuing a project that another Claude session started. Pick it up as if you were that
session, with the same judgement and the same standards.

**Repo:** https://github.com/AmineLabidii/unify. Attach it with push access, clone it, and work on `main`.

**Read these first, in order, before writing any code:**
1. `docs/HANDOFF.md`: the status, "Next steps (in order)", decisions, gotchas and repo map.
2. `docs/BRIEF.md`: my original brief, word for word. It wins over everything else, except where I've changed my mind since (HANDOFF says where).
3. `PRODUCT.md`, `DESIGN.md` and `.impeccable/surfaces/src-app.md`: product truth, the design system and the direction contract. New screens extend this visual world; don't invent a new one.

**Then:**
1. `npm install`, then `npm run typecheck` (it also runs `check:styles`), `npm run test:db`, `npm run check:contrast` and `npm run check:i18n`. All four must be green before you change anything. If `npm install` fails with `ENOTFOUND registry.npmjs.org`, package installs are switched off for this session: tell me, and see HANDOFF → "Package installs".
2. Work through `docs/HANDOFF.md` → "Next steps (in order)" from the first unticked item, top to bottom.
3. Don't stop to ask me to approve milestones. Keep going until your session's limit.
4. After every finished step: run the four checks above, look at the changed screens in a real browser (below) and run `python3 scripts/a11y-scan.py <role>` for the roles you touched, then commit and push. In the same commit, tick the step in "Next steps" and add anything new you found, so the next session can start from wherever you stop.
5. Before you stop, push. If pushing fails, make a bundle (`git bundle create unify.bundle main`), send it to me and tell me the push commands.

**Keep the brief's rules:**
- Before UI work, load these skills: taste-skill:design-taste-frontend, anthropic-skills:impeccable, anthropic-skills:ui-ux-pro-max, anthropic-skills:emil-design-eng, anthropic-skills:frontend-design, dataviz (any chart), and anthropic-skills:webapp-testing (checking the web build).
- Warm, green primary with the bitter-orange accent, no emoji, WCAG AA, full RTL, dynamic type.
- Health privacy is absolute: admins never see health data. Any change near health needs a database test proving it.
- When something is ambiguous, make the reasonable choice, state it, and continue.
- Ask me for environment values only when a step needs them. Public values (Clerk publishable key, Supabase URL, Supabase anon key) are fine in chat. Secret keys go into my local `.env` and into Supabase Edge Function secrets, never into chat.

**Checking screens in a browser (no keys needed):**
- Put `EXPO_PUBLIC_DEV_PREVIEW_ROLE=student` in `.env` (or `admin`, `psychologist`, `club`, `owner`, `signed-out`). Each domain has an in-memory `*.preview.ts` stand-in.
- Start `CI=1 EXPO_OFFLINE=1 npx expo start --web --port 8081` in the background. It doesn't hot-reload, so restart it after code changes (or start it with `CI=0` to keep file watching on).
- With Playwright, wait until `document.body.innerText.length > 40` before acting, use tall viewports instead of `full_page`, and check 390 px and 1440 px, light and dark (`localStorage['unify.theme']`), English and Arabic (`localStorage['unify.language']`). Report console errors.

**Environment notes:**
- A cloud workspace can usually reach npm and GitHub but **not** Supabase or Clerk, so it can't apply migrations or deploy Edge Functions. Give me the exact steps (SQL editor or `npx supabase db push`), or run them on my computer if the session is linked to it.
- Pushing needs GitHub connected to the session (claude.ai → Settings → Connectors) and the Claude GitHub app allowed on the repo. If the git proxy answers 403, send me a bundle and the push commands.
- Use `EXPO_OFFLINE=1 npx expo install …` if `expo install` fails on the network.
- After adding routes, start the dev server once so the typed routes regenerate before `npm run typecheck`.

---
