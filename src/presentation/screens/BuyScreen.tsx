import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { RecordBulkPurchaseInput, RecordPurchaseInput } from '../../application/useCases';
import { formatDate, formatTaka, roundMoney, roundQty } from '../../domain/calculations';
import type { Contact, PaymentMethod, Product, Purchase } from '../../domain/types';
import { ContactPicker } from '../components/ContactPicker';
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
} from '../components/ui';
import { confirmAction, parseNumberInput } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { colors, methodColors, radius } from '../theme';

const PAGE_SIZE = 20;

interface Props {
  lang: Lang;
  products: Product[];
  purchases: Purchase[];
  contacts: Contact[];
  busy?: boolean;
  onRecordPurchase: (input: RecordPurchaseInput) => Promise<boolean>;
  onRecordBulkPurchase: (input: RecordBulkPurchaseInput) => Promise<boolean>;
  onVoidPurchase: (purchaseId: string) => Promise<boolean>;
  onError: (msg: string) => void;
}

interface PurchaseCartLine {
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  unitCost: number;
}

const PurchaseRow = memo(function PurchaseRow({
  purchase,
  busy,
  onUndo,
}: {
  purchase: Purchase;
  busy: boolean;
  onUndo: (p: Purchase) => void;
}) {
  const method = purchase.paymentMethod ?? 'cash';
  const mc = methodColors[method];
  const unpaid = roundMoney(Math.max(0, purchase.totalCost - purchase.paidAmount));
  return (
    <View style={styles.historyCard}>
      <View style={styles.flex}>
        <View style={styles.titleRow}>
          <Text style={styles.histTitle} numberOfLines={1}>
            {purchase.productName} × {purchase.quantity}
          </Text>
          {unpaid > 0 && <Badge label={`Due ${formatTaka(unpaid)}`} tone="danger" />}
        </View>
        <Text style={styles.histSub} numberOfLines={1}>
          {formatDate(purchase.createdAt)} • {purchase.supplierName}
        </Text>
        <View style={styles.metaRow}>
          <Badge label={`${mc.label} ${formatTaka(purchase.paidAmount)}`} tone="info" />
          <Text style={styles.unitMeta}>@ {formatTaka(purchase.unitCost)}</Text>
        </View>
      </View>
      <View style={styles.rightCol}>
        <Text style={styles.histAmount}>{formatTaka(purchase.totalCost)}</Text>
        <Pressable
          style={[styles.undoBtn, busy && styles.disabled]}
          disabled={busy}
          onPress={() => onUndo(purchase)}
        >
          <Text style={styles.undoText}>Undo</Text>
        </Pressable>
      </View>
    </View>
  );
});

export function BuyScreen({
  lang,
  products,
  purchases,
  contacts,
  busy = false,
  onRecordPurchase,
  onRecordBulkPurchase,
  onVoidPurchase,
  onError,
}: Props) {
  const t = copy[lang];
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [productQuery, setProductQuery] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [qty, setQty] = useState('');
  const [unitCost, setUnitCost] = useState(products[0] ? String(products[0].costPrice) : '');
  const [cart, setCart] = useState<PurchaseCartLine[]>([]);
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [historyQuery, setHistoryQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const selected = useMemo(
    () => products.find((p) => p.id === productId) ?? products[0],
    [products, productId]
  );

  useEffect(() => {
    if (!selected) {
      setProductId('');
      setUnitCost('');
      return;
    }
    if (selected.id !== productId) {
      setProductId(selected.id);
      setUnitCost(String(selected.costPrice));
    }
  }, [selected, productId]);

  const matchingProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const list = q
      ? products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            (p.barcode ?? '').toLowerCase().includes(q)
        )
      : products;
    return list.slice(0, 12);
  }, [products, productQuery]);

  const filteredPurchases = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return purchases;
    return purchases.filter(
      (p) =>
        p.productName.toLowerCase().includes(q) || p.supplierName.toLowerCase().includes(q)
    );
  }, [purchases, historyQuery]);

  const shownPurchases = filteredPurchases.slice(0, visibleCount);

  const parsedQty = parseNumberInput(qty);
  const parsedCost = parseNumberInput(unitCost);
  const currentLineTotal =
    Number.isFinite(parsedQty) && Number.isFinite(parsedCost) && parsedQty > 0 && parsedCost > 0
      ? roundMoney(parsedQty * parsedCost)
      : 0;
  const cartTotal = roundMoney(cart.reduce((sum, l) => sum + roundMoney(l.quantity * l.unitCost), 0));
  const totalCost = cart.length > 0 ? cartTotal : currentLineTotal;

  const handleAddToCart = () => {
    if (!selected) return;
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      onError('Enter a valid quantity greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost <= 0) {
      onError('Enter a valid unit cost greater than zero.');
      return;
    }
    const cleanQty = roundQty(parsedQty);
    const cleanCost = roundMoney(parsedCost);
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.productId === selected.id && l.unitCost === cleanCost);
      if (idx >= 0) {
        return prev.map((l, i) =>
          i === idx ? { ...l, quantity: roundQty(l.quantity + cleanQty) } : l
        );
      }
      return [
        ...prev,
        {
          productId: selected.id,
          productName: selected.name,
          unit: selected.unit ?? 'pcs',
          quantity: cleanQty,
          unitCost: cleanCost,
        },
      ];
    });
    setQty('');
  };

  const handleSave = async () => {
    if (cart.length > 0) {
      const rawPaid = paidAmount.trim() === '' ? cartTotal : parseNumberInput(paidAmount);
      if (!Number.isFinite(rawPaid) || rawPaid < 0 || rawPaid > cartTotal) {
        onError('Paid amount must be between 0 and total cost.');
        return;
      }
      const ok = await onRecordBulkPurchase({
        supplierName,
        items: cart.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          unitCost: l.unitCost,
        })),
        paidAmount: rawPaid,
        paymentMethod,
      });
      if (ok) {
        setCart([]);
        setQty('');
        setPaidAmount('');
      }
      return;
    }

    if (!selected) return;
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      onError('Enter a valid quantity greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost <= 0) {
      onError('Enter a valid unit cost greater than zero.');
      return;
    }
    const rawPaid = paidAmount.trim() === '' ? currentLineTotal : parseNumberInput(paidAmount);
    if (!Number.isFinite(rawPaid) || rawPaid < 0 || rawPaid > currentLineTotal) {
      onError('Paid amount must be between 0 and total cost.');
      return;
    }
    const ok = await onRecordPurchase({
      productId: selected.id,
      supplierName,
      quantity: parsedQty,
      unitCost: parsedCost,
      paidAmount: rawPaid,
      paymentMethod,
    });
    if (ok) {
      setQty('');
      setPaidAmount('');
    }
  };

  const confirmUndo = useCallback(
    (purchase: Purchase) => {
      confirmAction(
        'Undo Purchase?',
        `Reverse ${purchase.productName} × ${purchase.quantity} (${formatTaka(purchase.totalCost)}) from ${purchase.supplierName}? Stock and unpaid supplier due will be adjusted.`,
        () => onVoidPurchase(purchase.id),
        { confirmLabel: 'Undo Purchase', cancelLabel: t.cancel, destructive: true }
      );
    },
    [t.cancel, onVoidPurchase]
  );

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <SectionHeader title={t.purchaseBook} />

      <Card>
        <Text style={styles.label}>Select Product ({products.length})</Text>
        {products.length === 0 ? (
          <Text style={styles.emptyText}>
            No products in Stock yet. Add a product in Stock first.
          </Text>
        ) : (
          <>
            {products.length > 6 && (
              <SearchBar
                value={productQuery}
                onChangeText={setProductQuery}
                placeholder="Filter products by name / SKU / barcode…"
              />
            )}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
              keyboardShouldPersistTaps="handled"
            >
              {matchingProducts.map((p) => {
                const active = selected?.id === p.id;
                return (
                  <Pressable
                    key={p.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      setProductId(p.id);
                      setUnitCost(String(p.costPrice));
                    }}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                      numberOfLines={1}
                    >
                      {p.name}
                    </Text>
                    <Text style={[styles.chipSub, active && styles.chipSubActive]}>
                      {p.stock} {p.unit ?? 'pcs'} • {formatTaka(p.costPrice)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {selected && (
              <View style={styles.selectedBar}>
                <Text style={styles.selectedName} numberOfLines={1}>
                  {selected.name}
                </Text>
                <Badge
                  label={`Stock: ${selected.stock} ${selected.unit ?? 'pcs'}`}
                  tone={selected.stock <= selected.lowStockThreshold ? 'warning' : 'success'}
                />
              </View>
            )}
          </>
        )}

        <ContactPicker
          contacts={contacts}
          type="supplier"
          value={supplierName}
          placeholder="Supplier Name"
          onChangeText={setSupplierName}
          onSelect={(c) => setSupplierName(c.name)}
        />
        <View style={styles.row}>
          <Input
            style={styles.half}
            placeholder={`Qty${selected?.unit ? ` (${selected.unit})` : ''}`}
            keyboardType="numeric"
            value={qty}
            onChangeText={setQty}
          />
          <Input
            style={styles.half}
            placeholder="Unit Cost (৳)"
            keyboardType="numeric"
            value={unitCost}
            onChangeText={setUnitCost}
          />
        </View>
        {products.length > 0 && (
          <Button
            label={t.addToBatch}
            tone="soft"
            compact
            disabled={busy || currentLineTotal <= 0}
            onPress={handleAddToCart}
          />
        )}
        {cart.length > 0 && (
          <View style={styles.cartBox}>
            <View style={styles.cartTop}>
              <Text style={styles.label}>
                {t.purchaseCart} ({cart.length}) • {formatTaka(cartTotal)}
              </Text>
              <Pressable onPress={() => setCart([])}>
                <Text style={styles.undoText}>Clear</Text>
              </Pressable>
            </View>
            {cart.map((line, idx) => (
              <View key={`${line.productId}_${idx}`} style={styles.cartLine}>
                <Text style={styles.cartLineText} numberOfLines={1}>
                  {line.productName} × {line.quantity} {line.unit} @ {formatTaka(line.unitCost)}
                </Text>
                <Text style={styles.cartLineAmt}>
                  {formatTaka(roundMoney(line.quantity * line.unitCost))}
                </Text>
                <Pressable
                  onPress={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Text style={styles.undoText}>✕</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
        <Input
          placeholder={`Paid Now (default full: ${formatTaka(totalCost)})`}
          keyboardType="numeric"
          value={paidAmount}
          onChangeText={setPaidAmount}
        />
        <Text style={styles.label}>Paid Via Wallet</Text>
        <MethodChips value={paymentMethod} onChange={setPaymentMethod} />

        <Button
          label={
            busy
              ? t.loading
              : cart.length > 0
                ? `Save ${cart.length} Item(s) (${formatTaka(totalCost)})`
                : `Save Purchase (${formatTaka(totalCost)})`
          }
          disabled={products.length === 0 || busy}
          onPress={() => void handleSave()}
        />
      </Card>

      <SectionHeader title="Purchase History" count={filteredPurchases.length} />
      {purchases.length > 5 && (
        <SearchBar
          value={historyQuery}
          onChangeText={(txt) => {
            setHistoryQuery(txt);
            setVisibleCount(PAGE_SIZE);
          }}
          placeholder="Search product or supplier…"
        />
      )}

      {filteredPurchases.length === 0 ? (
        <EmptyState icon="📦" title="No purchases yet" subtitle="Record supplier restocks above." />
      ) : (
        shownPurchases.map((pur) => (
          <PurchaseRow key={pur.id} purchase={pur} busy={busy} onUndo={confirmUndo} />
        ))
      )}

      <LoadMoreButton
        shown={shownPurchases.length}
        total={filteredPurchases.length}
        onPress={() => setVisibleCount((c) => c + PAGE_SIZE)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10, paddingBottom: 24 },
  flex: { flex: 1, gap: 3 },
  label: { fontSize: 12, fontWeight: '700', color: colors.inkMuted },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
    maxWidth: 180,
    gap: 2,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 12, color: colors.ink, fontWeight: '800' },
  chipTextActive: { color: colors.brandYellow },
  chipSub: { fontSize: 10, color: colors.muted, fontWeight: '600' },
  chipSubActive: { color: '#CBD5E1' },
  selectedBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.brandYellowSoft,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
  selectedName: { flex: 1, fontSize: 12, fontWeight: '800', color: colors.ink },
  row: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  historyCard: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  histTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  histSub: { fontSize: 11, color: colors.muted },
  unitMeta: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  rightCol: { alignItems: 'flex-end', gap: 6 },
  histAmount: { fontSize: 15, fontWeight: '900', color: colors.blue },
  undoBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.xs,
    backgroundColor: colors.dangerSoft,
  },
  undoText: { fontSize: 11, fontWeight: '800', color: colors.danger },
  emptyText: { fontSize: 12, color: colors.muted },
  disabled: { opacity: 0.45 },
  cartBox: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    padding: 10,
    gap: 6,
  },
  cartTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cartLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cartLineText: { flex: 1, fontSize: 12, fontWeight: '700', color: colors.ink },
  cartLineAmt: { fontSize: 12, fontWeight: '800', color: colors.blue },
});
