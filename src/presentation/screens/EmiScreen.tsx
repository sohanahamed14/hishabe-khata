import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { CreateEmiInput, UpdateEmiInput } from '../../application/useCases';
import { formatTaka, getEmiRemaining, getNextEmiDueDate } from '../../domain/calculations';
import type { Contact, EmiPlan, PaymentMethod } from '../../domain/types';
import { ContactPicker } from '../components/ContactPicker';
import { MethodChips } from '../components/MethodChips';
import { openCall, openSms, openWhatsApp, parseNumberInput } from '../contactActions';
import { colors } from '../theme';

interface Props {
  plans: EmiPlan[];
  contacts: Contact[];
  totalRemaining: number;
  shopName: string;
  busy?: boolean;
  onCreatePlan: (input: CreateEmiInput) => Promise<boolean>;
  onUpdatePlan: (input: UpdateEmiInput) => Promise<boolean>;
  onDeletePlan: (planId: string) => Promise<boolean>;
  onCollectInstallment: (planId: string, paymentMethod?: PaymentMethod) => Promise<boolean>;
  onError: (msg: string) => void;
}

export function EmiScreen({
  plans,
  contacts,
  totalRemaining,
  shopName,
  busy = false,
  onCreatePlan,
  onUpdatePlan,
  onDeletePlan,
  onCollectInstallment,
  onError,
}: Props) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [itemName, setItemName] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [downPayment, setDownPayment] = useState('');
  const [downMethod, setDownMethod] = useState<PaymentMethod>('cash');
  const [months, setMonths] = useState('6');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('cash');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCustomer, setEditCustomer] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editItem, setEditItem] = useState('');

  const handleCreate = async () => {
    const parsedTotal = parseNumberInput(totalAmount);
    const parsedDown = downPayment.trim() === '' ? 0 : parseNumberInput(downPayment);
    const parsedMonths = parseNumberInput(months);
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      onError('Enter a valid total amount greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedDown) || parsedDown < 0) {
      onError('Enter a valid non-negative down payment.');
      return;
    }
    if (!Number.isFinite(parsedMonths) || parsedMonths < 1) {
      onError('Installments must be at least 1 month.');
      return;
    }
    const ok = await onCreatePlan({
      customerName,
      phone,
      itemName,
      totalAmount: parsedTotal,
      downPayment: parsedDown,
      downPaymentMethod: downMethod,
      installmentCount: parsedMonths,
    });
    if (ok) {
      setCustomerName('');
      setPhone('');
      setItemName('');
      setTotalAmount('');
      setDownPayment('');
      setMonths('6');
    }
  };

  const startEdit = (plan: EmiPlan) => {
    setEditingId(plan.id);
    setEditCustomer(plan.customerName);
    setEditPhone(plan.phone);
    setEditItem(plan.itemName);
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    const ok = await onUpdatePlan({
      id: editingId,
      customerName: editCustomer,
      phone: editPhone,
      itemName: editItem,
    });
    if (ok) setEditingId(null);
  };

  const confirmDelete = (plan: EmiPlan) => {
    Alert.alert(
      'Delete EMI Plan?',
      `Permanently remove ${plan.customerName} — ${plan.itemName} and its EMI cash entries?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void onDeletePlan(plan.id);
            setEditingId(null);
          },
        },
      ]
    );
  };

  const confirmCollect = (plan: EmiPlan, dueNow: number) => {
    Alert.alert(
      `Collect ${formatTaka(dueNow)}?`,
      `Record installment #${plan.paidCount + 1} (${collectMethod.toUpperCase()}) for ${plan.customerName} (${plan.itemName}).`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Collect', onPress: () => void onCollectInstallment(plan.id, collectMethod) },
      ]
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.banner}>
        <Text style={styles.bannerLabel}>Active EMI Receivable</Text>
        <Text style={styles.bannerValue}>{formatTaka(totalRemaining)}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Create New EMI / Installment Plan</Text>
        <ContactPicker
          contacts={contacts}
          type="customer"
          value={customerName}
          placeholder="Customer Name"
          onChangeText={setCustomerName}
          onSelect={(c) => {
            setCustomerName(c.name);
            setPhone(c.phone);
          }}
        />
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Phone"
            placeholderTextColor={colors.muted}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Item Name (e.g. TV)"
            placeholderTextColor={colors.muted}
            value={itemName}
            onChangeText={setItemName}
          />
        </View>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Total ৳"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={totalAmount}
            onChangeText={setTotalAmount}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Down ৳"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={downPayment}
            onChangeText={setDownPayment}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Months"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={months}
            onChangeText={setMonths}
          />
        </View>
        <Text style={styles.subLabel}>Down Payment Wallet</Text>
        <MethodChips value={downMethod} onChange={setDownMethod} />
        <Pressable
          style={[styles.btn, busy && styles.disabled]}
          disabled={busy}
          onPress={() => void handleCreate()}
        >
          <Text style={styles.btnText}>{busy ? 'Saving…' : '+ Create EMI Plan'}</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>EMI Plans ({plans.length})</Text>
      {plans.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.subLabel}>Collect Installment Into Wallet</Text>
          <MethodChips value={collectMethod} onChange={setCollectMethod} />
        </View>
      )}
      {plans.length === 0 && (
        <View style={styles.planCard}>
          <Text style={styles.planMeta}>No EMI plans yet.</Text>
        </View>
      )}
      {plans.map((plan) => {
        const remaining = getEmiRemaining(plan);
        const nextDue = getNextEmiDueDate(plan);
        const settled = remaining <= 0;
        const editing = editingId === plan.id;
        const nextInstallmentAmt = Math.min(plan.installmentAmount, remaining);
        const reminderMsg = `Dear ${plan.customerName}, your EMI installment of ${formatTaka(nextInstallmentAmt)} for ${plan.itemName} at ${shopName} is due${nextDue ? ` on ${nextDue}` : ''}. Remaining: ${formatTaka(remaining)}.`;
        return (
          <View key={plan.id} style={styles.planCard}>
            <View style={styles.planTop}>
              <View style={styles.flex}>
                <Text style={styles.planTitle}>
                  {plan.customerName} — {plan.itemName}
                </Text>
                <Text style={styles.planMeta}>
                  Paid {plan.paidCount}/{plan.installmentCount} • {formatTaka(plan.installmentAmount)}/mo
                  {nextDue ? ` • Next: ${nextDue}` : ' • Completed ✓'}
                </Text>
              </View>
              <Text style={[styles.planRemain, settled && styles.planSettled]}>
                {settled ? 'PAID' : formatTaka(remaining)}
              </Text>
              <Pressable
                style={styles.editBtn}
                onPress={() => (editing ? setEditingId(null) : startEdit(plan))}
              >
                <Text style={styles.editText}>{editing ? 'Close' : 'Edit'}</Text>
              </Pressable>
            </View>

            {editing && (
              <View style={styles.editBox}>
                <TextInput
                  style={styles.input}
                  placeholder="Customer Name"
                  placeholderTextColor={colors.muted}
                  value={editCustomer}
                  onChangeText={setEditCustomer}
                />
                <View style={styles.row}>
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Phone"
                    placeholderTextColor={colors.muted}
                    keyboardType="phone-pad"
                    value={editPhone}
                    onChangeText={setEditPhone}
                  />
                  <TextInput
                    style={[styles.input, styles.flex]}
                    placeholder="Item Name"
                    placeholderTextColor={colors.muted}
                    value={editItem}
                    onChangeText={setEditItem}
                  />
                </View>
                <View style={styles.row}>
                  <Pressable
                    style={[styles.btn, styles.flex, busy && styles.disabled]}
                    disabled={busy}
                    onPress={() => void handleSaveEdit()}
                  >
                    <Text style={styles.btnText}>Save</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.delBtn, styles.flex]}
                    onPress={() => confirmDelete(plan)}
                  >
                    <Text style={styles.delText}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            )}

            <View style={styles.row}>
              {!settled && (
                <Pressable
                  style={[styles.collectBtn, busy && styles.disabled]}
                  disabled={busy}
                  onPress={() => confirmCollect(plan, nextInstallmentAmt)}
                >
                  <Text style={styles.collectText}>Collect {formatTaka(nextInstallmentAmt)}</Text>
                </Pressable>
              )}
              <Pressable style={styles.callBtn} onPress={() => void openCall(plan.phone, onError)}>
                <Text style={styles.callText}>Call</Text>
              </Pressable>
              {!settled && (
                <>
                  <Pressable
                    style={styles.smsBtn}
                    onPress={() => void openSms(plan.phone, reminderMsg, onError)}
                  >
                    <Text style={styles.smsText}>SMS</Text>
                  </Pressable>
                  <Pressable
                    style={styles.waBtn}
                    onPress={() => void openWhatsApp(plan.phone, reminderMsg, onError)}
                  >
                    <Text style={styles.waText}>WA</Text>
                  </Pressable>
                </>
              )}
            </View>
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
  bannerLabel: { color: '#D1D5DB', fontSize: 13, fontWeight: '700' },
  bannerValue: { color: colors.brandYellow, fontSize: 19, fontWeight: '900' },
  card: { backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  subLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.bg,
    color: colors.ink,
  },
  btn: { backgroundColor: colors.brandYellow, paddingVertical: 11, borderRadius: 8, alignItems: 'center' },
  btnText: { color: colors.ink, fontWeight: '900' },
  delBtn: { backgroundColor: colors.dangerSoft, paddingVertical: 11, borderRadius: 8, alignItems: 'center' },
  delText: { color: colors.danger, fontWeight: '900' },
  editBtn: { backgroundColor: colors.bg, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  editText: { color: colors.ink, fontSize: 11, fontWeight: '800' },
  editBox: { gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  planCard: { backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 10 },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  planMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  planRemain: { fontSize: 16, fontWeight: '900', color: colors.danger },
  planSettled: { color: colors.success },
  collectBtn: { flex: 2, backgroundColor: colors.ink, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  collectText: { color: colors.brandYellow, fontWeight: '800', fontSize: 12 },
  callBtn: { flex: 1, backgroundColor: colors.successSoft, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  callText: { color: colors.success, fontWeight: '800', fontSize: 12 },
  smsBtn: { flex: 1, backgroundColor: colors.blueSoft, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  smsText: { color: colors.blue, fontWeight: '800', fontSize: 12 },
  waBtn: { flex: 1, backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC', paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  waText: { color: '#15803D', fontWeight: '900', fontSize: 12 },
  disabled: { opacity: 0.45 },
});
