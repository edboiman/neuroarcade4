# Candidate -> next release on the same origin with the app open: the update must be announced and
# Settings must offer Restart, which must land on the next version. Usage: python3 update_restart.py <checkout> <port>
import sys, time, subprocess, os, shutil
from playwright.sync_api import sync_playwright
CAND, PORT = sys.argv[1], int(sys.argv[2])
SITE, NEXT, URL = '/tmp/na-restart-site', '/tmp/na-restart-next', f'http://localhost:{sys.argv[2]}/'
def copy(src, dst):
    if os.path.exists(dst): shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns('.git', 'project', '.github'))
copy(CAND, NEXT)
with open(os.path.join(NEXT, 'js/games/memory.js'), 'a') as f: f.write('\n// next release\n')
subprocess.run(['node', os.path.join(NEXT, 'tools/build.mjs')], check=True, capture_output=True)
want = open(os.path.join(NEXT, 'js/version.js')).read().split("'")[1]
copy(CAND, SITE)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1', '--directory', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(bypass_csp=True); page = ctx.new_page()
        page.goto(URL); page.wait_for_selector('.modal .btn'); page.click('.modal .btn')
        page.wait_for_function('navigator.serviceWorker.controller !== null', timeout=30000)
        first = page
        first.evaluate('window.firstDocument = true')
        copy(NEXT, SITE)
        page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(URL); page.wait_for_selector('.hub')
        for _ in range(25):  # watch the update arrive while the app stays open
            st = page.evaluate("navigator.serviceWorker.getRegistration().then(r => r.waiting && r.waiting.state)")
            if st == 'installed': break
            page.wait_for_timeout(300)
        print('waiting worker:', st)
        print('toast:', page.evaluate("document.querySelector('.toast') && document.querySelector('.toast').textContent"))
        page.click('.dock-btn:nth-child(3)'); page.wait_for_timeout(500)
        print('Settings shows Update ready:', page.query_selector('text=Update ready') is not None)
        page.click('button:text-is("Restart")'); page.wait_for_selector('.hub'); page.wait_for_timeout(1500)
        page.click('.dock-btn:nth-child(3)')
        page.wait_for_function("[...document.querySelectorAll('.fine')].some(e=>e.textContent.startsWith('Offline: ready'))", timeout=60000)
        print('after Restart:', [e.text_content() for e in page.query_selector_all('.fine') if e.text_content().startswith(('Version', 'Offline'))], '| expected', want)
        assert st == 'installed' and want in page.inner_text('.page-body')
        first.select_option('.library-select', label='Mind Vault')
        first.click('.play-btn')
        first.wait_for_function('!window.firstDocument')
        first.wait_for_selector('.hub')
        first.select_option('.library-select', label='Mind Vault')
        first.click('.play-btn')
        first.wait_for_function("document.querySelector('.screen.game') && !document.querySelector('.game-loading')")
        assert want == first.evaluate("import('./js/version.js').then(m => m.VERSION)")
        assert not errs, errs
        b.close()
finally:
    srv.terminate(); print('ERRORS:', errs)
