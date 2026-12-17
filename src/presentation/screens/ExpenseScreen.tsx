import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AddExpenseInput } from '../../application/useCases';
import { formatDate, formatTaka } from '../../domain/calculations';
import type { Expense, ExpenseCategory, PaymentMethod } from '../../domain/types';
import { MethodChips } from '../components/MethodChips';
import { parseNumberInput } from '../contactActions';
import { colors } from '../theme';

interface Props {
  expenses: Expense[];
  busy?: boolean;
  onAddExpense: (input: AddExpenseInput) => Promise<boolean>;
  onDeleteExpense: (expenseId: string) => Promise<boolean>;
  onError: (msg: string) => void;
}

const CATEGORIES: ExpenseCategory[] = ['rent', 'utility', 'transport', 'salary', 'other'];

export function ExpenseScreen({
  expenses,
  busy = false,
  onAddExpense,
  onDeleteExpense,
  onError,
}: Props) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('utility');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);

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

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.banner}>
        <Text style={styles.bannerLabel}>Total Expenses</Text>
        <Text style={styles.bannerValue}>{formatTaka(total)}</Text>
      </View>

      <View style={styles.card}>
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
        <TextInput
          style={styles.input}
          placeholder="Expense Title (e.g. Van Fare)"
          placeholderTextColor={colors.muted}
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={styles.input}
          placeholder="Amount (৳)"
          placeholderTextColor={colors.muted}
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />
        <Text style={styles.label}>Paid From Wallet</Text>
        <MethodChips value={paymentMethod} onChange={setPaymentMethod} />
        <Pressable
          style={[styles.btn, busy && styles.disabled]}
          disabled={busy}
          onPress={() => void handleAdd()}
        >
          <Text style={styles.btnText}>{busy ? 'Saving…' : '+ Save Expense'}</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Expense Book ({expenses.length})</Text>
      {expenses.map((exp) => (
        <View key={exp.id} style={styles.rowCard}>
          <View style={styles.flex}>
            <Text style={styles.rowTitle}>{exp.title}</Text>
            <Text style={styles.rowSub}>
              {exp.category.toUpperCase()} • {(exp.paymentMethod ?? 'cash').toUpperCase()} •{' '}
              {formatDate(exp.createdAt)}
            </Text>
          </View>
          <Text style={styles.rowAmount}>-{formatTaka(exp.amount)}</Text>
          <Pressable
            style={styles.trashBtn}
            disabled={busy}
            onPress={() => void onDeleteExpense(exp.id)}
          >
            <Text style={styles.trashText}>Trash</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  flex: { flex: 1 },
  banner: {
    backgroundColor: colors.dangerSoft,
    padding: 14,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bannerLabel: { color: colors.danger, fontSize: 13, fontWeight: '700' },
  bannerValue: { color: colors.danger, fontSize: 18, fontWeight: '900' },
  card: {
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  label: { fontSize: 13, fontWeight: '700', color: colors.muted },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 11, fontWeight: '700', color: colors.ink },
  chipTextActive: { color: colors.brandYellow },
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
  btnText: { color: colors.ink, fontWeight: '900' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  rowCard: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  rowSub: { fontSize: 11, color: colors.muted, marginTop: 2 },
  rowAmount: { fontSize: 15, fontWeight: '800', color: colors.danger },
  trashBtn: { backgroundColor: colors.dangerSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  trashText: { color: colors.danger, fontSize: 11, fontWeight: '800' },
  disabled: { opacity: 0.45 },
});
