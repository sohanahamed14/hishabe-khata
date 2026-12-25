import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { ConvertQuotationInput } from '../../application/useCases';
import {
  buildQuotationText,
  formatDate,
  formatTaka,
  roundMoney,
} from '../../domain/calculations';
import type {
  Contact,
  Due,
  PaymentMethod,
  PaymentSplit,
  Quotation,
  QuotationStatus,
  ShopProfile,
  StaffRole,
} from '../../domain/types';
import { ContactPicker } from '../components/ContactPicker';
import { MethodChips } from '../components/MethodChips';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  SectionHeader,
  SegmentedControl,
  SheetModal,
} from '../components/ui';
import { confirmAction, openWhatsApp, parseNumberInput, shareText } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { radius, tabularNums, useThemedStyles, type Palette } from '../theme';

interface Props {
  lang: Lang;
  shop: ShopProfile;
  quotations: Quotation[];
  contacts: Contact[];
  dues: Due[];
  activeRole?: StaffRole;
  busy?: boolean;
  onConvertToSale: (input: ConvertQuotationInput) => Promise<boolean>;
  onCancel: (quotationId: string) => Promise<boolean>;
  onDelete: (quotationId: string) => Promise<boolean>;
  onError: (msg: string) => void;
}

const createStyles = (c: Palette) => ({
  container: { padding: 14, gap: 10, paddingBottom: 108 },
  flex: { flex: 1 },
  row: { flexDirection: 'row' as const, gap: 8, alignItems: 'center' as const },
  topRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'flex-start' as const, gap: 8 },
  title: { fontSize: 14, fontWeight: '800' as const, color: c.ink },
  meta: { fontSize: 11, color: c.muted, marginTop: 2 },
  amount: { fontSize: 17, fontWeight: '900' as const, color: c.ink, ...tabularNums },
  amountCol: { alignItems: 'flex-end' as const, gap: 4 },
  itemSummary: {
    backgroundColor: c.surfaceAlt,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: c.border,
    gap: 2,
  },
  itemLine: { fontSize: 12, color: c.inkMuted, fontWeight: '600' as const },
  waBtn: {
    flex: 1.2,
    paddingVertical: 9,
    borderRadius: radius.sm,
    backgroundColor: c.successSoft,
    borderWidth: 1,
    borderColor: c.success,
    alignItems: 'center' as const,
  },
  waText: { color: c.success, fontWeight: '900' as const, fontSize: 12 },
  splitToggle: {
    alignSelf: 'flex-start' as const,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.surfaceAlt,
  },
  splitToggleActive: { backgroundColor: c.chipActiveBg, borderColor: c.chipActiveBg },
  splitToggleText: { fontSize: 11, fontWeight: '800' as const, color: c.inkMuted },
  splitToggleTextActive: { color: c.chipActiveFg },
  summaryBar: {
    backgroundColor: c.surfaceAlt,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: c.border,
    padding: 12,
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
  },
  summaryLabel: { fontSize: 12, fontWeight: '700' as const, color: c.muted },
  summaryVal: { fontSize: 18, fontWeight: '900' as const, color: c.success, ...tabularNums },
  label: { fontSize: 12, fontWeight: '700' as const, color: c.inkMuted },
});

export function QuotesScreen({
  lang,
  shop,
  quotations,
  contacts,
  dues,
  activeRole = 'owner',
  busy = false,
  onConvertToSale,
  onCancel,
  onDelete,
  onError,
}: Props) {
  const t = copy[lang];
  const styles = useThemedStyles(createStyles);
  const isSalesOnly = activeRole === 'sales';
  const [filter, setFilter] = useState<QuotationStatus>('open');

  // Convert modal state
  const [converting, setConverting] = useState<Quotation | null>(null);
  const [paidInput, setPaidInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [secondMethod, setSecondMethod] = useState<PaymentMethod>('bkash');
  const [secondAmtInput, setSecondAmtInput] = useState('');
  const [convertCustomer, setConvertCustomer] = useState('');
  const [convertPhone, setConvertPhone] = useState('');

  const filtered = useMemo(
    () => quotations.filter((q) => q.status === filter),
    [quotations, filter]
  );

  const openConvert = (quote: Quotation) => {
    setConverting(quote);
    setPaidInput(String(quote.totalAmount));
    setMethod('cash');
    setSplitEnabled(false);
    setSecondMethod('bkash');
    setSecondAmtInput('');
    setConvertCustomer(quote.customerName ?? '');
    setConvertPhone(quote.customerPhone ?? '');
  };

  const handleToggleSplit = () => {
    setSplitEnabled((prev) => {
      const next = !prev;
      if (next && secondMethod === method) {
        setSecondMethod(method === 'cash' ? 'bkash' : 'cash');
      }
      return next;
    });
  };

  const submitConvert = async () => {
    if (!converting) return;
    const total = converting.totalAmount;
    const primaryVal =
      paidInput.trim() === ''
        ? splitEnabled && secondAmtInput.trim() !== ''
          ? 0
          : total
        : parseNumberInput(paidInput);
    if (!Number.isFinite(primaryVal) || primaryVal < 0) {
      onError('Enter a valid paid amount.');
      return;
    }

    let paymentSplits: PaymentSplit[] | undefined;
    let totalPaid = roundMoney(primaryVal);
    if (splitEnabled && secondAmtInput.trim() !== '') {
      const secondVal = parseNumberInput(secondAmtInput);
      if (!Number.isFinite(secondVal) || secondVal <= 0) {
        onError('Enter a valid 2nd wallet amount.');
        return;
      }
      if (secondMethod === method) {
        onError('Pick a different 2nd wallet.');
        return;
      }
      const list: PaymentSplit[] = [];
      if (primaryVal > 0) list.push({ method, amount: roundMoney(primaryVal) });
      list.push({ method: secondMethod, amount: roundMoney(secondVal) });
      paymentSplits = list;
      totalPaid = roundMoney(list.reduce((s, sp) => s + sp.amount, 0));
    }

    if (totalPaid > total) {
      onError(`Total paid (${formatTaka(totalPaid)}) cannot exceed quote total (${formatTaka(total)}).`);
      return;
    }

    const ok = await onConvertToSale({
      quotationId: converting.id,
      paidAmount: totalPaid,
      paymentMethod: method,
      paymentSplits,
      customerName: convertCustomer.trim() || undefined,
      customerPhone: convertPhone.trim() || undefined,
    });
    if (ok) setConverting(null);
  };

  const confirmCancel = (quote: Quotation) => {
    confirmAction(
      'Cancel Quotation?',
      `Mark quote #${quote.id.slice(-6).toUpperCase()} (${formatTaka(quote.totalAmount)}) as cancelled?`,
      () => onCancel(quote.id),
      { confirmLabel: 'Cancel Quote', cancelLabel: t.close, destructive: true }
    );
  };

  const confirmDelete = (quote: Quotation) => {
    confirmAction(
      'Delete Quotation?',
      `Permanently remove quote #${quote.id.slice(-6).toUpperCase()}?`,
      () => onDelete(quote.id),
      { confirmLabel: t.delete, cancelLabel: t.cancel, destructive: true }
    );
  };

  const duePreview = useMemo(() => {
    if (!converting) return 0;
    const p =
      paidInput.trim() === ''
        ? splitEnabled && secondAmtInput.trim() !== ''
          ? 0
          : converting.totalAmount
        : parseNumberInput(paidInput);
    const s = splitEnabled && secondAmtInput.trim() !== '' ? parseNumberInput(secondAmtInput) : 0;
    const sum = (Number.isFinite(p) ? p : 0) + (Number.isFinite(s) ? s : 0);
    return Math.max(0, roundMoney(converting.totalAmount - sum));
  }, [converting, paidInput, splitEnabled, secondAmtInput]);

  const creditAlert = useMemo(() => {
    if (!converting || duePreview <= 0) return null;
    const cname = (convertCustomer.trim() || converting.customerName?.trim() || '').toLowerCase();
    if (!cname) return null;
    const ct = contacts.find(
      (x) => x.type === 'customer' && x.name.trim().toLowerCase() === cname
    );
    if (!ct?.creditLimit || ct.creditLimit <= 0) return null;
    const existingDue =
      dues.find((d) => d.type === 'customer' && d.partyName.trim().toLowerCase() === cname)
        ?.amount ?? 0;
    const projected = roundMoney(existingDue + duePreview);
    if (projected <= ct.creditLimit) return null;
    return { limit: ct.creditLimit, projected };
  }, [converting, duePreview, convertCustomer, contacts, dues]);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <SectionHeader title={t.quotesTitle} count={filtered.length} />

      <SegmentedControl<QuotationStatus>
        value={filter}
        onChange={setFilter}
        options={[
          { key: 'open', label: lang === 'en' ? 'Open' : 'খোলা' },
          { key: 'converted', label: lang === 'en' ? 'Converted' : 'বিক্রি হয়েছে' },
          { key: 'cancelled', label: lang === 'en' ? 'Cancelled' : 'বাতিল' },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon="📄"
          title={t.noQuotesYet}
          subtitle="Build a cart in Sell (POS) and tap Save Quote to create a price estimate."
        />
      ) : (
        filtered.map((q) => {
          const text = buildQuotationText(q, shop, lang);
          const tone =
            q.status === 'converted' ? 'success' : q.status === 'cancelled' ? 'danger' : 'info';
          return (
            <Card key={q.id}>
              <View style={styles.topRow}>
                <View style={styles.flex}>
                  <Text style={styles.title} numberOfLines={1}>
                    #{q.id.slice(-6).toUpperCase()} • {q.customerName || 'Walk-in Customer'}
                  </Text>
                  <Text style={styles.meta}>
                    {formatDate(q.createdAt)}
                    {q.validUntil ? ` • Valid: ${q.validUntil}` : ''}
                    {q.customerPhone ? ` • ${q.customerPhone}` : ''}
                  </Text>
                </View>
                <View style={styles.amountCol}>
                  <Text style={styles.amount}>{formatTaka(q.totalAmount)}</Text>
                  <Badge label={q.status.toUpperCase()} tone={tone} />
                </View>
              </View>

              <View style={styles.itemSummary}>
                {q.items.slice(0, 4).map((it) => (
                  <Text key={it.productId} style={styles.itemLine} numberOfLines={1}>
                    • {it.productName} × {it.quantity}
                    {it.unit ? ` ${it.unit}` : ''} — {formatTaka(it.quantity * it.unitPrice)}
                  </Text>
                ))}
                {q.items.length > 4 && (
                  <Text style={styles.meta}>+{q.items.length - 4} more item(s)</Text>
                )}
              </View>

              <View style={styles.row}>
                <Button
                  style={styles.flex}
                  label="Share"
                  tone="soft"
                  compact
                  onPress={() => void shareText(text, onError)}
                />
                {q.customerPhone ? (
                  <Pressable
                    style={styles.waBtn}
                    onPress={() => void openWhatsApp(q.customerPhone!, text, onError)}
                  >
                    <Text style={styles.waText}>WhatsApp</Text>
                  </Pressable>
                ) : null}
              </View>

              {q.status === 'open' && (
                <View style={styles.row}>
                  <Button
                    style={styles.flex}
                    label={t.convertToSale}
                    tone="primary"
                    compact
                    disabled={busy}
                    onPress={() => openConvert(q)}
                  />
                  <Button
                    label={t.cancel}
                    tone="danger"
                    compact
                    disabled={busy}
                    onPress={() => confirmCancel(q)}
                  />
                </View>
              )}

              {q.status !== 'open' && !isSalesOnly && (
                <Button
                  label={t.delete}
                  tone="danger"
                  compact
                  disabled={busy}
                  onPress={() => confirmDelete(q)}
                />
              )}
            </Card>
          );
        })
      )}

      <SheetModal
        visible={converting !== null}
        title={converting ? `${t.convertToSale} #${converting.id.slice(-6).toUpperCase()}` : t.convertToSale}
        onClose={() => setConverting(null)}
      >
        {converting && (
          <>
            <View style={styles.summaryBar}>
              <Text style={styles.summaryLabel}>Quoted Total</Text>
              <Text style={styles.summaryVal}>{formatTaka(converting.totalAmount)}</Text>
            </View>
            <Text style={styles.label}>Primary Wallet & Amount</Text>
            <MethodChips
              value={method}
              onChange={(m) => {
                setMethod(m);
                if (secondMethod === m) setSecondMethod(m === 'cash' ? 'bkash' : 'cash');
              }}
            />
            <Input
              placeholder={`Paid Amount (৳${converting.totalAmount})`}
              keyboardType="numeric"
              value={paidInput}
              onChangeText={setPaidInput}
            />
            <Pressable
              style={[styles.splitToggle, splitEnabled && styles.splitToggleActive]}
              onPress={handleToggleSplit}
            >
              <Text style={[styles.splitToggleText, splitEnabled && styles.splitToggleTextActive]}>
                {splitEnabled ? `✓ ${t.splitPayment}` : `+ ${t.splitPayment}`}
              </Text>
            </Pressable>
            {splitEnabled && (
              <>
                <Text style={styles.label}>{t.secondWallet}</Text>
                <MethodChips value={secondMethod} exclude={method} onChange={setSecondMethod} />
                <Input
                  placeholder={t.secondAmount}
                  keyboardType="numeric"
                  value={secondAmtInput}
                  onChangeText={setSecondAmtInput}
                />
              </>
            )}
            {duePreview > 0 && (
              <Badge
                label={`${formatTaka(duePreview)} will be added to Due Book`}
                tone="danger"
              />
            )}
            {duePreview > 0 && !converting.customerName && (
              <>
                <ContactPicker
                  contacts={contacts}
                  type="customer"
                  value={convertCustomer}
                  placeholder="Customer Name (required for due)"
                  onChangeText={setConvertCustomer}
                  onSelect={(ct) => {
                    setConvertCustomer(ct.name);
                    setConvertPhone(ct.phone);
                  }}
                />
                <Input
                  placeholder="Customer Phone (opt)"
                  keyboardType="phone-pad"
                  value={convertPhone}
                  onChangeText={setConvertPhone}
                />
              </>
            )}
            {creditAlert && (
              <Badge
                label={`${t.overLimit}: ${formatTaka(creditAlert.projected)} / ${formatTaka(creditAlert.limit)}`}
                tone="danger"
              />
            )}
            <Button
              label={busy ? t.loading : t.confirmSale}
              disabled={busy}
              onPress={() => void submitConvert()}
            />
          </>
        )}
      </SheetModal>
    </ScrollView>
  );
}
