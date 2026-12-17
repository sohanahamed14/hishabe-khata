import React, { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import type { QuickSaleInput, RecordSaleInput } from '../../application/useCases';
import { buildReceiptText, formatTaka } from '../../domain/calculations';
import type { PaymentMethod, Product, Sale, ShopProfile } from '../../domain/types';
import { colors } from '../theme';

interface Props {
  shop: ShopProfile;
  products: Product[];
  lastSale: Sale | null;
  onRecordSale: (input: RecordSaleInput) => Promise<boolean>;
  onRecordQuickSale: (input: QuickSaleInput) => Promise<boolean>;
  onDismissReceipt: () => void;
}

interface CartLine {
  productId: string;
  qty: number;
}

type PosMode = 'catalog' | 'quick';
const METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'card'];

export function PosScreen({
  shop,
  products,
  lastSale,
  onRecordSale,
  onRecordQuickSale,
  onDismissReceipt,
}: Props) {
  const [posMode, setPosMode] = useState<PosMode>('catalog');
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [paid, setPaid] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  // Quick Tally state
  const [quickAmount, setQuickAmount] = useState('');
  const [quickItem, setQuickItem] = useState('');
  const [quickTax, setQuickTax] = useState('');
  const [quickPaid, setQuickPaid] = useState('');
  const [quickMethod, setQuickMethod] = useState<PaymentMethod>('cash');
  const [quickCustomer, setQuickCustomer] = useState('');
  const [quickPhone, setQuickPhone] = useState('');

  const find = (id: string) => products.find((p) => p.id === id);
  const needle = query.trim().toLowerCase();
  const visible = products.filter(
    (p) =>
      p.name.toLowerCase().includes(needle) ||
      p.sku.toLowerCase().includes(needle) ||
      (p.barcode?.toLowerCase().includes(needle) ?? false)
  );
  const exactBarcodeMatch = needle
    ? products.find(
        (p) =>
          p.stock > 0 &&
          (p.barcode?.toLowerCase() === needle || p.sku.toLowerCase() === needle)
      )
    : undefined;

  const subtotal = cart.reduce((sum, l) => sum + (find(l.productId)?.sellPrice ?? 0) * l.qty, 0);
  const discountValue = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const afterDiscount = subtotal - discountValue;
  const taxPct = Math.max(0, Math.min(100, Number(taxRate) || 0));
  const taxAmt = Math.round((afterDiscount * taxPct) / 100);
  const total = afterDiscount + taxAmt;
  const paidValue = paid.trim() === '' ? total : Math.min(total, Math.max(0, Number(paid) || 0));
  const due = total - paidValue;

  const qAmt = Math.max(0, Number(quickAmount) || 0);
  const qTaxPct = Math.max(0, Math.min(100, Number(quickTax) || 0));
  const qTaxAmt = Math.round((qAmt * qTaxPct) / 100);
  const qTotal = qAmt + qTaxAmt;
  const qPaidVal =
    quickPaid.trim() === '' ? qTotal : Math.min(qTotal, Math.max(0, Number(quickPaid) || 0));
  const qDue = qTotal - qPaidVal;

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (!existing) return [...prev, { productId: product.id, qty: 1 }];
      return prev.map((l) =>
        l.productId === product.id ? { ...l, qty: Math.min(product.stock, l.qty + 1) } : l
      );
    });
  };

  const changeQty = (productId: string, delta: number) => {
    const stock = find(productId)?.stock ?? 0;
    setCart((prev) =>
      prev
        .map((l) => (l.productId === productId ? { ...l, qty: Math.min(stock, l.qty + delta) } : l))
        .filter((l) => l.qty > 0)
    );
  };

  const handleConfirm = async () => {
    const ok = await onRecordSale({
      items: cart.map((l) => ({ productId: l.productId, quantity: l.qty })),
      discount: discountValue,
      taxPercent: taxPct,
      paidAmount: paidValue,
      paymentMethod: method,
      customerName,
      customerPhone,
    });
    if (ok) {
      setCart([]);
      setDiscount('');
      setTaxRate('');
      setPaid('');
      setCustomerName('');
      setCustomerPhone('');
      setQuery('');
    }
  };

  const handleConfirmQuick = async () => {
    const ok = await onRecordQuickSale({
      itemName: quickItem,
      amount: qAmt,
      taxPercent: qTaxPct,
      paidAmount: qPaidVal,
      paymentMethod: quickMethod,
      customerName: quickCustomer,
      customerPhone: quickPhone,
    });
    if (ok) {
      setQuickAmount('');
      setQuickItem('');
      setQuickTax('');
      setQuickPaid('');
      setQuickCustomer('');
      setQuickPhone('');
    }
  };

  const shareReceipt = (sale: Sale) => {
    void Share.share({ message: buildReceiptText(sale, shop) });
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {lastSale && (
        <View style={styles.receipt}>
          <Text style={styles.receiptTitle}>Sale saved ✓  {formatTaka(lastSale.totalAmount)}</Text>
          <Text style={styles.receiptSub}>
            Paid {formatTaka(lastSale.paidAmount)}
            {lastSale.dueAmount > 0 ? ` • Due ${formatTaka(lastSale.dueAmount)}` : ''}
          </Text>
          <View style={styles.row}>
            <Pressable style={styles.receiptBtn} onPress={() => shareReceipt(lastSale)}>
              <Text style={styles.receiptBtnText}>Share Receipt</Text>
            </Pressable>
            <Pressable style={styles.receiptBtnDark} onPress={onDismissReceipt}>
              <Text style={styles.receiptBtnDarkText}>New Sale</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.segment}>
        <Pressable
          style={[styles.segBtn, posMode === 'catalog' && styles.segBtnActive]}
          onPress={() => setPosMode('catalog')}
        >
          <Text style={[styles.segText, posMode === 'catalog' && styles.segTextActive]}>
            Catalog POS
          </Text>
        </Pressable>
        <Pressable
          style={[styles.segBtn, posMode === 'quick' && styles.segBtnActive]}
          onPress={() => setPosMode('quick')}
        >
          <Text style={[styles.segText, posMode === 'quick' && styles.segTextActive]}>
            Quick Tally
          </Text>
        </Pressable>
      </View>

      {posMode === 'quick' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Quick Tally Sale (No Inventory Needed)</Text>
          <TextInput
            style={styles.input}
            placeholder="Sale Amount (৳)"
            keyboardType="numeric"
            value={quickAmount}
            onChangeText={setQuickAmount}
          />
          <TextInput
            style={styles.input}
            placeholder="Item / Note (optional, e.g. Misc Grocery)"
            value={quickItem}
            onChangeText={setQuickItem}
          />
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="VAT/Tax % (opt)"
              keyboardType="numeric"
              value={quickTax}
              onChangeText={setQuickTax}
            />
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder={`Paid ৳ (full ${qTotal})`}
              keyboardType="numeric"
              value={quickPaid}
              onChangeText={setQuickPaid}
            />
          </View>

          <View style={styles.row}>
            {METHODS.map((m) => (
              <Pressable
                key={m}
                style={[styles.methodChip, quickMethod === m && styles.methodChipActive]}
                onPress={() => setQuickMethod(m)}
              >
                <Text style={[styles.methodText, quickMethod === m && styles.methodTextActive]}>
                  {m.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          {qDue > 0 && (
            <>
              <Text style={styles.dueWarn}>{formatTaka(qDue)} will be added to customer Due Book</Text>
              <TextInput
                style={styles.input}
                placeholder="Customer Name (required)"
                value={quickCustomer}
                onChangeText={setQuickCustomer}
              />
              <TextInput
                style={styles.input}
                placeholder="Customer Phone (optional)"
                keyboardType="phone-pad"
                value={quickPhone}
                onChangeText={setQuickPhone}
              />
            </>
          )}

          <View style={styles.totals}>
            {qTaxAmt > 0 && <TotalLine label={`VAT/Tax (${qTaxPct}%)`} value={`+${formatTaka(qTaxAmt)}`} />}
            <TotalLine label="Total Bill" value={formatTaka(qTotal)} strong />
          </View>

          <Pressable style={styles.checkoutBtn} onPress={() => void handleConfirmQuick()}>
            <Text style={styles.checkoutText}>Save Quick Sale</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <TextInput
            style={styles.input}
            placeholder="Search name, SKU, or scan barcode…"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => {
              if (exactBarcodeMatch) {
                addToCart(exactBarcodeMatch);
                setQuery('');
              }
            }}
          />
          {exactBarcodeMatch && (
            <Pressable
              style={styles.barcodeQuickAdd}
              onPress={() => {
                addToCart(exactBarcodeMatch);
                setQuery('');
              }}
            >
              <Text style={styles.barcodeQuickText}>
                Add "{exactBarcodeMatch.name}" by Barcode ({exactBarcodeMatch.barcode ?? exactBarcodeMatch.sku})
              </Text>
            </Pressable>
          )}
          {products.length === 0 && (
            <View style={styles.card}>
              <Text style={styles.productMeta}>
                No products in Stock yet. Add products in Stock or switch to Quick Tally.
              </Text>
            </View>
          )}
          {visible.map((product) => {
            const out = product.stock <= 0;
            return (
              <Pressable
                key={product.id}
                style={[styles.productCard, out && styles.productOut]}
                onPress={() => addToCart(product)}
              >
                <View style={styles.flex}>
                  <Text style={styles.productName}>{product.name}</Text>
                  <Text style={styles.productMeta}>
                    {product.category}
                    {product.barcode ? ` • #${product.barcode}` : ''} •{' '}
                    {out ? 'OUT OF STOCK' : `Stock: ${product.stock}`}
                  </Text>
                </View>
                <Text style={styles.price}>{formatTaka(product.sellPrice)}</Text>
                <View style={styles.addPill}>
                  <Text style={styles.addPillText}>+</Text>
                </View>
              </Pressable>
            );
          })}

          {cart.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Cart ({cart.length})</Text>
              {cart.map((line) => {
                const product = find(line.productId);
                if (!product) return null;
                return (
                  <View key={line.productId} style={styles.cartRow}>
                    <View style={styles.flex}>
                      <Text style={styles.productName}>{product.name}</Text>
                      <Text style={styles.productMeta}>
                        {formatTaka(product.sellPrice)} × {line.qty} = {formatTaka(product.sellPrice * line.qty)}
                      </Text>
                    </View>
                    <View style={styles.stepper}>
                      <Pressable style={styles.stepBtn} onPress={() => changeQty(line.productId, -1)}>
                        <Text style={styles.stepBtnText}>-</Text>
                      </Pressable>
                      <Text style={styles.qtyVal}>{line.qty}</Text>
                      <Pressable style={styles.stepBtn} onPress={() => changeQty(line.productId, 1)}>
                        <Text style={styles.stepBtnText}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}

              <View style={styles.row}>
                <TextInput
                  style={[styles.input, styles.flex]}
                  placeholder="Discount ৳"
                  keyboardType="numeric"
                  value={discount}
                  onChangeText={setDiscount}
                />
                <TextInput
                  style={[styles.input, styles.flex]}
                  placeholder="VAT % (opt)"
                  keyboardType="numeric"
                  value={taxRate}
                  onChangeText={setTaxRate}
                />
                <TextInput
                  style={[styles.input, styles.flex]}
                  placeholder={`Paid ৳ (${total})`}
                  keyboardType="numeric"
                  value={paid}
                  onChangeText={setPaid}
                />
              </View>

              <View style={styles.row}>
                {METHODS.map((m) => (
                  <Pressable
                    key={m}
                    style={[styles.methodChip, method === m && styles.methodChipActive]}
                    onPress={() => setMethod(m)}
                  >
                    <Text style={[styles.methodText, method === m && styles.methodTextActive]}>
                      {m.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {due > 0 && (
                <>
                  <Text style={styles.dueWarn}>{formatTaka(due)} will be added to customer Due Book</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Customer Name (required)"
                    value={customerName}
                    onChangeText={setCustomerName}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Customer Phone (optional)"
                    keyboardType="phone-pad"
                    value={customerPhone}
                    onChangeText={setCustomerPhone}
                  />
                </>
              )}

              <View style={styles.totals}>
                <TotalLine label="Subtotal" value={formatTaka(subtotal)} />
                {discountValue > 0 && <TotalLine label="Discount" value={`-${formatTaka(discountValue)}`} />}
                {taxAmt > 0 && <TotalLine label={`VAT/Tax (${taxPct}%)`} value={`+${formatTaka(taxAmt)}`} />}
                <TotalLine label="Total Bill" value={formatTaka(total)} strong />
              </View>

              <Pressable style={styles.checkoutBtn} onPress={() => void handleConfirm()}>
                <Text style={styles.checkoutText}>Confirm Sale</Text>
              </Pressable>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

function TotalLine({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.totalLine}>
      <Text style={strong ? styles.totalLabelStrong : styles.totalLabel}>{label}</Text>
      <Text style={strong ? styles.totalValueStrong : styles.totalValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 10, padding: 4, borderWidth: 1, borderColor: colors.border },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.brandYellow },
  segText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  segTextActive: { color: colors.ink, fontWeight: '800' },
  receipt: {
    backgroundColor: colors.successSoft,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#86EFAC',
    gap: 8,
  },
  receiptTitle: { fontSize: 15, fontWeight: '900', color: colors.success },
  receiptSub: { fontSize: 12, color: colors.ink },
  receiptBtn: { flex: 1, backgroundColor: colors.brandYellow, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  receiptBtnText: { color: colors.ink, fontWeight: '800' },
  receiptBtnDark: { flex: 1, backgroundColor: colors.ink, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  receiptBtnDarkText: { color: '#FFFFFF', fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: colors.surface,
  },
  barcodeQuickAdd: {
    backgroundColor: colors.brandYellow,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  barcodeQuickText: { color: colors.ink, fontWeight: '900', fontSize: 12 },
  productCard: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  productOut: { opacity: 0.45 },
  productName: { fontSize: 14, fontWeight: '700', color: colors.ink },
  productMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  price: { fontSize: 15, fontWeight: '800', color: colors.ink },
  addPill: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.brandYellow, alignItems: 'center', justifyContent: 'center' },
  addPillText: { fontSize: 18, fontWeight: '900', color: colors.ink },
  card: {
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  cartRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 18, fontWeight: '800', color: colors.ink },
  qtyVal: { fontSize: 15, fontWeight: '800', color: colors.ink, minWidth: 22, textAlign: 'center' },
  methodChip: { flex: 1, paddingVertical: 9, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  methodChipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  methodText: { fontWeight: '700', fontSize: 11, color: colors.ink },
  methodTextActive: { color: colors.brandYellow },
  dueWarn: { fontSize: 12, fontWeight: '700', color: colors.danger },
  totals: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, gap: 4 },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between' },
  totalLabel: { fontSize: 13, color: colors.muted },
  totalValue: { fontSize: 13, color: colors.ink, fontWeight: '700' },
  totalLabelStrong: { fontSize: 15, fontWeight: '800', color: colors.ink },
  totalValueStrong: { fontSize: 18, fontWeight: '900', color: colors.success },
  checkoutBtn: { backgroundColor: colors.brandYellow, paddingVertical: 13, borderRadius: 10, alignItems: 'center' },
  checkoutText: { color: colors.ink, fontWeight: '900', fontSize: 15 },
});
