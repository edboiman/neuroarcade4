import { validTournament } from './games/conclave-save.js';
import { validReef } from './games/reef-core.js';
// Local-only storage. Everything lives in this browser's localStorage; nothing is ever sent anywhere.
// All data read back (including imported files) is validated and clamped before use.
import { collectible, copyLimit, profile as cardProfile, mergeSaves as mergeCardSaves } from './games/cards-core.js';
import { restore as restoreFarm } from './games/farm-core.js';
import { KNOWN_IDS } from './weekly.js';

const KEY = 'neuroarcade.v1';
const SAVE_PREFIX = 'neuroarcade.v1.save.';
const MAX_SESSIONS = 1500;
const MAX_CHECKINS = 300;
const MAX_SAVE_BYTES = 200000;
const MAX_IMPORT_BYTES = 1500000;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// Extra save keys that are not game IDs. relics_ext mirrors the Relicbound profile for rollback safety.
const EXTRA_SAVES = ['relics_ext','conclave'];

const num = (x, min, max, def) => {
  x = Number(x);
  return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def;
};
const bool = (x, def) => (typeof x === 'boolean' ? x : def);
const safeKey = (k) => typeof k === 'string' && /^[a-z0-9_.-]{1,32}$/.test(k) && !BAD_KEYS.has(k);

const record = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

function validCollection(raw) {
  if (!record(raw) || ('v' in raw && raw.v !== 2) || !record(raw.owned) || !Array.isArray(raw.deck)) return false;
  const normalized = cardProfile(raw);
  if (raw.deck.length !== normalized.deck.length) return false;
  for (const [id, n] of Object.entries(raw.owned)) {
    if (!collectible(id) || !Number.isInteger(n) || n < 0 || n > copyLimit(id)) return false;
  }
  for (const k of ['gold', 'wins', 'unlocked']) if (!Number.isInteger(raw[k])) return false;
  for (const k of ['gold', 'wins', 'unlocked', 'unlocked2', 'unlocked3', 'wildMask', 'wild', 'heroics', 'rev', 'losses', 'packs', 'opened', 'seed', 'power', 'duelSeq', 'claimed']) {
    if (k in raw && raw[k] !== normalized[k]) return false;
  }
  for (const k of ['seen', 'foil']) {
    if (k in raw && (!record(raw[k]) || Object.entries(raw[k]).some(([id, v]) => normalized[k][id] !== v))) return false;
  }
  return raw.duel == null || (record(raw.duel) && !!normalized.duel);
}

// Hold the origin-wide lock for the entire mounted card game, or one Settings restore/erase.
export async function acquireProfileWriter() {
  if (!globalThis.navigator?.locks) throw Error('This browser needs Web Locks to safely edit the collection.');
  return new Promise((resolve, reject) => {
    navigator.locks.request('neuroarcade.v1.profile-writer', { ifAvailable: true }, (lock) => {
      if (!lock) { resolve(null); return; }
      return new Promise((release) => resolve(release));
    }).catch(reject);
  });
}

export function defaults() {
  return {
    v: 1,
    created: Date.now(),
    settings: { saver: true, sound: true, haptics: true, reduce: false, shake: true },
    sessions: [],
    checkins: [],
    skills: {},
    prefs: {},
    seenWeek: 0,
    onboarded: false,
  };
}

export function sanitize(raw) {
  const d = defaults();
  if (!raw || typeof raw !== 'object') return d;
  d.created = num(raw.created, 0, 4e12, d.created);
  d.seenWeek = num(raw.seenWeek, 0, 4e12, 0);
  d.onboarded = bool(raw.onboarded, false);
  const st = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  d.settings = {
    saver: bool(st.saver, true),
    sound: bool(st.sound, true),
    haptics: bool(st.haptics, true),
    reduce: bool(st.reduce, false),
    shake: bool(st.shake, true),
  };
  if (Array.isArray(raw.sessions)) {
    for (const s of raw.sessions.slice(-MAX_SESSIONS * 2)) {
      if (!s || typeof s !== 'object' || !KNOWN_IDS.includes(s.g)) continue;
      d.sessions.push({
        g: s.g,
        t: num(s.t, 0, 4e12, 0),
        d: num(s.d, 0, 86400, 0),
        s: num(s.s, 0, 1e9, 0),
        l: num(s.l, 0, 999, 0),
        a: s.a == null ? null : num(s.a, 0, 1, 0),
        c: bool(s.c, false),
      });
    }
    d.sessions.sort((a, b) => a.t - b.t);
    d.sessions = d.sessions.slice(-MAX_SESSIONS);
  }
  if (Array.isArray(raw.checkins)) {
    for (const c of raw.checkins.slice(-MAX_CHECKINS * 2)) {
      if (!c || typeof c !== 'object') continue;
      d.checkins.push({
        t: num(c.t, 0, 4e12, 0),
        rt: c.rt == null ? null : num(c.rt, 50, 5000, null),
        sp: c.sp == null ? null : num(c.sp, 0, 30, null),
      });
    }
    d.checkins.sort((a, b) => a.t - b.t);
    d.checkins = d.checkins.slice(-MAX_CHECKINS);
  }
  if (raw.skills && typeof raw.skills === 'object') {
    for (const [id, sk] of Object.entries(raw.skills).slice(0, 40)) {
      if (!safeKey(id) || !sk || typeof sk !== 'object') continue;
      const box = {};
      if (sk.box && typeof sk.box === 'object') {
        for (const [k, v] of Object.entries(sk.box).slice(0, 600)) {
          if (safeKey(k)) box[k] = Math.round(num(v, 0, 4, 0));
        }
      }
      d.skills[id] = { rung: Math.round(num(sk.rung, 1, 20, 1)), box };
    }
  }
  if (raw.prefs && typeof raw.prefs === 'object') {
    for (const [id, p] of Object.entries(raw.prefs).slice(0, 20)) {
      if (!safeKey(id) || !p || typeof p !== 'object') continue;
      const out = {};
      for (const [k, v] of Object.entries(p).slice(0, 20)) {
        if (safeKey(k)) out[k] = num(v, -1e9, 1e9, 0);
      }
      d.prefs[id] = out;
    }
  }
  return d;
}

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

let mem = sanitize(read(KEY));
let persistFailed = false;
const listeners = new Set();
const gameMem = new Map();
// Refresh existing windows after restores, erases and ordinary progress writes elsewhere.
globalThis.window?.addEventListener('storage', ({ key }) => {
  if (key === null || key === KEY) {
    mem = sanitize(read(KEY));
    for (const fn of listeners) fn();
  }
  if (key === null) gameMem.clear();
  else if (key.startsWith(SAVE_PREFIX)) gameMem.delete(key.slice(SAVE_PREFIX.length));
});

function write() {
  try {
    localStorage.setItem(KEY, JSON.stringify(mem));
    persistFailed = false;
  } catch {
    persistFailed = true; // private mode or storage full: keep running in memory
  }
  for (const fn of listeners) fn();
}

export const store = {
  get data() {
    return mem;
  },
  get persistFailed() {
    return persistFailed;
  },
  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  settings() {
    return mem.settings;
  },
  setSetting(k, v) {
    if (k in mem.settings && typeof v === 'boolean') {
      mem.settings[k] = v;
      write();
    }
  },
  sessions() {
    return mem.sessions;
  },
  addSession(s) {
    if (!KNOWN_IDS.includes(s.g)) return;
    mem.sessions.push({
      g: s.g,
      t: num(s.t, 0, 4e12, Date.now()),
      d: num(s.d, 0, 86400, 0),
      s: Math.round(num(s.s, 0, 1e9, 0)),
      l: Math.round(num(s.l, 0, 999, 0)),
      a: s.a == null ? null : num(s.a, 0, 1, 0),
      c: !!s.c,
    });
    if (mem.sessions.length > MAX_SESSIONS) mem.sessions.splice(0, mem.sessions.length - MAX_SESSIONS);
    write();
  },
  checkins() {
    return mem.checkins;
  },
  addCheckin(c) {
    mem.checkins.push({
      t: Date.now(),
      rt: c.rt == null ? null : num(c.rt, 50, 5000, null),
      sp: c.sp == null ? null : num(c.sp, 0, 30, null),
    });
    if (mem.checkins.length > MAX_CHECKINS) mem.checkins.shift();
    write();
  },
  skill(id) {
    if (!safeKey(id)) return { rung: 1, box: {} };
    if (!mem.skills[id]) mem.skills[id] = { rung: 1, box: {} };
    return mem.skills[id];
  },
  saveSkills() {
    write();
  },
  pref(id, key, def) {
    const p = mem.prefs[id];
    return p && key in p ? p[key] : def;
  },
  setPref(id, key, val) {
    if (!safeKey(id) || !safeKey(key)) return;
    if (!mem.prefs[id]) mem.prefs[id] = {};
    mem.prefs[id][key] = num(val, -1e9, 1e9, 0);
    write();
  },
  markSeenWeek(wk) {
    mem.seenWeek = wk;
    mem.onboarded = true;
    write();
  },
  // Resumable game saves are kept apart from the main record.
  saveGame(id, obj) {
    if (!safeKey(id)) return false;
    try {
      const txt = JSON.stringify(obj);
      if (!txt || txt.length > MAX_SAVE_BYTES) return false;
      gameMem.set(id, JSON.parse(txt));
      localStorage.setItem(SAVE_PREFIX + id, txt);
      gameMem.delete(id);
      return true;
    } catch {
      persistFailed = true;
      return false;
    }
  },
  loadGame(id) {
    return safeKey(id) ? (gameMem.get(id) ?? read(SAVE_PREFIX + id)) : null;
  },
  clearGame(id) {
    if (!safeKey(id)) return;
    gameMem.delete(id);
    try { localStorage.removeItem(SAVE_PREFIX + id); } catch { /* ignore */ }
  },
  exportText() {
    return JSON.stringify({ app: 'neuro-arcade', format: 1, exported: new Date().toISOString(), data: mem, saves: { relics: this.relicsProfile(), ...Object.fromEntries(['reef','conclave'].map(id=>[id,this.loadGame(id)]).filter(([,v])=>v)), ...(this.loadGame('farm') ? { farm: this.loadGame('farm') } : {}) } }, null, 1);
  },
  // The Relicbound profile as the game sees it (main save merged with its rollback mirror), sanitized.
  relicsProfile() {
    return cardProfile(mergeCardSaves(this.loadGame('relics'), this.loadGame('relics_ext')));
  },
  importText(text) {
    if (typeof text !== 'string' || text.length > MAX_IMPORT_BYTES) return { ok: false, error: 'That file is too large to be a Neuro Arcade backup.' };
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, error: 'That file is not valid backup data.' };
    }
    const bad = { ok: false, error: 'Unsupported or damaged backup. Your current progress was kept.' };
    if (parsed?.app !== 'neuro-arcade' || parsed.format !== 1 || !record(parsed.data)) return bad;
    const d = parsed.data;
    if ((!Array.isArray(d.sessions) && d.v !== 1) || (d.v !== undefined && d.v !== 1)) return bad;
    for (const k of ['sessions', 'checkins']) if (k in d && (!Array.isArray(d[k]) || !d[k].every(record))) return bad;
    for (const k of ['settings', 'skills', 'prefs']) if (k in d && !record(d[k])) return bad;
    if ('saves' in parsed && !record(parsed.saves)) return bad;
    const next = sanitize(d);
    const entries = [];
    if (parsed.saves && 'relics' in parsed.saves) {
      const raw = parsed.saves.relics;
      if (!validCollection(raw)) return bad;
      const p = cardProfile(raw);
      if (raw.duel && !p.duel) return bad;
      p.rev = Math.max(p.rev, this.relicsProfile().rev) + 1;
      const txt = JSON.stringify(p);
      if (txt.length > MAX_SAVE_BYTES) return bad;
      entries.push([SAVE_PREFIX + 'relics', txt], [SAVE_PREFIX + 'relics_ext', txt]);
    }
    if (parsed.saves && 'farm' in parsed.saves) {
      const farm = parsed.saves.farm;
      if (!record(farm) || !Array.isArray(farm.plots) || !Array.isArray(farm.stock) || !Number.isSafeInteger(farm.coins)) return bad;
      entries.push([SAVE_PREFIX + 'farm', JSON.stringify(restoreFarm(farm))]);
    }
    for (const [id,valid] of [['reef',validReef],['conclave',validTournament]]) {
      if(parsed.saves && id in parsed.saves){
        if(!valid(parsed.saves[id]))return bad;
        entries.push([SAVE_PREFIX+id,JSON.stringify(parsed.saves[id])]);
      }
    }
    entries.push([KEY, JSON.stringify(next)]);
    const previous = [];
    try {
      for (const [key, value] of entries) {
        const old = localStorage.getItem(key);
        localStorage.setItem(key, value);
        previous.push([key, old]);
      }
    } catch {
      persistFailed = true;
      try {
        for (const [key, old] of previous.reverse()) {
          if (old === null) localStorage.removeItem(key);
          else localStorage.setItem(key, old);
        }
      } catch {
        return { ok: false, error: 'Restore failed and storage prevented recovery. Keep your backup and retry after freeing space.' };
      }
      return { ok: false, error: 'Restore failed. Your previous progress was kept. Check available storage.' };
    }
    for(const id of ['reef','conclave'])if(parsed.saves?.[id])gameMem.delete(id);
    mem = next;
    if (parsed.saves?.farm) gameMem.delete('farm');
    if (parsed.saves?.relics) {
      gameMem.delete('relics');
      gameMem.delete('relics_ext');
    }
    persistFailed = false;
    for (const fn of listeners) fn();
    return { ok: true, sessions: mem.sessions.length };
  },
  reset() {
    mem = defaults();
    gameMem.clear();
    try {
      localStorage.removeItem(KEY);
      for (const g of [...KNOWN_IDS, ...EXTRA_SAVES]) localStorage.removeItem(SAVE_PREFIX + g);
    } catch {
      /* ignore */
    }
    for (const fn of listeners) fn();
  },
  async requestPersistence() {
    try {
      if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
    } catch {
      /* ignore */
    }
    return false;
  },
};
