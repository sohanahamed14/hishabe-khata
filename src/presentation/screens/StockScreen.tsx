import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AddProductInput, RestockInput, UpdateProductInput } from '../../application/useCases';
import {
  buildReorderList,
  buildReorderText,
  formatTaka,
  getExpiryStatus,
  isLowStock,
} from '../../domain/calculations';
import type { Product, StaffRole } from '../../domain/types';
import { parseNumberInput, shareText } from '../contactActions';
import { colors } from '../theme';

const UNITS = ['pcs', 'kg', 'g', 'L', 'pack', 'box', 'bag', 'dozen'];
const DEFAULT_CATEGORIES = ['General', 'Grocery', 'Beverage', 'Personal Care', 'Medicine', 'Electronics'];

interface Props {
  shopName: string;
  products: Product[];
  stockValue: number;
  activeRole: StaffRole;
  busy?: boolean;
  onRestock: (input: RestockInput) => Promise<boolean>;
  onRestockAllLow: () => Promise<boolean>;
  onAddProduct: (input: AddProductInput) => Promise<boolean>;
  onUpdateProduct: (input: UpdateProductInput) => Promise<boolean>;
  onDeleteProduct: (productId: string) => Promise<boolean>;
  onError: (msg: string) => void;
}

export function StockScreen({
  shopName,
  products,
  stockValue,
  activeRole,
  busy = false,
  onRestock,
  onRestockAllLow,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onError,
}: Props) {
  const isSalesOnly = activeRole === 'sales';
  const reorderItems = !isSalesOnly ? buildReorderList(products) : [];
  const lowStockReorderCount = reorderItems.filter((i) => i.reason === 'low-stock').length;
  const reorderEstCost = reorderItems.reduce((sum, i) => sum + i.estimatedCost, 0);

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [unit, setUnit] = useState('pcs');
  const [cost, setCost] = useState('');
  const [sell, setSell] = useState('');
  const [qty, setQty] = useState('');
  const [barcode, setBarcode] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [warranty, setWarranty] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editUnit, setEditUnit] = useState('pcs');
  const [editCost, setEditCost] = useState('');
  const [editSell, setEditSell] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editLow, setEditLow] = useState('');
  const [editBarcode, setEditBarcode] = useState('');
  const [editExpiry, setEditExpiry] = useState('');
  const [editWarranty, setEditWarranty] = useState('');

  const filterCategories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const p of products) {
      if (p.category?.trim()) set.add(p.category.trim());
    }
    return [...set];
  }, [products]);

  const categorySuggestions = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const p of products) {
      if (p.category?.trim()) set.add(p.category.trim());
    }
    return [...set];
  }, [products]);

  const activeCategoryFilter = filterCategories.includes(selectedCategory) ? selectedCategory : 'All';

  const needle = query.trim().toLowerCase();
  const visible = products.filter((p) => {
    if (activeCategoryFilter !== 'All' && p.category !== activeCategoryFilter) return false;
    return (
      p.name.toLowerCase().includes(needle) ||
      p.sku.toLowerCase().includes(needle) ||
      p.category.toLowerCase().includes(needle) ||
      (p.barcode?.toLowerCase().includes(needle) ?? false)
    );
  });

  const handleAdd = async () => {
    const parsedCost = cost.trim() === '' ? 0 : parseNumberInput(cost);
    const parsedSell = parseNumberInput(sell);
    const parsedQty = qty.trim() === '' ? 0 : parseNumberInput(qty);
    const parsedWarranty = warranty.trim() === '' ? undefined : parseNumberInput(warranty);
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      onError('Enter a valid non-negative cost price.');
      return;
    }
    if (!Number.isFinite(parsedSell) || parsedSell <= 0) {
      onError('Enter a valid selling price greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty < 0) {
      onError('Enter a valid non-negative stock quantity.');
      return;
    }
    if (parsedWarranty !== undefined && (!Number.isFinite(parsedWarranty) || parsedWarranty < 0)) {
      onError('Enter valid warranty months.');
      return;
    }
    const ok = await onAddProduct({
      name,
      category,
      unit,
      costPrice: parsedCost,
      sellPrice: parsedSell,
      stock: parsedQty,
      barcode,
      expiryDate,
      warrantyMonths: parsedWarranty,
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
    setEditCategory(product.category);
    setEditUnit(product.unit ?? 'pcs');
    setEditCost(String(product.costPrice));
    setEditSell(String(product.sellPrice));
    setEditStock(String(product.stock));
    setEditLow(String(product.lowStockThreshold));
    setEditBarcode(product.barcode ?? '');
    setEditExpiry(product.expiryDate ?? '');
    setEditWarranty(product.warrantyMonths ? String(product.warrantyMonths) : '');
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const parsedCost = parseNumberInput(editCost);
    const parsedSell = parseNumberInput(editSell);
    const parsedStock = parseNumberInput(editStock);
    const parsedLow = editLow.trim() === '' ? 0 : parseNumberInput(editLow);
    const parsedWarranty = editWarranty.trim() === '' ? undefined : parseNumberInput(editWarranty);
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      onError('Enter a valid non-negative cost price.');
      return;
    }
    if (!Number.isFinite(parsedSell) || parsedSell <= 0) {
      onError('Enter a valid selling price greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      onError('Enter a valid non-negative stock count.');
      return;
    }
    if (!Number.isFinite(parsedLow) || parsedLow < 0) {
      onError('Enter a valid low-stock threshold.');
      return;
    }
    if (parsedWarranty !== undefined && (!Number.isFinite(parsedWarranty) || parsedWarranty < 0)) {
      onError('Enter valid warranty months.');
      return;
    }
    const ok = await onUpdateProduct({
      id: editingId,
      name: editName,
      category: editCategory,
      unit: editUnit,
      costPrice: parsedCost,
      sellPrice: parsedSell,
      stock: parsedStock,
      lowStockThreshold: parsedLow,
      barcode: editBarcode,
      expiryDate: editExpiry,
      warrantyMonths: parsedWarranty,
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

  const confirmRestockAll = () => {
    Alert.alert(
      'Restock All Low Items?',
      `Add suggested stock quantities to ${lowStockReorderCount} low-stock product(s)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restock', onPress: () => void onRestockAllLow() },
      ]
    );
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
              {item.reason === 'expiring' ? ' [Expiring]' : ''}
            </Text>
          ))}
          {reorderItems.length > 4 && (
            <Text style={styles.reorderMore}>+{reorderItems.length - 4} more item(s) in Share Order</Text>
          )}
          <View style={styles.row}>
            <Pressable
              style={[styles.addBtn, styles.flex]}
              onPress={() => void shareText(buildReorderText(reorderItems, shopName), onError)}
            >
              <Text style={styles.addBtnText}>Share Order</Text>
            </Pressable>
            {lowStockReorderCount > 0 && (
              <Pressable
                style={[styles.restockAllBtn, styles.flex, busy && styles.disabled]}
                disabled={busy}
                onPress={confirmRestockAll}
              >
                <Text style={styles.restockAllText}>Restock All Low</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}

      {!isSalesOnly && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add New Product</Text>
          <TextInput
            style={styles.input}
            placeholder="Product Name"
            placeholderTextColor={colors.muted}
            value={name}
            onChangeText={setName}
          />
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="Category (e.g. Grocery)"
              placeholderTextColor={colors.muted}
              value={category}
              onChangeText={setCategory}
            />
            <TextInput
              style={[styles.input, styles.unitInput]}
              placeholder="Unit"
              placeholderTextColor={colors.muted}
              value={unit}
              onChangeText={setUnit}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipStrip}>
            {categorySuggestions.map((cat) => (
              <Pressable
                key={cat}
                style={[styles.miniChip, category === cat && styles.miniChipActive]}
                onPress={() => setCategory(cat)}
              >
                <Text style={[styles.miniChipText, category === cat && styles.miniChipTextActive]}>
                  {cat}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipStrip}>
            {UNITS.map((u) => (
              <Pressable
                key={u}
                style={[styles.unitChip, unit === u && styles.unitChipActive]}
                onPress={() => setUnit(u)}
              >
                <Text style={[styles.unitChipText, unit === u && styles.unitChipTextActive]}>
                  {u}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="Cost ৳"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              value={cost}
              onChangeText={setCost}
            />
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="Sell ৳"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              value={sell}
              onChangeText={setSell}
            />
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder={`Qty (${unit || 'pcs'})`}
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              value={qty}
              onChangeText={setQty}
            />
          </View>
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="Barcode (opt)"
              placeholderTextColor={colors.muted}
              value={barcode}
              onChangeText={setBarcode}
            />
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="Expiry YYYY-MM-DD"
              placeholderTextColor={colors.muted}
              value={expiryDate}
              onChangeText={setExpiryDate}
            />
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="Warranty (mo)"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              value={warranty}
              onChangeText={setWarranty}
            />
          </View>
          <Pressable
            style={[styles.addBtn, busy && styles.disabled]}
            disabled={busy}
            onPress={() => void handleAdd()}
          >
            <Text style={styles.addBtnText}>{busy ? 'Saving…' : '+ Add Product'}</Text>
          </Pressable>
        </View>
      )}

      <Text style={styles.sectionTitle}>Stock List ({visible.length})</Text>
      <TextInput
        style={styles.input}
        placeholder="Search name, category, or barcode…"
        placeholderTextColor={colors.muted}
        value={query}
        onChangeText={setQuery}
      />

      {filterCategories.length > 2 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipStrip}>
          {filterCategories.map((cat) => (
            <Pressable
              key={cat}
              style={[styles.filterChip, activeCategoryFilter === cat && styles.filterChipActive]}
              onPress={() => setSelectedCategory(cat)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  activeCategoryFilter === cat && styles.filterChipTextActive,
                ]}
              >
                {cat}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {visible.map((product) => {
        const low = isLowStock(product);
        const expiry = getExpiryStatus(product);
        const editing = editingId === product.id;
        const unitLabel = product.unit ?? 'pcs';
        return (
          <View key={product.id} style={styles.itemCard}>
            <View style={styles.itemTop}>
              <View style={styles.info}>
                <Text style={styles.name}>{product.name}</Text>
                <Text style={styles.meta}>
                  {product.category} •{' '}
                  {isSalesOnly
                    ? `Sell ${formatTaka(product.sellPrice)}/${unitLabel}`
                    : `Cost ${formatTaka(product.costPrice)} • Sell ${formatTaka(product.sellPrice)}/${unitLabel} • Profit ${formatTaka(product.sellPrice - product.costPrice)}`}
                  {product.barcode ? ` • #${product.barcode}` : ''}
                </Text>
                <View style={styles.badgeRow}>
                  <View style={[styles.badge, low ? styles.badgeLow : styles.badgeOk]}>
                    <Text style={[styles.badgeText, low ? styles.badgeTextLow : styles.badgeTextOk]}>
                      {low ? `LOW: ${product.stock} ${unitLabel}` : `Stock: ${product.stock} ${unitLabel}`}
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
              {!isSalesOnly && (
                <View style={styles.sideBtns}>
                  <Pressable
                    style={[styles.restockBtn, busy && styles.disabled]}
                    disabled={busy}
                    onPress={() => void onRestock({ productId: product.id, addedQty: 5 })}
                  >
                    <Text style={styles.restockText}>+5</Text>
                  </Pressable>
                  <Pressable
                    style={styles.editBtn}
                    onPress={() => (editing ? setEditingId(null) : startEdit(product))}
                  >
                    <Text style={styles.editText}>{editing ? 'Close' : 'Edit'}</Text>
                  </Pressable>
                </View>
              )}
            </View>

            {editing && !isSalesOnly && (
              <View style={styles.editBox}>
                <TextInput
                  style={styles.input}
                  placeholder="Name"
                  placeholderTextColor={colors.muted}
                  value={editName}
                  onChangeText={setEditName}
                />
                <View style={styles.row}>
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Category"
                    placeholderTextColor={colors.muted}
                    value={editCategory}
                    onChangeText={setEditCategory}
                  />
                  <TextInput
                    style={[styles.input, styles.unitInput]}
                    placeholder="Unit"
                    placeholderTextColor={colors.muted}
                    value={editUnit}
                    onChangeText={setEditUnit}
                  />
                </View>
                <View style={styles.row}>
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Cost ৳"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={editCost}
                    onChangeText={setEditCost}
                  />
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Sell ৳"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={editSell}
                    onChangeText={setEditSell}
                  />
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Stock"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={editStock}
                    onChangeText={setEditStock}
                  />
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Low at"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={editLow}
                    onChangeText={setEditLow}
                  />
                </View>
                <View style={styles.row}>
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Barcode"
                    placeholderTextColor={colors.muted}
                    value={editBarcode}
                    onChangeText={setEditBarcode}
                  />
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.muted}
                    value={editExpiry}
                    onChangeText={setEditExpiry}
                  />
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Warranty mo"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={editWarranty}
                    onChangeText={setEditWarranty}
                  />
                </View>
                <View style={styles.row}>
                  <Pressable
                    style={[styles.addBtn, styles.flex, busy && styles.disabled]}
                    disabled={busy}
                    onPress={() => void saveEdit()}
                  >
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
  unitInput: { width: 82 },
  chipStrip: { gap: 6, paddingVertical: 2 },
  miniChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  miniChipActive: { backgroundColor: colors.brandYellowSoft, borderColor: colors.brandYellowDark },
  miniChipText: { fontSize: 11, fontWeight: '700', color: colors.muted },
  miniChipTextActive: { color: colors.ink, fontWeight: '900' },
  unitChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  unitChipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  unitChipText: { fontSize: 11, fontWeight: '700', color: colors.ink },
  unitChipTextActive: { color: colors.brandYellow, fontWeight: '900' },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  filterChipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  filterChipText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  filterChipTextActive: { color: colors.brandYellow, fontWeight: '900' },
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
    color: colors.ink,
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
  reorderMore: { fontSize: 11, fontWeight: '700', color: colors.warning },
  restockAllBtn: { backgroundColor: colors.ink, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  restockAllText: { color: colors.brandYellow, fontWeight: '900', fontSize: 12 },
  disabled: { opacity: 0.45 },
});
