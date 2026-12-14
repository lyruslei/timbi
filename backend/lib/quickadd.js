const NUMBERS = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sat_fat', 'sodium', 'cholesterol', 'potassium'];
const MAX_GRAMS = 5000;
const MAX_NAME = 88;
const OFTEN = 10;

export const isGrams = (n) => typeof n === 'number' && n > 0 && n <= MAX_GRAMS;

export const baseName = (food) =>
  (food.replace(/\s*(,[^,]*\d[^,]*|\([^()]*\d[^()]*\))$/, '').trim() || food).slice(0, MAX_NAME);

export function readGrams(food, qty) {
  const m = /, (?:(\d+(?:\.\d+)?) × )?(?:[^,]*[^\d.,])?(\d+(?:\.\d+)?) ?(?:g|ml)\)?$/i.exec(food);
  if (!m) return null;
  const times = m[1] ? Number(m[1]) : 1;
  const weight = Number(m[2]);
  if (qty !== times && !(times === 1 && qty === weight)) return null;
  const grams = times * weight;
  return isGrams(grams) ? grams : null;
}

const describe = (row, name = baseName(row.food)) => ({
  text: row.qty === 1 ? row.food : `${row.food} ×${row.qty}`,
  name,
  grams: readGrams(row.food, row.qty),
  pieces: row.food === name ? row.qty : null,
  ...Object.fromEntries(NUMBERS.map((k) => [k, row[k] ?? null])),
});

const latestByName = (rows) => {
  const foods = new Map();
  for (const row of rows) {
    if (!(row.kcal > 0)) continue;
    const key = baseName(row.food).toLowerCase();
    foods.set(key, { row, times: (foods.get(key)?.times ?? 0) + 1 });
  }
  return [...foods.values()];
};

export function quickLists(rows, myFoods, dayBefore) {
  return {
    yesterday: latestByName(rows.filter((r) => r.day === dayBefore)).map(({ row }) => describe(row)),
    often: latestByName(rows).sort((a, b) => b.times - a.times).slice(0, OFTEN).map(({ row }) => describe(row)),
    saved: myFoods.filter((f) => f.kcal > 0)
      .map((f) => describe({ ...f, food: `${f.name}, ${f.serving}`, qty: 1 }, f.name)),
  };
}
