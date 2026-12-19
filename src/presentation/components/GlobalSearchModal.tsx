import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { describeSale, formatDate, formatTaka, searchKhata } from '../../domain/calculations';
import type { KhataSnapshot, StaffRole } from '../../domain/types';
import { copy, type Lang } from '../i18n';
import type { ScreenKey } from '../screens/HomeScreen';
import { radius, tabularNums, useThemedStyles, type Palette } from '../theme';
import { Badge, EmptyState, SearchBar, SheetModal } from './ui';

interface Props {
  visible: boolean;
  lang: Lang;
  snapshot: KhataSnapshot;
  activeRole: StaffRole;
  onClose: () => void;
  onNavigate: (screen: ScreenKey) => void;
}

const createStyles = (c: Palette) => ({
  groupLabel: {
    fontSize: 11,
    fontWeight: '800' as const,
    color: c.muted,
    letterSpacing: 0.4,
    marginTop: 6,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
    backgroundColor: c.surfaceAlt,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  flex: { flex: 1 },
  title: { fontSize: 13, fontWeight: '800' as const, color: c.ink },
  sub: { fontSize: 11, color: c.muted, marginTop: 1 },
  val: { fontSize: 13, fontWeight: '900' as const, color: c.ink, ...tabularNums },
  valDanger: { fontSize: 13, fontWeight: '900' as const, color: c.danger, ...tabularNums },
});

export function GlobalSearchModal({
  visible,
  lang,
  snapshot,
  activeRole,
  onClose,
  onNavigate,
}: Props) {
  const t = copy[lang];
  const styles = useThemedStyles(createStyles);
  const [query, setQuery] = useState('');
  const isSalesOnly = activeRole === 'sales';

  const results = useMemo(() => searchKhata(snapshot, query, 5), [snapshot, query]);
  const totalMatches =
    results.products.length +
    results.dues.length +
    results.contacts.length +
    results.sales.length +
    results.quotations.length;

  const jump = (screen: ScreenKey) => {
    setQuery('');
    onClose();
    onNavigate(screen);
  };

  return (
    <SheetModal
      visible={visible}
      title={t.globalSearch}
      onClose={() => {
        setQuery('');
        onClose();
      }}
    >
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder={t.searchEverything}
      />

      {!query.trim() ? (
        <EmptyState
          icon="⌕"
          title={t.searchEverything}
          subtitle="Products, barcodes, customers, dues, invoices & quotations."
        />
      ) : totalMatches === 0 ? (
        <EmptyState icon="∅" title="No matches found" subtitle="Try a different keyword or phone number." />
      ) : (
        <>
          {results.products.length > 0 && (
            <>
              <Text style={styles.groupLabel}>
                {t.stock.toUpperCase()} ({results.products.length})
              </Text>
              {results.products.map((p) => (
                <Pressable key={p.id} style={styles.row} onPress={() => jump('stock')}>
                  <View style={styles.flex}>
                    <Text style={styles.title} numberOfLines={1}>{p.name}</Text>
                    <Text style={styles.sub} numberOfLines={1}>
                      {p.sku}
                      {p.barcode ? ` • #${p.barcode}` : ''} • {p.stock} {p.unit ?? 'pcs'}
                      {!isSalesOnly ? ` • Cost ${formatTaka(p.costPrice)}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.val}>{formatTaka(p.sellPrice)}</Text>
                </Pressable>
              ))}
            </>
          )}

          {results.dues.length > 0 && (
            <>
              <Text style={styles.groupLabel}>
                {t.dueBook.toUpperCase()} ({results.dues.length})
              </Text>
              {results.dues.map((d) => (
                <Pressable key={d.id} style={styles.row} onPress={() => jump('due')}>
                  <View style={styles.flex}>
                    <Text style={styles.title} numberOfLines={1}>{d.partyName}</Text>
                    <Text style={styles.sub}>
                      {d.type.toUpperCase()} • {d.phone || 'No phone'}
                    </Text>
                  </View>
                  <Text style={styles.valDanger}>{formatTaka(d.amount)}</Text>
                </Pressable>
              ))}
            </>
          )}

          {results.contacts.length > 0 && (
            <>
              <Text style={styles.groupLabel}>
                {t.contact.toUpperCase()} ({results.contacts.length})
              </Text>
              {results.contacts.map((ct) => (
                <Pressable key={ct.id} style={styles.row} onPress={() => jump('contact')}>
                  <View style={styles.flex}>
                    <Text style={styles.title} numberOfLines={1}>{ct.name}</Text>
                    <Text style={styles.sub}>{ct.phone}</Text>
                  </View>
                  <Badge label={ct.type.toUpperCase()} tone={ct.type === 'customer' ? 'info' : 'warning'} />
                </Pressable>
              ))}
            </>
          )}

          {results.sales.length > 0 && (
            <>
              <Text style={styles.groupLabel}>
                {t.history.toUpperCase()} ({results.sales.length})
              </Text>
              {results.sales.map((s) => (
                <Pressable key={s.id} style={styles.row} onPress={() => jump('history')}>
                  <View style={styles.flex}>
                    <Text style={styles.title} numberOfLines={1}>
                      #{s.id.slice(-6).toUpperCase()} • {describeSale(s)}
                    </Text>
                    <Text style={styles.sub}>
                      {formatDate(s.createdAt)}
                      {s.customerName ? ` • ${s.customerName}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.val}>{formatTaka(s.totalAmount)}</Text>
                </Pressable>
              ))}
            </>
          )}

          {results.quotations.length > 0 && (
            <>
              <Text style={styles.groupLabel}>
                {t.quotes.toUpperCase()} ({results.quotations.length})
              </Text>
              {results.quotations.map((q) => (
                <Pressable key={q.id} style={styles.row} onPress={() => jump('quotes')}>
                  <View style={styles.flex}>
                    <Text style={styles.title} numberOfLines={1}>
                      #{q.id.slice(-6).toUpperCase()} • {q.customerName || 'Walk-in'}
                    </Text>
                    <Text style={styles.sub}>
                      {q.items.length} item(s) • {q.status.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.val}>{formatTaka(q.totalAmount)}</Text>
                </Pressable>
              ))}
            </>
          )}
        </>
      )}
    </SheetModal>
  );
}
