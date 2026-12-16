# Hishabe Khata

Offline-first SME shop & ledger mobile app (**Android**, **iOS**, and **Web**) built with **Expo + TypeScript** using a 4-layer **Clean Architecture** (`domain` → `application` → `infrastructure` → `presentation`).

## Features
- **Quick Sell (POS):** Multi-item cart, product search, discount, partial payment (auto-adds unpaid balance to Customer Due), digital receipt sharing.
- **Due Book (Baki Khata):** Customer receivables & supplier payables, partial/full settlement, direct phone **Call** & **SMS Reminder**.
- **Buy (Purchase Book):** Restocks inventory and tracks unpaid supplier balances.
- **Stock Management:** Add/edit/delete products, per-product low-stock thresholds, quick `+5` restock, stock value calculation.
- **Expenses & Sales History:** Categorized expenses, full invoice list, and **Void Sale** (restores stock & reverses due).
- **Reports & Cash Book:** Filter by Today / 7 Days / 30 Days / All Time; net profit, cash flow, and top-selling products.
- **Bilingual UI:** Switch **EN / বাংলা** anytime.
- **Firebase Authentication:** Email/Password sign-in & sign-up, password reset, and **Passwordless Email Link** sign-in (with offline fallback when `.env` is unset).
- **Offline Storage & Backup:** Persists locally on device (`AsyncStorage`), plus JSON export/restore in **Settings**.

## Run on Mobile (Expo Go)

1. Clone the repository and install dependencies:
   ```bash
   git clone <repo-url>
   cd hishabe-khata
   npm install
   ```
2. *(Optional)* Enable live Firebase Authentication:
   - Copy `.env.example` to `.env` and fill in your Firebase Web app config (`EXPO_PUBLIC_FIREBASE_*`).
   - Skip this step to run with **Local Demo Auth** or **Continue Offline**.
3. Start Expo and scan the QR code with **Expo Go** (Android / iOS):
   ```bash
   npx expo start
   ```
   Or launch directly on a connected Android emulator/device:
   ```bash
   npm run android
   ```

## Build Standalone Android APK (Optional)

```bash
npx eas-cli build -p android --profile preview
```

## Tests & Architecture

```bash
npx tsc --noEmit
npm test
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the step-by-step Clean Architecture study guide.
