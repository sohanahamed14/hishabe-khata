import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { formatDate } from '../../domain/calculations';
import type { TrashItem } from '../../domain/types';
import { Badge, Button, Card, EmptyState, SectionHeader } from '../components/ui';
import { confirmAction } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { useThemedStyles, type Palette } from '../theme';

interface Props {
  lang?: Lang;
  items: TrashItem[];
  onRestore: (trashId: string) => Promise<boolean>;
  onEmptyTrash: () => Promise<boolean>;
}

export function TrashScreen({ lang = 'en', items, onRestore, onEmptyTrash }: Props) {
  const styles = useThemedStyles(createStyles);
  const t = copy[lang];
  const confirmEmpty = () => {
    confirmAction(
      `${t.emptyTrash}?`,
      'All deleted items will be permanently removed.',
      () => onEmptyTrash(),
      { confirmLabel: t.delete, cancelLabel: t.cancel, destructive: true }
    );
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

const createStyles = (colors: Palette) => ({
    container: { padding: 14, gap: 10, paddingBottom: 108 },
    flex: { flex: 1, gap: 4 },
    rowCard: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10 },
    label: { fontSize: 14, fontWeight: '800' as const, color: colors.ink },
    metaRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
    meta: { fontSize: 11, color: colors.muted },
  });
