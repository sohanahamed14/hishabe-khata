import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { AddManualDueInput, CollectDueInput } from '../../application/useCases';
import {
  buildDuePaymentReceiptText,
  buildDueReminderText,
  buildOverdueSummaryText,
  buildPartyLedger,
  buildPartyStatementText,
  formatDate,
  formatTaka,
  getDaysSince,
  roundMoney,
} from '../../domain/calculations';
import type { Contact, ContactType, Due, KhataSnapshot, PaymentMethod, ShopProfile } from '../../domain/types';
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
import { confirmAction, openCall, openSms, openWhatsApp, parseNumberInput, shareText } from '../contactActions';
import { copy, type Lang } from '../i18n';
import type { DuePaymentReceiptState } from '../state/useKhata';
import { radius, tabularNums, useThemedStyles, type Palette } from '../theme';

const PAGE_SIZE = 25;
type DueSort = 'highest' | 'oldest' | 'recent';

interface Props {
  lang: Lang;
  shop: ShopProfile;
  snapshot: KhataSnapshot;
  dues: Due[];
  contacts: Contact[];
  shopName: string;
  initialSort?: DueSort;
  lastDuePayment: DuePaymentReceiptState | null;
  busy?: boolean;
  onCollectDue: (input: CollectDueInput) => Promise<boolean>;
  onAddManualDue: (input: AddManualDueInput) => Promise<boolean>;
  onDismissDueReceipt: () => void;
  onError: (message: string) => void;
}

const createStyles = (c: Palette) => ({
  container: { padding: 14, gap: 10, paddingBottom: 108 },
  flex: { flex: 1 },
  cardTitle: { fontSize: 13, fontWeight: '800' as const, color: c.ink },
  walletBar: { padding: 11, gap: 6 },
  walletLabel: { fontSize: 11, fontWeight: '700' as const, color: c.muted },
  topRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: 8 },
  nameRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, flexWrap: 'wrap' as const },
  name: { fontSize: 15, fontWeight: '800' as const, color: c.ink, flexShrink: 1 },
  phone: { fontSize: 12, color: c.muted, marginTop: 2 },
  amount: { fontSize: 18, fontWeight: '900' as const, color: c.danger, ...tabularNums },
  actions: { flexDirection: 'row' as const, gap: 8, alignItems: 'center' as const },
  settleBtn: { minWidth: 84, paddingVertical: 10 },
  ledgerBtn: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center' as const },
  ledgerBtnText: { color: c.ink, fontWeight: '800' as const, fontSize: 12 },
  callBtn: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, backgroundColor: c.successSoft, alignItems: 'center' as const },
  callText: { color: c.success, fontWeight: '800' as const, fontSize: 12 },
  remindBtn: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, backgroundColor: c.blueSoft, alignItems: 'center' as const },
  remindText: { color: c.blue, fontWeight: '800' as const, fontSize: 12 },
  waBtn: { flex: 1.4, paddingVertical: 9, borderRadius: radius.sm, backgroundColor: c.successSoft, borderWidth: 1, borderColor: c.success, alignItems: 'center' as const },
  waText: { color: c.success, fontWeight: '900' as const, fontSize: 12 },
  ledgerSummary: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: c.border },
  ledgerRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: c.border },
  ledgerLabel: { fontSize: 12, fontWeight: '700' as const, color: c.ink },
  ledgerAmt: { fontSize: 12, fontWeight: '800' as const, color: c.ink, ...tabularNums },
  quickPctRow: { flexDirection: 'row' as const, gap: 6 },
  quickPctChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: c.surfaceAlt,
    borderWidth: 1,
    borderColor: c.borderStrong,
  },
  quickPctText: { fontSize: 11, fontWeight: '800' as const, color: c.inkMuted },
  receiptPaper: {
    backgroundColor: c.surfaceAlt,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: radius.md,
    padding: 14,
  },
  receiptText: { fontFamily: 'monospace', fontSize: 12, color: c.ink, lineHeight: 18 },
});

const DueCardRow = memo(function DueCardRow({
  due,
  creditLimit,
  filter,
  amountText,
  ledgerLabel,
  overLimitLabel,
  busy,
  onAmountChange,
  onSubmit,
  onViewLedger,
  onCall,
  onSms,
  onWhatsApp,
}: {
  due: Due;
  creditLimit?: number;
  filter: ContactType;
  amountText: string;
  ledgerLabel: string;
  overLimitLabel: string;
  busy: boolean;
  onAmountChange: (dueId: string, text: string) => void;
  onSubmit: (due: Due) => void;
  onViewLedger: (due: Due) => void;
  onCall: (due: Due) => void;
  onSms: (due: Due) => void;
  onWhatsApp: (due: Due) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const days = getDaysSince(due.updatedAt);
  const ageTone = days >= 30 ? 'danger' : days >= 7 ? 'warning' : 'neutral';
  const ageLabel = days === 0 ? 'Today' : `${days}d`;
  const overLimit = Boolean(filter === 'customer' && creditLimit && due.amount > creditLimit);

  return (
    <Card>
      <View style={styles.topRow}>
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {due.partyName}
            </Text>
            <Badge label={ageLabel} tone={ageTone} />
            {overLimit && <Badge label={overLimitLabel} tone="danger" />}
          </View>
          <Text style={styles.phone} numberOfLines={1}>
            {due.phone || 'No phone'} • {formatDate(due.updatedAt)}
            {creditLimit ? ` • Limit ${formatTaka(creditLimit)}` : ''}
          </Text>
        </View>
        <Text style={styles.amount}>{formatTaka(due.amount)}</Text>
      </View>

      <View style={styles.quickPctRow}>
        {[
          { label: '25%', val: roundMoney(due.amount * 0.25) },
          { label: '50%', val: roundMoney(due.amount * 0.5) },
          { label: 'Full', val: due.amount },
        ].map((opt) => (
          <Pressable
            key={opt.label}
            style={styles.quickPctChip}
            onPress={() => onAmountChange(due.id, String(opt.val))}
          >
            <Text style={styles.quickPctText}>
              {opt.label} ({formatTaka(opt.val)})
            </Text>
          </Pressable>
        ))}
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
  shop,
  snapshot,
  dues,
  contacts,
  shopName,
  initialSort,
  lastDuePayment,
  busy = false,
  onCollectDue,
  onAddManualDue,
  onDismissDueReceipt,
  onError,
}: Props) {
  const t = copy[lang];
  const styles = useThemedStyles(createStyles);
  const [filter, setFilter] = useState<ContactType>('customer');
  const [sortBy, setSortBy] = useState<DueSort>(initialSort ?? 'highest');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (initialSort) {
      setSortBy(initialSort);
      if (initialSort === 'oldest') setFilter('customer');
    }
  }, [initialSort]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('cash');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [ledgerParty, setLedgerParty] = useState<Due | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [dueAmt, setDueAmt] = useState('');
  const [dueNote, setDueNote] = useState('');

  const limitMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const ct of contacts) {
      if (ct.type === 'customer' && ct.creditLimit && ct.creditLimit > 0) {
        map.set(ct.name.trim().toLowerCase(), ct.creditLimit);
      }
    }
    return map;
  }, [contacts]);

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
      confirmAction(
        `${verb} ${formatTaka(amount)}?`,
        `${verb} ${formatTaka(amount)} (${settleMethod.toUpperCase()}) ${due.type === 'customer' ? 'from' : 'to'} ${due.partyName}.`,
        async () => {
          const ok = await onCollectDue({
            dueId: due.id,
            amount,
            paymentMethod: settleMethod,
          });
          if (ok) setAmounts((prev) => ({ ...prev, [due.id]: '' }));
        },
        { confirmLabel: verb, cancelLabel: t.cancel }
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
      ledgerParty ? buildPartyStatementText(snapshot, ledgerParty.partyName, ledgerParty.type, lang) : '',
    [ledgerParty, snapshot, lang]
  );

  const dueReceiptText = lastDuePayment
    ? buildDuePaymentReceiptText(
        lastDuePayment.payment,
        lastDuePayment.remainingAfter,
        shop,
        lang
      )
    : '';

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
          <View style={styles.actions}>
            {filter === 'customer' && overdueCount > 0 && (
              <Button
                label={t.shareOverdue}
                tone="soft"
                compact
                onPress={() => void shareText(buildOverdueSummaryText(snapshot, 7, lang), onError)}
              />
            )}
            <Button
              label={showAddForm ? t.close : t.addBaki}
              tone={showAddForm ? 'soft' : 'primary'}
              compact
              onPress={() => setShowAddForm((prev) => !prev)}
            />
          </View>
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
            onSelect={(ct) => {
              setPartyName(ct.name);
              setPartyPhone(ct.phone);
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
            creditLimit={limitMap.get(due.partyName.trim().toLowerCase())}
            filter={filter}
            amountText={amounts[due.id] ?? ''}
            ledgerLabel={t.ledger}
            overLimitLabel={t.overLimit}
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
        onPress={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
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

      <SheetModal
        visible={Boolean(lastDuePayment)}
        title={`${t.paymentReceipt} ✓`}
        onClose={onDismissDueReceipt}
      >
        {lastDuePayment && (
          <>
            <View style={styles.receiptPaper}>
              <Text style={styles.receiptText}>{dueReceiptText}</Text>
            </View>
            <View style={styles.actions}>
              <Button
                style={styles.flex}
                label={t.shareReceipt}
                onPress={() => void shareText(dueReceiptText, onError)}
              />
              {lastDuePayment.phone ? (
                <Button
                  style={styles.flex}
                  label="WhatsApp"
                  tone="success"
                  onPress={() =>
                    void openWhatsApp(lastDuePayment.phone, dueReceiptText, onError)
                  }
                />
              ) : null}
            </View>
            <Button label={t.close} tone="dark" onPress={onDismissDueReceipt} />
          </>
        )}
      </SheetModal>
    </ScrollView>
  );
}
