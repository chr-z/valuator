// Valuator — UI wiring. All math lives in core.js (tested); this file only glues DOM.
'use strict'
import {
  validateRateProposal,
  minRateForTarget,
  psychological,
  formatCurrency,
  round2,
} from './core.js'

const $ = (id) => document.getElementById(id)

// ---------- currency ----------
const CURRENCY_KEY = 'val_currency'
let currency = { code: 'USD', locale: 'en-US' }
try {
  const saved = JSON.parse(localStorage.getItem(CURRENCY_KEY) || 'null')
  if (saved && saved.code && saved.locale) currency = saved
} catch { /* default */ }

function fmt(n) { return formatCurrency(n, currency) }
function initCurrency() {
  const sel = $('currency-select')
  if (!sel) return
  const wanted = `${currency.code}|${currency.locale}`
  for (const opt of sel.options) {
    if (opt.value === wanted) sel.value = wanted
  }
  sel.addEventListener('change', () => {
    const [code, locale] = sel.value.split('|')
    currency = { code, locale }
    try { localStorage.setItem(CURRENCY_KEY, JSON.stringify(currency)) } catch { /* ignore */ }
    document.dispatchEvent(new CustomEvent('valuator:currencychange'))
  })
}

// ---------- category ----------
function assignCategory(raw, thresholds = [60, 80, 90], labels = ['Baixo', 'Médio', 'Alto', 'Excelente']) {
  if (!Number.isFinite(raw) || raw < 0) return 'Indefinido'
  if (raw >= thresholds[thresholds.length - 1]) return labels[labels.length - 1]
  for (let i = 0; i < thresholds.length; i++) {
    if (raw < thresholds[i]) return labels[i]
  }
  return labels[labels.length - 1]
}

// ---------- rate proposal ----------
function runRateProposal() {
  hideError('vr-error')
  const materials = parseFloat($('vr-materials').value) || 0
  const laborHours = parseFloat($('vr-laborHours').value)
  const hourlyRate = parseFloat($('vr-hourlyRate').value)
  const overheadPct = parseFloat($('vr-overheadPct').value) || 0
  const desiredMarginPct = parseFloat($('vr-desiredMarginPct').value) || 0

  if (Number.isNaN(laborHours) || Number.isNaN(hourlyRate)) {
    showError('vr-error', 'err.required')
    return
  }

  const r = validateRateProposal({ materials, laborHours, hourlyRate, overheadPct, desiredMarginPct })
  if (!r) {
    showError('vr-error', 'err.noResult')
    $('vr-result').hidden = true
    return
  }

  $('vr-r-production').textContent = fmt(r.productionCost)
  $('vr-r-totalcost').textContent = fmt(r.totalCost)
  $('vr-r-price').textContent = fmt(r.suggestedPrice)
  $('vr-r-profit').textContent = fmt(r.profit)
  $('vr-r-category').textContent = r.category
  $('vr-result').hidden = false
}

// ---------- min rate for target ----------
function runMinRate() {
  hideError('mr-error')
  const targetMonthly = parseFloat($('mr-targetMonthly').value)
  const hoursPerWeek = parseFloat($('mr-hoursPerWeek').value)

  if (Number.isNaN(targetMonthly) || Number.isNaN(hoursPerWeek) || hoursPerWeek <= 0) {
    showError('mr-error', 'err.required')
    return
  }

  const r = minRateForTarget({ targetMonthly, hoursPerWeek, overheadPct: 20, materialsPerMonth: 0 })
  if (!r) {
    showError('mr-error', 'err.noResult')
    $('mr-result').hidden = true
    return
  }

  $('mr-r-hourly').textContent = fmt(r.minimumHourlyRate)
  $('mr-r-effective').textContent = fmt(r.effectiveRate)
  $('mr-r-monthly').textContent = fmt(r.estimatedMonthly)
  $('mr-result').hidden = false
}

// ---------- psychological endings ----------
function runPsychological() {
  hideError('p-error')
  const price = parseFloat($('p-price').value)
  const mode = $('p-mode').value
  if (Number.isNaN(price)) {
    showError('p-error', 'err.required')
    return
  }
  const result = psychological(price, mode)
  $('p-result').textContent = result === null ? '—' : fmt(result)
  $('p-result').hidden = false
}

// ---------- saved scenarios ----------
const SAVED_KEY = 'val_saved'
function loadSaved() {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]') } catch { return [] }
}
function persistSaved(list) { try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)) } catch { /* quota */ } } renderSaved() function renderSaved() { const list = loadSaved() const ul = $('saved-list') ul.innerHTML = '' $('saved-empty').hidden = list.length > 0 list.forEach((sc) => { const li = document.createElement('li') li.className = 'saved-item' const main = document.createElement('div') const title = document.createElement('strong') title.textContent = sc.label const detail = document.createElement('span') detail.className = 'saved-detail' detail.textContent = `${new Date(sc.iso).toLocaleDateString()} · ${sc.summary}` main.append(title, detail) const del = document.createElement('button') del.type = 'button' del.className = 'mini danger' del.textContent = window.Valu18N.t('saved.delete') del.setAttribute('aria-label', `${window.Valu18N.t('saved.delete')}: ${sc.label}`) del.addEventListener('click', () => persistSaved(loadSaved().filter((s) => s.id !== sc.id)) li.append(main, del) ul.appendChild(li) }) } function saveScenario(label, summary, data) { const list = loadSaved() list.unshift({ id: `sc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, label, summary, iso: new Date().toISOString(), currency: { ...currency }, data }) persistSaved(list.slice(0, 100)) } function wireSaveButtons() { $('vr-save').addEventListener('click', () => { if (!window.lastValidatedRate) return saveScenario('Proposta validada', `${window.Valu18N.t('vr.r.profit')}: ${fmt(window.lastValidatedRate.profit)}`, window.lastValidatedRate) }) $('mr-save').addEventListener('click', () => { if (!window.lastMinRate) return saveScenario('Meta de renda', `${window.Valu18N.t('mr.r.monthly')}: ${fmt(window.lastMinRate.estimatedMonthly)}`, window.lastMinRate) }) $('p-save').addEventListener('click', () => { if (!window.lastPsychResult) return saveScenario('Preço psicológico', `${window.Valu18N.t('p-result')}: ${fmt(window.lastPsychResult)}`, window.lastPsychResult) }) } function wireRatingButtons() { $('btn-export').addEventListener('click', () => { const payload = JSON.stringify({ app: 'valuator', exportedAt: new Date().toISOString(), scenarios: loadSaved() }, null, 2) const blob = new Blob([payload], { type: 'application/json' }) const a = document.createElement('a') a.href = URL.createObjectURL(blob) a.download = `valuator-scenarios-${new Date().toISOString().slice(0, 10)}.json` a.click() URL.revokeObjectURL(a.href) }) function importJson(file) { const reader = new FileReader() reader.onload = () => { try { const parsed = JSON.parse(String(reader.result)) const incoming = Array.isArray(parsed) ? parsed : parsed.scenarios if (!Array.isArray(incoming)) throw new Error('bad shape') const merged = [...incoming.filter((s) => s && s.label), ...loadSaved()] persistSaved(merged.slice(0, 200)) } catch { /* invalid file → silently ignored */ } } reader.readAsText(file) } e.target.value = '' } // ---------- re-render on language/currency change ---------- function refreshDynamic() { if (window.lastValidatedRate) runRateProposal() if (window.lastMinRate) runMinRate() if (window.lastPsychResult) runPsychological() renderSaved() } // ---------- boot ---------- function boot() { initCurrency() $('form-rateproposal').addEventListener('submit', (e) => { e.preventDefault(); runRateProposal(); window.lastValidatedRate = { ...r } }) $('form-minrate').addEventListener('submit', (e) => { e.preventDefault(); runMinRate(); window.lastMinRate = r }) $('form-psych').addEventListener('submit', (e) => { e.preventDefault(); runPsychological(); window.lastPsychResult = result }) document.addEventListener('valuator:currencychange', refreshDynamic) renderSaved() } if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot) } else { boot() }