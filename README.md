# Hishabe Khata

Offline-first SME shop & ledger mobile app (**Android**, **iOS**, and **Web**) built with **Expo + TypeScript** using a 4-layer **Clean Architecture** (`domain` → `application` → `infrastructure` → `presentation`). Zero paid APIs required.

## Features (v1.7.0)
- **Quick Sell (POS) & Quick Tally:** Catalog multi-item cart, no-inventory Quick Tally instant sale, name/SKU/barcode quick-add, contact picker autocomplete, `0.5` fractional steppers for weight/volume units (`kg`/`g`/`L`), discount, optional VAT/Tax %, return-change helper, partial payment (auto-adds unpaid balance to Customer Due), `CASH`/`BKASH`/`NAGAD`/`CARD`, digital receipt sharing.
- **Sales Returns & Undo Purchase:** Partial/full item returns with automatic stock restore, due-first balance reduction, wallet refund, CSV/ledger integration, and safe purchase undo (blocks reversal if stock was already sold).
- **Separate Wallets, Transfers & Cash Box:** Physical **Cash Drawer** tracked separately from **bKash**, **Nagad**, and **Card/Bank** wallets across all flows; **Wallet-to-Wallet Transfers** with quick swap; wallet filter + live physical cash reconciliation (Exact / Surplus / Shortage).
- **Due Book, Manual Baki & Party Ledger:** Customer receivables & supplier payables, `+ Add Baki` for manual/opening balances, wallet-tracked settlements, full per-party transaction history (including returns) & shareable statements, direct **Call**, **SMS**, & **WhatsApp** reminders.
- **Stock, Damage Log, Categories & Smart Reorder:** Custom units (`pcs`, `kg`, `g`, `L`, `pack`, `box`, `bag`, `dozen`), editable categories & category filter, direct stock count editing, **Stock Adjustment & Damage Log** (`damage`/`expired`/`lost`/`recount`/`found`) tracked in `stockLoss` and profit reports, low-stock reorder lists with shareable PO & 1-tap **Restock All Low**, barcodes, expiry alerts, warranty months.
- **Contacts, EMI & Staff CRUD:** Full edit & delete via sheet modals for Contacts (with O(1) due lookup, ledger sync & due merging), EMI installment plans, and Staff members.
- **Staff & Role Mode (RBAC):** Custom 4–8 digit Owner PIN, persistent Sales Staff mode (hides cost prices, purchases, profit, voiding, reports & settings), local-timezone attendance tracking, one-tap payroll logging with **Paid This Month** guard.
- **Daily Sales Goal & Shop Notes:** Daily revenue target progress bar on Home + checklist notes with urgent flags and due dates.
- **Built-in Calculator:** Shop percentage math (`500+10%`, `500-15%`, `500×10%`) + Quick Change Helper (bill vs cash given).
- **Expenses, Sales History & Recycle Bin:** Categorized wallet-tracked expenses with inline **Edit Expense** modal and category filter, void sales (owner-only, accounts for prior returns), and soft-delete Trash with restore.
- **Reports, CSV Export & Fast Offline Lists:** Filter by Today / 7 Days / 30 Days / All Time; net profit (ex-VAT, returns & stock loss), cash flow, separate wallet balances, top products, shareable **Business Statement**, **Sales CSV** (`RETURNED` status) and **Stock CSV** export, search/filters/pagination across lists, and pure-JS Hermes formatting/sorting.
- **Refreshed Responsive UI, Bilingual i18n & Auth:** Slate/amber design system (`theme.ts` + `ui.tsx`) responsive on phone and tablet, expanded **EN / বাংলা** toggle, and Firebase Auth (Email/Password + Passwordless Email Link) with per-user isolated offline storage and guest fallback.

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
