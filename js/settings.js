import { h, icon, modal, toast } from './ui.js';
import { acquireProfileWriter, store } from './store.js';
import { VERSION } from './version.js';
import { OVERDUE_DAYS } from './weekly.js';

export function mountSettings(root, ctx) {
  const offlineLine = h('p', { class: 'fine' }, 'Offline: checking…');
  const toggle = (key, title, desc) => {
    const sw = h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(!!store.settings()[key]), 'aria-label': title });
    sw.addEventListener('click', () => {
      const v = !store.settings()[key];
      store.setSetting(key, v);
      sw.setAttribute('aria-checked', String(v));
    });
    return h('div', { class: 'set-row' }, h('div', { class: 'set-text' }, h('strong', null, title), h('span', null, desc)), sw);
  };

  const offline = 'serviceWorker' in navigator && navigator.serviceWorker.controller;
  const status = h(
    'div',
    { class: 'status-card' },
    h('span', { class: 'status-dot ' + (offline ? 'ok' : 'warn') }),
    h(
      'div',
      null,
      h('strong', null, 'Offline status'),
      h('p', null, 'Checking the complete offline release. See the result below.'),
    ),
  );

  async function editProfile(action) {
    let release;
    try { release = await acquireProfileWriter(); }
    catch (err) { toast(err.message); return; }
    if (!release) return toast('Leave Relicbound in the other window and try again.');
    try { action(); } finally { release(); }
  }

  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', 'aria-label': 'Choose a backup file' });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!f) return;
    if (f.size > 1500000) return toast('That file is too large to be a backup.');
    const ok = await modal({
      title: 'Replace your progress?',
      body: h('p', null, 'Importing replaces scores and settings with the backup. If it includes a Relicbound collection, that collection replaces the current one; older backups leave it alone.'),
      actions: [{ label: 'Cancel', value: false }, { label: 'Replace', value: true, kind: 'danger' }],
    });
    if (!ok) return;
    const text = await f.text();
    await editProfile(() => {
      const res = store.importText(text);
      toast(res.ok ? `Imported ${res.sessions} sessions.` : res.error, 3500);
    });
  });

  const exportBtn = h('button', { class: 'btn', type: 'button' }, 'Export backup');
  exportBtn.addEventListener('click', () => {
    const blob = new Blob([store.exportText()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'neuro-arcade-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Backup saved to your downloads.');
  });

  const resetBtn = h('button', { class: 'btn danger', type: 'button' }, 'Erase all progress');
  resetBtn.addEventListener('click', async () => {
    const ok = await modal({
      title: 'Erase everything?',
      body: h('p', null, 'This deletes every score, check-in, learning progress and saved game on this phone. It cannot be undone. Export a backup first if you might want it later.'),
      actions: [{ label: 'Keep my data', value: false }, { label: 'Erase all', value: true, kind: 'danger' }],
    });
    if (ok) {
      await editProfile(() => { store.reset(); toast('All progress erased.'); });
    }
  });

  const updateBtn = ctx.updateReady()
    ? h('div', { class: 'set-row' }, h('div', { class: 'set-text' }, h('strong', null, 'Update ready'), h('span', null, 'A newer version is downloaded. Restart to use it.')), h('button', { class: 'btn primary', type: 'button', onclick: () => ctx.applyUpdate() }, 'Restart'))
    : null;

  const el = h(
    'div',
    { class: 'screen page' },
    h('header', { class: 'page-top' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Back', onclick: () => history.back() }, icon('back', 24)), h('h1', null, 'Settings')),
    h(
      'div',
      { class: 'page-body' },
      status,
      updateBtn,
      h(
        'section',
        { class: 'block' },
        h('h2', null, 'Play'),
        toggle('saver', 'Battery saver', 'Caps animation at 30 frames per second and lowers graphics resolution. On by default.'),
        toggle('sound', 'Sound', 'Game tones and small effects.'),
        toggle('haptics', 'Vibration', 'Short buzzes on swipes and game events.'),
        toggle('reduce', 'Reduce motion', 'Removes screen transitions and card animation.'),
      ),
      h(
        'section',
        { class: 'block' },
        h('h2', null, 'Weekly rotation'),
        h('p', { class: 'fine' }, `Play each of the five original rotation games at least once every week. If a game goes ${OVERDUE_DAYS} days or more without a turn, the home screen shows a reminder. All other games are optional for the rotation. A session counts when you finish it or play for at least a minute.`),
      ),
      h(
        'section',
        { class: 'block' },
        h('h2', null, 'Your data'),
        h('p', { class: 'fine' }, 'All scores live only on this phone. The app makes no network requests, has no accounts, and asks for no permissions. Back up before clearing browser data or changing phones.'),
        h('div', { class: 'btn-row' }, exportBtn, h('button', { class: 'btn', type: 'button', onclick: () => fileInput.click() }, 'Import backup'), fileInput),
        h('div', { class: 'btn-row' }, resetBtn),
        store.persistFailed ? h('p', { class: 'fine warn-text' }, 'This browser is not saving data (private mode or full storage). Progress will be lost when you close the app.') : null,
      ),
      h(
        'section',
        { class: 'block' },
        h('h2', null, 'About'),
        h('p', { class: 'fine' }, 'Neuro Arcade is engaging mental exercise. Studies show training reliably improves the trained skill, while transfer to everyday thinking is modest and debated. It is not a medical treatment.'),
        h('p', { class: 'fine' }, 'Version ' + VERSION),
        offlineLine,
      ),
    ),
  );
  root.append(el);
  ctx.offlineStatus && ctx.offlineStatus().then((st) => {
    if (!st) offlineLine.textContent = 'Offline: not set up yet. Open the app once with internet, then reload.';
    else if (st.have === st.total) offlineLine.textContent = `Offline: ready (${st.total} files saved, version ${st.version}).`;
    else offlineLine.textContent = `Offline: ${st.have} of ${st.total} files saved. Connect to the internet to finish.`;
  });
  return { destroy() {} };
}
