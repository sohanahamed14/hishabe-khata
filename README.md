# Hishabe Khata

Offline-first SME shop & ledger mobile app (**Android**, **iOS**, and **Web**) built with **Expo + TypeScript** using a 4-layer **Clean Architecture** (`domain` → `application` → `infrastructure` → `presentation`). Zero paid APIs required.

## Features (v2.3.0)
- **Shop Health Pulse (0–100 Score):** Live 4-pillar health score (**Profitability**, **Credit Control**, **Stock Hygiene**, **Cash Cushion**) shown as a pill on Home and full interactive breakdown card on Reports with tappable EN/বাংলা action tips.
- **POS Percentage Discount & Overdue Collection List:** 1-tap **`৳` / `%`** discount mode toggle in POS cart with quick **`5%` / `10%` / `15%`** chips (validated for both Sales & Quotations); 1-tap **Overdue List** share button in Due Book (`buildOverdueSummaryText`, EN/বাংলা).
- **Live Margin Preview, Wallet Guard & Full Bangla Statements:** Real-time **Unit Profit & Margin %** badge (with below-cost warning) in Stock Add/Edit forms; live insufficient-balance warning on **Wallet Transfers**; full native **বাংলা** output for Business Statements & Party Statements; strict **TypeScript typing** in `useThemedStyles` (removed `any`).
- **Data Integrity Fixes:** Duplicate barcode guard on product add/update (case-insensitive) + conflict-safe Trash restore; renaming a staff member automatically syncs existing `Salary:` expense titles so **Paid This Month** stays accurate.
- **Invoice Details & 1-Tap Repeat Order:** Tap any sale in **Sales History** to inspect full itemized details, split payments, linked returns, WhatsApp receipt share, and **Repeat in POS** (loads items & bargained prices straight into a new cart).
- **EMI Due Alerts, Filters & Badges:** Home dashboard shows a live **Due / Overdue EMI** alert banner + badge count on the EMI tile; **EMI screen** adds **`All` / `Due Now` / `Settled`** filter tabs and `OVERDUE` / `DUE TODAY` badges.
- **Deep-Filter Navigation & Midnight Refresh:** Home alerts jump straight into filtered views (**Overdue Dues** sorted oldest-first, **Low Stock**, **Expiring Stock**); Home & Reports refresh cleanly across midnight via `dayKey`.
- **Day-End Tally, Purchase Audit Logs & Fixes:** Day-End Tally (EN/বাংলা) now includes today's **EMI Collected** & **Supplier Paid**; single/bulk purchases & undo purchase write `stockLogs` audit entries; `voidSale` cleanly reopens linked converted quotations; walk-in due receipts keep phone numbers after full settlement; **Quick Tally** checks credit limits; **Save Quote** adds `+3d`/`+7d`/`+15d`/`+30d` presets; **Calculator** adds 1-tap `Use as Bill` & prevents leading-zero duplicates.
- **Due Payment Receipts & Quick Settle Chips:** Auto-popup bilingual **EN / বাংলা** payment receipt after collecting customer due or paying a supplier (previous balance, paid amount + wallet, remaining balance / `SETTLED IN FULL`), with 1-tap Share & WhatsApp; quick **`25%` / `50%` / `Full`** chips in Due Book.
- **Shareable Price List & Stock Status Filters:** 1-tap bilingual **Price List** share (in-stock items grouped by category, cost price never exposed) and **`All` / `Low` / `Out` / `Expiring`** filter chips with live counts in Stock.
- **POS Fast-Moving Strip & Bangla Digit Input:** Compact horizontal **Fast Moving** chip strip (top 30-day sellers) above the POS catalog; all numeric inputs accept Bengali digits (`০–৯`), `৳`, and commas; held bills now preserve bargained unit prices and include discount/VAT in totals.
- **Accounting, Quotation & RBAC Fixes:** Exact proportional **discount + VAT return math** (`computeReturnSummary`) preventing over-refunds on discounted invoices (shared identically by Sales History preview); walk-in quotation conversion now supports adding a customer name & live credit-limit alert when paying partially; customer rename syncs quotations & held bills; real persisted `#REF` ID in Quotation Saved preview; Sales staff mode hides Edit on Expenses & EMI plans; full বাংলা i18n for Global Search.
- **Modern 2.0 Design System (Light + Dark Mode):** Full `ThemeProvider` + `useThemedStyles` fintech redesign with **Midnight Obsidian Header**, **Floating Capsule Bottom Dock**, persistent Light/Dark mode toggle (plus `automatic` system theme support), tabular numeral alignment, gold-accented Hero cards, and app-wide React **`ErrorBoundary`** crash protection.
- **Global Instant Search:** 1-tap header search modal across **Products** (name/SKU/barcode), **Dues**, **Contacts**, **Invoices**, and **Quotations** (hides cost prices in Sales mode).
- **Split Payments (2 Wallets per Invoice):** Accept mixed payments (`Cash + bKash/Nagad/Card`) on one invoice with accurate per-wallet tracking, partial due fallback, formatted split receipts (`CASH ৳... + BKASH ৳...`), CSV export (`CASH+BKASH`), and full reversal on `voidSale`.
- **Quotations / Estimates:** Save POS carts as shareable EN/বাংলা price quotes (valid-until date + note, WhatsApp share) without touching stock or dues; **1-tap Convert to Sale** preserves quoted prices and supports split payment & partial due.
- **Customer Credit Limits & Over-Limit Warnings:** Optional per-customer credit limit in Contacts with live **OVER LIMIT** badges in Due Book and checkout alerts in POS.
- **Growth Comparison, Top Customers & Quick Repeat Expenses:** Home & Reports display **Today vs Yesterday** and **7d vs Prev 7d** growth comparison, **Top Customers** leaderboard (net of returns), and 1-tap **Quick Repeat Expense** templates.
- **Quick Sell (POS), Bargaining, Hold Bills & Quick Tally:** Catalog multi-item cart, tap-to-edit **Per-Item Bargained Price & Direct Quantity** (`0.25`/`0.5`/`1`/`5`/`12` presets + below-cost guard & owner-only **Est. Profit** preview), **Hold / Resume Bills** (বিল হোল্ড) persisted offline, smart **Quick Tender** cash note buttons (`Exact`, `৳100`, `৳500`, `৳1,000`), no-inventory Quick Tally instant sale, barcode/SKU quick-add with out-of-stock alert, contact picker autocomplete, decimal-accurate VAT/Tax % (e.g. `7.5%`), partial payment to Customer Due, `CASH`/`BKASH`/`NAGAD`/`CARD`, bilingual **EN / বাংলা** digital receipt sharing.
- **Multi-Item Supplier Purchase Cart & Sales Returns:** Batch multiple wholesale products into one **Purchase Cart** (`recordBulkPurchase`) with atomic stock/cost updates and single supplier payable tracking; partial/full item returns with proportional VAT refund accuracy, duplicate-line aggregation, automatic stock restore, due-first balance reduction, wallet refund, clean void reversal, and safe purchase undo.
- **Separate Wallets, Transfers & Cash Box:** Physical **Cash Drawer** tracked separately from **bKash**, **Nagad**, and **Card/Bank** wallets across all flows; **Wallet-to-Wallet Transfers** (excluded from aggregate Cash In/Out inflation) with quick swap; wallet filter + live physical cash reconciliation (Exact / Surplus / Shortage).
- **Due Book, Overdue Aging, Inline Ledger & Bilingual Reminders:** Customer receivables & supplier payables, Home **Overdue Baki Alert** (7d+), `+ Add Baki` for manual/opening balances, **Overdue Aging badges** (`Today` / `7d+` / `30d+`), **Sort** (`Highest` / `Oldest` / `Recent`), 1-tap inline **Party Ledger** sheet & shareable statements, wallet-tracked settlements, direct **Call**, **SMS**, & **WhatsApp** reminders in **EN / বাংলা**.
- **Stock, Damage Log, Categories & Smart Reorder:** Custom units (`pcs`, `kg`, `g`, `L`, `pack`, `box`, `bag`, `dozen`), editable categories & category filter, direct stock count editing (logged in Stock Activity Log), **Stock Adjustment & Damage Log** (`damage`/`expired`/`lost`/`recount`/`found`) deducted from Net Profit, low-stock reorder lists with shareable PO & 1-tap **Restock All Low** (logged), barcodes, expiry alerts, warranty months.
- **Contacts, Flexible EMI & Staff CRUD:** Full edit & delete via keyboard-safe sheet modals for Contacts (with O(1) due lookup, ledger sync & due merging), **Flexible EMI** installment plans (custom partial/extra payments, expandable **Payment History**, bilingual reminders), and Staff members.
- **Staff & Role Mode (RBAC):** Custom 4–8 digit Owner PIN, hardened persistent Sales Staff mode (hides cost prices, purchases, cart profit, voiding, reports, settings, digital wallets/transfers, opening cash & destructive deletes), local-timezone attendance tracking, one-tap payroll logging with **Paid This Month** guard.
- **Daily Sales Goal, Home Quick Tally & Shop Notes:** Daily revenue target progress bar, 1-tap **Day-End Tally** share, tappable recent sales with return tags, overdue alerts on Home + checklist notes with urgent flags and due dates.
- **Built-in Calculator:** Shop percentage math (`500+10%`, `500-15%`, `500×10%`) + bilingual Quick Change Helper (bill vs cash given).
- **Expenses, Sales History & Recycle Bin:** Categorized wallet-tracked expenses with inline **Edit Expense** modal and category filter, void sales (owner-only, accounts for prior returns), and bilingual soft-delete Trash with restore.
- **Reports, 7-Day Trend, Dead Stock & Full CSV Exports:** Filter by Today / 7 Days / 30 Days / All Time; **7-Day Sales & Profit Trend** chart, **Slow-Moving / Dead Stock (30d)** tied-up capital insights, accurate Net Profit (ex-VAT, returns & stock loss), **Sales Received by Wallet** & **Expenses by Category** breakdowns, 1-tap bilingual **Day-End Tally (আজকের হিসাব)**, shareable **Business Statement**, **4 CSV Exports** (**Sales**, **Stock**, **Dues**, **Expenses** with spreadsheet formula protection), and Hermes-optimized memoized lists.
- **Refreshed Cross-Platform UI, Bilingual i18n, Demo Mode & Auth:** Light/Dark fintech design system (`theme.ts` + `ui.tsx`) with keyboard-avoiding modals, Web-safe confirmation dialogs, full **EN / বাংলা** toggle across all screens, 1-tap **Load Sample Demo Shop** in Settings for empty shops, corrupt-backup sanitization, and Firebase Auth (Email/Password + Passwordless Email Link) with per-user isolated offline storage and guest fallback.

## Run on Mobile (Expo Go)

1. Clone and install:
   ```bash
   git clone https://github.com/sohanahamed14/hishabe-khata.git
   cd hishabe-khata
   npm install
   ```
2. *(Optional)* Enable live Firebase Authentication:
   - Copy `.env.example` to `.env` and add your Firebase Web app keys (`EXPO_PUBLIC_FIREBASE_*`).
   - Skip to use **Local Demo Auth** or **Continue Offline**.
3. Start Expo and scan QR with **Expo Go**:
   ```bash
   npx expo start
   ```

## Tests & Architecture

```bash
npx tsc --noEmit
npm test
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the step-by-step Clean Architecture study guide.
