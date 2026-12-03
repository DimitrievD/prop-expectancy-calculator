# Prop Expectancy Lab

Local-first IQ Capital futures research calculator. The application never places trades, buys challenges or sends imported CSVs to a server. **The public repository contains no personal trade history or account identifiers.**

## Run locally

Requires a current browser and Python (or any static HTTP server). From the repository directory:

```powershell
git pull origin main
python -m http.server 8080
```

Open http://localhost:8080. Use HTTP rather than double-clicking index.html, because the simulation worker requires an appropriate origin. Stop the server with Ctrl+C. No npm install or API key required.

Import your complete DeepCharts trade CSV using the file picker. Import later overlapping exports to append only new trade IDs. Choose one master account. Export a local JSON backup before clearing browser data; v2 backups can be restored. CSV import supports the existing semicolon/comma DeepCharts format. Local storage is browser/origin specific. Settings are saved locally; restore backup restores trade records (configure account settings separately).

## Workflow

1. Review full, last 30/7 calendar days and latest six active sessions, fees, win rate, expectancy, drawdown and daily P&L.
2. Compare original trading, six-position maximum (BE included), and full plan (six-position cap, closed daily SL, stop-new-entry profit and a 15-minute two-loss break proxy). No three-SL/BE or SSS rule. Replay is not out-of-sample testing.
3. Select legacy 50K, newer Core/Rapid/Flex 25K/50K/100K where modeled, or custom. All presets are **illustrative planning inputs**, not live verified offers. The legacy profile is an already purchased account, not a new offer. Edit price, activation, renewal, drawdown, payout split, caps, min days, consistency, qualifying profit days, and withdrawal fraction to match the signed agreement. Risk multipliers for new accounts are drawdown-scaled assumptions, not executable contract sizing.
4. For an existing evaluation or funded account, enter actual dashboard balance/floor as offsets from nominal, completed days, best day, and cycle profit. Past purchase fees are sunk. For new purchases use fresh account state. Do not guess an account's liquidation floor from CSV.
5. Run lifecycle for detailed stage outcomes, first and later payout receipts, cash EV, loss/no-cash probability, durations, min buffer and max realized drawdown. The default legacy funded plan requests two $1,500 gross payouts with 90% split and $3,000 retained buffer. At a confirmed $50,000 locked floor that implies a $54,500 pre-withdrawal balance and $53,000 after withdrawal; a stricter cycle-profit requirement can require more. Change withdrawal requests/caps to model up to six payouts.
6. Compare all three methods against a further 20% winner haircut, test 1×/1.25×/1.5×/2× exposure with fixed daily thresholds, rank fresh IQ Capital plans by net EV per sampled slot, or compare history windows. Account ranking uses each preset's provisional rules and shared request/cap assumptions; it is not a product recommendation.
7. Model fixed-fee acquisition budgets and serial cohorts. Identical copied accounts have perfectly correlated lifecycle outcomes. Confirm actual copying permission before including cohorts of multiple accounts. No reinvestment. Budget reserves the largest observed simulated purchase cost before drawing a cohort, then charges actual modeled cost.
8. Use the manual formula calculator to separate evaluation pass, first receipt conditional on funded, and second receipt conditional on first. The default 75% × 60% × 70% = 31.5% is illustrative. Use the risk planner to check daily and floor buffer, position count, MNQ gross stop risk and risk percentages. It does not enforce execution.
9. Export model results as JSON for future comparison. Cancel larger worker runs at any time.

## Model and denominators

The original CSV engine groups overlapping intervals by account/instrument. Opposite-direction overlaps are flagged; groups are not guaranteed to reconstruct actual flat-to-flat positions. By default Net PnL already includes commissions. Do not subtract them a second time. Day labels use export timestamps; check actual firm session boundaries. Missing weekdays may optionally be treated as zero, including holidays.

The new lifecycle engine resamples complete sessions, optionally using consecutive circular blocks or an outer resample of source sessions. It preserves within-session sequence while applying selected risk brakes. Exposure and winner/loss multipliers act on historical net P&L; optional incremental cost is charged per retained position. Initial risk, BE movement, slippage paths, floating equity, true order-level position size, news/overnight/minimum-hold rules, inactivity, payout denial, live execution and taxes are not reconstructed. Personal daily thresholds are checked on realized campaign results and can overshoot. Intraday trailing mode is a closed-P&L proxy only. No guarantee of risk-limit compliance.

Evaluation success, floor breach, expiry and horizon timeout are mutually exclusive. Funded success means all requested receipts arrived. Funded breach/timeout/expiry percentages use only funded starts; unconditional receipt probabilities use all paths starting from the selected stage. A later conditional receipt probability uses the previous receipt as denominator. Already received payouts are not included in new cash. The account balance is reduced by the gross withdrawal and retained buffer is checked against the modeled post-withdrawal floor. Cycle day/green-day/best-day/profit metrics reset after receipt. Trading pauses during the modeled payout lag; processing occupies session slots. Funded horizon is total across the requested payouts, not per payout. Renewal and expiry intervals are in sampled slots, not actual calendar days. Fees exclude other expenses unless configured.

Net EV = mean(receipts minus simulated fees). Cost per funded = total simulated costs / funded starts. Net EV per slot = mean net / mean cycle slots, including failed and unresolved paths. Median time to receipt is conditional on receipt; median whole-cycle time includes all paths. Min buffer tracks realized distance to floor, and drawdown excludes cash withdrawals. P05/P10/P50/P90/P95 are empirical quantiles, not worst-case bounds. Zero observed breaches does not mean zero future risk.

For the manual two-payout case:
- first receipt probability = Pe × P1
- both receipts probability = Pe × P1 × P2
- EV = Pe × P1 × (W1 + P2 × W2) − fee − Pe × activation, where W1/W2 are cash after split.
- cost per funded = fee / Pe + activation.

The 20% winner stress is one sensitivity, not an estimate of future regime risk. Small samples and choosing the best rule on the same sample make results optimistic. More trials do not eliminate negative expectancy, correlated losses or model risk. Use this as a research tool, not as a reason to increase spending or risk.

## Regression checks

With Node.js 20+:

```powershell
node --test
```

The tests cover import/dedup, daily rules, drawdown modes, two cash receipts, payout consistency/fractions/caps, receipt deadlines, stage fees, manual EV, fixed budget/correlation, reproducible sampling, presets, worker cases and HTML wiring. All fixtures are synthetic. No external dependencies.
