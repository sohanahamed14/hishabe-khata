// COMPOSITION ROOT — The ONLY file that picks concrete infrastructure (device storage & auth).

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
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
import { createEmptySnapshot, createSeedSnapshot } from './src/infrastructure/seed';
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
import { colors, radius, shadows } from './src/presentation/theme';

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

  useEffect(() => {
    AsyncStorage.getItem(LANG_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'en' || saved === 'bn') setLang(saved);
      })
      .catch(() => {});
  }, []);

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

  const handleToggleLang = useCallback(() => {
    setLang((prev) => {
      const next: Lang = prev === 'en' ? 'bn' : 'en';
      void AsyncStorage.setItem(LANG_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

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
        <View style={styles.loadingBadge}>
          <Text style={styles.loadingBrand}>৳</Text>
        </View>
        <Text style={styles.loadingTitle}>{t.appName}</Text>
        <ActivityIndicator size="small" color={colors.ink} />
      </SafeAreaView>
    );
  }

  if (!auth.user && !guestMode) {
    return (
      <>
        <StatusBar style="dark" />
        <AuthScreen
          lang={lang}
          onToggleLang={handleToggleLang}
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

  const bottomTabs: { key: ScreenKey; glyph: string; label: string; highlight?: boolean }[] = [
    { key: 'home', glyph: '⌂', label: t.home },
    { key: 'due', glyph: '৳', label: t.dueBook },
    { key: 'sell', glyph: '+', label: t.sell, highlight: true },
    { key: 'stock', glyph: '◫', label: t.stock },
    isSalesOnly
      ? { key: 'calculator', glyph: '÷', label: t.calculator }
      : { key: 'report', glyph: '◔', label: t.report },
  ];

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

  const screenTitleMap: Record<ScreenKey, string> = {
    home: t.appName,
    sell: t.sell,
    buy: t.buy,
    due: t.dueBook,
    stock: t.stock,
    cashBox: t.cashBox,
    emi: t.emi,
    expense: t.expense,
    staff: t.staff,
    contact: t.contact,
    history: t.history,
    report: t.report,
    calculator: t.calculator,
    notes: t.notes,
    trash: t.trash,
    settings: t.settings,
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <View style={styles.headerInner}>
          <View style={styles.headerLeft}>
            {screen !== 'home' ? (
              <Pressable
                style={styles.backBtn}
                onPress={() => navigateTo(screen === 'trash' ? 'settings' : 'home')}
              >
                <Text style={styles.backText}>←</Text>
              </Pressable>
            ) : (
              <View style={styles.brandMark}>
                <Text style={styles.brandMarkText}>৳</Text>
              </View>
            )}
            <View style={styles.headerTextWrap}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {screenTitleMap[screen]}
              </Text>
              <Text style={styles.headerSub} numberOfLines={1}>
                {snapshot
                  ? `${snapshot.shop.shopName} • ${auth.user?.email ?? snapshot.shop.ownerName}`
                  : t.loading}
              </Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <Pressable style={styles.langPill} onPress={handleToggleLang}>
              <Text style={styles.langText}>{lang === 'en' ? 'বাংলা' : 'EN'}</Text>
            </Pressable>
            {!isSalesOnly && (
              <Pressable
                style={[styles.settingsPill, screen === 'settings' && styles.settingsPillActive]}
                onPress={() => navigateTo('settings')}
              >
                <Text style={styles.settingsText}>{t.settings}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      {khata.error && (
        <Pressable style={styles.errorBanner} onPress={khata.clearError}>
          <Text style={styles.errorText}>! {khata.error}</Text>
          <Text style={styles.bannerDismiss}>✕</Text>
        </Pressable>
      )}
      {khata.notice && (
        <Pressable style={styles.noticeBanner} onPress={khata.clearNotice}>
          <Text style={styles.noticeText}>✓ {khata.notice}</Text>
          <Text style={styles.bannerDismissOk}>✕</Text>
        </Pressable>
      )}

      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.responsivePane}>
          {!snapshot && screen !== 'calculator' && (
            <View style={styles.bodyLoading}>
              <ActivityIndicator size="large" color={colors.ink} />
            </View>
          )}
          {snapshot && todaySummary && screen === 'home' && (
            <HomeScreen
              lang={lang}
              activeRole={activeRole}
              snapshot={snapshot}
              dailySalesTarget={snapshot.shop.dailySalesTarget ?? 0}
              summary={todaySummary}
              sales={snapshot.sales}
              onNavigate={navigateTo}
              onError={khata.showError}
            />
          )}
          {snapshot && screen === 'sell' && (
            <PosScreen
              lang={lang}
              shop={snapshot.shop}
              products={snapshot.products}
              contacts={snapshot.contacts}
              heldCarts={snapshot.heldCarts ?? []}
              activeRole={activeRole}
              lastSale={khata.lastSale}
              busy={khata.busy}
              onRecordSale={khata.recordSale}
              onRecordQuickSale={khata.recordQuickSale}
              onHoldCart={khata.holdCart}
              onDeleteHeldCart={khata.deleteHeldCart}
              onDismissReceipt={khata.dismissReceipt}
              onError={khata.showError}
            />
          )}
          {snapshot && screen === 'buy' && !isSalesOnly && (
            <BuyScreen
              lang={lang}
              products={snapshot.products}
              purchases={snapshot.purchases}
              contacts={snapshot.contacts}
              busy={khata.busy}
              onRecordPurchase={khata.recordPurchase}
              onRecordBulkPurchase={khata.recordBulkPurchase}
              onVoidPurchase={khata.voidPurchase}
              onError={khata.showError}
            />
          )}
          {snapshot && screen === 'due' && (
            <DueLedgerScreen
              lang={lang}
              snapshot={snapshot}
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
              lang={lang}
              shopName={snapshot.shop.shopName}
              products={snapshot.products}
              stockLogs={snapshot.stockLogs ?? []}
              stockValue={todaySummary.stockValue}
              stockLoss={todaySummary.stockLoss}
              activeRole={activeRole}
              busy={khata.busy}
              onRestock={khata.restockProduct}
              onAdjustStock={khata.adjustStock}
              onRestockAllLow={khata.restockAllLow}
              onAddProduct={khata.addProduct}
              onUpdateProduct={khata.updateProduct}
              onDeleteProduct={khata.deleteProduct}
              onError={khata.showError}
            />
          )}
          {snapshot && todaySummary && screen === 'cashBox' && (
            <CashBoxScreen
              lang={lang}
              snapshot={snapshot}
              summary={todaySummary}
              activeRole={activeRole}
              busy={khata.busy}
              onSetOpeningCash={khata.setOpeningCash}
              onAddAdjustment={khata.addCashAdjustment}
              onTransferWallet={khata.transferWallet}
              onError={khata.showError}
            />
          )}
          {snapshot && todaySummary && screen === 'emi' && (
            <EmiScreen
              lang={lang}
              plans={snapshot.emiPlans}
              contacts={snapshot.contacts}
              totalRemaining={todaySummary.activeEmiRemaining}
              shopName={snapshot.shop.shopName}
              activeRole={activeRole}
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
              lang={lang}
              expenses={snapshot.expenses}
              activeRole={activeRole}
              busy={khata.busy}
              onAddExpense={khata.addExpense}
              onUpdateExpense={khata.updateExpense}
              onDeleteExpense={khata.deleteExpense}
              onError={khata.showError}
            />
          )}
          {snapshot && screen === 'staff' && (
            <StaffScreen
              lang={lang}
              staff={snapshot.staff}
              expenses={snapshot.expenses}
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
              lang={lang}
              snapshot={snapshot}
              activeRole={activeRole}
              busy={khata.busy}
              onAddContact={khata.addContact}
              onUpdateContact={khata.updateContact}
              onDeleteContact={khata.deleteContact}
              onError={khata.showError}
            />
          )}
          {snapshot && screen === 'notes' && (
            <NotesScreen
              lang={lang}
              notes={snapshot.notes}
              busy={khata.busy}
              onAddNote={khata.addNote}
              onToggleNote={khata.toggleNote}
              onDeleteNote={khata.deleteNote}
            />
          )}
          {snapshot && screen === 'history' && (
            <SalesHistoryScreen
              lang={lang}
              snapshot={snapshot}
              canVoid={!isSalesOnly}
              busy={khata.busy}
              onVoid={khata.voidSale}
              onReturnSale={khata.returnSale}
              onError={khata.showError}
            />
          )}
          {snapshot && screen === 'report' && !isSalesOnly && (
            <ReportScreen lang={lang} snapshot={snapshot} onError={khata.showError} />
          )}
          {screen === 'calculator' && <CalculatorScreen lang={lang} />}
          {snapshot && screen === 'trash' && !isSalesOnly && (
            <TrashScreen
              lang={lang}
              items={snapshot.trash}
              onRestore={khata.restoreTrashItem}
              onEmptyTrash={khata.emptyTrash}
            />
          )}
          {snapshot && screen === 'settings' && !isSalesOnly && (
            <SettingsScreen
              key={storageKey}
              lang={lang}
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
              canLoadDemo={snapshot.products.length === 0 && snapshot.sales.length === 0}
              onLoadDemoData={() => khata.importBackup(JSON.stringify(createSeedSnapshot()))}
              onError={khata.showError}
            />
          )}
        </View>
      </KeyboardAvoidingView>

      <View style={styles.tabBarOuter}>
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
                    styles.tabGlyph,
                    tab.highlight && styles.tabHighlightGlyph,
                    active && !tab.highlight && styles.tabGlyphActive,
                  ]}
                >
                  {tab.glyph}
                </Text>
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
      </View>
    </SafeAreaView>
  );
}

const androidTopInset = Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0;

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: colors.brandYellow,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  loadingBrand: { color: colors.brandYellow, fontSize: 32, fontWeight: '900' },
  loadingTitle: { color: colors.ink, fontSize: 22, fontWeight: '900' },
  safe: { flex: 1, backgroundColor: colors.brandYellow, paddingTop: androidTopInset },
  header: {
    backgroundColor: colors.brandYellow,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  headerInner: {
    width: '100%',
    maxWidth: 760,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  headerTextWrap: { flex: 1, minWidth: 0 },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  brandMarkText: { fontSize: 19, fontWeight: '900', color: colors.brandYellow },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  backText: { fontSize: 18, fontWeight: '900', color: colors.ink },
  headerTitle: { color: colors.ink, fontSize: 18, fontWeight: '900' },
  headerSub: { color: colors.inkMuted, fontSize: 11, fontWeight: '600' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  langPill: {
    backgroundColor: colors.ink,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  langText: { color: colors.brandYellow, fontSize: 11, fontWeight: '800' },
  settingsPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  settingsPillActive: { borderColor: colors.ink, backgroundColor: colors.brandYellowSoft },
  settingsText: { color: colors.ink, fontSize: 11, fontWeight: '800' },
  errorBanner: {
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FECACA',
  },
  errorText: { flex: 1, color: colors.danger, fontWeight: '700', fontSize: 12 },
  noticeBanner: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#BBF7D0',
  },
  noticeText: { flex: 1, color: colors.success, fontWeight: '700', fontSize: 12 },
  bannerDismiss: { color: colors.danger, fontWeight: '900', fontSize: 12 },
  bannerDismissOk: { color: colors.success, fontWeight: '900', fontSize: 12 },
  body: { flex: 1, backgroundColor: colors.bg, alignItems: 'center' },
  responsivePane: { flex: 1, width: '100%', maxWidth: 760 },
  bodyLoading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabBarOuter: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
    ...shadows.md,
  },
  tabBar: {
    width: '100%',
    maxWidth: 760,
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 4,
    alignItems: 'center',
  },
  tabItem: { flex: 1, paddingVertical: 6, borderRadius: radius.md, alignItems: 'center', gap: 1 },
  tabItemActive: { backgroundColor: colors.brandYellowSoft },
  tabHighlight: {
    backgroundColor: colors.ink,
    borderRadius: radius.md + 2,
    paddingVertical: 7,
    ...shadows.sm,
  },
  tabGlyph: { fontSize: 15, fontWeight: '800', color: colors.muted, lineHeight: 18 },
  tabGlyphActive: { color: colors.ink },
  tabHighlightGlyph: { color: colors.brandYellow, fontSize: 18, fontWeight: '900' },
  tabLabel: { fontSize: 10, fontWeight: '700', color: colors.muted },
  tabLabelActive: { color: colors.ink, fontWeight: '900' },
  tabHighlightText: { color: '#FFFFFF', fontWeight: '900', fontSize: 10 },
});
