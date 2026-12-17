import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AddStaffInput, UpdateStaffInput } from '../../application/useCases';
import { formatTaka, toLocalDateKey } from '../../domain/calculations';
import type { PaymentMethod, StaffMember, StaffRole } from '../../domain/types';
import { MethodChips } from '../components/MethodChips';
import { parseNumberInput } from '../contactActions';
import { colors } from '../theme';

interface Props {
  staff: StaffMember[];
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
  staff,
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
  const [pinInput, setPinInput] = useState('');
  const [newPin, setNewPin] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'manager' | 'sales'>('sales');
  const [salary, setSalary] = useState('');
  const [salaryMethod, setSalaryMethod] = useState<PaymentMethod>('cash');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<StaffRole>('sales');
  const [editSalary, setEditSalary] = useState('');

  const todayKey = toLocalDateKey();
  const effectivePin = ownerPin ?? DEFAULT_PIN;
  const usingDefaultPin = !ownerPin || ownerPin === DEFAULT_PIN;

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

  const startEdit = (member: StaffMember) => {
    setEditingId(member.id);
    setEditName(member.name);
    setEditPhone(member.phone);
    setEditRole(member.role);
    setEditSalary(String(member.monthlySalary));
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    const parsedSalary = editSalary.trim() === '' ? 0 : parseNumberInput(editSalary);
    if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
      onError('Enter a valid non-negative salary.');
      return;
    }
    const ok = await onUpdateStaff({
      id: editingId,
      name: editName,
      phone: editPhone,
      role: editRole,
      monthlySalary: parsedSalary,
    });
    if (ok) setEditingId(null);
  };

  const confirmDelete = (member: StaffMember) => {
    Alert.alert('Remove Staff Member?', `Remove ${member.name} from the team list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          void onDeleteStaff(member.id);
          setEditingId(null);
        },
      },
    ]);
  };

  const confirmPaySalary = (member: StaffMember) => {
    Alert.alert(
      'Pay Monthly Salary?',
      `Record ${formatTaka(member.monthlySalary)} (${salaryMethod.toUpperCase()}) salary payment for ${member.name} in Expense Book?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Pay Salary', onPress: () => void onPaySalary(member.id, salaryMethod) },
      ]
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Role-Based Access Mode</Text>
        <Text style={styles.hint}>
          Active mode: <Text style={styles.bold}>{activeRole.toUpperCase()}</Text>. Sales mode hides
          cost prices, purchases, profit margins, voiding, reports & settings.
        </Text>
        {activeRole === 'owner' ? (
          <>
            {usingDefaultPin && (
              <Text style={styles.warnHint}>
                Default Owner PIN is 1234. Set a private 4–8 digit PIN below before handing phone to staff.
              </Text>
            )}
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="New Owner PIN (4–8 digits)"
                placeholderTextColor={colors.muted}
                keyboardType="numeric"
                secureTextEntry
                value={newPin}
                onChangeText={setNewPin}
              />
              <Pressable
                style={[styles.btn, busy && styles.disabled]}
                disabled={busy}
                onPress={() => void handleSavePin()}
              >
                <Text style={styles.btnText}>Set PIN</Text>
              </Pressable>
            </View>
            <View style={styles.row}>
              <Pressable style={[styles.darkBtn, styles.flex]} onPress={() => onChangeRole('sales')}>
                <Text style={styles.darkBtnText}>Switch to Sales Staff Mode</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder="Enter Owner PIN"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              secureTextEntry
              value={pinInput}
              onChangeText={setPinInput}
            />
            <Pressable style={styles.btn} onPress={handleUnlockOwner}>
              <Text style={styles.btnText}>Unlock Owner</Text>
            </Pressable>
          </View>
        )}
      </View>

      {activeRole === 'owner' && (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Add Staff Member</Text>
            <TextInput
              style={styles.input}
              placeholder="Staff Name"
              placeholderTextColor={colors.muted}
              value={name}
              onChangeText={setName}
            />
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="Phone"
                placeholderTextColor={colors.muted}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="Salary (৳)"
                placeholderTextColor={colors.muted}
                keyboardType="numeric"
                value={salary}
                onChangeText={setSalary}
              />
            </View>
            <View style={styles.row}>
              {(['sales', 'manager'] as const).map((r) => (
                <Pressable
                  key={r}
                  style={[styles.roleChip, role === r && styles.roleChipActive]}
                  onPress={() => setRole(r)}
                >
                  <Text style={[styles.roleText, role === r && styles.roleTextActive]}>
                    {r.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              style={[styles.btn, busy && styles.disabled]}
              disabled={busy}
              onPress={() => void handleAdd()}
            >
              <Text style={styles.btnText}>{busy ? 'Saving…' : '+ Save Staff'}</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Team ({staff.length})</Text>
          {staff.some((m) => m.monthlySalary > 0) && (
            <View style={styles.card}>
              <Text style={styles.hint}>Salary Payout Wallet</Text>
              <MethodChips value={salaryMethod} onChange={setSalaryMethod} />
            </View>
          )}
          {staff.length === 0 && (
            <View style={styles.memberCard}>
              <Text style={styles.hint}>No staff added yet.</Text>
            </View>
          )}
          {staff.map((member) => {
            const presentToday = member.attendanceDates.includes(todayKey);
            const editing = editingId === member.id;
            return (
              <View key={member.id} style={styles.memberCard}>
                <View style={styles.rowTop}>
                  <View style={styles.flex}>
                    <Text style={styles.memberName}>{member.name}</Text>
                    <Text style={styles.hint}>
                      {member.role.toUpperCase()} • {member.phone || 'No phone'} • Days:{' '}
                      {member.attendanceDates.length}
                      {member.monthlySalary > 0 ? ` • ${formatTaka(member.monthlySalary)}/mo` : ''}
                    </Text>
                  </View>
                  <Pressable
                    style={styles.editBtn}
                    onPress={() => (editing ? setEditingId(null) : startEdit(member))}
                  >
                    <Text style={styles.editText}>{editing ? 'Close' : 'Edit'}</Text>
                  </Pressable>
                </View>

                {editing && (
                  <View style={styles.editBox}>
                    <TextInput
                      style={styles.input}
                      placeholder="Name"
                      placeholderTextColor={colors.muted}
                      value={editName}
                      onChangeText={setEditName}
                    />
                    <View style={styles.row}>
                      <TextInput
                        style={[styles.input, styles.flex]}
                        placeholder="Phone"
                        placeholderTextColor={colors.muted}
                        keyboardType="phone-pad"
                        value={editPhone}
                        onChangeText={setEditPhone}
                      />
                      <TextInput
                        style={[styles.input, styles.flex]}
                        placeholder="Salary (৳)"
                        placeholderTextColor={colors.muted}
                        keyboardType="numeric"
                        value={editSalary}
                        onChangeText={setEditSalary}
                      />
                    </View>
                    <View style={styles.row}>
                      {(['sales', 'manager', 'owner'] as const).map((r) => (
                        <Pressable
                          key={r}
                          style={[styles.roleChip, editRole === r && styles.roleChipActive]}
                          onPress={() => setEditRole(r)}
                        >
                          <Text style={[styles.roleText, editRole === r && styles.roleTextActive]}>
                            {r.toUpperCase()}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <View style={styles.row}>
                      <Pressable
                        style={[styles.btn, styles.flex, busy && styles.disabled]}
                        disabled={busy}
                        onPress={() => void handleSaveEdit()}
                      >
                        <Text style={styles.btnText}>Save</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.delBtn, styles.flex]}
                        onPress={() => confirmDelete(member)}
                      >
                        <Text style={styles.delText}>Remove</Text>
                      </Pressable>
                    </View>
                  </View>
                )}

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
                    <Pressable
                      style={[styles.payBtn, busy && styles.disabled]}
                      disabled={busy}
                      onPress={() => confirmPaySalary(member)}
                    >
                      <Text style={styles.payText}>Pay Salary</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  hint: { fontSize: 12, color: colors.muted },
  warnHint: { fontSize: 12, color: colors.warning, fontWeight: '700' },
  bold: { fontWeight: '900', color: colors.ink },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.bg,
    color: colors.ink,
  },
  btn: { backgroundColor: colors.brandYellow, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: colors.ink, fontWeight: '900' },
  delBtn: { backgroundColor: colors.dangerSoft, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  delText: { color: colors.danger, fontWeight: '900' },
  editBtn: { backgroundColor: colors.bg, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  editText: { color: colors.ink, fontSize: 11, fontWeight: '800' },
  editBox: { gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  darkBtn: { backgroundColor: colors.ink, paddingVertical: 11, borderRadius: 8, alignItems: 'center' },
  darkBtnText: { color: colors.brandYellow, fontWeight: '900', fontSize: 13 },
  roleChip: { flex: 1, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  roleChipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  roleText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  roleTextActive: { color: colors.brandYellow },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  memberCard: { backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 8 },
  memberName: { fontSize: 14, fontWeight: '800', color: colors.ink },
  attBtn: { flex: 1, backgroundColor: colors.bg, paddingVertical: 9, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  attPresent: { backgroundColor: colors.successSoft, borderColor: colors.success },
  attText: { fontSize: 12, fontWeight: '800', color: colors.ink },
  attTextPresent: { color: colors.success },
  payBtn: { flex: 1, backgroundColor: colors.brandYellowSoft, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  payText: { fontSize: 12, fontWeight: '800', color: colors.ink },
  disabled: { opacity: 0.45 },
});
