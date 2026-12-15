import { localDate, presets } from './budget.js';

const storageKey = 'budgetmanager-v1';

function initialState() {
  const today = localDate();
  const month = today.slice(0, 7);
  const currentDay = Number(today.slice(8));
  const examples = [
    ['Løn', 'loen', 2240000, 13, 'income'],
    ['Husleje', 'bolig', 780000, 12],
    ['Restaurant', 'mad', 26800, 9],
    ['Middag og drinks', 'hygge', 72500, 8],
    ['Netto', 'mad', 14600, 7],
    ['Rejsekort', 'transport', 42400, 6],
    ['Biografen', 'hygge', 22400, 5],
    ['Dagligvarer', 'mad', 189100, 4],
    ['Taxa', 'transport', 22500, 3],
    ['Føtex', 'mad', 22500, 2],
    ['McDonald’s', 'mad', 11900, 1],
  ];

  return {
    startBalance: 0,
    monthlyLimit: 1600000,
    categories: presets.map(category => ({ ...category })),
    rules: [],
    shortcuts: [],
    transactions: examples.map(([name, categoryId, amount, daysAgo, type = 'expense'], index) => ({
      id: `example-${index}`, name, categoryId, amount, type,
      date: month + '-' + String(Math.max(1, currentDay - daysAgo)).padStart(2, '0'),
      planned: false, example: true,
    })),
  };
}

export function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (stored) return stored;
  } catch (error) {
    console.warn('Budgetmanager kunne ikke læse data.', error);
  }
  return initialState();
}

export function saveState(state) {
  localStorage.setItem(storageKey, JSON.stringify(state));
}
