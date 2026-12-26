import React, { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { ReturnSaleInput } from '../../application/useCases';
import {
  buildReceiptText,
  computeReturnSummary,
  describeSale,
  formatDate,
  formatTaka,
  getSaleReturnedQtyByProduct,
  roundMoney,
  roundQty,
} from '../../domain/calculations';
import type { KhataSnapshot, PaymentMethod, Sale } from '../../domain/types';
import { MethodChips } from '../components/MethodChips';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadMoreButton,
  SearchBar,
  SectionHeader,
  SegmentedControl,
  SheetModal,
} from '../components/ui';
import { confirmAction, openWhatsApp, parseNumberInput, shareText } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { radius, shadows, tabularNums, useThemedStyles, type Palette } from '../theme';

type SaleFilter = 'all' | 'paid' | 'due' | 'returned' | 'voided';
const PAGE_SIZE = 25;

interface Props {
  lang: Lang;
  snapshot: KhataSnapshot;
  canVoid?: boolean;
  busy?: boolean;
  onVoid: (saleId: string) => Promise<boolean>;
  onReturnSale: (input: ReturnSaleInput) => Promise<boolean>;
  onRepeatSale?: (sale: Sale) => void;
  onError: (msg: string) => void;
}

const createStyles = (c: Palette, isDark: boolean) => ({
  container: { padding: 14, gap: 10, paddingBottom: 108 },
  flex: { flex: 1 },
  cardVoided: { opacity: 0.6 },
  top: { flexDirection: 'row' as const, gap: 8, alignItems: 'center' as const },
  title: { fontSize: 14, fontWeight: '800' as const, color: c.ink },
  meta: { fontSize: 11, color: c.muted, marginTop: 2 },
  strike: { textDecorationLine: 'line-through' as const },
  amountCol: { alignItems: 'flex-end' as const, gap: 3 },
  amount: { fontSize: 15, fontWeight: '900' as const, color: c.ink, ...tabularNums },
  actions: { flexDirection: 'row' as const, gap: 6 },
  hint: { fontSize: 12, color: c.muted },
  label: { fontSize: 12, fontWeight: '700' as const, color: c.inkMuted },
  retRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  retTitle: { fontSize: 13, fontWeight: '800' as const, color: c.ink },
  retQtyInput: { width: 76, textAlign: 'center' as const },
  refundSummary: {
    backgroundColor: c.surfaceAlt,
    borderRadius: radius.sm,
    padding: 12,
    borderWidth: 1,
    borderColor: c.border,
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    ...(isDark ? {} : shadows.sm),
  },
  refundLabel: { fontSize: 13, fontWeight: '700' as const, color: c.inkMuted },
  refundVal: { fontSize: 18, fontWeight: '900' as const, color: c.blue, ...tabularNums },
  detailBox: {
    backgroundColor: c.surfaceAlt,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: c.border,
    padding: 12,
    gap: 6,
  },
  detailLine: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  detailItemText: { flex: 1, fontSize: 13, color: c.ink, fontWeight: '600' as const },
  detailAmt: { fontSize: 13, color: c.ink, fontWeight: '800' as const, ...tabularNums },
  detailTotal: { fontSize: 15, color: c.success, fontWeight: '900' as const, ...tabularNums },
  detailSectionTitle: { fontSize: 11, fontWeight: '800' as const, color: c.muted, letterSpacing: 0.4, marginTop: 4 },
  divider: { height: 1, backgroundColor: c.border, marginVertical: 2 },
});

const SaleHistoryRow = memo(function SaleHistoryRow({
  sale,
  returnedTotal,
  netDue,
  fullyReturned,
  canVoid,
  returnLabel,
  voidLabel,
  fullyReturnedLabel,
  onShare,
  onReturn,
  onVoid,
  onInspect,
}: {
  sale: Sale;
  returnedTotal: number;
  netDue: number;
  fullyReturned: boolean;
  canVoid: boolean;
  returnLabel: string;
  voidLabel: string;
  fullyReturnedLabel: string;
  onShare: (sale: Sale) => void;
  onReturn: (sale: Sale) => void;
  onVoid: (sale: Sale) => void;
  onInspect: (sale: Sale) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const methodTag =
    sale.paymentSplits && sale.paymentSplits.length > 1
      ? sale.paymentSplits.map((sp) => sp.method.toUpperCase()).join('+')
      : sale.paymentMethod.toUpperCase();

  return (
    <Card style={sale.voided ? styles.cardVoided : undefined}>
      <Pressable style={styles.top} onPress={() => onInspect(sale)}>
        <View style={styles.flex}>
          <Text style={[styles.title, sale.voided && styles.strike]} numberOfLines={1}>
            {describeSale(sale)}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            #{sale.id.slice(-6).toUpperCase()} • {formatDate(sale.createdAt)} • {methodTag}
            {sale.customerName ? ` • ${sale.customerName}` : ''}
          </Text>
        </View>
        <View style={styles.amountCol}>
          <Text style={[styles.amount, sale.voided && styles.strike]}>
            {formatTaka(sale.totalAmount)}
          </Text>
          {sale.voided ? (
            <Badge label="VOIDED" tone="danger" />
          ) : fullyReturned ? (
            <Badge label={fullyReturnedLabel} tone="purple" />
          ) : returnedTotal > 0 ? (
            <Badge label={`RET -${formatTaka(returnedTotal)}`} tone="purple" />
          ) : netDue > 0 ? (
            <Badge label={`DUE ${formatTaka(netDue)}`} tone="warning" />
          ) : (
            <Badge label="PAID" tone="success" />
          )}
        </View>
      </Pressable>

      <View style={styles.actions}>
        <Button style={styles.flex} label="Receipt" tone="soft" compact onPress={() => onShare(sale)} />
        {canVoid && !sale.voided && (
          <>
            {!fullyReturned && (
              <Button
                style={styles.flex}
                label={returnLabel}
                tone="info"
                compact
                onPress={() => onReturn(sale)}
              />
            )}
            <Button
              style={styles.flex}
              label={voidLabel}
              tone="danger"
              compact
              onPress={() => onVoid(sale)}
            />
          </>
        )}
      </View>
    </Card>
  );
});

export function SalesHistoryScreen({
  lang,
  snapshot,
  canVoid = true,
  busy = false,
  onVoid,
  onReturnSale,
  onRepeatSale,
  onError,
}: Props) {
  const t = copy[lang];
  const styles = useThemedStyles(createStyles);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SaleFilter>('all');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const [detailSale, setDetailSale] = useState<Sale | null>(null);
  const [returningSale, setReturningSale] = useState<Sale | null>(null);
  const [returnQtyMap, setReturnQtyMap] = useState<Record<string, string>>({});
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('cash');
  const [returnReason, setReturnReason] = useState('');

  const returnStatsBySale = useMemo(() => {
    const map = new Map<string, { total: number; dueReduced: number; qtyByProd: Map<string, number> }>();
    for (const r of snapshot.saleReturns ?? []) {
      const entry = map.get(r.saleId) ?? { total: 0, dueReduced: 0, qtyByProd: new Map<string, number>() };
      entry.total = roundMoney(entry.total + r.returnSubtotal);
      entry.dueReduced = roundMoney(entry.dueReduced + r.dueReduced);
      for (const it of r.items) {
        entry.qtyByProd.set(it.productId, roundQty((entry.qtyByProd.get(it.productId) ?? 0) + it.quantity));
      }
      map.set(r.saleId, entry);
    }
    return map;
  }, [snapshot.saleReturns]);

  const isFullyReturned = useCallback(
    (sale: Sale) => {
      const stats = returnStatsBySale.get(sale.id);
      if (!stats) return false;
      if (stats.total >= sale.totalAmount) return true;
      return sale.items.every((it) => (stats.qtyByProd.get(it.productId) ?? 0) >= it.quantity);
    },
    [returnStatsBySale]
  );

  const needle = query.trim().toLowerCase();
  const filteredSales = useMemo(
    () =>
      snapshot.sales.filter((s) => {
        const stats = returnStatsBySale.get(s.id);
        const retTotal = s.voided ? 0 : (stats?.total ?? 0);
        const netDue = Math.max(0, roundMoney(s.dueAmount - (stats?.dueReduced ?? 0)));
        if (filter === 'paid' && (s.voided || netDue > 0 || retTotal > 0)) return false;
        if (filter === 'due' && (s.voided || netDue <= 0)) return false;
        if (filter === 'returned' && (s.voided || retTotal <= 0)) return false;
        if (filter === 'voided' && !s.voided) return false;
        if (!needle) return true;
        return (
          s.id.toLowerCase().includes(needle) ||
          (s.customerName?.toLowerCase().includes(needle) ?? false) ||
          s.items.some((i) => i.productName.toLowerCase().includes(needle))
        );
      }),
    [snapshot.sales, returnStatsBySale, filter, needle]
  );

  const visible = filteredSales.slice(0, limit);

  const openReturnModal = useCallback(
    (sale: Sale) => {
      const returned = getSaleReturnedQtyByProduct(snapshot, sale.id);
      const initial: Record<string, string> = {};
      for (const item of sale.items) {
        const rem = Math.max(0, roundQty(item.quantity - (returned.get(item.productId) ?? 0)));
        initial[item.productId] = rem > 0 ? String(rem) : '0';
      }
      setReturnQtyMap(initial);
      setRefundMethod(sale.paymentMethod);
      setReturnReason('');
      setReturningSale(sale);
    },
    [snapshot]
  );

  const confirmVoid = useCallback(
    (sale: Sale) => {
      confirmAction(
        'Void this sale?',
        `${describeSale(sale)} — ${formatTaka(sale.totalAmount)}\nRemaining stock will be restored and remaining due reduced.`,
        () => onVoid(sale.id),
        { confirmLabel: t.voidSale, cancelLabel: t.cancel, destructive: true }
      );
    },
    [t.cancel, t.voidSale, onVoid]
  );

  const handleShareReceipt = useCallback(
    (s: Sale) => void shareText(buildReceiptText(s, snapshot.shop, lang), onError),
    [snapshot.shop, lang, onError]
  );

  const submitReturn = async () => {
    if (!returningSale) return;
    const lines: { productId: string; quantity: number }[] = [];
    for (const item of returningSale.items) {
      const raw = (returnQtyMap[item.productId] ?? '').trim();
      if (!raw || raw === '0') continue;
      const qty = parseNumberInput(raw);
      if (!Number.isFinite(qty) || qty < 0) {
        onError(`Enter a valid return quantity for ${item.productName}.`);
        return;
      }
      if (qty > 0) lines.push({ productId: item.productId, quantity: qty });
    }
    if (lines.length === 0) {
      onError('Enter at least one quantity to return.');
      return;
    }
    const ok = await onReturnSale({
      saleId: returningSale.id,
      items: lines,
      paymentMethod: refundMethod,
      reason: returnReason,
    });
    if (ok) setReturningSale(null);
  };

  const alreadyReturnedForModal = useMemo(
    () => (returningSale ? getSaleReturnedQtyByProduct(snapshot, returningSale.id) : new Map()),
    [returningSale, snapshot]
  );

  const previewRefund = useMemo(() => {
    if (!returningSale) return 0;
    const priorReturns = (snapshot.saleReturns ?? []).filter((r) => r.saleId === returningSale.id);
    const selectedItems = returningSale.items
      .map((item) => {
        const q = parseNumberInput(returnQtyMap[item.productId] ?? '');
        if (!Number.isFinite(q) || q <= 0) return null;
        return { productId: item.productId, quantity: roundQty(q), unitPrice: item.unitPrice };
      })
      .filter((x): x is { productId: string; quantity: number; unitPrice: number } => x !== null);
    if (selectedItems.length === 0) return 0;
    return computeReturnSummary(returningSale, priorReturns, selectedItems).returnSubtotal;
  }, [returningSale, returnQtyMap, snapshot.saleReturns]);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <SectionHeader title={t.salesHistory} count={filteredSales.length} />
      <SearchBar
        placeholder="Search invoice, item, or customer…"
        value={query}
        onChangeText={(txt) => {
          setQuery(txt);
          setLimit(PAGE_SIZE);
        }}
      />

      <SegmentedControl<SaleFilter>
        value={filter}
        onChange={(f) => {
          setFilter(f);
          setLimit(PAGE_SIZE);
        }}
        options={[
          { key: 'all', label: 'All' },
          { key: 'paid', label: 'Paid' },
          { key: 'due', label: 'Due' },
          { key: 'returned', label: 'Ret' },
          { key: 'voided', label: 'Void' },
        ]}
      />

      {visible.length === 0 ? (
        <EmptyState icon="≡" title="No matching sales" subtitle="Try changing filter or search term." />
      ) : (
        <>
          {visible.map((sale) => {
            const stats = returnStatsBySale.get(sale.id);
            const retTotal = sale.voided ? 0 : (stats?.total ?? 0);
            const netDue = Math.max(0, roundMoney(sale.dueAmount - (stats?.dueReduced ?? 0)));
            return (
              <SaleHistoryRow
                key={sale.id}
                sale={sale}
                returnedTotal={retTotal}
                netDue={netDue}
                fullyReturned={!sale.voided && isFullyReturned(sale)}
                canVoid={canVoid}
                returnLabel={t.returnSale}
                voidLabel={t.voidSale}
                fullyReturnedLabel={t.fullyReturned}
                onShare={handleShareReceipt}
                onReturn={openReturnModal}
                onVoid={confirmVoid}
                onInspect={setDetailSale}
              />
            );
          })}
          <LoadMoreButton
            shown={visible.length}
            total={filteredSales.length}
            onPress={() => setLimit((prev) => prev + PAGE_SIZE)}
          />
        </>
      )}

      <SheetModal
        visible={Boolean(detailSale)}
        title={detailSale ? `${t.invoiceDetails} #${detailSale.id.slice(-6).toUpperCase()}` : t.invoiceDetails}
        onClose={() => setDetailSale(null)}
      >
        {detailSale && (() => {
          const stats = returnStatsBySale.get(detailSale.id);
          const linkedReturns = (snapshot.saleReturns ?? []).filter((r) => r.saleId === detailSale.id);
          const netDue = Math.max(0, roundMoney(detailSale.dueAmount - (stats?.dueReduced ?? 0)));
          const receipt = buildReceiptText(detailSale, snapshot.shop, lang);
          const canRepeat =
            Boolean(onRepeatSale) &&
            !detailSale.voided &&
            detailSale.items.some((it) => it.productId !== 'quick_tally');
          const splitLabel =
            detailSale.paymentSplits && detailSale.paymentSplits.length > 1
              ? detailSale.paymentSplits
                  .map((sp) => `${sp.method.toUpperCase()} ${formatTaka(sp.amount)}`)
                  .join(' + ')
              : detailSale.paymentMethod.toUpperCase();

          return (
            <>
              <View style={styles.detailLine}>
                <Text style={styles.meta}>
                  {formatDate(detailSale.createdAt)}
                  {detailSale.customerName ? ` • ${detailSale.customerName}` : ' • Walk-in'}
                  {detailSale.customerPhone ? ` (${detailSale.customerPhone})` : ''}
                </Text>
                {detailSale.voided ? (
                  <Badge label="VOIDED" tone="danger" />
                ) : isFullyReturned(detailSale) ? (
                  <Badge label={t.fullyReturned} tone="purple" />
                ) : (stats?.total ?? 0) > 0 ? (
                  <Badge label={`RET -${formatTaka(stats!.total)}`} tone="purple" />
                ) : netDue > 0 ? (
                  <Badge label={`DUE ${formatTaka(netDue)}`} tone="warning" />
                ) : (
                  <Badge label="PAID" tone="success" />
                )}
              </View>

              <View style={styles.detailBox}>
                {detailSale.items.map((it, idx) => (
                  <View key={`${it.productId}_${idx}`} style={styles.detailLine}>
                    <Text style={styles.detailItemText} numberOfLines={1}>
                      {it.productName} ({it.quantity}
                      {it.unit ? ` ${it.unit}` : ''} × {formatTaka(it.unitPrice)})
                    </Text>
                    <Text style={styles.detailAmt}>{formatTaka(roundMoney(it.quantity * it.unitPrice))}</Text>
                  </View>
                ))}
                <View style={styles.divider} />
                <View style={styles.detailLine}>
                  <Text style={styles.meta}>Subtotal</Text>
                  <Text style={styles.detailAmt}>{formatTaka(detailSale.subtotal)}</Text>
                </View>
                {detailSale.discount > 0 && (
                  <View style={styles.detailLine}>
                    <Text style={styles.meta}>Discount</Text>
                    <Text style={styles.detailAmt}>-{formatTaka(detailSale.discount)}</Text>
                  </View>
                )}
                {detailSale.taxAmount && detailSale.taxAmount > 0 ? (
                  <View style={styles.detailLine}>
                    <Text style={styles.meta}>VAT/Tax ({detailSale.taxPercent ?? 0}%)</Text>
                    <Text style={styles.detailAmt}>+{formatTaka(detailSale.taxAmount)}</Text>
                  </View>
                ) : null}
                <View style={styles.detailLine}>
                  <Text style={styles.title}>Total</Text>
                  <Text style={styles.detailTotal}>{formatTaka(detailSale.totalAmount)}</Text>
                </View>
                <View style={styles.detailLine}>
                  <Text style={styles.meta}>Paid ({splitLabel})</Text>
                  <Text style={styles.detailAmt}>{formatTaka(detailSale.paidAmount)}</Text>
                </View>
                {netDue > 0 && (
                  <View style={styles.detailLine}>
                    <Text style={styles.meta}>Net Due</Text>
                    <Text style={styles.detailAmt}>{formatTaka(netDue)}</Text>
                  </View>
                )}
              </View>

              {linkedReturns.length > 0 && (
                <>
                  <Text style={styles.detailSectionTitle}>
                    RETURNS ({linkedReturns.length})
                  </Text>
                  <View style={styles.detailBox}>
                    {linkedReturns.map((r) => (
                      <View key={r.id} style={styles.detailLine}>
                        <Text style={styles.detailItemText} numberOfLines={1}>
                          {formatDate(r.createdAt)} • {r.items.map((x) => `${x.productName} ×${x.quantity}`).join(', ')}
                          {r.reason ? ` (${r.reason})` : ''}
                        </Text>
                        <Text style={styles.detailAmt}>-{formatTaka(r.returnSubtotal)}</Text>
                      </View>
                    ))}
                  </View>
                </>
              )}

              <View style={styles.actions}>
                <Button
                  style={styles.flex}
                  label={t.shareReceipt}
                  tone="soft"
                  compact
                  onPress={() => void shareText(receipt, onError)}
                />
                {detailSale.customerPhone ? (
                  <Button
                    style={styles.flex}
                    label="WhatsApp"
                    tone="success"
                    compact
                    onPress={() => void openWhatsApp(detailSale.customerPhone!, receipt, onError)}
                  />
                ) : null}
              </View>
              {canRepeat && (
                <Button
                  label={t.repeatSale}
                  tone="primary"
                  onPress={() => {
                    const target = detailSale;
                    setDetailSale(null);
                    onRepeatSale?.(target);
                  }}
                />
              )}
            </>
          );
        })()}
      </SheetModal>

      <SheetModal
        visible={Boolean(returningSale)}
        title={
          returningSale
            ? `Return Items #${returningSale.id.slice(-6).toUpperCase()}`
            : 'Return Items'
        }
        onClose={() => setReturningSale(null)}
      >
        {returningSale && (
          <>
            <Text style={styles.hint}>
              Reduces unpaid customer due first; any remaining amount is refunded from the selected wallet.
            </Text>
            {returningSale.items.map((item) => {
              const prev = alreadyReturnedForModal.get(item.productId) ?? 0;
              const maxQty = Math.max(0, roundQty(item.quantity - prev));
              return (
                <View key={item.productId} style={styles.retRow}>
                  <View style={styles.flex}>
                    <Text style={styles.retTitle} numberOfLines={1}>
                      {item.productName}
                    </Text>
                    <Text style={styles.meta}>
                      {formatTaka(item.unitPrice)} • Max return: {maxQty}
                      {item.unit ? ` ${item.unit}` : ''}
                    </Text>
                  </View>
                  <Input
                    style={styles.retQtyInput}
                    placeholder="0"
                    keyboardType="numeric"
                    value={returnQtyMap[item.productId] ?? ''}
                    onChangeText={(txt) =>
                      setReturnQtyMap((prevMap) => ({ ...prevMap, [item.productId]: txt }))
                    }
                  />
                </View>
              );
            })}
            <Text style={styles.label}>Refund Wallet</Text>
            <MethodChips value={refundMethod} onChange={setRefundMethod} />
            <Input
              placeholder="Reason (optional, e.g. Damaged / Size exchange)"
              value={returnReason}
              onChangeText={setReturnReason}
            />
            <View style={styles.refundSummary}>
              <Text style={styles.refundLabel}>Estimated Return Value</Text>
              <Text style={styles.refundVal}>{formatTaka(previewRefund)}</Text>
            </View>
            <Button
              label={busy ? 'Processing…' : 'Confirm Return'}
              disabled={busy || previewRefund <= 0}
              onPress={() => void submitReturn()}
            />
          </>
        )}
      </SheetModal>
    </ScrollView>
  );
}
