import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AddManualDueInput, CollectDueInput } from '../../application/useCases';
import { formatDate, formatTaka } from '../../domain/calculations';
import type { Contact, ContactType, Due, PaymentMethod } from '../../domain/types';
import { ContactPicker } from '../components/ContactPicker';
import { MethodChips } from '../components/MethodChips';
import { openCall, openSms, openWhatsApp, parseNumberInput } from '../contactActions';
import { colors } from '../theme';

interface Props {
  dues: Due[];
  contacts: Contact[];
  shopName: string;
  busy?: boolean;
  onCollectDue: (input: CollectDueInput) => Promise<boolean>;
  onAddManualDue: (input: AddManualDueInput) => Promise<boolean>;
  onError: (message: string) => void;
}

export function DueLedgerScreen({
  dues,
  contacts,
  shopName,
  busy = false,
  onCollectDue,
  onAddManualDue,
  onError,
}: Props) {
  const [filter, setFilter] = useState<ContactType>('customer');
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('cash');

  // Manual / Opening Baki form
  const [showAddForm, setShowAddForm] = useState(false);
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [dueAmt, setDueAmt] = useState('');
  const [dueNote, setDueNote] = useState('');

  const filtered = dues.filter((d) => d.type === filter);
  const total = filtered.reduce((sum, d) => sum + d.amount, 0);

  const handleAddManual = async () => {
    const parsedAmt = parseNumberInput(dueAmt);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      onError('Enter a valid positive due amount.');
      return;
    }
    const ok = await onAddManualDue({
      partyName,
      phone: partyPhone,
      type: filter,
      amount: parsedAmt,
      note: dueNote,
    });
    if (ok) {
      setPartyName('');
      setPartyPhone('');
      setDueAmt('');
      setDueNote('');
      setShowAddForm(false);
    }
  };

  const submit = (due: Due) => {
    const typed = (amounts[due.id] ?? '').trim();
    const amount = typed === '' ? due.amount : parseNumberInput(typed);
    if (!Number.isFinite(amount) || amount <= 0) {
      onError('Enter a valid positive amount.');
      return;
    }
    if (amount > due.amount) {
      onError(`Cannot exceed current due (${formatTaka(due.amount)}).`);
      return;
    }
    const verb = due.type === 'customer' ? 'Collect' : 'Pay';
    Alert.alert(
      `${verb} ${formatTaka(amount)}?`,
      `${verb} ${formatTaka(amount)} (${settleMethod.toUpperCase()}) ${due.type === 'customer' ? 'from' : 'to'} ${due.partyName}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: verb,
          onPress: async () => {
            const ok = await onCollectDue({
              dueId: due.id,
              amount,
              paymentMethod: settleMethod,
            });
            if (ok) setAmounts((prev) => ({ ...prev, [due.id]: '' }));
          },
        },
      ]
    );
  };

  const remindText = (due: Due) =>
    `Dear ${due.partyName}, your due balance at ${shopName} is ${formatTaka(due.amount)}. Please pay soon. Thank you.`;

  const remind = (due: Due) => openSms(due.phone, remindText(due), onError);
  const remindWhatsApp = (due: Due) => openWhatsApp(due.phone, remindText(due), onError);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Due Book (Baki Khata)</Text>
        <Pressable
          style={styles.addToggleBtn}
          onPress={() => setShowAddForm((prev) => !prev)}
        >
          <Text style={styles.addToggleText}>
            {showAddForm ? 'Close' : '+ Add Baki'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.segment}>
        <Pressable
          style={[styles.segBtn, filter === 'customer' && styles.segBtnActive]}
          onPress={() => {
            setFilter('customer');
            setPartyName('');
            setPartyPhone('');
          }}
        >
          <Text style={[styles.segText, filter === 'customer' && styles.segTextActive]}>
            Customers owe me
          </Text>
        </Pressable>
        <Pressable
          style={[styles.segBtn, filter === 'supplier' && styles.segBtnActive]}
          onPress={() => {
            setFilter('supplier');
            setPartyName('');
            setPartyPhone('');
          }}
        >
          <Text style={[styles.segText, filter === 'supplier' && styles.segTextActive]}>
            I owe suppliers
          </Text>
        </Pressable>
      </View>

      {showAddForm && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Add Manual / Opening {filter === 'customer' ? 'Customer' : 'Supplier'} Due
          </Text>
          <ContactPicker
            contacts={contacts}
            type={filter}
            value={partyName}
            placeholder={filter === 'customer' ? 'Customer Name' : 'Supplier Name'}
            onChangeText={setPartyName}
            onSelect={(c) => {
              setPartyName(c.name);
              setPartyPhone(c.phone);
            }}
          />
          <View style={styles.actions}>
            <TextInput
              style={styles.amountInput}
              placeholder="Amount (৳)"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              value={dueAmt}
              onChangeText={setDueAmt}
            />
            <TextInput
              style={styles.amountInput}
              placeholder="Phone (opt)"
              placeholderTextColor={colors.muted}
              keyboardType="phone-pad"
              value={partyPhone}
              onChangeText={setPartyPhone}
            />
          </View>
          <TextInput
            style={styles.amountInput}
            placeholder="Note (e.g. Old Baki / Cash Loan)"
            placeholderTextColor={colors.muted}
            value={dueNote}
            onChangeText={setDueNote}
          />
          <Pressable
            style={[styles.saveDueBtn, busy && styles.disabled]}
            disabled={busy}
            onPress={() => void handleAddManual()}
          >
            <Text style={styles.saveDueText}>{busy ? 'Saving…' : 'Save Due Entry'}</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>
          {filter === 'customer' ? 'Total to receive' : 'Total to pay'}
        </Text>
        <Text style={styles.totalValue}>{formatTaka(total)}</Text>
      </View>

      {filtered.length > 0 && (
        <View style={styles.walletBar}>
          <Text style={styles.walletLabel}>
            {filter === 'customer' ? 'Collect into Wallet' : 'Pay from Wallet'}
          </Text>
          <MethodChips value={settleMethod} onChange={setSettleMethod} />
        </View>
      )}

      {filtered.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No pending {filter} dues.</Text>
        </View>
      )}

      {filtered.map((due) => (
        <View key={due.id} style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.flex}>
              <Text style={styles.name} numberOfLines={1}>
                {due.partyName}
              </Text>
              <Text style={styles.phone} numberOfLines={1}>
                {due.phone || 'No phone'} • updated {formatDate(due.updatedAt)}
              </Text>
            </View>
            <Text style={styles.amount}>{formatTaka(due.amount)}</Text>
          </View>

          <View style={styles.actions}>
            <TextInput
              style={styles.amountInput}
              placeholder={`Amount (full ${due.amount})`}
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              value={amounts[due.id] ?? ''}
              onChangeText={(text) => setAmounts((prev) => ({ ...prev, [due.id]: text }))}
            />
            <Pressable
              style={[styles.settleBtn, busy && styles.disabled]}
              disabled={busy}
              onPress={() => submit(due)}
            >
              <Text style={styles.settleText}>{filter === 'customer' ? 'Collect' : 'Pay'}</Text>
            </Pressable>
          </View>

          <View style={styles.actions}>
            <Pressable style={styles.callBtn} onPress={() => void openCall(due.phone, onError)}>
              <Text style={styles.callText}>Call</Text>
            </Pressable>
            {filter === 'customer' && (
              <>
                <Pressable style={styles.remindBtn} onPress={() => void remind(due)}>
                  <Text style={styles.remindText}>SMS</Text>
                </Pressable>
                <Pressable style={styles.waBtn} onPress={() => void remindWhatsApp(due)}>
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
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  addToggleBtn: { backgroundColor: colors.brandYellow, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addToggleText: { color: colors.ink, fontSize: 12, fontWeight: '900' },
  cardTitle: { fontSize: 13, fontWeight: '800', color: colors.ink },
  saveDueBtn: { backgroundColor: colors.brandYellow, paddingVertical: 11, borderRadius: 8, alignItems: 'center' },
  saveDueText: { color: colors.ink, fontWeight: '900', fontSize: 13 },
  walletBar: { backgroundColor: colors.surface, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, gap: 6 },
  walletLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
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
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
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
    color: colors.ink,
  },
  settleBtn: { paddingHorizontal: 18, justifyContent: 'center', borderRadius: 8, backgroundColor: colors.ink },
  settleText: { color: colors.brandYellow, fontWeight: '800', fontSize: 13 },
  callBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: colors.successSoft, alignItems: 'center' },
  callText: { color: colors.success, fontWeight: '800', fontSize: 12 },
  remindBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: colors.blueSoft, alignItems: 'center' },
  remindText: { color: colors.blue, fontWeight: '800', fontSize: 12 },
  waBtn: { flex: 1.4, paddingVertical: 9, borderRadius: 8, backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC', alignItems: 'center' },
  waText: { color: '#15803D', fontWeight: '900', fontSize: 12 },
  disabled: { opacity: 0.45 },
});
