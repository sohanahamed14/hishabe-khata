import React, { memo, useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { AddManualDueInput, CollectDueInput } from '../../application/useCases';
import {
  buildDueReminderText,
  buildPartyLedger,
  buildPartyStatementText,
  formatDate,
  formatTaka,
  getDaysSince,
  roundMoney,
} from '../../domain/calculations';
import type { Contact, ContactType, Due, KhataSnapshot, PaymentMethod } from '../../domain/types';
import { ContactPicker } from '../components/ContactPicker';
import { MethodChips } from '../components/MethodChips';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  HeroCard,
  Input,
  LoadMoreButton,
  SearchBar,
  SectionHeader,
  SegmentedControl,
  SheetModal,
} from '../components/ui';
import { openCall, openSms, openWhatsApp, parseNumberInput, shareText } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { colors, radius } from '../theme';

const PAGE_SIZE = 25;
type DueSort = 'highest' | 'oldest' | 'recent';

interface Props {
  lang: Lang;
  snapshot: KhataSnapshot;
  dues: Due[];
  contacts: Contact[];
  shopName: string;
  busy?: boolean;
  onCollectDue: (input: CollectDueInput) => Promise<boolean>;
  onAddManualDue: (input: AddManualDueInput) => Promise<boolean>;
  onError: (message: string) => void;
}

const DueCardRow = memo(function DueCardRow({
  due,
  filter,
  amountText,
  ledgerLabel,
  busy,
  onAmountChange,
  onSubmit,
  onViewLedger,
  onCall,
  onSms,
  onWhatsApp,
}: {
  due: Due;
  filter: ContactType;
  amountText: string;
  ledgerLabel: string;
  busy: boolean;
  onAmountChange: (dueId: string, text: string) => void;
  onSubmit: (due: Due) => void;
  onViewLedger: (due: Due) => void;
  onCall: (due: Due) => void;
  onSms: (due: Due) => void;
  onWhatsApp: (due: Due) => void;
}) {
  const days = getDaysSince(due.updatedAt);
  const ageTone = days >= 30 ? 'danger' : days >= 7 ? 'warning' : 'neutral';
  const ageLabel = days === 0 ? 'Today' : `${days}d`;

  return (
    <Card>
      <View style={styles.topRow}>
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {due.partyName}
            </Text>
            <Badge label={ageLabel} tone={ageTone} />
          </View>
          <Text style={styles.phone} numberOfLines={1}>
            {due.phone || 'No phone'} • {formatDate(due.updatedAt)}
          </Text>
        </View>
        <Text style={styles.amount}>{formatTaka(due.amount)}</Text>
      </View>

      <View style={styles.actions}>
        <Input
          style={styles.flex}
          placeholder={`Amount (full ${formatTaka(due.amount)})`}
          keyboardType="numeric"
          value={amountText}
          onChangeText={(text) => onAmountChange(due.id, text)}
        />
        <Button
          label={filter === 'customer' ? 'Collect' : 'Pay'}
          tone="dark"
          compact
          disabled={busy}
          onPress={() => onSubmit(due)}
          style={styles.settleBtn}
        />
      </View>

      <View style={styles.actions}>
        <Pressable style={styles.ledgerBtn} onPress={() => onViewLedger(due)}>
          <Text style={styles.ledgerBtnText}>{ledgerLabel}</Text>
        </Pressable>
        <Pressable style={styles.callBtn} onPress={() => onCall(due)}>
          <Text style={styles.callText}>Call</Text>
        </Pressable>
        {filter === 'customer' && (
          <>
            <Pressable style={styles.remindBtn} onPress={() => onSms(due)}>
              <Text style={styles.remindText}>SMS</Text>
            </Pressable>
            <Pressable style={styles.waBtn} onPress={() => onWhatsApp(due)}>
              <Text style={styles.waText}>WhatsApp</Text>
            </Pressable>
          </>
        )}
      </View>
    </Card>
  );
});

export function DueLedgerScreen({
  lang,
  snapshot,
  dues,
  contacts,
  shopName,
  busy = false,
  onCollectDue,
  onAddManualDue,
  onError,
}: Props) {
  const t = copy[lang];
  const [filter, setFilter] = useState<ContactType>('customer');
  const [sortBy, setSortBy] = useState<DueSort>('highest');
  const [query, setQuery] = useState('');
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('cash');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [ledgerParty, setLedgerParty] = useState<Due | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [dueAmt, setDueAmt] = useState('');
  const [dueNote, setDueNote] = useState('');

  const { ofType, filtered, total, overdueCount } = useMemo(() => {
    const byType = dues.filter((d) => d.type === filter);
    const sum = roundMoney(byType.reduce((acc, d) => acc + d.amount, 0));
    const overdue = byType.filter((d) => getDaysSince(d.updatedAt) >= 7).length;
    const q = query.trim().toLowerCase();
    const matched = q
      ? byType.filter(
          (d) => d.partyName.toLowerCase().includes(q) || d.phone.toLowerCase().includes(q)
        )
      : [...byType];
    matched.sort((a, b) => {
      if (sortBy === 'highest') return b.amount - a.amount;
      if (sortBy === 'oldest') return a.updatedAt < b.updatedAt ? -1 : a.updatedAt > b.updatedAt ? 1 : 0;
      return a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0;
    });
    return { ofType: byType, filtered: matched, total: sum, overdueCount: overdue };
  }, [dues, filter, query, sortBy]);

  const shown = filtered.slice(0, visibleCount);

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

  const handleAmountChange = useCallback((dueId: string, text: string) => {
    setAmounts((prev) => ({ ...prev, [dueId]: text }));
  }, []);

  const submit = useCallback(
    (due: Due) => {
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
          { text: t.cancel, style: 'cancel' },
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
    },
    [amounts, onError, settleMethod, t.cancel, onCollectDue]
  );

  const handleCall = useCallback((d: Due) => void openCall(d.phone, onError), [onError]);
  const handleSms = useCallback(
    (d: Due) => void openSms(d.phone, buildDueReminderText(d.partyName, d.amount, shopName, lang), onError),
    [shopName, lang, onError]
  );
  const handleWhatsApp = useCallback(
    (d: Due) =>
      void openWhatsApp(d.phone, buildDueReminderText(d.partyName, d.amount, shopName, lang), onError),
    [shopName, lang, onError]
  );
  const handleViewLedger = useCallback((d: Due) => setLedgerParty(d), []);

  const activeLedger = useMemo(
    () => (ledgerParty ? buildPartyLedger(snapshot, ledgerParty.partyName, ledgerParty.type) : null),
    [ledgerParty, snapshot]
  );
  const activeStatement = useMemo(
    () =>
      ledgerParty ? buildPartyStatementText(snapshot, ledgerParty.partyName, ledgerParty.type) : '',
    [ledgerParty, snapshot]
  );

  const handleTabChange = (next: ContactType) => {
    setFilter(next);
    setPartyName('');
    setPartyPhone('');
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <SectionHeader
        title={t.dueBookTitle}
        count={ofType.length}
        action={
          <Button
            label={showAddForm ? t.close : t.addBaki}
            tone={showAddForm ? 'soft' : 'primary'}
            compact
            onPress={() => setShowAddForm((prev) => !prev)}
          />
        }
      />

      <SegmentedControl
        value={filter}
        onChange={handleTabChange}
        options={[
          { key: 'customer', label: t.customers },
          { key: 'supplier', label: t.suppliers },
        ]}
      />

      {showAddForm && (
        <Card>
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
            <Input
              style={styles.flex}
              placeholder="Amount (৳)"
              keyboardType="numeric"
              value={dueAmt}
              onChangeText={setDueAmt}
            />
            <Input
              style={styles.flex}
              placeholder="Phone (opt)"
              keyboardType="phone-pad"
              value={partyPhone}
              onChangeText={setPartyPhone}
            />
          </View>
          <Input
            placeholder="Note (e.g. Old Baki / Cash Loan)"
            value={dueNote}
            onChangeText={setDueNote}
          />
          <Button
            label={busy ? t.loading : 'Save Due Entry'}
            disabled={busy}
            onPress={() => void handleAddManual()}
          />
        </Card>
      )}

      <HeroCard
        label={filter === 'customer' ? 'Total to receive' : 'Total to pay'}
        value={formatTaka(total)}
        sub={`${ofType.length} pending account(s)${overdueCount > 0 ? ` • ${overdueCount} overdue (7d+)` : ''}`}
      />

      {ofType.length > 0 && (
        <Card style={styles.walletBar}>
          <Text style={styles.walletLabel}>
            {filter === 'customer' ? 'Collect into Wallet' : 'Pay from Wallet'}
          </Text>
          <MethodChips value={settleMethod} onChange={setSettleMethod} />
        </Card>
      )}

      {ofType.length > 1 && (
        <SegmentedControl<DueSort>
          value={sortBy}
          onChange={setSortBy}
          options={[
            { key: 'highest', label: t.sortHighest },
            { key: 'oldest', label: t.sortOldest },
            { key: 'recent', label: t.sortRecent },
          ]}
        />
      )}

      {ofType.length > 4 && (
        <SearchBar
          value={query}
          onChangeText={(txt) => {
            setQuery(txt);
            setVisibleCount(PAGE_SIZE);
          }}
          placeholder="Search name or phone…"
        />
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon="📒"
          title={`No pending ${filter} dues`}
          subtitle={query ? 'Try a different search.' : 'Use + Add Baki to add opening due.'}
        />
      ) : (
        shown.map((due) => (
          <DueCardRow
            key={due.id}
            due={due}
            filter={filter}
            amountText={amounts[due.id] ?? ''}
            ledgerLabel={t.ledger}
            busy={busy}
            onAmountChange={handleAmountChange}
            onSubmit={submit}
            onViewLedger={handleViewLedger}
            onCall={handleCall}
            onSms={handleSms}
            onWhatsApp={handleWhatsApp}
          />
        ))
      )}

      <LoadMoreButton
        shown={shown.length}
        total={filtered.length}
        onPress={() => setVisibleCount((c) => c + PAGE_SIZE)}
      />

      <SheetModal
        visible={ledgerParty !== null}
        title={ledgerParty ? `${ledgerParty.partyName} — ${t.ledger}` : t.ledger}
        onClose={() => setLedgerParty(null)}
      >
        {ledgerParty && activeLedger && (
          <>
            <View style={styles.ledgerSummary}>
              <Text style={styles.walletLabel}>Current Balance</Text>
              <Text style={styles.amount}>{formatTaka(activeLedger.currentDue)}</Text>
            </View>
            {activeLedger.entries.length === 0 ? (
              <Text style={styles.phone}>No transaction history yet.</Text>
            ) : (
              activeLedger.entries.slice(0, 15).map((entry) => {
                const bill = ledgerParty.type === 'customer' ? entry.debit : entry.credit;
                const paid = ledgerParty.type === 'customer' ? entry.credit : entry.debit;
                return (
                  <View key={entry.id} style={styles.ledgerRow}>
                    <View style={styles.flex}>
                      <Text style={styles.ledgerLabel} numberOfLines={1}>
                        {entry.label}
                      </Text>
                      <Text style={styles.phone}>{formatDate(entry.date)}</Text>
                    </View>
                    <Text style={styles.ledgerAmt}>
                      {bill > 0 ? `${formatTaka(bill)} ` : ''}
                      {paid > 0 ? `(Cr ${formatTaka(paid)})` : ''}
                    </Text>
                  </View>
                );
              })
            )}
            <View style={styles.actions}>
              {ledgerParty.phone ? (
                <Pressable
                  style={styles.waBtn}
                  onPress={() => void openWhatsApp(ledgerParty.phone, activeStatement, onError)}
                >
                  <Text style={styles.waText}>WhatsApp Statement</Text>
                </Pressable>
              ) : null}
              <Button
                label="Share"
                compact
                onPress={() => void shareText(activeStatement, onError)}
                style={styles.flex}
              />
            </View>
          </>
        )}
      </SheetModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10, paddingBottom: 24 },
  flex: { flex: 1 },
  cardTitle: { fontSize: 13, fontWeight: '800', color: colors.ink },
  walletBar: { padding: 11, gap: 6 },
  walletLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 15, fontWeight: '800', color: colors.ink, flexShrink: 1 },
  phone: { fontSize: 12, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 18, fontWeight: '900', color: colors.danger },
  actions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  settleBtn: { minWidth: 84, paddingVertical: 10 },
  ledgerBtn: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center' },
  ledgerBtnText: { color: colors.ink, fontWeight: '800', fontSize: 12 },
  callBtn: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, backgroundColor: colors.successSoft, alignItems: 'center' },
  callText: { color: colors.success, fontWeight: '800', fontSize: 12 },
  remindBtn: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, backgroundColor: colors.blueSoft, alignItems: 'center' },
  remindText: { color: colors.blue, fontWeight: '800', fontSize: 12 },
  waBtn: { flex: 1.4, paddingVertical: 9, borderRadius: radius.sm, backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC', alignItems: 'center' },
  waText: { color: '#15803D', fontWeight: '900', fontSize: 12 },
  ledgerSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  ledgerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.bg },
  ledgerLabel: { fontSize: 12, fontWeight: '700', color: colors.ink },
  ledgerAmt: { fontSize: 12, fontWeight: '800', color: colors.ink },
});
