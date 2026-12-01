"""
Accessibility scan of the web build with axe-core (WCAG 2.0, 2.1 and 2.2, levels A and AA).

Usage (dev preview, no keys needed):
  1. Put EXPO_PUBLIC_DEV_PREVIEW_ROLE=<role> in .env and start the web server:
       CI=1 EXPO_OFFLINE=1 npx expo start --web --port 8081
  2. python3 scripts/a11y-scan.py <role> [en|fr|ar]
Roles: student, admin, psychologist, club, owner, signed-out. Needs Python Playwright and Chrome
(CHROME_PATH, default /usr/bin/google-chrome). Prints the violations as JSON; an empty
"violations" object means the screens pass.
"""
import sys, json, os
from playwright.sync_api import sync_playwright
ROLE = sys.argv[1]; LANG = sys.argv[2] if len(sys.argv) > 2 else 'en'
ROUTES = {
 'student': ['/home', '/home/settings', '/health', '/health/trends', '/health/sharing', '/health/support', '/check-in',
             '/study', '/study/folder/f2', '/study/folder/new', '/study/groups/new', '/study/focus',
             '/campus', '/campus/item/l1', '/campus/post', '/campus/report/new', '/campus/report/r1',
             '/announcements', '/announcements/n1', '/announcements/e1', '/announcements/clubs', '/announcements/club/club-ieee'],
 'admin': ['/admin/news', '/admin/news/compose', '/admin/news/n1', '/admin/reports', '/admin/reports/r2', '/admin/settings'],
 'psychologist': ['/care/people', '/care/people/case-sami', '/care/people/reach?id=case-sami', '/care/chats', '/care/rule', '/care/settings', '/care/settings/service'],
 'owner': ['/admin/applications', '/admin/applications/preview-app-debate', '/admin/moderation', '/admin/moderation/posts',
           '/admin/moderation/post/e1', '/admin/moderation/lost', '/admin/moderation/folders', '/admin/people', '/admin/people/invite',
           '/admin/universities', '/admin/audit', '/admin/settings'],
 'club': ['/club', '/club/compose', '/club/settings'],
 'signed-out': ['/welcome', '/sign-in', '/sign-up', '/create-account', '/apply/club', '/verify-email'],
}[ROLE]
axe = open(os.path.join(os.path.dirname(__file__), '..', 'node_modules', 'axe-core', 'axe.min.js')).read()
found = {}
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, executable_path=os.environ.get('CHROME_PATH', '/usr/bin/google-chrome'))
    c = b.new_context(viewport={'width': 390, 'height': 844})
    c.add_init_script(f"localStorage.setItem('unify.theme','light'); localStorage.setItem('unify.language','{LANG}');")
    page = c.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    for route in ROUTES:
        ok = False
        for _ in range(3):
            page.goto('http://localhost:8081' + route, wait_until='networkidle', timeout=240000)
            for _ in range(20):
                page.wait_for_timeout(800)
                if page.evaluate('document.body.innerText.length') > 40: ok = True; break
            if ok: break
        page.wait_for_timeout(1200)
        page.add_script_tag(content=axe)
        res = page.evaluate("""async () => {
          const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] },
                                              rules: { 'color-contrast': { enabled: true } } });
          return r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help,
             nodes: v.nodes.slice(0, 3).map(n => ({ t: n.target.join(' '), h: n.html.slice(0, 160), s: (n.failureSummary||'').slice(0, 220) })), n: v.nodes.length }));
        }""")
        for v in res:
            f = found.setdefault(v['id'], {'impact': v['impact'], 'help': v['help'], 'routes': {}, 'samples': []})
            f['routes'][route] = v['n']
            if len(f['samples']) < 3: f['samples'] += [dict(route=route, **x) for x in v['nodes'][:2]]
    b.close()
print(json.dumps({'role': ROLE, 'lang': LANG, 'errors': errors[:5], 'violations': found}, ensure_ascii=False, indent=1))
