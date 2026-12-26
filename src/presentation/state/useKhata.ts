// LAYER 4: PRESENTATION (STATE ADAPTER) — Connects React UI to Application Use Cases with stable callbacks.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type {
  AddContactInput,
  AddExpenseInput,
  AddManualDueInput,
  AddNoteInput,
  AddProductInput,
  AddStaffInput,
  AdjustStockInput,
  CashAdjustmentInput,
  CollectDueInput,
  ConvertQuotationInput,
  CreateEmiInput,
  CreateQuotationInput,
  HoldCartInput,
  KhataUseCases,
  QuickSaleInput,
  RecordBulkPurchaseInput,
  RecordPurchaseInput,
  RecordSaleInput,
  RestockInput,
  ReturnSaleInput,
  TransferWalletInput,
  UpdateContactInput,
  UpdateEmiInput,
  UpdateExpenseInput,
  UpdateProductInput,
  UpdateShopInput,
  UpdateStaffInput,
} from '../../application/useCases';
import { computeDashboardSummary, toLocalDateKey } from '../../domain/calculations';
import type { DuePayment, KhataSnapshot, PaymentMethod, Quotation, Sale } from '../../domain/types';

export interface DuePaymentReceiptState {
  payment: DuePayment;
  remainingAfter: number;
  phone: string;
}

export function useKhata(useCases: KhataUseCases, enabled = true) {
  const [snapshot, setSnapshot] = useState<KhataSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [lastQuotation, setLastQuotation] = useState<Quotation | null>(null);
  const [lastDuePayment, setLastDuePayment] = useState<DuePaymentReceiptState | null>(null);
  const [busy, setBusy] = useState(false);
  const [dayKey, setDayKey] = useState(() => toLocalDateKey());

  const activeUseCasesRef = useRef(useCases);
  activeUseCasesRef.current = useCases;
  const busyRef = useRef(false);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = useCallback((msg: string) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setNotice(msg);
    noticeTimerRef.current = setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 3200);
  }, []);

  const clearNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setNotice(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);
  const showError = useCallback((msg: string) => setError(msg), []);
  const dismissReceipt = useCallback(() => setLastSale(null), []);
  const dismissQuotation = useCallback(() => setLastQuotation(null), []);
  const dismissDueReceipt = useCallback(() => setLastDuePayment(null), []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Refresh "today" metrics automatically if the app stays open past midnight.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        const nextDay = toLocalDateKey();
        setDayKey((prev) => (prev === nextDay ? prev : nextDay));
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setSnapshot(null);
    setLastSale(null);
    setLastQuotation(null);
    setLastDuePayment(null);
    setError(null);
    clearNotice();
    if (!enabled) {
      return () => {
        cancelled = true;
      };
    }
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
  }, [useCases, enabled, clearNotice]);

  const runAction = useCallback(
    async (
      action: () => Promise<KhataSnapshot>,
      successMsg?: string,
      onSuccess?: (next: KhataSnapshot) => void
    ) => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setBusy(true);
      setError(null);
      const currentUseCases = activeUseCasesRef.current;
      try {
        const next = await action();
        if (activeUseCasesRef.current !== currentUseCases) return false;
        setSnapshot(next);
        if (successMsg) showNotice(successMsg);
        onSuccess?.(next);
        return true;
      } catch (e) {
        if (activeUseCasesRef.current === currentUseCases) {
          setError(e instanceof Error ? e.message : 'Unexpected error');
        }
        return false;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [showNotice]
  );

  // Home dashboard shows TODAY's numbers.
  const todaySummary = useMemo(
    () => (snapshot ? computeDashboardSummary(snapshot, 'today') : null),
    [snapshot, dayKey]
  );

  const actions = useMemo(
    () => ({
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
      returnSale: (input: ReturnSaleInput) =>
        runAction(() => useCases.returnSale(input), 'Return processed & stock/wallet updated.'),
      recordPurchase: (input: RecordPurchaseInput) =>
        runAction(() => useCases.recordPurchase(input), 'Purchase saved & stock updated.'),
      recordBulkPurchase: (input: RecordBulkPurchaseInput) =>
        runAction(
          () => useCases.recordBulkPurchase(input),
          `Saved ${input.items.length} purchase item(s) & updated stock.`
        ),
      voidPurchase: (purchaseId: string) =>
        runAction(() => useCases.voidPurchase(purchaseId), 'Purchase undone & stock reversed.'),
      addProduct: (input: AddProductInput) =>
        runAction(() => useCases.addProduct(input), 'Product added.'),
      updateProduct: (input: UpdateProductInput) =>
        runAction(() => useCases.updateProduct(input), 'Product updated.'),
      deleteProduct: (productId: string) =>
        runAction(() => useCases.deleteProduct(productId), 'Moved product to Recycle Bin.'),
      restockProduct: (input: RestockInput) =>
        runAction(() => useCases.restockProduct(input), `Stock +${input.addedQty} added.`),
      adjustStock: (input: AdjustStockInput) =>
        runAction(() => useCases.adjustStock(input), 'Stock adjustment logged.'),
      restockAllLow: () =>
        runAction(() => useCases.restockAllLow(), 'All low-stock items restocked.'),
      addNote: (input: AddNoteInput) =>
        runAction(() => useCases.addNote(input), 'Note saved.'),
      toggleNote: (noteId: string) =>
        runAction(() => useCases.toggleNote(noteId)),
      deleteNote: (noteId: string) =>
        runAction(() => useCases.deleteNote(noteId), 'Note deleted.'),
      collectDue: (input: CollectDueInput) =>
        runAction(() => useCases.collectDue(input), 'Due balance updated.', (next) => {
          const payment = next.duePayments[0];
          if (!payment) return;
          const needle = payment.partyName.trim().toLowerCase();
          const remainingAfter =
            next.dues.find(
              (d) => d.type === payment.type && d.partyName.trim().toLowerCase() === needle
            )?.amount ?? 0;
          const phone =
            payment.phone ||
            next.contacts.find(
              (c) => c.type === payment.type && c.name.trim().toLowerCase() === needle
            )?.phone ||
            next.dues.find(
              (d) => d.type === payment.type && d.partyName.trim().toLowerCase() === needle
            )?.phone ||
            '';
          setLastDuePayment({ payment, remainingAfter, phone });
        }),
      addManualDue: (input: AddManualDueInput) =>
        runAction(() => useCases.addManualDue(input), 'Due entry added.'),
      addExpense: (input: AddExpenseInput) =>
        runAction(() => useCases.addExpense(input), 'Expense added.'),
      updateExpense: (input: UpdateExpenseInput) =>
        runAction(() => useCases.updateExpense(input), 'Expense updated.'),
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
      transferWallet: (input: TransferWalletInput) =>
        runAction(() => useCases.transferWallet(input), 'Wallet transfer recorded.'),
      createEmiPlan: (input: CreateEmiInput) =>
        runAction(() => useCases.createEmiPlan(input), 'EMI plan created.'),
      updateEmiPlan: (input: UpdateEmiInput) =>
        runAction(() => useCases.updateEmiPlan(input), 'EMI plan updated.'),
      deleteEmiPlan: (planId: string) =>
        runAction(() => useCases.deleteEmiPlan(planId), 'EMI plan deleted.'),
      payEmiInstallment: (planId: string, paymentMethod?: PaymentMethod, customAmount?: number) =>
        runAction(
          () => useCases.payEmiInstallment(planId, paymentMethod, customAmount),
          'EMI payment recorded.'
        ),
      holdCart: (input: HoldCartInput) =>
        runAction(() => useCases.holdCart(input), 'Bill put on hold.'),
      deleteHeldCart: (cartId: string) =>
        runAction(() => useCases.deleteHeldCart(cartId)),
      createQuotation: (input: CreateQuotationInput) =>
        runAction(() => useCases.createQuotation(input), 'Quotation saved.', (next) =>
          setLastQuotation(next.quotations?.[0] ?? null)
        ),
      convertQuotationToSale: (input: ConvertQuotationInput) =>
        runAction(() => useCases.convertQuotationToSale(input), 'Quotation converted to sale!', (next) =>
          setLastSale(next.sales[0] ?? null)
        ),
      cancelQuotation: (quotationId: string) =>
        runAction(() => useCases.cancelQuotation(quotationId), 'Quotation cancelled.'),
      deleteQuotation: (quotationId: string) =>
        runAction(() => useCases.deleteQuotation(quotationId), 'Quotation deleted.'),
      addStaff: (input: AddStaffInput) =>
        runAction(() => useCases.addStaff(input), 'Staff member added.'),
      updateStaff: (input: UpdateStaffInput) =>
        runAction(() => useCases.updateStaff(input), 'Staff member updated.'),
      deleteStaff: (staffId: string) =>
        runAction(() => useCases.deleteStaff(staffId), 'Staff member removed.'),
      setOwnerPin: (pin: string) =>
        runAction(() => useCases.setOwnerPin(pin), 'Owner PIN updated.'),
      toggleStaffAttendance: (staffId: string) =>
        runAction(() => useCases.toggleStaffAttendance(staffId), 'Attendance updated.'),
      payStaffSalary: (staffId: string, paymentMethod?: PaymentMethod) =>
        runAction(() => useCases.payStaffSalary(staffId, paymentMethod), 'Salary paid & logged in Expense Book.'),
      addContact: (input: AddContactInput) =>
        runAction(() => useCases.addContact(input), 'Contact saved.'),
      updateContact: (input: UpdateContactInput) =>
        runAction(() => useCases.updateContact(input), 'Contact updated.'),
      deleteContact: (contactId: string) =>
        runAction(() => useCases.deleteContact(contactId), 'Contact deleted.'),
      updateShop: (input: UpdateShopInput) =>
        runAction(() => useCases.updateShop(input), 'Shop profile saved.'),
      exportBackup: () => useCases.exportBackup(),
      importBackup: (json: string) =>
        runAction(() => useCases.importBackup(json), 'Backup restored.'),
    }),
    [useCases, runAction]
  );

  return {
    snapshot,
    todaySummary,
    dayKey,
    busy,
    error,
    notice,
    lastSale,
    lastQuotation,
    lastDuePayment,
    clearError,
    clearNotice,
    dismissReceipt,
    dismissQuotation,
    dismissDueReceipt,
    showNotice,
    showError,
    ...actions,
  };
}
