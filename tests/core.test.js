// Valuator — business logic tests (node --test, zero deps)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignCategory,
  validateRateProposal,
  minRateForTarget,
  round2,
  formatCurrency,
  psychological,
} from '../js/core.js';

// ---------- assignCategory ----------
test('assignCategory: below first threshold', () => {
  assert.equal(assignCategory(30), 'Baixo');
});
test('assignCategory: between thresholds', () => {
  assert.equal(assignCategory(70), 'Médio');
});
test('assignCategory: above last threshold', () => {
  assert.equal(assignCategory(95), 'Excelente');
});
test('assignCategory: negative value', () => {
  assert.equal(assignCategory(-5), 'Indefinido');
});
test('assignCategory: non-finite', () => {
  assert.equal(assignCategory(NaN), 'Indefinido');
});

// ---------- validateRateProposal ----------
test('validateRateProposal: basic valid proposal', () => {
  const r = validateRateProposal({ materials: 10, laborHours: 2, hourlyRate: 25, overheadPct: 20, desiredMarginPct: 50 });
  assert.ok(r.ok);
  assert.equal(r.productionCost, 60); // 10 + (2*25)
  assert.equal(r.totalCost, 72); // 60 + 20%
  assert.equal(r.suggestedPrice, 144); // 72 / (1-0.5)
  assert.equal(r.profit, 72); // 144 - 72
});
test('validateRateProposal: zero overhead and margin', () => {
  const r = validateRateProposal({ materials: 40, laborHours: 1, hourlyRate: 20, overheadPct: 0, desiredMarginPct: 0 });
  assert.ok(r.ok);
  assert.equal(r.suggestedPrice, 60);
  assert.equal(r.profit, 0);
});
test('validateRateProposal: negative materials rejected', () => {
  assert.equal(validateRateProposal({ materials: -1, laborHours: 2, hourlyRate: 25 }), null);
});
test('validateRateProposal: negative hourlyRate rejected', () => {
  assert.equal(validateRateProposal({ materials: 10, laborHours: 2, hourlyRate: -5 }), null);
});
test('validateRateProposal: round-trip margin/profit', () => {
  const r = validateRateProposal({ materials: 7.3, laborHours: 1.5, hourlyRate: 18, overheadPct: 12, marginPct: 35 });
  assert.ok(Math.abs(r.suggestedPrice - r.totalCost - r.profit) < 0.01);
});

// ---------- minRateForTarget ----------
test('minRateForTarget: basic calculation', () => {
  const r = minRateForTarget({ targetMonthly: 5000, hoursPerWeek: 20 });
  assert.ok(r.ok || r.minimumHourlyRate > 0); // may return object with rate > 0
});
test('minRateForTarget: zero hours invalid', () => {
  assert.equal(minRateForTarget({ targetMonthly: 5000, hoursPerWeek: 0 }), null);
});
test('minRateForTarget: negative target invalid', () => {
  assert.equal(minRateForTarget({ targetMonthly: -100, hoursPerWeek: 20 }), null);
});

// ---------- round2 ----------
test('round2: basic rounding', () => {
  assert.equal(round2(1.005), 1.01);
});
test('round2: zero', () => {
  assert.equal(round2(0), 0);
});
test('round2: negative', () => {
  assert.equal(round2(-5.123), -5.12);
});

// ---------- formatCurrency ----------
test('formatCurrency: USD default', () => {
  assert.equal(formatCurrency(1234.5), '$1,234.50');
});
test('formatCurrency: BRL pt-BR', () => {
  const s = formatCurrency(1234.5, { code: 'BRL', locale: 'pt-BR' });
  assert.match(s, /1\\.234,50/);
  assert.match(s, /R\\$/);
});
test('formatCurrency: fallback bogus locale', () => {
  const s = formatCurrency(5, { code: 'USD', locale: 'xx-YY' });
  assert.ok(/\\$|USD/.test(s));
});

// ---------- psychological ----------
test('psychological: charm ending below price', () => {
  assert.equal(psychological(48.62, 'charm'), 47.99);
});
test('psychological: round up', () => {
  assert.equal(psychological(48.2, 'round'), 49);
});
test('psychological: reject negatives', () => {
  assert.equal(psychological(-5, 'round'), null);
});
test('psychological: reject unknown mode', () => {
  assert.equal(psychological(10, 'bogus'), null);
});