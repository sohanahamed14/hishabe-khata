import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import type { UpdateShopInput } from '../../application/useCases';
import type { AuthMode, AuthUser } from '../../domain/auth';
import type { ShopProfile } from '../../domain/types';
import { parseNumberInput } from '../contactActions';
import { colors } from '../theme';

interface Props {
  shop: ShopProfile;
  trashCount: number;
  authUser: AuthUser | null;
  authMode: AuthMode;
  busy?: boolean;
  onSignOut: () => Promise<void>;
  onOpenAuth: () => void;
  onOpenTrash: () => void;
  onUpdateShop: (input: UpdateShopInput) => Promise<boolean>;
  onExportBackup: () => Promise<string>;
  onImportBackup: (json: string) => Promise<boolean>;
  onError: (message: string) => void;
}

export function SettingsScreen({
  shop,
  trashCount,
  authUser,
  authMode,
  busy = false,
  onSignOut,
  onOpenAuth,
  onOpenTrash,
  onUpdateShop,
  onExportBackup,
  onImportBackup,
  onError,
}: Props) {
  const [shopName, setShopName] = useState(shop.shopName);
  const [ownerName, setOwnerName] = useState(shop.ownerName);
  const [phone, setPhone] = useState(shop.phone);
  const [businessType, setBusinessType] = useState(shop.businessType ?? '');
  const [dailyTarget, setDailyTarget] = useState(
    shop.dailySalesTarget ? String(shop.dailySalesTarget) : ''
  );
  const [restoreText, setRestoreText] = useState('');

  // Keep profile form synced after backup restore or external shop update.
  useEffect(() => {
    setShopName(shop.shopName);
    setOwnerName(shop.ownerName);
    setPhone(shop.phone);
    setBusinessType(shop.businessType ?? '');
    setDailyTarget(shop.dailySalesTarget ? String(shop.dailySalesTarget) : '');
  }, [shop]);

  const handleSaveShop = async () => {
    const parsedTarget = dailyTarget.trim() === '' ? 0 : parseNumberInput(dailyTarget);
    if (!Number.isFinite(parsedTarget) || parsedTarget < 0) {
      onError('Enter a valid non-negative daily sales target.');
      return;
    }
    await onUpdateShop({
      shopName,
      ownerName,
      phone,
      businessType,
      dailySalesTarget: parsedTarget,
    });
  };

  const exportBackup = async () => {
    try {
      const json = await onExportBackup();
      await Share.share({ title: 'Hishabe Khata backup', message: json });
    } catch {
      onError('Could not share the backup.');
    }
  };

  const confirmRestore = () => {
    Alert.alert('Restore backup?', 'This REPLACES all data on this device with the pasted backup.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Restore',
        style: 'destructive',
        onPress: async () => {
          const ok = await onImportBackup(restoreText);
          if (ok) setRestoreText('');
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.sectionTitle}>Account & Authentication</Text>
      <View style={styles.card}>
        <View style={styles.accountRow}>
          <View style={styles.flex}>
            <Text style={styles.accountEmail}>{authUser?.email ?? 'Offline Guest'}</Text>
            <Text style={styles.hint}>
              {authMode === 'firebase' ? 'Firebase Auth' : 'Local Demo Auth'}
            </Text>
          </View>
          <View
            style={[
              styles.authBadge,
              authMode === 'firebase' ? styles.authBadgeLive : styles.authBadgeDemo,
            ]}
          >
            <Text
              style={[
                styles.authBadgeText,
                authMode === 'firebase' ? styles.authTextLive : styles.authTextDemo,
              ]}
            >
              {authMode === 'firebase' ? 'Firebase' : 'Local Demo'}
            </Text>
          </View>
        </View>
        {authUser ? (
          <Pressable style={styles.dangerBtn} onPress={() => void onSignOut()}>
            <Text style={styles.dangerText}>Sign Out</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.btn} onPress={onOpenAuth}>
            <Text style={styles.btnText}>Sign In / Create Account</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.sectionTitle}>Recycle Bin</Text>
      <View style={styles.card}>
        <Text style={styles.hint}>
          {trashCount} deleted item(s) waiting in Recycle Bin (restore anytime).
        </Text>
        <Pressable style={styles.btn} onPress={onOpenTrash}>
          <Text style={styles.btnText}>Open Recycle Bin ({trashCount})</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Shop Profile</Text>
      <View style={styles.card}>
        <TextInput
          style={styles.input}
          placeholder="Shop name"
          placeholderTextColor={colors.muted}
          value={shopName}
          onChangeText={setShopName}
        />
        <TextInput
          style={styles.input}
          placeholder="Owner name"
          placeholderTextColor={colors.muted}
          value={ownerName}
          onChangeText={setOwnerName}
        />
        <TextInput
          style={styles.input}
          placeholder="Shop phone"
          placeholderTextColor={colors.muted}
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />
        <TextInput
          style={styles.input}
          placeholder="Business type (e.g. Grocery, Pharmacy)"
          placeholderTextColor={colors.muted}
          value={businessType}
          onChangeText={setBusinessType}
        />
        <TextInput
          style={styles.input}
          placeholder="Daily Sales Target (৳)"
          placeholderTextColor={colors.muted}
          keyboardType="numeric"
          value={dailyTarget}
          onChangeText={setDailyTarget}
        />
        <Pressable
          style={[styles.btn, busy && styles.disabled]}
          disabled={busy}
          onPress={() => void handleSaveShop()}
        >
          <Text style={styles.btnText}>{busy ? 'Saving…' : 'Save Profile'}</Text>
        </Pressable>
        <Text style={styles.hint}>Shown on every receipt you share.</Text>
      </View>

      <Text style={styles.sectionTitle}>Backup & Restore</Text>
      <View style={styles.card}>
        <Text style={styles.hint}>
          All data is stored only on this phone and works offline. Export a backup and send it to
          yourself (Drive, WhatsApp, email) so you never lose it.
        </Text>
        <Pressable style={styles.btn} onPress={() => void exportBackup()}>
          <Text style={styles.btnText}>Export Backup (Share)</Text>
        </Pressable>

        <TextInput
          style={[styles.input, styles.multiline]}
          placeholder="Paste backup text here to restore…"
          placeholderTextColor={colors.muted}
          multiline
          value={restoreText}
          onChangeText={setRestoreText}
        />
        <Pressable
          style={[styles.dangerBtn, (!restoreText.trim() || busy) && styles.disabled]}
          disabled={!restoreText.trim() || busy}
          onPress={confirmRestore}
        >
          <Text style={styles.dangerText}>Restore From Pasted Backup</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  flex: { flex: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  card: { backgroundColor: colors.surface, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 10 },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  accountEmail: { fontSize: 14, fontWeight: '800', color: colors.ink },
  authBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  authBadgeLive: { backgroundColor: colors.successSoft },
  authBadgeDemo: { backgroundColor: colors.warningSoft },
  authBadgeText: { fontSize: 11, fontWeight: '800' },
  authTextLive: { color: colors.success },
  authTextDemo: { color: colors.warning },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: colors.bg,
    color: colors.ink,
  },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  btn: { backgroundColor: colors.brandYellow, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  btnText: { color: colors.ink, fontWeight: '900' },
  dangerBtn: { backgroundColor: colors.dangerSoft, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  dangerText: { color: colors.danger, fontWeight: '900' },
  disabled: { opacity: 0.4 },
  hint: { fontSize: 12, color: colors.muted },
});
