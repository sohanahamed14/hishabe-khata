import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { QuickSaleInput, RecordSaleInput } from '../../application/useCases';
import { buildReceiptText, formatTaka } from '../../domain/calculations';
import type { Contact, PaymentMethod, Product, Sale, ShopProfile } from '../../domain/types';
import { ContactPicker } from '../components/ContactPicker';
import { MethodChips } from '../components/MethodChips';
import { parseNumberInput, shareText } from '../contactActions';
import { colors } from '../theme';

interface Props {
  shop: ShopProfile;
  products: Product[];
  contacts: Contact[];
  lastSale: Sale | null;
  busy?: boolean;
  onRecordSale: (input: RecordSaleInput) => Promise<boolean>;
  onRecordQuickSale: (input: QuickSaleInput) => Promise<boolean>;
  onDismissReceipt: () => void;
  onError: (msg: string) => void;
}

interface CartLine {
  productId: string;
  qty: number;
}

type PosMode = 'catalog' | 'quick';

export function PosScreen({
  shop,
  products,
  contacts,
  lastSale,
  busy = false,
  onRecordSale,
  onRecordQuickSale,
  onDismissReceipt,
  onError,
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

  // Keep cart lines valid if products are deleted or stock decreases externally.
  useEffect(() => {
    setCart((prev) => {
      const next = prev
        .map((line) => {
          const prod = products.find((p) => p.id === line.productId);
          if (!prod || prod.stock <= 0) return null;
          return { ...line, qty: Math.min(prod.stock, line.qty) };
        })
        .filter((l): l is CartLine => l !== null);
      if (
        next.length === prev.length &&
        next.every((l, i) => l.productId === prev[i]?.productId && l.qty === prev[i]?.qty)
      ) {
        return prev;
      }
      return next;
    });
  }, [products]);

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
  const rawDiscount = discount.trim() === '' ? 0 : parseNumberInput(discount);
  const discountValue = Number.isFinite(rawDiscount) ? Math.min(subtotal, Math.max(0, rawDiscount)) : 0;
  const afterDiscount = subtotal - discountValue;
  const rawTax = taxRate.trim() === '' ? 0 : parseNumberInput(taxRate);
  const taxPct = Number.isFinite(rawTax) ? Math.max(0, Math.min(100, rawTax)) : 0;
  const taxAmt = Math.round((afterDiscount * taxPct) / 100);
  const total = afterDiscount + taxAmt;
  const rawPaid = paid.trim() === '' ? total : parseNumberInput(paid);
  const paidValue = Number.isFinite(rawPaid) ? Math.min(total, Math.max(0, rawPaid)) : 0;
  const changeBack = Number.isFinite(rawPaid) && rawPaid > total ? rawPaid - total : 0;
  const due = total - paidValue;

  const rawQAmt = quickAmount.trim() === '' ? 0 : parseNumberInput(quickAmount);
  const qAmt = Number.isFinite(rawQAmt) ? Math.max(0, rawQAmt) : 0;
  const rawQTax = quickTax.trim() === '' ? 0 : parseNumberInput(quickTax);
  const qTaxPct = Number.isFinite(rawQTax) ? Math.max(0, Math.min(100, rawQTax)) : 0;
  const qTaxAmt = Math.round((qAmt * qTaxPct) / 100);
  const qTotal = qAmt + qTaxAmt;
  const rawQPaid = quickPaid.trim() === '' ? qTotal : parseNumberInput(quickPaid);
  const qPaidVal = Number.isFinite(rawQPaid) ? Math.min(qTotal, Math.max(0, rawQPaid)) : 0;
  const qChangeBack = Number.isFinite(rawQPaid) && rawQPaid > qTotal ? rawQPaid - qTotal : 0;
  const qDue = qTotal - qPaidVal;

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (!existing) return [...prev, { productId: product.id, qty: Math.min(product.stock, 1) }];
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
    if (discount.trim() !== '' && (!Number.isFinite(rawDiscount) || rawDiscount < 0)) {
      onError('Enter a valid non-negative discount.');
      return;
    }
    if (rawDiscount > subtotal) {
      onError('Discount cannot exceed the subtotal.');
      return;
    }
    if (taxRate.trim() !== '' && (!Number.isFinite(rawTax) || rawTax < 0 || rawTax > 100)) {
      onError('VAT/Tax % must be between 0 and 100.');
      return;
    }
    if (paid.trim() !== '' && (!Number.isFinite(rawPaid) || rawPaid < 0)) {
      onError('Enter a valid paid amount.');
      return;
    }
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
    if (!Number.isFinite(rawQAmt) || rawQAmt <= 0) {
      onError('Enter a valid sale amount greater than zero.');
      return;
    }
    if (quickTax.trim() !== '' && (!Number.isFinite(rawQTax) || rawQTax < 0 || rawQTax > 100)) {
      onError('VAT/Tax % must be between 0 and 100.');
      return;
    }
    if (quickPaid.trim() !== '' && (!Number.isFinite(rawQPaid) || rawQPaid < 0)) {
      onError('Enter a valid paid amount.');
      return;
    }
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
    void shareText(buildReceiptText(sale, shop), onError);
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
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={quickAmount}
            onChangeText={setQuickAmount}
          />
          <TextInput
            style={styles.input}
            placeholder="Item / Note (optional, e.g. Misc Grocery)"
            placeholderTextColor={colors.muted}
            value={quickItem}
            onChangeText={setQuickItem}
          />
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="VAT/Tax % (opt)"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              value={quickTax}
              onChangeText={setQuickTax}
            />
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder={`Paid ৳ (full ${qTotal})`}
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              value={quickPaid}
              onChangeText={setQuickPaid}
            />
          </View>

          <MethodChips value={quickMethod} onChange={setQuickMethod} />

          {qChangeBack > 0 && (
            <Text style={styles.changeHint}>Return Change: {formatTaka(qChangeBack)}</Text>
          )}
          {qDue > 0 && (
            <Text style={styles.dueWarn}>{formatTaka(qDue)} will be added to customer Due Book</Text>
          )}
          <ContactPicker
            contacts={contacts}
            type="customer"
            value={quickCustomer}
            placeholder={qDue > 0 ? 'Customer Name (required)' : 'Customer Name (opt)'}
            onChangeText={setQuickCustomer}
            onSelect={(c) => {
              setQuickCustomer(c.name);
              setQuickPhone(c.phone);
            }}
          />
          <TextInput
            style={styles.input}
            placeholder="Customer Phone (opt)"
            placeholderTextColor={colors.muted}
            keyboardType="phone-pad"
            value={quickPhone}
            onChangeText={setQuickPhone}
          />

          <View style={styles.totals}>
            {qTaxAmt > 0 && <TotalLine label={`VAT/Tax (${qTaxPct}%)`} value={`+${formatTaka(qTaxAmt)}`} />}
            <TotalLine label="Total Bill" value={formatTaka(qTotal)} strong />
          </View>

          <Pressable
            style={[styles.checkoutBtn, busy && styles.disabled]}
            disabled={busy}
            onPress={() => void handleConfirmQuick()}
          >
            <Text style={styles.checkoutText}>{busy ? 'Saving…' : 'Save Quick Sale'}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <TextInput
            style={styles.input}
            placeholder="Search name, SKU, or scan barcode…"
            placeholderTextColor={colors.muted}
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
                    {out ? 'OUT OF STOCK' : `Stock: ${product.stock}${product.unit ? ` ${product.unit}` : ''}`}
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
                        {formatTaka(product.sellPrice)} × {line.qty}
                        {product.unit ? ` ${product.unit}` : ''} = {formatTaka(product.sellPrice * line.qty)}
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
                  placeholderTextColor={colors.muted}
                  keyboardType="numeric"
                  value={discount}
                  onChangeText={setDiscount}
                />
                <TextInput
                  style={[styles.input, styles.flex]}
                  placeholder="VAT % (opt)"
                  placeholderTextColor={colors.muted}
                  keyboardType="numeric"
                  value={taxRate}
                  onChangeText={setTaxRate}
                />
                <TextInput
                  style={[styles.input, styles.flex]}
                  placeholder={`Paid ৳ (${total})`}
                  placeholderTextColor={colors.muted}
                  keyboardType="numeric"
                  value={paid}
                  onChangeText={setPaid}
                />
              </View>

              <MethodChips value={method} onChange={setMethod} />

              {changeBack > 0 && (
                <Text style={styles.changeHint}>Return Change: {formatTaka(changeBack)}</Text>
              )}
              {due > 0 && (
                <Text style={styles.dueWarn}>{formatTaka(due)} will be added to customer Due Book</Text>
              )}
              <ContactPicker
                contacts={contacts}
                type="customer"
                value={customerName}
                placeholder={due > 0 ? 'Customer Name (required)' : 'Customer Name (opt)'}
                onChangeText={setCustomerName}
                onSelect={(c) => {
                  setCustomerName(c.name);
                  setCustomerPhone(c.phone);
                }}
              />
              <TextInput
                style={styles.input}
                placeholder="Customer Phone (opt)"
                placeholderTextColor={colors.muted}
                keyboardType="phone-pad"
                value={customerPhone}
                onChangeText={setCustomerPhone}
              />

              <View style={styles.totals}>
                <TotalLine label="Subtotal" value={formatTaka(subtotal)} />
                {discountValue > 0 && <TotalLine label="Discount" value={`-${formatTaka(discountValue)}`} />}
                {taxAmt > 0 && <TotalLine label={`VAT/Tax (${taxPct}%)`} value={`+${formatTaka(taxAmt)}`} />}
                <TotalLine label="Total Bill" value={formatTaka(total)} strong />
              </View>

              <Pressable
                style={[styles.checkoutBtn, busy && styles.disabled]}
                disabled={busy}
                onPress={() => void handleConfirm()}
              >
                <Text style={styles.checkoutText}>{busy ? 'Saving…' : 'Confirm Sale'}</Text>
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
    color: colors.ink,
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
  changeHint: { fontSize: 12, fontWeight: '800', color: colors.success },
  dueWarn: { fontSize: 12, fontWeight: '700', color: colors.danger },
  totals: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, gap: 4 },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between' },
  totalLabel: { fontSize: 13, color: colors.muted },
  totalValue: { fontSize: 13, color: colors.ink, fontWeight: '700' },
  totalLabelStrong: { fontSize: 15, fontWeight: '800', color: colors.ink },
  totalValueStrong: { fontSize: 18, fontWeight: '900', color: colors.success },
  checkoutBtn: { backgroundColor: colors.brandYellow, paddingVertical: 13, borderRadius: 10, alignItems: 'center' },
  checkoutText: { color: colors.ink, fontWeight: '900', fontSize: 15 },
  disabled: { opacity: 0.45 },
});
