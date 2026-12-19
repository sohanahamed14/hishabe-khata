# Hishabe Khata

Offline-first SME shop & ledger mobile app (**Android**, **iOS**, and **Web**) built with **Expo + TypeScript** using a 4-layer **Clean Architecture** (`domain` → `application` → `infrastructure` → `presentation`). Zero paid APIs required.

## Features (v1.9.0)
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
- **Refreshed Cross-Platform UI, Bilingual i18n, Demo Mode & Auth:** Slate/amber design system (`theme.ts` + `ui.tsx`) with keyboard-avoiding modals, Web-safe confirmation dialogs, full **EN / বাংলা** toggle across all screens, 1-tap **Load Sample Demo Shop** in Settings for empty shops, corrupt-backup sanitization, and Firebase Auth (Email/Password + Passwordless Email Link) with per-user isolated offline storage and guest fallback.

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
