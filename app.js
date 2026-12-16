import {
  categoryIcons, colors, localDate, money, moneyInput, parseMoney,
  presets, shiftDay, shiftMonth, syncRecurring,
} from './budget.js';
import { createStartingState, loadState, saveState } from './storage.js';
import { escape, formatDate, icon, navigation, pageView, startView, widgetListView, widgetPickerView } from './views.js';

const main = document.querySelector('#main');
const nav = document.querySelector('#navigation');
const settingsButton = document.querySelector('#open-settings');
const paymentDialog = document.querySelector('#payment-dialog');
const categoryDialog = document.querySelector('#category-dialog');
const settingsDialog = document.querySelector('#settings-dialog');
const shortcutDialog = document.querySelector('#shortcut-dialog');
const widgetsDialog = document.querySelector('#widgets-dialog');
const status = document.querySelector('#status');

let state = loadState();
let month = localDate().slice(0, 7);
let startChoice = '';
let widgetDraft = [];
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
  const showStart = !state.onboardingComplete;
  nav.hidden = showStart;
  settingsButton.hidden = showStart;
  if (showStart) {
    main.innerHTML = startView(startChoice, state.categories);
    return;
  }

  const current = route();
  main.innerHTML = pageView(state, current, month, historyOptions);
  nav.innerHTML = navigation(current.page === 'kategori' ? 'budget' : current.page);
}

function focusPageHeading() {
  const heading = main.querySelector('h1');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

function chooseStart(choice) {
  if (choice === 'example') {
    finishStart(choice);
    return;
  }
  startChoice = choice;
  render();
  focusPageHeading();
}

function readBudgetInputs(form) {
  const fields = new FormData(form);
  const limitText = fields.get('monthlyLimit').trim();
  const balanceText = (fields.get('startBalance') || '').trim();
  const monthlyLimit = limitText ? parseMoney(limitText) : null;
  const startBalance = balanceText ? parseMoney(balanceText) : 0;
  if (limitText && (monthlyLimit == null || monthlyLimit <= 0)) return null;
  if (startBalance == null) return null;
  return { monthlyLimit, startBalance, categoryId: fields.get('categoryId') };
}

const budgetInputError = 'Brug et beløb som 1.250,50. Budgetgrænsen skal være over 0 kr.';

function saveStartSelection(event) {
  event.preventDefault();
  const setup = readBudgetInputs(event.target);
  if (!setup) {
    showError(main, budgetInputError);
    return;
  }
  finishStart(startChoice, setup);
}

function finishStart(choice, setup) {
  if (!commit(updated => {
    if (!updated.onboardingComplete) Object.assign(updated, createStartingState(choice, setup));
  }, main)) return;

  startChoice = '';
  window.history.replaceState(null, '', '#overblik');
  render();
  window.scrollTo(0, 0);
  focusPageHeading();
}

function openWidgetEditor() {
  widgetDraft = state.widgets.map(widget => ({ ...widget }));
  widgetsDialog.innerHTML = `${heading('widgets-dialog-title', 'Tilpas overblik')}
    <div class="stack compact">
      <div id="widget-editor-list"></div>
      <div id="widget-picker"></div>
      <p class="form-error" role="alert"></p>
      <button class="button primary" data-widget-command="save">Gem overblik</button>
    </div>`;
  renderWidgetEditor();
  widgetsDialog.showModal();
}

function renderWidgetEditor() {
  widgetsDialog.querySelector('#widget-editor-list').innerHTML = widgetListView(widgetDraft, state.categories);
  widgetsDialog.querySelector('#widget-picker').innerHTML = widgetPickerView(state, widgetDraft);
}

function addWidget(event) {
  event.preventDefault();
  const fields = new FormData(event.target);
  const type = fields.get('widgetType');
  const widget = { type };
  if (type === 'category') {
    widget.categoryId = fields.get('categoryId');
    widget.size = 'compact';
  }
  widgetDraft.push(widget);
  renderWidgetEditor();
  focusWidgetPicker();
}

function focusWidgetPicker() {
  const control = widgetsDialog.querySelector('[name="widgetType"]') ||
    widgetsDialog.querySelector('[data-widget-command="save"]');
  control.focus();
}

function moveWidget(index, command) {
  const nextIndex = index + (command === 'up' ? -1 : 1);
  if (nextIndex < 0 || nextIndex >= widgetDraft.length) return;
  const [widget] = widgetDraft.splice(index, 1);
  widgetDraft.splice(nextIndex, 0, widget);
  renderWidgetEditor();
  const row = widgetsDialog.querySelector(`[data-widget-index="${nextIndex}"]`);
  const button = row.querySelector(`[data-widget-command="${command}"]:enabled`) ||
    row.querySelector('.widget-row-actions button:enabled');
  button.focus();
}

function removeWidget(index) {
  widgetDraft.splice(index, 1);
  renderWidgetEditor();
  const nextIndex = Math.min(index, widgetDraft.length - 1);
  const nextButton = widgetsDialog.querySelector(`[data-widget-index="${nextIndex}"] [data-widget-command="remove"]`);
  if (nextButton) nextButton.focus();
  else focusWidgetPicker();
}

function saveWidgetLayout() {
  if (!commit(updated => { updated.widgets = widgetDraft; }, widgetsDialog)) return;
  widgetsDialog.close();
  render();
  main.querySelector('[data-action="customize-overview"]')?.focus();
  notify('Overblikket er gemt.');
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

function openPayment(categoryId, type = 'expense') {
  const onOverview = route().page === 'overblik';
  if (!categoryId && onOverview && type === 'expense') categoryId = state.overviewCategoryId;
  const category = state.categories.find(item => item.id === categoryId);
  payment = {
    type: category?.type || type, amount: '', date: localDate(), name: '',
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
  const name = payment.name.trim();
  if (amount == null || amount <= 0) {
    showError(paymentDialog, 'Skriv et beløb over 0 kr., fx 125,50.');
    paymentDialog.querySelector('[name="amount"]').focus();
    return;
  }
  if (!name) {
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

  const fields = { type: payment.type, name, amount, categoryId: payment.categoryId };
  const shortcut = state.shortcuts.find(item => item.id === payment.shortcutId);
  if (payment.remember && shortcut && !sameShortcut(fields, shortcut)) {
    showShortcutOptions(fields);
    return;
  }
  finishPayment(fields, 'new');
}

function showShortcutOptions(fields) {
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
}

function savePaymentShortcut(shortcuts, fields, action) {
  const shortcutIndex = shortcuts.findIndex(shortcut => shortcut.id === payment.shortcutId);
  if (action === 'replace' && shortcutIndex >= 0) {
    shortcuts[shortcutIndex] = { ...fields, id: payment.shortcutId };
  } else if (!shortcuts.some(shortcut => sameShortcut(fields, shortcut))) {
    shortcuts.push({ ...fields, id: crypto.randomUUID() });
  }
}

function finishPayment(fields, shortcutAction) {
  const future = payment.date > localDate();
  const transaction = { ...fields, id: crypto.randomUUID(), date: payment.date };
  const success = commit(updated => {
    if (payment.recurring) {
      updated.rules.push(transaction);
      syncRecurring(updated);
    } else {
      updated.transactions.push({ ...transaction, planned: future });
    }

    if (payment.remember) savePaymentShortcut(updated.shortcuts, fields, shortcutAction);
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
  const settings = readBudgetInputs(event.target);
  if (!settings) {
    showError(settingsDialog, budgetInputError);
    return;
  }
  const { monthlyLimit, startBalance } = settings;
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

function changeMonth(offset) {
  month = shiftMonth(month, Number(offset));
  render();
  main.querySelector(`[data-action="month"][data-offset="${offset}"]`).focus();
}

function changeHistoryPeriod(showAll) {
  historyOptions.allHistory = showAll;
  render();
  main.querySelector('[data-action="history-period"][aria-pressed="true"]').focus();
}

function changePaymentType(type) {
  if (payment.type === type) return;
  payment.type = type;
  payment.categoryId = '';
  renderPayment();
  paymentDialog.querySelector(`[data-type="${type}"]`).focus();
}

function choosePaymentCategory(id) {
  payment.categoryId = id;
  renderPayment();
  paymentDialog.querySelector('#category-picker summary').focus();
}

function removeExamples() {
  if (!commit(updated => {
    updated.transactions = updated.transactions.filter(item => !item.example);
  })) return;
  render();
  notify('Eksempelbetalingerne er fjernet.');
}

settingsButton.addEventListener('click', openSettings);

document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, id, type, offset, fromPayment } = control.dataset;

  switch (action) {
    case 'start-choice': chooseStart(id); break;
    case 'customize-overview': openWidgetEditor(); break;
    case 'payment': openPayment(id, type); break;
    case 'category': openCategory(id, fromPayment != null, type); break;
    case 'settings': openSettings(); break;
    case 'close': control.closest('dialog').close(); break;
    case 'month': changeMonth(offset); break;
    case 'history-period': changeHistoryPeriod(control.hasAttribute('data-all')); break;
    case 'payment-type': changePaymentType(type); break;
    case 'choose-category': choosePaymentCategory(id); break;
    case 'day': moveDate(Number(offset)); break;
    case 'remember':
      payment.remember = !payment.remember;
      control.setAttribute('aria-pressed', payment.remember);
      break;
    case 'shortcut-new': finishPayment(pendingPayment, 'new'); break;
    case 'shortcut-replace': finishPayment(pendingPayment, 'replace'); break;
    case 'complete': completePayment(id); break;
    case 'clear-examples': removeExamples(); break;
  }
});

paymentDialog.addEventListener('input', event => {
  const field = event.target;
  if (field.id === 'category-query') {
    paymentDialog.querySelector('.picker-options').innerHTML = categoryResults(field.value);
  } else if (['amount', 'name', 'date', 'recurring'].includes(field.name)) {
    payment[field.name] = field.type === 'checkbox' ? field.checked : field.value;
    if (field.name === 'date' || field.name === 'recurring') updateDateHint();
  }
});

categoryDialog.addEventListener('input', event => {
  const field = event.target;
  if (field.name !== 'preset') {
    categoryDraft[field.name] = field.name === 'hue' ? Number(field.value) : field.value;
  }
});

main.addEventListener('change', event => {
  const field = event.target;
  if (field.id !== 'history-filter') return;
  historyOptions.historyFilter = field.value;
  render();
  main.querySelector('#history-filter').focus();
});

paymentDialog.addEventListener('change', event => {
  if (event.target.name === 'shortcut') applyShortcut(event.target.value);
});

categoryDialog.addEventListener('change', event => {
  if (event.target.name !== 'preset') return;
  const preset = presets.find(item => item.id === event.target.value);
  categoryDraft.preset = event.target.value;
  if (preset) Object.assign(categoryDraft, { name: preset.name, icon: preset.icon, hue: preset.hue });
  renderCategory();
  categoryDialog.querySelector('[name="preset"]').focus();
});

paymentDialog.addEventListener('submit', registerPayment);
categoryDialog.addEventListener('submit', saveCategory);
settingsDialog.addEventListener('submit', saveSettings);
main.addEventListener('submit', event => {
  if (event.target.id === 'start-form') saveStartSelection(event);
});

widgetsDialog.addEventListener('submit', addWidget);

widgetsDialog.addEventListener('click', event => {
  const button = event.target.closest('[data-widget-command]');
  if (!button) return;
  const command = button.dataset.widgetCommand;
  if (command === 'save') {
    saveWidgetLayout();
    return;
  }
  const index = Number(button.closest('[data-widget-index]').dataset.widgetIndex);
  if (command === 'remove') removeWidget(index);
  else moveWidget(index, command);
});

widgetsDialog.addEventListener('change', event => {
  const field = event.target;
  if (field.name === 'widgetType') {
    const categoryField = widgetsDialog.querySelector('#widget-category-field');
    const showCategories = field.value === 'category';
    categoryField.hidden = !showCategories;
    categoryField.querySelector('select').disabled = !showCategories;
  } else if (field.name === 'size') {
    const index = Number(field.closest('[data-widget-index]').dataset.widgetIndex);
    widgetDraft[index].size = field.value;
  }
});

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
  focusPageHeading();
});

function refresh() {
  state = loadState();
  if (syncRecurring(state)) commit(updated => syncRecurring(updated));
  render();
}

window.addEventListener('storage', refresh);
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
refresh();
