import React, { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AddContactInput } from '../../application/useCases';
import {
  buildPartyLedger,
  buildPartyStatementText,
  formatDate,
  formatTaka,
} from '../../domain/calculations';
import type { Contact, ContactType, KhataSnapshot } from '../../domain/types';
import { openCall, openWhatsApp } from '../contactActions';
import { colors } from '../theme';

interface Props {
  snapshot: KhataSnapshot;
  onAddContact: (input: AddContactInput) => Promise<boolean>;
  onError: (message: string) => void;
}

export function ContactScreen({ snapshot, onAddContact, onError }: Props) {
  const [filter, setFilter] = useState<ContactType>('customer');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = snapshot.contacts.filter((c) => c.type === filter);
  const dueOf = (contact: Contact) =>
    snapshot.dues.find(
      (d) =>
        d.type === contact.type &&
        d.partyName.trim().toLowerCase() === contact.name.trim().toLowerCase()
    )?.amount ?? 0;

  const handleAdd = async () => {
    const ok = await onAddContact({ name, phone, type: filter, address });
    if (ok) {
      setName('');
      setPhone('');
      setAddress('');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.sectionTitle}>Contacts & Party Ledger</Text>

      <View style={styles.segment}>
        <Pressable
          style={[styles.segBtn, filter === 'customer' && styles.segBtnActive]}
          onPress={() => {
            setFilter('customer');
            setExpandedId(null);
          }}
        >
          <Text style={[styles.segText, filter === 'customer' && styles.segTextActive]}>
            Customers
          </Text>
        </Pressable>
        <Pressable
          style={[styles.segBtn, filter === 'supplier' && styles.segBtnActive]}
          onPress={() => {
            setFilter('supplier');
            setExpandedId(null);
          }}
        >
          <Text style={[styles.segText, filter === 'supplier' && styles.segTextActive]}>
            Suppliers
          </Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <TextInput
          style={styles.input}
          placeholder={`New ${filter} name`}
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={styles.input}
          placeholder="Phone (017xx-xxxxxx)"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />
        <TextInput
          style={styles.input}
          placeholder="Address (optional)"
          value={address}
          onChangeText={setAddress}
        />
        <Pressable style={styles.btn} onPress={handleAdd}>
          <Text style={styles.btnText}>
            + Save {filter === 'customer' ? 'Customer' : 'Supplier'}
          </Text>
        </Pressable>
      </View>

      {filtered.map((contact) => {
        const due = dueOf(contact);
        const expanded = expandedId === contact.id;
        const ledger = expanded ? buildPartyLedger(snapshot, contact.name, contact.type) : null;
        const statementText = expanded
          ? buildPartyStatementText(snapshot, contact.name, contact.type)
          : '';

        return (
          <View key={contact.id} style={styles.rowCard}>
            <View style={styles.topRow}>
              <Pressable
                style={styles.info}
                onPress={() => setExpandedId(expanded ? null : contact.id)}
              >
                <Text style={styles.name}>{contact.name}</Text>
                <Text style={styles.meta}>
                  {contact.phone}
                  {contact.address ? ` • ${contact.address}` : ''}
                </Text>
                {due > 0 && <Text style={styles.due}>Balance: {formatTaka(due)}</Text>}
                <Text style={styles.ledgerLink}>
                  {expanded ? 'Hide Ledger ▲' : 'View Ledger Statement ▼'}
                </Text>
              </Pressable>
              <Pressable style={styles.callBtn} onPress={() => openCall(contact.phone, onError)}>
                <Text style={styles.callText}>Call</Text>
              </Pressable>
            </View>

            {expanded && ledger && (
              <View style={styles.ledgerBox}>
                <Text style={styles.ledgerTitle}>
                  Transaction History ({ledger.entries.length})
                </Text>
                {ledger.entries.length === 0 ? (
                  <Text style={styles.meta}>No transactions recorded yet.</Text>
                ) : (
                  ledger.entries.slice(0, 8).map((entry) => (
                    <View key={entry.id} style={styles.ledgerRow}>
                      <View style={styles.flex}>
                        <Text style={styles.ledgerLabel} numberOfLines={1}>
                          {entry.label}
                        </Text>
                        <Text style={styles.meta}>{formatDate(entry.date)}</Text>
                      </View>
                      <Text style={styles.ledgerAmt}>
                        {entry.debit > 0 ? `${formatTaka(entry.debit)} ` : ''}
                        {entry.credit > 0 ? `(Paid ${formatTaka(entry.credit)})` : ''}
                      </Text>
                    </View>
                  ))
                )}

                <View style={styles.actionRow}>
                  <Pressable
                    style={styles.waBtn}
                    onPress={() => void openWhatsApp(contact.phone, statementText, onError)}
                  >
                    <Text style={styles.waText}>WhatsApp Statement</Text>
                  </Pressable>
                  <Pressable
                    style={styles.shareBtn}
                    onPress={() => void Share.share({ message: statementText })}
                  >
                    <Text style={styles.shareText}>Share</Text>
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
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 10, padding: 4, borderWidth: 1, borderColor: colors.border },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.brandYellow },
  segText: { fontSize: 13, fontWeight: '700', color: colors.muted },
  segTextActive: { color: colors.ink, fontWeight: '800' },
  card: { backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 8 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.bg },
  btn: { backgroundColor: colors.brandYellow, paddingVertical: 11, borderRadius: 8, alignItems: 'center' },
  btnText: { color: colors.ink, fontWeight: '800' },
  rowCard: { backgroundColor: colors.surface, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 14, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted },
  due: { fontSize: 12, fontWeight: '800', color: colors.danger },
  ledgerLink: { fontSize: 11, fontWeight: '800', color: colors.blue, marginTop: 2 },
  callBtn: { backgroundColor: colors.successSoft, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  callText: { color: colors.success, fontWeight: '800', fontSize: 12 },
  ledgerBox: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 8 },
  ledgerTitle: { fontSize: 13, fontWeight: '800', color: colors.ink },
  ledgerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  ledgerLabel: { fontSize: 12, fontWeight: '700', color: colors.ink },
  ledgerAmt: { fontSize: 12, fontWeight: '800', color: colors.ink },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  waBtn: { flex: 2, backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC', paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  waText: { color: '#15803D', fontWeight: '900', fontSize: 12 },
  shareBtn: { flex: 1, backgroundColor: colors.brandYellow, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  shareText: { color: colors.ink, fontWeight: '900', fontSize: 12 },
});
