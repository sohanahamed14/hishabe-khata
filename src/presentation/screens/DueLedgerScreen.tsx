import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { CollectDueInput } from '../../application/useCases';
import { formatDate, formatTaka } from '../../domain/calculations';
import type { ContactType, Due } from '../../domain/types';
import { openCall, openSms, openWhatsApp } from '../contactActions';
import { colors } from '../theme';

interface Props {
  dues: Due[];
  shopName: string;
  onCollectDue: (input: CollectDueInput) => Promise<boolean>;
  onError: (message: string) => void;
}

export function DueLedgerScreen({ dues, shopName, onCollectDue, onError }: Props) {
  const [filter, setFilter] = useState<ContactType>('customer');
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const filtered = dues.filter((d) => d.type === filter);
  const total = filtered.reduce((sum, d) => sum + d.amount, 0);

  const submit = async (due: Due) => {
    const typed = (amounts[due.id] ?? '').trim();
    const amount = typed === '' ? due.amount : Number(typed) || 0;
    const ok = await onCollectDue({ dueId: due.id, amount });
    if (ok) setAmounts((prev) => ({ ...prev, [due.id]: '' }));
  };

  const remindText = (due: Due) =>
    `Dear ${due.partyName}, your due balance at ${shopName} is ${formatTaka(due.amount)}. Please pay soon. Thank you.`;

  const remind = (due: Due) => openSms(due.phone, remindText(due), onError);
  const remindWhatsApp = (due: Due) => openWhatsApp(due.phone, remindText(due), onError);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.sectionTitle}>Due Book (Baki Khata)</Text>

      <View style={styles.segment}>
        <Pressable
          style={[styles.segBtn, filter === 'customer' && styles.segBtnActive]}
          onPress={() => setFilter('customer')}
        >
          <Text style={[styles.segText, filter === 'customer' && styles.segTextActive]}>
            Customers owe me
          </Text>
        </Pressable>
        <Pressable
          style={[styles.segBtn, filter === 'supplier' && styles.segBtnActive]}
          onPress={() => setFilter('supplier')}
        >
          <Text style={[styles.segText, filter === 'supplier' && styles.segTextActive]}>
            I owe suppliers
          </Text>
        </Pressable>
      </View>

      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>
          {filter === 'customer' ? 'Total to receive' : 'Total to pay'}
        </Text>
        <Text style={styles.totalValue}>{formatTaka(total)}</Text>
      </View>

      {filtered.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No pending {filter} dues.</Text>
        </View>
      )}

      {filtered.map((due) => (
        <View key={due.id} style={styles.card}>
          <View style={styles.topRow}>
            <View>
              <Text style={styles.name}>{due.partyName}</Text>
              <Text style={styles.phone}>
                {due.phone || 'No phone'} • updated {formatDate(due.updatedAt)}
              </Text>
            </View>
            <Text style={styles.amount}>{formatTaka(due.amount)}</Text>
          </View>

          <View style={styles.actions}>
            <TextInput
              style={styles.amountInput}
              placeholder={`Amount (full ${due.amount})`}
              keyboardType="numeric"
              value={amounts[due.id] ?? ''}
              onChangeText={(text) => setAmounts((prev) => ({ ...prev, [due.id]: text }))}
            />
            <Pressable style={styles.settleBtn} onPress={() => submit(due)}>
              <Text style={styles.settleText}>{filter === 'customer' ? 'Collect' : 'Pay'}</Text>
            </Pressable>
          </View>

          <View style={styles.actions}>
            <Pressable style={styles.callBtn} onPress={() => openCall(due.phone, onError)}>
              <Text style={styles.callText}>Call</Text>
            </Pressable>
            {filter === 'customer' && (
              <>
                <Pressable style={styles.remindBtn} onPress={() => remind(due)}>
                  <Text style={styles.remindText}>SMS</Text>
                </Pressable>
                <Pressable style={styles.waBtn} onPress={() => remindWhatsApp(due)}>
                  <Text style={styles.waText}>WhatsApp</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 10, padding: 4, borderWidth: 1, borderColor: colors.border },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.brandYellow },
  segText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  segTextActive: { color: colors.ink, fontWeight: '800' },
  totalCard: {
    backgroundColor: colors.ink,
    padding: 14,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: { color: '#D1D5DB', fontSize: 13, fontWeight: '600' },
  totalValue: { color: colors.brandYellow, fontSize: 20, fontWeight: '900' },
  emptyCard: { backgroundColor: colors.surface, padding: 20, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  emptyText: { color: colors.muted, fontWeight: '600' },
  card: { backgroundColor: colors.surface, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '800', color: colors.ink },
  phone: { fontSize: 12, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 18, fontWeight: '900', color: colors.danger },
  actions: { flexDirection: 'row', gap: 8 },
  amountInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.bg,
  },
  settleBtn: { paddingHorizontal: 18, justifyContent: 'center', borderRadius: 8, backgroundColor: colors.ink },
  settleText: { color: colors.brandYellow, fontWeight: '800', fontSize: 13 },
  callBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: colors.successSoft, alignItems: 'center' },
  callText: { color: colors.success, fontWeight: '800', fontSize: 12 },
  remindBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: colors.blueSoft, alignItems: 'center' },
  remindText: { color: colors.blue, fontWeight: '800', fontSize: 12 },
  waBtn: { flex: 1.4, paddingVertical: 9, borderRadius: 8, backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC', alignItems: 'center' },
  waText: { color: '#15803D', fontWeight: '900', fontSize: 12 },
});
