// Valuator — business logic tests (node --test, zero deps)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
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
} from '../js/logic.js';

// ---------- round2 / toCents ----------
test('round2: basic rounding with epsilon guard', () => {
  assert.equal(round2(1.005), 1.01);
});
test('round2: zero and negative', () => {
  assert.equal(round2(0), 0);
  assert.equal(round2(-5.123), -5.12);
});
test('round2: non-finite returns NaN', () => {
  assert.ok(Number.isNaN(round2(NaN)));
  assert.ok(Number.isNaN(round2('abc')));
});
test('toCents: decimal to integer cents', () => {
  assert.equal(toCents(12.34), 1234);
  assert.equal(toCents(0.1 + 0.2), 30); // float noise absorbed
  assert.equal(toCents(-1.5), -150);
});
test('toCents: non-finite rejected', () => {
  assert.equal(toCents(Infinity), null);
  assert.equal(toCents(undefined), null);
});

// ---------- costFloor ----------
test('costFloor: materials + labour + overhead', () => {
  // materials R$10, 90 min at R$40/h = R$60 labor, production 70, overhead 10% → floor 77.00
  const r = costFloor({ materialsCents: 1000, minutes: 90, rateCents: 4000, overheadPct: 10 });
  assert.ok(r);
  assert.equal(r.laborCents, 6000);
  assert.equal(r.productionCents, 7000);
  assert.equal(r.overheadCents, 700);
  assert.equal(r.floorCents, 7700);
});
test('costFloor: zero overhead keeps cost intact', () => {
  const r = costFloor({ materialsCents: 500, minutes: 60, rateCents: 2500, overheadPct: 0 });
  assert.equal(r.floorCents, 3000);
});
test('costFloor: rejects negatives and non-finite', () => {
  assert.equal(costFloor({ materialsCents: -1, minutes: 10, rateCents: 100 }), null);
  assert.equal(costFloor({ materialsCents: 0, minutes: -10, rateCents: 100 }), null);
  assert.equal(costFloor({ materialsCents: 0, minutes: 10, rateCents: NaN }), null);
});
test('costFloor: clamps overhead to [0,100]', () => {
  const r = costFloor({ materialsCents: 0, minutes: 60, rateCents: 1000, overheadPct: 500 });
  assert.equal(r.floorCents, 2000); // 100% ceiling
});

// ---------- priceAtMargin ----------
test('priceAtMargin: margin on price, not markup', () => {
  // cost 7200, margin 50% → price 14400 (not 10800 markup)
  assert.equal(priceAtMargin(7200, 50), 14400);
});
test('priceAtMargin: ceil never dips below true floor', () => {
  // cost 3333 @ 33% → 3333/0.67 = 4974.6… → ceil 4975
  assert.equal(priceAtMargin(3333, 33), 4975);
});
test('priceAtMargin: rejects invalid inputs', () => {
  assert.equal(priceAtMargin(-1, 50), null);
  assert.equal(priceAtMargin(100, 100), null); // 100% margin impossible
  assert.equal(priceAtMargin(100, NaN), null);
});

// ---------- profitCents ----------
test('profitCents: simple spread', () => {
  assert.equal(profitCents(14400, 7200), 7200);
});
test('profitCents: selling below cost is rejected', () => {
  assert.equal(profitCents(5000, 7200), null);
});

// ---------- minRateForTarget ----------
test('minRateForTarget: covers overhead markup on labour', () => {
  const r = minRateForTarget({ targetMonthlyCents: 500000, hoursPerWeek: 20, overheadPct: 20 });
  assert.ok(r);
  // hours/month ≈ 86.66; laborNeeded = 500000/1.2 ≈ 416666.67 → rate ≈ 4807.69 → ceil 4808
  assert.equal(r.rateCentsPerHour, 4808);
  assert.equal(r.hoursPerMonth, 86.67);
});
test('minRateForTarget: more hours → cheaper rate', () => {
  const a = minRateForTarget({ targetMonthlyCents: 500000, hoursPerWeek: 10 });
  const b = minRateForTarget({ targetMonthlyCents: 500000, hoursPerWeek: 30 });
  assert.ok(a.rateCentsPerHour > b.rateCentsPerHour);
});
test('minRateForTarget: invalid inputs rejected', () => {
  assert.equal(minRateForTarget({ targetMonthlyCents: 1000, hoursPerWeek: 0 }), null);
  assert.equal(minRateForTarget({ targetMonthlyCents: -1, hoursPerWeek: 20 }), null);
});

// ---------- valueAnchor ----------
test('valueAnchor: median × multiplier', () => {
  assert.equal(valueAnchor(15000, 3), 45000);
  assert.equal(valueAnchor(999, 1.5), 1499); // rounded
});
test('valueAnchor: rejects bad input', () => {
  assert.equal(valueAnchor(-1, 2), null);
  assert.equal(valueAnchor(100, 0), null);
});

// ---------- charmPrice ----------
test('charmPrice: down picks largest .9x below price', () => {
  assert.equal(charmPrice(4862, 'down'), 4799);
  assert.equal(charmPrice(4899, 'down'), 4895);
});
test('charmPrice: down near a .99 boundary stays below', () => {
  const p = charmPrice(4799, 'down');
  assert.ok(p < 4799);
  assert.ok(p === 4790 || p === 4795);
});
test('charmPrice: up rounds to next whole unit', () => {
  assert.equal(charmPrice(4862, 'up'), 4900);
  assert.equal(charmPrice(4900, 'up'), 4900); // already whole
});
test('charmPrice: rejects negative and unknown mode', () => {
  assert.equal(charmPrice(-5, 'up'), null);
  assert.equal(charmPrice(100, 'bogus'), null);
});

// ---------- formatMoney ----------
test('formatMoney: USD default', () => {
  assert.equal(formatMoney(123450), '$1,234.50');
});
test('formatMoney: BRL pt-BR', () => {
  const s = formatMoney(123450, { code: 'BRL', locale: 'pt-BR' });
  assert.match(s, /1\.234,50/);
  assert.match(s, /R\$/);
});
test('formatMoney: bogus locale falls back gracefully', () => {
  const s = formatMoney(500, { code: 'USD', locale: 'zz-XX' });
  assert.ok(/\$|USD/.test(s));
});

// ---------- marginVerdict ----------
test('marginVerdict: buckets by profit ratio', () => {
  assert.equal(marginVerdict(5), 'low');
  assert.equal(marginVerdict(20), 'fair');
  assert.equal(marginVerdict(50), 'healthy');
  assert.equal(marginVerdict(-1), 'bad');
  assert.equal(marginVerdict(NaN), 'bad');
});
