import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatTaka } from '../../domain/calculations';
import { parseNumberInput } from '../contactActions';
import { colors } from '../theme';

const BINARY_OPS = new Set(['÷', '×', '−', '+']);

export function evaluateExpression(expr: string): string {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').trim();
  if (!cleaned || !/^[0-9+\-*/.%() ]+$/.test(cleaned)) return '';
  // Incomplete trailing binary operator while user is still typing: show blank instead of Error.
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

  // Supports postfix percent (e.g. 10% -> 0.1) so 500 * 10% = 50 and 200% = 2.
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
      // Shop calculator convention: 500 + 10% = 550, 500 - 10% = 450.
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

export function CalculatorScreen() {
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
      ? parsedGiven - parsedBill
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
              const isEq = k === '=';
              return (
                <Pressable
                  key={k}
                  style={[styles.key, isOp && styles.keyOp, isEq && styles.keyEq]}
                  onPress={() => pressKey(k)}
                >
                  <Text style={[styles.keyText, isOp && styles.keyTextOp, isEq && styles.keyTextEq]}>
                    {k}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Quick Change Helper</Text>
        <View style={styles.keyRow}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Bill Amount (৳)"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={bill}
            onChangeText={setBill}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Cash Given (৳)"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={cashGiven}
            onChangeText={setCashGiven}
          />
        </View>
        {change !== null && (
          <View style={[styles.changeBox, change >= 0 ? styles.changeOk : styles.changeDue]}>
            <Text style={styles.changeText}>
              {change >= 0
                ? `Return Change: ${formatTaka(change)}`
                : `Still Due: ${formatTaka(Math.abs(change))}`}
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12 },
  flex: { flex: 1 },
  display: { backgroundColor: colors.ink, padding: 18, borderRadius: 14, alignItems: 'flex-end', gap: 6 },
  exprText: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  resultText: { color: colors.brandYellow, fontSize: 18, fontWeight: '800' },
  pad: { gap: 8 },
  keyRow: { flexDirection: 'row', gap: 8 },
  key: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  keyOp: { backgroundColor: colors.brandYellowSoft, borderColor: colors.brandYellowDark },
  keyEq: { backgroundColor: colors.brandYellow, borderColor: colors.brandYellowDark },
  keyText: { fontSize: 18, fontWeight: '800', color: colors.ink },
  keyTextOp: { color: colors.ink },
  keyTextEq: { fontWeight: '900' },
  card: { backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.bg,
    color: colors.ink,
  },
  changeBox: { padding: 10, borderRadius: 8, alignItems: 'center' },
  changeOk: { backgroundColor: colors.successSoft },
  changeDue: { backgroundColor: colors.dangerSoft },
  changeText: { fontWeight: '900', fontSize: 14, color: colors.ink },
});
