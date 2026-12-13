import { route, HttpError } from '../lib/http.js';
import { isValidDay } from '../lib/validate.js';
import { sumTotals, sumNutrients } from '../lib/totals.js';
import { deps } from '../lib/deps.js';

export async function rangeHandler(req, store) {
  const { from, to } = req.query ?? {};
  if (!isValidDay(from) || !isValidDay(to) || from > to) throw new HttpError(400, 'Bad dates');
  const entries = await store.getEntriesRange(from, to);
  const logged = new Set(entries.map((e) => e.day)).size;
  return { body: { logged, totals: sumTotals(entries), nutrients: sumNutrients(entries) } };
}

export default route({ methods: ['GET'], auth: true }, (req) => rangeHandler(req, deps().store));
