import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { CreateEmiInput, UpdateEmiInput } from '../../application/useCases';
import {
  buildEmiReminderText,
  formatDate,
  formatTaka,
  getEmiRemaining,
  getNextEmiDueDate,
  toLocalDateKey,
} from '../../domain/calculations';
import type { Contact, EmiPlan, PaymentMethod, StaffRole } from '../../domain/types';
import { ContactPicker } from '../components/ContactPicker';
import { MethodChips } from '../components/MethodChips';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  HeroCard,
  Input,
  SectionHeader,
  SegmentedControl,
  SheetModal,
} from '../components/ui';
import { confirmAction, openCall, openSms, openWhatsApp, parseNumberInput } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { radius, useTheme, useThemedStyles, type Palette } from '../theme';

interface Props {
  lang: Lang;
  plans: EmiPlan[];
  contacts: Contact[];
  totalRemaining: number;
  shopName: string;
  activeRole?: StaffRole;
  busy?: boolean;
  onCreatePlan: (input: CreateEmiInput) => Promise<boolean>;
  onUpdatePlan: (input: UpdateEmiInput) => Promise<boolean>;
  onDeletePlan: (planId: string) => Promise<boolean>;
  onCollectInstallment: (
    planId: string,
    paymentMethod?: PaymentMethod,
    customAmount?: number
  ) => Promise<boolean>;
  onError: (msg: string) => void;
}

export function EmiScreen({
  lang,
  plans,
  contacts,
  totalRemaining,
  shopName,
  activeRole = 'owner',
  busy = false,
  onCreatePlan,
  onUpdatePlan,
  onDeletePlan,
  onCollectInstallment,
  onError,
}: Props) {
  const { colors: c } = useTheme();
  const styles = useThemedStyles(createStyles);
  const t = copy[lang];
  const isSalesOnly = activeRole === 'sales';
  const [emiFilter, setEmiFilter] = useState<'all' | 'due' | 'settled'>('all');
  const [showCreate, setShowCreate] = useState(plans.length === 0);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [itemName, setItemName] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [downPayment, setDownPayment] = useState('');
  const [downMethod, setDownMethod] = useState<PaymentMethod>('cash');
  const [months, setMonths] = useState('6');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('cash');
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null);

  const [editingPlan, setEditingPlan] = useState<EmiPlan | null>(null);
  const [editCustomer, setEditCustomer] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editItem, setEditItem] = useState('');

  const handleCreate = async () => {
    const parsedTotal = parseNumberInput(totalAmount);
    const parsedDown = downPayment.trim() === '' ? 0 : parseNumberInput(downPayment);
    const parsedMonths = parseNumberInput(months);
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      onError('Enter a valid total amount greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedDown) || parsedDown < 0) {
      onError('Enter a valid non-negative down payment.');
      return;
    }
    if (!Number.isFinite(parsedMonths) || parsedMonths < 1) {
      onError('Installments must be at least 1 month.');
      return;
    }
    const ok = await onCreatePlan({
      customerName,
      phone,
      itemName,
      totalAmount: parsedTotal,
      downPayment: parsedDown,
      downPaymentMethod: downMethod,
      installmentCount: parsedMonths,
    });
    if (ok) {
      setCustomerName('');
      setPhone('');
      setItemName('');
      setTotalAmount('');
      setDownPayment('');
      setMonths('6');
      setShowCreate(false);
    }
  };

  const openEdit = (plan: EmiPlan) => {
    setEditingPlan(plan);
    setEditCustomer(plan.customerName);
    setEditPhone(plan.phone);
    setEditItem(plan.itemName);
  };

  const handleSaveEdit = async () => {
    if (!editingPlan) return;
    const ok = await onUpdatePlan({
      id: editingPlan.id,
      customerName: editCustomer,
      phone: editPhone,
      itemName: editItem,
    });
    if (ok) setEditingPlan(null);
  };

  const confirmDelete = (plan: EmiPlan) => {
    confirmAction(
      'Delete EMI Plan?',
      `Permanently remove ${plan.customerName} — ${plan.itemName} and its EMI cash entries?`,
      () => {
        void onDeletePlan(plan.id);
        setEditingPlan(null);
      },
      { confirmLabel: t.delete, cancelLabel: t.cancel, destructive: true }
    );
  };

  const confirmCollect = (plan: EmiPlan, defaultDue: number, remaining: number) => {
    const typed = (customAmounts[plan.id] ?? '').trim();
    const customAmt = typed === '' ? undefined : parseNumberInput(typed);
    const amount = customAmt === undefined ? defaultDue : customAmt;
    if (!Number.isFinite(amount) || amount <= 0) {
      onError('Enter a valid positive installment amount.');
      return;
    }
    if (amount > remaining) {
      onError(`Cannot exceed remaining balance (${formatTaka(remaining)}).`);
      return;
    }
    confirmAction(
      `Collect ${formatTaka(amount)}?`,
      `Record EMI payment (${collectMethod.toUpperCase()}) for ${plan.customerName} (${plan.itemName}).`,
      async () => {
        const ok = await onCollectInstallment(plan.id, collectMethod, customAmt);
        if (ok && typed !== '') {
          setCustomAmounts((prev) => ({ ...prev, [plan.id]: '' }));
        }
      },
      { confirmLabel: 'Collect', cancelLabel: t.cancel }
    );
  };

  const activeCount = plans.filter((p) => getEmiRemaining(p) > 0).length;
  const todayKey = toLocalDateKey();
  const visiblePlans = useMemo(() => {
    if (emiFilter === 'all') return plans;
    return plans.filter((p) => {
      const rem = getEmiRemaining(p);
      if (emiFilter === 'settled') return rem <= 0;
      const nextDue = getNextEmiDueDate(p);
      return rem > 0 && Boolean(nextDue && nextDue <= todayKey);
    });
  }, [plans, emiFilter, todayKey]);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <HeroCard
        label="Active EMI Receivable"
        value={formatTaka(totalRemaining)}
        sub={`${activeCount} active • ${plans.length} total plan(s)`}
      />

      <SectionHeader
        title={t.emiTitle}
        count={plans.length}
        action={
          <Button
            label={showCreate ? t.close : '+ New EMI'}
            tone={showCreate ? 'soft' : 'primary'}
            compact
            onPress={() => setShowCreate((prev) => !prev)}
          />
        }
      />

      {showCreate && (
        <Card>
          <Text style={styles.cardTitle}>Create New EMI / Installment Plan</Text>
          <ContactPicker
            contacts={contacts}
            type="customer"
            value={customerName}
            placeholder="Customer Name"
            onChangeText={setCustomerName}
            onSelect={(c) => {
              setCustomerName(c.name);
              setPhone(c.phone);
            }}
          />
          <View style={styles.row}>
            <Input
              style={styles.flex}
              placeholder="Phone"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
            <Input
              style={styles.flex}
              placeholder="Item Name (e.g. TV)"
              value={itemName}
              onChangeText={setItemName}
            />
          </View>
          <View style={styles.row}>
            <Input
              style={styles.flex}
              placeholder="Total ৳"
              keyboardType="numeric"
              value={totalAmount}
              onChangeText={setTotalAmount}
            />
            <Input
              style={styles.flex}
              placeholder="Down ৳"
              keyboardType="numeric"
              value={downPayment}
              onChangeText={setDownPayment}
            />
            <Input
              style={styles.flex}
              placeholder="Months"
              keyboardType="numeric"
              value={months}
              onChangeText={setMonths}
            />
          </View>
          <Text style={styles.subLabel}>Down Payment Wallet</Text>
          <MethodChips value={downMethod} onChange={setDownMethod} />
          <Button
            label={busy ? t.loading : '+ Create EMI Plan'}
            disabled={busy}
            onPress={() => void handleCreate()}
          />
        </Card>
      )}

      {plans.length > 0 && (
        <Card style={styles.walletCard}>
          <Text style={styles.subLabel}>Collect Installment Into Wallet</Text>
          <MethodChips value={collectMethod} onChange={setCollectMethod} />
        </Card>
      )}

      {plans.length > 0 && (
        <SegmentedControl<'all' | 'due' | 'settled'>
          value={emiFilter}
          onChange={setEmiFilter}
          options={[
            { key: 'all', label: t.emiAll },
            { key: 'due', label: t.emiDueNow },
            { key: 'settled', label: t.emiSettled },
          ]}
        />
      )}

      {visiblePlans.length === 0 ? (
        <EmptyState
          icon="📅"
          title={plans.length === 0 ? 'No EMI plans yet' : 'No matching EMI plans'}
          subtitle={
            plans.length === 0
              ? 'Create an installment plan to track monthly collections.'
              : 'Switch filter to see other plans.'
          }
        />
      ) : (
        visiblePlans.map((plan) => {
          const remaining = getEmiRemaining(plan);
          const nextDue = getNextEmiDueDate(plan);
          const settled = remaining <= 0;
          const nextInstallmentAmt = Math.min(plan.installmentAmount, remaining);
          const pct = Math.min(
            100,
            Math.round((plan.paidCount / Math.max(1, plan.installmentCount)) * 100)
          );
          const reminderMsg = buildEmiReminderText(
            plan.customerName,
            nextInstallmentAmt,
            plan.itemName,
            shopName,
            nextDue,
            remaining,
            lang
          );
          const showHistory = expandedPlanId === plan.id;
          return (
            <Card key={plan.id}>
              <View style={styles.planTop}>
                <View style={styles.flex}>
                  <Text style={styles.planTitle} numberOfLines={1}>
                    {plan.customerName} — {plan.itemName}
                  </Text>
                  <Text style={styles.planMeta}>
                    Paid {plan.paidCount}/{plan.installmentCount} •{' '}
                    {formatTaka(plan.installmentAmount)}/mo
                    {nextDue ? ` • Next: ${nextDue}` : ' • Completed ✓'}
                  </Text>
                </View>
                <View style={styles.rightCol}>
                  {settled ? (
                    <Badge label="PAID" tone="success" />
                  ) : (
                    <>
                      <Text style={styles.planRemain}>{formatTaka(remaining)}</Text>
                      {nextDue && nextDue < todayKey ? (
                        <Badge label={t.overdue} tone="danger" />
                      ) : nextDue && nextDue === todayKey ? (
                        <Badge label={t.dueToday} tone="warning" />
                      ) : null}
                    </>
                  )}
                  {!isSalesOnly && (
                    <Button label={t.edit} tone="soft" compact onPress={() => openEdit(plan)} />
                  )}
                </View>
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${pct}%`, backgroundColor: settled ? c.success : c.brandYellowDark },
                  ]}
                />
              </View>

              {!settled && (
                <View style={styles.row}>
                  <Input
                    style={styles.flex}
                    placeholder={`Amount (${formatTaka(nextInstallmentAmt)})`}
                    keyboardType="numeric"
                    value={customAmounts[plan.id] ?? ''}
                    onChangeText={(txt) =>
                      setCustomAmounts((prev) => ({ ...prev, [plan.id]: txt }))
                    }
                  />
                  <Button
                    label={`Collect`}
                    tone="dark"
                    compact
                    disabled={busy}
                    onPress={() => confirmCollect(plan, nextInstallmentAmt, remaining)}
                    style={styles.collectBtn}
                  />
                </View>
              )}

              <View style={styles.row}>
                <Pressable
                  style={styles.histBtn}
                  onPress={() => setExpandedPlanId(showHistory ? null : plan.id)}
                >
                  <Text style={styles.histBtnText}>
                    {t.paymentHistory} ({plan.payments.length}) {showHistory ? '▲' : '▼'}
                  </Text>
                </Pressable>
                <Pressable style={styles.callBtn} onPress={() => void openCall(plan.phone, onError)}>
                  <Text style={styles.callText}>Call</Text>
                </Pressable>
                {!settled && (
                  <>
                    <Pressable
                      style={styles.smsBtn}
                      onPress={() => void openSms(plan.phone, reminderMsg, onError)}
                    >
                      <Text style={styles.smsText}>SMS</Text>
                    </Pressable>
                    <Pressable
                      style={styles.waBtn}
                      onPress={() => void openWhatsApp(plan.phone, reminderMsg, onError)}
                    >
                      <Text style={styles.waText}>WA</Text>
                    </Pressable>
                  </>
                )}
              </View>

              {showHistory && (
                <View style={styles.historyBox}>
                  {plan.downPayment > 0 && (
                    <View style={styles.histLine}>
                      <Text style={styles.planMeta}>
                        {formatDate(plan.startDate)} • Down ({(plan.downPaymentMethod ?? 'cash').toUpperCase()})
                      </Text>
                      <Text style={styles.histAmt}>{formatTaka(plan.downPayment)}</Text>
                    </View>
                  )}
                  {plan.payments.length === 0 ? (
                    <Text style={styles.planMeta}>No installments collected yet.</Text>
                  ) : (
                    plan.payments.map((p, idx) => (
                      <View key={p.id} style={styles.histLine}>
                        <Text style={styles.planMeta}>
                          #{idx + 1} • {formatDate(p.paidAt)} • {(p.paymentMethod ?? 'cash').toUpperCase()}
                        </Text>
                        <Text style={styles.histAmt}>{formatTaka(p.amount)}</Text>
                      </View>
                    ))
                  )}
                </View>
              )}
            </Card>
          );
        })
      )}

      <SheetModal
        visible={editingPlan !== null}
        title="Edit EMI Plan"
        onClose={() => setEditingPlan(null)}
      >
        <Input
          placeholder="Customer Name"
          value={editCustomer}
          onChangeText={setEditCustomer}
        />
        <View style={styles.row}>
          <Input
            style={styles.flex}
            placeholder="Phone"
            keyboardType="phone-pad"
            value={editPhone}
            onChangeText={setEditPhone}
          />
          <Input
            style={styles.flex}
            placeholder="Item Name"
            value={editItem}
            onChangeText={setEditItem}
          />
        </View>
        <View style={styles.row}>
          <Button
            label={busy ? t.loading : t.save}
            disabled={busy}
            onPress={() => void handleSaveEdit()}
            style={styles.flex}
          />
          {editingPlan && !isSalesOnly && (
            <Button
              label={t.delete}
              tone="danger"
              disabled={busy}
              onPress={() => confirmDelete(editingPlan)}
              style={styles.flex}
            />
          )}
        </View>
      </SheetModal>
    </ScrollView>
  );
}

const createStyles = (colors: Palette) => ({
    container: { padding: 14, gap: 10, paddingBottom: 108 },
    flex: { flex: 1 },
    row: { flexDirection: 'row' as const, gap: 6, alignItems: 'center' as const },
    cardTitle: { fontSize: 14, fontWeight: '800' as const, color: colors.ink },
    subLabel: { fontSize: 11, fontWeight: '700' as const, color: colors.muted },
    walletCard: { padding: 11, gap: 6 },
    planTop: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
    planTitle: { fontSize: 14, fontWeight: '800' as const, color: colors.ink },
    planMeta: { fontSize: 11, color: colors.muted, marginTop: 2 },
    rightCol: { alignItems: 'flex-end' as const, gap: 4 },
    planRemain: { fontSize: 15, fontWeight: '900' as const, color: colors.danger },
    progressTrack: {
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.bg,
      overflow: 'hidden' as const,
    },
    progressFill: { height: '100%' as const, borderRadius: 3 },
    collectBtn: { minWidth: 92, paddingVertical: 10 },
    histBtn: { flex: 1.6, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.borderStrong, paddingVertical: 9, paddingHorizontal: 6, borderRadius: radius.sm, alignItems: 'center' as const },
    histBtnText: { color: colors.ink, fontWeight: '800' as const, fontSize: 11 },
    historyBox: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, gap: 5 },
    histLine: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const },
    histAmt: { fontSize: 12, fontWeight: '800' as const, color: colors.success },
    callBtn: { flex: 1, backgroundColor: colors.successSoft, paddingVertical: 9, borderRadius: radius.sm, alignItems: 'center' as const },
    callText: { color: colors.success, fontWeight: '800' as const, fontSize: 12 },
    smsBtn: { flex: 1, backgroundColor: colors.blueSoft, paddingVertical: 9, borderRadius: radius.sm, alignItems: 'center' as const },
    smsText: { color: colors.blue, fontWeight: '800' as const, fontSize: 12 },
    waBtn: { flex: 1, backgroundColor: colors.successSoft, borderWidth: 1, borderColor: colors.success, paddingVertical: 9, borderRadius: radius.sm, alignItems: 'center' as const },
    waText: { color: colors.success, fontWeight: '900' as const, fontSize: 12 },
  });
