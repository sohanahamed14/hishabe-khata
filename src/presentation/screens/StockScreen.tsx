import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AddProductInput, RestockInput, UpdateProductInput } from '../../application/useCases';
import { formatTaka, isLowStock } from '../../domain/calculations';
import type { Product } from '../../domain/types';
import { colors } from '../theme';

interface Props {
  products: Product[];
  stockValue: number;
  onRestock: (input: RestockInput) => Promise<boolean>;
  onAddProduct: (input: AddProductInput) => Promise<boolean>;
  onUpdateProduct: (input: UpdateProductInput) => Promise<boolean>;
  onDeleteProduct: (productId: string) => Promise<boolean>;
}

export function StockScreen({
  products,
  stockValue,
  onRestock,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
}: Props) {
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [sell, setSell] = useState('');
  const [qty, setQty] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCost, setEditCost] = useState('');
  const [editSell, setEditSell] = useState('');
  const [editLow, setEditLow] = useState('');

  const visible = products.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));

  const handleAdd = async () => {
    const ok = await onAddProduct({
      name,
      category: 'General',
      costPrice: Number(cost) || 0,
      sellPrice: Number(sell) || 0,
      stock: Number(qty) || 0,
    });
    if (ok) {
      setName('');
      setCost('');
      setSell('');
      setQty('');
    }
  };

  const startEdit = (product: Product) => {
    setEditingId(product.id);
    setEditName(product.name);
    setEditCost(String(product.costPrice));
    setEditSell(String(product.sellPrice));
    setEditLow(String(product.lowStockThreshold));
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const ok = await onUpdateProduct({
      id: editingId,
      name: editName,
      costPrice: Number(editCost) || 0,
      sellPrice: Number(editSell) || 0,
      lowStockThreshold: Number(editLow) || 0,
    });
    if (ok) setEditingId(null);
  };

  const confirmDelete = (product: Product) => {
    Alert.alert('Delete product?', `${product.name} will be removed. Past sales stay in history.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void onDeleteProduct(product.id);
          setEditingId(null);
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.banner}>
        <Text style={styles.bannerLabel}>Total Stock Value (at cost)</Text>
        <Text style={styles.bannerValue}>{formatTaka(stockValue)}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Add New Product</Text>
        <TextInput style={styles.input} placeholder="Product Name" value={name} onChangeText={setName} />
        <View style={styles.row}>
          <TextInput style={[styles.input, styles.flex]} placeholder="Cost ৳" keyboardType="numeric" value={cost} onChangeText={setCost} />
          <TextInput style={[styles.input, styles.flex]} placeholder="Sell ৳" keyboardType="numeric" value={sell} onChangeText={setSell} />
          <TextInput style={[styles.input, styles.flex]} placeholder="Qty" keyboardType="numeric" value={qty} onChangeText={setQty} />
        </View>
        <Pressable style={styles.addBtn} onPress={handleAdd}>
          <Text style={styles.addBtnText}>+ Add Product</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Stock List ({visible.length})</Text>
      <TextInput style={styles.input} placeholder="Search product…" value={query} onChangeText={setQuery} />

      {visible.map((product) => {
        const low = isLowStock(product);
        const editing = editingId === product.id;
        return (
          <View key={product.id} style={styles.itemCard}>
            <View style={styles.itemTop}>
              <View style={styles.info}>
                <Text style={styles.name}>{product.name}</Text>
                <Text style={styles.meta}>
                  Cost {formatTaka(product.costPrice)} • Sell {formatTaka(product.sellPrice)} • Profit{' '}
                  {formatTaka(product.sellPrice - product.costPrice)}
                </Text>
                <View style={[styles.badge, low ? styles.badgeLow : styles.badgeOk]}>
                  <Text style={[styles.badgeText, low ? styles.badgeTextLow : styles.badgeTextOk]}>
                    {low ? `LOW STOCK: ${product.stock}` : `In Stock: ${product.stock}`}
                  </Text>
                </View>
              </View>
              <View style={styles.sideBtns}>
                <Pressable
                  style={styles.restockBtn}
                  onPress={() => onRestock({ productId: product.id, addedQty: 5 })}
                >
                  <Text style={styles.restockText}>+5</Text>
                </Pressable>
                <Pressable style={styles.editBtn} onPress={() => (editing ? setEditingId(null) : startEdit(product))}>
                  <Text style={styles.editText}>{editing ? 'Close' : 'Edit'}</Text>
                </Pressable>
              </View>
            </View>

            {editing && (
              <View style={styles.editBox}>
                <TextInput style={styles.input} placeholder="Name" value={editName} onChangeText={setEditName} />
                <View style={styles.row}>
                  <TextInput style={[styles.input, styles.flex]} placeholder="Cost ৳" keyboardType="numeric" value={editCost} onChangeText={setEditCost} />
                  <TextInput style={[styles.input, styles.flex]} placeholder="Sell ৳" keyboardType="numeric" value={editSell} onChangeText={setEditSell} />
                  <TextInput style={[styles.input, styles.flex]} placeholder="Low at" keyboardType="numeric" value={editLow} onChangeText={setEditLow} />
                </View>
                <View style={styles.row}>
                  <Pressable style={[styles.addBtn, styles.flex]} onPress={saveEdit}>
                    <Text style={styles.addBtnText}>Save</Text>
                  </Pressable>
                  <Pressable style={[styles.deleteBtn, styles.flex]} onPress={() => confirmDelete(product)}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 6 },
  banner: { backgroundColor: colors.ink, padding: 14, borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bannerLabel: { color: '#D1D5DB', fontSize: 13, fontWeight: '600' },
  bannerValue: { color: colors.brandYellow, fontSize: 18, fontWeight: '900' },
  card: { backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.bg,
  },
  addBtn: { backgroundColor: colors.brandYellow, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  addBtnText: { color: colors.ink, fontWeight: '800' },
  deleteBtn: { backgroundColor: colors.dangerSoft, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  deleteText: { color: colors.danger, fontWeight: '800' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  itemCard: { backgroundColor: colors.surface, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, gap: 10 },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  info: { flex: 1, gap: 4 },
  name: { fontSize: 14, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeLow: { backgroundColor: colors.dangerSoft },
  badgeOk: { backgroundColor: colors.successSoft },
  badgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextLow: { color: colors.danger },
  badgeTextOk: { color: colors.success },
  sideBtns: { gap: 6 },
  restockBtn: { backgroundColor: colors.brandYellow, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  restockText: { color: colors.ink, fontWeight: '900' },
  editBtn: { backgroundColor: colors.bg, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  editText: { color: colors.ink, fontWeight: '800', fontSize: 12 },
  editBox: { gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
});
