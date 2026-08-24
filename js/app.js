// Valuator — UI wiring. All math lives in logic.js (tested); this file only glues DOM.
'use strict';

import {
  costFloor,
  priceAtMargin,
  profitCents,
  minRateForTarget,
  valueAnchor,
  charmPrice,
  formatMoney,
  marginVerdict,
} from './logic.js';

const $ = (id) => document.getElementById(id);
const LS = {
  lang: 'valuator.lang',
  currency: 'valuator.currency',
  saved: 'valuator.saved',
};
const SUPPORTED_LANGS = ['en', 'pt-BR'];

// ---------- i18n ----------
const i18n = (() => {
  let dict = {};
  let lang = 'en';
  const deepGet = (obj, path) =>
    path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

  const detect = () => {
    let saved = null;
    try { saved = localStorage.getItem(LS.lang); } catch { /* private mode */ }
    if (saved && SUPPORTED_LANGS.includes(saved)) return saved;
    const nav = (navigator.language || 'en').toLowerCase();
    return nav.startsWith('pt') ? 'pt-BR' : 'en';
  };

  const load = async (next) => {
    if (!SUPPORTED_LANGS.includes(next)) next = 'en';
    const res = await fetch(`./locales/${next}.json`);
    dict = await res.json();
    if (next !== 'en') {
      const en = await (await fetch('./locales/en.json')).json();
      dict = { ...en, ...dict };
    }
    lang = next;
    try { localStorage.setItem(LS.lang, next); } catch { /* private mode */ }
    document.documentElement.lang = lang;
  };

  const apply = (root = document) => {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const v = deepGet(dict, el.getAttribute('data-i18n'));
      if (typeof v === 'string') el.textContent = v;
    });
    root.querySelectorAll('[data-i18n-ph]').forEach((el) => {
      const v = deepGet(dict, el.getAttribute('data-i18n-ph'));
      if (typeof v === 'string') el.setAttribute('placeholder', v);
    });
  };

  const t = (key, fallback = '') => deepGet(dict, key) ?? fallback;

  return { load, apply, t, detect, currentLang: () => lang };
})();

// ---------- currency ----------
let currency = { code: 'USD', locale: 'en-US' };
try {
  const saved = JSON.parse(localStorage.getItem(LS.currency) || 'null');
  if (saved && saved.code && saved.locale) currency = saved;
} catch { /* default */ }
function persistCurrency() {
  try { localStorage.setItem(LS.currency, JSON.stringify(currency)); } catch { /* quota */ }
}
const fmt = (cents) => formatMoney(cents, currency);

// ---------- tiny helpers ----------
const setText = (id, s) => { $(id).textContent = s; };
const showError = (id, key) => {
  const el = $(id);
  el.textContent = i18n.t(`err.${key}`, key === 'required' ? 'Fill in the required fields.' : "Those numbers don't compute.");
  el.hidden = false;
};
const hideError = (id) => { $(id).hidden = true; };
const toast = (msg) => {
  const dlg = $('toast');
  $('toast-msg').textContent = msg;
  if (typeof dlg.showModal === 'function') {
    try { dlg.showModal(); } catch { /* already open */ }
    setTimeout(() => { try { dlg.close(); } catch { /* noop */ } }, 1800);
  }
};

// ---------- tabs ----------
function wireTabs() {
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      document.querySelectorAll('.panel').forEach((p) => { p.hidden = p.id !== `panel-${tab.dataset.tab}`; });
    });
  });
}

// ---------- language selector ----------
function wireLang() {
  const sel = $('lang-select');
  sel.innerHTML = '';
  for (const [code, name] of [['en', 'English'], ['pt-BR', 'Português (BR)']]) {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = name;
    sel.appendChild(opt);
  }
  sel.value = i18n.currentLang();
  sel.addEventListener('change', async () => {
    await i18n.load(sel.value);
    i18n.apply();
    applyVerdictText();
    renderSaved();
  });
}

// ---------- currency selector ----------
function wireCurrency() {
  const sel = $('currency-select');
  const wanted = `${currency.code}|${currency.locale}`;
  for (const opt of sel.options) {
    if (opt.value === wanted) sel.value = wanted;
  }
  sel.addEventListener('change', () => {
    const [code, locale] = sel.value.split('|');
    currency = { code, locale };
    persistCurrency();
    rerenderResults();
  });
}

// ---------- floor panel ----------
let lastFloor = null; // full snapshot for re-render + save

function runFloor() {
  hideError('fl-error');
  const materialsCents = Math.round(parseFloat($('fl-materials').value || '0') * 100);
  const minutes = parseFloat($('fl-minutes').value);
  const rateCents = Math.round(parseFloat($('fl-rate').value) * 100);
  const overheadPct = parseFloat($('fl-overhead').value) || 0;
  const marginPct = parseFloat($('fl-margin').value) || 0;

  if (Number.isNaN(minutes) || Number.isNaN(rateCents)) {
    showError('fl-error', 'required');
    $('fl-result').hidden = true;
    return;
  }

  const cf = costFloor({ materialsCents, minutes, rateCents, overheadPct });
  if (!cf || cf.floorCents <= 0) {
    showError('fl-error', 'noResult');
    $('fl-result').hidden = true;
    return;
  }
  const priceCents = priceAtMargin(cf.floorCents, marginPct);
  if (priceCents == null) {
    showError('fl-error', 'noResult');
    $('fl-result').hidden = true;
    return;
  }
  const profit = profitCents(priceCents, cf.floorCents) ?? 0;
  lastFloor = { materialsCents, minutes, rateCents, overheadPct, marginPct, ...cf, priceCents, profitCents: profit };

  renderFloorResults();

  const ratio = priceCents > 0 ? (profit / priceCents) * 100 : -1;
  const chip = $('fl-verdict-chip');
  chip.dataset.verdict = marginVerdict(ratio);
  applyVerdictText();

  updateCharm();
  $('fl-result').hidden = false;
}

function renderFloorResults() {
  if (!lastFloor) return;
  setText('fl-r-labor', fmt(lastFloor.laborCents));
  setText('fl-r-overhead', fmt(lastFloor.overheadCents));
  setText('fl-r-production', fmt(lastFloor.productionCents));
  setText('fl-r-floor', fmt(lastFloor.floorCents));
  setText('fl-r-price', fmt(lastFloor.priceCents));
  setText('fl-r-profit', fmt(lastFloor.profitCents));
}

function applyVerdictText() {
  const chip = $('fl-verdict-chip');
  if (!chip.dataset.verdict) return;
  chip.className = `chip ${chip.dataset.verdict}`;
  setText('fl-verdict-text', i18n.t(`floor.verdict.${chip.dataset.verdict}`, ''));
}

function updateCharm() {
  if (!lastFloor) return;
  const mode = $('fl-charm').value;
  const c = charmPrice(lastFloor.priceCents, mode);
  setText('fl-charm-price', c == null ? '—' : fmt(c));
}

// ---------- target panel ----------
let lastTarget = null;

function runTarget() {
  hideError('tg-error');
  const incomeCents = Math.round(parseFloat($('tg-income').value) * 100);
  const hoursPerWeek = parseFloat($('tg-hours').value);
  const overheadPct = parseFloat($('tg-overhead').value) || 0;

  if (Number.isNaN(incomeCents) || Number.isNaN(hoursPerWeek)) {
    showError('tg-error', 'required');
    $('tg-result').hidden = true;
    return;
  }
  const r = minRateForTarget({ targetMonthlyCents: incomeCents, hoursPerWeek, overheadPct });
  if (!r) {
    showError('tg-error', 'noResult');
    $('tg-result').hidden = true;
    return;
  }
  lastTarget = { targetMonthlyCents: incomeCents, hoursPerWeek, overheadPct, ...r };
  setText('tg-r-rate', `${fmt(r.rateCentsPerHour)}/h`);
  setText('tg-r-hours', String(r.hoursPerMonth));
  $('tg-result').hidden = false;
}

// ---------- anchor panel ----------
let lastAnchor = null;

function runAnchor() {
  hideError('an-error');
  const medianCents = Math.round(parseFloat($('an-median').value) * 100);
  const mult = parseFloat($('an-mult').value);
  if (Number.isNaN(medianCents) || Number.isNaN(mult)) {
    showError('an-error', 'required');
    $('an-result').hidden = true;
    return;
  }
  const anchor = valueAnchor(medianCents, mult);
  if (anchor == null) {
    showError('an-error', 'noResult');
    $('an-result').hidden = true;
    return;
  }
  lastAnchor = { medianCents, mult, anchorCents: anchor };
  setText('an-r-anchor', fmt(anchor));
  $('an-result').hidden = false;
}

// ---------- re-render on currency change ----------
function rerenderResults() {
  renderFloorResults();
  updateCharm();
  if (lastTarget) setText('tg-r-rate', `${fmt(lastTarget.rateCentsPerHour)}/h`);
  if (lastAnchor) setText('an-r-anchor', fmt(lastAnchor.anchorCents));
  renderSaved();
}

// ---------- demo data (<60 s first experience) ----------
function loadDemo() {
  $('fl-materials').value = '12.50';
  $('fl-minutes').value = '90';
  $('fl-rate').value = '35';
  $('fl-overhead').value = '15';
  $('fl-margin').value = '40';
  $('tg-income').value = '6000';
  $('tg-hours').value = '20';
  $('an-median').value = '150';
  runFloor();
  runTarget();
  runAnchor();
}

// ---------- saved scenarios ----------
function loadSaved() {
  try { return JSON.parse(localStorage.getItem(LS.saved) || '[]'); } catch { return []; }
}
function persistSaved(list) {
  try { localStorage.setItem(LS.saved, JSON.stringify(list.slice(0, 100))); } catch { /* quota */ }
}

function saveScenario(label, summary, data) {
  const list = loadSaved();
  list.unshift({
    id: `sc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label,
    summary,
    iso: new Date().toISOString(), // ISO-8601 always
    currency: currency.code,
    data,
  });
  persistSaved(list);
  renderSaved();
  toast(i18n.t('saved.title', 'Saved'));
}

function renderSaved() {
  const list = loadSaved();
  const ul = $('saved-list');
  ul.innerHTML = '';
  $('saved-empty').hidden = list.length > 0;
  list.forEach((sc) => {
    const li = document.createElement('li');
    li.className = 'saved-item';
    const main = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = sc.label;
    const detail = document.createElement('span');
    detail.className = 'saved-detail';
    detail.textContent = `${new Date(sc.iso).toLocaleDateString()} · ${sc.summary} (${sc.currency})`;
    main.append(title, detail);
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'mini danger';
    del.textContent = i18n.t('saved.delete', 'Delete');
    del.setAttribute('aria-label', `${i18n.t('saved.delete', 'Delete')}: ${sc.label}`);
    del.addEventListener('click', () => {
      persistSaved(loadSaved().filter((s) => s.id !== sc.id));
      renderSaved();
    });
    li.append(main, del);
    ul.appendChild(li);
  });
}

function wireSaveButtons() {
  $('fl-save').addEventListener('click', () => {
    if (!lastFloor) return toast(i18n.t('err.required'));
    saveScenario(
      i18n.t('tabs.floor'),
      `${fmt(lastFloor.priceCents)} · +${fmt(lastFloor.profitCents)}`,
      lastFloor
    );
  });
  $('tg-save').addEventListener('click', () => {
    if (!lastTarget) return toast(i18n.t('err.required'));
    saveScenario(i18n.t('tabs.target'), `${fmt(lastTarget.rateCentsPerHour)}/h`, lastTarget);
  });
  $('an-save').addEventListener('click', () => {
    if (!lastAnchor) return toast(i18n.t('err.required'));
    saveScenario(i18n.t('tabs.anchor'), fmt(lastAnchor.anchorCents), lastAnchor);
  });
}

// ---------- export / import ----------
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
function wireExportImport() {
  $('btn-export').addEventListener('click', () => {
    download(`valuator-export-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ app: 'valuator', exportedAt: new Date().toISOString(), scenarios: loadSaved() }, null, 2));
  });
  $('btn-import').addEventListener('click', () => $('file-import').click());
  $('file-import').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = Array.isArray(parsed.scenarios) ? parsed.scenarios : [];
      const seen = new Set();
      persistSaved([...incoming, ...loadSaved()].filter((s) =>
        s && typeof s.id === 'string' && !seen.has(s.id) && seen.add(s.id)));
      renderSaved();
      toast(i18n.t('saved.import', 'Imported'));
    } catch {
      toast('Invalid file');
    }
    e.target.value = '';
  });
}

// ---------- service worker ----------
function wireSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* offline only */ });
  }
}

// ---------- boot ----------
async function boot() {
  wireTabs();
  wireLang();
  wireCurrency();
  await i18n.load(i18n.detect());
  i18n.apply();
  applyVerdictText();

  $('form-floor').addEventListener('submit', (e) => { e.preventDefault(); runFloor(); });
  $('form-target').addEventListener('submit', (e) => { e.preventDefault(); runTarget(); });
  $('form-anchor').addEventListener('submit', (e) => { e.preventDefault(); runAnchor(); });
  $('btn-demo').addEventListener('click', loadDemo);
  $('fl-charm').addEventListener('change', updateCharm);
  wireSaveButtons();
  wireExportImport();
  renderSaved();
  wireSW();
}

boot().catch(console.error);
