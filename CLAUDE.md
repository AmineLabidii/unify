# Unify: start here

Before writing any code, read in this order:

1. `docs/HANDOFF.md`: status of each milestone, decisions, gotchas, and the plan for what's next.
2. `docs/BRIEF.md`: the owner's original brief, word for word. It wins over everything else.
3. `PRODUCT.md`, `DESIGN.md`, `.impeccable/surfaces/src-app.md`: product truth, the design system, and the direction contract.
4. `AGENTS.md`: general Expo and React Native guidance (SDK 58 here).

Working rules (from the brief, as the owner has since changed them):

- Don't stop for milestone approvals: the owner said to keep working until the session's limit. Work through `docs/HANDOFF.md` → "Next steps (in order)".
- After every finished step: tick it in "Next steps" (and add what you found), keep `docs/NEXT_SESSION.md` current, commit, and push. Push before you stop; if pushing fails, send the owner a bundle (`git bundle create unify.bundle main`).
- Before UI work, load the design skills the brief lists (impeccable, taste-skill, ui-ux-pro-max, emil-design-eng, frontend-design, dataviz), and verify the web build in a browser (webapp-testing), including `python3 scripts/a11y-scan.py <role>`.
- Keep `npm run typecheck`, `npm run test:db`, `npm run check:contrast` and `npm run check:i18n` green. Add RLS tests for every new table, especially `health_*`.
- Import auth only from `@/lib/auth` and colours only through palette tokens. Put new strings in `en.json` first, then `fr.json` and `ar.json`.
- If something is ambiguous, make the reasonable choice, state it, and continue.
