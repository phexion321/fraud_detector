// Dependency-free tests. Run from the project folder: node tests/run-tests.js
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
const els = {};
function mk() {
  const props = {};
  return new Proxy(function () {}, {
    get: (t, p) => p in props ? props[p] : p === 'value' ? '' : p === 'length' ? 1 : p === 'classList' ? { toggle() {}, contains() { return false; } } : p === 'dataset' ? {} : p === 'hidden' ? false : p === Symbol.toPrimitive ? () => '' : p === 'forEach' ? () => {} : (() => mk()),
    set: (t, p, v) => { props[p] = v; return true; }, apply: () => mk()
  });
}
const doc = { getElementById: id => els[id] || (els[id] = mk()), querySelector: () => mk(), querySelectorAll: () => mk(), addEventListener() {}, createElement: () => mk() };
const store = {};
const ctx = vm.createContext({ document: doc, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } }, window: { print() {} }, Blob: function () {}, URL: { createObjectURL: () => '', revokeObjectURL() {} }, FileReader: function () {}, setTimeout, setInterval, clearInterval, clearTimeout, console, Intl, confirm: () => true });
vm.runInContext(fs.readFileSync(path.join(root, 'app.js'), 'utf8'), ctx);
// Results are JSON round-tripped so objects from the sandbox compare equal to local ones.
const run = s => { const v = vm.runInContext(s, ctx); return v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v; };
const csv = fs.readFileSync(path.join(root, 'sample-upload.csv'), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('  ok  ', name); } catch (e) { console.error('  FAIL', name, '\n      ', e.message); process.exitCode = 1; } };

test('sample data scores into expected bands', () => assert.deepStrictEqual(run(`['High','Medium','Low'].map(l => assessed.filter(t => t.level === l).length)`), [6, 4, 8]));
test('score is capped at 100', () => assert.ok(run(`assessed.every(t => t.score <= 100)`)));
test('mule rule counts distinct senders', () => assert.strictEqual(run(`recipientStats['R-7731']`), 4));
test('a rule with 0 points never matches', () => assert.strictEqual(run(`(ruleConfig.large = { points: 0 }, assess(transactions[0]).reasons.includes('Unusually large amount'))`), false));
run(`ruleConfig = {}`);
test('CSV: valid sample parses with no skipped rows', () => assert.deepStrictEqual(run(`(r => [r.out.length, r.skipped.length])(buildFromCSV(${JSON.stringify(csv)}))`), [10, 0]));
test('CSV: phone numbers are rejected', () => assert.strictEqual(run(`buildFromCSV('id,time,customer,town,type,amount\\nA,09:00,0712345678,Nairobi,Send money,100\\nB,09:00,+254722000111,Nairobi,Send money,100').skipped.length`), 2));
test('CSV: missing columns give an error', () => assert.match(run(`buildFromCSV('id,time\\n1,09:00').error`), /Missing required/));
test('CSV: bad time, amount and duplicate id are skipped', () => assert.strictEqual(run(`buildFromCSV('id,time,customer,town,type,amount\\nA,25:00,x,y,z,5\\nB,09:00,x,y,z,abc\\nC,09:00,x,y,z,5\\nC,09:00,x,y,z,5').out.length`), 1));
test('CSV: quoted amounts with commas are read', () => assert.strictEqual(run(`buildFromCSV('id,time,customer,town,type,amount\\nA,09:00,x,y,z,"1,200"').out[0].amount`), 1200));
test('backtest computes metrics on labelled rows', () => { run(`renderBacktest()`); assert.match(els['backtest-results'].innerHTML, /Precision/); assert.match(els['backtest-results'].innerHTML, /<svg/); });
test('backtest explains when no labels exist', () => { run(`applyDataset(buildFromCSV('id,time,customer,town,type,amount\\nA,09:00,x,y,z,5').out, true); renderBacktest()`); assert.match(els['backtest-results'].innerHTML, /nothing to compare/); run(`applyDataset(sampleTransactions.slice(), false)`); });
test('uploaded data is never persisted', () => { run(`applyDataset(buildFromCSV(${JSON.stringify(csv)}).out, true); saveReviewCases()`); assert.ok(!Object.keys(store).some(k => k.includes('review-cases'))); run(`applyDataset(sampleTransactions.slice(), false)`); });
test('bulk assign updates selected cases', () => { run(`bulkSelected.add('QH82L4M9'); bulkApply('assign')`); assert.strictEqual(run(`reviewCases['QH82L4M9'].status`), 'In review'); });
test('live transactions are not persisted', () => { run(`liveTick(); liveTick(); saveReviewCases()`); assert.ok(!/LV\d/.test(JSON.stringify(store))); });
test('plain-language explanation covers every matched rule', () => assert.strictEqual(run(`(tx => explainTx(tx).sentences.length === tx.matched.length)(assessed.find(t => t.id === 'QH82L4M9'))`), true));
test('hints only mention a lower risk level', () => assert.ok(run(`assessed.every(tx => explainTx(tx).hints.every(h => h.level !== tx.level))`)));
test('cleanConfig clamps values and drops unknown rules', () => assert.deepStrictEqual(run(`cleanConfig({ large: { points: 999, value: 1 }, nope: { points: 5 }, loc: { value: 3 } })`), { large: { points: 50, value: 5000 } }));
test('evaluateConfig with defaults matches baseline counts', () => assert.deepStrictEqual(run(`(e => [e.High, e.Medium, e.Low])(evaluateConfig({}, true))`), run(`['High','Medium','Low'].map(l => transactions.map(t => assess(t, true)).filter(t => t.level === l).length)`)));
test('a stricter config flags at least as many high-risk items', () => assert.ok(run(`evaluateConfig(presetSets[0].config).High >= evaluateConfig(presetSets[1].config).High`)));
test('rule-set panel renders comparison rows', () => { run(`renderRuleSets()`); assert.match(els['ruleset-compare'].innerHTML, /Strict/); });
test('printed report includes plain-language section', () => { run(`printReport('QH82L4M9')`); assert.match(els['print-report'].innerHTML, /Why it was flagged/); });

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
