import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { UpdateShopInput } from '../../application/useCases';
import type { AuthMode, AuthUser } from '../../domain/auth';
import type { ShopProfile } from '../../domain/types';
import { Badge, Button, Card, Input, SectionHeader, SegmentedControl } from '../components/ui';
import { confirmAction, parseNumberInput, shareText } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { useThemedStyles, type Palette, type ThemeScheme } from '../theme';

interface Props {
  lang: Lang;
  shop: ShopProfile;
  trashCount: number;
  authUser: AuthUser | null;
  authMode: AuthMode;
  themeScheme: ThemeScheme;
  onToggleTheme: () => void;
  busy?: boolean;
  canLoadDemo?: boolean;
  onSignOut: () => Promise<void>;
  onOpenAuth: () => void;
  onOpenTrash: () => void;
  onUpdateShop: (input: UpdateShopInput) => Promise<boolean>;
  onExportBackup: () => Promise<string>;
  onImportBackup: (json: string) => Promise<boolean>;
  onLoadDemoData?: () => Promise<boolean>;
  onError: (message: string) => void;
}

const createStyles = (c: Palette) => ({
  container: { padding: 14, gap: 10, paddingBottom: 108 },
  flex: { flex: 1 },
  accountRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  accountEmail: { fontSize: 14, fontWeight: '800' as const, color: c.ink },
  hint: { fontSize: 12, color: c.muted },
});

export function SettingsScreen({
  lang,
  shop,
  trashCount,
  authUser,
  authMode,
  themeScheme,
  onToggleTheme,
  busy = false,
  canLoadDemo = false,
  onSignOut,
  onOpenAuth,
  onOpenTrash,
  onUpdateShop,
  onExportBackup,
  onImportBackup,
  onLoadDemoData,
  onError,
}: Props) {
  const t = copy[lang];
  const styles = useThemedStyles(createStyles);
  const [shopName, setShopName] = useState(shop.shopName);
  const [ownerName, setOwnerName] = useState(shop.ownerName);
  const [phone, setPhone] = useState(shop.phone);
  const [businessType, setBusinessType] = useState(shop.businessType ?? '');
  const [dailyTarget, setDailyTarget] = useState(
    shop.dailySalesTarget ? String(shop.dailySalesTarget) : ''
  );
  const [restoreText, setRestoreText] = useState('');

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
      await shareText(json, onError, 'Hishabe Khata backup');
    } catch {
      onError('Could not share the backup.');
    }
  };

  const confirmRestore = () => {
    confirmAction(
      'Restore backup?',
      'This REPLACES all data on this device with the pasted backup.',
      async () => {
        const ok = await onImportBackup(restoreText);
        if (ok) setRestoreText('');
      },
      { confirmLabel: t.restore, cancelLabel: t.cancel, destructive: true }
    );
  };

  const confirmLoadDemo = () => {
    if (!onLoadDemoData) return;
    confirmAction(
      t.loadDemoData,
      'Populate this empty shop with sample Bangladeshi grocery products, sales, dues, EMI & staff data to explore all features?',
      () => void onLoadDemoData(),
      { confirmLabel: 'Load Demo', cancelLabel: t.cancel }
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <SectionHeader title={t.appearance} />
      <Card>
        <SegmentedControl<ThemeScheme>
          value={themeScheme}
          onChange={(next) => {
            if (next !== themeScheme) onToggleTheme();
          }}
          options={[
            { key: 'light', label: `☀ ${t.lightMode}` },
            { key: 'dark', label: `☾ ${t.darkMode}` },
          ]}
        />
      </Card>

      <SectionHeader title="Account & Authentication" />
      <Card>
        <View style={styles.accountRow}>
          <View style={styles.flex}>
            <Text style={styles.accountEmail}>{authUser?.email ?? 'Offline Guest'}</Text>
            <Text style={styles.hint}>
              {authMode === 'firebase' ? 'Firebase Auth' : 'Local Demo Auth'}
            </Text>
          </View>
          <Badge
            label={authMode === 'firebase' ? 'Firebase' : 'Local Demo'}
            tone={authMode === 'firebase' ? 'success' : 'warning'}
          />
        </View>
        {authUser ? (
          <Button label={t.signOut} tone="danger" onPress={() => void onSignOut()} />
        ) : (
          <Button label="Sign In / Create Account" onPress={onOpenAuth} />
        )}
      </Card>

      <SectionHeader title={t.trash} />
      <Card>
        <Text style={styles.hint}>
          {trashCount} deleted item(s) waiting in Recycle Bin (restore anytime).
        </Text>
        <Button label={`Open ${t.trash} (${trashCount})`} tone="soft" onPress={onOpenTrash} />
      </Card>

      <SectionHeader title="Shop Profile" />
      <Card>
        <Input placeholder="Shop name" value={shopName} onChangeText={setShopName} />
        <Input placeholder="Owner name" value={ownerName} onChangeText={setOwnerName} />
        <Input
          placeholder="Shop phone"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />
        <Input
          placeholder="Business type (e.g. Grocery, Pharmacy)"
          value={businessType}
          onChangeText={setBusinessType}
        />
        <Input
          placeholder="Daily Sales Target (৳)"
          keyboardType="numeric"
          value={dailyTarget}
          onChangeText={setDailyTarget}
        />
        <Button
          label={busy ? t.loading : 'Save Profile'}
          disabled={busy}
          onPress={() => void handleSaveShop()}
        />
        <Text style={styles.hint}>Shown on every receipt you share.</Text>
      </Card>

      <SectionHeader title={t.backupTitle} />
      <Card>
        <Text style={styles.hint}>
          All data is stored only on this phone and works offline. Export a backup and send it to
          yourself (Drive, WhatsApp, email) so you never lose it.
        </Text>
        <Button label="Export Backup (Share)" onPress={() => void exportBackup()} />
        <Input
          placeholder="Paste backup text here to restore…"
          multiline
          value={restoreText}
          onChangeText={setRestoreText}
        />
        <Button
          label="Restore From Pasted Backup"
          tone="danger"
          disabled={!restoreText.trim() || busy}
          onPress={confirmRestore}
        />
        {canLoadDemo && onLoadDemoData && (
          <Button
            label={t.loadDemoData}
            tone="info"
            disabled={busy}
            onPress={confirmLoadDemo}
          />
        )}
      </Card>
    </ScrollView>
  );
}
