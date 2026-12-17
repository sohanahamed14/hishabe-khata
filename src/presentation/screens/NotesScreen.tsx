import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AddNoteInput } from '../../application/useCases';
import type { ShopNote } from '../../domain/types';
import { colors } from '../theme';

interface Props {
  notes: ShopNote[];
  busy?: boolean;
  onAddNote: (input: AddNoteInput) => Promise<boolean>;
  onToggleNote: (noteId: string) => Promise<boolean>;
  onDeleteNote: (noteId: string) => Promise<boolean>;
}

export function NotesScreen({
  notes,
  busy = false,
  onAddNote,
  onToggleNote,
  onDeleteNote,
}: Props) {
  const [text, setText] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [urgent, setUrgent] = useState(false);

  const handleAdd = async () => {
    const ok = await onAddNote({ text, dueDate, urgent });
    if (ok) {
      setText('');
      setDueDate('');
      setUrgent(false);
    }
  };

  const confirmDelete = (note: ShopNote) => {
    Alert.alert('Delete Note?', note.text, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void onDeleteNote(note.id) },
    ]);
  };

  const pending = notes.filter((n) => !n.done);
  const completed = notes.filter((n) => n.done);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Shop Notes & Reminders</Text>
        <TextInput
          style={styles.input}
          placeholder="Write a task or reminder…"
          placeholderTextColor={colors.muted}
          value={text}
          onChangeText={setText}
        />
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Due Date YYYY-MM-DD (opt)"
            placeholderTextColor={colors.muted}
            value={dueDate}
            onChangeText={setDueDate}
          />
          <Pressable
            style={[styles.priorityBtn, urgent && styles.priorityUrgent]}
            onPress={() => setUrgent((u) => !u)}
          >
            <Text style={[styles.priorityText, urgent && styles.priorityTextUrgent]}>
              {urgent ? 'URGENT' : 'Normal'}
            </Text>
          </Pressable>
        </View>
        <Pressable
          style={[styles.btn, busy && styles.disabled]}
          disabled={busy}
          onPress={() => void handleAdd()}
        >
          <Text style={styles.btnText}>{busy ? 'Saving…' : '+ Add Note'}</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Pending ({pending.length})</Text>
      {pending.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No pending notes.</Text>
        </View>
      )}
      {pending.map((note) => (
        <NoteRow
          key={note.id}
          note={note}
          onToggle={() => void onToggleNote(note.id)}
          onDelete={() => confirmDelete(note)}
        />
      ))}

      {completed.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Completed ({completed.length})</Text>
          {completed.map((note) => (
            <NoteRow
              key={note.id}
              note={note}
              onToggle={() => void onToggleNote(note.id)}
              onDelete={() => confirmDelete(note)}
            />
          ))}
        </>
      )}
    </ScrollView>
  );
}

function NoteRow({
  note,
  onToggle,
  onDelete,
}: {
  note: ShopNote;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={[styles.noteCard, note.done && styles.noteDone]}>
      <Pressable style={styles.noteBody} onPress={onToggle}>
        <View style={[styles.checkBox, note.done && styles.checkBoxDone]}>
          <Text style={styles.checkMark}>{note.done ? '✓' : ''}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={[styles.noteText, note.done && styles.strike]}>{note.text}</Text>
          <View style={styles.metaRow}>
            {note.urgent && !note.done && (
              <View style={styles.urgentBadge}>
                <Text style={styles.urgentText}>URGENT</Text>
              </View>
            )}
            {note.dueDate ? <Text style={styles.dueText}>Due: {note.dueDate}</Text> : null}
          </View>
        </View>
      </Pressable>
      <Pressable style={styles.delBtn} onPress={onDelete}>
        <Text style={styles.delText}>Delete</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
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
  priorityBtn: { paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, justifyContent: 'center' },
  priorityUrgent: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
  priorityText: { fontSize: 12, fontWeight: '800', color: colors.muted },
  priorityTextUrgent: { color: colors.danger },
  btn: { backgroundColor: colors.brandYellow, paddingVertical: 11, borderRadius: 8, alignItems: 'center' },
  btnText: { color: colors.ink, fontWeight: '900' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  emptyCard: { backgroundColor: colors.surface, padding: 16, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  emptyText: { color: colors.muted, fontSize: 12 },
  noteCard: { backgroundColor: colors.surface, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteDone: { opacity: 0.6 },
  noteBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkBox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  checkBoxDone: { backgroundColor: colors.success, borderColor: colors.success },
  checkMark: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
  noteText: { fontSize: 14, fontWeight: '700', color: colors.ink },
  strike: { textDecorationLine: 'line-through', color: colors.muted },
  metaRow: { flexDirection: 'row', gap: 6, marginTop: 4, alignItems: 'center' },
  urgentBadge: { backgroundColor: colors.dangerSoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  urgentText: { color: colors.danger, fontSize: 10, fontWeight: '900' },
  dueText: { fontSize: 11, color: colors.muted },
  delBtn: { backgroundColor: colors.dangerSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  delText: { color: colors.danger, fontSize: 11, fontWeight: '800' },
  disabled: { opacity: 0.45 },
});
