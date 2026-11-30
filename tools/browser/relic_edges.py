import sys, time, subprocess, json
from pathlib import Path
out = Path(sys.argv[3] if len(sys.argv) > 3 else 'out-relic')
out.mkdir(parents=True, exist_ok=True)
from playwright.sync_api import sync_playwright
ROOT, PORT = sys.argv[1], int(sys.argv[2])
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1', '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
URL = f'http://localhost:{PORT}/'; R = {}; errs = []
def relics(page):
    page.select_option('.library-select', '0'); page.click('.play-btn'); page.wait_for_selector('.relic-hero')
try:
  with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 360, 'height': 640}, is_mobile=True, has_touch=True, bypass_csp=True)
    page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    page.goto(URL); page.wait_for_selector('.modal .btn'); page.click('.modal .btn'); relics(page)
    other = ctx.new_page()
    other.goto(URL); other.wait_for_selector('.hub')
    other.select_option('.library-select', '0'); other.click('.play-btn')
    other.wait_for_selector('text=Relicbound is open in another window', timeout=5000)
    other.close()
    page.click('.rb-stage >> nth=0'); page.click('.arc-actions >> text=Battle'); page.wait_for_selector('.rb-mull')
    page.click('button:text-is("Keep all")'); page.click('.rb-actions .end'); page.wait_for_timeout(250)
    R['rival_turn_saved'] = page.evaluate("JSON.parse(localStorage.getItem('neuroarcade.v1.save.relics')).duel.g.turn")
    page.reload(); page.wait_for_selector('.hub'); relics(page); page.click('.rb-resume .btn')
    page.wait_for_function("document.querySelector('.rb-actions .end') && !document.querySelector('.rb-actions .end').disabled", timeout=30000)
    R['rival_turn_resumed_to_player'] = page.inner_text('.arc-header strong')
    page.screenshot(path=out / '15-small-screen.png')
    page.go_back(); page.wait_for_selector('.rb-sheet'); R['back_gesture_opens_menu'] = page.inner_text('.rb-sheet h2')
    page.click('button:text-is("Save and leave")'); page.wait_for_selector('.rb-resume')
    page.click('.rb-stage >> nth=0'); page.click('button:text-is("Concede it")')
    page.wait_for_selector('.rb-sheet >> text=Concede this duel?')
    page.go_back(); page.wait_for_selector('.rb-overlay', state='detached')
    page.click('button:text-is("Concede it")'); page.wait_for_selector('.rb-sheet >> text=Concede this duel?')
    page.click('.rb-sheet >> button:text-is("Concede")'); page.wait_for_selector('.relic-result')
    R['concede_result'] = page.inner_text('.relic-result h1')
    sv = page.evaluate("JSON.parse(localStorage.getItem('neuroarcade.v1.save.relics'))")
    R['after_concede'] = {'losses': sv['losses'], 'duel': sv['duel'], 'unlocked': sv['unlocked']}
    page.click('button:text-is("Finish session")'); page.wait_for_selector('.results-card')
    R['app_results'] = page.inner_text('.results-card').split('\n')[:3]
    page.click('button:text-is("Back to games")'); page.wait_for_selector('.hub'); R['hub_after_results'] = True
    relics(page)
    R['act2_locked_rows'] = len(page.query_selector_all('.rb-stage.locked'))
    page.click('text=Field guide'); page.wait_for_selector('text=Keywords'); page.screenshot(path=out / '16-guide.png')
    page.go_back(); page.wait_for_selector('.relic-hero'); R['back_from_guide_to_home'] = True
    page.go_back(); page.wait_for_selector('.hub'); R['back_from_home_to_hub'] = True
    sessions = page.evaluate("JSON.parse(localStorage.getItem('neuroarcade.v1')).sessions.filter(s=>s.g==='relics').length")
    R['relics_sessions_recorded'] = sessions
    b.close()
finally:
  srv.terminate(); print(json.dumps(R, indent=1)); print('ERRORS:', errs)

assert not errs, errs
assert R['rival_turn_saved'] == 1 and R['after_concede'] == {'losses': 1, 'duel': None, 'unlocked': 0}
assert R['act2_locked_rows'] == 29 and sessions == 1  # 4.2: 18 campaign realms + 12 wandering rivals; only the first is open
