import { addDays } from './days.js';
import { NUTRIENTS } from './nutrition.js';

const MACROS = [
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'kcal', label: 'Calories', unit: ' kcal' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
];
const num = (n) => Math.round(n).toLocaleString('en-US');

export function rangeDates(choice, today) {
  return choice.days ? { from: addDays(today, 1 - choice.days), to: today } : choice;
}

export function rangeLabel({ from, to }) {
  const format = (day, options) => new Date(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC', ...options });
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${format(from, sameYear ? {} : { year: 'numeric' })} - ${format(to, { year: 'numeric' })}`;
}

export function rangeError({ from, to }, today) {
  if (!from || !to) return 'Pick both dates.';
  if (from > to) return 'The From date must be before the To date.';
  if (to > today) return "The To date can't be in the future.";
  return '';
}

export function rangeSummary({ logged, totals, nutrients }, { from, to }) {
  const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  const row = (values) => ({ key, label, unit }) => {
    const value = values[key];
    const known = logged > 0 && typeof value === 'number';
    return { label, text: known ? `${num(value)}${unit}` : '—', avg: known ? `avg ${num(value / logged)}${unit}` : '' };
  };
  const [protein, ...macros] = MACROS.map(row(totals));
  return {
    protein,
    macros,
    nutrients: NUTRIENTS.map(row(nutrients)),
    logged: logged ? `${logged} of ${days} day${days === 1 ? '' : 's'} logged` : 'Nothing logged in these dates.',
    partial: logged > 0 && (nutrients.partial || NUTRIENTS.every(({ key }) => nutrients[key] == null)),
  };
}
