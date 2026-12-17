import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { buildReceiptText, describeSale, formatDate, formatTaka } from '../../domain/calculations';
import type { Sale, ShopProfile } from '../../domain/types';
import { shareText } from '../contactActions';
import { colors } from '../theme';

interface Props {
  shop: ShopProfile;
  sales: Sale[];
  canVoid?: boolean;
  onVoid: (saleId: string) => Promise<boolean>;
  onError: (msg: string) => void;
}

export function SalesHistoryScreen({ shop, sales, canVoid = true, onVoid, onError }: Props) {
  const confirmVoid = (sale: Sale) => {
    Alert.alert(
      'Void this sale?',
      `${describeSale(sale)} — ${formatTaka(sale.totalAmount)}\nStock will be restored and any due removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Void Sale', style: 'destructive', onPress: () => void onVoid(sale.id) },
      ]
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.sectionTitle}>Sales History ({sales.length})</Text>
      {sales.length === 0 && (
        <View style={styles.card}>
          <Text style={styles.meta}>No sales recorded yet.</Text>
        </View>
      )}
      {sales.map((sale) => (
        <View key={sale.id} style={[styles.card, sale.voided && styles.cardVoided]}>
          <View style={styles.top}>
            <View style={styles.flex}>
              <Text style={[styles.title, sale.voided && styles.strike]} numberOfLines={1}>
                {describeSale(sale)}
              </Text>
              <Text style={styles.meta}>
                {formatDate(sale.createdAt)} • {sale.paymentMethod.toUpperCase()}
                {sale.customerName ? ` • ${sale.customerName}` : ''}
              </Text>
            </View>
            <View style={styles.amountCol}>
              <Text style={[styles.amount, sale.voided && styles.strike]}>{formatTaka(sale.totalAmount)}</Text>
              {sale.voided ? (
                <Text style={styles.voidBadge}>VOIDED</Text>
              ) : sale.dueAmount > 0 ? (
                <Text style={styles.dueBadge}>Due {formatTaka(sale.dueAmount)}</Text>
              ) : (
                <Text style={styles.paidBadge}>PAID</Text>
              )}
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable
              style={styles.shareBtn}
              onPress={() => void shareText(buildReceiptText(sale, shop), onError)}
            >
              <Text style={styles.shareText}>Receipt</Text>
            </Pressable>
            {canVoid && !sale.voided && (
              <Pressable style={styles.voidBtn} onPress={() => confirmVoid(sale)}>
                <Text style={styles.voidText}>Void</Text>
              </Pressable>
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
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  card: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  cardVoided: { opacity: 0.6 },
  top: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  title: { fontSize: 14, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  strike: { textDecorationLine: 'line-through' },
  amountCol: { alignItems: 'flex-end', gap: 2 },
  amount: { fontSize: 16, fontWeight: '900', color: colors.ink },
  voidBadge: { fontSize: 11, fontWeight: '800', color: colors.danger },
  dueBadge: { fontSize: 11, fontWeight: '800', color: colors.warning },
  paidBadge: { fontSize: 11, fontWeight: '800', color: colors.success },
  actions: { flexDirection: 'row', gap: 8 },
  shareBtn: { flex: 1, backgroundColor: colors.brandYellowSoft, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  shareText: { color: colors.ink, fontWeight: '800', fontSize: 12 },
  voidBtn: { flex: 1, backgroundColor: colors.dangerSoft, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  voidText: { color: colors.danger, fontWeight: '800', fontSize: 12 },
});
