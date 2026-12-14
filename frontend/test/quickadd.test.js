import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGrams, amountOk, scaleFood, piecesText } from '../lib/quickadd.js';

const egg = { name: 'Egg', grams: 100, pieces: 2, kcal: 156, protein: 12.6, carbs: 1.1, fat: 10.6, fiber: null, sodium: 140 };

test('scaleFood: scales every known number, keeps unknown ones null', () => {
  const r = scaleFood(egg, 110);
  assert.equal(r.food, 'Egg, 110g');
  assert.equal(r.qty, 1);
  assert.equal(r.kcal, 171.6);
  assert.equal(r.sodium, 154);
  assert.equal(r.fiber, null);
  assert.equal(r.potassium, null);
});

test('amountOk: refuses empty, zero and unbelievable amounts', () => {
  assert.ok(amountOk(egg, 110));
  for (const text of ['', '0', '-50', 'abc', '1e3', '99999', '4500']) assert.ok(!amountOk(egg, parseGrams(text)), text);
});

test('parseGrams: accepts a decimal comma', () => assert.equal(parseGrams(' 82,5 '), 82.5));

test('piecesText: only for foods logged by piece', () => {
  assert.equal(piecesText(egg, 110), ', about 2.2 pcs');
  assert.equal(piecesText(egg, 50), ', about 1 pc');
  assert.equal(piecesText({ ...egg, pieces: null }, 50), '');
});
