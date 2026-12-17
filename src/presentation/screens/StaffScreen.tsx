import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AddStaffInput } from '../../application/useCases';
import { formatTaka } from '../../domain/calculations';
import type { StaffMember, StaffRole } from '../../domain/types';
import { colors } from '../theme';

interface Props {
  staff: StaffMember[];
  activeRole: StaffRole;
  onChangeRole: (role: StaffRole) => void;
  onAddStaff: (input: AddStaffInput) => Promise<boolean>;
  onToggleAttendance: (staffId: string) => Promise<boolean>;
  onPaySalary: (staffId: string) => Promise<boolean>;
  onError: (msg: string) => void;
}

export function StaffScreen({
  staff,
  activeRole,
  onChangeRole,
  onAddStaff,
  onToggleAttendance,
  onPaySalary,
  onError,
}: Props) {
  const [pinInput, setPinInput] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'manager' | 'sales'>('sales');
  const [salary, setSalary] = useState('');

  const todayKey = new Date().toISOString().slice(0, 10);
  const ownerPin = staff.find((m) => m.role === 'owner')?.pin ?? '1234';

  const handleUnlockOwner = () => {
    if (pinInput.trim() === ownerPin) {
      setPinInput('');
      onChangeRole('owner');
    } else {
      onError(`Invalid Owner PIN (demo PIN: ${ownerPin})`);
    }
  };

  const handleAdd = async () => {
    const ok = await onAddStaff({
      name,
      phone,
      role,
      monthlySalary: Number(salary) || 0,
    });
    if (ok) {
      setName('');
      setPhone('');
      setSalary('');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Role-Based Access Mode</Text>
        <Text style={styles.hint}>
          Active mode: <Text style={styles.bold}>{activeRole.toUpperCase()}</Text>. Sales mode hides
          cost prices, profit margins, reports & settings.
        </Text>
        {activeRole === 'owner' ? (
          <View style={styles.row}>
            <Pressable style={[styles.darkBtn, styles.flex]} onPress={() => onChangeRole('sales')}>
              <Text style={styles.darkBtnText}>Switch to Sales Staff Mode</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.flex]}
              placeholder={`Owner PIN (demo: ${ownerPin})`}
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
            <TextInput style={styles.input} placeholder="Staff Name" value={name} onChangeText={setName} />
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="Phone"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="Salary (৳)"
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
            <Pressable style={styles.btn} onPress={() => void handleAdd()}>
              <Text style={styles.btnText}>+ Save Staff</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Team ({staff.length})</Text>
          {staff.length === 0 && (
            <View style={styles.memberCard}>
              <Text style={styles.hint}>No staff added yet.</Text>
            </View>
          )}
          {staff.map((member) => {
            const presentToday = member.attendanceDates.includes(todayKey);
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
                </View>
                <View style={styles.row}>
                  <Pressable
                    style={[styles.attBtn, presentToday && styles.attPresent]}
                    onPress={() => void onToggleAttendance(member.id)}
                  >
                    <Text style={[styles.attText, presentToday && styles.attTextPresent]}>
                      {presentToday ? 'Present Today ✓' : 'Mark Present'}
                    </Text>
                  </Pressable>
                  {member.monthlySalary > 0 && (
                    <Pressable style={styles.payBtn} onPress={() => void onPaySalary(member.id)}>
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
  rowTop: { flexDirection: 'row', alignItems: 'center' },
  card: { backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  hint: { fontSize: 12, color: colors.muted },
  bold: { fontWeight: '900', color: colors.ink },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.bg },
  btn: { backgroundColor: colors.brandYellow, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: colors.ink, fontWeight: '900' },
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
});
