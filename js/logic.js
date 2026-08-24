// Valuator — value-based pricing & freelance rate coach (pure functions, DOM-free).
// All money math is done in integer cents. Test with: node --test tests/

/** Round to 2 decimals (half-away-from-zero with epsilon guard). */
function round2(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return NaN;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Convert a decimal amount to integer cents. Returns null on non-finite input. */
function toCents(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

/**
 * Cost-floor engine: how cheap can this job go before you lose money?
 * @param {object} p
 * @param {number} p.materialsCents  material cost in cents (>= 0)
 * @param {number} p.minutes         billable minutes (>= 0)
 * @param {number} p.rateCents       your hourly rate in cents (>= 0)
 * @param {number} p.overheadPct     overhead % applied on production cost (0..100)
 * @returns {{laborCents:number, productionCents:number, overheadCents:number, floorCents:number}|null}
 */
function costFloor(p = {}) {
  const materials = Number(p.materialsCents);
  const minutes = Number(p.minutes);
  const rate = Number(p.rateCents);
  if (!Number.isFinite(materials) || materials < 0) return null;
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  if (!Number.isFinite(rate) || rate < 0) return null;
  const ovhRaw = Number(p.overheadPct);
  const overheadPct = Number.isFinite(ovhRaw) ? Math.min(Math.max(ovhRaw, 0), 100) : 0;

  const labor = (minutes / 60) * rate;
  const production = materials + labor;
  const overhead = production * (overheadPct / 100);
  const floor = Math.round(production + overhead);

  return {
    laborCents: Math.round(labor),
    productionCents: Math.round(production),
    overheadCents: Math.round(overhead),
    floorCents: floor,
  };
}

/**
 * Margin pricing: price so that profit is marginPct of the PRICE (not markup).
 * Uses ceil so the quoted price never dips below the true floor after rounding.
 * @param {number} costCents
 * @param {number} marginPct 0..99.999…
 * @returns {number|null} priceCents (integer, >= cost)
 */
function priceAtMargin(costCents, marginPct) {
  const cost = Number(costCents);
  const mRaw = Number(marginPct);
  if (!Number.isFinite(cost) || cost < 0) return null;
  if (!Number.isFinite(mRaw) || mRaw < 0 || mRaw >= 100) return null;
  const price = Math.ceil(cost / (1 - mRaw / 100));
  return price;
}

/** Profit in cents for a given price/cost pair (null when price < cost). */
function profitCents(priceCents, costCents) {
  const price = Number(priceCents);
  const cost = Number(costCents);
  if (!Number.isFinite(price) || !Number.isFinite(cost)) return null;
  if (price < cost) return null;
  return Math.round(price - cost);
}

/**
 * Minimum hourly rate needed to hit a monthly take-home target,
 * accounting for overhead as a % markup on labour.
 * Solve: hoursMonth * rate * (1 + ovh) = target  =>  rate = target / ((1+ovh) * hoursMonth)
 * @param {object} o
 * @param {number} o.targetMonthlyCents
 * @param {number} o.hoursPerWeek   (> 0)
 * @param {number} [o.overheadPct]  default 20
 * @returns {{rateCentsPerHour:number, hoursPerMonth:number}|null}
 */
function minRateForTarget(o = {}) {
  const target = Number(o.targetMonthlyCents);
  const hpw = Number(o.hoursPerWeek);
  if (!Number.isFinite(target) || target < 0) return null;
  if (!Number.isFinite(hpw) || hpw <= 0) return null;
  const ovhRaw = Number(o.overheadPct);
  const overheadPct = Number.isFinite(ovhRaw) ? Math.min(Math.max(ovhRaw, 0), 100) : 20;

  const HOURS_PER_MONTH = 52 / 12; // average work-weeks per month
  const hoursPerMonth = hpw * HOURS_PER_MONTH;
  const laborNeeded = target / (1 + overheadPct / 100);
  const rate = Math.ceil(laborNeeded / hoursPerMonth);
  return { rateCentsPerHour: rate, hoursPerMonth: Math.round(hoursPerMonth * 100) / 100 };
}

/**
 * Value-based anchor: median market price × perceived-value multiplier.
 * @param {number} medianCents
 * @param {number} multiplier (> 0)
 * @returns {number|null}
 */
function valueAnchor(medianCents, multiplier) {
  const median = Number(medianCents);
  const mult = Number(multiplier);
  if (!Number.isFinite(median) || median < 0) return null;
  if (!Number.isFinite(mult) || mult <= 0) return null;
  return Math.round(median * mult);
}

/**
 * Charm pricing in cents. mode "down" → biggest .90/.95/.99 below the price;
 * mode "up" → next whole unit.
 * @param {number} priceCents
 * @param {"down"|"up"} mode
 * @returns {number|null}
 */
function charmPrice(priceCents, mode) {
  const p = Number(priceCents);
  if (!Number.isFinite(p) || p < 0) return null;
  if (mode === 'up') {
    if (p % 100 === 0) return Math.round(p);
    return Math.ceil(p / 100) * 100;
  }
  if (mode === 'down') {
    const unit = Math.floor(p / 100);
    const endings = [90, 95, 99];
    for (const u of [unit, unit - 1]) {
      if (u < 0) continue;
      for (const e of [...endings].reverse()) {
        const candidate = u * 100 + e;
        if (candidate < p && candidate > 0) return candidate;
      }
    }
    return null;
  }
  return null;
}

/** Format integer cents as currency. Falls back gracefully when Intl lacks the locale. */
function formatMoney(cents, opts = {}) {
  const c = Number(cents);
  const code = String(opts.code || 'USD');
  const locale = String(opts.locale || 'en-US');
  const safe = Number.isFinite(c) ? c : 0;
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(safe / 100);
  } catch {
    return `${code} ${(safe / 100).toFixed(2)}`;
  }
}

/** Confidence label for a margin level (used by the UI verdict chip). */
function marginVerdict(profitRatioPct) {
  const r = Number(profitRatioPct);
  if (!Number.isFinite(r) || r < 0) return 'bad';
  if (r < 15) return 'low';
  if (r < 35) return 'fair';
  return 'healthy';
}

export {
  round2,
  toCents,
  costFloor,
  priceAtMargin,
  profitCents,
  minRateForTarget,
  valueAnchor,
  charmPrice,
  formatMoney,
  marginVerdict,
};
