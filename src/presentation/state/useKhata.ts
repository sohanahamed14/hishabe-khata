// LAYER 4: PRESENTATION (STATE ADAPTER) — Connects React UI to Application Use Cases.

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AddContactInput,
  AddExpenseInput,
  AddNoteInput,
  AddProductInput,
  AddStaffInput,
  CashAdjustmentInput,
  CollectDueInput,
  CreateEmiInput,
  KhataUseCases,
  QuickSaleInput,
  RecordPurchaseInput,
  RecordSaleInput,
  RestockInput,
  UpdateProductInput,
  UpdateShopInput,
} from '../../application/useCases';
import { computeDashboardSummary } from '../../domain/calculations';
import type { KhataSnapshot, Sale } from '../../domain/types';

export function useKhata(useCases: KhataUseCases) {
  const [snapshot, setSnapshot] = useState<KhataSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastSale, setLastSale] = useState<Sale | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSnapshot(null);
    setLastSale(null);
    setError(null);
    setNotice(null);
    useCases
      .getSnapshot()
      .then((next) => {
        if (!cancelled) setSnapshot(next);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [useCases]);

  const runAction = useCallback(
    async (
      action: () => Promise<KhataSnapshot>,
      successMsg?: string,
      onSuccess?: (next: KhataSnapshot) => void
    ) => {
      setError(null);
      try {
        const next = await action();
        setSnapshot(next);
        if (successMsg) setNotice(successMsg);
        onSuccess?.(next);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unexpected error');
        return false;
      }
    },
    []
  );

  // Home dashboard shows TODAY's numbers.
  const todaySummary = useMemo(
    () => (snapshot ? computeDashboardSummary(snapshot, 'today') : null),
    [snapshot]
  );

  return {
    snapshot,
    todaySummary,
    error,
    notice,
    lastSale,
    clearError: () => setError(null),
    clearNotice: () => setNotice(null),
    dismissReceipt: () => setLastSale(null),
    showNotice: (msg: string) => setNotice(msg),
    showError: (msg: string) => setError(msg),
    recordSale: (input: RecordSaleInput) =>
      runAction(() => useCases.recordSale(input), 'Sale saved.', (next) =>
        setLastSale(next.sales[0] ?? null)
      ),
    recordQuickSale: (input: QuickSaleInput) =>
      runAction(() => useCases.recordQuickSale(input), 'Quick sale saved.', (next) =>
        setLastSale(next.sales[0] ?? null)
      ),
    voidSale: (saleId: string) =>
      runAction(() => useCases.voidSale(saleId), 'Sale voided. Stock and due restored.'),
    recordPurchase: (input: RecordPurchaseInput) =>
      runAction(() => useCases.recordPurchase(input), 'Purchase saved & stock updated.'),
    addProduct: (input: AddProductInput) =>
      runAction(() => useCases.addProduct(input), 'Product added.'),
    updateProduct: (input: UpdateProductInput) =>
      runAction(() => useCases.updateProduct(input), 'Product updated.'),
    deleteProduct: (productId: string) =>
      runAction(() => useCases.deleteProduct(productId), 'Moved product to Recycle Bin.'),
    restockProduct: (input: RestockInput) =>
      runAction(() => useCases.restockProduct(input), 'Stock +5 added.'),
    restockAllLow: () =>
      runAction(() => useCases.restockAllLow(), 'All low-stock items restocked.'),
    addNote: (input: AddNoteInput) =>
      runAction(() => useCases.addNote(input), 'Note saved.'),
    toggleNote: (noteId: string) =>
      runAction(() => useCases.toggleNote(noteId)),
    deleteNote: (noteId: string) =>
      runAction(() => useCases.deleteNote(noteId), 'Note deleted.'),
    collectDue: (input: CollectDueInput) =>
      runAction(() => useCases.collectDue(input), 'Due balance updated.'),
    addExpense: (input: AddExpenseInput) =>
      runAction(() => useCases.addExpense(input), 'Expense added.'),
    deleteExpense: (expenseId: string) =>
      runAction(() => useCases.deleteExpense(expenseId), 'Moved expense to Recycle Bin.'),
    restoreTrashItem: (trashId: string) =>
      runAction(() => useCases.restoreTrashItem(trashId), 'Item restored.'),
    emptyTrash: () =>
      runAction(() => useCases.emptyTrash(), 'Recycle Bin emptied.'),
    setOpeningCash: (amount: number) =>
      runAction(() => useCases.setOpeningCash(amount), 'Opening drawer cash updated.'),
    addCashAdjustment: (input: CashAdjustmentInput) =>
      runAction(() => useCases.addCashAdjustment(input), 'Cash Box entry saved.'),
    createEmiPlan: (input: CreateEmiInput) =>
      runAction(() => useCases.createEmiPlan(input), 'EMI plan created.'),
    payEmiInstallment: (planId: string) =>
      runAction(() => useCases.payEmiInstallment(planId), 'EMI installment collected.'),
    addStaff: (input: AddStaffInput) =>
      runAction(() => useCases.addStaff(input), 'Staff member added.'),
    toggleStaffAttendance: (staffId: string) =>
      runAction(() => useCases.toggleStaffAttendance(staffId), 'Attendance updated.'),
    payStaffSalary: (staffId: string) =>
      runAction(() => useCases.payStaffSalary(staffId), 'Salary paid & logged in Expense Book.'),
    addContact: (input: AddContactInput) =>
      runAction(() => useCases.addContact(input), 'Contact saved.'),
    updateShop: (input: UpdateShopInput) =>
      runAction(() => useCases.updateShop(input), 'Shop profile saved.'),
    exportBackup: () => useCases.exportBackup(),
    importBackup: (json: string) =>
      runAction(() => useCases.importBackup(json), 'Backup restored.'),
  };
}
