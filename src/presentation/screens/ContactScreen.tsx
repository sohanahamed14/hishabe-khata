import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AddContactInput } from '../../application/useCases';
import { formatTaka } from '../../domain/calculations';
import type { Contact, ContactType, Due } from '../../domain/types';
import { openCall } from '../contactActions';
import { colors } from '../theme';

interface Props {
  contacts: Contact[];
  dues: Due[];
  onAddContact: (input: AddContactInput) => Promise<boolean>;
  onError: (message: string) => void;
}

export function ContactScreen({ contacts, dues, onAddContact, onError }: Props) {
  const [filter, setFilter] = useState<ContactType>('customer');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const filtered = contacts.filter((c) => c.type === filter);
  const dueOf = (contact: Contact) =>
    dues.find((d) => d.type === contact.type && d.partyName.toLowerCase() === contact.name.toLowerCase())
      ?.amount ?? 0;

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
      <Text style={styles.sectionTitle}>Contacts (Customers & Suppliers)</Text>

      <View style={styles.segment}>
        <Pressable style={[styles.segBtn, filter === 'customer' && styles.segBtnActive]} onPress={() => setFilter('customer')}>
          <Text style={[styles.segText, filter === 'customer' && styles.segTextActive]}>Customers</Text>
        </Pressable>
        <Pressable style={[styles.segBtn, filter === 'supplier' && styles.segBtnActive]} onPress={() => setFilter('supplier')}>
          <Text style={[styles.segText, filter === 'supplier' && styles.segTextActive]}>Suppliers</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <TextInput style={styles.input} placeholder={`New ${filter} name`} value={name} onChangeText={setName} />
        <TextInput style={styles.input} placeholder="Phone (017xx-xxxxxx)" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
        <TextInput style={styles.input} placeholder="Address (optional)" value={address} onChangeText={setAddress} />
        <Pressable style={styles.btn} onPress={handleAdd}>
          <Text style={styles.btnText}>+ Save {filter === 'customer' ? 'Customer' : 'Supplier'}</Text>
        </Pressable>
      </View>

      {filtered.map((contact) => {
        const due = dueOf(contact);
        return (
          <View key={contact.id} style={styles.rowCard}>
            <View style={styles.info}>
              <Text style={styles.name}>{contact.name}</Text>
              <Text style={styles.meta}>
                {contact.phone}
                {contact.address ? ` • ${contact.address}` : ''}
              </Text>
              {due > 0 && <Text style={styles.due}>Due {formatTaka(due)}</Text>}
            </View>
            <Pressable style={styles.callBtn} onPress={() => openCall(contact.phone, onError)}>
              <Text style={styles.callText}>Call</Text>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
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
  rowCard: { backgroundColor: colors.surface, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 14, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted },
  due: { fontSize: 12, fontWeight: '800', color: colors.danger },
  callBtn: { backgroundColor: colors.successSoft, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  callText: { color: colors.success, fontWeight: '800', fontSize: 12 },
});
