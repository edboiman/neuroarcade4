# Same-origin upgrade from the V4 baseline release to the candidate, an interrupted deploy, then a further update.
import sys, json, time, subprocess, os, shutil
from playwright.sync_api import sync_playwright

BASE, CAND, PORT, OUT = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
SITE = '/tmp/na-site'
NEXT = '/tmp/na-next'
URL = f'http://localhost:{PORT}/'
os.makedirs(OUT, exist_ok=True)
R = {}
errs = []
V4_RELICS = {'owned': {'wisp': 1, 'knight': 2, 'oak': 1, 'lynx': 1},
             'deck': ['fox', 'fox', 'guard', 'guard', 'scout', 'scout', 'wolf', 'wolf', 'rider', 'rider', 'golem', 'golem', 'owl', 'owl', 'giant', 'giant', 'bolt', 'wisp', 'knight', 'knight'],
             'unlocked': 3, 'gold': 400, 'wins': 5}


def deploy(src, stale_from=None, stale_files=()):
    if os.path.exists(SITE):
        shutil.rmtree(SITE)
    shutil.copytree(src, SITE, ignore=shutil.ignore_patterns('.git', 'project', 'tools', '.github'))
    for f in stale_files:
        shutil.copy(os.path.join(stale_from, f), os.path.join(SITE, f))
    # Stamp every deployed file with the deploy time, as a real host does. Without this, a checkout older than the
    # previous deploy answers the browser's If-Modified-Since check with 304 and the update is never seen.
    now = time.time()
    for d, _, files in os.walk(SITE):
        for f in files:
            os.utime(os.path.join(d, f), (now, now))


def settings(page):
    page.click('.dock-btn:nth-child(3)')
    page.wait_for_function("[...document.querySelectorAll('.fine')].some(e=>e.textContent.startsWith('Offline:') && !e.textContent.includes('checking'))", timeout=60000)
    t = ' | '.join(e.text_content() for e in page.query_selector_all('.fine') if e.text_content().startswith(('Offline:', 'Version')))
    return t, page.query_selector('text=Update ready') is not None


def back_to_hub(page):
    page.go_back()
    page.wait_for_selector('.hub')


def hook(page):
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
    page.on('dialog', lambda d: d.accept())


def fresh_window(ctx, page, offline=None):
    """Close the app window and reopen it (like swiping the PWA away and launching it again)."""
    keep = ctx.new_page()
    page.close()
    keep.wait_for_timeout(2500)
    if offline is not None:
        ctx.set_offline(offline)
    page = ctx.new_page()
    hook(page)
    page.goto(URL)
    page.wait_for_selector('.hub', timeout=20000)
    keep.close()
    return page


def relic_home(page):
    page.select_option('.library-select', '0')
    page.click('.play-btn')
    page.wait_for_selector('.relic-hero')
    return page.inner_text('.relic-hero .arc-metrics').replace('\n', ' | ')


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, bypass_csp=True)
        page = ctx.new_page()
        hook(page)
        page.goto(URL)
        page.wait_for_selector('.modal .btn')
        page.click('.modal .btn')
        page.wait_for_function('navigator.serviceWorker.controller !== null', timeout=30000)
        R['v4_settings'] = settings(page)[0]
        back_to_hub(page)
        # Existing V4 user data: Relicbound progress plus sessions and a language skill.
        page.evaluate("""v => {
          const d = JSON.parse(localStorage.getItem('neuroarcade.v1'));
          d.sessions.push({g:'cafe',t:Date.now()-86400000,d:300,s:420,l:3,a:0.9,c:true},{g:'relics',t:Date.now()-3600000,d:200,s:310,l:3,a:null,c:true});
          d.skills.cafe_es = {rung: 3, box: {cafe: 2, agua: 3}};
          localStorage.setItem('neuroarcade.v1', JSON.stringify(d));
          localStorage.setItem('neuroarcade.v1.save.relics', JSON.stringify(v));
        }""", V4_RELICS)
        page.reload()
        page.wait_for_selector('.hub')
        R['v4_relic_home'] = relic_home(page)
        page.screenshot(path=f'{OUT}/u1-v4-relics.png')
        before = json.loads(page.evaluate("localStorage.getItem('neuroarcade.v1')"))
        back_to_hub(page)

        # ---- deploy the candidate on the same origin; the V4 page is running ----
        deploy(CAND)
        page.reload()
        page.wait_for_selector('.hub')
        page.wait_for_function("navigator.serviceWorker.getRegistration().then(r => !!(r && r.waiting))", timeout=60000)
        t, upd = settings(page)
        R['v4_page_while_update_waiting'] = t
        R['v4_page_shows_restart'] = upd
        back_to_hub(page)
        if upd:
            settings(page)
            page.click('button:text-is("Restart")')
            page.wait_for_selector('.hub', timeout=30000)
        else:
            page = fresh_window(ctx, page)
        R['after_activation'] = settings(page)[0]
        back_to_hub(page)
        after = json.loads(page.evaluate("localStorage.getItem('neuroarcade.v1')"))
        R['main_record_unchanged'] = after['sessions'] == before['sessions'] and after['skills'] == before['skills'] and after['settings'] == before['settings']
        R['cand_relic_home'] = relic_home(page)
        page.screenshot(path=f'{OUT}/u2-cand-relics.png')
        sv = page.evaluate("JSON.parse(localStorage.getItem('neuroarcade.v1.save.relics'))")
        R['migrated_save'] = {k: sv.get(k) for k in ['v', 'unlocked', 'unlocked2', 'gold', 'wins', 'packs']}
        R['migrated_deck_same'] = sv['deck'] == V4_RELICS['deck']
        R['migrated_owned_kept'] = all(sv['owned'][k] >= n for k, n in V4_RELICS['owned'].items())
        R['mirror_written'] = page.evaluate("!!localStorage.getItem('neuroarcade.v1.save.relics_ext')")
        back_to_hub(page)

        # ---- offline cold start on the upgraded release ----
        page = fresh_window(ctx, page, offline=True)
        R['offline_after_upgrade'] = settings(page)[0]
        back_to_hub(page)
        R['offline_relic_home'] = relic_home(page)
        back_to_hub(page)

        # ---- interrupted deploy: new sw.js + version.js, but a stale module still on the host ----
        if os.path.exists(NEXT):
            shutil.rmtree(NEXT)
        shutil.copytree(CAND, NEXT, ignore=shutil.ignore_patterns('.git', 'project', '.github'))
        with open(os.path.join(NEXT, 'js/games/memory.js'), 'a') as f:
            f.write('\n// next release\n')
        subprocess.run(['node', os.path.join(NEXT, 'tools/build.mjs')], check=True, capture_output=True)
        want = open(os.path.join(NEXT, 'js/version.js')).read().split("'")[1]
        deploy(NEXT, stale_from=CAND, stale_files=['js/games/memory.js'])
        page = fresh_window(ctx, page, offline=False)
        page.wait_for_timeout(5000)
        R['stale_deploy_registration'] = page.evaluate("navigator.serviceWorker.getRegistration().then(r => ({waiting: !!r.waiting, installing: !!r.installing}))")
        R['stale_deploy_settings'] = settings(page)[0]
        back_to_hub(page)
        page = fresh_window(ctx, page, offline=True)
        page.select_option('.library-select', label='Mind Vault')
        page.click('.play-btn')
        page.wait_for_selector('.screen.game')
        page.wait_for_timeout(800)
        R['offline_after_failed_deploy_memory_opens'] = page.query_selector('.fatal') is None
        back_to_hub(page)
        R['offline_after_failed_deploy'] = settings(page)[0]
        back_to_hub(page)

        # ---- completing the deploy delivers the next release ----
        deploy(NEXT)
        page = fresh_window(ctx, page, offline=False)
        # The browser installs the corrected release in the background; reopen once more, as a user would.
        page.wait_for_timeout(4000)
        page = fresh_window(ctx, page, offline=False)
        page.wait_for_function("v => navigator.serviceWorker.getRegistration().then(async r => !!r.waiting || (await (await fetch('js/version.js')).text()).includes(v))", arg=want, timeout=60000)
        if page.evaluate("navigator.serviceWorker.getRegistration().then(r => !!r.waiting)"):
            t, upd = settings(page)
            R['next_update_path'] = 'waiting'
            R['candidate_shows_restart'] = upd
            page.click('button:text-is("Restart")')
            page.wait_for_selector('.hub', timeout=30000)
            page.wait_for_timeout(1000)
        else:
            R['next_update_path'] = 'activated immediately (no client during install); shell reloads on next navigation'
            page.click('.dock-btn:nth-child(3)')
            page.wait_for_timeout(1500)
            page.goto(URL)
            page.wait_for_selector('.hub')
        R['after_next_update'] = settings(page)[0]
        R['next_version_expected'] = want
        back_to_hub(page)
        R['relics_after_next_update'] = relic_home(page)
        b.close()


deploy(BASE)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1', '--directory', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    main()
finally:
    srv.terminate()
    print(json.dumps(R, indent=1))
    print('ERRORS:', errs)

assert R['main_record_unchanged'] and R['migrated_deck_same'] and R['migrated_owned_kept'] and R['mirror_written'], R
assert R['migrated_save'] == dict(v=2, unlocked=3, unlocked2=0, gold=400, wins=5, packs=2), R
assert R['offline_after_failed_deploy_memory_opens'] and not R['stale_deploy_registration']['waiting'], R
assert R['offline_after_upgrade'] == R['offline_after_failed_deploy'] == R['stale_deploy_settings'], R
assert 'Offline: ready' in R['offline_after_upgrade'] and R['next_version_expected'] in R['after_next_update'], R
assert R['offline_relic_home'] == R['relics_after_next_update'] == R['cand_relic_home'], R
assert not any(e.startswith('pageerror ') for e in errs), errs
