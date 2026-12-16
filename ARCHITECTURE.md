# Hishabe Khata — Software Structure Study Guide

Offline-first shop manager (sales, purchases, due book, stock, expenses, reports). **No server, no API.** Data lives on the phone.

## Dependency Rule

```
Presentation (UI)  ──▶  Application (Use Cases)  ──▶  Domain (Entities + Ports)
                                                             ▲
Infrastructure (device storage / seed / memory) ─────────────┘ (implements Port)
```

`App.tsx` is the **Composition Root**: the only file that picks `AsyncStorageKhataRepository`.

## Layers

1. **`src/domain/`** — pure rules, zero React/Expo imports.
   - `types.ts`: `Sale`, `Due`, `DuePayment`, `Purchase`, `Product` (barcode, expiry, warranty), `CashAdjustment`, `EmiPlan`, `StaffMember`, `TrashItem`.
   - `repositories.ts`: `KhataRepository` port.
   - `auth.ts`: `AuthGateway` and `PendingEmailStore` ports.
   - `calculations.ts`: `computeDashboardSummary(period)`, `buildCashBook` (derived from sales, dues, purchases, expenses, adjustments, EMI), `getExpiryStatus`, `getEmiRemaining`, `topProducts`, `buildReceiptText`, `buildReportText`.
2. **`src/application/`** — workflows that enforce invariants:
   - `useCases.ts`: POS `recordSale`, `voidSale`, `recordPurchase`, `collectDue`, product CRUD + Recycle Bin (`deleteProduct`, `deleteExpense`, `restoreTrashItem`), Cash Box (`setOpeningCash`, `addCashAdjustment`), EMI (`createEmiPlan`, `payEmiInstallment`), Staff (`addStaff`, `toggleStaffAttendance`, `payStaffSalary`), `exportBackup` / `importBackup`.
   - `authUseCases.ts`: email/password sign-in/up, password reset, and passwordless email-link verification.
3. **`src/infrastructure/`**
   - `asyncStorageRepo.ts`: saves to the device (offline).
   - `inMemoryRepo.ts`: used by tests.
   - `seed.ts`: first-launch demo data.
   - `auth/`: `FirebaseAuthGateway` (live Firebase Auth when `.env` is configured), `LocalDemoAuthGateway` (offline emulator demo), `InMemoryAuthGateway` (tests), `AsyncPendingEmailStore`.
4. **`src/presentation/`** — screens (`AuthScreen`, `HomeScreen`, `PosScreen`, ...), `useKhata` / `useAuth` hooks, `contactActions.ts`.

## Exercises

- **Swap an adapter:** `inMemoryRepo` → `asyncStorageRepo` changed zero lines in domain/application. Try `expo-sqlite`.
- **Derived vs stored state:** the cash book is computed from sales/payments/expenses. Why can it never go out of sync?
- **Invariants live in use cases:** try selling more than stock, or a due with no customer name — see which layer rejects it (`npm test`).
- **Void instead of delete:** `voidSale` keeps history and reverses stock + due. Compare with deleting the record.
