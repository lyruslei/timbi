import { route, HttpError } from '../lib/http.js';
import { isValidDay, validateItem } from '../lib/validate.js';
import { quickLists, isGrams } from '../lib/quickadd.js';
import { sumTotals } from '../lib/totals.js';
import { addDays } from '../lib/days.js';
import { deps } from '../lib/deps.js';

const MAX_FOODS = 50;
const fmt = (n) => Math.round(n).toLocaleString('en-US');

const checkList = (list) => {
  if (!Array.isArray(list) || list.length < 1 || list.length > MAX_FOODS) throw new HttpError(400, `Pick 1 to ${MAX_FOODS} foods`);
  return list;
};

async function lists(req, store) {
  const day = req.query?.day;
  if (!isValidDay(day)) throw new HttpError(400, 'Bad day');
  const [rows, myFoods] = await Promise.all([store.getEntriesRange(addDays(day, -30), day), store.listMyFoods()]);
  return quickLists(rows, myFoods, addDays(day, -1));
}

async function guess(req, guessGrams) {
  const foods = checkList(req.body?.foods).map((f) => {
    if (typeof f?.text !== 'string' || !f.text.trim() || f.text.length > 150 || !Number.isFinite(f.kcal)) throw new HttpError(400, 'Bad food');
    return { text: f.text, kcal: f.kcal };
  });
  const found = new Map((await guessGrams(foods)).map(({ index, grams }) => [index, grams]));
  return { grams: foods.map((_, i) => (isGrams(found.get(i)) ? found.get(i) : null)) };
}

async function save(req, store) {
  const { day, today } = req.body ?? {};
  if (!isValidDay(day) || !isValidDay(today)) throw new HttpError(400, 'Bad day');
  if (day > today) throw new HttpError(400, "Can't log food in the future");
  const items = checkList(req.body.items).map((raw) => {
    const r = validateItem(raw);
    if (!r.ok) throw new HttpError(400, 'Check the amounts and try again');
    return r.item;
  });
  const [goals, entries] = await Promise.all([store.getGoals(), store.getEntries(day)]);
  const totals = sumTotals([...entries, ...items]);
  const left = goals.kcal - totals.kcal;
  const text = `Quick add: ${items.map((i) => i.food).join(' + ')}`;
  const reply = `Added ${items.length} food${items.length === 1 ? '' : 's'}. (${fmt(Math.abs(left))} kcal ${left < 0 ? 'over' : 'left'})`;
  await store.logTurnV2({
    logDay: day, msgDay: day, items, copyIds: [], removeIds: [], updates: [], goals: null,
    messages: [{ role: 'user', text }, { role: 'bot', text: reply }],
  });
  return { text, reply, totals, goals };
}

export async function quickAddHandler(req, { store, guessGrams }) {
  if (req.method === 'GET') return { body: await lists(req, store) };
  if (req.method === 'PUT') return { body: await guess(req, guessGrams) };
  return { body: await save(req, store) };
}

export default route({ methods: ['GET', 'PUT', 'POST'], auth: true }, (req) => quickAddHandler(req, deps()));
