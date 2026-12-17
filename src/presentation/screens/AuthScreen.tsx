import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { AuthMode } from '../../domain/auth';
import { colors } from '../theme';

type AuthTab = 'signin' | 'signup' | 'link';

interface Props {
  mode: AuthMode;
  busy: boolean;
  error: string | null;
  notice: string | null;
  pendingEmail: string;
  demoLink: string | null;
  onClearError: () => void;
  onClearNotice: () => void;
  onSignIn: (email: string, password: string) => Promise<boolean>;
  onSignUp: (email: string, password: string, confirm: string) => Promise<boolean>;
  onResetPassword: (email: string) => Promise<boolean>;
  onSendEmailLink: (email: string) => Promise<boolean>;
  onCompleteEmailLink: (linkUrl: string, emailOverride?: string) => Promise<boolean>;
  onContinueOffline: () => void;
}

export function AuthScreen({
  mode,
  busy,
  error,
  notice,
  pendingEmail,
  demoLink,
  onClearError,
  onClearNotice,
  onSignIn,
  onSignUp,
  onResetPassword,
  onSendEmailLink,
  onCompleteEmailLink,
  onContinueOffline,
}: Props) {
  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState(pendingEmail || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const lastSyncedPendingRef = useRef('');

  useEffect(() => {
    if (pendingEmail && pendingEmail !== lastSyncedPendingRef.current) {
      lastSyncedPendingRef.current = pendingEmail;
      setEmail((prev) => (prev.trim() ? prev : pendingEmail));
    }
  }, [pendingEmail]);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    onClearError();
    onClearNotice();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.yellowHeader}>
          <Text style={styles.brandTitle}>Hishabe Khata</Text>
          <Text style={styles.brandSub}>Sign in to your business ledger</Text>
          <View
            style={[
              styles.modePill,
              mode === 'firebase' ? styles.modePillLive : styles.modePillDemo,
            ]}
          >
            <Text
              style={[
                styles.modeText,
                mode === 'firebase' ? styles.modeTextLive : styles.modeTextDemo,
              ]}
            >
              {mode === 'firebase'
                ? 'Firebase Auth'
                : 'Local Demo Auth • Add .env for live Firebase'}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.tabs}>
            <TabButton active={tab === 'signin'} label="Sign In" onPress={() => switchTab('signin')} />
            <TabButton active={tab === 'signup'} label="Sign Up" onPress={() => switchTab('signup')} />
            <TabButton active={tab === 'link'} label="Email Link" onPress={() => switchTab('link')} />
          </View>

          {error && (
            <Pressable style={styles.errorBanner} onPress={onClearError}>
              <Text style={styles.errorText}>{error}</Text>
            </Pressable>
          )}
          {notice && (
            <Pressable style={styles.noticeBanner} onPress={onClearNotice}>
              <Text style={styles.noticeText}>✓ {notice}</Text>
            </Pressable>
          )}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          {tab === 'signin' && (
            <>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter password"
                placeholderTextColor={colors.muted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              <Pressable
                style={[styles.primaryBtn, busy && styles.disabled]}
                disabled={busy}
                onPress={() => void onSignIn(email, password)}
              >
                <Text style={styles.primaryBtnText}>{busy ? 'Signing in…' : 'Sign In'}</Text>
              </Pressable>
              <Pressable disabled={busy} onPress={() => void onResetPassword(email)}>
                <Text style={styles.linkAction}>Forgot password?</Text>
              </Pressable>
            </>
          )}

          {tab === 'signup' && (
            <>
              <Text style={styles.label}>Password (min 6 characters)</Text>
              <TextInput
                style={styles.input}
                placeholder="Create password"
                placeholderTextColor={colors.muted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              <Text style={styles.label}>Confirm Password</Text>
              <TextInput
                style={styles.input}
                placeholder="Repeat password"
                placeholderTextColor={colors.muted}
                secureTextEntry
                value={confirm}
                onChangeText={setConfirm}
              />
              <Pressable
                style={[styles.primaryBtn, busy && styles.disabled]}
                disabled={busy}
                onPress={() => void onSignUp(email, password, confirm)}
              >
                <Text style={styles.primaryBtnText}>{busy ? 'Creating…' : 'Create Account'}</Text>
              </Pressable>
            </>
          )}

          {tab === 'link' && (
            <>
              <Text style={styles.helperText}>
                Sign in without a password. Enter your email to get a one-time sign-in link.
              </Text>
              <Pressable
                style={[styles.primaryBtn, busy && styles.disabled]}
                disabled={busy}
                onPress={() => void onSendEmailLink(email)}
              >
                <Text style={styles.primaryBtnText}>
                  {busy ? 'Sending…' : 'Send Sign-In Link'}
                </Text>
              </Pressable>

              {(demoLink || pendingEmail || linkUrl) && (
                <View style={styles.linkSection}>
                  {demoLink && (
                    <Pressable style={styles.demoLinkBtn} onPress={() => setLinkUrl(demoLink)}>
                      <Text style={styles.demoLinkText}>Use Demo Link</Text>
                    </Pressable>
                  )}
                  <Text style={styles.label}>Paste Sign-In Link URL</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="hishabekhata://auth/email-link?..."
                    placeholderTextColor={colors.muted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={linkUrl}
                    onChangeText={setLinkUrl}
                  />
                  <Pressable
                    style={[styles.darkBtn, (busy || !linkUrl.trim()) && styles.disabled]}
                    disabled={busy || !linkUrl.trim()}
                    onPress={() => void onCompleteEmailLink(linkUrl, email)}
                  >
                    <Text style={styles.darkBtnText}>Complete Sign-In</Text>
                  </Pressable>
                </View>
              )}
            </>
          )}
        </View>

        <Pressable style={styles.skipBtn} onPress={onContinueOffline}>
          <Text style={styles.skipText}>Continue Offline (Skip Sign-In)</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function TabButton({
  active,
  label,
  onPress,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={[styles.tabBtn, active && styles.tabBtnActive]} onPress={onPress}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
    </Pressable>
  );
}

const androidTopInset = Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.brandYellow, paddingTop: androidTopInset },
  scroll: { flexGrow: 1, paddingBottom: 28, backgroundColor: colors.bg },
  yellowHeader: {
    backgroundColor: colors.brandYellow,
    paddingHorizontal: 18,
    paddingTop: 26,
    paddingBottom: 56,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    gap: 6,
  },
  brandTitle: { fontSize: 24, fontWeight: '900', color: colors.ink },
  brandSub: { fontSize: 13, fontWeight: '600', color: '#374151' },
  modePill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginTop: 4 },
  modePillLive: { backgroundColor: colors.successSoft },
  modePillDemo: { backgroundColor: '#FFFFFF' },
  modeText: { fontSize: 11, fontWeight: '800' },
  modeTextLive: { color: colors.success },
  modeTextDemo: { color: colors.warning },
  card: {
    marginHorizontal: 16,
    marginTop: -36,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 4,
    gap: 10,
  },
  tabs: { flexDirection: 'row', backgroundColor: colors.bg, borderRadius: 10, padding: 4, gap: 4 },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  tabBtnActive: { backgroundColor: colors.brandYellow },
  tabText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  tabTextActive: { color: colors.ink, fontWeight: '900' },
  errorBanner: { backgroundColor: colors.dangerSoft, padding: 10, borderRadius: 8 },
  errorText: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  noticeBanner: { backgroundColor: colors.successSoft, padding: 10, borderRadius: 8 },
  noticeText: { color: colors.success, fontSize: 12, fontWeight: '700' },
  label: { fontSize: 12, fontWeight: '700', color: colors.muted },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: colors.bg,
    color: colors.ink,
  },
  primaryBtn: { backgroundColor: colors.brandYellow, paddingVertical: 13, borderRadius: 10, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: colors.ink, fontWeight: '900', fontSize: 14 },
  darkBtn: { backgroundColor: colors.ink, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  darkBtnText: { color: colors.brandYellow, fontWeight: '900', fontSize: 14 },
  linkAction: { color: colors.blue, fontWeight: '700', fontSize: 13, textAlign: 'center', paddingVertical: 4 },
  helperText: { fontSize: 12, color: colors.muted },
  linkSection: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 8 },
  demoLinkBtn: { backgroundColor: colors.blueSoft, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  demoLinkText: { color: colors.blue, fontWeight: '800', fontSize: 12 },
  disabled: { opacity: 0.45 },
  skipBtn: { marginTop: 18, alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 18 },
  skipText: { color: colors.muted, fontWeight: '700', fontSize: 13 },
});
