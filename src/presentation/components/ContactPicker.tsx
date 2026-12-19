import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { Contact, ContactType } from '../../domain/types';
import { radius, useTheme, useThemedStyles, type Palette } from '../theme';

interface Props {
  contacts: Contact[];
  type: ContactType;
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  onSelect: (contact: Contact) => void;
}

const createStyles = (c: Palette) => ({
  wrap: { gap: 4 },
  inputRow: { flexDirection: 'row' as const, gap: 6, alignItems: 'center' as const },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: c.surfaceAlt,
    color: c.ink,
    fontSize: 14,
  },
  pickBtn: {
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: radius.sm,
    backgroundColor: c.blueSoft,
    borderWidth: 1,
    borderColor: c.blue,
  },
  pickBtnActive: { backgroundColor: c.chipActiveBg, borderColor: c.chipActiveBg },
  pickText: { fontSize: 12, fontWeight: '800' as const, color: c.blue },
  pickTextActive: { color: c.chipActiveFg },
  list: {
    backgroundColor: c.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: c.borderStrong,
    overflow: 'hidden' as const,
  },
  item: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
    gap: 8,
  },
  itemName: { flex: 1, fontSize: 13, fontWeight: '700' as const, color: c.ink },
  itemPhone: { fontSize: 11, color: c.muted, fontWeight: '600' as const },
});

export function ContactPicker({
  contacts,
  type,
  value,
  placeholder,
  onChangeText,
  onSelect,
}: Props) {
  const { colors: c } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);

  const ofType = useMemo(() => contacts.filter((ct) => ct.type === type), [contacts, type]);
  const needle = value.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!needle) return ofType.slice(0, 6);
    return ofType
      .filter(
        (ct) => ct.name.toLowerCase().includes(needle) || ct.phone.toLowerCase().includes(needle)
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
          placeholderTextColor={c.subtle}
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

      {showList && (
        <View style={styles.list}>
          {matches.map((ct) => (
            <Pressable
              key={ct.id}
              style={styles.item}
              onPress={() => {
                onSelect(ct);
                setOpen(false);
              }}
            >
              <Text style={styles.itemName} numberOfLines={1}>
                {ct.name}
              </Text>
              <Text style={styles.itemPhone}>{ct.phone}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
