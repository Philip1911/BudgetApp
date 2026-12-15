import {
  categoryIcons, colors, localDate, money, moneyInput, parseMoney,
  presets, shiftDay, shiftMonth, syncRecurring,
} from './budget.js';
import { loadState, saveState } from './storage.js';
import { escape, formatDate, icon, navigation, pageView } from './views.js';

const main = document.querySelector('#main');
const nav = document.querySelector('#navigation');
const paymentDialog = document.querySelector('#payment-dialog');
const categoryDialog = document.querySelector('#category-dialog');
const settingsDialog = document.querySelector('#settings-dialog');
const shortcutDialog = document.querySelector('#shortcut-dialog');
const status = document.querySelector('#status');

let state = loadState();
let month = localDate().slice(0, 7);
const historyOptions = { allHistory: false, historyFilter: '' };
let payment;
let categoryDraft;
let pendingPayment;
let statusTimer;

function route() {
  const [page, id] = location.hash.slice(1).split('/');
  return { page: page || 'overblik', id };
}

function render() {
  const current = route();
  main.innerHTML = pageView(state, current, month, historyOptions);
  nav.innerHTML = navigation(current.page === 'kategori' ? 'budget' : current.page);
}

function notify(message) {
  clearTimeout(statusTimer);
  status.textContent = message;
  statusTimer = setTimeout(() => { status.textContent = ''; }, 4500);
}

function showError(container, message) {
  container.querySelector('.form-error').textContent = message;
}

function commit(update, container) {
  try {
    const updated = loadState();
    update(updated);
    saveState(updated);
    state = updated;
    return true;
  } catch (error) {
    console.error(error);
    const message = 'Ændringen kunne ikke gemmes i browseren. Prøv igen.';
    if (container) showError(container, message);
    else notify(message);
    return false;
  }
}

function heading(id, title) {
  return `<header class="dialog-heading"><h2 id="${id}">${title}</h2>
    <button class="icon-button" data-action="close" type="button" aria-label="Luk">${icon('close')}</button></header>`;
}

function paymentTypes(selected) {
  return `<div class="segmented" aria-label="Betalingstype">
    <button type="button" data-action="payment-type" data-type="expense" aria-pressed="${selected === 'expense'}">Forbrug</button>
    <button type="button" data-action="payment-type" data-type="income" aria-pressed="${selected === 'income'}">Indkomst</button>
  </div>`;
}

function openPayment(categoryId) {
  const category = state.categories.find(item => item.id === categoryId);
  payment = {
    type: category?.type || 'expense', amount: '', date: localDate(), name: '',
    categoryId: category?.id || '', shortcutId: '', remember: false, recurring: false,
  };
  renderPayment();
  paymentDialog.showModal();
}

function paymentDateLabel(date) {
  const prefix = date === localDate() ? 'I dag, ' : '';
  return prefix + formatDate(date);
}

function categoryResults(query) {
  const normalized = query.trim().toLocaleLowerCase('da-DK');
  return state.categories.filter(category =>
    category.type === payment.type && category.name.toLocaleLowerCase('da-DK').includes(normalized),
  ).map(category => `<button type="button" data-action="choose-category" data-id="${escape(category.id)}" class="picker-option"
    aria-pressed="${payment.categoryId === category.id}">
    <span class="category-icon" style="--hue: ${category.hue}">${icon(category.icon)}</span>
    ${escape(category.name)} ${payment.categoryId === category.id ? icon('check', 'picker-check') : ''}
  </button>`).join('') || '<p class="picker-empty">Ingen kategorier matcher din søgning.</p>';
}

function renderPayment() {
  const category = state.categories.find(item => item.id === payment.categoryId);
  const shortcuts = state.shortcuts.map(shortcut =>
    `<option value="${escape(shortcut.id)}" ${shortcut.id === payment.shortcutId ? 'selected' : ''}>${escape(shortcut.name)}${shortcut.amount == null ? '' : ' · ' + money(shortcut.amount)}</option>`,
  ).join('');

  paymentDialog.innerHTML = `${heading('payment-title', 'Tilføj betaling')}
    <form id="payment-form" class="form-stack">
      ${paymentTypes(payment.type)}
      <label class="field">
        <span>Indtast beløb</span>
        <span class="amount-field"><input name="amount" inputmode="decimal" placeholder="0,00" value="${escape(payment.amount)}" maxlength="16" required autofocus>
          <strong>kr.</strong></span>
      </label>
      <div class="date-field">
        <label for="payment-date">Indtast dato</label>
        <div class="date-controls">
          <button type="button" class="icon-button" data-action="day" data-offset="-1" aria-label="Forrige dag">${icon('chevron_left')}</button>
          <div class="calendar-field">
            ${icon('calendar_today')} <span aria-hidden="true">${paymentDateLabel(payment.date)}</span>
            <input id="payment-date" name="date" type="date" value="${payment.date}" min="1900-01-01" max="9999-12-31" required>
          </div>
          <button type="button" class="icon-button" data-action="day" data-offset="1" aria-label="Næste dag">${icon('chevron_right')}</button>
        </div>
        <span id="date-hint" class="field-hint"></span>
      </div>
      <label class="field"><span>Navngiv betaling</span><input name="name" placeholder="Fx dagligvarer" value="${escape(payment.name)}" maxlength="80" required></label>
      <div class="field">
        <span id="category-picker-label">Budgetkategori</span>
        <details id="category-picker" class="picker">
          <summary aria-labelledby="category-picker-label category-choice">
            ${category ? `<span class="category-icon" style="--hue: ${category.hue}">${icon(category.icon)}</span>` : ''}
            <span id="category-choice">${category ? escape(category.name) : 'Vælg budgetkategori'}</span>${icon('expand_more')}
          </summary>
          <div class="picker-panel">
            <label class="field"><span>Søg i kategorier</span><input id="category-query" type="search" placeholder="Søg efter navn" autocomplete="off"></label>
            <div class="picker-options">${categoryResults('')}</div>
            <button type="button" class="button secondary" data-action="category" data-from-payment>${icon('add')} Opret kategori</button>
          </div>
        </details>
      </div>
      <label class="field"><span>Gemte betalinger</span><select name="shortcut">
        <option value="">${shortcuts ? 'Vælg gemt betaling' : 'Ingen gemte betalinger endnu'}</option>${shortcuts}</select>
      </label>
      <label class="checkbox"><input type="checkbox" name="recurring" ${payment.recurring ? 'checked' : ''}> Gentag hver måned</label>
      <p class="form-error" role="alert"></p>
      <div class="form-actions">
        <button class="button primary" id="register-button">Registrér betaling</button>
        <button class="button secondary remember" type="button" data-action="remember" aria-pressed="${payment.remember}">Husk ${icon('star')}</button>
      </div>
    </form>`;
  updateDateHint();
}

function updateDateHint() {
  if (!payment.date) return;
  const future = payment.date > localDate();
  paymentDialog.querySelector('.calendar-field span[aria-hidden="true"]:last-of-type').textContent = paymentDateLabel(payment.date);
  paymentDialog.querySelector('#date-hint').textContent = payment.recurring
    ? 'Fast betaling · Forfaldne betalinger registreres automatisk.'
    : future ? 'Betalingen bliver gemt som planlagt.' : '';
  paymentDialog.querySelector('#register-button').textContent = future || payment.recurring ? 'Gem betaling' : 'Registrér betaling';
}

function moveDate(offset) {
  const date = shiftDay(payment.date || localDate(), offset);
  if (date < '1900-01-01' || date > '9999-12-31' || date.length !== 10) return;
  payment.date = date;
  paymentDialog.querySelector('#payment-date').value = date;
  updateDateHint();
}

function applyShortcut(id) {
  payment.shortcutId = id;
  const shortcut = state.shortcuts.find(item => item.id === id);
  if (!shortcut) return;
  payment.type = shortcut.type;
  payment.name = shortcut.name;
  payment.categoryId = shortcut.categoryId;
  payment.amount = moneyInput(shortcut.amount);
  renderPayment();
  paymentDialog.querySelector('[name="shortcut"]').focus();
}

function sameShortcut(first, second) {
  return first.type === second.type && first.name === second.name &&
    first.amount === second.amount && first.categoryId === second.categoryId;
}

function registerPayment(event) {
  event.preventDefault();
  const amount = parseMoney(payment.amount);
  if (amount == null || amount <= 0) {
    showError(paymentDialog, 'Skriv et beløb over 0 kr., fx 125,50.');
    paymentDialog.querySelector('[name="amount"]').focus();
    return;
  }
  if (!payment.name.trim()) {
    showError(paymentDialog, 'Giv betalingen et navn.');
    paymentDialog.querySelector('[name="name"]').focus();
    return;
  }
  if (!payment.categoryId) {
    showError(paymentDialog, 'Vælg en budgetkategori.');
    paymentDialog.querySelector('#category-picker').open = true;
    paymentDialog.querySelector('#category-query').focus();
    return;
  }

  const fields = { type: payment.type, name: payment.name.trim(), amount, categoryId: payment.categoryId };
  const shortcut = state.shortcuts.find(item => item.id === payment.shortcutId);
  if (payment.remember && shortcut && !sameShortcut(fields, shortcut)) {
    pendingPayment = fields;
    shortcutDialog.innerHTML = `${heading('shortcut-title', 'Gem ændringer til genvej?')}
      <p>Du har ændret en gemt betaling. Vælg, hvordan genvejen skal gemmes.</p>
      <p class="form-error" role="alert"></p>
      <div class="stack compact">
        <button class="button primary" data-action="shortcut-new">Gem som ny</button>
        <button class="button secondary" data-action="shortcut-replace">Overskriv gemt betaling</button>
        <button class="button secondary" data-action="close">Tilbage</button>
      </div>`;
    shortcutDialog.showModal();
    return;
  }
  finishPayment(fields, 'new');
}

function finishPayment(fields, shortcutAction) {
  const future = payment.date > localDate();
  const id = crypto.randomUUID();
  const success = commit(updated => {
    const transaction = { ...fields, id, date: payment.date };
    if (payment.recurring) {
      updated.rules.push(transaction);
      syncRecurring(updated);
    } else {
      updated.transactions.push({ ...transaction, planned: future });
    }

    if (!payment.remember) return;
    const shortcutIndex = updated.shortcuts.findIndex(shortcut => shortcut.id === payment.shortcutId);
    if (shortcutAction === 'replace' && shortcutIndex >= 0) {
      updated.shortcuts[shortcutIndex] = { ...fields, id: payment.shortcutId };
    } else if (!updated.shortcuts.some(shortcut => sameShortcut(fields, shortcut))) {
      updated.shortcuts.push({ ...fields, id: crypto.randomUUID() });
    }
  }, shortcutDialog.open ? shortcutDialog : paymentDialog);
  if (!success) return;

  const message = payment.recurring ? 'Fast betaling gemt.' : future ? 'Planlagt betaling gemt.' : 'Betaling registreret.';
  if (shortcutDialog.open) shortcutDialog.close();
  paymentDialog.close();
  render();
  notify(message);
}

function openCategory(id, fromPayment, type = 'expense') {
  const category = state.categories.find(item => item.id === id);
  categoryDraft = category ? { ...category, limit: moneyInput(category.limit) } :
    { type: fromPayment ? payment.type : type, name: '', icon: 'shopping_bag', hue: 228, limit: '' };
  categoryDraft.fromPayment = fromPayment;
  renderCategory();
  categoryDialog.showModal();
}

function renderCategory() {
  const draft = categoryDraft;
  const title = draft.id ? 'Redigér kategori' : 'Ny kategori';
  categoryDialog.innerHTML = `${heading('category-title', title)}
    <form id="category-form" class="form-stack">
      <p class="form-type">${draft.type === 'expense' ? 'Udgiftskategori' : 'Indtægtskategori'}</p>
      ${draft.id ? '' : `<label class="field"><span>Brug en skabelon</span><select name="preset">
        <option value="">Opret fra bunden</option>
        ${presets.filter(item => item.type === draft.type).map(item =>
          `<option value="${item.id}" ${draft.preset === item.id ? 'selected' : ''}>${item.name}</option>`).join('')}
      </select></label>`}
      <label class="field"><span>Navn</span><input name="name" value="${escape(draft.name)}" maxlength="40" required></label>
      <fieldset><legend>Ikon</legend><div class="choice-grid">${Object.entries(categoryIcons).map(([name, label]) =>
        `<label class="choice" title="${label}"><input type="radio" name="icon" value="${name}" ${name === draft.icon ? 'checked' : ''} aria-label="${label}"><span>${icon(name)}</span></label>`,
      ).join('')}</div></fieldset>
      <fieldset><legend>Farve</legend><div class="choice-grid">${colors.map(({ hue, name }) =>
        `<label class="choice swatch" title="${name}" style="--hue: ${hue}"><input type="radio" name="hue" value="${hue}" ${hue === draft.hue ? 'checked' : ''} aria-label="${name}"><span>${icon('check')}</span></label>`,
      ).join('')}</div></fieldset>
      ${draft.type === 'expense' ? `<label class="field"><span>Månedlig budgetgrænse <small>(valgfri)</small></span>
        <input name="limit" inputmode="decimal" value="${escape(draft.limit)}" placeholder="Fx 1.500,00" maxlength="16"></label>` : ''}
      <p class="form-error" role="alert"></p>
      <button class="button primary">${draft.id ? 'Gem ændringer' : 'Opret kategori'}</button>
    </form>`;
}

function saveCategory(event) {
  event.preventDefault();
  const draft = categoryDraft;
  const name = draft.name.trim();
  const limit = draft.limit.trim() ? parseMoney(draft.limit) : null;
  if (!name || (draft.limit.trim() && (limit == null || limit <= 0))) {
    showError(categoryDialog, !name ? 'Giv kategorien et navn.' : 'Skriv en budgetgrænse over 0 kr., eller lad feltet stå tomt.');
    return;
  }

  const category = { id: draft.id || crypto.randomUUID(), name, type: draft.type, icon: draft.icon, hue: draft.hue, limit };
  if (!commit(updated => {
    const index = updated.categories.findIndex(item => item.id === category.id);
    if (index >= 0) updated.categories[index] = category;
    else updated.categories.push(category);
  }, categoryDialog)) return;

  categoryDialog.close();
  if (draft.fromPayment) {
    payment.categoryId = category.id;
    renderPayment();
    paymentDialog.querySelector('#category-picker summary').focus();
  } else {
    render();
    notify('Kategori gemt.');
  }
}

function openSettings() {
  settingsDialog.innerHTML = `${heading('settings-title', 'Budgetindstillinger')}
    <form id="settings-form" class="form-stack">
      <label class="field"><span>Månedlig budgetgrænse <small>(valgfri)</small></span>
        <input name="monthlyLimit" inputmode="decimal" value="${moneyInput(state.monthlyLimit)}" placeholder="Fx 9.500,00" maxlength="16">
        <small>Grænsen gælder for hver måned. Fjern beløbet for at bruge appen uden samlet grænse.</small></label>
      <label class="field"><span>Startsaldo <small>(valgfri)</small></span>
        <input name="startBalance" inputmode="decimal" value="${state.startBalance ? moneyInput(state.startBalance) : ''}" placeholder="0,00" maxlength="16">
        <small>Din saldo, før du begyndte at registrere betalinger.</small></label>
      <p class="form-error" role="alert"></p>
      <button class="button primary">Gem indstillinger</button>
    </form>`;
  settingsDialog.showModal();
}

function saveSettings(event) {
  event.preventDefault();
  const fields = new FormData(event.target);
  const limitText = fields.get('monthlyLimit').trim();
  const balanceText = fields.get('startBalance').trim();
  const monthlyLimit = limitText ? parseMoney(limitText) : null;
  const startBalance = balanceText ? parseMoney(balanceText) : 0;
  if ((limitText && (monthlyLimit == null || monthlyLimit <= 0)) || startBalance == null) {
    showError(settingsDialog, 'Brug et beløb som 1.250,50. Budgetgrænsen skal være over 0 kr.');
    return;
  }
  if (!commit(updated => Object.assign(updated, { monthlyLimit, startBalance }), settingsDialog)) return;
  settingsDialog.close();
  render();
  notify('Indstillinger gemt.');
}

function completePayment(id) {
  const completed = commit(updated => {
    const transaction = updated.transactions.find(item => item.id === id && item.planned);
    if (!transaction) return;
    transaction.planned = false;
    if (transaction.date > localDate()) transaction.date = localDate();
  });
  if (!completed) return;
  render();
  notify('Betaling registreret som gennemført.');
}

document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, id, type, offset, fromPayment } = control.dataset;

  switch (action) {
    case 'payment': openPayment(id); break;
    case 'category': openCategory(id, fromPayment != null, type); break;
    case 'settings': openSettings(); break;
    case 'close': control.closest('dialog').close(); break;
    case 'month':
      month = shiftMonth(month, Number(offset));
      render();
      main.querySelector(`[data-action="month"][data-offset="${offset}"]`).focus();
      break;
    case 'history-period':
      historyOptions.allHistory = control.hasAttribute('data-all');
      render();
      main.querySelector('[data-action="history-period"][aria-pressed="true"]').focus();
      break;
    case 'payment-type':
      if (payment.type === type) break;
      payment.type = type;
      payment.categoryId = '';
      renderPayment();
      paymentDialog.querySelector(`[data-type="${type}"]`).focus();
      break;
    case 'choose-category':
      payment.categoryId = id;
      renderPayment();
      paymentDialog.querySelector('#category-picker summary').focus();
      break;
    case 'day': moveDate(Number(offset)); break;
    case 'remember':
      payment.remember = !payment.remember;
      control.setAttribute('aria-pressed', payment.remember);
      break;
    case 'shortcut-new': finishPayment(pendingPayment, 'new'); break;
    case 'shortcut-replace': finishPayment(pendingPayment, 'replace'); break;
    case 'complete': completePayment(id); break;
    case 'clear-examples':
      if (commit(updated => { updated.transactions = updated.transactions.filter(item => !item.example); })) {
        render();
        notify('Eksempelbetalingerne er fjernet.');
      }
      break;
  }
});

document.addEventListener('input', event => {
  const field = event.target;
  if (field.id === 'category-query') {
    paymentDialog.querySelector('.picker-options').innerHTML = categoryResults(field.value);
  } else if (field.form?.id === 'payment-form' && ['amount', 'name', 'date', 'recurring'].includes(field.name)) {
    payment[field.name] = field.type === 'checkbox' ? field.checked : field.value;
    if (field.name === 'date' || field.name === 'recurring') updateDateHint();
  } else if (field.form?.id === 'category-form' && field.name !== 'preset') {
    categoryDraft[field.name] = field.name === 'hue' ? Number(field.value) : field.value;
  }
});

document.addEventListener('change', event => {
  const field = event.target;
  if (field.id === 'history-filter') {
    historyOptions.historyFilter = field.value;
    render();
    main.querySelector('#history-filter').focus();
  }
  if (field.name === 'shortcut') applyShortcut(field.value);
  if (field.name === 'preset') {
    const preset = presets.find(item => item.id === field.value);
    categoryDraft.preset = field.value;
    if (preset) Object.assign(categoryDraft, { name: preset.name, icon: preset.icon, hue: preset.hue });
    renderCategory();
    categoryDialog.querySelector('[name="preset"]').focus();
  }
});

document.addEventListener('submit', event => {
  if (event.target.id === 'payment-form') registerPayment(event);
  if (event.target.id === 'category-form') saveCategory(event);
  if (event.target.id === 'settings-form') saveSettings(event);
});

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
  const heading = main.querySelector('h1');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
});

function refresh() {
  state = loadState();
  if (syncRecurring(state)) commit(updated => syncRecurring(updated));
  render();
}

window.addEventListener('storage', refresh);
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
refresh();
