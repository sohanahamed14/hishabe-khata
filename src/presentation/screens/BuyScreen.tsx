import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { RecordPurchaseInput } from '../../application/useCases';
import { formatDate, formatTaka } from '../../domain/calculations';
import type { Contact, PaymentMethod, Product, Purchase } from '../../domain/types';
import { ContactPicker } from '../components/ContactPicker';
import { MethodChips } from '../components/MethodChips';
import { parseNumberInput } from '../contactActions';
import { colors } from '../theme';

interface Props {
  products: Product[];
  purchases: Purchase[];
  contacts: Contact[];
  busy?: boolean;
  onRecordPurchase: (input: RecordPurchaseInput) => Promise<boolean>;
  onError: (msg: string) => void;
}

export function BuyScreen({
  products,
  purchases,
  contacts,
  busy = false,
  onRecordPurchase,
  onError,
}: Props) {
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [supplierName, setSupplierName] = useState('');
  const [qty, setQty] = useState('');
  const [unitCost, setUnitCost] = useState(products[0] ? String(products[0].costPrice) : '');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');

  const selected = products.find((p) => p.id === productId) ?? products[0];

  // Keep selected product & default unitCost synced when products are added/deleted.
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

  const parsedQty = parseNumberInput(qty);
  const parsedCost = parseNumberInput(unitCost);
  const totalCost =
    Number.isFinite(parsedQty) && Number.isFinite(parsedCost) && parsedQty > 0 && parsedCost > 0
      ? parsedQty * parsedCost
      : 0;

  const handleSave = async () => {
    if (!selected) return;
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      onError('Enter a valid quantity greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost <= 0) {
      onError('Enter a valid unit cost greater than zero.');
      return;
    }
    const rawPaid = paidAmount.trim() === '' ? totalCost : parseNumberInput(paidAmount);
    if (!Number.isFinite(rawPaid) || rawPaid < 0 || rawPaid > totalCost) {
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

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.sectionTitle}>Buy / Purchase Book</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Select Product</Text>
        {products.length === 0 ? (
          <Text style={styles.emptyText}>
            No products in Stock yet. Add a product in Stock first.
          </Text>
        ) : (
          <View style={styles.chipWrap}>
            {products.map((p) => {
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
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {p.name} ({p.stock} {p.unit ?? 'pcs'})
                  </Text>
                </Pressable>
              );
            })}
          </View>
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
          <TextInput
            style={[styles.input, styles.half]}
            placeholder={`Quantity${selected?.unit ? ` (${selected.unit})` : ''}`}
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={qty}
            onChangeText={setQty}
          />
          <TextInput
            style={[styles.input, styles.half]}
            placeholder="Unit Cost (৳)"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={unitCost}
            onChangeText={setUnitCost}
          />
        </View>
        <TextInput
          style={styles.input}
          placeholder={`Paid Now (default full: ${formatTaka(totalCost)})`}
          placeholderTextColor={colors.muted}
          keyboardType="numeric"
          value={paidAmount}
          onChangeText={setPaidAmount}
        />
        <Text style={styles.label}>Paid Via Wallet</Text>
        <MethodChips value={paymentMethod} onChange={setPaymentMethod} />

        <Pressable
          style={[styles.btn, (products.length === 0 || busy) && styles.disabled]}
          disabled={products.length === 0 || busy}
          onPress={() => void handleSave()}
        >
          <Text style={styles.btnText}>
            {busy ? 'Saving…' : `Save Purchase (${formatTaka(totalCost)})`}
          </Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Purchase History ({purchases.length})</Text>
      {purchases.length === 0 && (
        <View style={styles.historyCard}>
          <Text style={styles.emptyText}>No purchases yet.</Text>
        </View>
      )}
      {purchases.map((pur) => (
        <View key={pur.id} style={styles.historyCard}>
          <View style={styles.flex}>
            <Text style={styles.histTitle} numberOfLines={1}>
              {pur.productName} × {pur.quantity}
            </Text>
            <Text style={styles.histSub} numberOfLines={1}>
              {formatDate(pur.createdAt)} • {pur.supplierName} • Paid {formatTaka(pur.paidAmount)} (
              {(pur.paymentMethod ?? 'cash').toUpperCase()})
            </Text>
          </View>
          <Text style={styles.histAmount}>{formatTaka(pur.totalCost)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  flex: { flex: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  card: {
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  label: { fontSize: 13, fontWeight: '700', color: colors.muted },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  chipActive: { backgroundColor: colors.brandYellowSoft, borderColor: colors.brandYellowDark },
  chipText: { fontSize: 12, color: colors.ink, fontWeight: '600' },
  chipTextActive: { fontWeight: '800' },
  row: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: colors.bg,
    color: colors.ink,
  },
  btn: {
    backgroundColor: colors.brandYellow,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnText: { color: colors.ink, fontWeight: '900', fontSize: 14 },
  historyCard: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  histTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  histSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  histAmount: { fontSize: 15, fontWeight: '800', color: colors.blue },
  emptyText: { fontSize: 12, color: colors.muted },
  disabled: { opacity: 0.45 },
});
