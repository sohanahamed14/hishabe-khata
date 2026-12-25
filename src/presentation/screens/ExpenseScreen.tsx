import React, { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { AddExpenseInput, UpdateExpenseInput } from '../../application/useCases';
import { formatDate, formatTaka, roundMoney } from '../../domain/calculations';
import type { Expense, ExpenseCategory, PaymentMethod, StaffRole } from '../../domain/types';
import { MethodChips } from '../components/MethodChips';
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
import { parseNumberInput } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { getMethodColors, radius, tabularNums, useTheme, useThemedStyles, type Palette } from '../theme';

const PAGE_SIZE = 25;
const CATEGORIES: ExpenseCategory[] = ['rent', 'utility', 'transport', 'salary', 'other'];

interface Props {
  lang: Lang;
  expenses: Expense[];
  activeRole?: StaffRole;
  busy?: boolean;
  onAddExpense: (input: AddExpenseInput) => Promise<boolean>;
  onUpdateExpense: (input: UpdateExpenseInput) => Promise<boolean>;
  onDeleteExpense: (expenseId: string) => Promise<boolean>;
  onError: (msg: string) => void;
}

const createStyles = (c: Palette) => ({
  container: { padding: 14, gap: 10, paddingBottom: 108 },
  flex: { flex: 1 },
  flexBig: { flex: 1.6 },
  row: { flexDirection: 'row' as const, gap: 8 },
  label: { fontSize: 12, fontWeight: '700' as const, color: c.inkMuted },
  chipRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 6 },
  filterRow: { gap: 6, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.surface,
  },
  chipActive: { backgroundColor: c.chipActiveBg, borderColor: c.chipActiveBg },
  chipText: { fontSize: 11, fontWeight: '700' as const, color: c.inkMuted },
  chipTextActive: { color: c.chipActiveFg, fontWeight: '800' as const },
  templateChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.brandYellowDark,
    backgroundColor: c.brandYellowSoft,
  },
  templateText: { fontSize: 11, fontWeight: '800' as const, color: c.ink },
  rowCard: {
    backgroundColor: c.surface,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  badgeRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, marginTop: 4, flexWrap: 'wrap' as const },
  rowTitle: { fontSize: 14, fontWeight: '800' as const, color: c.ink },
  rowSub: { fontSize: 11, color: c.muted },
  rightCol: { alignItems: 'flex-end' as const, gap: 6 },
  rowAmount: { fontSize: 15, fontWeight: '900' as const, color: c.danger, ...tabularNums },
  actionRow: { flexDirection: 'row' as const, gap: 5 },
  editBtn: { backgroundColor: c.blueSoft, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.xs },
  editText: { color: c.blue, fontSize: 11, fontWeight: '800' as const },
  trashBtn: { backgroundColor: c.dangerSoft, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.xs },
  trashText: { color: c.danger, fontSize: 11, fontWeight: '800' as const },
});

const ExpenseRow = memo(function ExpenseRow({
  expense,
  canEdit,
  canDelete,
  busy,
  onEdit,
  onDelete,
}: {
  expense: Expense;
  canEdit: boolean;
  canDelete: boolean;
  busy: boolean;
  onEdit: (exp: Expense) => void;
  onDelete: (id: string) => void;
}) {
  const { colors: c } = useTheme();
  const styles = useThemedStyles(createStyles);
  const mc = getMethodColors(c)[expense.paymentMethod ?? 'cash'];
  return (
    <View style={styles.rowCard}>
      <View style={styles.flex}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {expense.title}
        </Text>
        <View style={styles.badgeRow}>
          <Badge label={expense.category.toUpperCase()} tone="neutral" />
          <Badge label={mc.label} tone="info" />
          <Text style={styles.rowSub}>{formatDate(expense.createdAt)}</Text>
        </View>
      </View>
      <View style={styles.rightCol}>
        <Text style={styles.rowAmount}>-{formatTaka(expense.amount)}</Text>
        <View style={styles.actionRow}>
          {canEdit && (
            <Pressable style={styles.editBtn} disabled={busy} onPress={() => onEdit(expense)}>
              <Text style={styles.editText}>Edit</Text>
            </Pressable>
          )}
          {canDelete && (
            <Pressable style={styles.trashBtn} disabled={busy} onPress={() => onDelete(expense.id)}>
              <Text style={styles.trashText}>Trash</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
});

export function ExpenseScreen({
  lang,
  expenses,
  activeRole = 'owner',
  busy = false,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onError,
}: Props) {
  const t = copy[lang];
  const styles = useThemedStyles(createStyles);
  const isSalesOnly = activeRole === 'sales';
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('utility');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');

  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [editing, setEditing] = useState<Expense | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState<ExpenseCategory>('utility');
  const [editMethod, setEditMethod] = useState<PaymentMethod>('cash');

  const templates = useMemo(() => {
    const seen = new Set<string>();
    const list: Expense[] = [];
    for (const exp of expenses) {
      const key = exp.title.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push(exp);
      if (list.length >= 6) break;
    }
    return list;
  }, [expenses]);

  const { allTotal, filtered, filteredTotal } = useMemo(() => {
    const sumAll = roundMoney(expenses.reduce((acc, e) => acc + e.amount, 0));
    const q = query.trim().toLowerCase();
    const list = expenses.filter((e) => {
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      if (q && !e.title.toLowerCase().includes(q)) return false;
      return true;
    });
    const sumFiltered = roundMoney(list.reduce((acc, e) => acc + e.amount, 0));
    return { allTotal: sumAll, filtered: list, filteredTotal: sumFiltered };
  }, [expenses, catFilter, query]);

  const shown = filtered.slice(0, visibleCount);

  const handleAdd = async () => {
    const parsedAmt = parseNumberInput(amount);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      onError('Enter a valid positive expense amount.');
      return;
    }
    const ok = await onAddExpense({
      title,
      category,
      amount: parsedAmt,
      paymentMethod,
    });
    if (ok) {
      setTitle('');
      setAmount('');
    }
  };

  const openEdit = useCallback((exp: Expense) => {
    setEditing(exp);
    setEditTitle(exp.title);
    setEditAmount(String(exp.amount));
    setEditCategory(exp.category);
    setEditMethod(exp.paymentMethod ?? 'cash');
  }, []);

  const handleDelete = useCallback((id: string) => void onDeleteExpense(id), [onDeleteExpense]);

  const handleSaveEdit = async () => {
    if (!editing) return;
    const parsedAmt = parseNumberInput(editAmount);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      onError('Enter a valid positive expense amount.');
      return;
    }
    const ok = await onUpdateExpense({
      id: editing.id,
      title: editTitle,
      category: editCategory,
      amount: parsedAmt,
      paymentMethod: editMethod,
    });
    if (ok) setEditing(null);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <HeroCard
        label={catFilter === 'all' ? 'Total Expenses' : `${catFilter.toUpperCase()} Expenses`}
        value={formatTaka(catFilter === 'all' && !query ? allTotal : filteredTotal)}
        sub={`${filtered.length} entry(s) • All time ${formatTaka(allTotal)}`}
      />

      <Card>
        {templates.length > 0 && (
          <>
            <Text style={styles.label}>{t.quickTemplates}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {templates.map((tpl) => (
                <Pressable
                  key={tpl.id}
                  style={styles.templateChip}
                  onPress={() => {
                    setTitle(tpl.title);
                    setAmount(String(tpl.amount));
                    setCategory(tpl.category);
                    setPaymentMethod(tpl.paymentMethod ?? 'cash');
                  }}
                >
                  <Text style={styles.templateText} numberOfLines={1}>
                    {tpl.title} • {formatTaka(tpl.amount)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}
        <Text style={styles.label}>Category</Text>
        <View style={styles.chipRow}>
          {CATEGORIES.map((cat) => (
            <Pressable
              key={cat}
              style={[styles.chip, category === cat && styles.chipActive]}
              onPress={() => setCategory(cat)}
            >
              <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>
                {cat.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.row}>
          <Input
            style={styles.flexBig}
            placeholder="Expense Title (e.g. Van Fare)"
            value={title}
            onChangeText={setTitle}
          />
          <Input
            style={styles.flex}
            placeholder="Amount ৳"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
        </View>
        <Text style={styles.label}>Paid From Wallet</Text>
        <MethodChips value={paymentMethod} onChange={setPaymentMethod} />
        <Button
          label={busy ? t.loading : '+ Save Expense'}
          disabled={busy}
          onPress={() => void handleAdd()}
        />
      </Card>

      <SectionHeader title={t.expenseBook} count={filtered.length} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {(['all', ...CATEGORIES] as const).map((cat) => (
          <Pressable
            key={cat}
            style={[styles.chip, catFilter === cat && styles.chipActive]}
            onPress={() => {
              setCatFilter(cat);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <Text style={[styles.chipText, catFilter === cat && styles.chipTextActive]}>
              {cat.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {expenses.length > 5 && (
        <SearchBar
          value={query}
          onChangeText={(txt) => {
            setQuery(txt);
            setVisibleCount(PAGE_SIZE);
          }}
          placeholder="Search expense title…"
        />
      )}

      {filtered.length === 0 ? (
        <EmptyState icon="💸" title="No expenses found" />
      ) : (
        shown.map((exp) => (
          <ExpenseRow
            key={exp.id}
            expense={exp}
            canEdit={!isSalesOnly}
            canDelete={!isSalesOnly}
            busy={busy}
            onEdit={openEdit}
            onDelete={handleDelete}
          />
        ))
      )}

      <LoadMoreButton
        shown={shown.length}
        total={filtered.length}
        onPress={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
      />

      <SheetModal
        visible={editing !== null}
        title="Edit Expense"
        onClose={() => setEditing(null)}
      >
        <Text style={styles.label}>Category</Text>
        <View style={styles.chipRow}>
          {CATEGORIES.map((cat) => (
            <Pressable
              key={cat}
              style={[styles.chip, editCategory === cat && styles.chipActive]}
              onPress={() => setEditCategory(cat)}
            >
              <Text style={[styles.chipText, editCategory === cat && styles.chipTextActive]}>
                {cat.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
        <Input placeholder="Expense Title" value={editTitle} onChangeText={setEditTitle} />
        <Input
          placeholder="Amount (৳)"
          keyboardType="numeric"
          value={editAmount}
          onChangeText={setEditAmount}
        />
        <Text style={styles.label}>Wallet</Text>
        <MethodChips value={editMethod} onChange={setEditMethod} />
        <Button
          label={busy ? t.loading : t.save}
          disabled={busy}
          onPress={() => void handleSaveEdit()}
        />
      </SheetModal>
    </ScrollView>
  );
}
