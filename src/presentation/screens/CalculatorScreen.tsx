import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatTaka, roundMoney } from '../../domain/calculations';
import { Badge, Card, Input } from '../components/ui';
import { parseNumberInput } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { colors, radius, shadows } from '../theme';

const BINARY_OPS = new Set(['÷', '×', '−', '+']);

export function evaluateExpression(expr: string): string {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').trim();
  if (!cleaned || !/^[0-9+\-*/.%() ]+$/.test(cleaned)) return '';
  if (/[+\-*/]$/.test(cleaned)) return '';

  const tokens = cleaned.match(/(\d+\.?\d*|\.\d+|[+\-*/%()])/g);
  if (!tokens || tokens.length === 0) return '';

  let pos = 0;
  let divByZero = false;

  const parsePrimary = (): number => {
    const tok = tokens[pos];
    if (tok === undefined) return NaN;
    if (tok === '-') {
      pos++;
      return -parsePrimary();
    }
    if (tok === '+') {
      pos++;
      return parsePrimary();
    }
    if (tok === '(') {
      pos++;
      const v = parseExpr();
      if (tokens[pos] !== ')') return NaN;
      pos++;
      return v;
    }
    pos++;
    const n = Number(tok);
    return Number.isFinite(n) ? n : NaN;
  };

  const parsePostfix = (): { value: number; isPercent: boolean } => {
    let val = parsePrimary();
    let isPercent = false;
    while (tokens[pos] === '%') {
      pos++;
      val /= 100;
      isPercent = true;
    }
    return { value: val, isPercent };
  };

  const parseFactor = (): { value: number; isPercent: boolean } => {
    const first = parsePostfix();
    let left = first.value;
    let isPercent = first.isPercent;
    while (tokens[pos] === '*' || tokens[pos] === '/') {
      const op = tokens[pos++];
      const right = parsePostfix().value;
      isPercent = false;
      if (op === '*') {
        left *= right;
      } else if (right === 0) {
        divByZero = true;
        return { value: NaN, isPercent: false };
      } else {
        left /= right;
      }
    }
    return { value: left, isPercent };
  };

  const parseExpr = (): number => {
    let left = parseFactor().value;
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      const op = tokens[pos++];
      const right = parseFactor();
      const delta = right.isPercent ? left * right.value : right.value;
      left = op === '+' ? left + delta : left - delta;
    }
    return left;
  };

  const res = parseExpr();
  if (divByZero) return 'Error';
  if (pos !== tokens.length || !Number.isFinite(res)) return 'Error';
  const rounded = Math.round(res * 10000) / 10000;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

const KEYS = [
  ['C', '⌫', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '00', '.', '='],
];

export function CalculatorScreen({ lang = 'en' }: { lang?: Lang }) {
  const t = copy[lang];
  const [expr, setExpr] = useState('');
  const [bill, setBill] = useState('');
  const [cashGiven, setCashGiven] = useState('');

  const preview = evaluateExpression(expr);
  const parsedBill = parseNumberInput(bill);
  const parsedGiven = parseNumberInput(cashGiven);
  const change =
    bill.trim() !== '' &&
    cashGiven.trim() !== '' &&
    Number.isFinite(parsedBill) &&
    Number.isFinite(parsedGiven) &&
    parsedBill >= 0 &&
    parsedGiven >= 0
      ? roundMoney(parsedGiven - parsedBill)
      : null;

  const pressKey = (key: string) => {
    if (key === 'C') {
      setExpr('');
      return;
    }
    if (key === '⌫') {
      setExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '=') {
      if (preview && preview !== 'Error') setExpr(preview);
      return;
    }
    setExpr((prev) => {
      const last = prev.slice(-1);
      if (key === '.') {
        const lastSegment = prev.split(/[÷×−+%]/).pop() ?? '';
        if (lastSegment.includes('.')) return prev;
        return lastSegment === '' ? `${prev}0.` : `${prev}.`;
      }
      if (key === '00' && (!prev || BINARY_OPS.has(last))) {
        return `${prev}0`;
      }
      if (key === '%') {
        if (!prev || BINARY_OPS.has(last) || last === '.') return prev;
        return `${prev}%`;
      }
      if (BINARY_OPS.has(key)) {
        if (!prev) return key === '−' ? '−' : '';
        if (BINARY_OPS.has(last)) {
          if (prev.length === 1 && last === '−' && key !== '−') return '';
          return prev.slice(0, -1) + key;
        }
        return prev + key;
      }
      return prev + key;
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.display}>
        <Text style={styles.exprText} numberOfLines={2}>
          {expr || '0'}
        </Text>
        <Text style={styles.resultText}>{preview ? `= ${preview}` : ' '}</Text>
      </View>

      <View style={styles.pad}>
        {KEYS.map((row, idx) => (
          <View key={idx} style={styles.keyRow}>
            {row.map((k) => {
              const isOp = BINARY_OPS.has(k);
              const isClear = k === 'C' || k === '⌫';
              const isEq = k === '=';
              return (
                <Pressable
                  key={k}
                  style={({ pressed }) => [
                    styles.key,
                    isOp && styles.keyOp,
                    isClear && styles.keyClear,
                    isEq && styles.keyEq,
                    pressed && styles.keyPressed,
                  ]}
                  onPress={() => pressKey(k)}
                >
                  <Text
                    style={[
                      styles.keyText,
                      isOp && styles.keyTextOp,
                      isClear && styles.keyTextClear,
                      isEq && styles.keyTextEq,
                    ]}
                  >
                    {k}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Card>
        <Text style={styles.cardTitle}>{t.quickChange}</Text>
        <View style={styles.keyRow}>
          <Input
            style={styles.flex}
            placeholder={t.billAmount}
            keyboardType="numeric"
            value={bill}
            onChangeText={setBill}
          />
          <Input
            style={styles.flex}
            placeholder={t.cashGiven}
            keyboardType="numeric"
            value={cashGiven}
            onChangeText={setCashGiven}
          />
        </View>
        {change !== null && (
          <Badge
            label={
              change >= 0
                ? `${t.returnChange}: ${formatTaka(change)}`
                : `${t.stillDue}: ${formatTaka(Math.abs(change))}`
            }
            tone={change >= 0 ? 'success' : 'danger'}
          />
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12, paddingBottom: 24 },
  flex: { flex: 1 },
  display: {
    backgroundColor: colors.ink,
    padding: 20,
    borderRadius: radius.lg,
    alignItems: 'flex-end',
    gap: 6,
    ...shadows.md,
  },
  exprText: { color: '#FFFFFF', fontSize: 30, fontWeight: '800' },
  resultText: { color: colors.brandYellow, fontSize: 20, fontWeight: '900' },
  pad: { gap: 8 },
  keyRow: { flexDirection: 'row', gap: 8 },
  key: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    ...shadows.sm,
  },
  keyOp: { backgroundColor: colors.brandYellowSoft, borderColor: colors.brandYellowDark },
  keyClear: { backgroundColor: colors.dangerSoft, borderColor: '#FECACA' },
  keyEq: { backgroundColor: colors.brandYellow, borderColor: colors.brandYellowDark },
  keyPressed: { opacity: 0.78, transform: [{ scale: 0.97 }] },
  keyText: { fontSize: 19, fontWeight: '800', color: colors.ink },
  keyTextOp: { color: colors.ink, fontWeight: '900' },
  keyTextClear: { color: colors.danger, fontWeight: '900' },
  keyTextEq: { color: colors.ink, fontWeight: '900', fontSize: 22 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
});
