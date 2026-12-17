import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Contact, ContactType } from '../../domain/types';
import { colors } from '../theme';

interface Props {
  contacts: Contact[];
  type: ContactType;
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  onSelect: (contact: Contact) => void;
}

export function ContactPicker({
  contacts,
  type,
  value,
  placeholder,
  onChangeText,
  onSelect,
}: Props) {
  const [open, setOpen] = useState(false);

  const ofType = useMemo(() => contacts.filter((c) => c.type === type), [contacts, type]);
  const needle = value.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!needle) return ofType.slice(0, 6);
    return ofType
      .filter(
        (c) => c.name.toLowerCase().includes(needle) || c.phone.toLowerCase().includes(needle)
      )
      .slice(0, 6);
  }, [ofType, needle]);

  const showList = ofType.length > 0 && open && matches.length > 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          value={value}
          onChangeText={(text) => {
            onChangeText(text);
            if (text.trim().length > 0) setOpen(true);
          }}
        />
        {ofType.length > 0 && (
          <Pressable
            style={[styles.pickBtn, open && styles.pickBtnActive]}
            onPress={() => setOpen((prev) => !prev)}
          >
            <Text style={[styles.pickText, open && styles.pickTextActive]}>
              {open ? 'Hide' : 'Pick'}
            </Text>
          </Pressable>
        )}
      </View>

      {showList && matches.length > 0 && (
        <View style={styles.list}>
          {matches.map((c) => (
            <Pressable
              key={c.id}
              style={styles.item}
              onPress={() => {
                onSelect(c);
                setOpen(false);
              }}
            >
              <Text style={styles.itemName} numberOfLines={1}>
                {c.name}
              </Text>
              <Text style={styles.itemPhone}>{c.phone}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  inputRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.bg,
    color: colors.ink,
  },
  pickBtn: {
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.blueSoft,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  pickBtnActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  pickText: { fontSize: 12, fontWeight: '800', color: colors.blue },
  pickTextActive: { color: colors.brandYellow },
  list: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg,
    gap: 8,
  },
  itemName: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.ink },
  itemPhone: { fontSize: 11, color: colors.muted, fontWeight: '600' },
});
