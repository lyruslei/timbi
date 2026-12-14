const NUMBERS = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sat_fat', 'sodium', 'cholesterol', 'potassium'];
const round1 = (n) => Math.round(n * 10) / 10;

export const parseGrams = (text) => {
  const t = text.trim().replace(',', '.');
  return /^\d*\.?\d+$/.test(t) ? Number(t) : NaN;
};

export const amountOk = (food, grams) =>
  grams >= 1 && grams <= 5000 && food.kcal * grams / food.grams <= 5000
  && ['protein', 'carbs', 'fat'].every((k) => food[k] * grams / food.grams <= 500);

export const scaleFood = (food, grams) => ({
  food: `${food.name}, ${round1(grams)}g`,
  qty: 1,
  ...Object.fromEntries(NUMBERS.map((k) => [k, typeof food[k] === 'number' ? round1(food[k] * grams / food.grams) : null])),
});

export const piecesText = (food, grams) => {
  if (!food.pieces) return '';
  const n = round1(food.pieces * grams / food.grams);
  return `, about ${n} ${n === 1 ? 'pc' : 'pcs'}`;
};
