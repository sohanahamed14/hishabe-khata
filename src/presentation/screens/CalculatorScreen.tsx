import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatTaka } from '../../domain/calculations';
import { colors } from '../theme';

function evaluateExpression(expr: string): string {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  if (!cleaned || !/^[0-9+\-*/.%() ]+$/.test(cleaned)) return '';
  try {
    const tokens = cleaned.match(/(\d+\.?\d*|\.\d+|[+\-*/%()])/g);
    if (!tokens || tokens.length === 0) return '';
    // Safe left-to-right / precedence arithmetic parser (no eval).
    let pos = 0;
    const parsePrimary = (): number => {
      const tok = tokens[pos];
      if (tok === '-') {
        pos++;
        return -parsePrimary();
      }
      if (tok === '(') {
        pos++;
        const v = parseExpr();
        pos++;
        return v;
      }
      pos++;
      const n = Number(tok);
      return Number.isFinite(n) ? n : NaN;
    };
    const parseFactor = (): number => {
      let left = parsePrimary();
      while (tokens[pos] === '*' || tokens[pos] === '/' || tokens[pos] === '%') {
        const op = tokens[pos++];
        const right = parsePrimary();
        if (op === '*') left *= right;
        else if (op === '/') left = right === 0 ? NaN : left / right;
        else left = (left * right) / 100;
      }
      return left;
    };
    const parseExpr = (): number => {
      let left = parseFactor();
      while (tokens[pos] === '+' || tokens[pos] === '-') {
        const op = tokens[pos++];
        const right = parseFactor();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };
    const res = parseExpr();
    if (!Number.isFinite(res)) return 'Error';
    return String(Math.round(res * 10000) / 10000);
  } catch {
    return '';
  }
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
  const billAmt = Number(bill) || 0;
  const givenAmt = Number(cashGiven) || 0;
  const change = cashGiven.trim() !== '' && bill.trim() !== '' ? givenAmt - billAmt : null;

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
    setExpr((prev) => prev + key);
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
              const isOp = ['÷', '×', '−', '+'].includes(k);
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
            keyboardType="numeric"
            value={bill}
            onChangeText={setBill}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Cash Given (৳)"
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
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.bg },
  changeBox: { padding: 10, borderRadius: 8, alignItems: 'center' },
  changeOk: { backgroundColor: colors.successSoft },
  changeDue: { backgroundColor: colors.dangerSoft },
  changeText: { fontWeight: '900', fontSize: 14, color: colors.ink },
});
