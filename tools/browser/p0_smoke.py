# P0 browser smoke: install, offline status, all game routes online and offline.
import sys, json, time, subprocess, os
from playwright.sync_api import sync_playwright
ROOT = sys.argv[1]; PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8123
OUT = sys.argv[3] if len(sys.argv) > 3 else '/home/claude/scripts/out'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1', '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://localhost:{PORT}/'
EXPECTED = 9  # playable games in 4.3 (Gloop Ranch added; Lingo, Deep Delve and Classic Blocks retired)
results = {'errors': [], 'games': {}, 'offline_games': {}}
def run():
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True, bypass_csp=True)
    page = ctx.new_page()
    errs = []
    page.on('console', lambda m: errs.append(('console.' + m.type, m.text)) if m.type in ('error',) else None)
    page.on('pageerror', lambda e: errs.append(('pageerror', str(e))))
    page.on('dialog', lambda d: d.accept())
    page.goto(URL)
    page.wait_for_selector('.modal .btn', timeout=10000)
    page.click('.modal .btn')
    page.wait_for_function('navigator.serviceWorker.controller !== null', timeout=20000)
    def settings_line():
      page.click('.dock-btn:nth-child(3)')
      page.wait_for_function("document.querySelector('.page-body') && [...document.querySelectorAll('.fine')].some(e=>e.textContent.startsWith('Offline:') && !e.textContent.includes('checking'))", timeout=40000)
      t = [e for e in page.query_selector_all('.fine') if e.text_content().startswith('Offline:')][0].text_content()
      ver = [e for e in page.query_selector_all('.fine') if e.text_content().startswith('Version')][0].text_content()
      page.go_back(); page.wait_for_selector('.hub', timeout=10000)
      return ver + ' | ' + t
    results['settings_online'] = settings_line()
    names = page.eval_on_selector_all('.library-select option', 'os=>os.map(o=>o.textContent)')
    assert len(names) == len(set(names)) == EXPECTED, names
    def visit(store, phase):
      for i, n in enumerate(names):
        e0 = len(errs)
        page.select_option('.library-select', str(i))
        page.wait_for_timeout(250)
        page.click('.play-btn')
        page.wait_for_selector('.screen.game', timeout=10000)
        page.wait_for_function("!document.querySelector('.game-loading')", timeout=15000)
        page.wait_for_timeout(700)
        txt = page.inner_text('.screen.game')[:80].replace('\n', ' / ')
        fatal = page.query_selector('.fatal') is not None
        page.screenshot(path=f'{OUT}/{phase}-{i:02d}.png')
        page.go_back()
        page.wait_for_timeout(400)
        if not page.query_selector('.hub'):
          page.go_back(); page.wait_for_timeout(400)
        ok = page.query_selector('.hub') is not None
        store[n] = {'opened': not fatal, 'back_to_hub': ok, 'errors': errs[e0:], 'text': txt}
        if not ok:
          page.goto(URL); page.wait_for_selector('.hub')
    visit(results['games'], 'online')
    # Offline cold relaunch: close page, go offline, new page.
    page.close()
    ctx.set_offline(True)
    page = ctx.new_page()
    page.on('console', lambda m: errs.append(('console.' + m.type, m.text)) if m.type in ('error',) else None)
    page.on('pageerror', lambda e: errs.append(('pageerror', str(e))))
    page.on('dialog', lambda d: d.accept())
    page.goto(URL)
    page.wait_for_selector('.hub', timeout=15000)
    results['offline_hub'] = True
    results['settings_offline'] = settings_line()
    visit(results['offline_games'], 'offline')
    results['errors'] = errs
    b.close()
try:
  run()
finally:
  srv.terminate()
print(json.dumps(results, indent=1))

assert not results['errors'], results['errors']
for phase in ['games', 'offline_games']:
  assert len(results[phase]) == EXPECTED
  for game, result in results[phase].items():
    assert result['opened'] and result['back_to_hub'] and result['text'], (phase, game, result)
for key in ['settings_online', 'settings_offline']:
  assert 'Offline: ready' in results[key], results[key]
