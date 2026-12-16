// COMPOSITION ROOT — The ONLY file that picks concrete infrastructure (device storage & auth).

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { createAuthUseCases } from './src/application/authUseCases';
import { createKhataUseCases } from './src/application/useCases';
import { AsyncStorageKhataRepository } from './src/infrastructure/asyncStorageRepo';
import { AsyncPendingEmailStore } from './src/infrastructure/auth/asyncPendingEmailStore';
import { FirebaseAuthGateway } from './src/infrastructure/auth/firebaseAuthGateway';
import { isFirebaseConfigured } from './src/infrastructure/auth/firebaseConfig';
import { LocalDemoAuthGateway } from './src/infrastructure/auth/localDemoAuthGateway';
import { createSeedSnapshot } from './src/infrastructure/seed';
import { copy, type Lang } from './src/presentation/i18n';
import { AuthScreen } from './src/presentation/screens/AuthScreen';
import { BuyScreen } from './src/presentation/screens/BuyScreen';
import { ContactScreen } from './src/presentation/screens/ContactScreen';
import { DueLedgerScreen } from './src/presentation/screens/DueLedgerScreen';
import { ExpenseScreen } from './src/presentation/screens/ExpenseScreen';
import { HomeScreen, type ScreenKey } from './src/presentation/screens/HomeScreen';
import { PosScreen } from './src/presentation/screens/PosScreen';
import { ReportScreen } from './src/presentation/screens/ReportScreen';
import { SalesHistoryScreen } from './src/presentation/screens/SalesHistoryScreen';
import { SettingsScreen } from './src/presentation/screens/SettingsScreen';
import { StockScreen } from './src/presentation/screens/StockScreen';
import { useAuth } from './src/presentation/state/useAuth';
import { useKhata } from './src/presentation/state/useKhata';
import { colors } from './src/presentation/theme';

export default function App() {
  const [screen, setScreen] = useState<ScreenKey>('home');
  const [lang, setLang] = useState<Lang>('en');
  const [guestMode, setGuestMode] = useState(false);
  const t = copy[lang];

  const authUseCases = useMemo(() => {
    const gateway = isFirebaseConfigured()
      ? new FirebaseAuthGateway()
      : new LocalDemoAuthGateway();
    return createAuthUseCases(gateway, new AsyncPendingEmailStore());
  }, []);

  const useCases = useMemo(
    () => createKhataUseCases(new AsyncStorageKhataRepository(createSeedSnapshot)),
    []
  );

  const auth = useAuth(authUseCases);
  const khata = useKhata(useCases);
  const { snapshot, todaySummary } = khata;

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
    { key: 'report', label: t.report },
  ];

  const handleSignOut = async () => {
    setGuestMode(false);
    setScreen('home');
    await auth.signOut();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {screen !== 'home' && (
            <Pressable style={styles.backBtn} onPress={() => setScreen('home')}>
              <Text style={styles.backText}>←</Text>
            </Pressable>
          )}
          <View>
            <Text style={styles.headerTitle}>{t.appName}</Text>
            <Text style={styles.headerSub}>
              {snapshot
                ? `${snapshot.shop.shopName} • ${auth.user?.email ?? snapshot.shop.ownerName}`
                : 'Loading…'}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            style={styles.langPill}
            onPress={() => setLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
          >
            <Text style={styles.langText}>{lang === 'en' ? 'বাংলা' : 'EN'}</Text>
          </Pressable>
          <Pressable style={styles.settingsPill} onPress={() => setScreen('settings')}>
            <Text style={styles.settingsText}>{t.settings}</Text>
          </Pressable>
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
        {snapshot && todaySummary && screen === 'home' && (
          <HomeScreen lang={lang} summary={todaySummary} sales={snapshot.sales} onNavigate={setScreen} />
        )}
        {snapshot && screen === 'sell' && (
          <PosScreen
            shop={snapshot.shop}
            products={snapshot.products}
            lastSale={khata.lastSale}
            onRecordSale={khata.recordSale}
            onDismissReceipt={khata.dismissReceipt}
          />
        )}
        {snapshot && screen === 'buy' && (
          <BuyScreen
            products={snapshot.products}
            purchases={snapshot.purchases}
            onRecordPurchase={khata.recordPurchase}
          />
        )}
        {snapshot && screen === 'due' && (
          <DueLedgerScreen
            dues={snapshot.dues}
            shopName={snapshot.shop.shopName}
            onCollectDue={khata.collectDue}
            onError={khata.showError}
          />
        )}
        {snapshot && todaySummary && screen === 'stock' && (
          <StockScreen
            products={snapshot.products}
            stockValue={todaySummary.stockValue}
            onRestock={khata.restockProduct}
            onAddProduct={khata.addProduct}
            onUpdateProduct={khata.updateProduct}
            onDeleteProduct={khata.deleteProduct}
          />
        )}
        {snapshot && screen === 'expense' && (
          <ExpenseScreen expenses={snapshot.expenses} onAddExpense={khata.addExpense} />
        )}
        {snapshot && screen === 'contact' && (
          <ContactScreen
            contacts={snapshot.contacts}
            dues={snapshot.dues}
            onAddContact={khata.addContact}
            onError={khata.showError}
          />
        )}
        {snapshot && screen === 'history' && (
          <SalesHistoryScreen shop={snapshot.shop} sales={snapshot.sales} onVoid={khata.voidSale} />
        )}
        {snapshot && screen === 'report' && <ReportScreen snapshot={snapshot} />}
        {snapshot && screen === 'settings' && (
          <SettingsScreen
            shop={snapshot.shop}
            authUser={auth.user}
            authMode={auth.mode}
            onSignOut={handleSignOut}
            onOpenAuth={() => {
              setGuestMode(false);
              setScreen('home');
            }}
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
              onPress={() => setScreen(tab.key)}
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

const styles = StyleSheet.create({
  loadingScreen: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.brandYellow,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
  body: { flex: 1 },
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
