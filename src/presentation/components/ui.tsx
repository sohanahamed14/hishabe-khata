// LAYER 4: PRESENTATION — Shared 2.0 UI Kit (theme-aware Light/Dark + ErrorBoundary).

import React, { Component } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { radius, shadows, tabularNums, useTheme, useThemedStyles, type Palette } from '../theme';

const createStyles = (c: Palette, isDark: boolean) => ({
  flex: { flex: 1 },
  card: {
    backgroundColor: c.surface,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: c.border,
    gap: 10,
    ...(isDark ? {} : shadows.sm),
  },
  hero: {
    backgroundColor: c.heroBg,
    borderRadius: radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: c.heroBorder,
    gap: 10,
    overflow: 'hidden' as const,
    ...shadows.lg,
  },
  heroAccentBar: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: c.heroGold,
  },
  heroRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 10 },
  heroLabel: { color: c.heroSub, fontSize: 12, fontWeight: '600' as const, letterSpacing: 0.2 },
  heroValue: { color: c.heroGold, fontSize: 30, fontWeight: '900' as const, marginTop: 2, ...tabularNums },
  heroSub: { color: c.heroSub, fontSize: 11, fontWeight: '600' as const, marginTop: 3 },
  sectionHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
    marginTop: 4,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800' as const, color: c.ink, letterSpacing: -0.1 },
  sectionCount: { fontSize: 13, fontWeight: '700' as const, color: c.muted },
  badge: {
    alignSelf: 'flex-start' as const,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.xs,
  },
  badgeText: { fontSize: 10, fontWeight: '800' as const, letterSpacing: 0.3 },
  btn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  btnCompact: { paddingVertical: 8, paddingHorizontal: 11, borderRadius: radius.sm },
  btnText: { fontSize: 14, fontWeight: '800' as const },
  btnTextCompact: { fontSize: 12, fontWeight: '800' as const },
  btnDisabled: { opacity: 0.45 },
  btnPressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
  input: {
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: c.surfaceAlt,
    color: c.ink,
    fontSize: 14,
  },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' as const },
  searchWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 11,
    gap: 6,
    ...(isDark ? {} : shadows.sm),
  },
  searchGlyph: { fontSize: 16, color: c.muted, fontWeight: '700' as const },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14, color: c.ink },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: c.surfaceAlt,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  clearText: { fontSize: 15, fontWeight: '800' as const, color: c.muted },
  segment: {
    flexDirection: 'row' as const,
    backgroundColor: c.segmentTrack,
    borderRadius: radius.sm,
    padding: 3,
    gap: 3,
  },
  segBtn: { flex: 1, paddingVertical: 8, paddingHorizontal: 6, borderRadius: radius.xs + 2, alignItems: 'center' as const },
  segBtnActive: { backgroundColor: c.surface, ...(isDark ? {} : shadows.sm) },
  segText: { fontSize: 12, fontWeight: '700' as const, color: c.muted },
  segTextActive: { color: c.ink, fontWeight: '900' as const },
  empty: {
    backgroundColor: c.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderStyle: 'dashed' as const,
    padding: 24,
    alignItems: 'center' as const,
    gap: 6,
  },
  emptyIconBox: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: c.brandYellowSoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: 2,
  },
  emptyIcon: { fontSize: 20, color: c.brandYellowDeep },
  emptyTitle: { fontSize: 14, fontWeight: '800' as const, color: c.ink, textAlign: 'center' as const },
  emptySub: { fontSize: 12, color: c.muted, textAlign: 'center' as const },
  emptyAction: { marginTop: 8, alignSelf: 'stretch' as const },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(2,6,23,0.62)', justifyContent: 'flex-end' as const },
  modalDismiss: { flex: 1 },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: isDark ? 1 : 0,
    borderColor: c.borderStrong,
    maxHeight: '88%' as const,
    paddingBottom: 16,
    ...shadows.lg,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: c.borderStrong,
    alignSelf: 'center' as const,
    marginTop: 10,
  },
  sheetHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  sheetTitle: { flex: 1, fontSize: 16, fontWeight: '900' as const, color: c.ink },
  sheetCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: c.surfaceAlt,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  sheetCloseText: { fontSize: 13, fontWeight: '900' as const, color: c.inkMuted },
  sheetScroll: { maxHeight: 540 },
  sheetContent: { padding: 16, gap: 10 },
});

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(createStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

export function HeroCard({
  label,
  value,
  sub,
  right,
  children,
}: {
  label: string;
  value: string;
  sub?: string;
  right?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.hero}>
      <View style={styles.heroAccentBar} />
      <View style={styles.heroRow}>
        <View style={styles.flex}>
          <Text style={styles.heroLabel}>{label}</Text>
          <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
            {value}
          </Text>
          {sub ? <Text style={styles.heroSub}>{sub}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

export function SectionHeader({
  title,
  count,
  action,
}: {
  title: string;
  count?: number;
  action?: React.ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle} numberOfLines={1}>
        {title}
        {count !== undefined ? <Text style={styles.sectionCount}> ({count})</Text> : null}
      </Text>
      {action}
    </View>
  );
}

export function Badge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'danger' | 'warning' | 'info' | 'purple';
}) {
  const { colors: c } = useTheme();
  const styles = useThemedStyles(createStyles);
  const palette = {
    neutral: { bg: c.surfaceAlt, fg: c.inkMuted },
    success: { bg: c.successSoft, fg: c.success },
    danger: { bg: c.dangerSoft, fg: c.danger },
    warning: { bg: c.warningSoft, fg: c.warning },
    info: { bg: c.blueSoft, fg: c.blue },
    purple: { bg: c.purpleSoft, fg: c.purple },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeText, { color: palette.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  tone = 'primary',
  disabled = false,
  compact = false,
  style,
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'dark' | 'soft' | 'danger' | 'success' | 'info';
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors: c, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const palette = {
    primary: { bg: c.brandYellow, fg: '#0B1220', border: c.brandYellowDark },
    dark: isDark
      ? { bg: '#1E293B', fg: '#FACC15', border: '#334155' }
      : { bg: '#0B1220', fg: '#FACC15', border: '#0B1220' },
    soft: { bg: c.surfaceAlt, fg: c.ink, border: c.borderStrong },
    danger: { bg: c.dangerSoft, fg: c.danger, border: isDark ? '#7F1D1D' : '#FECACA' },
    success: { bg: c.successSoft, fg: c.success, border: isDark ? '#065F46' : '#BBF7D0' },
    info: { bg: c.blueSoft, fg: c.blue, border: isDark ? '#1E40AF' : '#BFDBFE' },
  }[tone];

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.btnCompact,
        { backgroundColor: palette.bg, borderColor: palette.border },
        disabled && styles.btnDisabled,
        pressed && !disabled && styles.btnPressed,
        style,
      ]}
    >
      <Text
        style={[
          styles.btnText,
          compact && styles.btnTextCompact,
          { color: palette.fg },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Input({
  value,
  onChangeText,
  placeholder,
  keyboardType,
  secureTextEntry,
  multiline,
  style,
  onSubmitEditing,
  autoCapitalize,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
  multiline?: boolean;
  style?: StyleProp<ViewStyle>;
  onSubmitEditing?: () => void;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  const { colors: c } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <TextInput
      style={[styles.input, multiline && styles.inputMultiline, style]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={c.subtle}
      keyboardType={keyboardType}
      secureTextEntry={secureTextEntry}
      multiline={multiline}
      onSubmitEditing={onSubmitEditing}
      autoCapitalize={autoCapitalize}
      autoCorrect={autoCapitalize === 'none' ? false : undefined}
    />
  );
}

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  onSubmitEditing,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  onSubmitEditing?: () => void;
}) {
  const { colors: c } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.searchWrap}>
      <Text style={styles.searchGlyph}>⌕</Text>
      <TextInput
        style={styles.searchInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.subtle}
        onSubmitEditing={onSubmitEditing}
        returnKeyType="search"
      />
      {value.length > 0 && (
        <Pressable style={styles.clearBtn} onPress={() => onChangeText('')}>
          <Text style={styles.clearText}>×</Text>
        </Pressable>
      )}
    </View>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.segment}>
      {options.map((opt) => {
        const active = value === opt.key;
        return (
          <Pressable
            key={opt.key}
            style={[styles.segBtn, active && styles.segBtnActive]}
            onPress={() => onChange(opt.key)}
          >
            <Text style={[styles.segText, active && styles.segTextActive]} numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIconBox}>
        <Text style={styles.emptyIcon}>{icon}</Text>
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySub}>{subtitle}</Text> : null}
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </View>
  );
}

export function LoadMoreButton({
  shown,
  total,
  onPress,
}: {
  shown: number;
  total: number;
  onPress: () => void;
}) {
  if (shown >= total) return null;
  return (
    <Button
      label={`Load More (${total - shown} remaining)`}
      tone="soft"
      compact
      onPress={onPress}
    />
  );
}

export function SheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalBackdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={styles.modalDismiss} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle} numberOfLines={1}>
              {title}
            </Text>
            <Pressable style={styles.sheetCloseBtn} onPress={onClose}>
              <Text style={styles.sheetCloseText}>✕</Text>
            </Pressable>
          </View>
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetContent}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View
          style={{
            flex: 1,
            backgroundColor: '#090E17',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            gap: 12,
          }}
        >
          <Text style={{ fontSize: 36, color: '#FACC15', fontWeight: '900' }}>৳</Text>
          <Text style={{ fontSize: 18, color: '#F8FAFC', fontWeight: '900', textAlign: 'center' }}>
            Something went wrong
          </Text>
          <Text style={{ fontSize: 13, color: '#94A3B8', textAlign: 'center' }}>
            {this.state.message}
          </Text>
          <Pressable
            onPress={() => this.setState({ hasError: false, message: '' })}
            style={{
              marginTop: 8,
              backgroundColor: '#FACC15',
              paddingHorizontal: 20,
              paddingVertical: 11,
              borderRadius: 10,
            }}
          >
            <Text style={{ color: '#0B1220', fontWeight: '900', fontSize: 14 }}>Reload Screen</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}
