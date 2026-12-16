import { localDate, presets } from './budget.js';

const storageKey = 'budgetmanager-v1';

function exampleTransactions() {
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

  return examples.map(([name, categoryId, amount, daysAgo, type = 'expense'], index) => ({
    id: `example-${index}`, name, categoryId, amount, type,
    date: month + '-' + String(Math.max(1, currentDay - daysAgo)).padStart(2, '0'),
    planned: false, example: true,
  }));
}

function standardWidgets(categories, count) {
  const expenses = categories.filter(category => category.type === 'expense').slice(0, count);
  return [
    { type: 'recent' },
    ...expenses.map((category, index) => ({
      type: 'category', categoryId: category.id, size: count > 1 && index === 0 ? 'large' : 'compact',
    })),
  ];
}

export function createStartingState(choice, { categoryId, monthlyLimit = null, startBalance = 0 } = {}) {
  const useExamples = choice === 'example';
  const overviewCategoryId = choice === 'single' ? categoryId : null;
  const categories = presets.map(category => {
    let limit = null;
    if (useExamples) limit = category.limit;
    if (category.id === overviewCategoryId) limit = monthlyLimit;
    return { ...category, limit };
  });

  let widgets = [];
  if (choice === 'single') widgets = [{ type: 'history' }];
  if (choice === 'full') widgets = standardWidgets(categories, 1);
  if (useExamples) widgets = standardWidgets(categories, 3);

  return {
    onboardingComplete: Boolean(choice),
    overviewCategoryId, widgets, categories, startBalance,
    monthlyLimit: useExamples ? 1600000 : choice === 'full' ? monthlyLimit : null,
    rules: [],
    shortcuts: [],
    transactions: useExamples ? exampleTransactions() : [],
  };
}

export function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (stored) {
      // Gemte data fra første version åbner direkte med et standardoverblik.
      return {
        ...stored,
        onboardingComplete: stored.onboardingComplete ?? true,
        overviewCategoryId: stored.overviewCategoryId ?? null,
        widgets: stored.widgets ?? standardWidgets(stored.categories, 3),
      };
    }
  } catch (error) {
    console.warn('Budgetmanager kunne ikke læse data.', error);
  }
  return createStartingState();
}

export function saveState(state) {
  localStorage.setItem(storageKey, JSON.stringify(state));
}
