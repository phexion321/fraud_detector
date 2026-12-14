let transactions = [
  { id: 'QH82L4M9', time: '09:42', customer: 'Customer 014', town: 'Nairobi', type: 'Send money', amount: 78500, hour: 9, recentCount: 2, newRecipient: true, locationChanged: false },
  { id: 'QH82L4M8', time: '09:38', customer: 'Customer 062', town: 'Mombasa', type: 'Paybill', amount: 12400, hour: 9, recentCount: 9, newRecipient: false, locationChanged: false },
  { id: 'QH82L4M7', time: '09:31', customer: 'Customer 031', town: 'Nairobi', type: 'Send money', amount: 18500, hour: 9, recentCount: 3, newRecipient: true, locationChanged: true },
  { id: 'QH82L4M6', time: '09:24', customer: 'Customer 118', town: 'Kisumu', type: 'Withdraw', amount: 6500, hour: 9, recentCount: 2, newRecipient: false, locationChanged: false },
  { id: 'QH82L4M5', time: '08:57', customer: 'Customer 047', town: 'Nakuru', type: 'Send money', amount: 42000, hour: 8, recentCount: 8, newRecipient: true, locationChanged: false },
  { id: 'QH82L4M4', time: '08:43', customer: 'Customer 083', town: 'Eldoret', type: 'Buy goods', amount: 1850, hour: 8, recentCount: 1, newRecipient: false, locationChanged: false },
  { id: 'QH82L4M3', time: '08:16', customer: 'Customer 009', town: 'Thika', type: 'Send money', amount: 56000, hour: 8, recentCount: 4, newRecipient: false, locationChanged: false },
  { id: 'QH82L4M2', time: '07:52', customer: 'Customer 106', town: 'Mombasa', type: 'Withdraw', amount: 3300, hour: 7, recentCount: 1, newRecipient: false, locationChanged: false },
  { id: 'QH82L4M1', time: '06:21', customer: 'Customer 025', town: 'Nairobi', type: 'Send money', amount: 27000, hour: 6, recentCount: 2, newRecipient: true, locationChanged: false },
  { id: 'QH82L4M0', time: '04:18', customer: 'Customer 054', town: 'Kisumu', type: 'Paybill', amount: 2300, hour: 4, recentCount: 1, newRecipient: false, locationChanged: false },
  { id: 'QH82L4N1', time: '01:36', customer: 'Customer 072', town: 'Nakuru', type: 'Send money', amount: 36000, hour: 1, recentCount: 7, newRecipient: true, locationChanged: true },
  { id: 'QH82L4N2', time: '00:12', customer: 'Customer 095', town: 'Eldoret', type: 'Buy goods', amount: 1200, hour: 0, recentCount: 1, newRecipient: false, locationChanged: false }
,
  { id: 'QH82L5A1', time: '09:47', customer: 'Customer 014', town: 'Nairobi', type: 'Send money', amount: 45000, hour: 9, recentCount: 3, newRecipient: true, locationChanged: false, simSwap: true },
  { id: 'QH82L5A2', time: '09:12', customer: 'Customer 031', town: 'Nairobi', type: 'Withdraw', amount: 20000, hour: 9, recentCount: 4, newRecipient: false, locationChanged: true },
  { id: 'QH82L5A3', time: '07:05', customer: 'Customer 118', town: 'Kisumu', type: 'Buy goods', amount: 950, hour: 7, recentCount: 1, newRecipient: false, locationChanged: false },
  { id: 'QH82L5A4', time: '03:27', customer: 'Customer 072', town: 'Nakuru', type: 'Withdraw', amount: 30000, hour: 3, recentCount: 5, newRecipient: false, locationChanged: true },
  { id: 'QH82L5A5', time: '02:40', customer: 'Customer 101', town: 'Mombasa', type: 'Paybill', amount: 15000, hour: 2, recentCount: 2, newRecipient: true, locationChanged: false, simSwap: true },
  { id: 'QH82L5A6', time: '10:05', customer: 'Customer 047', town: 'Nakuru', type: 'Send money', amount: 38000, hour: 10, recentCount: 9, newRecipient: true, locationChanged: false }
].map(tx => ({ simSwap: false, reversal: false, date: '04 Nov', ...tx }));

// Synthetic recipients and ground-truth labels (for the backtest demo only).
const sharedRecipient = ['QH82L4M9', 'QH82L4M7', 'QH82L4M5', 'QH82L4N1'];
const syntheticFraud = [...sharedRecipient, 'QH82L5A1', 'QH82L5A4', 'QH82L5A5'];
transactions.forEach(tx => {
  tx.recipient = sharedRecipient.includes(tx.id) ? 'R-7731' : `R-${tx.id.slice(-4)}`;
  tx.label = syntheticFraud.includes(tx.id) ? 'fraud' : 'legit';
  if (tx.id === 'QH82L4M6') tx.reversal = true;
});
const sampleTransactions = transactions.slice();
let persistCases = true;
let customData = false;
let recipientStats = {};
const bulkSelected = new Set();
function computeRecipientStats() {
  const map = {};
  transactions.forEach(tx => { if (tx.recipient) (map[tx.recipient] ||= new Set()).add(tx.customer); });
  recipientStats = Object.fromEntries(Object.entries(map).map(([key, set]) => [key, set.size]));
}
computeRecipientStats();

// Each rule has a default point value and (optionally) an adjustable threshold.
const ruleDefs = [
  { id: 'large', title: 'Unusually large amount', points: 25, value: 50000, unit: 'KSh', min: 5000, max: 200000, step: 5000, describe: v => `Amount is KSh ${new Intl.NumberFormat('en-KE').format(v)} or more.`, test: (tx, v) => tx.amount >= v },
  { id: 'rapid', title: 'Rapid transaction activity', points: 30, value: 8, unit: 'txns', min: 2, max: 20, step: 1, describe: v => `${v} or more transactions in the previous hour.`, test: (tx, v) => tx.recentCount >= v },
  { id: 'newrec', title: 'New recipient and elevated amount', points: 20, value: 10000, unit: 'KSh', min: 1000, max: 100000, step: 1000, describe: v => `First-time recipient with an amount of KSh ${new Intl.NumberFormat('en-KE').format(v)} or more.`, test: (tx, v) => tx.newRecipient && tx.amount >= v },
  { id: 'hour', title: 'Unusual transaction hour', points: 15, value: 5, unit: 'hour', min: 1, max: 8, step: 1, describe: v => `Transaction between 00:00 and ${String(v - 1).padStart(2, '0')}:59 EAT.`, test: (tx, v) => tx.hour < v },
  { id: 'loc', title: 'Location differs from recent activity', points: 25, value: null, describe: () => 'Demo location-change signal is present.', test: tx => tx.locationChanged },
  { id: 'sim', title: 'Recent SIM-swap signal', points: 30, value: null, describe: () => 'Demo flag: the SIM was replaced shortly before this transaction.', test: tx => tx.simSwap },
  { id: 'round', title: 'Round-number amount', points: 10, value: null, describe: () => 'Amount is KSh 10,000 or more and a multiple of KSh 5,000.', test: tx => tx.amount >= 10000 && tx.amount % 5000 === 0 },
  { id: 'mule', title: 'Shared recipient across senders', points: 30, value: 3, unit: 'senders', min: 2, max: 10, step: 1, describe: v => `${v} or more different customers sent to the same recipient (possible mule account).`, test: (tx, v) => !!tx.recipient && (recipientStats[tx.recipient] || 0) >= v },
  { id: 'reversal', title: 'Reversal requested after receipt', points: 20, value: null, describe: () => 'Demo flag: a reversal was requested on a recent incoming payment (a common wrong-number scam pattern).', test: tx => tx.reversal }
];

const ruleKey = 'pesawatch-rule-config-v1';
function loadRuleConfig() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ruleKey) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}
function saveRuleConfig() { try { localStorage.setItem(ruleKey, JSON.stringify(ruleConfig)); } catch {} }
let ruleConfig = loadRuleConfig();
const rulePoints = (rule, cfg = ruleConfig) => { const v = Number(cfg[rule.id]?.points); return Number.isFinite(v) ? Math.min(50, Math.max(0, v)) : rule.points; };
const ruleValue = (rule, cfg = ruleConfig) => { const v = Number(cfg[rule.id]?.value); return rule.value !== null && Number.isFinite(v) ? Math.min(rule.max, Math.max(rule.min, v)) : rule.value; };

function assess(tx, useDefaults = false, cfg = ruleConfig) {
  const matched = ruleDefs
    .filter(rule => rule.test(tx, useDefaults ? rule.value : ruleValue(rule, cfg)))
    .map(rule => ({ id: rule.id, title: rule.title, points: useDefaults ? rule.points : rulePoints(rule, cfg) }))
    .filter(item => item.points > 0);
  const score = Math.min(100, matched.reduce((sum, item) => sum + item.points, 0));
  const level = score >= 60 ? 'High' : score >= 30 ? 'Medium' : 'Low';
  return { ...tx, score, level, matched, reasons: matched.map(item => item.title) };
}

let assessed = transactions.map(tx => assess(tx));
let sortState = { key: null, dir: 'desc' };
const val = id => { const el = document.getElementById(id); return el ? el.value : ''; };
const formatKES = amount => `KSh ${new Intl.NumberFormat('en-KE').format(amount)}`;
const riskClass = level => `risk-${level.toLowerCase()}`;
const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
let currentView = 'overview';
const caseStorageKey = 'pesawatch-review-cases-v1';

function loadReviewCases() {
  let saved = {};
  try {
    const parsed = JSON.parse((persistCases ? localStorage.getItem(caseStorageKey) : null) || '{}');
    saved = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    saved = {};
  }
  return Object.fromEntries(assessed.map(tx => {
    const initialStatus = tx.level === 'Low' ? 'Not flagged' : 'Open';
    const current = tx.id.startsWith('LV') ? {} : (saved[tx.id] || {});
    return [tx.id, {
      status: ['Open', 'In review', 'Cleared', 'Confirmed suspicious'].includes(current.status) ? current.status : initialStatus,
      assignee: current.assignee || '',
      note: current.note || '',
      activity: Array.isArray(current.activity) ? current.activity : []
    }];
  }));
}

const reviewCases = loadReviewCases();

function saveReviewCases() {
  try {
    if (persistCases) localStorage.setItem(caseStorageKey, JSON.stringify(Object.fromEntries(Object.entries(reviewCases).filter(([id]) => !id.startsWith('LV')))));
  } catch {
    // Keep the current session usable if browser storage is unavailable.
  }
}

function statusClass(status) {
  const classes = {
    Open: 'case-open',
    'In review': 'case-in-review',
    Cleared: 'case-cleared',
    'Confirmed suspicious': 'case-confirmed-suspicious',
    'Not flagged': 'case-not-flagged'
  };
  return classes[status] || classes['Not flagged'];
}

function sortRows(list, fallback) {
  const key = sortState.key || fallback;
  if (!key) return list;
  const dir = (sortState.key ? sortState.dir : 'desc') === 'asc' ? 1 : -1;
  return list.sort((a, b) => a[key] > b[key] ? dir : a[key] < b[key] ? -dir : 0);
}

function getFiltered(searchValue = '', riskValue = 'all', extra = {}) {
  const query = searchValue.trim().toLowerCase();
  const list = assessed.filter(tx => {
    const matchesText = !query || [tx.id, tx.customer, tx.town, tx.type].some(value => value.toLowerCase().includes(query));
    const matchesRisk = riskValue === 'all' || tx.level === riskValue;
    const matchesType = !extra.type || tx.type === extra.type;
    const matchesTown = !extra.town || tx.town === extra.town;
    return matchesText && matchesRisk && matchesType && matchesTown;
  });
  return sortRows(list, null);
}

function rowMarkup(tx) {
  const review = reviewCases[tx.id];
  return `<tr data-transaction-id="${esc(tx.id)}" tabindex="0" aria-label="Open transaction ${esc(tx.id)} details">
    <td><div class="txn-id">${esc(tx.id)}</div><div class="txn-time">${esc(tx.date)} · ${esc(tx.time)} EAT</div></td>
    <td><div class="customer-name">${esc(tx.customer)}</div><div class="customer-town">${esc(tx.town)}, Kenya</div></td>
    <td><span class="type-label">${esc(tx.type)}</span></td>
    <td><span class="amount-cell">${formatKES(tx.amount)}</span></td>
    <td><span class="risk-badge ${riskClass(tx.level)}">${tx.level}</span><span class="score-value">${tx.score}</span></td>
    <td><span class="case-status ${statusClass(review.status)}">${esc(review.status)}</span></td>
    <td><span class="row-arrow" aria-hidden="true">›</span></td>
  </tr>`;
}

function renderTable(search, risk, suffix = '') {
  const filtered = getFiltered(search, risk, suffix === '-all' ? { type: val('type-filter-all'), town: val('town-filter-all') } : {});
  const rows = document.getElementById(`transaction-rows${suffix}`);
  const empty = document.getElementById(`empty-state${suffix}`);
  const count = document.getElementById(`result-count${suffix}`);
  rows.innerHTML = filtered.map(rowMarkup).join('');
  empty.hidden = filtered.length !== 0;
  count.textContent = `Showing ${filtered.length} of ${assessed.length} transactions`;
}

function renderMetrics() {
  const high = assessed.filter(tx => tx.level === 'High');
  const review = assessed.filter(tx => ['Open', 'In review'].includes(reviewCases[tx.id].status));
  document.getElementById('metric-total').textContent = assessed.length;
  document.getElementById('metric-high').textContent = high.length;
  document.getElementById('metric-high-share').textContent = `${Math.round(high.length / assessed.length * 100)}%`;
  document.getElementById('metric-value').textContent = formatKES(high.reduce((sum, tx) => sum + tx.amount, 0));
  document.getElementById('metric-review').textContent = review.length;
}

function renderLocations() {
  const counts = assessed.reduce((map, tx) => map.set(tx.town, (map.get(tx.town) || 0) + 1), new Map());
  const towns = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const max = Math.max(...towns.map(([, count]) => count));
  document.getElementById('location-list').innerHTML = towns.map(([town, count]) => `<div class="location-row"><span class="location-name">${esc(town)}</span><div class="location-track"><div class="location-bar" style="width:${count / max * 100}%"></div></div><span class="location-count">${count}</span></div>`).join('');
}

function renderRules() {
  document.getElementById('rule-list').innerHTML = ruleDefs.map((rule, index) => {
    const value = ruleValue(rule);
    const points = rulePoints(rule);
    const threshold = rule.value === null ? '' : `<label class="rule-control"><span>Threshold</span><input type="number" data-rule-id="${rule.id}" data-rule-field="value" min="${rule.min}" max="${rule.max}" step="${rule.step}" value="${value}" aria-label="${esc(rule.title)} threshold" /><em>${rule.unit}</em></label>`;
    return `<div class="rule-row"><span class="rule-number">0${index + 1}</span><div><strong>${esc(rule.title)}</strong><p class="rule-desc">${esc(rule.describe(value))}</p><div class="rule-controls">${threshold}<label class="rule-control"><span>Points</span><input type="range" data-rule-id="${rule.id}" data-rule-field="points" min="0" max="50" step="5" value="${points}" aria-label="${esc(rule.title)} points" /><output>+${points}</output></label></div></div><span class="rule-weight">+${points} points</span></div>`;
  }).join('');
  renderRuleImpact();
}

function renderRuleImpact() {
  const el = document.getElementById('rule-impact');
  if (!el) return;
  const baseline = transactions.map(tx => assess(tx, true));
  el.innerHTML = ['High', 'Medium', 'Low'].map(level => {
    const now = assessed.filter(tx => tx.level === level).length;
    const diff = now - baseline.filter(tx => tx.level === level).length;
    return `<div><span class="risk-dot ${level.toLowerCase()}-dot"></span><strong>${level}</strong><b>${now}</b><small>${diff === 0 ? 'same as defaults' : `${diff > 0 ? '+' : ''}${diff} vs defaults`}</small></div>`;
  }).join('') + '<p>Live effect of your settings on the sample feed. Saved in this browser only.</p>';
}

function renderSignals() {
  const el = document.getElementById('signal-list');
  if (!el) return;
  const counts = ruleDefs.map(rule => ({ title: rule.title, count: assessed.filter(tx => tx.matched.some(m => m.id === rule.id)).length })).sort((a, b) => b.count - a.count);
  const max = Math.max(1, ...counts.map(item => item.count));
  el.innerHTML = counts.map(item => `<div class="signal-row"><span>${esc(item.title)}</span><strong>${item.count}</strong><div class="location-track"><div class="location-bar" style="width:${item.count / max * 100}%"></div></div></div>`).join('');
}

function renderOutcomes() {
  const el = document.getElementById('outcome-chart');
  if (!el) return;
  const flagged = assessed.filter(tx => tx.level !== 'Low');
  const items = [['Open', 'var(--amber)'], ['In review', '#3f8fa3'], ['Cleared', 'var(--teal)'], ['Confirmed suspicious', 'var(--coral)']];
  el.innerHTML = items.map(([status, color]) => {
    const count = flagged.filter(tx => reviewCases[tx.id].status === status).length;
    return `<div class="risk-chart-row"><span class="risk-chart-label"><i style="background:${color}"></i>${status}</span><div class="risk-chart-track"><div style="width:${flagged.length ? count / flagged.length * 100 : 0}%;background:${color}"></div></div><strong>${count}</strong></div>`;
  }).join('') + '<p class="chart-note">Reviewer labels on synthetic cases. Not a measure of detection accuracy.</p>';
}

function syncCases() {
  assessed.forEach(tx => {
    const c = reviewCases[tx.id] || (reviewCases[tx.id] = { status: 'Not flagged', assignee: '', note: '', activity: [] });
    if (tx.level === 'Low' && c.status === 'Open' && !c.activity.length) c.status = 'Not flagged';
    else if (tx.level !== 'Low' && c.status === 'Not flagged') c.status = 'Open';
  });
}

function refreshAll() {
  renderRuleSets();
  renderLocations();
  renderBacktest();
  renderMetrics();
  renderSignals();
  renderQueue();
  renderAnalytics();
  renderOutcomes();
  renderRuleImpact();
  updateBulkBar();
  renderTable(val('search-input'), val('risk-filter'));
  renderTable(val('search-input-all'), val('risk-filter-all'), '-all');
}

function rescore() {
  assessed = transactions.map(tx => assess(tx));
  syncCases();
  saveReviewCases();
  refreshAll();
}

function resetCases() {
  if (!confirm('Reset all demo case statuses, assignments and notes on this device?')) return;
  try { localStorage.removeItem(caseStorageKey); } catch {}
  Object.keys(reviewCases).forEach(key => delete reviewCases[key]);
  Object.assign(reviewCases, loadReviewCases());
  refreshAll();
}

function initSortHeaders() {
  const columns = { 0: ['time', 'TRANSACTION'], 3: ['amount', 'AMOUNT'], 4: ['score', 'RISK SCORE'] };
  document.querySelectorAll('.transaction-panel thead tr').forEach(tr => [...tr.children].filter(th => !th.classList.contains('select-cell')).forEach((th, i) => {
    if (columns[i]) th.innerHTML = `<button class="sort-btn" data-sort="${columns[i][0]}">${columns[i][1]}<span class="sort-arrow"></span></button>`;
  }));
  updateSortHeaders();
}

function updateSortHeaders() {
  document.querySelectorAll('.sort-btn').forEach(btn => {
    const on = btn.dataset.sort === sortState.key;
    btn.querySelector('.sort-arrow').textContent = on ? (sortState.dir === 'asc' ? ' ↑' : ' ↓') : '';
    btn.closest('th').setAttribute('aria-sort', on ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none');
  });
}

function initFilterOptions() {
  const fill = (id, values) => { const el = document.getElementById(id); el.length = 1; values.forEach(v => el.insertAdjacentHTML('beforeend', `<option value="${esc(v)}">${esc(v)}</option>`)); };
  fill('type-filter-all', [...new Set(transactions.map(tx => tx.type))].sort());
  fill('town-filter-all', [...new Set(transactions.map(tx => tx.town))].sort());
}

function renderQueue() {
  const selected = document.getElementById('queue-status-filter').value;
  const flagged = assessed.filter(tx => tx.level !== 'Low');
  const openCount = flagged.filter(tx => ['Open', 'In review'].includes(reviewCases[tx.id].status)).length;
  const visible = flagged.filter(tx => {
    const status = reviewCases[tx.id].status;
    if (selected === 'all') return true;
    if (selected === 'open') return ['Open', 'In review'].includes(status);
    return status === selected;
  });
  sortRows(visible, 'score');
  [...bulkSelected].forEach(id => { if (!visible.some(tx => tx.id === id)) bulkSelected.delete(id); });
  document.getElementById('queue-open-count').textContent = `${openCount} OPEN`;
  document.getElementById('queue-rows').innerHTML = visible.map(tx => rowMarkup(tx).replace(/^<tr[^>]*>/, m => m + `<td class="select-cell"><input type="checkbox" data-bulk-id="${esc(tx.id)}" ${bulkSelected.has(tx.id) ? 'checked' : ''} aria-label="Select ${esc(tx.id)}" /></td>`)).join('');
  document.getElementById('queue-empty-state').hidden = visible.length > 0;
  document.getElementById('queue-result-count').textContent = `Showing ${visible.length} of ${flagged.length} flagged cases`;
}

function renderAnalytics() {
  const buckets = [
    { label: '00–05', min: 0, max: 5 },
    { label: '06–11', min: 6, max: 11 },
    { label: '12–17', min: 12, max: 17 },
    { label: '18–23', min: 18, max: 23 }
  ].map(bucket => ({ ...bucket, count: assessed.filter(tx => tx.hour >= bucket.min && tx.hour <= bucket.max).length }));
  const maxBucket = Math.max(1, ...buckets.map(bucket => bucket.count));
  document.getElementById('hourly-chart').innerHTML = buckets.map(bucket => `<div class="chart-column"><span class="chart-value">${bucket.count}</span><div class="chart-track"><div class="chart-bar" style="height:${Math.max(4, bucket.count / maxBucket * 100)}%"></div></div><span class="chart-label">${bucket.label}</span></div>`).join('');

  const levels = ['High', 'Medium', 'Low'];
  const colors = { High: 'var(--coral)', Medium: 'var(--amber)', Low: 'var(--teal)' };
  document.getElementById('risk-chart').innerHTML = levels.map(level => {
    const count = assessed.filter(tx => tx.level === level).length;
    return `<div class="risk-chart-row"><span class="risk-chart-label"><i style="background:${colors[level]}"></i>${level}</span><div class="risk-chart-track"><div style="width:${count / assessed.length * 100}%;background:${colors[level]}"></div></div><strong>${count}</strong></div>`;
  }).join('');

  const types = [...new Set(assessed.map(tx => tx.type))].map(type => ({
    type,
    count: assessed.filter(tx => tx.type === type).length,
    amount: assessed.filter(tx => tx.type === type).reduce((sum, tx) => sum + tx.amount, 0)
  })).sort((a, b) => b.amount - a.amount);
  const maxAmount = Math.max(1, ...types.map(item => item.amount));
  document.getElementById('type-chart').innerHTML = types.map(item => `<div class="type-row"><div class="type-row-top"><strong>${esc(item.type)}</strong><span>${item.count} tx · ${formatKES(item.amount)}</span></div><div class="type-track"><div style="width:${item.amount / maxAmount * 100}%"></div></div></div>`).join('');
}

function renderRuleTest() {
  const results = document.getElementById('rule-test-results');
  const rows = ruleDefs.map(rule => {
    const count = transactions.filter(tx => rule.test(tx, ruleValue(rule))).length;
    return `<div class="rule-test-row"><span>${esc(rule.title)}</span><strong>${count} / ${transactions.length}</strong></div>`;
  }).join('');
  results.innerHTML = `<div class="rule-test-heading"><div><p class="eyebrow">SIMULATION · SAMPLE RECORDS ONLY</p><h2>Rule match preview</h2></div><span>${transactions.length} records tested</span></div><div class="rule-test-rows">${rows}</div><p class="rule-test-footnote">This preview only counts matching synthetic examples using your current settings. It does not estimate fraud prevented, false positives, or real-world performance.</p>`;
  results.hidden = false;
}

function addCaseActivity(id, message) {
  const time = new Intl.DateTimeFormat('en-KE', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit' }).format(new Date());
  reviewCases[id].activity.unshift({ time, message });
}

function openDetails(id) {
  const tx = assessed.find(item => item.id === id);
  if (!tx) return;
  const review = reviewCases[id];
  const reasons = tx.matched.length ? tx.matched.map(m => `<li><span>${esc(m.title)}</span><b>+${m.points}</b></li>`).join('') : '<li>No configured signals matched this transaction.</li>';
  const activity = review.activity.length ? review.activity.map(item => `<li><span>${esc(item.time)} EAT</span>${esc(item.message)}</li>`).join('') : '<li><span>—</span>Case created from the synthetic demo feed</li>';
  const plain = explainTx(tx);
  const plainHtml = tx.matched.length ? `<div class="plain-box"><p>This transaction scored <strong>${tx.score}/100 (${tx.level})</strong> because:</p><ul>${plain.sentences.map(s => `<li>${esc(s)}</li>`).join('')}</ul>${plain.hints.length ? `<p class="plain-hint">${plain.hints.map(h => `Without “${esc(h.m.title)}”, the score would be ${h.s} (${h.level}).`).join(' ')}</p>` : ''}<p class="plain-hint">A flag is a reason to look, not proof of wrongdoing. Check with the customer through an official channel before any action.</p></div>` : '';
  const history = assessed.filter(t => t.customer === tx.customer && t.id !== tx.id);
  const historyHtml = history.length ? `<section class="customer-history"><h3 class="detail-section-title">OTHER ACTIVITY · ${esc(tx.customer).toUpperCase()}</h3><ul>${history.map(h => `<li><button data-open-id="${esc(h.id)}"><span>${esc(h.id)} · ${esc(h.time)}</span><span>${formatKES(h.amount)}</span><span class="risk-badge ${riskClass(h.level)}">${h.level}</span></button></li>`).join('')}</ul></section>` : '';
  document.getElementById('detail-content').innerHTML = `<p class="eyebrow">TRANSACTION REVIEW · KENYA</p><h2 class="detail-title">${esc(tx.id)}</h2><p class="detail-subtitle">${esc(tx.date)} at ${esc(tx.time)} EAT</p><div class="detail-score"><div><div class="detail-section-title">DEMO RISK SCORE</div><strong>${tx.score}<span style="font:500 11px 'DM Sans',sans-serif;color:#87938b"> / 100</span></strong></div><span class="risk-badge ${riskClass(tx.level)}">${tx.level} risk</span></div><h3 class="detail-section-title">MATCHED SIGNALS</h3><ul class="reason-list breakdown">${reasons}</ul><h3 class="detail-section-title plain-title">IN PLAIN LANGUAGE</h3>${plainHtml || '<p class="plain-hint">No configured signals matched this transaction.</p>'}<div class="detail-fields"><div><span>Customer alias</span><strong>${esc(tx.customer)}</strong></div><div><span>Town</span><strong>${esc(tx.town)}, Kenya</strong></div><div><span>Transaction type</span><strong>${esc(tx.type)}</strong></div><div><span>Amount</span><strong>${formatKES(tx.amount)}</strong></div><div><span>Transactions in previous hour</span><strong>${tx.recentCount}</strong></div><div><span>New recipient</span><strong>${tx.newRecipient ? 'Yes' : 'No'}</strong></div><div><span>Recent SIM-swap signal</span><strong>${tx.simSwap ? 'Yes' : 'No'}</strong></div><div><span>Reversal requested</span><strong>${tx.reversal ? 'Yes' : 'No'}</strong></div><div><span>Recipient alias</span><strong>${esc(tx.recipient || '—')}</strong></div><div><span>Case status</span><strong class="case-status ${statusClass(review.status)}">${esc(review.status)}</strong></div><div><span>Assigned to</span><strong>${esc(review.assignee || 'Unassigned')}</strong></div></div>${historyHtml}<section class="case-workspace"><h3 class="detail-section-title">REVIEW DECISION</h3><div class="case-actions"><button class="button button-secondary" data-case-action="assign" data-case-id="${esc(id)}">Assign to me</button><button class="button button-secondary" data-case-action="clear" data-case-id="${esc(id)}">Mark cleared</button><button class="button button-caution" data-case-action="confirm" data-case-id="${esc(id)}">Confirm suspicious</button><button class="button button-secondary" data-print-id="${esc(id)}">Print report</button></div><label class="note-label" for="case-note-input">Case note</label><textarea id="case-note-input" maxlength="500" placeholder="Record context for the next reviewer">${esc(review.note)}</textarea><button class="button button-primary note-save" data-case-action="save-note" data-case-id="${esc(id)}">Save note</button></section><section class="case-activity"><h3 class="detail-section-title">CASE ACTIVITY</h3><ol>${activity}</ol></section><p class="case-disclaimer">Demo workflow only. Decisions are labels for this local sample and do not affect a real transaction or customer.</p>`;
  const dialog = document.getElementById('detail-dialog');
  if (!dialog.open) dialog.showModal();
}

// ---- Plain-language explanations
const ruleExplain = {
  large: (tx, v) => `The amount (${formatKES(tx.amount)}) is at or above the ${formatKES(v)} review limit.`,
  rapid: tx => `The customer made ${tx.recentCount} transactions in the previous hour, faster than usual.`,
  newrec: tx => `This is the first payment to this recipient and the amount (${formatKES(tx.amount)}) is substantial.`,
  hour: tx => `It happened at ${tx.time} EAT, during unusual overnight hours.`,
  loc: () => 'The location differs from the customer’s recent activity.',
  sim: () => 'The customer’s SIM card was recently replaced, a pattern linked to account takeover.',
  round: tx => `The amount (${formatKES(tx.amount)}) is a round figure, which can indicate a requested or scripted payment.`,
  mule: tx => `${recipientStats[tx.recipient]} different customers have sent money to the same recipient (${tx.recipient}).`,
  reversal: () => 'A reversal was requested on a recent incoming payment, a common wrong-number scam pattern.'
};
function explainTx(tx) {
  const levelOf = s => s >= 60 ? 'High' : s >= 30 ? 'Medium' : 'Low';
  const sentences = tx.matched.map(m => ruleExplain[m.id](tx, ruleValue(ruleDefs.find(r => r.id === m.id))));
  const hints = [...tx.matched].sort((a, b) => b.points - a.points)
    .map(m => { const s = Math.min(100, tx.matched.filter(x => x !== m).reduce((n, x) => n + x.points, 0)); return { m, s, level: levelOf(s) }; })
    .filter(h => h.level !== tx.level).slice(0, 2);
  return { sentences, hints };
}

// ---- Backtest curve and reviewer capacity
function backtestExtras(labelled, cut) {
  const fraudTotal = labelled.filter(t => t.label === 'fraud').length;
  const pts = [];
  for (let t = 5; t <= 100; t += 5) {
    let tp = 0, fp = 0;
    labelled.forEach(tx => { if (tx.score >= t) { if (tx.label === 'fraud') tp++; else fp++; } });
    pts.push({ t, flagged: tp + fp, p: tp + fp ? tp / (tp + fp) : null, r: fraudTotal ? tp / fraudTotal : null });
  }
  const X = t => 34 + t / 100 * 290, Y = v => 10 + (1 - v) * 120;
  const path = key => { let d = '', pen = false; pts.forEach(pt => { if (pt[key] === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(pt.t).toFixed(1)} ${Y(pt[key]).toFixed(1)} `; pen = true; }); return d; };
  const grid = [0, 0.5, 1].map(v => `<line x1="34" x2="324" y1="${Y(v)}" y2="${Y(v)}" stroke="#e4e9e3"/><text x="28" y="${Y(v) + 3}" text-anchor="end" font-size="8" fill="#829087">${v * 100}%</text>`).join('');
  const xt = [0, 25, 50, 75, 100].map(t => `<text x="${X(t)}" y="144" text-anchor="middle" font-size="8" fill="#829087">${t}</text>`).join('');
  const svg = `<svg viewBox="0 0 340 158" class="bt-curve" role="img" aria-label="Precision and recall at each score threshold">${grid}${xt}<line x1="${X(cut)}" x2="${X(cut)}" y1="10" y2="130" stroke="#b67b18" stroke-dasharray="3 3"/><path d="${path('p')}" fill="none" stroke="#2f7461" stroke-width="2"/><path d="${path('r')}" fill="none" stroke="#c95042" stroke-width="2"/><text x="179" y="155" text-anchor="middle" font-size="8" fill="#829087">Score threshold</text></svg>`;
  const pct = v => v === null ? 'n/a' : `${Math.round(v * 100)}%`;
  const table = pts.filter(pt => pt.t % 10 === 0).map(pt => `<tr><td>≥ ${pt.t}</td><td>${pt.flagged}</td><td>${pct(pt.p)}</td><td>${pct(pt.r)}</td></tr>`).join('');
  const n = Math.max(1, Math.min(labelled.length, Math.floor(Number(val('capacity-input'))) || 5));
  const top = [...labelled].sort((a, b) => b.score - a.score || b.amount - a.amount).slice(0, n);
  const caught = top.filter(t => t.label === 'fraud').length;
  return `<div class="bt-extras"><section><h3 class="detail-section-title">PRECISION AND RECALL BY THRESHOLD</h3>${svg}<p class="bt-legend"><i style="background:#2f7461"></i>Precision <i style="background:#c95042"></i>Recall <i class="dash"></i>Current flag threshold</p><details><summary>Show values</summary><table class="compare-table"><thead><tr><th>THRESHOLD</th><th>FLAGGED</th><th>PRECISION</th><th>RECALL</th></tr></thead><tbody>${table}</tbody></table></details></section><section><h3 class="detail-section-title">IF REVIEW CAPACITY IS LIMITED</h3><p class="bt-capacity">If the team can review only the top <strong>${n}</strong> cases by score, it would catch <strong>${caught} of ${fraudTotal}</strong> fraud cases (precision ${pct(caught / n)}, recall ${pct(fraudTotal ? caught / fraudTotal : null)}). Ties are broken by amount.</p></section></div>`;
}

// ---- Saved rule sets
const ruleSetKey = 'pesawatch-rule-sets-v1';
const presetSets = [
  { name: 'Strict', builtin: true, config: { large: { value: 30000 }, rapid: { value: 6 }, newrec: { value: 5000 }, hour: { value: 6 }, mule: { value: 2 } } },
  { name: 'Relaxed', builtin: true, config: { large: { value: 80000 }, rapid: { value: 10 }, newrec: { value: 20000 }, mule: { value: 4 }, loc: { points: 15 }, round: { points: 5 } } }
];
function cleanConfig(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  ruleDefs.forEach(rule => {
    const x = raw[rule.id];
    if (!x || typeof x !== 'object') return;
    const o = {};
    if (Number.isFinite(Number(x.points))) o.points = Math.min(50, Math.max(0, Number(x.points)));
    if (rule.value !== null && Number.isFinite(Number(x.value))) o.value = Math.min(rule.max, Math.max(rule.min, Number(x.value)));
    if (Object.keys(o).length) out[rule.id] = o;
  });
  return out;
}
function loadRuleSets() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ruleSetKey) || '[]');
    return Array.isArray(parsed) ? parsed.slice(0, 10).map(s => ({ name: String(s?.name || '').slice(0, 30), config: cleanConfig(s?.config) })).filter(s => s.name) : [];
  } catch { return []; }
}
let savedSets = loadRuleSets();
function saveRuleSets() { try { localStorage.setItem(ruleSetKey, JSON.stringify(savedSets)); } catch {} }
function evaluateConfig(cfg, useDefaults = false) {
  const rows = transactions.map(tx => assess(tx, useDefaults, cfg));
  const counts = { High: 0, Medium: 0, Low: 0 };
  rows.forEach(t => counts[t.level]++);
  const cut = Number(val('backtest-threshold')) || 60;
  const labelled = rows.filter(t => t.label);
  let tp = 0, fp = 0, fn = 0, tn = 0;
  labelled.forEach(t => { const flagged = t.score >= cut, fraud = t.label === 'fraud'; if (flagged && fraud) tp++; else if (flagged) fp++; else if (fraud) fn++; else tn++; });
  return { ...counts, labelled: labelled.length, precision: tp + fp ? tp / (tp + fp) : null, recall: tp + fn ? tp / (tp + fn) : null, fpr: fp + tn ? fp / (fp + tn) : null };
}
function renderRuleSets() {
  const list = document.getElementById('ruleset-list');
  if (!list) return;
  const all = [...presetSets, ...savedSets];
  list.innerHTML = all.map((s, i) => `<div class="ruleset-item"><strong>${esc(s.name)}</strong>${s.builtin ? '<em>preset</em>' : ''}<span class="ruleset-spacer"></span><button class="button button-secondary" data-ruleset-load="${i}">Load</button>${s.builtin ? '' : `<button class="button button-caution" data-ruleset-delete="${i - presetSets.length}">Delete</button>`}</div>`).join('');
  const pct = v => v === null ? 'n/a' : `${Math.round(v * 100)}%`;
  const rows = [{ name: 'Defaults', ev: evaluateConfig({}, true) }, { name: 'Current settings', ev: evaluateConfig(ruleConfig) }, ...all.map(s => ({ name: s.name, ev: evaluateConfig(s.config) }))];
  document.getElementById('ruleset-compare').innerHTML = rows.map(({ name, ev }) => `<tr><td><strong>${esc(name)}</strong></td><td>${ev.High}</td><td>${ev.Medium}</td><td>${ev.Low}</td><td>${ev.labelled ? pct(ev.precision) : '—'}</td><td>${ev.labelled ? pct(ev.recall) : '—'}</td><td>${ev.labelled ? pct(ev.fpr) : '—'}</td></tr>`).join('');
}

const toastEl = () => document.getElementById('toast');
let toastTimer = null;
function showToast(message) {
  const el = toastEl();
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 4500);
}

function updateBulkBar() {
  const bar = document.getElementById('bulk-bar');
  if (!bar) return;
  bar.hidden = bulkSelected.size === 0;
  document.getElementById('bulk-count').textContent = `${bulkSelected.size} selected`;
  const boxes = [...document.querySelectorAll('#queue-rows [data-bulk-id]')];
  const all = document.getElementById('bulk-all');
  if (all) all.checked = boxes.length > 0 && boxes.every(box => box.checked);
}

function bulkApply(action) {
  const ids = [...bulkSelected].filter(id => reviewCases[id]);
  if (!ids.length) return;
  if (action === 'confirm' && !confirm(`Mark ${ids.length} case(s) as confirmed suspicious? This is a label on demo data only.`)) return;
  ids.forEach(id => {
    const review = reviewCases[id];
    if (action === 'assign') { review.assignee = 'Demo reviewer'; review.status = 'In review'; addCaseActivity(id, 'Assigned to Demo reviewer (bulk)'); }
    else if (action === 'clear') { review.status = 'Cleared'; addCaseActivity(id, 'Marked cleared (bulk)'); }
    else { review.status = 'Confirmed suspicious'; addCaseActivity(id, 'Marked suspicious (bulk)'); }
  });
  bulkSelected.clear();
  saveReviewCases();
  refreshAll();
}

// ---- CSV upload
const MAX_ROWS = 5000;
const PHONE = /(?:\+?254|\b0)[17]\d{8}\b/;
const truthy = value => /^(1|true|yes|y)$/i.test(String(value || '').trim());

function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; rows.push(row); row = []; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim() !== ''));
}

function buildFromCSV(text) {
  const rows = parseCSV(text.replace(/^\uFEFF/, ''));
  if (rows.length < 2) return { error: 'The file needs a header row and at least one data row.' };
  const head = rows[0].map(h => h.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const missing = ['id', 'time', 'customer', 'town', 'type', 'amount'].filter(c => !head.includes(c));
  if (missing.length) return { error: `Missing required column(s): ${missing.join(', ')}.` };
  const out = [], skipped = [], seen = new Set();
  rows.slice(1, MAX_ROWS + 1).forEach((r, i) => {
    const line = i + 2;
    const g = col => { const k = head.indexOf(col); return k < 0 ? '' : String(r[k] ?? '').trim().slice(0, 60); };
    const id = g('id'), m = /^(\d{1,2}):(\d{2})$/.exec(g('time')), amount = Number(g('amount').replace(/,/g, ''));
    if (!id) return skipped.push(`row ${line}: missing id`);
    if (seen.has(id)) return skipped.push(`row ${line}: duplicate id`);
    if (!m || +m[1] > 23 || +m[2] > 59) return skipped.push(`row ${line}: time must be HH:MM`);
    if (!Number.isFinite(amount) || amount < 0) return skipped.push(`row ${line}: invalid amount`);
    if ([g('customer'), g('recipient')].some(v => PHONE.test(v.replace(/[\s-]/g, '')))) return skipped.push(`row ${line}: looks like a phone number (use an alias)`);
    seen.add(id);
    const label = g('label').toLowerCase();
    out.push({ id, date: g('date').slice(0, 12) || 'Today', time: `${m[1].padStart(2, '0')}:${m[2]}`, customer: g('customer') || 'Unknown', town: g('town') || 'Unknown', type: g('type') || 'Other', amount, hour: +m[1], recentCount: Math.max(0, parseInt(g('recent_count'), 10) || 0), newRecipient: truthy(g('new_recipient')), locationChanged: truthy(g('location_changed')), simSwap: truthy(g('sim_swap')), reversal: truthy(g('reversal')), recipient: g('recipient') || null, label: ['fraud', 'legit'].includes(label) ? label : null });
  });
  return { out, skipped, truncated: rows.length - 1 > MAX_ROWS };
}

function applyDataset(list, custom) {
  transactions = list;
  customData = custom;
  persistCases = !custom;
  computeRecipientStats();
  assessed = transactions.map(tx => assess(tx));
  Object.keys(reviewCases).forEach(key => delete reviewCases[key]);
  Object.assign(reviewCases, loadReviewCases());
  bulkSelected.clear();
  document.querySelector('.demo-chip').textContent = custom ? 'YOUR DATA · LOCAL ONLY' : 'SYNTHETIC DATA';
  const live = document.getElementById('live-button');
  live.disabled = custom;
  initFilterOptions();
  refreshAll();
}

function setUploadStatus(message, isError) {
  const el = document.getElementById('upload-status');
  el.textContent = message;
  el.classList.toggle('is-error', !!isError);
}

function downloadText(filename, text, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

// ---- Backtest
function renderBacktest() {
  const el = document.getElementById('backtest-results');
  if (!el) return;
  const cut = Number(val('backtest-threshold')) || 60;
  const labelled = assessed.filter(tx => tx.label);
  if (!labelled.length) { el.innerHTML = '<div class="empty-state">No rows have a <strong>label</strong> value (fraud or legit), so there is nothing to compare against. Add a label column to your file to run a backtest.</div>'; return; }
  const c = { tp: 0, fp: 0, fn: 0, tn: 0 }, fps = [], fns = [];
  labelled.forEach(tx => {
    const flagged = tx.score >= cut, fraud = tx.label === 'fraud';
    if (flagged && fraud) c.tp++; else if (flagged) { c.fp++; fps.push(tx); } else if (fraud) { c.fn++; fns.push(tx); } else c.tn++;
  });
  const pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : 'n/a';
  const f1 = 2 * c.tp + c.fp + c.fn ? `${Math.round(2 * c.tp / (2 * c.tp + c.fp + c.fn) * 100)}%` : 'n/a';
  const list = items => items.length ? `<ul>${items.map(tx => `<li><button data-open-id="${esc(tx.id)}">${esc(tx.id)} · score ${tx.score} · ${formatKES(tx.amount)}</button></li>`).join('')}</ul>` : '<p class="bt-none">None</p>';
  const extras = backtestExtras(labelled, cut);
  el.innerHTML = `<div class="bt-grid"><div><span>Precision</span><strong>${pct(c.tp, c.tp + c.fp)}</strong><small>of flagged were fraud</small></div><div><span>Recall</span><strong>${pct(c.tp, c.tp + c.fn)}</strong><small>of fraud was caught</small></div><div><span>False-positive rate</span><strong>${pct(c.fp, c.fp + c.tn)}</strong><small>of legit was flagged</small></div><div><span>F1</span><strong>${f1}</strong><small>${labelled.length} labelled rows</small></div></div>
  <div class="bt-matrix" role="table" aria-label="Confusion matrix"><div></div><div><b>Flagged</b></div><div><b>Not flagged</b></div><div><b>Actually fraud</b></div><div class="bt-good">${c.tp}</div><div class="bt-bad">${c.fn}</div><div><b>Actually legit</b></div><div class="bt-bad">${c.fp}</div><div class="bt-good">${c.tn}</div></div>
  <div class="bt-lists"><section><h3 class="detail-section-title">MISSED FRAUD (${c.fn})</h3>${list(fns)}</section><section><h3 class="detail-section-title">FALSE ALARMS (${c.fp})</h3>${list(fps)}</section></div>
  ${extras}<p class="rule-test-footnote">Caution: these rules were set by hand and checked on the same records, so results are optimistic. ${customData ? 'Labels come from your file.' : 'Labels here are synthetic.'} A credible evaluation uses labelled data the rules never saw, split by time, and reports precision and recall at the review capacity your team actually has.</p>`;
}

// ---- Live simulation
let liveTimer = null, liveCount = 0;
function makeLiveTx() {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const now = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  const risky = Math.random() < 0.3;
  const base = sampleTransactions;
  liveCount++;
  return { id: `LV${String(liveCount).padStart(5, '0')}`, date: 'Live', time: now, customer: pick(base).customer, town: pick(base).town, type: pick(['Send money', 'Paybill', 'Withdraw', 'Buy goods']), amount: risky ? pick([15000, 25000, 48000, 55000, 72000]) : pick([450, 1200, 2500, 3800, 6500, 9000]), hour: Number(now.slice(0, 2)), recentCount: risky ? pick([1, 3, 8, 9]) : pick([1, 1, 2, 3]), newRecipient: Math.random() < (risky ? 0.7 : 0.15), locationChanged: risky && Math.random() < 0.4, simSwap: risky && Math.random() < 0.2, reversal: false, recipient: Math.random() < 0.2 ? 'R-7731' : `R-L${liveCount}`, label: null };
}
function liveTick() {
  const tx = makeLiveTx();
  transactions.unshift(tx);
  const liveIds = transactions.filter(t => t.id.startsWith('LV'));
  if (liveIds.length > 40) transactions.splice(transactions.lastIndexOf(liveIds[liveIds.length - 1]), 1);
  computeRecipientStats();
  assessed = transactions.map(t => assess(t));
  syncCases();
  refreshAll();
  const scored = assessed.find(t => t.id === tx.id);
  if (scored && scored.level === 'High') showToast(`High-risk alert: ${scored.id} · ${formatKES(scored.amount)} · ${scored.town}`);
}
function stopLive() {
  clearInterval(liveTimer);
  liveTimer = null;
  const button = document.getElementById('live-button');
  button.textContent = '▶ Start live simulation';
}
function toggleLive() {
  if (liveTimer) { stopLive(); return; }
  liveTimer = setInterval(liveTick, 4000);
  document.getElementById('live-button').textContent = '■ Stop live simulation';
  liveTick();
}

// ---- Print report and backup
function printReport(id) {
  const tx = assessed.find(t => t.id === id);
  if (!tx) return;
  const r = reviewCases[id];
  const rows = [['Transaction', tx.id], ['Date / time', `${tx.date} ${tx.time} EAT`], ['Customer alias', tx.customer], ['Town', `${tx.town}, Kenya`], ['Type', tx.type], ['Amount', formatKES(tx.amount)], ['Risk', `${tx.level} (${tx.score} / 100)`], ['Case status', r.status], ['Assigned to', r.assignee || 'Unassigned']];
  document.getElementById('print-report').innerHTML = `<h1>PesaWatch case report</h1><p class="pr-sub">Generated ${esc(new Date().toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' }))} EAT · ${customData ? 'User-supplied data' : 'Synthetic demo data'}</p><table>${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table><h2>Matched signals</h2><ul>${tx.matched.length ? tx.matched.map(m => `<li>${esc(m.title)} (+${m.points})</li>`).join('') : '<li>None</li>'}</ul><h2>Why it was flagged</h2><ul>${explainTx(tx).sentences.map(s => `<li>${esc(s)}</li>`).join('') || '<li>No signals matched.</li>'}</ul><h2>Reviewer note</h2><p>${esc(r.note || 'No note recorded.')}</p><h2>Activity</h2><ul>${r.activity.length ? r.activity.map(a => `<li>${esc(a.time)} EAT — ${esc(a.message)}</li>`).join('') : '<li>No activity recorded.</li>'}</ul><p class="pr-foot">A flag is a prompt for human review, not proof of fraud. Rule-based score; not a validated model.</p>`;
  window.print();
}

function exportBackup() {
  const cases = Object.fromEntries(Object.entries(reviewCases).filter(([id]) => !id.startsWith('LV')));
  downloadText('pesawatch-backup.json', JSON.stringify({ app: 'pesawatch', version: 1, exportedAt: new Date().toISOString(), rules: ruleConfig, cases }, null, 2), 'application/json');
}

function importBackup(file) {
  if (file.size > 1e6) { showToast('Backup file is too large.'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || data.app !== 'pesawatch' || !data.cases || typeof data.cases !== 'object') throw new Error('bad');
      const okStatus = ['Open', 'In review', 'Cleared', 'Confirmed suspicious', 'Not flagged'];
      let restored = 0;
      Object.entries(data.cases).forEach(([id, c]) => {
        if (!reviewCases[id] || !c || typeof c !== 'object') return;
        reviewCases[id] = { status: okStatus.includes(c.status) ? c.status : reviewCases[id].status, assignee: String(c.assignee || '').slice(0, 60), note: String(c.note || '').slice(0, 500), activity: (Array.isArray(c.activity) ? c.activity : []).slice(0, 100).map(a => ({ time: String(a?.time || '').slice(0, 10), message: String(a?.message || '').slice(0, 200) })) };
        restored++;
      });
      if (data.rules && typeof data.rules === 'object' && !Array.isArray(data.rules)) {
        const clean = {};
        ruleDefs.forEach(rule => {
          const x = data.rules[rule.id];
          if (!x || typeof x !== 'object') return;
          clean[rule.id] = {};
          if (Number.isFinite(Number(x.points))) clean[rule.id].points = Number(x.points);
          if (Number.isFinite(Number(x.value))) clean[rule.id].value = Number(x.value);
        });
        ruleConfig = clean;
        saveRuleConfig();
      }
      rescore();
      renderRules();
      showToast(`Backup restored (${restored} cases).`);
    } catch {
      showToast('That file is not a valid PesaWatch backup.');
    }
  };
  reader.readAsText(file);
}

function setView(view) {
  currentView = view;
  document.querySelectorAll('.view-panel').forEach(panel => panel.classList.toggle('is-visible', panel.id === `${view}-view`));
  document.querySelectorAll('.nav-link').forEach(button => button.classList.toggle('is-active', button.dataset.view === view));
  const labels = { data: 'Data & backtest', overview: 'Overview', queue: 'Review queue', transactions: 'Transactions', analytics: 'Analytics', rules: 'Scoring rules' };
  document.getElementById('breadcrumb-current').textContent = labels[view] || 'Overview';
  if (view === 'transactions') renderTable(document.getElementById('search-input-all').value, document.getElementById('risk-filter-all').value, '-all');
  if (view === 'queue') renderQueue();
  if (view === 'analytics') renderAnalytics();
}

function exportCSV() {
  const all = currentView === 'transactions';
  const rows = getFiltered(val(all ? 'search-input-all' : 'search-input'), val(all ? 'risk-filter-all' : 'risk-filter'), all ? { type: val('type-filter-all'), town: val('town-filter-all') } : {});
  const header = ['transaction_id', 'time_eat', 'customer_alias', 'town', 'country', 'type', 'amount_kes', 'risk_score_demo', 'risk_level_demo', 'case_status_demo', 'assignee_demo', 'case_note_demo', 'matched_signals'];
  const csv = [header, ...rows.map(tx => [tx.id, tx.time, tx.customer, tx.town, 'Kenya', tx.type, tx.amount, tx.score, tx.level, reviewCases[tx.id].status, reviewCases[tx.id].assignee, reviewCases[tx.id].note, tx.reasons.join('; ')])]
    .map(row => row.map(value => { let text = String(value); if (/^[=+\-@]/.test(text)) text = "'" + text; return `"${text.replaceAll('"', '""')}"`; }).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'pesawatch-demo-transactions.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

document.querySelectorAll('.nav-link').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
document.querySelectorAll('[data-open-transactions]').forEach(button => button.addEventListener('click', () => setView('transactions')));
document.getElementById('search-input').addEventListener('input', event => renderTable(event.target.value, document.getElementById('risk-filter').value));
document.getElementById('risk-filter').addEventListener('change', event => renderTable(document.getElementById('search-input').value, event.target.value));
document.getElementById('search-input-all').addEventListener('input', event => renderTable(event.target.value, document.getElementById('risk-filter-all').value, '-all'));
document.getElementById('risk-filter-all').addEventListener('change', event => renderTable(document.getElementById('search-input-all').value, event.target.value, '-all'));
document.getElementById('export-button').addEventListener('click', exportCSV);
document.getElementById('export-button-all').addEventListener('click', exportCSV);
document.getElementById('queue-status-filter').addEventListener('change', renderQueue);
document.getElementById('test-rules-button').addEventListener('click', renderRuleTest);
document.addEventListener('click', event => {
  const actionButton = event.target.closest('[data-case-action]');
  if (actionButton) {
    const id = actionButton.dataset.caseId;
    const review = reviewCases[id];
    const action = actionButton.dataset.caseAction;
    if (action === 'assign') {
      review.assignee = 'Demo reviewer';
      review.status = 'In review';
      addCaseActivity(id, 'Assigned to Demo reviewer');
    } else if (action === 'clear') {
      review.status = 'Cleared';
      addCaseActivity(id, 'Marked cleared by Demo reviewer');
    } else if (action === 'confirm') {
      review.status = 'Confirmed suspicious';
      addCaseActivity(id, 'Marked suspicious by Demo reviewer');
    } else if (action === 'save-note') {
      const note = document.getElementById('case-note-input').value.trim();
      if (note) {
        review.note = note;
        addCaseActivity(id, 'Case note saved');
      }
    }
    saveReviewCases();
    openDetails(id);
    refreshAll();
    return;
  }
  if (event.target.closest('.select-cell')) return;
  const bulkBtn = event.target.closest('[data-bulk-action]');
  if (bulkBtn) { bulkApply(bulkBtn.dataset.bulkAction); return; }
  const printBtn = event.target.closest('[data-print-id]');
  if (printBtn) { printReport(printBtn.dataset.printId); return; }
  const sortBtn = event.target.closest('[data-sort]');
  if (sortBtn) {
    const key = sortBtn.dataset.sort;
    if (sortState.key !== key) sortState = { key, dir: 'desc' };
    else if (sortState.dir === 'desc') sortState.dir = 'asc';
    else sortState = { key: null, dir: 'desc' };
    updateSortHeaders();
    refreshAll();
    return;
  }
  const openBtn = event.target.closest('[data-open-id]');
  if (openBtn) { openDetails(openBtn.dataset.openId); return; }
  const row = event.target.closest('tr[data-transaction-id]');
  if (row) openDetails(row.dataset.transactionId);
});
document.getElementById('type-filter-all').addEventListener('change', () => renderTable(val('search-input-all'), val('risk-filter-all'), '-all'));
document.getElementById('town-filter-all').addEventListener('change', () => renderTable(val('search-input-all'), val('risk-filter-all'), '-all'));
document.getElementById('reset-cases-button').addEventListener('click', resetCases);
document.getElementById('reset-rules-button').addEventListener('click', () => { ruleConfig = {}; saveRuleConfig(); renderRules(); rescore(); });
document.getElementById('rule-list').addEventListener('input', event => {
  const el = event.target.closest('[data-rule-id]');
  const num = el ? Number(el.value) : NaN;
  if (!el || el.value === '' || !Number.isFinite(num)) return;
  const rule = ruleDefs.find(item => item.id === el.dataset.ruleId);
  ruleConfig[rule.id] = { ...ruleConfig[rule.id], [el.dataset.ruleField]: num };
  saveRuleConfig();
  rescore();
  const row = el.closest('.rule-row');
  row.querySelector('.rule-desc').textContent = rule.describe(ruleValue(rule));
  row.querySelector('.rule-weight').textContent = `+${rulePoints(rule)} points`;
  const out = row.querySelector('output');
  if (out) out.textContent = `+${rulePoints(rule)}`;
});
document.getElementById('live-button').addEventListener('click', toggleLive);
document.getElementById('capacity-input').addEventListener('input', renderBacktest);
document.getElementById('ruleset-list').addEventListener('click', event => {
  const load = event.target.closest('[data-ruleset-load]');
  const del = event.target.closest('[data-ruleset-delete]');
  if (load) {
    const set = [...presetSets, ...savedSets][Number(load.dataset.rulesetLoad)];
    if (!set) return;
    ruleConfig = JSON.parse(JSON.stringify(set.config));
    saveRuleConfig();
    renderRules();
    rescore();
    showToast(`Loaded “${set.name}”.`);
  } else if (del) {
    savedSets.splice(Number(del.dataset.rulesetDelete), 1);
    saveRuleSets();
    renderRuleSets();
  }
});
document.getElementById('ruleset-save-button').addEventListener('click', () => {
  const input = document.getElementById('ruleset-name');
  const name = input.value.trim().slice(0, 30);
  if (!name) { showToast('Give the rule set a name first.'); return; }
  const index = savedSets.findIndex(s => s.name === name);
  if (index < 0 && savedSets.length >= 10) { showToast('You can keep up to 10 saved rule sets.'); return; }
  const entry = { name, config: cleanConfig(ruleConfig) };
  if (index >= 0) savedSets[index] = entry; else savedSets.push(entry);
  saveRuleSets();
  input.value = '';
  renderRuleSets();
  showToast(`Saved “${name}”.`);
});
document.getElementById('backtest-threshold').addEventListener('change', renderBacktest);
document.getElementById('backup-button').addEventListener('click', exportBackup);
document.getElementById('restore-button').addEventListener('click', () => document.getElementById('restore-input').click());
document.getElementById('restore-input').addEventListener('change', event => { const file = event.target.files[0]; if (file) importBackup(file); event.target.value = ''; });
document.getElementById('template-button').addEventListener('click', () => downloadText('pesawatch-template.csv', 'id,date,time,customer,town,type,amount,recipient,recent_count,new_recipient,location_changed,sim_swap,reversal,label\nTX001,04 Nov,09:42,Customer A,Nairobi,Send money,78500,R-001,2,true,false,false,false,\nTX002,04 Nov,13:10,Customer B,Kisumu,Buy goods,1200,R-002,1,false,false,false,false,legit\n', 'text/csv'));
document.getElementById('sample-button').addEventListener('click', () => { stopLive(); applyDataset(sampleTransactions.slice(), false); setUploadStatus('Sample data restored.', false); });
document.getElementById('upload-input').addEventListener('change', event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > 2e6) { setUploadStatus('File is larger than 2 MB.', true); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const result = buildFromCSV(String(reader.result));
    if (result.error || !result.out.length) { setUploadStatus(result.error || `No valid rows found. ${result.skipped.slice(0, 3).join('; ')}`, true); return; }
    stopLive();
    applyDataset(result.out, true);
    const notes = [result.skipped.length ? `${result.skipped.length} row(s) skipped (${result.skipped.slice(0, 3).join('; ')}${result.skipped.length > 3 ? '…' : ''})` : '', result.truncated ? `Only the first ${MAX_ROWS} rows were read.` : ''].filter(Boolean).join(' ');
    setUploadStatus(`Loaded ${result.out.length} rows from ${file.name}. Processed in your browser only; case decisions on uploaded data are not saved. ${notes}`, false);
    setView('overview');
  };
  reader.readAsText(file);
});
document.addEventListener('change', event => {
  const box = event.target.closest ? event.target.closest('[data-bulk-id]') : null;
  if (box) { box.checked ? bulkSelected.add(box.dataset.bulkId) : bulkSelected.delete(box.dataset.bulkId); updateBulkBar(); return; }
  if (event.target.id === 'bulk-all') {
    document.querySelectorAll('#queue-rows [data-bulk-id]').forEach(c => { c.checked = event.target.checked; event.target.checked ? bulkSelected.add(c.dataset.bulkId) : bulkSelected.delete(c.dataset.bulkId); });
    updateBulkBar();
  }
});
document.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('tr[data-transaction-id]')) {
    event.preventDefault();
    openDetails(event.target.dataset.transactionId);
  }
});

initSortHeaders();
initFilterOptions();
syncCases();
renderLocations();
renderRules();
refreshAll();
