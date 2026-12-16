import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AddProductInput, RestockInput, UpdateProductInput } from '../../application/useCases';
import {
  buildReorderList,
  buildReorderText,
  formatTaka,
  getExpiryStatus,
  isLowStock,
} from '../../domain/calculations';
import type { Product, StaffRole } from '../../domain/types';
import { colors } from '../theme';

interface Props {
  shopName: string;
  products: Product[];
  stockValue: number;
  activeRole: StaffRole;
  onRestock: (input: RestockInput) => Promise<boolean>;
  onRestockAllLow: () => Promise<boolean>;
  onAddProduct: (input: AddProductInput) => Promise<boolean>;
  onUpdateProduct: (input: UpdateProductInput) => Promise<boolean>;
  onDeleteProduct: (productId: string) => Promise<boolean>;
}

export function StockScreen({
  shopName,
  products,
  stockValue,
  activeRole,
  onRestock,
  onRestockAllLow,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
}: Props) {
  const isSalesOnly = activeRole === 'sales';
  const reorderItems = !isSalesOnly ? buildReorderList(products) : [];
  const reorderEstCost = reorderItems.reduce((sum, i) => sum + i.estimatedCost, 0);

  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [sell, setSell] = useState('');
  const [qty, setQty] = useState('');
  const [barcode, setBarcode] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [warranty, setWarranty] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCost, setEditCost] = useState('');
  const [editSell, setEditSell] = useState('');
  const [editLow, setEditLow] = useState('');
  const [editBarcode, setEditBarcode] = useState('');
  const [editExpiry, setEditExpiry] = useState('');
  const [editWarranty, setEditWarranty] = useState('');

  const needle = query.trim().toLowerCase();
  const visible = products.filter(
    (p) =>
      p.name.toLowerCase().includes(needle) ||
      p.sku.toLowerCase().includes(needle) ||
      (p.barcode?.toLowerCase().includes(needle) ?? false)
  );

  const handleAdd = async () => {
    const ok = await onAddProduct({
      name,
      category: 'General',
      costPrice: Number(cost) || 0,
      sellPrice: Number(sell) || 0,
      stock: Number(qty) || 0,
      barcode,
      expiryDate,
      warrantyMonths: Number(warranty) || undefined,
    });
    if (ok) {
      setName('');
      setCost('');
      setSell('');
      setQty('');
      setBarcode('');
      setExpiryDate('');
      setWarranty('');
    }
  };

  const startEdit = (product: Product) => {
    setEditingId(product.id);
    setEditName(product.name);
    setEditCost(String(product.costPrice));
    setEditSell(String(product.sellPrice));
    setEditLow(String(product.lowStockThreshold));
    setEditBarcode(product.barcode ?? '');
    setEditExpiry(product.expiryDate ?? '');
    setEditWarranty(product.warrantyMonths ? String(product.warrantyMonths) : '');
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const ok = await onUpdateProduct({
      id: editingId,
      name: editName,
      costPrice: Number(editCost) || 0,
      sellPrice: Number(editSell) || 0,
      lowStockThreshold: Number(editLow) || 0,
      barcode: editBarcode,
      expiryDate: editExpiry,
      warrantyMonths: Number(editWarranty) || undefined,
    });
    if (ok) setEditingId(null);
  };

  const confirmDelete = (product: Product) => {
    Alert.alert('Move to Recycle Bin?', `${product.name} will be moved to Recycle Bin (restorable).`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Move to Trash',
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
      {!isSalesOnly && (
        <View style={styles.banner}>
          <Text style={styles.bannerLabel}>Total Stock Value (at cost)</Text>
          <Text style={styles.bannerValue}>{formatTaka(stockValue)}</Text>
        </View>
      )}

      {!isSalesOnly && reorderItems.length > 0 && (
        <View style={styles.reorderCard}>
          <Text style={styles.reorderTitle}>
            Smart Reorder List ({reorderItems.length} item{reorderItems.length > 1 ? 's' : ''} • Est. {formatTaka(reorderEstCost)})
          </Text>
          {reorderItems.slice(0, 4).map((item) => (
            <Text key={item.productId} style={styles.reorderItem}>
              • {item.productName}: order +{item.suggestedQty} (stock {item.currentStock})
            </Text>
          ))}
          <View style={styles.row}>
            <Pressable
              style={[styles.addBtn, styles.flex]}
              onPress={() => void Share.share({ message: buildReorderText(reorderItems, shopName) })}
            >
              <Text style={styles.addBtnText}>Share Order</Text>
            </Pressable>
            <Pressable style={[styles.restockAllBtn, styles.flex]} onPress={() => void onRestockAllLow()}>
              <Text style={styles.restockAllText}>Restock All Low</Text>
            </Pressable>
          </View>
        </View>
      )}

      {!isSalesOnly && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add New Product</Text>
          <TextInput style={styles.input} placeholder="Product Name" value={name} onChangeText={setName} />
          <View style={styles.row}>
            <TextInput style={[styles.input, styles.flex]} placeholder="Cost ৳" keyboardType="numeric" value={cost} onChangeText={setCost} />
            <TextInput style={[styles.input, styles.flex]} placeholder="Sell ৳" keyboardType="numeric" value={sell} onChangeText={setSell} />
            <TextInput style={[styles.input, styles.flex]} placeholder="Qty" keyboardType="numeric" value={qty} onChangeText={setQty} />
          </View>
          <View style={styles.row}>
            <TextInput style={[styles.input, styles.flex]} placeholder="Barcode (opt)" value={barcode} onChangeText={setBarcode} />
            <TextInput style={[styles.input, styles.flex]} placeholder="Expiry YYYY-MM-DD" value={expiryDate} onChangeText={setExpiryDate} />
            <TextInput style={[styles.input, styles.flex]} placeholder="Warranty (mo)" keyboardType="numeric" value={warranty} onChangeText={setWarranty} />
          </View>
          <Pressable style={styles.addBtn} onPress={handleAdd}>
            <Text style={styles.addBtnText}>+ Add Product</Text>
          </Pressable>
        </View>
      )}

      <Text style={styles.sectionTitle}>Stock List ({visible.length})</Text>
      <TextInput style={styles.input} placeholder="Search name or barcode…" value={query} onChangeText={setQuery} />

      {visible.map((product) => {
        const low = isLowStock(product);
        const expiry = getExpiryStatus(product);
        const editing = editingId === product.id;
        return (
          <View key={product.id} style={styles.itemCard}>
            <View style={styles.itemTop}>
              <View style={styles.info}>
                <Text style={styles.name}>{product.name}</Text>
                <Text style={styles.meta}>
                  {isSalesOnly
                    ? `Sell ${formatTaka(product.sellPrice)}`
                    : `Cost ${formatTaka(product.costPrice)} • Sell ${formatTaka(product.sellPrice)} • Profit ${formatTaka(product.sellPrice - product.costPrice)}`}
                  {product.barcode ? ` • #${product.barcode}` : ''}
                </Text>
                <View style={styles.badgeRow}>
                  <View style={[styles.badge, low ? styles.badgeLow : styles.badgeOk]}>
                    <Text style={[styles.badgeText, low ? styles.badgeTextLow : styles.badgeTextOk]}>
                      {low ? `LOW STOCK: ${product.stock}` : `In Stock: ${product.stock}`}
                    </Text>
                  </View>
                  {expiry === 'expired' && (
                    <View style={[styles.badge, styles.badgeLow]}>
                      <Text style={[styles.badgeText, styles.badgeTextLow]}>EXPIRED</Text>
                    </View>
                  )}
                  {expiry === 'soon' && (
                    <View style={[styles.badge, styles.badgeWarn]}>
                      <Text style={[styles.badgeText, styles.badgeTextWarn]}>
                        Exp {product.expiryDate}
                      </Text>
                    </View>
                  )}
                  {product.warrantyMonths ? (
                    <View style={[styles.badge, styles.badgeInfo]}>
                      <Text style={[styles.badgeText, styles.badgeTextInfo]}>
                        {product.warrantyMonths}m Warranty
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
              <View style={styles.sideBtns}>
                <Pressable
                  style={styles.restockBtn}
                  onPress={() => onRestock({ productId: product.id, addedQty: 5 })}
                >
                  <Text style={styles.restockText}>+5</Text>
                </Pressable>
                {!isSalesOnly && (
                  <Pressable style={styles.editBtn} onPress={() => (editing ? setEditingId(null) : startEdit(product))}>
                    <Text style={styles.editText}>{editing ? 'Close' : 'Edit'}</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {editing && !isSalesOnly && (
              <View style={styles.editBox}>
                <TextInput style={styles.input} placeholder="Name" value={editName} onChangeText={setEditName} />
                <View style={styles.row}>
                  <TextInput style={[styles.input, styles.flex]} placeholder="Cost ৳" keyboardType="numeric" value={editCost} onChangeText={setEditCost} />
                  <TextInput style={[styles.input, styles.flex]} placeholder="Sell ৳" keyboardType="numeric" value={editSell} onChangeText={setEditSell} />
                  <TextInput style={[styles.input, styles.flex]} placeholder="Low at" keyboardType="numeric" value={editLow} onChangeText={setEditLow} />
                </View>
                <View style={styles.row}>
                  <TextInput style={[styles.input, styles.flex]} placeholder="Barcode" value={editBarcode} onChangeText={setEditBarcode} />
                  <TextInput style={[styles.input, styles.flex]} placeholder="YYYY-MM-DD" value={editExpiry} onChangeText={setEditExpiry} />
                  <TextInput style={[styles.input, styles.flex]} placeholder="Warranty mo" keyboardType="numeric" value={editWarranty} onChangeText={setEditWarranty} />
                </View>
                <View style={styles.row}>
                  <Pressable style={[styles.addBtn, styles.flex]} onPress={saveEdit}>
                    <Text style={styles.addBtnText}>Save</Text>
                  </Pressable>
                  <Pressable style={[styles.deleteBtn, styles.flex]} onPress={() => confirmDelete(product)}>
                    <Text style={styles.deleteText}>Trash</Text>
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
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeLow: { backgroundColor: colors.dangerSoft },
  badgeOk: { backgroundColor: colors.successSoft },
  badgeWarn: { backgroundColor: colors.warningSoft },
  badgeInfo: { backgroundColor: colors.blueSoft },
  badgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextLow: { color: colors.danger },
  badgeTextOk: { color: colors.success },
  badgeTextWarn: { color: colors.warning },
  badgeTextInfo: { color: colors.blue },
  sideBtns: { gap: 6 },
  restockBtn: { backgroundColor: colors.brandYellow, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  restockText: { color: colors.ink, fontWeight: '900' },
  editBtn: { backgroundColor: colors.bg, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  editText: { color: colors.ink, fontWeight: '800', fontSize: 12 },
  editBox: { gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
  reorderCard: { backgroundColor: colors.warningSoft, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#FDE68A', gap: 6 },
  reorderTitle: { fontSize: 13, fontWeight: '900', color: colors.ink },
  reorderItem: { fontSize: 12, color: colors.ink },
  restockAllBtn: { backgroundColor: colors.ink, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  restockAllText: { color: colors.brandYellow, fontWeight: '900', fontSize: 12 },
});
