# Relicbound UI end-to-end in Chromium (mobile viewport). Plays through the UI only.
import sys, json, time, subprocess, os
from playwright.sync_api import sync_playwright
ROOT=sys.argv[1]; PORT=int(sys.argv[2]); OUT=sys.argv[3]; os.makedirs(OUT, exist_ok=True)
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1','--directory',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
URL=f'http://localhost:{PORT}/'
log=[]; errs=[]
def L(*a): log.append(' '.join(str(x) for x in a))
def open_relics(page):
  page.select_option('.library-select','0'); page.wait_for_timeout(200); page.click('.play-btn')
  page.wait_for_selector('.rb .relic-hero', timeout=10000)
def play_turn(page):
  # play cards
  for _ in range(12):
    cards=page.query_selector_all('.rb-hand .rcard.playable')
    if not cards: break
    cards[0].click(); page.wait_for_timeout(60)
    playb=page.query_selector('.rb-detail .btn.primary')
    if playb and playb.inner_text().strip()=='Play':
      playb.click(); page.wait_for_timeout(80); continue
    t=page.query_selector('.rhero.enemy.targetable .rh-main') or page.query_selector('.rb-row.enemy .rminion.targetable') or page.query_selector('.rminion.targetable')
    if t: t.click(); page.wait_for_timeout(80); continue
    c=page.query_selector('.rb-detail .btn:not(.primary)')
    if c: c.click()
    break
  if page.query_selector('.relic-result'): return
  pw=page.query_selector('.rh-power.btn.ok')
  if pw:
    pw.click(); page.wait_for_timeout(60)
    t=page.query_selector('.rb-row.enemy .rminion.targetable') or page.query_selector('.rhero.enemy.targetable .rh-main')
    if t: t.click()
    else:
      u=page.query_selector('.rb-detail .btn.primary')
      if u: u.click()
    page.wait_for_timeout(80)
  for _ in range(10):
    if page.query_selector('.relic-result'): return
    a=page.query_selector('.rb-row.ally .rminion.ready')
    if not a: break
    a.click(); page.wait_for_timeout(60)
    t=page.query_selector('.rhero.enemy.targetable .rh-main') or page.query_selector('.rb-row.enemy .rminion.targetable')
    if not t: break
    t.click(); page.wait_for_timeout(80)
  if page.query_selector('.relic-result'): return
  page.click('.rb-actions .end')
def wait_my_turn(page, timeout=60):
  # One atomic check inside the page: the board re-renders after every rival step.
  t0=time.time()
  while time.time()-t0<timeout:
    st=page.evaluate("""() => { if (document.querySelector('.relic-result')) return 'over';
      const e = document.querySelector('.rb-actions .end');
      return e && !e.disabled && !document.querySelector('.rb-overlay') ? 'mine' : 'wait'; }""")
    if st!='wait': return st
    page.wait_for_timeout(150)
  return 'timeout'
with sync_playwright() as p:
  b=p.chromium.launch()
  ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True,bypass_csp=True)
  page=ctx.new_page()
  page.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
  page.on('pageerror',lambda e: errs.append('pageerror '+str(e)))
  page.goto(URL); page.wait_for_selector('.modal .btn'); page.click('.modal .btn')
  open_relics(page); page.screenshot(path=f'{OUT}/01-home.png')
  L('home metrics:', page.inner_text('.relic-hero .arc-metrics').replace('\n',' | '))
  # packs
  page.click('text=Open packs'); page.wait_for_selector('.rb-pack'); page.screenshot(path=f'{OUT}/02-packs.png')
  page.click('text=Open a pack'); page.wait_for_selector('.rb-back'); page.screenshot(path=f'{OUT}/03-pack-closed.png')
  page.query_selector_all('.rb-back')[0].click(); page.wait_for_timeout(300)
  page.click('text=Reveal all'); page.wait_for_timeout(500); page.screenshot(path=f'{OUT}/04-pack-revealed.png')
  L('pack 1:', [x.inner_text().split('\n')[0] for x in page.query_selector_all('.rb-revealed .rc-name')])
  page.click('text=Open another'); page.wait_for_selector('.rb-back'); page.click('text=Reveal all'); page.wait_for_timeout(300)
  L('pack 2:', [x.inner_text() for x in page.query_selector_all('.rb-revealed .rc-name')])
  page.click('text=Done'); page.wait_for_selector('.relic-hero')
  # collection & deck
  page.click('text=Collection'); page.wait_for_selector('.rb-grid'); page.screenshot(path=f'{OUT}/05-collection.png')
  page.click('.rb-grid .rcard:not(.locked)'); page.wait_for_selector('.rb-sheet'); page.screenshot(path=f'{OUT}/06-inspect.png')
  page.click('.rb-sheet >> text=Close')
  page.click('.rb-tabs >> text=Deck'); page.wait_for_selector('.rb-curve'); page.screenshot(path=f'{OUT}/07-deck.png')
  page.click('button:text-is("Clear")'); page.click('button:text-is("Auto-complete")'); page.wait_for_timeout(200)
  L('deck after autofill:', page.inner_text('.rb-tabs .btn.primary'))
  page.click('.arc-header .btn'); page.wait_for_selector('.relic-hero')
  # realm & duel
  page.click('.rb-stage >> nth=0'); page.wait_for_selector('.rb-realm'); page.screenshot(path=f'{OUT}/08-realm.png')
  page.click('.arc-actions >> text=Battle'); page.wait_for_selector('.rb-mull'); page.screenshot(path=f'{OUT}/09-mulligan.png')
  page.query_selector_all('.rb-mull .rcard')[0].click(); page.click('.rb-sheet >> text=Replace 1'); page.wait_for_timeout(200)
  page.screenshot(path=f'{OUT}/10-duel-start.png')
  turns=0; saved_resume=False
  while turns<40:
    st=wait_my_turn(page)
    if st!='mine': break
    if turns==2 and not saved_resume:
      # select a hand card to show detail panel for screenshot
      c=page.query_selector('.rb-hand .rcard'); c.click(); page.wait_for_timeout(100); page.screenshot(path=f'{OUT}/11-duel-detail.png')
      page.click('.rb-detail >> text=Cancel')
      before=page.inner_text('.arc-header strong')
      page.click('text=‹ Menu'); page.wait_for_selector('.rb-sheet'); page.click('button:text-is("Save and leave")'); page.wait_for_selector('.rb-resume')
      page.screenshot(path=f'{OUT}/12-resume-card.png')
      page.reload(); page.wait_for_selector('.hub', timeout=10000)
      open_relics(page); page.wait_for_selector('.rb-resume'); page.click('.rb-resume .btn')
      page.wait_for_selector('.rb-table'); after=page.inner_text('.arc-header strong')
      L('resume after reload:', before, '->', after); saved_resume=True
      assert before == after, (before, after)
      continue
    play_turn(page); turns+=1
    if turns==4: page.screenshot(path=f'{OUT}/13-duel-mid.png')
  page.wait_for_timeout(300)
  page.screenshot(path=f'{OUT}/14-result.png')
  L('turns played:', turns, 'result:', page.inner_text('.relic-result h1') if page.query_selector('.relic-result') else 'none')
  if page.query_selector('.relic-result'): L('result text:', page.inner_text('.relic-result').replace('\n',' | ')[:300])
  save=page.evaluate("JSON.parse(localStorage.getItem('neuroarcade.v1.save.relics'))")
  ext=page.evaluate("JSON.parse(localStorage.getItem('neuroarcade.v1.save.relics_ext'))")
  L('save: v',save['v'],'rev',save['rev'],'unlocked',save['unlocked'],'wins',save['wins'],'losses',save['losses'],'gold',save['gold'],'packs',save['packs'],'duel',save['duel'],'claimed',save['claimed'],'mirror rev',ext['rev'])
  # reload: reward must not be granted again
  page.reload(); page.wait_for_selector('.hub'); open_relics(page)
  save2=page.evaluate("JSON.parse(localStorage.getItem('neuroarcade.v1.save.relics'))")
  L('after reload: unlocked',save2['unlocked'],'wins',save2['wins'],'gold',save2['gold'],'packs',save2['packs'])
  assert saved_resume and page.query_selector('.relic-hero')
  assert save['duel'] is None and save['claimed'] == 1 and save['opened'] == 2
  assert save['wins'] == 1 and save['unlocked'] == 1 and save['gold'] > 0, save
  assert save == ext == save2, 'reward or mirror changed across reload'
  # Finish session path via result? Go back to hub via ctx.exit
  page.click('.arc-header .btn'); page.wait_for_selector('.hub'); L('back to hub ok')
  b.close()
srv.terminate()
print('\n'.join(log)); print('ERRORS:', errs)

assert not errs, errs
