# PesaWatch Kenya prototype

A small, local transaction-review dashboard for demonstrating transparent fraud-risk signals on synthetic M-Pesa-style data. It is not connected to Safaricom or live payment rails.

## Run

Open `index.html` in a browser, or from this directory run:

```sh
python3 -m http.server 4173
```

Then visit `http://localhost:4173`.

## Included

- Synthetic Kenyan transaction examples, KES amounts, EAT timestamps, and Kenyan towns.
- A transparent 0-100 rule-based demo score with matched reasons.
- Search and risk filters, transaction detail view, summary metrics, and CSV export.
- Local review queue with assignment, reviewer decisions, case notes, and an activity trail saved in browser storage.
- Descriptive charts and a rule-match preview based only on the synthetic sample records.
- Responsive layout and keyboard access for opening transaction details.

## Added in this version

- Fixed a stray character at the top of `app.js` that stopped the dashboard from loading.
- Tunable scoring rules: adjust each threshold and point value on the Scoring rules page, see the High/Medium/Low counts change live, and reset to defaults. Settings persist in this browser.
- Two new synthetic signals: recent SIM-swap and round-number amount; six more sample transactions, including repeat customers.
- Sortable columns (time, amount, score) and type/town filters on the Transactions page.
- Per-transaction score breakdown (points per matched signal) and a customer activity list in the detail view.
- "Top signals" panel on the overview, "Case outcomes" panel in analytics, and a "Reset demo cases" button.
- CSV export now includes assignee and case note, and neutralises spreadsheet formula characters.

## Added in version 3

- **Data & backtest page:** upload your own CSV (see `sample-upload.csv`; a template can be downloaded in the app), processed locally in the browser. Rows with phone-number-like values are skipped. If the file has a `label` column (fraud/legit) the app shows precision, recall, false-positive rate, a confusion matrix, and the missed and falsely flagged items.
- **Kenya-specific signals:** shared recipient across senders (possible mule account) and reversal-after-receipt (wrong-number scam pattern).
- **Live simulation:** optional stream of synthetic transactions with alerts for high-risk ones.
- **Review queue:** bulk assign, clear and confirm; JSON backup and restore of cases and rule settings.
- **Printable case report** from the transaction detail view.
- In-app "How to use this tool" guide.

## Added in version 4

- **Plain-language explanations** in each transaction's detail view and printed report, with "without X, the score would be Y" hints.
- **Backtest extras:** precision/recall curve across score thresholds, and a reviewer-capacity setting ("if we can review only N cases, how much fraud do we catch?").
- **Saved rule sets:** save named settings, load the Strict and Relaxed presets, and compare High/Medium/Low counts plus precision, recall and false-positive rate side by side.
- **Automated tests:** run `node tests/run-tests.js` (Node 18+). No dependencies.

## Hosting

The app is static. To share a link, upload the folder to GitHub Pages, Netlify or any static host. Fonts load from Google Fonts; for offline or locked-down networks, download them and replace the `@import` in `styles.css`.

## Important limitations

This is a user-interface prototype, not a trained or validated fraud model. All records and scores are synthetic and illustrative. The rules must not be used to approve, block, or accuse anyone. A real detector requires authorized and representative labeled data, careful time-based evaluation, privacy and security controls, monitoring for bias and drift, and a human review process. Never include identifiable customer data in a demo dataset.

Review decisions and notes are stored in this browser's local storage only. They are not shared with a team or sent to a server.

# fraud_detector
