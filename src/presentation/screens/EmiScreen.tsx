import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { CreateEmiInput } from '../../application/useCases';
import { formatTaka, getEmiRemaining, getNextEmiDueDate } from '../../domain/calculations';
import type { EmiPlan } from '../../domain/types';
import { openCall, openSms, openWhatsApp } from '../contactActions';
import { colors } from '../theme';

interface Props {
  plans: EmiPlan[];
  totalRemaining: number;
  shopName: string;
  onCreatePlan: (input: CreateEmiInput) => Promise<boolean>;
  onCollectInstallment: (planId: string) => Promise<boolean>;
  onError: (msg: string) => void;
}

export function EmiScreen({
  plans,
  totalRemaining,
  shopName,
  onCreatePlan,
  onCollectInstallment,
  onError,
}: Props) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [itemName, setItemName] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [downPayment, setDownPayment] = useState('');
  const [months, setMonths] = useState('6');

  const handleCreate = async () => {
    const ok = await onCreatePlan({
      customerName,
      phone,
      itemName,
      totalAmount: Number(totalAmount) || 0,
      downPayment: Number(downPayment) || 0,
      installmentCount: Number(months) || 0,
    });
    if (ok) {
      setCustomerName('');
      setPhone('');
      setItemName('');
      setTotalAmount('');
      setDownPayment('');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.banner}>
        <Text style={styles.bannerLabel}>Active EMI Receivable</Text>
        <Text style={styles.bannerValue}>{formatTaka(totalRemaining)}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Create New EMI / Installment Plan</Text>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Customer Name"
            value={customerName}
            onChangeText={setCustomerName}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Phone"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
        </View>
        <TextInput
          style={styles.input}
          placeholder="Item Name (e.g. Refrigerator)"
          value={itemName}
          onChangeText={setItemName}
        />
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Total ৳"
            keyboardType="numeric"
            value={totalAmount}
            onChangeText={setTotalAmount}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Down ৳"
            keyboardType="numeric"
            value={downPayment}
            onChangeText={setDownPayment}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Months"
            keyboardType="numeric"
            value={months}
            onChangeText={setMonths}
          />
        </View>
        <Pressable style={styles.btn} onPress={() => void handleCreate()}>
          <Text style={styles.btnText}>+ Create EMI Plan</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>EMI Plans ({plans.length})</Text>
      {plans.length === 0 && (
        <View style={styles.planCard}>
          <Text style={styles.planMeta}>No EMI plans yet.</Text>
        </View>
      )}
      {plans.map((plan) => {
        const remaining = getEmiRemaining(plan);
        const nextDue = getNextEmiDueDate(plan);
        const settled = remaining <= 0;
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
            </View>

            <View style={styles.row}>
              {!settled && (
                <Pressable
                  style={styles.collectBtn}
                  onPress={() => void onCollectInstallment(plan.id)}
                >
                  <Text style={styles.collectText}>
                    Collect {formatTaka(Math.min(plan.installmentAmount, remaining))}
                  </Text>
                </Pressable>
              )}
              <Pressable style={styles.callBtn} onPress={() => void openCall(plan.phone, onError)}>
                <Text style={styles.callText}>Call</Text>
              </Pressable>
              {!settled && (
                <>
                  <Pressable
                    style={styles.smsBtn}
                    onPress={() =>
                      void openSms(
                        plan.phone,
                        `Dear ${plan.customerName}, your EMI installment of ${formatTaka(plan.installmentAmount)} for ${plan.itemName} at ${shopName} is due${nextDue ? ` on ${nextDue}` : ''}. Remaining: ${formatTaka(remaining)}.`,
                        onError
                      )
                    }
                  >
                    <Text style={styles.smsText}>SMS</Text>
                  </Pressable>
                  <Pressable
                    style={styles.waBtn}
                    onPress={() =>
                      void openWhatsApp(
                        plan.phone,
                        `Dear ${plan.customerName}, your EMI installment of ${formatTaka(plan.installmentAmount)} for ${plan.itemName} at ${shopName} is due${nextDue ? ` on ${nextDue}` : ''}. Remaining: ${formatTaka(remaining)}.`,
                        onError
                      )
                    }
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
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.bg },
  btn: { backgroundColor: colors.brandYellow, paddingVertical: 11, borderRadius: 8, alignItems: 'center' },
  btnText: { color: colors.ink, fontWeight: '900' },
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
});
