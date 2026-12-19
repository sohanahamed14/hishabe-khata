import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { AddNoteInput } from '../../application/useCases';
import type { ShopNote } from '../../domain/types';
import { Badge, Button, Card, EmptyState, Input, SectionHeader } from '../components/ui';
import { confirmAction } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { colors, radius } from '../theme';

interface Props {
  lang: Lang;
  notes: ShopNote[];
  busy?: boolean;
  onAddNote: (input: AddNoteInput) => Promise<boolean>;
  onToggleNote: (noteId: string) => Promise<boolean>;
  onDeleteNote: (noteId: string) => Promise<boolean>;
}

export function NotesScreen({
  lang,
  notes,
  busy = false,
  onAddNote,
  onToggleNote,
  onDeleteNote,
}: Props) {
  const t = copy[lang];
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
    confirmAction('Delete Note?', note.text, () => onDeleteNote(note.id), {
      confirmLabel: t.delete,
      cancelLabel: t.cancel,
      destructive: true,
    });
  };

  const pending = notes.filter((n) => !n.done);
  const completed = notes.filter((n) => n.done);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <SectionHeader title={t.notesTitle} count={pending.length} />

      <Card>
        <Input placeholder="Write a task or reminder…" value={text} onChangeText={setText} />
        <View style={styles.row}>
          <Input
            style={styles.flex}
            placeholder="Due Date YYYY-MM-DD (opt)"
            value={dueDate}
            onChangeText={setDueDate}
          />
          <Pressable
            style={[styles.priorityBtn, urgent && styles.priorityUrgent]}
            onPress={() => setUrgent((u) => !u)}
          >
            <Text style={[styles.priorityText, urgent && styles.priorityTextUrgent]}>
              {urgent ? t.urgent.toUpperCase() : 'Normal'}
            </Text>
          </Pressable>
        </View>
        <Button
          label={busy ? t.loading : '+ Add Note'}
          disabled={busy}
          onPress={() => void handleAdd()}
        />
      </Card>

      <SectionHeader title="Pending" count={pending.length} />
      {pending.length === 0 ? (
        <EmptyState icon="📝" title="No pending notes" subtitle="Add shop reminders or tasks above." />
      ) : (
        pending.map((note) => (
          <NoteRow
            key={note.id}
            note={note}
            deleteLabel={t.delete}
            urgentLabel={t.urgent.toUpperCase()}
            onToggle={() => void onToggleNote(note.id)}
            onDelete={() => confirmDelete(note)}
          />
        ))
      )}

      {completed.length > 0 && (
        <>
          <SectionHeader title="Completed" count={completed.length} />
          {completed.map((note) => (
            <NoteRow
              key={note.id}
              note={note}
              deleteLabel={t.delete}
              urgentLabel={t.urgent.toUpperCase()}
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
  deleteLabel,
  urgentLabel,
  onToggle,
  onDelete,
}: {
  note: ShopNote;
  deleteLabel: string;
  urgentLabel: string;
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
          {(note.urgent && !note.done) || note.dueDate ? (
            <View style={styles.metaRow}>
              {note.urgent && !note.done && <Badge label={urgentLabel} tone="danger" />}
              {note.dueDate ? <Text style={styles.dueText}>Due: {note.dueDate}</Text> : null}
            </View>
          ) : null}
        </View>
      </Pressable>
      <Button label={deleteLabel} tone="danger" compact onPress={onDelete} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10, paddingBottom: 24 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  priorityBtn: {
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
    justifyContent: 'center',
  },
  priorityUrgent: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
  priorityText: { fontSize: 12, fontWeight: '800', color: colors.muted },
  priorityTextUrgent: { color: colors.danger },
  noteCard: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noteDone: { opacity: 0.65 },
  noteBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxDone: { backgroundColor: colors.success, borderColor: colors.success },
  checkMark: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
  noteText: { fontSize: 14, fontWeight: '700', color: colors.ink },
  strike: { textDecorationLine: 'line-through', color: colors.muted },
  metaRow: { flexDirection: 'row', gap: 6, marginTop: 4, alignItems: 'center' },
  dueText: { fontSize: 11, color: colors.muted },
});
