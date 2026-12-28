import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type {
  CreateQuotationInput,
  HoldCartInput,
  QuickSaleInput,
  RecordSaleInput,
} from '../../application/useCases';
import {
  buildQuotationText,
  buildReceiptText,
  formatDate,
  formatTaka,
  roundMoney,
  roundQty,
  toLocalDateKey,
} from '../../domain/calculations';
import type {
  Contact,
  Due,
  HeldCart,
  PaymentMethod,
  PaymentSplit,
  Product,
  Quotation,
  Sale,
  ShopProfile,
  StaffRole,
} from '../../domain/types';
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
  SegmentedControl,
  SheetModal,
} from '../components/ui';
import { openWhatsApp, parseNumberInput, shareText } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { radius, shadows, tabularNums, useThemedStyles, type Palette } from '../theme';

export interface PosPrefill {
  id: string;
  items: { productId: string; quantity: number; unitPrice?: number }[];
  customerName?: string;
  customerPhone?: string;
}

interface Props {
  lang: Lang;
  shop: ShopProfile;
  products: Product[];
  fastMovingProducts: Product[];
  contacts: Contact[];
  dues: Due[];
  heldCarts: HeldCart[];
  activeRole?: StaffRole;
  lastSale: Sale | null;
  lastQuotation: Quotation | null;
  prefill?: PosPrefill | null;
  busy?: boolean;
  onRecordSale: (input: RecordSaleInput) => Promise<boolean>;
  onRecordQuickSale: (input: QuickSaleInput) => Promise<boolean>;
  onCreateQuotation: (input: CreateQuotationInput) => Promise<boolean>;
  onHoldCart: (input: HoldCartInput) => Promise<boolean>;
  onDeleteHeldCart: (cartId: string) => Promise<boolean>;
  onDismissReceipt: () => void;
  onDismissQuotation: () => void;
  onConsumePrefill?: () => void;
  onError: (msg: string) => void;
}

interface CartLine {
  productId: string;
  qty: number;
  customPrice?: number;
}

type PosMode = 'catalog' | 'quick';
const PAGE_SIZE = 20;
const FRACTIONAL_UNITS = new Set(['kg', 'g', 'l', 'ltr', 'liter', 'litre']);

function stepForUnit(unit?: string): number {
  return unit && FRACTIONAL_UNITS.has(unit.trim().toLowerCase()) ? 0.5 : 1;
}

function buildQuickTenders(total: number): number[] {
  if (total <= 0) return [];
  const candidates = new Set<number>();
  const next50 = Math.ceil(total / 50) * 50;
  const next100 = Math.ceil(total / 100) * 100;
  const next500 = Math.ceil(total / 500) * 500;
  const next1000 = Math.ceil(total / 1000) * 1000;
  for (const n of [next50, next100, next500, next1000, 100, 500, 1000, 2000]) {
    if (n > total) candidates.add(n);
  }
  return [...candidates].sort((a, b) => a - b).slice(0, 3);
}

const createStyles = (c: Palette, isDark: boolean) => ({
  container: { padding: 14, gap: 10, paddingBottom: 108 },
  flex: { flex: 1 },
  row: { flexDirection: 'row' as const, gap: 8, alignItems: 'center' as const },
  nameRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  cardTitle: { fontSize: 14, fontWeight: '800' as const, color: c.ink },
  label: { fontSize: 12, fontWeight: '700' as const, color: c.inkMuted },
  chipStrip: { gap: 6, paddingVertical: 2 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.borderStrong,
  },
  catChipActive: { backgroundColor: c.chipActiveBg, borderColor: c.chipActiveBg },
  catChipText: { fontSize: 11, fontWeight: '700' as const, color: c.inkMuted },
  catChipTextActive: { color: c.chipActiveFg, fontWeight: '900' as const },
  fastWrap: { gap: 4 },
  fastTitle: { fontSize: 11, fontWeight: '800' as const, color: c.muted, letterSpacing: 0.3 },
  fastChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.borderStrong,
  },
  fastChipActive: { borderColor: c.brandYellowDark, backgroundColor: c.brandYellowSoft },
  fastChipName: { fontSize: 12, fontWeight: '800' as const, color: c.ink, maxWidth: 120 },
  fastChipPrice: { fontSize: 11, fontWeight: '700' as const, color: c.success, ...tabularNums },
  productCard: {
    backgroundColor: c.surface,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    ...(isDark ? {} : shadows.sm),
  },
  productSelected: { borderColor: c.brandYellowDark, backgroundColor: c.brandYellowSoft },
  productOut: { opacity: 0.45 },
  pressed: { opacity: 0.85 },
  productName: { fontSize: 14, fontWeight: '700' as const, color: c.ink, flexShrink: 1 },
  productMeta: { fontSize: 11, color: c.muted, marginTop: 2 },
  price: { fontSize: 15, fontWeight: '900' as const, color: c.ink, ...tabularNums },
  addPill: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: c.brandYellow,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  addPillOut: { backgroundColor: c.border },
  addPillText: { fontSize: 19, fontWeight: '900' as const, color: '#0B1220' },
  cartCard: { borderColor: c.brandYellowDark, borderWidth: 1.5 },
  cartHeader: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: 6 },
  cartActions: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10 },
  quoteText: { color: c.purple, fontSize: 12, fontWeight: '800' as const },
  holdCartText: { color: c.blue, fontSize: 12, fontWeight: '800' as const },
  clearCartText: { color: c.danger, fontSize: 12, fontWeight: '800' as const },
  heldCard: { backgroundColor: c.blueSoft, borderColor: c.blue },
  heldTitle: { fontSize: 12, fontWeight: '900' as const, color: c.blue },
  heldRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  heldDelBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: c.dangerSoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  heldDelText: { fontSize: 12, fontWeight: '900' as const, color: c.danger },
  tenderRow: { flexDirection: 'row' as const, gap: 6, flexWrap: 'wrap' as const },
  tenderChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: c.brandYellowSoft,
    borderWidth: 1,
    borderColor: c.brandYellowDark,
  },
  tenderText: { fontSize: 11, fontWeight: '800' as const, color: isDark ? c.brandYellow : '#0B1220' },
  splitToggle: {
    alignSelf: 'flex-start' as const,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.surfaceAlt,
  },
  splitToggleActive: { backgroundColor: c.chipActiveBg, borderColor: c.chipActiveBg },
  splitToggleText: { fontSize: 11, fontWeight: '800' as const, color: c.inkMuted },
  splitToggleTextActive: { color: c.chipActiveFg },
  modeToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: radius.sm,
    backgroundColor: c.chipActiveBg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    minWidth: 38,
  },
  modeToggleText: { color: c.chipActiveFg, fontSize: 13, fontWeight: '900' as const },
  splitBox: {
    backgroundColor: c.surfaceAlt,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.sm,
    padding: 10,
    gap: 8,
  },
  cartRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  stepper: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: c.surfaceAlt,
    borderWidth: 1,
    borderColor: c.borderStrong,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stepBtnText: { fontSize: 17, fontWeight: '900' as const, color: c.ink },
  qtyVal: { fontSize: 14, fontWeight: '900' as const, color: c.ink, minWidth: 26, textAlign: 'center' as const, ...tabularNums },
  totals: { borderTopWidth: 1, borderTopColor: c.border, paddingTop: 8, gap: 4 },
  totalLine: { flexDirection: 'row' as const, justifyContent: 'space-between' as const },
  totalLabel: { fontSize: 13, color: c.muted },
  totalValue: { fontSize: 13, color: c.ink, fontWeight: '700' as const, ...tabularNums },
  totalLabelStrong: { fontSize: 15, fontWeight: '900' as const, color: c.ink },
  totalValueStrong: { fontSize: 18, fontWeight: '900' as const, color: c.success, ...tabularNums },
  receiptPaper: {
    backgroundColor: c.surfaceAlt,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: radius.md,
    padding: 14,
  },
  receiptText: { fontFamily: 'monospace', fontSize: 12, color: c.ink, lineHeight: 18 },
});

const ProductRow = memo(function ProductRow({
  product,
  inCartQty,
  onAdd,
}: {
  product: Product;
  inCartQty: number;
  onAdd: (product: Product) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const out = product.stock <= 0;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.productCard,
        out && styles.productOut,
        inCartQty > 0 && styles.productSelected,
        pressed && !out && styles.pressed,
      ]}
      onPress={() => onAdd(product)}
    >
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <Text style={styles.productName} numberOfLines={1}>
            {product.name}
          </Text>
          {inCartQty > 0 && <Badge label={`×${inCartQty}`} tone="info" />}
        </View>
        <Text style={styles.productMeta} numberOfLines={1}>
          {product.category}
          {product.barcode ? ` • #${product.barcode}` : ''} •{' '}
          {out ? 'OUT OF STOCK' : `${product.stock} ${product.unit ?? 'pcs'}`}
        </Text>
      </View>
      <Text style={styles.price}>{formatTaka(product.sellPrice)}</Text>
      <View style={[styles.addPill, out && styles.addPillOut]}>
        <Text style={styles.addPillText}>+</Text>
      </View>
    </Pressable>
  );
});

function TotalLine({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.totalLine}>
      <Text style={strong ? styles.totalLabelStrong : styles.totalLabel}>{label}</Text>
      <Text style={strong ? styles.totalValueStrong : styles.totalValue}>{value}</Text>
    </View>
  );
}

export function PosScreen({
  lang,
  shop,
  products,
  fastMovingProducts,
  contacts,
  dues,
  heldCarts,
  activeRole = 'owner',
  lastSale,
  lastQuotation,
  prefill,
  busy = false,
  onRecordSale,
  onRecordQuickSale,
  onCreateQuotation,
  onHoldCart,
  onDeleteHeldCart,
  onDismissReceipt,
  onDismissQuotation,
  onConsumePrefill,
  onError,
}: Props) {
  const t = copy[lang];
  const styles = useThemedStyles(createStyles);
  const isSalesOnly = activeRole === 'sales';
  const [posMode, setPosMode] = useState<PosMode>('catalog');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState('');
  const [discountMode, setDiscountMode] = useState<'flat' | 'pct'>('flat');
  const [taxRate, setTaxRate] = useState('');
  const [paid, setPaid] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [secondMethod, setSecondMethod] = useState<PaymentMethod>('bkash');
  const [secondAmount, setSecondAmount] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  // Cart line edit modal
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [editLineQty, setEditLineQty] = useState('');
  const [editLinePrice, setEditLinePrice] = useState('');

  // Save Quotation modal
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteValidUntil, setQuoteValidUntil] = useState('');
  const [quoteNote, setQuoteNote] = useState('');

  // Quick Tally state
  const [quickAmount, setQuickAmount] = useState('');
  const [quickItem, setQuickItem] = useState('');
  const [quickTax, setQuickTax] = useState('');
  const [quickPaid, setQuickPaid] = useState('');
  const [quickMethod, setQuickMethod] = useState<PaymentMethod>('cash');
  const [quickCustomer, setQuickCustomer] = useState('');
  const [quickPhone, setQuickPhone] = useState('');

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const p of products) {
      if (p.category?.trim()) set.add(p.category.trim());
    }
    return [...set];
  }, [products]);

  const activeCategory = categories.includes(categoryFilter) ? categoryFilter : 'All';

  useEffect(() => {
    if (!prefill) return;
    const restored: CartLine[] = [];
    for (const item of prefill.items) {
      const prod = productById.get(item.productId);
      if (!prod || prod.stock <= 0) continue;
      restored.push({
        productId: prod.id,
        qty: roundQty(Math.min(prod.stock, item.quantity)),
        customPrice:
          item.unitPrice !== undefined && item.unitPrice !== prod.sellPrice
            ? item.unitPrice
            : undefined,
      });
    }
    setPosMode('catalog');
    if (restored.length === 0) {
      onError('None of those items are currently in stock.');
    } else {
      setCart(restored);
      setDiscount('');
      setDiscountMode('flat');
      setTaxRate('');
      setPaid('');
      setSplitEnabled(false);
      setSecondAmount('');
      setCustomerName(prefill.customerName ?? '');
      setCustomerPhone(prefill.customerPhone ?? '');
    }
    onConsumePrefill?.();
  }, [prefill, productById, onConsumePrefill, onError]);

  useEffect(() => {
    setCart((prev) => {
      const next = prev
        .map((line) => {
          const prod = productById.get(line.productId);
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
  }, [productById]);

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart) map.set(line.productId, line.qty);
    return map;
  }, [cart]);

  const needle = query.trim().toLowerCase();
  const filteredProducts = useMemo(
    () =>
      products.filter((p) => {
        if (activeCategory !== 'All' && p.category !== activeCategory) return false;
        if (!needle) return true;
        return (
          p.name.toLowerCase().includes(needle) ||
          p.sku.toLowerCase().includes(needle) ||
          p.category.toLowerCase().includes(needle) ||
          (p.barcode?.toLowerCase().includes(needle) ?? false)
        );
      }),
    [products, activeCategory, needle]
  );

  const visibleProducts = filteredProducts.slice(0, limit);

  const exactBarcodeProduct = useMemo(
    () =>
      needle
        ? products.find(
            (p) => p.barcode?.toLowerCase() === needle || p.sku.toLowerCase() === needle
          )
        : undefined,
    [products, needle]
  );
  const exactBarcodeMatch =
    exactBarcodeProduct && exactBarcodeProduct.stock > 0 ? exactBarcodeProduct : undefined;
  const exactBarcodeOutOfStock =
    exactBarcodeProduct && exactBarcodeProduct.stock <= 0 ? exactBarcodeProduct : undefined;

  const subtotal = roundMoney(
    cart.reduce((sum, l) => {
      const unitPrice = l.customPrice ?? productById.get(l.productId)?.sellPrice ?? 0;
      return sum + unitPrice * l.qty;
    }, 0)
  );
  const cartCost = roundMoney(
    cart.reduce((sum, l) => sum + (productById.get(l.productId)?.costPrice ?? 0) * l.qty, 0)
  );
  const rawDiscount = discount.trim() === '' ? 0 : parseNumberInput(discount);
  const discountPct =
    discountMode === 'pct' && Number.isFinite(rawDiscount)
      ? Math.max(0, Math.min(100, rawDiscount))
      : 0;
  const discountValue = Number.isFinite(rawDiscount)
    ? discountMode === 'pct'
      ? roundMoney((subtotal * discountPct) / 100)
      : roundMoney(Math.min(subtotal, Math.max(0, rawDiscount)))
    : 0;
  const afterDiscount = roundMoney(subtotal - discountValue);
  const estProfit = roundMoney(afterDiscount - cartCost);
  const rawTax = taxRate.trim() === '' ? 0 : parseNumberInput(taxRate);
  const taxPct = Number.isFinite(rawTax) ? Math.max(0, Math.min(100, rawTax)) : 0;
  const taxAmt = roundMoney((afterDiscount * taxPct) / 100);
  const total = roundMoney(afterDiscount + taxAmt);

  const rawSecondPaid =
    splitEnabled && secondAmount.trim() !== '' ? parseNumberInput(secondAmount) : 0;
  const secondPaidClean =
    Number.isFinite(rawSecondPaid) && rawSecondPaid > 0 ? roundMoney(rawSecondPaid) : 0;
  const rawPaid = paid.trim() === '' ? Math.max(0, roundMoney(total - secondPaidClean)) : parseNumberInput(paid);
  const combinedRawPaid = (Number.isFinite(rawPaid) ? Math.max(0, rawPaid) : 0) + secondPaidClean;
  const paidValue = roundMoney(Math.min(total, combinedRawPaid));
  const changeBack = combinedRawPaid > total ? roundMoney(combinedRawPaid - total) : 0;
  const due = roundMoney(total - paidValue);
  const quickTenders = useMemo(() => buildQuickTenders(total), [total]);

  // Credit limit check for selected customer
  const creditAlert = useMemo(() => {
    const cname = customerName.trim().toLowerCase();
    if (!cname || due <= 0) return null;
    const ct = contacts.find(
      (x) => x.type === 'customer' && x.name.trim().toLowerCase() === cname
    );
    if (!ct?.creditLimit || ct.creditLimit <= 0) return null;
    const existingDue =
      dues.find((d) => d.type === 'customer' && d.partyName.trim().toLowerCase() === cname)
        ?.amount ?? 0;
    const projected = roundMoney(existingDue + due);
    if (projected <= ct.creditLimit) return null;
    return { limit: ct.creditLimit, projected };
  }, [customerName, due, contacts, dues]);

  const rawQAmt = quickAmount.trim() === '' ? 0 : parseNumberInput(quickAmount);
  const qAmt = Number.isFinite(rawQAmt) ? roundMoney(Math.max(0, rawQAmt)) : 0;
  const rawQTax = quickTax.trim() === '' ? 0 : parseNumberInput(quickTax);
  const qTaxPct = Number.isFinite(rawQTax) ? Math.max(0, Math.min(100, rawQTax)) : 0;
  const qTaxAmt = roundMoney((qAmt * qTaxPct) / 100);
  const qTotal = roundMoney(qAmt + qTaxAmt);
  const rawQPaid = quickPaid.trim() === '' ? qTotal : parseNumberInput(quickPaid);
  const qPaidVal = Number.isFinite(rawQPaid)
    ? roundMoney(Math.min(qTotal, Math.max(0, rawQPaid)))
    : 0;
  const qChangeBack =
    Number.isFinite(rawQPaid) && rawQPaid > qTotal ? roundMoney(rawQPaid - qTotal) : 0;
  const qDue = roundMoney(qTotal - qPaidVal);
  const quickModeTenders = useMemo(() => buildQuickTenders(qTotal), [qTotal]);

  const qCreditAlert = useMemo(() => {
    const cname = quickCustomer.trim().toLowerCase();
    if (!cname || qDue <= 0) return null;
    const ct = contacts.find(
      (x) => x.type === 'customer' && x.name.trim().toLowerCase() === cname
    );
    if (!ct?.creditLimit || ct.creditLimit <= 0) return null;
    const existingDue =
      dues.find((d) => d.type === 'customer' && d.partyName.trim().toLowerCase() === cname)
        ?.amount ?? 0;
    const projected = roundMoney(existingDue + qDue);
    if (projected <= ct.creditLimit) return null;
    return { limit: ct.creditLimit, projected };
  }, [quickCustomer, qDue, contacts, dues]);

  const addToCart = useCallback((product: Product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (!existing) return [...prev, { productId: product.id, qty: Math.min(product.stock, 1) }];
      return prev.map((l) =>
        l.productId === product.id
          ? { ...l, qty: roundQty(Math.min(product.stock, l.qty + 1)) }
          : l
      );
    });
  }, []);

  const changeQty = (productId: string, delta: number) => {
    const stock = productById.get(productId)?.stock ?? 0;
    setCart((prev) =>
      prev
        .map((l) =>
          l.productId === productId
            ? { ...l, qty: roundQty(Math.min(stock, l.qty + delta)) }
            : l
        )
        .filter((l) => l.qty > 0)
    );
  };

  const openLineEdit = (line: CartLine, product: Product) => {
    setEditingLineId(line.productId);
    setEditLineQty(String(line.qty));
    setEditLinePrice(String(line.customPrice ?? product.sellPrice));
  };

  const saveLineEdit = () => {
    if (!editingLineId) return;
    const product = productById.get(editingLineId);
    if (!product) {
      setEditingLineId(null);
      return;
    }
    const parsedQty = parseNumberInput(editLineQty);
    const parsedPrice = parseNumberInput(editLinePrice);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      onError('Enter a valid quantity greater than zero.');
      return;
    }
    if (roundQty(parsedQty) > product.stock) {
      onError(`Only ${product.stock} ${product.unit ?? 'pcs'} left in stock.`);
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      onError('Enter a valid selling price greater than zero.');
      return;
    }
    const cleanPrice = roundMoney(parsedPrice);
    setCart((prev) =>
      prev.map((l) =>
        l.productId === editingLineId
          ? {
              ...l,
              qty: roundQty(parsedQty),
              customPrice: cleanPrice !== product.sellPrice ? cleanPrice : undefined,
            }
          : l
      )
    );
    setEditingLineId(null);
  };

  const handleToggleSplit = () => {
    setSplitEnabled((prev) => {
      const next = !prev;
      if (next && secondMethod === method) {
        setSecondMethod(method === 'cash' ? 'bkash' : 'cash');
      }
      if (!next) setSecondAmount('');
      return next;
    });
  };

  const handleConfirm = async () => {
    if (discount.trim() !== '' && (!Number.isFinite(rawDiscount) || rawDiscount < 0)) {
      onError('Enter a valid non-negative discount.');
      return;
    }
    if (discountMode === 'pct' && rawDiscount > 100) {
      onError('Discount % must be between 0 and 100.');
      return;
    }
    if (discountMode === 'flat' && rawDiscount > subtotal) {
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

    let paymentSplits: PaymentSplit[] | undefined;
    if (splitEnabled && secondAmount.trim() !== '') {
      if (!Number.isFinite(rawSecondPaid) || rawSecondPaid <= 0) {
        onError('Enter a valid 2nd wallet amount greater than zero.');
        return;
      }
      if (secondMethod === method) {
        onError('Pick two different wallets for split payment.');
        return;
      }
      if (secondPaidClean > total) {
        onError(`2nd wallet amount cannot exceed total (${formatTaka(total)}).`);
        return;
      }
      const primaryPortion = roundMoney(Math.max(0, Math.min(rawPaid, total - secondPaidClean)));
      const splits: PaymentSplit[] = [];
      if (primaryPortion > 0) splits.push({ method, amount: primaryPortion });
      splits.push({ method: secondMethod, amount: Math.min(secondPaidClean, total) });
      paymentSplits = splits;
    }

    const ok = await onRecordSale({
      items: cart.map((l) => ({
        productId: l.productId,
        quantity: l.qty,
        unitPrice: l.customPrice,
      })),
      discount: discountValue,
      taxPercent: taxPct,
      paidAmount: paidValue,
      paymentMethod: method,
      paymentSplits,
      customerName,
      customerPhone,
    });
    if (ok) {
      setCart([]);
      setDiscount('');
      setDiscountMode('flat');
      setTaxRate('');
      setPaid('');
      setSplitEnabled(false);
      setSecondAmount('');
      setCustomerName('');
      setCustomerPhone('');
      setQuery('');
    }
  };

  const handleSaveQuote = async () => {
    if (cart.length === 0) return;
    if (discount.trim() !== '' && (!Number.isFinite(rawDiscount) || rawDiscount < 0)) {
      onError('Enter a valid non-negative discount.');
      return;
    }
    if (discountMode === 'pct' && rawDiscount > 100) {
      onError('Discount % must be between 0 and 100.');
      return;
    }
    if (discountMode === 'flat' && rawDiscount > subtotal) {
      onError('Discount cannot exceed the subtotal.');
      return;
    }
    if (taxRate.trim() !== '' && (!Number.isFinite(rawTax) || rawTax < 0 || rawTax > 100)) {
      onError('VAT/Tax % must be between 0 and 100.');
      return;
    }
    const ok = await onCreateQuotation({
      items: cart.map((l) => ({
        productId: l.productId,
        quantity: l.qty,
        unitPrice: l.customPrice,
      })),
      discount: discountValue,
      taxPercent: taxPct,
      customerName,
      customerPhone,
      validUntil: quoteValidUntil,
      note: quoteNote,
    });
    if (ok) {
      setQuoteModalOpen(false);
      setQuoteValidUntil('');
      setQuoteNote('');
      setCart([]);
      setDiscount('');
      setDiscountMode('flat');
      setTaxRate('');
      setPaid('');
      setSplitEnabled(false);
      setSecondAmount('');
      setCustomerName('');
      setCustomerPhone('');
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

  const handleHoldCart = async () => {
    if (cart.length === 0) return;
    const ok = await onHoldCart({
      label: customerName.trim() || undefined,
      items: cart.map((l) => ({
        productId: l.productId,
        quantity: l.qty,
        unitPrice: l.customPrice,
      })),
      discount: discountValue,
      taxPercent: taxPct,
      customerName,
      customerPhone,
    });
    if (ok) {
      setCart([]);
      setDiscount('');
      setDiscountMode('flat');
      setTaxRate('');
      setPaid('');
      setSplitEnabled(false);
      setSecondAmount('');
      setCustomerName('');
      setCustomerPhone('');
    }
  };

  const handleResumeHeld = async (held: HeldCart) => {
    const restored: CartLine[] = [];
    for (const item of held.items) {
      const prod = productById.get(item.productId);
      if (!prod || prod.stock <= 0) continue;
      restored.push({
        productId: item.productId,
        qty: roundQty(Math.min(prod.stock, item.quantity)),
        customPrice:
          item.unitPrice !== undefined && item.unitPrice !== prod.sellPrice
            ? item.unitPrice
            : undefined,
      });
    }
    if (restored.length === 0) {
      onError('Held items are no longer in stock.');
      await onDeleteHeldCart(held.id);
      return;
    }
    setPosMode('catalog');
    setCart(restored);
    setDiscount(held.discount > 0 ? String(held.discount) : '');
    setTaxRate(held.taxPercent ? String(held.taxPercent) : '');
    setPaid('');
    setCustomerName(held.customerName ?? '');
    setCustomerPhone(held.customerPhone ?? '');
    await onDeleteHeldCart(held.id);
  };

  const receiptText = lastSale ? buildReceiptText(lastSale, shop, lang) : '';
  const quoteText = lastQuotation ? buildQuotationText(lastQuotation, shop, lang) : '';

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <SegmentedControl<PosMode>
        value={posMode}
        onChange={setPosMode}
        options={[
          { key: 'catalog', label: t.catalogPos },
          { key: 'quick', label: t.quickTally },
        ]}
      />

      {posMode === 'quick' ? (
        <Card>
          <Text style={styles.cardTitle}>Quick Tally Sale (No Inventory Needed)</Text>
          <Input
            placeholder="Sale Amount (৳)"
            keyboardType="numeric"
            value={quickAmount}
            onChangeText={setQuickAmount}
          />
          <Input
            placeholder="Item / Note (optional, e.g. Misc Grocery)"
            value={quickItem}
            onChangeText={setQuickItem}
          />
          <View style={styles.row}>
            <Input
              style={styles.flex}
              placeholder="VAT/Tax % (opt)"
              keyboardType="numeric"
              value={quickTax}
              onChangeText={setQuickTax}
            />
            <Input
              style={styles.flex}
              placeholder={`Paid ৳ (${qTotal})`}
              keyboardType="numeric"
              value={quickPaid}
              onChangeText={setQuickPaid}
            />
          </View>

          <MethodChips value={quickMethod} onChange={setQuickMethod} />

          {qTotal > 0 && (
            <View style={styles.tenderRow}>
              <Pressable style={styles.tenderChip} onPress={() => setQuickPaid('')}>
                <Text style={styles.tenderText}>{t.exact}</Text>
              </Pressable>
              {quickModeTenders.map((amt) => (
                <Pressable
                  key={amt}
                  style={styles.tenderChip}
                  onPress={() => setQuickPaid(String(amt))}
                >
                  <Text style={styles.tenderText}>{formatTaka(amt)}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {qChangeBack > 0 && (
            <Badge label={`Return Change: ${formatTaka(qChangeBack)}`} tone="success" />
          )}
          {qDue > 0 && (
            <Badge label={`${formatTaka(qDue)} will be added to Due Book`} tone="danger" />
          )}
          {qCreditAlert && (
            <Badge
              label={`${t.overLimit}: ${formatTaka(qCreditAlert.projected)} / ${formatTaka(qCreditAlert.limit)}`}
              tone="danger"
            />
          )}

          <ContactPicker
            contacts={contacts}
            type="customer"
            value={quickCustomer}
            placeholder={qDue > 0 ? 'Customer Name (required)' : 'Customer Name (opt)'}
            onChangeText={setQuickCustomer}
            onSelect={(ct) => {
              setQuickCustomer(ct.name);
              setQuickPhone(ct.phone);
            }}
          />
          <Input
            placeholder="Customer Phone (opt)"
            keyboardType="phone-pad"
            value={quickPhone}
            onChangeText={setQuickPhone}
          />

          <View style={styles.totals}>
            {qTaxAmt > 0 && (
              <TotalLine label={`VAT/Tax (${qTaxPct}%)`} value={`+${formatTaka(qTaxAmt)}`} />
            )}
            <TotalLine label="Total Bill" value={formatTaka(qTotal)} strong />
          </View>

          <Button
            label={busy ? 'Saving…' : t.saveQuickSale}
            disabled={busy}
            onPress={() => void handleConfirmQuick()}
          />
        </Card>
      ) : (
        <>
          <SearchBar
            placeholder="Search name, SKU, or scan barcode…"
            value={query}
            onChangeText={(txt) => {
              setQuery(txt);
              setLimit(PAGE_SIZE);
            }}
            onSubmitEditing={() => {
              if (exactBarcodeMatch) {
                addToCart(exactBarcodeMatch);
                setQuery('');
              }
            }}
          />

          {exactBarcodeMatch && (
            <Button
              label={`+ Add "${exactBarcodeMatch.name}" (${exactBarcodeMatch.barcode ?? exactBarcodeMatch.sku})`}
              compact
              onPress={() => {
                addToCart(exactBarcodeMatch);
                setQuery('');
              }}
            />
          )}
          {exactBarcodeOutOfStock && (
            <Badge
              label={`Out of stock: ${exactBarcodeOutOfStock.name} (${exactBarcodeOutOfStock.barcode ?? exactBarcodeOutOfStock.sku})`}
              tone="danger"
            />
          )}

          {categories.length > 2 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipStrip}
            >
              {categories.map((cat) => (
                <Pressable
                  key={cat}
                  style={[styles.catChip, activeCategory === cat && styles.catChipActive]}
                  onPress={() => {
                    setCategoryFilter(cat);
                    setLimit(PAGE_SIZE);
                  }}
                >
                  <Text style={[styles.catChipText, activeCategory === cat && styles.catChipTextActive]}>
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {fastMovingProducts.length > 0 && !needle && activeCategory === 'All' && (
            <View style={styles.fastWrap}>
              <Text style={styles.fastTitle}>{t.fastMoving}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipStrip}
              >
                {fastMovingProducts.map((p) => {
                  const inCart = cartQtyMap.get(p.id) ?? 0;
                  return (
                    <Pressable
                      key={p.id}
                      style={[styles.fastChip, inCart > 0 && styles.fastChipActive]}
                      onPress={() => addToCart(p)}
                    >
                      <Text style={styles.fastChipName} numberOfLines={1}>
                        {p.name}
                      </Text>
                      <Text style={styles.fastChipPrice}>{formatTaka(p.sellPrice)}</Text>
                      {inCart > 0 && <Badge label={`×${inCart}`} tone="info" />}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {heldCarts.length > 0 && (
            <Card style={styles.heldCard}>
              <Text style={styles.heldTitle}>
                {t.heldBills} ({heldCarts.length})
              </Text>
              {heldCarts.map((h) => {
                const rawEst = roundMoney(
                  h.items.reduce(
                    (s, it) =>
                      s + (it.unitPrice ?? productById.get(it.productId)?.sellPrice ?? 0) * it.quantity,
                    0
                  )
                );
                const afterDisc = Math.max(0, roundMoney(rawEst - (h.discount ?? 0)));
                const taxPart = h.taxPercent ? roundMoney((afterDisc * h.taxPercent) / 100) : 0;
                const est = roundMoney(afterDisc + taxPart);
                return (
                  <View key={h.id} style={styles.heldRow}>
                    <View style={styles.flex}>
                      <Text style={styles.productName} numberOfLines={1}>
                        {h.label} • {h.items.length} item(s)
                      </Text>
                      <Text style={styles.productMeta}>
                        {formatTaka(est)} • {formatDate(h.createdAt)}
                      </Text>
                    </View>
                    <Button
                      label={t.resume}
                      tone="dark"
                      compact
                      disabled={busy}
                      onPress={() => void handleResumeHeld(h)}
                    />
                    <Pressable
                      style={styles.heldDelBtn}
                      disabled={busy}
                      onPress={() => void onDeleteHeldCart(h.id)}
                    >
                      <Text style={styles.heldDelText}>✕</Text>
                    </Pressable>
                  </View>
                );
              })}
            </Card>
          )}

          {cart.length > 0 && (
            <Card style={styles.cartCard}>
              <View style={styles.cartHeader}>
                <Text style={styles.cardTitle}>
                  Cart ({cart.length}) • {formatTaka(total)}
                </Text>
                <View style={styles.cartActions}>
                  <Pressable disabled={busy} onPress={() => setQuoteModalOpen(true)}>
                    <Text style={styles.quoteText}>Quote</Text>
                  </Pressable>
                  <Pressable disabled={busy} onPress={() => void handleHoldCart()}>
                    <Text style={styles.holdCartText}>{t.holdBill}</Text>
                  </Pressable>
                  <Pressable onPress={() => setCart([])}>
                    <Text style={styles.clearCartText}>Clear</Text>
                  </Pressable>
                </View>
              </View>

              {cart.map((line) => {
                const product = productById.get(line.productId);
                if (!product) return null;
                const step = stepForUnit(product.unit);
                const unitPrice = line.customPrice ?? product.sellPrice;
                const bargained =
                  line.customPrice !== undefined && line.customPrice !== product.sellPrice;
                return (
                  <View key={line.productId} style={styles.cartRow}>
                    <Pressable style={styles.flex} onPress={() => openLineEdit(line, product)}>
                      <View style={styles.nameRow}>
                        <Text style={styles.productName} numberOfLines={1}>
                          {product.name}
                        </Text>
                        {bargained && <Badge label="Edited" tone="warning" />}
                      </View>
                      <Text style={styles.productMeta}>
                        {formatTaka(unitPrice)} × {line.qty}
                        {product.unit ? ` ${product.unit}` : ''} ={' '}
                        {formatTaka(roundMoney(unitPrice * line.qty))} • Tap to edit
                      </Text>
                    </Pressable>
                    <View style={styles.stepper}>
                      <Pressable
                        style={styles.stepBtn}
                        onPress={() => changeQty(line.productId, -step)}
                      >
                        <Text style={styles.stepBtnText}>−</Text>
                      </Pressable>
                      <Pressable onPress={() => openLineEdit(line, product)}>
                        <Text style={styles.qtyVal}>{line.qty}</Text>
                      </Pressable>
                      <Pressable
                        style={styles.stepBtn}
                        onPress={() => changeQty(line.productId, step)}
                      >
                        <Text style={styles.stepBtnText}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}

              <View style={styles.row}>
                <Input
                  style={styles.flex}
                  placeholder={discountMode === 'pct' ? 'Disc %' : 'Disc ৳'}
                  keyboardType="numeric"
                  value={discount}
                  onChangeText={setDiscount}
                />
                <Pressable
                  style={styles.modeToggleBtn}
                  onPress={() => {
                    setDiscountMode((m) => (m === 'flat' ? 'pct' : 'flat'));
                    setDiscount('');
                  }}
                >
                  <Text style={styles.modeToggleText}>{discountMode === 'pct' ? '%' : '৳'}</Text>
                </Pressable>
                <Input
                  style={styles.flex}
                  placeholder="VAT %"
                  keyboardType="numeric"
                  value={taxRate}
                  onChangeText={setTaxRate}
                />
                <Input
                  style={styles.flex}
                  placeholder={`Paid (${Math.max(0, roundMoney(total - secondPaidClean))})`}
                  keyboardType="numeric"
                  value={paid}
                  onChangeText={setPaid}
                />
              </View>

              {discountMode === 'pct' && subtotal > 0 && (
                <View style={styles.tenderRow}>
                  {[5, 10, 15].map((pct) => (
                    <Pressable
                      key={pct}
                      style={styles.tenderChip}
                      onPress={() => setDiscount(String(pct))}
                    >
                      <Text style={styles.tenderText}>{pct}%</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <MethodChips
                value={method}
                onChange={(m) => {
                  setMethod(m);
                  if (secondMethod === m) setSecondMethod(m === 'cash' ? 'bkash' : 'cash');
                }}
              />

              <Pressable
                style={[styles.splitToggle, splitEnabled && styles.splitToggleActive]}
                onPress={handleToggleSplit}
              >
                <Text style={[styles.splitToggleText, splitEnabled && styles.splitToggleTextActive]}>
                  {splitEnabled ? `✓ ${t.splitPayment}` : `+ ${t.splitPayment}`}
                </Text>
              </Pressable>

              {splitEnabled && (
                <View style={styles.splitBox}>
                  <Text style={styles.label}>{t.secondWallet}</Text>
                  <MethodChips value={secondMethod} exclude={method} onChange={setSecondMethod} />
                  <Input
                    placeholder={t.secondAmount}
                    keyboardType="numeric"
                    value={secondAmount}
                    onChangeText={setSecondAmount}
                  />
                </View>
              )}

              {total > 0 && !splitEnabled && (
                <View style={styles.tenderRow}>
                  <Pressable style={styles.tenderChip} onPress={() => setPaid('')}>
                    <Text style={styles.tenderText}>{t.exact}</Text>
                  </Pressable>
                  {quickTenders.map((amt) => (
                    <Pressable
                      key={amt}
                      style={styles.tenderChip}
                      onPress={() => setPaid(String(amt))}
                    >
                      <Text style={styles.tenderText}>{formatTaka(amt)}</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {changeBack > 0 && (
                <Badge label={`Return Change: ${formatTaka(changeBack)}`} tone="success" />
              )}
              {due > 0 && (
                <Badge label={`${formatTaka(due)} will be added to Due Book`} tone="danger" />
              )}
              {creditAlert && (
                <Badge
                  label={`${t.overLimit}: ${formatTaka(creditAlert.projected)} / ${formatTaka(creditAlert.limit)}`}
                  tone="danger"
                />
              )}

              <ContactPicker
                contacts={contacts}
                type="customer"
                value={customerName}
                placeholder={due > 0 ? 'Customer Name (required)' : 'Customer Name (opt)'}
                onChangeText={setCustomerName}
                onSelect={(ct) => {
                  setCustomerName(ct.name);
                  setCustomerPhone(ct.phone);
                }}
              />
              <Input
                placeholder="Customer Phone (opt)"
                keyboardType="phone-pad"
                value={customerPhone}
                onChangeText={setCustomerPhone}
              />

              <View style={styles.totals}>
                <TotalLine label="Subtotal" value={formatTaka(subtotal)} />
                {discountValue > 0 && (
                  <TotalLine
                    label={discountMode === 'pct' ? `Discount (${discountPct}%)` : 'Discount'}
                    value={`-${formatTaka(discountValue)}`}
                  />
                )}
                {taxAmt > 0 && (
                  <TotalLine label={`VAT/Tax (${taxPct}%)`} value={`+${formatTaka(taxAmt)}`} />
                )}
                {!isSalesOnly && <TotalLine label={t.estProfit} value={formatTaka(estProfit)} />}
                <TotalLine label="Total Bill" value={formatTaka(total)} strong />
              </View>

              <Button
                label={busy ? 'Saving…' : `${t.confirmSale} (${formatTaka(total)})`}
                disabled={busy}
                onPress={() => void handleConfirm()}
              />
            </Card>
          )}

          {products.length === 0 ? (
            <EmptyState
              icon="◫"
              title="No products in Stock yet"
              subtitle="Add products in Stock or switch to Quick Tally."
            />
          ) : visibleProducts.length === 0 ? (
            <EmptyState icon="⌕" title="No matching products" subtitle="Try another search or category." />
          ) : (
            <>
              {visibleProducts.map((product) => (
                <ProductRow
                  key={product.id}
                  product={product}
                  inCartQty={cartQtyMap.get(product.id) ?? 0}
                  onAdd={addToCart}
                />
              ))}
              <LoadMoreButton
                shown={visibleProducts.length}
                total={filteredProducts.length}
                onPress={() => setLimit((prev) => prev + PAGE_SIZE)}
              />
            </>
          )}
        </>
      )}

      <SheetModal
        visible={editingLineId !== null}
        title={t.editCartLine}
        onClose={() => setEditingLineId(null)}
      >
        {(() => {
          const prod = editingLineId ? productById.get(editingLineId) : undefined;
          if (!prod) return null;
          const isFrac = stepForUnit(prod.unit) < 1;
          const presets = isFrac ? [0.25, 0.5, 1, 2, 5] : [1, 2, 5, 10, 12];
          const parsedP = parseNumberInput(editLinePrice);
          const belowCost = !isSalesOnly && Number.isFinite(parsedP) && parsedP < prod.costPrice;
          return (
            <>
              <Text style={styles.cardTitle}>
                {prod.name} (Stock: {prod.stock} {prod.unit ?? 'pcs'})
              </Text>
              <View style={styles.tenderRow}>
                {presets
                  .filter((q) => q <= prod.stock)
                  .map((q) => (
                    <Pressable
                      key={q}
                      style={styles.tenderChip}
                      onPress={() => setEditLineQty(String(q))}
                    >
                      <Text style={styles.tenderText}>
                        {q} {prod.unit ?? 'pcs'}
                      </Text>
                    </Pressable>
                  ))}
              </View>
              <View style={styles.row}>
                <Input
                  style={styles.flex}
                  placeholder={`Qty (${prod.unit ?? 'pcs'})`}
                  keyboardType="numeric"
                  value={editLineQty}
                  onChangeText={setEditLineQty}
                />
                <Input
                  style={styles.flex}
                  placeholder={`Unit Price (৳${prod.sellPrice})`}
                  keyboardType="numeric"
                  value={editLinePrice}
                  onChangeText={setEditLinePrice}
                />
              </View>
              {belowCost && (
                <Badge label={`Below cost price (${formatTaka(prod.costPrice)})`} tone="danger" />
              )}
              <Button label={t.save} onPress={saveLineEdit} />
            </>
          );
        })()}
      </SheetModal>

      <SheetModal
        visible={quoteModalOpen}
        title={t.saveQuote}
        onClose={() => setQuoteModalOpen(false)}
      >
        <Text style={styles.productMeta}>
          Saves this cart as a price estimate without reducing stock or creating a due.
        </Text>
        <Input
          placeholder={t.validUntil}
          value={quoteValidUntil}
          onChangeText={setQuoteValidUntil}
        />
        <View style={styles.tenderRow}>
          {[3, 7, 15, 30].map((days) => (
            <Pressable
              key={days}
              style={styles.tenderChip}
              onPress={() =>
                setQuoteValidUntil(toLocalDateKey(new Date(Date.now() + days * 86_400_000)))
              }
            >
              <Text style={styles.tenderText}>+{days}d</Text>
            </Pressable>
          ))}
        </View>
        <Input
          placeholder="Note (optional, e.g. Delivery included)"
          value={quoteNote}
          onChangeText={setQuoteNote}
        />
        <Button
          label={busy ? t.loading : `${t.saveQuote} (${formatTaka(total)})`}
          disabled={busy}
          onPress={() => void handleSaveQuote()}
        />
      </SheetModal>

      <SheetModal
        visible={Boolean(lastQuotation)}
        title={`Quotation Saved ✓ ${lastQuotation ? formatTaka(lastQuotation.totalAmount) : ''}`}
        onClose={onDismissQuotation}
      >
        {lastQuotation && (
          <>
            <View style={styles.receiptPaper}>
              <Text style={styles.receiptText}>{quoteText}</Text>
            </View>
            <View style={styles.row}>
              <Button
                style={styles.flex}
                label="Share Quote"
                onPress={() => void shareText(quoteText, onError)}
              />
              {lastQuotation.customerPhone ? (
                <Button
                  style={styles.flex}
                  label="WhatsApp"
                  tone="success"
                  onPress={() =>
                    void openWhatsApp(lastQuotation.customerPhone!, quoteText, onError)
                  }
                />
              ) : null}
            </View>
            <Button label={t.close} tone="dark" onPress={onDismissQuotation} />
          </>
        )}
      </SheetModal>

      <SheetModal
        visible={Boolean(lastSale)}
        title={`Sale Saved ✓ ${lastSale ? formatTaka(lastSale.totalAmount) : ''}`}
        onClose={onDismissReceipt}
      >
        {lastSale && (
          <>
            <View style={styles.receiptPaper}>
              <Text style={styles.receiptText}>{receiptText}</Text>
            </View>
            <View style={styles.row}>
              <Button
                style={styles.flex}
                label={t.shareReceipt}
                onPress={() => void shareText(receiptText, onError)}
              />
              {lastSale.customerPhone ? (
                <Button
                  style={styles.flex}
                  label="WhatsApp"
                  tone="success"
                  onPress={() => void openWhatsApp(lastSale.customerPhone!, receiptText, onError)}
                />
              ) : null}
            </View>
            <Button label={t.newSale} tone="dark" onPress={onDismissReceipt} />
          </>
        )}
      </SheetModal>
    </ScrollView>
  );
}
