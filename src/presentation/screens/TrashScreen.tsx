import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatDate } from '../../domain/calculations';
import type { TrashItem } from '../../domain/types';
import { Badge, Button, Card, EmptyState, SectionHeader } from '../components/ui';
import { copy, type Lang } from '../i18n';
import { colors } from '../theme';

interface Props {
  lang?: Lang;
  items: TrashItem[];
  onRestore: (trashId: string) => Promise<boolean>;
  onEmptyTrash: () => Promise<boolean>;
}

export function TrashScreen({ lang = 'en', items, onRestore, onEmptyTrash }: Props) {
  const t = copy[lang];
  const confirmEmpty = () => {
    Alert.alert(`${t.emptyTrash}?`, 'All deleted items will be permanently removed.', [
      { text: t.cancel, style: 'cancel' },
      { text: t.delete, style: 'destructive', onPress: () => void onEmptyTrash() },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <SectionHeader
        title={t.trash}
        count={items.length}
        action={
          items.length > 0 ? (
            <Button label={t.emptyTrash} tone="danger" compact onPress={confirmEmpty} />
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState icon="🗑" title={t.trashEmpty} subtitle={t.trashEmptySub} />
      ) : (
        items.map((item) => (
          <Card key={item.id} style={styles.rowCard}>
            <View style={styles.flex}>
              <Text style={styles.label} numberOfLines={1}>
                {item.label}
              </Text>
              <View style={styles.metaRow}>
                <Badge
                  label={item.kind.toUpperCase()}
                  tone={item.kind === 'product' ? 'info' : 'warning'}
                />
                <Text style={styles.meta}>Deleted {formatDate(item.deletedAt)}</Text>
              </View>
            </View>
            <Button label={t.restore} compact onPress={() => void onRestore(item.id)} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10, paddingBottom: 24 },
  flex: { flex: 1, gap: 4 },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontSize: 14, fontWeight: '800', color: colors.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { fontSize: 11, color: colors.muted },
});
