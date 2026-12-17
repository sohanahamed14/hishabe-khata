// COMPOSITION ROOT — The ONLY file that picks concrete infrastructure (device storage & auth).

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { createAuthUseCases } from './src/application/authUseCases';
import { createKhataUseCases } from './src/application/useCases';
import type { StaffRole } from './src/domain/types';
import { AsyncStorageKhataRepository } from './src/infrastructure/asyncStorageRepo';
import { AsyncPendingEmailStore } from './src/infrastructure/auth/asyncPendingEmailStore';
import { FirebaseAuthGateway } from './src/infrastructure/auth/firebaseAuthGateway';
import { isFirebaseConfigured } from './src/infrastructure/auth/firebaseConfig';
import { LocalDemoAuthGateway } from './src/infrastructure/auth/localDemoAuthGateway';
import { createEmptySnapshot } from './src/infrastructure/seed';
import { copy, type Lang } from './src/presentation/i18n';
import { AuthScreen } from './src/presentation/screens/AuthScreen';
import { BuyScreen } from './src/presentation/screens/BuyScreen';
import { CalculatorScreen } from './src/presentation/screens/CalculatorScreen';
import { CashBoxScreen } from './src/presentation/screens/CashBoxScreen';
import { ContactScreen } from './src/presentation/screens/ContactScreen';
import { DueLedgerScreen } from './src/presentation/screens/DueLedgerScreen';
import { EmiScreen } from './src/presentation/screens/EmiScreen';
import { ExpenseScreen } from './src/presentation/screens/ExpenseScreen';
import { HomeScreen, type ScreenKey } from './src/presentation/screens/HomeScreen';
import { NotesScreen } from './src/presentation/screens/NotesScreen';
import { PosScreen } from './src/presentation/screens/PosScreen';
import { ReportScreen } from './src/presentation/screens/ReportScreen';
import { SalesHistoryScreen } from './src/presentation/screens/SalesHistoryScreen';
import { SettingsScreen } from './src/presentation/screens/SettingsScreen';
import { StaffScreen } from './src/presentation/screens/StaffScreen';
import { StockScreen } from './src/presentation/screens/StockScreen';
import { TrashScreen } from './src/presentation/screens/TrashScreen';
import { useAuth } from './src/presentation/state/useAuth';
import { useKhata } from './src/presentation/state/useKhata';
import { colors } from './src/presentation/theme';

const LANG_STORAGE_KEY = 'hishabe_khata_lang_v1';
const OWNER_ONLY_SCREENS: ReadonlySet<ScreenKey> = new Set([
  'buy',
  'report',
  'settings',
  'trash',
]);

export default function App() {
  const [screen, setScreen] = useState<ScreenKey>('home');
  const [lang, setLang] = useState<Lang>('en');
  const [guestMode, setGuestMode] = useState(false);
  const [activeRole, setActiveRole] = useState<StaffRole>('owner');
  const t = copy[lang];

  const authUseCases = useMemo(() => {
    const gateway = isFirebaseConfigured()
      ? new FirebaseAuthGateway()
      : new LocalDemoAuthGateway();
    return createAuthUseCases(gateway, new AsyncPendingEmailStore());
  }, []);

  const auth = useAuth(authUseCases);
  const isSignedInOrGuest = !auth.loading && Boolean(auth.user || guestMode);
  const storageKey = auth.user
    ? `hishabe_khata_user_${auth.user.uid}_v1`
    : 'hishabe_khata_guest_v1';
  const roleStorageKey = `${storageKey}_role`;
  const ownerEmail = auth.user?.email ?? null;

  const useCases = useMemo(
    () =>
      createKhataUseCases(
        new AsyncStorageKhataRepository(() => createEmptySnapshot(ownerEmail), storageKey)
      ),
    [storageKey, ownerEmail]
  );

  const khata = useKhata(useCases, isSignedInOrGuest);
  const { snapshot, todaySummary } = khata;
  const isSalesOnly = activeRole === 'sales';

  // Restore saved language preference.
  useEffect(() => {
    AsyncStorage.getItem(LANG_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'en' || saved === 'bn') setLang(saved);
      })
      .catch(() => {});
  }, []);

  // Persist activeRole per account so force-restarting the app cannot bypass Sales Staff Mode.
  useEffect(() => {
    if (!isSignedInOrGuest) return;
    let cancelled = false;
    AsyncStorage.getItem(roleStorageKey)
      .then((saved) => {
        if (cancelled) return;
        const role: StaffRole = saved === 'sales' ? 'sales' : 'owner';
        setActiveRole(role);
        if (role === 'sales') {
          setScreen((prev) => (OWNER_ONLY_SCREENS.has(prev) ? 'home' : prev));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [roleStorageKey, isSignedInOrGuest]);

  const navigateTo = useCallback(
    (next: ScreenKey) => {
      if (isSalesOnly && OWNER_ONLY_SCREENS.has(next)) return;
      khata.clearError();
      khata.clearNotice();
      setScreen(next);
    },
    [isSalesOnly, khata.clearError, khata.clearNotice]
  );

  // Android hardware back button navigates back to Home (or Settings from Trash) instead of exiting.
  useEffect(() => {
    if (!isSignedInOrGuest) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'trash') {
        navigateTo('settings');
        return true;
      }
      if (screen !== 'home') {
        navigateTo('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [screen, isSignedInOrGuest, navigateTo]);

  if (auth.loading) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={colors.ink} />
      </SafeAreaView>
    );
  }

  if (!auth.user && !guestMode) {
    return (
      <>
        <StatusBar style="dark" />
        <AuthScreen
          mode={auth.mode}
          busy={auth.busy}
          error={auth.error}
          notice={auth.notice}
          pendingEmail={auth.pendingEmail}
          demoLink={auth.demoLink}
          onClearError={auth.clearError}
          onClearNotice={auth.clearNotice}
          onSignIn={auth.signIn}
          onSignUp={auth.signUp}
          onResetPassword={auth.resetPassword}
          onSendEmailLink={auth.sendEmailLink}
          onCompleteEmailLink={auth.completeEmailLink}
          onContinueOffline={() => setGuestMode(true)}
        />
      </>
    );
  }

  const bottomTabs: { key: ScreenKey; label: string; highlight?: boolean }[] = [
    { key: 'home', label: t.home },
    { key: 'due', label: t.dueBook },
    { key: 'sell', label: t.sell, highlight: true },
    { key: 'stock', label: t.stock },
    isSalesOnly
      ? { key: 'calculator', label: t.calculator }
      : { key: 'report', label: t.report },
  ];

  const handleToggleLang = () => {
    setLang((prev) => {
      const next: Lang = prev === 'en' ? 'bn' : 'en';
      void AsyncStorage.setItem(LANG_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  };

  const handleSignOut = async () => {
    const ok = await auth.signOut();
    if (ok) {
      setGuestMode(false);
      setActiveRole('owner');
      setScreen('home');
    }
  };

  const handleChangeRole = (nextRole: StaffRole) => {
    setActiveRole(nextRole);
    void AsyncStorage.setItem(roleStorageKey, nextRole).catch(() => {});
    if (nextRole === 'sales' && OWNER_ONLY_SCREENS.has(screen)) {
      setScreen('home');
    }
  };

  const configuredOwnerPin =
    snapshot?.shop.ownerPin ?? snapshot?.staff.find((m) => m.role === 'owner')?.pin;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {screen !== 'home' && (
            <Pressable
              style={styles.backBtn}
              onPress={() => navigateTo(screen === 'trash' ? 'settings' : 'home')}
            >
              <Text style={styles.backText}>←</Text>
            </Pressable>
          )}
          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {t.appName}
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {snapshot
                ? `${snapshot.shop.shopName} • ${auth.user?.email ?? snapshot.shop.ownerName}`
                : 'Loading…'}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Pressable style={styles.langPill} onPress={handleToggleLang}>
            <Text style={styles.langText}>{lang === 'en' ? 'বাংলা' : 'EN'}</Text>
          </Pressable>
          {!isSalesOnly && (
            <Pressable style={styles.settingsPill} onPress={() => navigateTo('settings')}>
              <Text style={styles.settingsText}>{t.settings}</Text>
            </Pressable>
          )}
        </View>
      </View>

      {khata.error && (
        <Pressable style={styles.errorBanner} onPress={khata.clearError}>
          <Text style={styles.errorText}>{khata.error} (tap to dismiss)</Text>
        </Pressable>
      )}
      {khata.notice && (
        <Pressable style={styles.noticeBanner} onPress={khata.clearNotice}>
          <Text style={styles.noticeText}>✓ {khata.notice}</Text>
        </Pressable>
      )}

      <View style={styles.body}>
        {!snapshot && screen !== 'calculator' && (
          <View style={styles.bodyLoading}>
            <ActivityIndicator size="large" color={colors.ink} />
          </View>
        )}
        {snapshot && todaySummary && screen === 'home' && (
          <HomeScreen
            lang={lang}
            activeRole={activeRole}
            dailySalesTarget={snapshot.shop.dailySalesTarget ?? 0}
            summary={todaySummary}
            sales={snapshot.sales}
            onNavigate={navigateTo}
          />
        )}
        {snapshot && screen === 'sell' && (
          <PosScreen
            shop={snapshot.shop}
            products={snapshot.products}
            contacts={snapshot.contacts}
            lastSale={khata.lastSale}
            busy={khata.busy}
            onRecordSale={khata.recordSale}
            onRecordQuickSale={khata.recordQuickSale}
            onDismissReceipt={khata.dismissReceipt}
            onError={khata.showError}
          />
        )}
        {snapshot && screen === 'buy' && !isSalesOnly && (
          <BuyScreen
            products={snapshot.products}
            purchases={snapshot.purchases}
            contacts={snapshot.contacts}
            busy={khata.busy}
            onRecordPurchase={khata.recordPurchase}
            onError={khata.showError}
          />
        )}
        {snapshot && screen === 'due' && (
          <DueLedgerScreen
            dues={snapshot.dues}
            contacts={snapshot.contacts}
            shopName={snapshot.shop.shopName}
            busy={khata.busy}
            onCollectDue={khata.collectDue}
            onAddManualDue={khata.addManualDue}
            onError={khata.showError}
          />
        )}
        {snapshot && todaySummary && screen === 'stock' && (
          <StockScreen
            shopName={snapshot.shop.shopName}
            products={snapshot.products}
            stockValue={todaySummary.stockValue}
            activeRole={activeRole}
            busy={khata.busy}
            onRestock={khata.restockProduct}
            onRestockAllLow={khata.restockAllLow}
            onAddProduct={khata.addProduct}
            onUpdateProduct={khata.updateProduct}
            onDeleteProduct={khata.deleteProduct}
            onError={khata.showError}
          />
        )}
        {snapshot && todaySummary && screen === 'cashBox' && (
          <CashBoxScreen
            snapshot={snapshot}
            summary={todaySummary}
            busy={khata.busy}
            onSetOpeningCash={khata.setOpeningCash}
            onAddAdjustment={khata.addCashAdjustment}
            onError={khata.showError}
          />
        )}
        {snapshot && todaySummary && screen === 'emi' && (
          <EmiScreen
            plans={snapshot.emiPlans}
            contacts={snapshot.contacts}
            totalRemaining={todaySummary.activeEmiRemaining}
            shopName={snapshot.shop.shopName}
            busy={khata.busy}
            onCreatePlan={khata.createEmiPlan}
            onUpdatePlan={khata.updateEmiPlan}
            onDeletePlan={khata.deleteEmiPlan}
            onCollectInstallment={khata.payEmiInstallment}
            onError={khata.showError}
          />
        )}
        {snapshot && screen === 'expense' && (
          <ExpenseScreen
            expenses={snapshot.expenses}
            busy={khata.busy}
            onAddExpense={khata.addExpense}
            onDeleteExpense={khata.deleteExpense}
            onError={khata.showError}
          />
        )}
        {snapshot && screen === 'staff' && (
          <StaffScreen
            staff={snapshot.staff}
            activeRole={activeRole}
            ownerPin={configuredOwnerPin}
            busy={khata.busy}
            onChangeRole={handleChangeRole}
            onSetOwnerPin={khata.setOwnerPin}
            onAddStaff={khata.addStaff}
            onUpdateStaff={khata.updateStaff}
            onDeleteStaff={khata.deleteStaff}
            onToggleAttendance={khata.toggleStaffAttendance}
            onPaySalary={khata.payStaffSalary}
            onError={khata.showError}
          />
        )}
        {snapshot && screen === 'contact' && (
          <ContactScreen
            snapshot={snapshot}
            busy={khata.busy}
            onAddContact={khata.addContact}
            onUpdateContact={khata.updateContact}
            onDeleteContact={khata.deleteContact}
            onError={khata.showError}
          />
        )}
        {snapshot && screen === 'notes' && (
          <NotesScreen
            notes={snapshot.notes}
            busy={khata.busy}
            onAddNote={khata.addNote}
            onToggleNote={khata.toggleNote}
            onDeleteNote={khata.deleteNote}
          />
        )}
        {snapshot && screen === 'history' && (
          <SalesHistoryScreen
            shop={snapshot.shop}
            sales={snapshot.sales}
            canVoid={!isSalesOnly}
            onVoid={khata.voidSale}
            onError={khata.showError}
          />
        )}
        {snapshot && screen === 'report' && !isSalesOnly && (
          <ReportScreen snapshot={snapshot} onError={khata.showError} />
        )}
        {screen === 'calculator' && <CalculatorScreen />}
        {snapshot && screen === 'trash' && !isSalesOnly && (
          <TrashScreen
            items={snapshot.trash}
            onRestore={khata.restoreTrashItem}
            onEmptyTrash={khata.emptyTrash}
          />
        )}
        {snapshot && screen === 'settings' && !isSalesOnly && (
          <SettingsScreen
            key={storageKey}
            shop={snapshot.shop}
            trashCount={snapshot.trash.length}
            authUser={auth.user}
            authMode={auth.mode}
            busy={khata.busy}
            onSignOut={handleSignOut}
            onOpenAuth={() => {
              setGuestMode(false);
              setScreen('home');
            }}
            onOpenTrash={() => navigateTo('trash')}
            onUpdateShop={khata.updateShop}
            onExportBackup={khata.exportBackup}
            onImportBackup={khata.importBackup}
            onError={khata.showError}
          />
        )}
      </View>

      <View style={styles.tabBar}>
        {bottomTabs.map((tab) => {
          const active = screen === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[
                styles.tabItem,
                tab.highlight && styles.tabHighlight,
                active && !tab.highlight && styles.tabItemActive,
              ]}
              onPress={() => navigateTo(tab.key)}
            >
              <Text
                style={[
                  styles.tabLabel,
                  tab.highlight && styles.tabHighlightText,
                  active && !tab.highlight && styles.tabLabelActive,
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const androidTopInset = Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0;

const styles = StyleSheet.create({
  loadingScreen: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  safe: { flex: 1, backgroundColor: colors.brandYellow, paddingTop: androidTopInset },
  header: {
    backgroundColor: colors.brandYellow,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  headerTextWrap: { flex: 1, minWidth: 0 },
  backBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 18, fontWeight: '900', color: colors.ink },
  headerTitle: { color: colors.ink, fontSize: 19, fontWeight: '900' },
  headerSub: { color: '#374151', fontSize: 11, fontWeight: '600' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  langPill: { backgroundColor: colors.ink, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16 },
  langText: { color: colors.brandYellow, fontSize: 11, fontWeight: '800' },
  settingsPill: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.blue, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  settingsText: { color: colors.blue, fontSize: 11, fontWeight: '800' },
  errorBanner: { backgroundColor: colors.dangerSoft, paddingHorizontal: 14, paddingVertical: 9 },
  errorText: { color: colors.danger, fontWeight: '700', fontSize: 12 },
  noticeBanner: { backgroundColor: colors.successSoft, paddingHorizontal: 14, paddingVertical: 9 },
  noticeText: { color: colors.success, fontWeight: '700', fontSize: 12 },
  body: { flex: 1, backgroundColor: colors.bg },
  bodyLoading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 4,
    alignItems: 'center',
  },
  tabItem: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  tabItemActive: { backgroundColor: colors.brandYellowSoft },
  tabHighlight: { backgroundColor: colors.brandYellow, borderRadius: 12 },
  tabLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  tabLabelActive: { color: colors.ink, fontWeight: '900' },
  tabHighlightText: { color: colors.ink, fontWeight: '900', fontSize: 12 },
});
