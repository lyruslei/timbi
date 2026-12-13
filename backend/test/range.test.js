import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangeHandler } from '../api/range.js';
import { createStore } from '../lib/store.js';
import { HttpError } from '../lib/http.js';

const egg = { kcal: 100, protein: 10, carbs: 1, fat: 5, fiber: 0, sugar: 1, sat_fat: 2, sodium: 70, cholesterol: 180, potassium: 60 };
const is400 = (e) => e instanceof HttpError && e.status === 400;

test('range: totals for both ends, counts logged days once', async () => {
  let asked;
  const store = { async getEntriesRange(...days) { asked = days; return [{ day: '2026-09-10', ...egg }, { day: '2026-09-10', ...egg }, { day: '2026-11-01', ...egg }]; } };
  const { body } = await rangeHandler({ query: { from: '2026-09-10', to: '2026-11-01' } }, store);
  assert.deepEqual(asked, ['2026-09-10', '2026-11-01']);
  assert.equal(body.logged, 2);
  assert.deepEqual(body.totals, { kcal: 300, protein: 30, carbs: 3, fat: 15 });
  assert.equal(body.nutrients.sodium, 210);
});

test('range: missing, invalid or backwards dates are rejected', async () => {
  for (const query of [{}, { from: '2026-09-10' }, { from: 'x', to: '2026-11-01' }, { from: '2026-11-02', to: '2026-11-01' }]) {
    await assert.rejects(rangeHandler({ query }, {}), is400);
  }
});

test('getEntriesRange: reads past the 1,000 row limit', async () => {
  const rows = Array.from({ length: 2300 }, (_, id) => ({ id }));
  const query = {
    select() { return this; }, gte() { return this; }, lte() { return this; }, order() { return this; },
    async range(a, b) { return { data: rows.slice(a, b + 1), error: null }; },
  };
  const store = createStore({ from: () => query });
  assert.deepEqual(await store.getEntriesRange('2026-01-01', '2026-12-31'), rows);
});
