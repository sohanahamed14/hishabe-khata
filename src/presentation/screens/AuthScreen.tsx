import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { AuthMode } from '../../domain/auth';
import { Button, Input, SegmentedControl } from '../components/ui';
import { copy, type Lang } from '../i18n';
import { colors, radius, shadows } from '../theme';

type AuthTab = 'signin' | 'signup' | 'link';

interface Props {
  lang: Lang;
  onToggleLang: () => void;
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
  lang,
  onToggleLang,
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
  const t = copy[lang];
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
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.heroBand}>
            <View style={styles.heroInner}>
              <View style={styles.heroTopRow}>
                <View style={styles.brandMark}>
                  <Text style={styles.brandMarkText}>৳</Text>
                </View>
                <Pressable style={styles.langPill} onPress={onToggleLang}>
                  <Text style={styles.langText}>{lang === 'en' ? 'বাংলা' : 'EN'}</Text>
                </Pressable>
              </View>
              <Text style={styles.brandTitle}>{t.appName}</Text>
              <Text style={styles.brandSub}>
                {lang === 'en'
                  ? 'Smart offline shop manager & ledger for SMEs'
                  : 'ক্ষুদ্র ব্যবসার আধুনিক অফলাইন হিসাব ও লেজার অ্যাপ'}
              </Text>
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
                    ? '● Firebase Auth Connected'
                    : '● Local Demo Auth • Offline Ready'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.cardWrap}>
            <View style={styles.card}>
              <SegmentedControl<AuthTab>
                value={tab}
                onChange={switchTab}
                options={[
                  { key: 'signin', label: t.signIn },
                  { key: 'signup', label: t.signUp },
                  { key: 'link', label: t.emailLink },
                ]}
              />

              {error && (
                <Pressable style={styles.errorBanner} onPress={onClearError}>
                  <Text style={styles.errorText}>! {error}</Text>
                </Pressable>
              )}
              {notice && (
                <Pressable style={styles.noticeBanner} onPress={onClearNotice}>
                  <Text style={styles.noticeText}>✓ {notice}</Text>
                </Pressable>
              )}

              <Text style={styles.label}>Email</Text>
              <Input
                placeholder="you@example.com"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />

              {tab === 'signin' && (
                <>
                  <Text style={styles.label}>Password</Text>
                  <Input
                    placeholder="Enter password"
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                  />
                  <Button
                    label={busy ? 'Signing in…' : t.signIn}
                    disabled={busy}
                    onPress={() => void onSignIn(email, password)}
                  />
                  <Pressable disabled={busy} onPress={() => void onResetPassword(email)}>
                    <Text style={styles.linkAction}>Forgot password?</Text>
                  </Pressable>
                </>
              )}

              {tab === 'signup' && (
                <>
                  <Text style={styles.label}>Password (min 6 characters)</Text>
                  <Input
                    placeholder="Create password"
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                  />
                  <Text style={styles.label}>Confirm Password</Text>
                  <Input
                    placeholder="Repeat password"
                    secureTextEntry
                    value={confirm}
                    onChangeText={setConfirm}
                  />
                  <Button
                    label={busy ? 'Creating…' : 'Create Account'}
                    disabled={busy}
                    onPress={() => void onSignUp(email, password, confirm)}
                  />
                </>
              )}

              {tab === 'link' && (
                <>
                  <Text style={styles.helperText}>
                    Sign in without a password. Enter your email to receive a one-time link.
                  </Text>
                  <Button
                    label={busy ? 'Sending…' : 'Send Sign-In Link'}
                    disabled={busy}
                    onPress={() => void onSendEmailLink(email)}
                  />

                  {(demoLink || pendingEmail || linkUrl) && (
                    <View style={styles.linkSection}>
                      {demoLink && (
                        <Button
                          label="Use Demo Link"
                          tone="info"
                          compact
                          onPress={() => setLinkUrl(demoLink)}
                        />
                      )}
                      <Text style={styles.label}>Paste Sign-In Link URL</Text>
                      <Input
                        placeholder="hishabekhata://auth/email-link?..."
                        autoCapitalize="none"
                        value={linkUrl}
                        onChangeText={setLinkUrl}
                      />
                      <Button
                        label="Complete Sign-In"
                        tone="dark"
                        disabled={busy || !linkUrl.trim()}
                        onPress={() => void onCompleteEmailLink(linkUrl, email)}
                      />
                    </View>
                  )}
                </>
              )}
            </View>

            <Pressable style={styles.skipBtn} onPress={onContinueOffline}>
              <Text style={styles.skipText}>{t.continueOffline}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const androidTopInset = Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: colors.brandYellow, paddingTop: androidTopInset },
  scroll: { flexGrow: 1, paddingBottom: 32, backgroundColor: colors.bg },
  heroBand: {
    backgroundColor: colors.brandYellow,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 60,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    alignItems: 'center',
  },
  heroInner: { width: '100%', maxWidth: 460, gap: 6 },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  brandMark: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  brandMarkText: { color: colors.brandYellow, fontSize: 26, fontWeight: '900' },
  langPill: {
    backgroundColor: colors.ink,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  langText: { color: colors.brandYellow, fontSize: 11, fontWeight: '800' },
  brandTitle: { fontSize: 28, fontWeight: '900', color: colors.ink },
  brandSub: { fontSize: 13, fontWeight: '600', color: colors.inkMuted },
  modePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    marginTop: 6,
  },
  modePillLive: { backgroundColor: colors.successSoft },
  modePillDemo: { backgroundColor: colors.surface },
  modeText: { fontSize: 11, fontWeight: '800' },
  modeTextLive: { color: colors.success },
  modeTextDemo: { color: colors.warning },
  cardWrap: { width: '100%', maxWidth: 460, alignSelf: 'center', paddingHorizontal: 16, marginTop: -38 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
    ...shadows.lg,
  },
  errorBanner: { backgroundColor: colors.dangerSoft, padding: 10, borderRadius: radius.sm },
  errorText: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  noticeBanner: { backgroundColor: colors.successSoft, padding: 10, borderRadius: radius.sm },
  noticeText: { color: colors.success, fontSize: 12, fontWeight: '700' },
  label: { fontSize: 12, fontWeight: '700', color: colors.muted, marginTop: 2 },
  linkAction: {
    color: colors.blue,
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 4,
  },
  helperText: { fontSize: 12, color: colors.muted },
  linkSection: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 8 },
  skipBtn: {
    marginTop: 18,
    alignSelf: 'center',
    paddingVertical: 11,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  skipText: { color: colors.inkMuted, fontWeight: '800', fontSize: 13 },
});
