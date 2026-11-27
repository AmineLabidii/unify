# Unify: start here

Before writing any code, read in this order:

1. `docs/HANDOFF.md`: status of each milestone, decisions, gotchas, and the plan for what's next.
2. `docs/BRIEF.md`: the owner's original brief, word for word. It wins over everything else.
3. `PRODUCT.md`, `DESIGN.md`, `.impeccable/surfaces/src-app.md`: product truth, the design system, and the direction contract.
4. `AGENTS.md`: general Expo and React Native guidance (SDK 58 here).

Working rules (from the brief):

- Work in milestones, and stop after each one for the owner's approval.
- At the end of a milestone: update `docs/HANDOFF.md` and `docs/NEXT_SESSION.md`, commit, and push.
- Before UI work, load the design skills the brief lists (impeccable, taste-skill, ui-ux-pro-max, emil-design-eng, frontend-design, dataviz), and verify the web build in a browser (webapp-testing).
- Keep `npm run typecheck`, `npm run test:db` and `npm run check:contrast` green. Add RLS tests for every new table, especially `health_*`.
- Import auth only from `@/lib/auth` and colours only through palette tokens. Put new strings in `en.json` first, then `fr.json` and `ar.json`.
- If something is ambiguous, make the reasonable choice, state it, and continue.
