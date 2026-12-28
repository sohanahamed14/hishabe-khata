import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type {
  AddProductInput,
  AdjustStockInput,
  RestockInput,
  UpdateProductInput,
} from '../../application/useCases';
import {
  buildPriceListText,
  buildReorderList,
  buildReorderText,
  formatDate,
  formatTaka,
  getExpiryStatus,
  isLowStock,
} from '../../domain/calculations';
import type { Product, ShopProfile, StaffRole, StockAdjustReason, StockLog } from '../../domain/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  HeroCard,
  Input,
  LoadMoreButton,
  SearchBar,
  SectionHeader,
  SheetModal,
} from '../components/ui';
import { confirmAction, parseNumberInput, shareText } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { radius, useTheme, useThemedStyles, type Palette } from '../theme';

const UNITS = ['pcs', 'kg', 'g', 'L', 'pack', 'box', 'bag', 'dozen'];
const DEFAULT_CATEGORIES = ['General', 'Grocery', 'Beverage', 'Personal Care', 'Medicine', 'Electronics'];
const ADJUST_REASONS: { key: StockAdjustReason; label: string; neg: boolean }[] = [
  { key: 'damage', label: 'Damage', neg: true },
  { key: 'expired', label: 'Expired', neg: true },
  { key: 'lost', label: 'Lost', neg: true },
  { key: 'recount', label: 'Recount −', neg: true },
  { key: 'found', label: 'Found +', neg: false },
];
const PAGE_SIZE = 25;

interface Props {
  lang: Lang;
  shop: ShopProfile;
  shopName: string;
  products: Product[];
  stockLogs: StockLog[];
  stockValue: number;
  stockLoss: number;
  activeRole: StaffRole;
  initialStatusFilter?: 'all' | 'low' | 'out' | 'expiring';
  busy?: boolean;
  onRestock: (input: RestockInput) => Promise<boolean>;
  onAdjustStock: (input: AdjustStockInput) => Promise<boolean>;
  onRestockAllLow: () => Promise<boolean>;
  onAddProduct: (input: AddProductInput) => Promise<boolean>;
  onUpdateProduct: (input: UpdateProductInput) => Promise<boolean>;
  onDeleteProduct: (productId: string) => Promise<boolean>;
  onError: (msg: string) => void;
}

const ProductItemRow = memo(function ProductItemRow({
  product,
  isSalesOnly,
  busy,
  onRestock,
  onAdjust,
  onEdit,
  adjustLabel,
  editLabel,
}: {
  product: Product;
  isSalesOnly: boolean;
  busy: boolean;
  onRestock: (id: string) => void;
  onAdjust: (p: Product) => void;
  onEdit: (p: Product) => void;
  adjustLabel: string;
  editLabel: string;
}) {
  const styles = useThemedStyles(createStyles);
  const low = isLowStock(product);
  const expiry = getExpiryStatus(product);
  const unitLabel = product.unit ?? 'pcs';
  const margin =
    product.sellPrice > 0
      ? Math.round(((product.sellPrice - product.costPrice) / product.sellPrice) * 100)
      : 0;

  return (
    <Card>
      <View style={styles.itemTop}>
        <View style={styles.info}>
          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.meta}>
            {product.category} •{' '}
            {isSalesOnly
              ? `Sell ${formatTaka(product.sellPrice)}/${unitLabel}`
              : `Cost ${formatTaka(product.costPrice)} • Sell ${formatTaka(product.sellPrice)}/${unitLabel} • ${margin}%`}
            {product.barcode ? ` • #${product.barcode}` : ''}
          </Text>
          <View style={styles.badgeRow}>
            <Badge
              label={low ? `LOW: ${product.stock} ${unitLabel}` : `Stock: ${product.stock} ${unitLabel}`}
              tone={low ? 'danger' : 'success'}
            />
            {expiry === 'expired' && <Badge label="EXPIRED" tone="danger" />}
            {expiry === 'soon' && <Badge label={`Exp ${product.expiryDate}`} tone="warning" />}
            {product.warrantyMonths ? (
              <Badge label={`${product.warrantyMonths}m Warranty`} tone="info" />
            ) : null}
          </View>
        </View>
        {!isSalesOnly && (
          <View style={styles.sideBtns}>
            <Button label="+5" compact disabled={busy} onPress={() => onRestock(product.id)} />
            <View style={styles.miniActionRow}>
              <Button label={adjustLabel} tone="soft" compact onPress={() => onAdjust(product)} />
              <Button label={editLabel} tone="soft" compact onPress={() => onEdit(product)} />
            </View>
          </View>
        )}
      </View>
    </Card>
  );
});

export function StockScreen({
  lang,
  shop,
  shopName,
  products,
  stockLogs,
  stockValue,
  stockLoss,
  activeRole,
  initialStatusFilter,
  busy = false,
  onRestock,
  onAdjustStock,
  onRestockAllLow,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onError,
}: Props) {
  const { colors: c } = useTheme();
  const styles = useThemedStyles(createStyles);
  const t = copy[lang];
  const isSalesOnly = activeRole === 'sales';
  const reorderItems = useMemo(() => (!isSalesOnly ? buildReorderList(products) : []), [products, isSalesOnly]);
  const lowStockReorderCount = reorderItems.filter((i) => i.reason === 'low-stock').length;
  const reorderEstCost = reorderItems.reduce((sum, i) => sum + i.estimatedCost, 0);

  const [showAddForm, setShowAddForm] = useState(false);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'low' | 'out' | 'expiring'>(
    initialStatusFilter ?? 'all'
  );
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      setLimit(PAGE_SIZE);
    }
  }, [initialStatusFilter]);

  // Add form
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [unit, setUnit] = useState('pcs');
  const [cost, setCost] = useState('');
  const [sell, setSell] = useState('');
  const [qty, setQty] = useState('');
  const [barcode, setBarcode] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [warranty, setWarranty] = useState('');

  // Edit modal
  const [editing, setEditing] = useState<Product | null>(null);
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

  // Adjust / Damage modal
  const [adjusting, setAdjusting] = useState<Product | null>(null);
  const [adjustReason, setAdjustReason] = useState<StockAdjustReason>('damage');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustNote, setAdjustNote] = useState('');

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

  const statusCounts = useMemo(() => {
    let low = 0;
    let out = 0;
    let expiring = 0;
    for (const p of products) {
      if (p.stock <= 0) out += 1;
      else if (isLowStock(p)) low += 1;
      const exp = getExpiryStatus(p);
      if (exp === 'soon' || exp === 'expired') expiring += 1;
    }
    return { all: products.length, low, out, expiring };
  }, [products]);

  const activeCategoryFilter = filterCategories.includes(selectedCategory) ? selectedCategory : 'All';
  const needle = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      products.filter((p) => {
        if (statusFilter === 'out' && p.stock > 0) return false;
        if (statusFilter === 'low' && (p.stock <= 0 || !isLowStock(p))) return false;
        if (statusFilter === 'expiring') {
          const exp = getExpiryStatus(p);
          if (exp !== 'soon' && exp !== 'expired') return false;
        }
        if (activeCategoryFilter !== 'All' && p.category !== activeCategoryFilter) return false;
        if (!needle) return true;
        return (
          p.name.toLowerCase().includes(needle) ||
          p.sku.toLowerCase().includes(needle) ||
          p.category.toLowerCase().includes(needle) ||
          (p.barcode?.toLowerCase().includes(needle) ?? false)
        );
      }),
    [products, statusFilter, activeCategoryFilter, needle]
  );

  const visible = filtered.slice(0, limit);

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
      setShowAddForm(false);
    }
  };

  const openEdit = useCallback((product: Product) => {
    setEditing(product);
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
  }, []);

  const handleQuickRestock = useCallback(
    (id: string) => void onRestock({ productId: id, addedQty: 5 }),
    [onRestock]
  );

  const openAdjust = useCallback((p: Product) => {
    setAdjusting(p);
    setAdjustReason('damage');
    setAdjustQty('');
    setAdjustNote('');
  }, []);

  const saveEdit = async () => {
    if (!editing) return;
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
      id: editing.id,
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
    if (ok) setEditing(null);
  };

  const submitAdjust = async () => {
    if (!adjusting) return;
    const raw = parseNumberInput(adjustQty);
    if (!Number.isFinite(raw) || raw <= 0) {
      onError('Enter a valid positive adjustment quantity.');
      return;
    }
    const meta = ADJUST_REASONS.find((r) => r.key === adjustReason);
    const delta = meta?.neg ? -raw : raw;
    const ok = await onAdjustStock({
      productId: adjusting.id,
      delta,
      reason: adjustReason,
      note: adjustNote,
    });
    if (ok) {
      setAdjusting(null);
      setAdjustQty('');
      setAdjustNote('');
    }
  };

  const confirmDelete = (product: Product) => {
    confirmAction(
      'Move to Recycle Bin?',
      `${product.name} will be moved to Recycle Bin (restorable).`,
      () => {
        void onDeleteProduct(product.id);
        setEditing(null);
      },
      { confirmLabel: 'Move to Trash', cancelLabel: t.cancel, destructive: true }
    );
  };

  const confirmRestockAll = () => {
    confirmAction(
      'Restock All Low Items?',
      `Add suggested stock quantities to ${lowStockReorderCount} low-stock product(s)?`,
      () => onRestockAllLow(),
      { confirmLabel: 'Restock', cancelLabel: t.cancel }
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {!isSalesOnly && (
        <HeroCard
          label="Total Stock Value (at cost)"
          value={formatTaka(stockValue)}
          sub={`${products.length} product(s)${stockLoss > 0 ? ` • Today loss: ${formatTaka(stockLoss)}` : ''}`}
          right={
            <Button
              label={`Logs (${stockLogs.length})`}
              tone="soft"
              compact
              onPress={() => setShowLogsModal(true)}
            />
          }
        />
      )}

      {!isSalesOnly && reorderItems.length > 0 && (
        <View style={styles.reorderCard}>
          <Text style={styles.reorderTitle}>
            Smart Reorder ({reorderItems.length} • Est. {formatTaka(reorderEstCost)})
          </Text>
          {reorderItems.slice(0, 3).map((item) => (
            <Text key={item.productId} style={styles.reorderItem}>
              • {item.productName}: +{item.suggestedQty} (stock {item.currentStock})
              {item.reason === 'expiring' ? ' [Expiring]' : ''}
            </Text>
          ))}
          {reorderItems.length > 3 && (
            <Text style={styles.reorderMore}>+{reorderItems.length - 3} more in Share Order</Text>
          )}
          <View style={styles.row}>
            <Button
              style={styles.flex}
              label="Share Order"
              compact
              onPress={() => void shareText(buildReorderText(reorderItems, shopName), onError)}
            />
            {lowStockReorderCount > 0 && (
              <Button
                style={styles.flex}
                label="Restock All Low"
                tone="dark"
                compact
                disabled={busy}
                onPress={confirmRestockAll}
              />
            )}
          </View>
        </View>
      )}

      <SectionHeader
        title="Inventory"
        count={filtered.length}
        action={
          <View style={styles.row}>
            {products.length > 0 && (
              <Button
                label={t.priceList}
                tone="soft"
                compact
                onPress={() => void shareText(buildPriceListText(products, shop, lang), onError)}
              />
            )}
            {!isSalesOnly && (
              <Button
                label={showAddForm ? t.close : t.addProduct}
                tone={showAddForm ? 'soft' : 'primary'}
                compact
                onPress={() => setShowAddForm((prev) => !prev)}
              />
            )}
          </View>
        }
      />

      {!isSalesOnly && showAddForm && (
        <Card>
          <Text style={styles.cardTitle}>Add New Product</Text>
          <Input placeholder="Product Name" value={name} onChangeText={setName} />
          <View style={styles.row}>
            <Input
              style={styles.flex}
              placeholder="Category"
              value={category}
              onChangeText={setCategory}
            />
            <Input
              style={styles.unitInput}
              placeholder="Unit"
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
            <Input style={styles.flex} placeholder="Cost ৳" keyboardType="numeric" value={cost} onChangeText={setCost} />
            <Input style={styles.flex} placeholder="Sell ৳" keyboardType="numeric" value={sell} onChangeText={setSell} />
            <Input style={styles.flex} placeholder={`Qty (${unit || 'pcs'})`} keyboardType="numeric" value={qty} onChangeText={setQty} />
          </View>
          {(() => {
            const cVal = cost.trim() === '' ? 0 : parseNumberInput(cost);
            const sVal = parseNumberInput(sell);
            if (!Number.isFinite(cVal) || !Number.isFinite(sVal) || sVal <= 0) return null;
            const profit = Math.round((sVal - cVal) * 100) / 100;
            const margin = Math.round(((sVal - cVal) / sVal) * 100);
            if (profit < 0) return <Badge label={`${t.belowCostWarn} (${formatTaka(profit)})`} tone="danger" />;
            return (
              <Badge
                label={`${t.unitMargin}: +${formatTaka(profit)} (${margin}%)`}
                tone={margin >= 10 ? 'success' : 'warning'}
              />
            );
          })()}
          <View style={styles.row}>
            <Input style={styles.flex} placeholder="Barcode (opt)" value={barcode} onChangeText={setBarcode} />
            <Input style={styles.flex} placeholder="YYYY-MM-DD" value={expiryDate} onChangeText={setExpiryDate} />
            <Input style={styles.flex} placeholder="Warranty mo" keyboardType="numeric" value={warranty} onChangeText={setWarranty} />
          </View>
          <Button label={busy ? 'Saving…' : t.addProduct} disabled={busy} onPress={() => void handleAdd()} />
        </Card>
      )}

      <SearchBar
        placeholder="Search name, category, or barcode…"
        value={query}
        onChangeText={(txt) => {
          setQuery(txt);
          setLimit(PAGE_SIZE);
        }}
      />

      {products.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipStrip}>
          {(
            [
              { key: 'all', label: `${t.stockAll} (${statusCounts.all})` },
              { key: 'low', label: `${t.stockLow} (${statusCounts.low})` },
              { key: 'out', label: `${t.stockOut} (${statusCounts.out})` },
              { key: 'expiring', label: `${t.stockExpiring} (${statusCounts.expiring})` },
            ] as const
          ).map((chip) => (
            <Pressable
              key={chip.key}
              style={[styles.filterChip, statusFilter === chip.key && styles.filterChipActive]}
              onPress={() => {
                setStatusFilter(chip.key);
                setLimit(PAGE_SIZE);
              }}
            >
              <Text style={[styles.filterChipText, statusFilter === chip.key && styles.filterChipTextActive]}>
                {chip.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {filterCategories.length > 2 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipStrip}>
          {filterCategories.map((cat) => (
            <Pressable
              key={cat}
              style={[styles.filterChip, activeCategoryFilter === cat && styles.filterChipActive]}
              onPress={() => {
                setSelectedCategory(cat);
                setLimit(PAGE_SIZE);
              }}
            >
              <Text style={[styles.filterChipText, activeCategoryFilter === cat && styles.filterChipTextActive]}>
                {cat}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {visible.length === 0 ? (
        <EmptyState
          icon="◫"
          title="No products found"
          subtitle={isSalesOnly ? 'Ask owner to add items.' : 'Tap + Add Product to build your catalog.'}
        />
      ) : (
        <>
          {visible.map((product) => (
            <ProductItemRow
              key={product.id}
              product={product}
              isSalesOnly={isSalesOnly}
              busy={busy}
              adjustLabel={t.adjustStock}
              editLabel={t.edit}
              onRestock={handleQuickRestock}
              onAdjust={openAdjust}
              onEdit={openEdit}
            />
          ))}
          <LoadMoreButton
            shown={visible.length}
            total={filtered.length}
            onPress={() => setLimit((prev) => prev + PAGE_SIZE)}
          />
        </>
      )}

      <SheetModal
        visible={Boolean(editing)}
        title={editing ? `Edit: ${editing.name}` : 'Edit Product'}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <>
            <Input placeholder="Name" value={editName} onChangeText={setEditName} />
            <View style={styles.row}>
              <Input style={styles.flex} placeholder="Category" value={editCategory} onChangeText={setEditCategory} />
              <Input style={styles.unitInput} placeholder="Unit" value={editUnit} onChangeText={setEditUnit} />
            </View>
            <View style={styles.row}>
              <Input style={styles.flex} placeholder="Cost ৳" keyboardType="numeric" value={editCost} onChangeText={setEditCost} />
              <Input style={styles.flex} placeholder="Sell ৳" keyboardType="numeric" value={editSell} onChangeText={setEditSell} />
            </View>
            {(() => {
              const cVal = parseNumberInput(editCost);
              const sVal = parseNumberInput(editSell);
              if (!Number.isFinite(cVal) || !Number.isFinite(sVal) || sVal <= 0) return null;
              const profit = Math.round((sVal - cVal) * 100) / 100;
              const margin = Math.round(((sVal - cVal) / sVal) * 100);
              if (profit < 0) return <Badge label={`${t.belowCostWarn} (${formatTaka(profit)})`} tone="danger" />;
              return (
                <Badge
                  label={`${t.unitMargin}: +${formatTaka(profit)} (${margin}%)`}
                  tone={margin >= 10 ? 'success' : 'warning'}
                />
              );
            })()}
            <View style={styles.row}>
              <Input style={styles.flex} placeholder="Stock" keyboardType="numeric" value={editStock} onChangeText={setEditStock} />
              <Input style={styles.flex} placeholder="Low at" keyboardType="numeric" value={editLow} onChangeText={setEditLow} />
            </View>
            <View style={styles.row}>
              <Input style={styles.flex} placeholder="Barcode" value={editBarcode} onChangeText={setEditBarcode} />
              <Input style={styles.flex} placeholder="Expiry YYYY-MM-DD" value={editExpiry} onChangeText={setEditExpiry} />
              <Input style={styles.flex} placeholder="Warranty" keyboardType="numeric" value={editWarranty} onChangeText={setEditWarranty} />
            </View>
            <View style={styles.row}>
              <Button style={styles.flex} label={t.save} disabled={busy} onPress={() => void saveEdit()} />
              <Button style={styles.flex} label={t.trashAction} tone="danger" onPress={() => confirmDelete(editing)} />
            </View>
          </>
        )}
      </SheetModal>

      <SheetModal
        visible={Boolean(adjusting)}
        title={adjusting ? `Stock Adjust: ${adjusting.name}` : 'Stock Adjust'}
        onClose={() => setAdjusting(null)}
      >
        {adjusting && (
          <>
            <Text style={styles.meta}>
              Current stock: {adjusting.stock} {adjusting.unit ?? 'pcs'} • Cost {formatTaka(adjusting.costPrice)}
            </Text>
            <View style={styles.chipWrap}>
              {ADJUST_REASONS.map((r) => (
                <Pressable
                  key={r.key}
                  style={[styles.unitChip, adjustReason === r.key && styles.unitChipActive]}
                  onPress={() => setAdjustReason(r.key)}
                >
                  <Text style={[styles.unitChipText, adjustReason === r.key && styles.unitChipTextActive]}>
                    {r.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Input
              placeholder={`Quantity (${adjusting.unit ?? 'pcs'})`}
              keyboardType="numeric"
              value={adjustQty}
              onChangeText={setAdjustQty}
            />
            <Input
              placeholder="Note (optional, e.g. Broken seal)"
              value={adjustNote}
              onChangeText={setAdjustNote}
            />
            <Button
              label={busy ? 'Saving…' : 'Save Stock Adjustment'}
              disabled={busy}
              onPress={() => void submitAdjust()}
            />
          </>
        )}
      </SheetModal>

      <SheetModal
        visible={showLogsModal}
        title={`Stock Activity Log (${stockLogs.length})`}
        onClose={() => setShowLogsModal(false)}
      >
        {stockLogs.length === 0 ? (
          <EmptyState icon="◫" title="No stock adjustments yet" subtitle="Damage, expiry, restock & return logs appear here." />
        ) : (
          stockLogs.slice(0, 40).map((log) => (
            <View key={log.id} style={styles.logRow}>
              <View style={styles.flex}>
                <Text style={styles.logTitle} numberOfLines={1}>
                  {log.productName}
                </Text>
                <Text style={styles.meta}>
                  {formatDate(log.createdAt)} • {log.reason.toUpperCase()}
                  {log.note ? ` • ${log.note}` : ''}
                </Text>
              </View>
              <View style={styles.logRight}>
                <Text style={[styles.logDelta, { color: log.delta >= 0 ? c.success : c.danger }]}>
                  {log.delta >= 0 ? '+' : ''}
                  {log.delta} {log.unit ?? 'pcs'}
                </Text>
                {log.costImpact < 0 && (
                  <Text style={styles.logLoss}>{formatTaka(log.costImpact)}</Text>
                )}
              </View>
            </View>
          ))
        )}
      </SheetModal>
    </ScrollView>
  );
}

const createStyles = (colors: Palette) => ({
    container: { padding: 14, gap: 10, paddingBottom: 108 },
    flex: { flex: 1 },
    row: { flexDirection: 'row' as const, gap: 6 },
    unitInput: { width: 82 },
    chipStrip: { gap: 6, paddingVertical: 2 },
    chipWrap: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 6 },
    miniChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
    miniChipActive: { backgroundColor: colors.brandYellowSoft, borderColor: colors.brandYellowDark },
    miniChipText: { fontSize: 11, fontWeight: '700' as const, color: colors.muted },
    miniChipTextActive: { color: colors.ink, fontWeight: '900' as const },
    unitChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.xs, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.borderStrong },
    unitChipActive: { backgroundColor: colors.chipActiveBg, borderColor: colors.chipActiveBg },
    unitChipText: { fontSize: 11, fontWeight: '700' as const, color: colors.ink },
    unitChipTextActive: { color: colors.chipActiveFg, fontWeight: '900' as const },
    filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
    filterChipActive: { backgroundColor: colors.chipActiveBg, borderColor: colors.chipActiveBg },
    filterChipText: { fontSize: 12, fontWeight: '700' as const, color: colors.muted },
    filterChipTextActive: { color: colors.chipActiveFg, fontWeight: '900' as const },
    cardTitle: { fontSize: 14, fontWeight: '800' as const, color: colors.ink },
    itemTop: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10 },
    info: { flex: 1, gap: 4 },
    name: { fontSize: 14, fontWeight: '800' as const, color: colors.ink },
    meta: { fontSize: 11, color: colors.muted },
    badgeRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 5 },
    sideBtns: { gap: 5, alignItems: 'stretch' as const },
    miniActionRow: { flexDirection: 'row' as const, gap: 4 },
    reorderCard: {
      backgroundColor: colors.warningSoft,
      padding: 12,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.brandYellowDark,
      gap: 6,
    },
    reorderTitle: { fontSize: 13, fontWeight: '900' as const, color: colors.ink },
    reorderItem: { fontSize: 12, color: colors.ink },
    reorderMore: { fontSize: 11, fontWeight: '700' as const, color: colors.warning },
    logRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 8,
    },
    logTitle: { fontSize: 13, fontWeight: '800' as const, color: colors.ink },
    logRight: { alignItems: 'flex-end' as const },
    logDelta: { fontSize: 13, fontWeight: '900' as const },
    logLoss: { fontSize: 10, fontWeight: '700' as const, color: colors.danger },
  });
