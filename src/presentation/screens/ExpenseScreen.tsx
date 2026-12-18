import React, { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { colors, methodColors, radius } from '../theme';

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

const ExpenseRow = memo(function ExpenseRow({
  expense,
  canDelete,
  busy,
  onEdit,
  onDelete,
}: {
  expense: Expense;
  canDelete: boolean;
  busy: boolean;
  onEdit: (exp: Expense) => void;
  onDelete: (id: string) => void;
}) {
  const mc = methodColors[expense.paymentMethod ?? 'cash'];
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
          <Pressable style={styles.editBtn} disabled={busy} onPress={() => onEdit(expense)}>
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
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
        onPress={() => setVisibleCount((c) => c + PAGE_SIZE)}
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

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10, paddingBottom: 24 },
  flex: { flex: 1 },
  flexBig: { flex: 1.6 },
  row: { flexDirection: 'row', gap: 8 },
  label: { fontSize: 12, fontWeight: '700', color: colors.inkMuted },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterRow: { gap: 6, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 11, fontWeight: '700', color: colors.inkMuted },
  chipTextActive: { color: colors.brandYellow, fontWeight: '800' },
  rowCard: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4, flexWrap: 'wrap' },
  rowTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  rowSub: { fontSize: 11, color: colors.muted },
  rightCol: { alignItems: 'flex-end', gap: 6 },
  rowAmount: { fontSize: 15, fontWeight: '900', color: colors.danger },
  actionRow: { flexDirection: 'row', gap: 5 },
  editBtn: { backgroundColor: colors.blueSoft, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.xs },
  editText: { color: colors.blue, fontSize: 11, fontWeight: '800' },
  trashBtn: { backgroundColor: colors.dangerSoft, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.xs },
  trashText: { color: colors.danger, fontSize: 11, fontWeight: '800' },
});
