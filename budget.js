export const colors = [
  { hue: 340, name: 'Rosa' },
  { hue: 295, name: 'Lilla' },
  { hue: 197, name: 'Lyseblå' },
  { hue: 228, name: 'Indigo' },
  { hue: 110, name: 'Grøn' },
  { hue: 49, name: 'Gul' },
  { hue: 0, name: 'Rød' },
];

export const categoryIcons = {
  restaurant: 'Mad', directions_car: 'Transport', nightlife: 'Hygge',
  home: 'Bolig', subscriptions: 'Abonnement', payments: 'Penge',
  school: 'Uddannelse', shopping_bag: 'Indkøb', savings: 'Opsparing',
};

export const presets = [
  { id: 'mad', name: 'Mad', type: 'expense', icon: 'restaurant', hue: 110, limit: 400000 },
  { id: 'transport', name: 'Transport', type: 'expense', icon: 'directions_car', hue: 197, limit: 150000 },
  { id: 'hygge', name: 'Hygge', type: 'expense', icon: 'nightlife', hue: 49, limit: 150000 },
  { id: 'bolig', name: 'Bolig', type: 'expense', icon: 'home', hue: 340, limit: null },
  { id: 'abonnementer', name: 'Abonnementer', type: 'expense', icon: 'subscriptions', hue: 295, limit: null },
  { id: 'loen', name: 'Løn', type: 'income', icon: 'payments', hue: 228, limit: null },
  { id: 'su', name: 'SU', type: 'income', icon: 'school', hue: 340, limit: null },
];

export function localDate(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function dateFromString(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function shiftDay(value, days) {
  const date = dateFromString(value);
  date.setDate(date.getDate() + days);
  return localDate(date);
}

export function shiftMonth(month, months) {
  const date = dateFromString(month + '-01');
  date.setMonth(date.getMonth() + months);
  return localDate(date).slice(0, 7);
}

export function parseMoney(value) {
  const text = value.trim().replace(/\s/g, '');
  if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.replace(/\./g, '').replace(/^-/, '').split(',');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(amount) && amount <= 99999999999
    ? (text.startsWith('-') ? -amount : amount)
    : null;
}

const kroner = new Intl.NumberFormat('da-DK', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const kronerWithCents = new Intl.NumberFormat('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function money(amount) {
  const formatter = amount % 100 ? kronerWithCents : kroner;
  return formatter.format(amount / 100) + ' kr.';
}

export function moneyInput(amount) {
  return amount == null ? '' : kroner.format(amount / 100);
}

export function totals(transactions) {
  const result = { income: 0, expense: 0 };
  for (const transaction of transactions) result[transaction.type] += transaction.amount;
  return result;
}

export function realizedTransactions(state, today = localDate()) {
  return state.transactions.filter(transaction => !transaction.planned && transaction.date <= today);
}

export function monthTransactions(transactions, month) {
  return transactions.filter(transaction => transaction.date.startsWith(month + '-'));
}

export function balance(state, today = localDate()) {
  const { income, expense } = totals(realizedTransactions(state, today));
  return state.startBalance + income - expense;
}

// Each monthly rule keeps its original day when February or another short month clamps it.
export function occurrence(rule, month) {
  const nextMonth = dateFromString(shiftMonth(month, 1) + '-01');
  nextMonth.setDate(0);
  const day = Math.min(Number(rule.date.slice(8)), nextMonth.getDate());
  const date = month + '-' + String(day).padStart(2, '0');
  if (date < rule.date) return null;

  return {
    id: `${rule.id}/${date}`, ruleId: rule.id, date,
    type: rule.type, name: rule.name, amount: rule.amount, categoryId: rule.categoryId,
    planned: false,
  };
}

export function syncRecurring(state, today = localDate()) {
  const ids = new Set(state.transactions.map(transaction => transaction.id));
  let added = 0;
  for (const rule of state.rules) {
    for (let month = rule.date.slice(0, 7); month <= today.slice(0, 7); month = shiftMonth(month, 1)) {
      const transaction = occurrence(rule, month);
      if (transaction && transaction.date <= today && !ids.has(transaction.id)) {
        state.transactions.push(transaction);
        ids.add(transaction.id);
        added += 1;
      }
    }
  }
  return added;
}

export function plannedTransactions(state, month, today = localDate()) {
  const items = state.transactions.filter(transaction => transaction.planned);
  const bookedIds = new Set(state.transactions.map(transaction => transaction.id));
  if (month >= today.slice(0, 7)) {
    for (const rule of state.rules) {
      const transaction = occurrence(rule, month);
      if (transaction && !bookedIds.has(transaction.id)) items.push(transaction);
    }
  }
  return monthTransactions(items, month);
}

export function forecast(state, month, today = localDate()) {
  const realized = monthTransactions(realizedTransactions(state, today), month);
  return totals([...realized, ...plannedTransactions(state, month, today)]);
}

export function budgetStatus(spent, limit) {
  if (limit == null) return { text: 'Registreret forbrug', amount: spent, percent: null, over: false };
  const remaining = limit - spent;
  let text = 'Tilbage i budgettet';
  if (remaining === 0) text = 'Budgetgrænsen er nået';
  if (remaining < 0) text = 'Over budget';
  return { text, amount: Math.abs(remaining), percent: Math.min(100, 100 * spent / limit), over: remaining < 0 };
}
