import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quickAddHandler } from '../api/quickadd.js';
import { baseName, readGrams } from '../lib/quickadd.js';
import { askGrams } from '../lib/claude.js';
import { HttpError } from '../lib/http.js';

const is400 = (e) => e instanceof HttpError && e.status === 400;
const rice = { food: 'Rice, 150g', qty: 1, kcal: 195, protein: 4, carbs: 42, fat: 0.4, fiber: null };
const egg = { food: 'Egg', qty: 2, kcal: 156, protein: 12.6, carbs: 1.1, fat: 10.6 };

const fakeStore = (rows = []) => ({
  rows,
  saved: [],
  async getEntriesRange(...days) { this.asked = days; return rows; },
  async listMyFoods() { return [{ name: 'Blitz bar', serving: '1 bar (40g)', kcal: 150, protein: 15, carbs: 16, fat: 4 }]; },
  async getGoals() { return { kcal: 2200, protein: 110, carbs: 220, fat: 70 }; },
  async getEntries() { return [egg]; },
  async logTurnV2(turn) { this.saved.push(turn); },
});

test('readGrams: exact weights only, never a misleading one', () => {
  for (const [food, qty, grams] of [
    ['Rice, 150g', 1, 150], ['Rice, 200g', 200, 200], ['Rice, 82.5 g', 1, 82.5], ['Latte, 350ml', 1, 350],
    ['Blitz bar, 1 bar (40g)', 1, 40], ['Blitz bar, 2 × 1 bar (40g)', 2, 80],
    ['Egg', 2, null], ['Egg, 50g', 2, null], ['Rice, 1.5kg', 1, null], ['Chicken 100g protein bar', 1, null],
    ['Rice, 1 cup', 1, null], ['Rice, 0g', 1, null],
  ]) assert.equal(readGrams(food, qty), grams, `${food} ×${qty}`);
});

test('baseName: drops the amount, keeps the rest', () => {
  for (const [food, name] of [
    ['Rice, 150g', 'Rice'], ['Egg, large', 'Egg, large'], ['Chicken adobo (1 serving)', 'Chicken adobo'],
    ['Blitz bar, 2 × 1 bar (40g)', 'Blitz bar'], ['7up', '7up'], ['Egg, large, 50g', 'Egg, large'],
  ]) assert.equal(baseName(food), name);
});

test('GET: yesterday, most logged first with the latest amount, and saved foods', async () => {
  const store = fakeStore([
    { day: '2026-12-01', ...egg }, { day: '2026-12-12', ...rice }, { day: '2026-12-13', ...rice, food: 'Rice, 200g', kcal: 260 },
    { day: '2026-12-13', ...egg }, { day: '2026-12-14', ...rice, food: 'rice, 100g', kcal: 130 },
  ]);
  const { body } = await quickAddHandler({ method: 'GET', query: { day: '2026-12-14' } }, { store });
  assert.deepEqual(store.asked, ['2026-11-14', '2026-12-14']);
  assert.deepEqual(body.yesterday.map((f) => [f.name, f.grams]), [['Rice', 200], ['Egg', null]]);
  assert.deepEqual(body.often.map((f) => [f.name, f.grams]), [['rice', 100], ['Egg', null]]);
  assert.deepEqual([body.saved[0].name, body.saved[0].grams], ['Blitz bar', 40]);
  assert.equal(body.yesterday[1].text, 'Egg ×2');
  assert.equal(body.yesterday[1].pieces, 2);
  assert.equal(body.yesterday[0].fiber, null);
});

test('PUT: guesses line up by index; bad or missing ones are null', async () => {
  const guessGrams = async () => [{ index: 2, grams: 180 }, { index: 0, grams: 100 }, { index: 1, grams: -5 }];
  const foods = ['Egg ×2', 'Toast', 'Adobo', 'Soup'].map((text) => ({ text, kcal: 100 }));
  const { body } = await quickAddHandler({ method: 'PUT', body: { foods } }, { guessGrams });
  assert.deepEqual(body.grams, [100, null, 180, null]);
});

test('POST: saves foods and both chat messages in one turn', async () => {
  const store = fakeStore();
  const { body } = await quickAddHandler({ method: 'POST', body: { day: '2026-12-13', today: '2026-12-14', items: [rice] } }, { store });
  assert.equal(body.totals.kcal, 351);
  assert.equal(body.text, 'Quick add: Rice, 150g');
  assert.equal(body.reply, 'Added 1 food. (1,849 kcal left)');
  assert.equal(store.saved.length, 1);
  assert.equal(store.saved[0].logDay, '2026-12-13');
  assert.equal(store.saved[0].items[0].fiber, null);
  assert.deepEqual(store.saved[0].messages.map((m) => m.role), ['user', 'bot']);
});

test('POST: bad days, empty picks and bad numbers save nothing', async () => {
  const store = fakeStore();
  const good = { day: '2026-12-14', today: '2026-12-14', items: [rice] };
  for (const bad of [{ day: 'x' }, { day: '2026-12-15' }, { items: [] }, { items: 'rice' }, { items: [rice, { ...rice, kcal: 9000 }] }]) {
    await assert.rejects(quickAddHandler({ method: 'POST', body: { ...good, ...bad } }, { store }), is400);
  }
  assert.equal(store.saved.length, 0);
});

test('askGrams: sends indexed foods and returns the list', async () => {
  let sent;
  const client = { messages: { create: async (p) => { sent = p; return { stop_reason: 'end_turn', content: [{ type: 'text', text: '{"foods":[{"index":0,"grams":100}]}' }] }; } } };
  assert.deepEqual(await askGrams([{ text: 'Egg ×2', kcal: 156 }], { client }), [{ index: 0, grams: 100 }]);
  assert.deepEqual(JSON.parse(sent.messages[0].content), [{ index: 0, food: 'Egg ×2', kcal: 156 }]);
});
