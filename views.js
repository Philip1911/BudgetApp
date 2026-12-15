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

function paymentButton(category, label = 'Tilføj betaling') {
  return `<button class="button primary" data-action="payment" ${category ? `data-id="${escape(category.id)}"` : ''}>
    ${icon('add')}${label}</button>`;
}

function categoryCards(categories, transactions, highlight = false) {
  return `<div class="category-list">${categories.map((category, index) => {
    const categoryTotals = totals(transactions.filter(transaction => transaction.categoryId === category.id));
    return categoryCard(category, categoryTotals[category.type], highlight && index === 0);
  }).join('')}</div>`;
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

function overview(state, month, currentTransactions) {
  const expenses = state.categories.filter(category => category.type === 'expense');
  const recent = [...currentTransactions].reverse().sort(byNewest).slice(0, 5);
  return `${pageHeading('Dit budgetoverblik', 'Få overblik over dit budget, dine kategorier og seneste betalinger.', month)}
    <div class="dashboard">
      <div class="stack">
        ${summary(state, month, totals(currentTransactions))}
        <section>
          ${sectionHeading('Budgetkategorier', `<a class="text-link" href="#budget">Se alle ${icon('chevron_right')}</a>`)}
          ${categoryCards(expenses.slice(0, 3), currentTransactions, true)}
        </section>
      </div>
      <div class="stack">
        <section class="panel activity">
          <div class="panel-heading">${sectionHeading('Seneste betalinger')}
            <p>Registrerede betalinger i ${monthName(month).split(' ')[0]}.</p>
          </div>
          ${transactionList(state, recent)}
          <a class="activity-link" href="#historik">Se hele historikken ${icon('arrow_forward')}</a>
        </section>
        ${paymentButton(null)}
        ${state.transactions.some(transaction => transaction.example) ? `<div class="example-note">
          <span>Viser eksempelbetalinger</span><button class="text-link" data-action="clear-examples">Fjern eksempler</button>
        </div>` : ''}
      </div>
    </div>`;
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
