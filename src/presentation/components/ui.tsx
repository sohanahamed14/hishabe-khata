import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, radius, shadows } from '../theme';

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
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
  return (
    <View style={styles.hero}>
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
  const palette = {
    neutral: { bg: colors.bg, fg: colors.inkMuted },
    success: { bg: colors.successSoft, fg: colors.success },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    info: { bg: colors.blueSoft, fg: colors.blue },
    purple: { bg: colors.purpleSoft, fg: colors.purple },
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
  const palette = {
    primary: { bg: colors.brandYellow, fg: colors.ink, border: colors.brandYellowDark },
    dark: { bg: colors.ink, fg: colors.brandYellow, border: colors.ink },
    soft: { bg: colors.surfaceAlt, fg: colors.ink, border: colors.borderStrong },
    danger: { bg: colors.dangerSoft, fg: colors.danger, border: '#FECACA' },
    success: { bg: colors.successSoft, fg: colors.success, border: '#BBF7D0' },
    info: { bg: colors.blueSoft, fg: colors.blue, border: '#BFDBFE' },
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
  return (
    <TextInput
      style={[styles.input, multiline && styles.inputMultiline, style]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.subtle}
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
  return (
    <View style={styles.searchWrap}>
      <Text style={styles.searchGlyph}>⌕</Text>
      <TextInput
        style={styles.searchInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.subtle}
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
    ...shadows.sm,
  },
  hero: {
    backgroundColor: colors.ink,
    borderRadius: radius.lg,
    padding: 16,
    gap: 10,
    ...shadows.md,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  heroLabel: { color: '#CBD5E1', fontSize: 12, fontWeight: '600', letterSpacing: 0.2 },
  heroValue: { color: colors.brandYellow, fontSize: 28, fontWeight: '900', marginTop: 2 },
  heroSub: { color: '#94A3B8', fontSize: 11, fontWeight: '600', marginTop: 3 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  sectionCount: { fontSize: 13, fontWeight: '700', color: colors.muted },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.xs,
  },
  badgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  btn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCompact: { paddingVertical: 8, paddingHorizontal: 11, borderRadius: radius.sm },
  btnText: { fontSize: 14, fontWeight: '800' },
  btnTextCompact: { fontSize: 12, fontWeight: '800' },
  btnDisabled: { opacity: 0.45 },
  btnPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  input: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    backgroundColor: colors.surfaceAlt,
    color: colors.ink,
    fontSize: 14,
  },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm + 2,
    paddingHorizontal: 10,
    gap: 6,
    ...shadows.sm,
  },
  searchGlyph: { fontSize: 16, color: colors.muted, fontWeight: '700' },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 14, color: colors.ink },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearText: { fontSize: 15, fontWeight: '800', color: colors.muted },
  segment: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: radius.sm + 2,
    padding: 3,
    gap: 3,
  },
  segBtn: { flex: 1, paddingVertical: 8, paddingHorizontal: 6, borderRadius: radius.sm, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.surface, ...shadows.sm },
  segText: { fontSize: 12, fontWeight: '700', color: colors.inkMuted },
  segTextActive: { color: colors.ink, fontWeight: '900' },
  empty: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brandYellowSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyIcon: { fontSize: 20 },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  emptySub: { fontSize: 12, color: colors.muted, textAlign: 'center' },
  emptyAction: { marginTop: 8, alignSelf: 'stretch' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  modalDismiss: { flex: 1 },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '88%',
    paddingBottom: 16,
    ...shadows.lg,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginTop: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sheetTitle: { flex: 1, fontSize: 16, fontWeight: '900', color: colors.ink },
  sheetCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCloseText: { fontSize: 13, fontWeight: '900', color: colors.inkMuted },
  sheetScroll: { maxHeight: 520 },
  sheetContent: { padding: 16, gap: 10 },
});
