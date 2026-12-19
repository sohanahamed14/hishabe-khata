import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { AddStaffInput, UpdateStaffInput } from '../../application/useCases';
import { formatTaka, toLocalDateKey } from '../../domain/calculations';
import type { Expense, PaymentMethod, StaffMember, StaffRole } from '../../domain/types';
import { MethodChips } from '../components/MethodChips';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  SectionHeader,
  SegmentedControl,
  SheetModal,
} from '../components/ui';
import { confirmAction, parseNumberInput } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { radius, useThemedStyles, type Palette } from '../theme';

interface Props {
  lang: Lang;
  staff: StaffMember[];
  expenses: Expense[];
  activeRole: StaffRole;
  ownerPin?: string;
  busy?: boolean;
  onChangeRole: (role: StaffRole) => void;
  onSetOwnerPin: (pin: string) => Promise<boolean>;
  onAddStaff: (input: AddStaffInput) => Promise<boolean>;
  onUpdateStaff: (input: UpdateStaffInput) => Promise<boolean>;
  onDeleteStaff: (staffId: string) => Promise<boolean>;
  onToggleAttendance: (staffId: string) => Promise<boolean>;
  onPaySalary: (staffId: string, paymentMethod?: PaymentMethod) => Promise<boolean>;
  onError: (msg: string) => void;
}

const DEFAULT_PIN = '1234';

export function StaffScreen({
  lang,
  staff,
  expenses,
  activeRole,
  ownerPin,
  busy = false,
  onChangeRole,
  onSetOwnerPin,
  onAddStaff,
  onUpdateStaff,
  onDeleteStaff,
  onToggleAttendance,
  onPaySalary,
  onError,
}: Props) {
  const styles = useThemedStyles(createStyles);
  const t = copy[lang];
  const [pinInput, setPinInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'manager' | 'sales'>('sales');
  const [salary, setSalary] = useState('');
  const [salaryMethod, setSalaryMethod] = useState<PaymentMethod>('cash');

  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<StaffRole>('sales');
  const [editSalary, setEditSalary] = useState('');

  const todayKey = toLocalDateKey();
  const currentMonth = todayKey.slice(0, 7);
  const effectivePin = ownerPin ?? DEFAULT_PIN;
  const usingDefaultPin = !ownerPin || ownerPin === DEFAULT_PIN;

  const paidThisMonthSet = useMemo(() => {
    const set = new Set<string>();
    for (const exp of expenses) {
      if (exp.category !== 'salary') continue;
      if (!exp.title.startsWith('Salary: ')) continue;
      const expMonth = toLocalDateKey(new Date(exp.createdAt)).slice(0, 7);
      if (expMonth === currentMonth) {
        set.add(exp.title.slice('Salary: '.length).trim().toLowerCase());
      }
    }
    return set;
  }, [expenses, currentMonth]);

  const handleUnlockOwner = () => {
    if (pinInput.trim() === effectivePin) {
      setPinInput('');
      onChangeRole('owner');
    } else {
      onError('Incorrect Owner PIN.');
    }
  };

  const handleSavePin = async () => {
    const ok = await onSetOwnerPin(newPin);
    if (ok) setNewPin('');
  };

  const handleAdd = async () => {
    const parsedSalary = salary.trim() === '' ? 0 : parseNumberInput(salary);
    if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
      onError('Enter a valid non-negative salary.');
      return;
    }
    const ok = await onAddStaff({
      name,
      phone,
      role,
      monthlySalary: parsedSalary,
    });
    if (ok) {
      setName('');
      setPhone('');
      setSalary('');
    }
  };

  const openEdit = (member: StaffMember) => {
    setEditingMember(member);
    setEditName(member.name);
    setEditPhone(member.phone);
    setEditRole(member.role);
    setEditSalary(String(member.monthlySalary));
  };

  const handleSaveEdit = async () => {
    if (!editingMember) return;
    const parsedSalary = editSalary.trim() === '' ? 0 : parseNumberInput(editSalary);
    if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
      onError('Enter a valid non-negative salary.');
      return;
    }
    const ok = await onUpdateStaff({
      id: editingMember.id,
      name: editName,
      phone: editPhone,
      role: editRole,
      monthlySalary: parsedSalary,
    });
    if (ok) setEditingMember(null);
  };

  const confirmDelete = (member: StaffMember) => {
    confirmAction(
      'Remove Staff Member?',
      `Remove ${member.name} from the team list?`,
      () => {
        void onDeleteStaff(member.id);
        setEditingMember(null);
      },
      { confirmLabel: 'Remove', cancelLabel: t.cancel, destructive: true }
    );
  };

  const confirmPaySalary = (member: StaffMember, alreadyPaid: boolean) => {
    const warning = alreadyPaid
      ? `Salary for ${member.name} appears to be PAID already this month (${currentMonth}). Pay again anyway?`
      : `Record ${formatTaka(member.monthlySalary)} (${salaryMethod.toUpperCase()}) salary payment for ${member.name} in Expense Book?`;
    confirmAction(
      alreadyPaid ? 'Already Paid This Month' : 'Pay Monthly Salary?',
      warning,
      () => onPaySalary(member.id, salaryMethod),
      {
        confirmLabel: alreadyPaid ? 'Pay Again' : 'Pay Salary',
        cancelLabel: t.cancel,
        destructive: alreadyPaid,
      }
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <SectionHeader title={t.staffTitle} />

      <Card>
        <View style={styles.modeHeader}>
          <Text style={styles.cardTitle}>Role-Based Access Mode</Text>
          <Badge
            label={activeRole.toUpperCase()}
            tone={activeRole === 'owner' ? 'success' : 'warning'}
          />
        </View>
        <Text style={styles.hint}>
          Sales mode hides cost prices, purchases, profit margins, voiding, reports & settings.
        </Text>
        {activeRole === 'owner' ? (
          <>
            {usingDefaultPin && (
              <View style={styles.warnBox}>
                <Text style={styles.warnHint}>
                  Default Owner PIN is still set. Set a private 4–8 digit PIN before handing this
                  phone to staff.
                </Text>
              </View>
            )}
            <View style={styles.row}>
              <Input
                style={styles.flex}
                placeholder="New Owner PIN (4–8 digits)"
                keyboardType="numeric"
                secureTextEntry
                value={newPin}
                onChangeText={setNewPin}
              />
              <Button
                label="Set PIN"
                compact
                disabled={busy}
                onPress={() => void handleSavePin()}
                style={styles.inlineBtn}
              />
            </View>
            <Button
              label="Switch to Sales Staff Mode"
              tone="dark"
              onPress={() => onChangeRole('sales')}
            />
          </>
        ) : (
          <View style={styles.row}>
            <Input
              style={styles.flex}
              placeholder="Enter Owner PIN"
              keyboardType="numeric"
              secureTextEntry
              value={pinInput}
              onChangeText={setPinInput}
            />
            <Button
              label="Unlock Owner"
              compact
              onPress={handleUnlockOwner}
              style={styles.inlineBtn}
            />
          </View>
        )}
      </Card>

      {activeRole === 'owner' && (
        <>
          <Card>
            <Text style={styles.cardTitle}>Add Staff Member</Text>
            <Input placeholder="Staff Name" value={name} onChangeText={setName} />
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
                placeholder="Salary (৳)"
                keyboardType="numeric"
                value={salary}
                onChangeText={setSalary}
              />
            </View>
            <SegmentedControl
              value={role}
              onChange={setRole}
              options={[
                { key: 'sales', label: 'SALES' },
                { key: 'manager', label: 'MANAGER' },
              ]}
            />
            <Button
              label={busy ? t.loading : '+ Save Staff'}
              disabled={busy}
              onPress={() => void handleAdd()}
            />
          </Card>

          <SectionHeader title="Team" count={staff.length} />

          {staff.some((m) => m.monthlySalary > 0) && (
            <Card style={styles.walletCard}>
              <Text style={styles.hint}>Salary Payout Wallet</Text>
              <MethodChips value={salaryMethod} onChange={setSalaryMethod} />
            </Card>
          )}

          {staff.length === 0 ? (
            <EmptyState
              icon="👥"
              title="No staff added yet"
              subtitle="Add employees to track attendance and monthly salary."
            />
          ) : (
            staff.map((member) => {
              const presentToday = member.attendanceDates.includes(todayKey);
              const paidThisMonth = paidThisMonthSet.has(member.name.trim().toLowerCase());
              return (
                <Card key={member.id}>
                  <View style={styles.rowTop}>
                    <View style={styles.flex}>
                      <View style={styles.nameRow}>
                        <Text style={styles.memberName} numberOfLines={1}>
                          {member.name}
                        </Text>
                        <Badge label={member.role.toUpperCase()} tone="info" />
                        {paidThisMonth && <Badge label="PAID THIS MO" tone="success" />}
                      </View>
                      <Text style={styles.hint}>
                        {member.phone || 'No phone'} • Days: {member.attendanceDates.length}
                        {member.monthlySalary > 0 ? ` • ${formatTaka(member.monthlySalary)}/mo` : ''}
                      </Text>
                    </View>
                    <Button label={t.edit} tone="soft" compact onPress={() => openEdit(member)} />
                  </View>

                  <View style={styles.row}>
                    <Pressable
                      style={[styles.attBtn, presentToday && styles.attPresent]}
                      disabled={busy}
                      onPress={() => void onToggleAttendance(member.id)}
                    >
                      <Text style={[styles.attText, presentToday && styles.attTextPresent]}>
                        {presentToday ? 'Present Today ✓' : 'Mark Present'}
                      </Text>
                    </Pressable>
                    {member.monthlySalary > 0 && (
                      <Button
                        label={paidThisMonth ? 'Paid ✓' : 'Pay Salary'}
                        tone={paidThisMonth ? 'soft' : 'primary'}
                        compact
                        disabled={busy}
                        onPress={() => confirmPaySalary(member, paidThisMonth)}
                        style={styles.flex}
                      />
                    )}
                  </View>
                </Card>
              );
            })
          )}
        </>
      )}

      <SheetModal
        visible={editingMember !== null}
        title="Edit Staff Member"
        onClose={() => setEditingMember(null)}
      >
        <Input placeholder="Name" value={editName} onChangeText={setEditName} />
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
            placeholder="Salary (৳)"
            keyboardType="numeric"
            value={editSalary}
            onChangeText={setEditSalary}
          />
        </View>
        <SegmentedControl
          value={editRole}
          onChange={setEditRole}
          options={[
            { key: 'sales', label: 'SALES' },
            { key: 'manager', label: 'MANAGER' },
            { key: 'owner', label: 'OWNER' },
          ]}
        />
        <View style={styles.row}>
          <Button
            label={busy ? t.loading : t.save}
            disabled={busy}
            onPress={() => void handleSaveEdit()}
            style={styles.flex}
          />
          {editingMember && (
            <Button
              label="Remove"
              tone="danger"
              disabled={busy}
              onPress={() => confirmDelete(editingMember)}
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
    row: { flexDirection: 'row' as const, gap: 8, alignItems: 'center' as const },
    rowTop: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
    modeHeader: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: 8 },
    nameRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, flexWrap: 'wrap' as const },
    cardTitle: { fontSize: 14, fontWeight: '800' as const, color: colors.ink },
    hint: { fontSize: 12, color: colors.muted },
    warnBox: { backgroundColor: colors.warningSoft, padding: 9, borderRadius: radius.sm },
    warnHint: { fontSize: 12, color: colors.warning, fontWeight: '700' as const },
    inlineBtn: { minWidth: 96, paddingVertical: 10 },
    walletCard: { padding: 11, gap: 6 },
    memberName: { fontSize: 14, fontWeight: '800' as const, color: colors.ink },
    attBtn: {
      flex: 1,
      backgroundColor: colors.surfaceAlt,
      paddingVertical: 9,
      borderRadius: radius.sm,
      alignItems: 'center' as const,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    attPresent: { backgroundColor: colors.successSoft, borderColor: colors.success },
    attText: { fontSize: 12, fontWeight: '800' as const, color: colors.ink },
    attTextPresent: { color: colors.success },
  });
