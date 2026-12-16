# Hishabe Khata

Offline-first SME shop & ledger mobile app (**Android**, **iOS**, and **Web**) built with **Expo + TypeScript** using a 4-layer **Clean Architecture** (`domain` → `application` → `infrastructure` → `presentation`). Zero paid APIs required.

## Features (v1.5.0)
- **Quick Sell (POS) & Quick Tally:** Catalog multi-item cart, no-inventory Quick Tally instant sale, name/SKU/barcode quick-add, discount, optional VAT/Tax %, partial payment (auto-adds unpaid balance to Customer Due), `CASH`/`BKASH`/`NAGAD`/`CARD`, digital receipt sharing.
- **Daily Sales Goal & Shop Notes:** Daily revenue target progress bar on Home + checklist notes with urgent flags and due dates.
- **Cash Box:** Opening cash float, manual Cash In / Cash Out entries, live physical drawer cash reconciliation (Exact / Surplus / Shortage).
- **EMI / Installments:** Create installment plans with down payments, track paid vs remaining balance, next due date, collect installments, and Call/SMS/WhatsApp reminders.
- **Due Book & Party Ledger:** Customer receivables & supplier payables, full per-party transaction history & shareable statements, direct **Call**, **SMS**, & **WhatsApp** reminders.
- **Buy & Smart Stock Reorder:** Restocks inventory, tracks unpaid supplier balances, auto-generates low-stock reorder lists with shareable PO & 1-tap **Restock All Low**, barcodes, expiry alerts, warranty months.
- **Staff & Role Mode (RBAC):** Owner vs Sales Staff mode (hides cost prices, profit, reports & settings behind Owner PIN), daily attendance tracking, one-tap payroll logging.
- **Built-in Calculator:** Keypad calculator + Quick Change Helper (bill vs cash given).
- **Expenses, Sales History & Recycle Bin:** Categorized expenses, void sales (restores stock & due), and soft-delete Trash with restore.
- **Reports & CSV Export:** Filter by Today / 7 Days / 30 Days / All Time; net profit, cash flow, top products, shareable **Business Statement**, plus **Sales CSV** and **Stock CSV** export.
- **Bilingual UI & Auth:** Switch **EN / বাংলা** anytime; Firebase Auth (Email/Password + Passwordless Email Link) with offline guest fallback.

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
