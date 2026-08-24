/** — Valuator: value-based assessment & rate negotiation (pure functions, DOM-free).
 * Test with: node --test tests/
 * 'use strict';
 */

/** Scale a raw score (0-100) to a weighted category.
 * @param {number} raw score 0-100
 * @param {number[]} thresholds ascending breakpoints (e.g. [60, 80, 90])
 * @param {string[]} labels corresponding labels (length = thresholds.length + 1)
 * @returns {string} the category label
 */
function assignCategory(raw, thresholds = [60, 80, 90], labels = ['Baixo', 'Médio', 'Alto', 'Excelente']) {
  if (!Number.isFinite(raw) || raw < 0) return 'Indefinido';
  if (raw >= thresholds[thresholds.length - 1]) return labels[labels.length - 1];
  for (let i = 0; i < thresholds.length; i++) {
    if (raw < thresholds[i]) return labels[i];
  }
  return labels[labels.length - 1];
}

/** Validate that a rate proposal is financially sustainable.
 * @param {object} p
 * @param {number} p.materials          per-unit material cost (may be 0 for service-only)
 * @param {number} p.laborHours         hours per unit
 * @param {number} p.hourlyRate         proposed hourly rate
 * @param {number} p.overheadPct        overhead % of production cost
 * @param {number} p.desiredMarginPct   desired margin % on price
 * @returns {{ok:boolean, productionCost:number, totalCost:number,
 *   suggestedPrice:number, profit:number, category:string}|null}
 */
function validateRateProposal(p = {}) {
  const materials = Number(p.materials);
  const laborHours = Number(p.laborHours);
  const hourlyRate = Number(p.hourlyRate);
  if (!Number.isFinite(materials) || materials < 0) return null;
  if (!Number.isFinite(laborHours) || laborHours < 0) return null;
  if (!Number.isFinite(hourlyRate) || hourlyRate < 0) return null;

  const overheadPct = Math.min(Math.max(Number(p.overheadPct) || 0, 0), 100);
  const desiredMarginPct = Math.min(Math.max(Number(p.desiredMarginPct) || 0, 0), 100);

  const laborCost = laborHours * hourlyRate;
  const productionCost = materials + laborCost;
  const overhead = productionCost * (overheadPct / 100);
  const totalCost = productionCost + overhead;

  if (totalCost <= 0) return null;

  // price = cost / (1 - margin), same as PriceCraft
  const margin = desiredMarginPct / 100;
  const suggestedPrice = totalCost / (1 - margin);
  const profit = suggestedPrice - totalCost;

  const category = assignCategory(
    Math.round((profit / totalCost) * 100)
  );

  return {
    ok: true,
    productionCost: Math.round2(productionCost),
    totalCost: Math.round2(totalCost),
    suggestedPrice: Math.round2(suggestedPrice),
    profit: Math.round2(profit),
    category,
  };
}

/** Compute the minimum hourly rate needed to reach a target monthly income.
 * @param {object} opts
 * @param {number} opts.targetMonthly   desired monthly income (after tax/profit)
 * @param {number} opts.hoursPerWeek    hours worked per week
 * @param {number} [opts.overheadPct=20] overhead % of production cost
 * @param {number} [materialsPerMonth=0] estimated material cost per month
 * @returns {{minimumHourlyRate:number, effectiveRate:number, estimatedMonthly:number}|null}
 */
function minRateForTarget(opts = {}) {
  const target = Number(opts.targetMonthly);
  const hoursPerWeek = Number(opts.hoursPerWeek);
  if (!Number.isFinite(target) || target < 0 || !Number.isFinite(hoursPerWeek) || hoursPerWeek <= 0) return null;

  const overheadPct = Math.min(Math.max(Number(opts.overheadPct) || 20, 0), 100);
  const materialsPerMonth = Number(opts.materialsPerMonth) || 0;
  const weeksPerMonth = 52 / 12; // approx

  // total monthly cost = materials + (laborHoursPerMonth * hourlyRate) + overhead
  // laborHoursPerMonth = hoursPerWeek * weeksPerMonth
  // profit = (suggestedPrice - totalCost) ... we solve for hourlyRate given target profit

  // effective hourly rate needed: (target + materialsPerMonth + overhead) / (hoursPerWeek * weeksPerMonth)
  // but overhead is a % of laborCost, so:
  // Let L = laborHoursPerMonth * hourlyRate = hoursPerWeek * weeksPerMonth * hourlyRate
  // overhead = overheadPct/100 * L
  // totalCost = materialsPerMonth + L + overhead = materialsPerMonth + L * (1 + overheadPct/100)
  // targetProfit = target (we want this much profit)
  // But target here is "desired income after costs" - let's treat target as the revenue needed

  // Simpler: minimum hourly rate to hit target revenue (including overhead recovery)
  const hoursPerMonth = hoursPerWeek * weeksPerMonth;
  const rawRate = (target + materialsPerMonth * (1 + overheadPct / 100)) / hoursPerMonth;

  const effectiveRate = Math.max(rawRate, 0);
  const estimatedMonthly = effectiveRate * hoursPerMonth + materialsPerMonth * (1 + overheadPct / 100);

  return { minimumHourlyRate: Math.round2(effectiveRate), effectiveRate: Math.round2(effectiveRate), estimatedMonthly: Math.round2(estimatedMonthly) };
}

/** Round to 2 decimal places using Banker's rounding (Math.round with EPS). */
function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/** Format a number as currency with configurable code + locale.
 * Falls back gracefully when Intl lacks a locale.
 * @param {number} value
 * @param {{code?:string, locale?:string}} opts  defaults USD/en-US
 * @returns {string}
 */
function formatCurrency(value, opts = {}) {
  const num = Number(value);
  const code = String(opts.code || 'USD');
  const locale = String(opts.locale || 'en-US');
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(
      Number.isFinite(num) ? num : 0
    );
  } catch {
    const amount = (Number.isFinite(num) ? num : 0).toFixed(2);
    return `${code} ${amount}`;
  }
}

/** Psychological price endings.
 * mode "charm": 49.00 → 48.90-ish (round down to .90/.99 ending)
 * mode "round": 48.62 → 49.00 (next clean number)
 * @param {number} price
 * @param {string} mode
 * @returns {number|null}
 */
function psychological(price, mode) {
  const n = Number(price);
  if (!Number.isFinite(n) || n < 0) return null;
  if (mode === 'charm') {
    const base = Math.floor(n);
    const candidates = [
      base - 1 + 0.99,
      base - 1 + 0.95,
      base - 1 + 0.9,
      base + 0.99,
      base + 0.95,
      base + 0.9,
    ].sort((a, b) => b - a);
    const hit = candidates.find((c) => c < n && c >= 0);
    return hit === undefined ? null : round2(hit);
  }
  if (mode === 'round') {
    if (n === Math.trunc(n)) return n;
    return Math.ceil(n);
  }
  return null;
}

export {
  assignCategory,
  validateRateProposal,
  minRateForTarget,
  round2,
  formatCurrency,
  psychological,
};