import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatDate } from '../../domain/calculations';
import type { TrashItem } from '../../domain/types';
import { colors } from '../theme';

interface Props {
  items: TrashItem[];
  onRestore: (trashId: string) => Promise<boolean>;
  onEmptyTrash: () => Promise<boolean>;
}

export function TrashScreen({ items, onRestore, onEmptyTrash }: Props) {
  const confirmEmpty = () => {
    Alert.alert('Empty Recycle Bin?', 'All deleted items will be permanently removed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Empty', style: 'destructive', onPress: () => void onEmptyTrash() },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Recycle Bin ({items.length})</Text>
        {items.length > 0 && (
          <Pressable style={styles.emptyBtn} onPress={confirmEmpty}>
            <Text style={styles.emptyBtnText}>Empty Trash</Text>
          </Pressable>
        )}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>Recycle Bin is empty. Deleted products & expenses appear here.</Text>
        </View>
      ) : (
        items.map((item) => (
          <View key={item.id} style={styles.rowCard}>
            <View style={styles.flex}>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={styles.meta}>
                {item.kind.toUpperCase()} • Deleted {formatDate(item.deletedAt)}
              </Text>
            </View>
            <Pressable style={styles.restoreBtn} onPress={() => void onRestore(item.id)}>
              <Text style={styles.restoreText}>Restore</Text>
            </Pressable>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  emptyBtn: { backgroundColor: colors.dangerSoft, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  emptyBtnText: { color: colors.danger, fontWeight: '800', fontSize: 12 },
  emptyCard: { backgroundColor: colors.surface, padding: 20, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  emptyText: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  rowCard: { backgroundColor: colors.surface, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontSize: 14, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 11, color: colors.muted, marginTop: 2 },
  restoreBtn: { backgroundColor: colors.brandYellow, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  restoreText: { color: colors.ink, fontWeight: '800', fontSize: 12 },
});
