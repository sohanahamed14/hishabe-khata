import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { RecordPurchaseInput } from '../../application/useCases';
import { formatTaka } from '../../domain/calculations';
import type { Product, Purchase } from '../../domain/types';
import { colors } from '../theme';

interface Props {
  products: Product[];
  purchases: Purchase[];
  onRecordPurchase: (input: RecordPurchaseInput) => Promise<boolean>;
}

export function BuyScreen({ products, purchases, onRecordPurchase }: Props) {
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [supplierName, setSupplierName] = useState('');
  const [qty, setQty] = useState('');
  const [unitCost, setUnitCost] = useState(products[0] ? String(products[0].costPrice) : '');
  const [paidAmount, setPaidAmount] = useState('');

  const selected = products.find((p) => p.id === productId) ?? products[0];
  const totalCost = (Number(qty) || 0) * (Number(unitCost) || 0);

  const handleSave = async () => {
    if (!selected) return;
    const paid = paidAmount.trim() === '' ? totalCost : Number(paidAmount) || 0;
    const ok = await onRecordPurchase({
      productId: selected.id,
      supplierName,
      quantity: Number(qty) || 0,
      unitCost: Number(unitCost) || 0,
      paidAmount: paid,
    });
    if (ok) {
      setPaidAmount('');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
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
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{p.name}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <TextInput
          style={styles.input}
          placeholder="Supplier Name"
          value={supplierName}
          onChangeText={setSupplierName}
        />
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.half]}
            placeholder="Quantity"
            keyboardType="numeric"
            value={qty}
            onChangeText={setQty}
          />
          <TextInput
            style={[styles.input, styles.half]}
            placeholder="Unit Cost (৳)"
            keyboardType="numeric"
            value={unitCost}
            onChangeText={setUnitCost}
          />
        </View>
        <TextInput
          style={styles.input}
          placeholder={`Paid Now (default full: ${formatTaka(totalCost)})`}
          keyboardType="numeric"
          value={paidAmount}
          onChangeText={setPaidAmount}
        />

        <Pressable
          style={[styles.btn, products.length === 0 && styles.disabled]}
          disabled={products.length === 0}
          onPress={handleSave}
        >
          <Text style={styles.btnText}>Save Purchase ({formatTaka(totalCost)})</Text>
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
          <View>
            <Text style={styles.histTitle}>
              {pur.productName} × {pur.quantity}
            </Text>
            <Text style={styles.histSub}>
              Supplier: {pur.supplierName} • Paid: {formatTaka(pur.paidAmount)}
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
  },
  histTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  histSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  histAmount: { fontSize: 15, fontWeight: '800', color: colors.blue },
  emptyText: { fontSize: 12, color: colors.muted },
  disabled: { opacity: 0.45 },
});
