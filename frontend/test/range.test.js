import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangeDates, rangeError, rangeLabel, rangeSummary } from '../lib/range.js';

const range = { from: '2026-09-10', to: '2026-11-01' };
const none = { fiber: null, sugar: null, sat_fat: null, sodium: null, cholesterol: null, potassium: null, partial: false };

test('rangeDates: quick choices include today, custom stays put', () => {
  assert.deepEqual(rangeDates({ days: 7 }, '2026-12-03'), { from: '2026-11-27', to: '2026-12-03' });
  assert.deepEqual(rangeDates(range, '2026-12-03'), range);
});

test('rangeLabel: shows both years only when they differ', () => {
  assert.equal(rangeLabel(range), 'Sep 10 - Nov 1, 2026');
  assert.equal(rangeLabel({ from: '2026-12-20', to: '2027-01-05' }), 'Dec 20, 2026 - Jan 5, 2027');
});

test('rangeError: needs two dates in order, none in the future', () => {
  assert.equal(rangeError(range, '2026-12-03'), '');
  assert.equal(rangeError({ from: range.to, to: range.to }, range.to), '');
  assert.ok(rangeError({ from: '', to: range.to }, '2026-12-03'));
  assert.ok(rangeError({ from: range.to, to: range.from }, '2026-12-03'));
  assert.ok(rangeError({ from: range.from, to: '2026-12-04' }, '2026-12-03'));
});

test('rangeSummary: averages per logged day', () => {
  const s = rangeSummary({ logged: 48, totals: { kcal: 98400, protein: 4992, carbs: 10080, fat: 3120 }, nutrients: { ...none, fiber: 1056, partial: true } }, range);
  assert.deepEqual(s.protein, { label: 'Protein', text: '4,992g', avg: 'avg 104g' });
  assert.equal(s.logged, '48 of 53 days logged');
  assert.equal(s.nutrients[0].avg, 'avg 22g');
  assert.equal(s.nutrients[1].text, '—');
  assert.equal(s.partial, true);
});

test('rangeSummary: nothing logged', () => {
  const s = rangeSummary({ logged: 0, totals: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, nutrients: none }, range);
  assert.equal(s.protein.text, '—');
  assert.equal(s.logged, 'Nothing logged in these dates.');
  assert.equal(s.partial, false);
});
