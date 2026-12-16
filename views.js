import {
  balance, budgetStatus, dateFromString, forecast, localDate, money,
  monthTransactions, plannedTransactions, realizedTransactions, shiftMonth, totals,
} from './budget.js';

const shortDate = new Intl.DateTimeFormat('da-DK', { day: 'numeric', month: 'short' });
const longDate = new Intl.DateTimeFormat('da-DK', { day: 'numeric', month: 'long', year: 'numeric' });
const monthFormat = new Intl.DateTimeFormat('da-DK', { month: 'long', year: 'numeric' });

export function escape(text) {
  return String(text).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export function icon(name, classes = '') {
  return `<span class="icon ${classes}" style="--icon: url('assets/icons/${name}.svg')" aria-hidden="true"></span>`;
}

function categoryColor(category) {
  return `style="--hue: ${category.hue}"`;
}

export function formatDate(date) {
  return longDate.format(dateFromString(date));
}

function categoryOptions(categories, selected) {
  return categories.map(category => `<option value="${escape(category.id)}" ${category.id === selected ? 'selected' : ''}>
    ${escape(category.name)}</option>`).join('');
}

const startChoices = [
  ['single', 'restaurant', 'Ét budget', 'Følg forbruget i én kategori, fx Mad.'],
  ['full', 'account_balance_wallet', 'Hele min økonomi', 'Saml indtægter, udgifter og faste betalinger.'],
  ['example', 'receipt_long', 'Prøv med eksempeldata', 'Se, hvordan appen virker med et udfyldt budget.'],
];

export function startView(choice, categories) {
  if (!choice) {
    return `<section class="start">
      <div class="start-heading"><h1>Hvordan vil du starte?</h1>
        <p>Vælg, hvad du vil følge i Budgetmanager.</p></div>
      <div class="start-choices">${startChoices.map(([key, symbol, title, description]) => `<button class="start-choice"
        data-action="start-choice" data-id="${key}" aria-labelledby="start-${key}-label" aria-describedby="start-${key}-description">
        <span class="start-choice-icon">${icon(symbol)}</span>
        <strong id="start-${key}-label">${title}</strong>
        <span class="start-choice-description" id="start-${key}-description">${description}</span>${icon('arrow_forward', 'start-arrow')}
      </button>`).join('')}</div>
      <p class="form-error" role="alert"></p>
    </section>`;
  }

  const isSingle = choice === 'single';
  const title = isSingle ? 'Sæt dit kategoribudget' : 'Sæt dit månedsbudget';
  const description = isSingle
    ? 'Vælg en kategori. Tilføj en grænse, hvis du vil se, hvor meget du har tilbage.'
    : 'Tilføj en startsaldo eller en grænse for dine månedlige udgifter. Du kan også gå direkte til overblikket.';
  const firstField = isSingle
    ? `<label class="field"><span>Kategori</span><select name="categoryId">
      ${categoryOptions(categories.filter(category => category.type === 'expense'), 'mad')}
      </select></label>`
    : `<label class="field"><span>Startsaldo <small>(valgfri)</small></span>
      <input name="startBalance" inputmode="decimal" placeholder="0,00" maxlength="16"></label>`;

  return `<section class="start start-setup">
    <button class="text-link back-link" data-action="start-choice" data-id="">${icon('arrow_back')} Tilbage</button>
    <div class="start-heading"><h1>${title}</h1><p>${description}</p></div>
    <form id="start-form" class="panel form-stack start-form">
      ${firstField}
      <label class="field"><span>Månedlig budgetgrænse <small>(valgfri)</small></span>
        <input name="monthlyLimit" inputmode="decimal" placeholder="Fx 1.500,00" maxlength="16"></label>
      <p class="form-error" role="alert"></p>
      <button class="button primary">Gå til overblik ${icon('arrow_forward')}</button>
    </form>
  </section>`;
}

function monthName(month) {
  return monthFormat.format(dateFromString(month + '-01'));
}

const menu = [
  ['overblik', 'space_dashboard', 'Overblik'],
  ['historik', 'history', 'Historik'],
  ['add', 'add', 'Tilføj'],
  ['budget', 'account_balance_wallet', 'Budget'],
  ['indsigter', 'bar_chart', 'Indsigter'],
];

export function navigation(page) {
  return `<div class="navigation-inner">${menu.map(([key, symbol, label]) => {
    if (key === 'add') {
      return `<button class="nav-link nav-add" data-action="payment"><span class="nav-plus">${icon(symbol)}</span>${label}</button>`;
    }
    return `<a class="nav-link" href="#${key}" ${key === page ? 'aria-current="page"' : ''}>
      ${icon(symbol)}${label}</a>`;
  }).join('')}</div>`;
}

function monthControl(month) {
  return `<div class="month-control" aria-label="Vælg måned">
    <button class="icon-button" data-action="month" data-offset="-1" aria-label="Forrige måned">${icon('chevron_left')}</button>
    <span class="month-label">${icon('calendar_today')}${monthName(month)}</span>
    <button class="icon-button" data-action="month" data-offset="1" aria-label="Næste måned">${icon('chevron_right')}</button>
  </div>`;
}

function pageHeading(title, description, month, before = '') {
  return `<div class="page-heading"><div>${before}<h1>${title}</h1><p>${description}</p></div>
    ${month ? monthControl(month) : ''}</div>`;
}

function progress(percent, label = 'Andel af budgettet brugt') {
  return `<div class="progress" role="progressbar" aria-label="${label}" aria-valuenow="${Math.round(percent)}"
    aria-valuemin="0" aria-valuemax="100"><span style="--progress: ${percent}%"></span></div>`;
}

function summary(state, month, monthTotals) {
  const status = budgetStatus(monthTotals.expense, state.monthlyLimit);
  return `<section class="summary" aria-label="Månedsbudget">
    <div class="summary-top"><span class="summary-label">${icon('account_balance_wallet')} Månedsbudget</span>
      <button class="icon-button summary-settings" data-action="settings" aria-label="Redigér månedsbudget">${icon('tune')}</button></div>
    <div class="summary-amount">${money(status.amount)}</div>
    <p class="summary-caption">${status.over ? icon('warning') : ''}${status.text}</p>
    ${status.percent === null ? '' : `<div class="summary-progress">
      <div class="summary-scale"><span>${money(monthTotals.expense)} brugt</span><span>${money(state.monthlyLimit)} i alt</span></div>
      ${progress(status.percent)}
    </div>`}
    <div class="summary-metrics">
      <div><span>Saldo i dag</span><strong>${money(balance(state))}</strong></div>
      <div><span>Indtægter i ${monthName(month).split(' ')[0]}</span><strong>${money(monthTotals.income)}</strong></div>
    </div>
  </section>`;
}

function categoryCard(category, amount, large = false, linked = true) {
  const status = budgetStatus(amount, category.limit);
  const element = linked ? 'a' : 'div';
  const destination = linked ? `href="#kategori/${escape(category.id)}" aria-label="Se ${escape(category.name)}"` : '';
  const label = category.type === 'income' ? 'Registreret indkomst' : status.text;
  return `<${element} class="category-card ${large ? 'category-large' : ''}" ${categoryColor(category)} ${destination}>
    <div class="category-top">
      <span class="category-icon">${icon(category.icon)}</span>
      <strong class="category-name">${escape(category.name)}</strong>
      ${!large ? `<span class="category-inline">${money(amount)}${category.limit == null ? '' : ' / ' + money(category.limit)}</span>` : ''}
      ${linked ? icon('chevron_right', 'category-arrow') : ''}
    </div>
    ${large ? `<div class="category-highlight"><span>${status.over ? icon('warning') : ''}${label}</span>
      <strong>${money(status.amount)}</strong></div>` : ''}
    ${!large && (status.over || status.percent === 100)
      ? `<span class="category-warning">${status.over ? icon('warning') + money(status.amount) + ' over budget' : status.text}</span>` : ''}
    ${large && status.percent === null ? '' : `<div class="category-scale">
      ${large ? `<span>${money(amount)} / ${money(category.limit)}</span>` : ''}
      ${status.percent === null ? '' : progress(status.percent)}
    </div>`}
  </${element}>`;
}

function empty(symbol, title, action = '') {
  return `<div class="empty"><span class="empty-icon">${icon(symbol)}</span><p>${title}</p>${action}</div>`;
}

function sectionHeading(title, action = '') {
  return `<div class="section-heading"><h2>${title}</h2>${action}</div>`;
}

function paymentButton(category, label = 'Tilføj betaling', type = 'expense', variant = 'primary') {
  return `<button class="button ${variant}" data-action="payment" data-type="${type}" ${category ? `data-id="${escape(category.id)}"` : ''}>
    ${icon('add')}${label}</button>`;
}

function categoryAmount(category, transactions) {
  const entries = transactions.filter(transaction => transaction.categoryId === category.id);
  return totals(entries)[category.type];
}

function categoryCards(categories, transactions, highlight = false) {
  return `<div class="category-list">${categories.map((category, index) =>
    categoryCard(category, categoryAmount(category, transactions), highlight && index === 0),
  ).join('')}</div>`;
}

export function transactionList(state, items, planned = false) {
  if (!items.length) return empty('receipt_long', planned ? 'Ingen planlagte betalinger.' : 'Ingen betalinger i perioden.');
  return `<ul class="transactions">${items.map(transaction => {
    const category = state.categories.find(item => item.id === transaction.categoryId);
    const sign = transaction.type === 'expense' ? '−' : '+';
    const overdue = transaction.date <= localDate();
    return `<li class="transaction ${planned ? 'transaction-planned' : ''}">
      <span class="category-icon" ${categoryColor(category)}>${icon(category.icon)}</span>
      <span class="transaction-text"><strong>${escape(transaction.name)}</strong>
        <span>${escape(category.name)} <span aria-hidden="true">·</span>
          <time datetime="${transaction.date}" title="${formatDate(transaction.date)}">${shortDate.format(dateFromString(transaction.date))}</time>
        </span>
      </span>
      <span class="transaction-value ${transaction.type === 'income' ? 'is-income' : ''}">${sign}${money(transaction.amount)}</span>
      ${planned ? `<span class="transaction-plan">
        <span>${transaction.ruleId ? 'Fast betaling' : 'Planlagt'}${transaction.planned && overdue ? ' · Forfalden' : ''}</span>
        ${transaction.planned ? `<button class="button secondary small" data-action="complete" data-id="${escape(transaction.id)}">Registrér som gennemført</button>` : ''}
        </span>` : ''}
    </li>`;
  }).join('')}</ul>`;
}

function byNewest(first, second) {
  return second.date.localeCompare(first.date);
}

function recentActivity(state, month, transactions) {
  const recent = [...transactions].reverse().sort(byNewest).slice(0, 5);
  return `<section class="panel activity">
    <div class="panel-heading">${sectionHeading('Seneste transaktioner')}
      <p>Registrerede betalinger i ${monthName(month).split(' ')[0]}.</p>
    </div>
    ${transactionList(state, recent)}
    <a class="activity-link" href="#historik">Se hele historikken ${icon('arrow_forward')}</a>
  </section>`;
}

function overviewWidget(widget, state, month, transactions) {
  if (widget.type === 'recent') return recentActivity(state, month, transactions);
  if (widget.type === 'history') {
    return `<a class="button secondary widget-history" href="#historik">
      ${icon('history')} Åbn historik ${icon('chevron_right')}</a>`;
  }
  const category = state.categories.find(item => item.id === widget.categoryId);
  if (!category) return '';
  return categoryCard(category, categoryAmount(category, transactions), widget.size === 'large');
}

function overview(state, month, transactions) {
  const category = state.categories.find(item => item.id === state.overviewCategoryId);
  const statusCard = category ? categoryCard(category, categoryAmount(category, transactions), true)
    : summary(state, month, totals(transactions));
  const hasExamples = state.transactions.some(transaction => transaction.example);
  return `${pageHeading('Dit budgetoverblik', 'Se din budgetstatus og registrér en betaling.', month)}
    ${hasExamples ? `<div class="example-note">
      <span>${icon('receipt_long')} Viser eksempeldata</span><button class="text-link" data-action="clear-examples">Fjern eksempler</button>
    </div>` : ''}
    <div class="overview-fixed">
      ${statusCard}
      <section class="panel quick-add">
        <h2>Registrér en betaling</h2>
        ${category ? `<p>Kategorien ${escape(category.name)} er valgt på forhånd.</p>` : ''}
        <div class="quick-buttons">
          ${paymentButton(category, 'Tilføj udgift')}
          ${category ? '' : paymentButton(null, 'Tilføj indtægt', 'income', 'secondary')}
        </div>
      </section>
    </div>
    <section class="overview-widgets" aria-labelledby="widgets-title">
      <div class="section-heading">
        <h2 id="widgets-title">Dine widgets</h2>
        <button class="button secondary" data-action="customize-overview">${icon('tune')} Tilpas overblik</button>
      </div>
      <div class="widget-grid">
        ${state.widgets.length ? state.widgets.map(widget => overviewWidget(widget, state, month, transactions)).join('')
          : '<p class="widget-empty">Tilføj en widget for at se mere på dit overblik.</p>'}
      </div>
    </section>`;
}

const widgetLabels = {
  category: 'Budgetkategori',
  recent: 'Seneste transaktioner',
  history: 'Historikgenvej',
};

function widgetName(widget, categories) {
  if (widget.type === 'category') return categories.find(item => item.id === widget.categoryId)?.name || widgetLabels.category;
  return widgetLabels[widget.type];
}

export function widgetListView(widgets, categories) {
  if (!widgets.length) return '<p class="widget-empty">Du har ingen valgfrie widgets.</p>';
  return `<ol class="widget-editor-list">${widgets.map((widget, index) => {
    const name = escape(widgetName(widget, categories));
    return `<li class="widget-editor-row" data-widget-index="${index}">
      <div class="widget-editor-label"><strong>${name}</strong>
        ${widget.type === 'category' ? `<label class="inline-field"><span>Størrelse <span class="sr-only">for ${name}</span></span>
          <select name="size"><option value="compact" ${widget.size === 'compact' ? 'selected' : ''}>Kompakt</option>
          <option value="large" ${widget.size === 'large' ? 'selected' : ''}>Stor</option></select></label>` : ''}
      </div>
      <div class="widget-row-actions">
        <button type="button" class="icon-button" data-widget-command="up" aria-label="Flyt ${name} op" ${index === 0 ? 'disabled' : ''}>${icon('expand_more', 'arrow-up')}</button>
        <button type="button" class="icon-button" data-widget-command="down" aria-label="Flyt ${name} ned" ${index === widgets.length - 1 ? 'disabled' : ''}>${icon('expand_more')}</button>
        <button type="button" class="icon-button" data-widget-command="remove" aria-label="Fjern ${name}">${icon('close')}</button>
      </div>
    </li>`;
  }).join('')}</ol>`;
}

export function widgetPickerView(state, widgets) {
  const availableCategories = state.categories.filter(category => {
    const hasWidget = widgets.some(widget => widget.categoryId === category.id);
    return !hasWidget && category.id !== state.overviewCategoryId;
  });
  const types = Object.keys(widgetLabels).filter(type => {
    if (type === 'category') return availableCategories.length > 0;
    return !widgets.some(widget => widget.type === type);
  });
  if (!types.length) return '<p class="widget-empty">Alle tilgængelige widgets er tilføjet.</p>';
  return `<form id="add-widget-form" class="form-stack">
    <label class="field"><span>Widgettype</span><select name="widgetType" required>
      <option value="">Vælg en widget</option>
      ${types.map(type => `<option value="${type}">${widgetLabels[type]}</option>`).join('')}
    </select></label>
    <label class="field" id="widget-category-field" hidden><span>Kategori</span>
      <select name="categoryId" disabled required>${categoryOptions(availableCategories)}</select></label>
    <button class="button secondary">${icon('add')} Tilføj widget</button>
  </form>`;
}

function history(state, month, categoryId = null, allHistory = false, historyFilter = '') {
  const category = state.categories.find(item => item.id === categoryId);
  const matches = transaction => !categoryId && !historyFilter || transaction.categoryId === (categoryId || historyFilter);
  const realized = realizedTransactions(state);
  const recorded = (allHistory ? realized : monthTransactions(realized, month)).filter(matches).reverse().sort(byNewest);
  const planned = plannedTransactions(state, month).filter(matches).toSorted((a, b) => byNewest(b, a));
  const heading = category
    ? pageHeading(escape(category.name), 'Se budget og betalinger i kategorien.', month,
        `<a class="text-link back-link" href="#budget">${icon('arrow_back')} Budget</a>`)
    : pageHeading('Historik', 'Find dine registrerede og planlagte betalinger.', month);
  return `${heading}<div class="content-grid">
    ${category ? `<div class="stack">
      ${categoryCard(category, totals(recorded)[category.type], true, false)}
      <button class="button secondary" data-action="category" data-id="${escape(category.id)}">${icon('tune')} Redigér kategori</button>
      ${paymentButton(category, 'Tilføj betaling')}
    </div>` : ''}
    <div class="stack">
      <section class="panel ${category ? 'category-history' : ''}" ${category ? categoryColor(category) : ''}>
        <div class="panel-heading">
          ${sectionHeading('Registrerede betalinger', category ? '' : paymentButton(null))}
          ${category ? '' : `<div class="history-filters">
            <div class="segmented light" aria-label="Periode for registrerede betalinger">
              <button data-action="history-period" aria-pressed="${!allHistory}">Valgt måned</button>
              <button data-action="history-period" data-all="true" aria-pressed="${allHistory}">Alle måneder</button>
            </div>
            <label class="inline-field">Kategori <select id="history-filter">
              <option value="">Alle kategorier</option>
              ${state.categories.map(item => `<option value="${escape(item.id)}" ${item.id === historyFilter ? 'selected' : ''}>${escape(item.name)}</option>`).join('')}
            </select></label>
          </div>`}
        </div>
        ${transactionList(state, recorded)}
      </section>
      <section class="panel"><div class="panel-heading">${sectionHeading('Planlagte betalinger')}<p>${monthName(month)}</p></div>
        ${transactionList(state, planned, true)}</section>
    </div>
  </div>`;
}

function budgets(state, month, transactions) {
  return `${pageHeading('Dine budgetkategorier', 'Se, hvor meget du har brugt, og sæt grænser for dine kategorier.', month)}
    <div class="dashboard">
      <div class="stack">${summary(state, month, totals(transactions))}
        <button class="button secondary" data-action="settings">${icon('tune')} Redigér månedsbudget og startsaldo</button>
      </div>
      <div class="stack">
        <section>${sectionHeading('Udgifter', `<button class="text-link" data-action="category">${icon('add')} Ny kategori</button>`)}
          ${categoryCards(state.categories.filter(category => category.type === 'expense'), transactions, true)}
        </section>
        <section>${sectionHeading('Indtægter', `<button class="text-link" data-action="category" data-type="income">${icon('add')} Ny kategori</button>`)}
          ${categoryCards(state.categories.filter(category => category.type === 'income'), transactions)}
        </section>
      </div>
    </div>`;
}

function chart(state, month) {
  const entries = [-5, -4, -3, -2, -1, 0].map(offset => {
    const period = shiftMonth(month, offset);
    return { period, ...totals(monthTransactions(realizedTransactions(state), period)) };
  });
  const max = Math.max(1, ...entries.map(entry => Math.max(entry.income, entry.expense)));
  return `<ul class="chart" aria-label="Registrerede indtægter og udgifter i seks måneder">
    ${entries.map(entry => `<li aria-label="${monthName(entry.period)}, indtægter ${money(entry.income)}, udgifter ${money(entry.expense)}">
      <div class="chart-bars"><span class="bar-income" style="--bar: ${100 * entry.income / max}%" title="Indtægter: ${money(entry.income)}"></span>
        <span class="bar-expense" style="--bar: ${100 * entry.expense / max}%" title="Udgifter: ${money(entry.expense)}"></span></div>
      <span>${monthName(entry.period).slice(0, 3)}</span>
    </li>`).join('')}</ul>
    <div class="chart-legend"><span>Indtægter</span><span>Udgifter</span></div>`;
}

function insights(state, month, transactions) {
  const expected = forecast(state, month);
  const difference = expected.income - expected.expense;
  const expenseCategories = state.categories.filter(category => category.type === 'expense');
  return `${pageHeading('Indsigter', 'Følg dine udgifter og se månedens prognose.', month)}
    ${difference < 0 ? `<p class="alert">${icon('warning')} Forventede udgifter overstiger forventede indtægter med <strong>${money(-difference)}</strong></p>` : ''}
    <div class="dashboard">
      <div class="stack">
        <section class="panel"><div class="panel-heading">${sectionHeading('Indtægter og udgifter')}
          <p>Registrerede beløb i de seneste seks måneder frem til den valgte måned.</p></div>
          ${chart(state, month)}
        </section>
        <section>${sectionHeading('Forbrug pr. kategori')}${categoryCards(expenseCategories, transactions)}</section>
      </div>
      <section class="panel forecast">
        <div class="panel-heading">${sectionHeading('Månedens prognose')}
          <p>Registrerede, planlagte og faste betalinger.</p>
        </div>
        <dl><div><dt>Forventede indtægter</dt><dd>${money(expected.income)}</dd></div>
          <div><dt>Forventede udgifter</dt><dd>${money(expected.expense)}</dd></div>
          <div><dt>Forventet resultat</dt><dd>${money(difference)}</dd></div></dl>
        <a class="activity-link" href="#historik">Se planlagte betalinger ${icon('arrow_forward')}</a>
      </section>
    </div>`;
}

export function pageView(state, route, month, options) {
  const transactions = monthTransactions(realizedTransactions(state), month);
  if (route.page === 'historik') return history(state, month, null, options.allHistory, options.historyFilter);
  if (route.page === 'kategori' && state.categories.some(category => category.id === route.id)) return history(state, month, route.id);
  if (route.page === 'budget') return budgets(state, month, transactions);
  if (route.page === 'indsigter') return insights(state, month, transactions);
  return overview(state, month, transactions);
}
