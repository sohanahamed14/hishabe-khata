import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { AddContactInput, UpdateContactInput } from '../../application/useCases';
import {
  buildPartyLedger,
  buildPartyStatementText,
  formatDate,
  formatTaka,
} from '../../domain/calculations';
import type { Contact, ContactType, KhataSnapshot, StaffRole } from '../../domain/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadMoreButton,
  SearchBar,
  SectionHeader,
  SegmentedControl,
  SheetModal,
} from '../components/ui';
import { confirmAction, openCall, openWhatsApp, parseNumberInput, shareText } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { radius, tabularNums, useThemedStyles, type Palette } from '../theme';

const PAGE_SIZE = 25;

interface Props {
  lang: Lang;
  snapshot: KhataSnapshot;
  activeRole?: StaffRole;
  busy?: boolean;
  onAddContact: (input: AddContactInput) => Promise<boolean>;
  onUpdateContact: (input: UpdateContactInput) => Promise<boolean>;
  onDeleteContact: (contactId: string) => Promise<boolean>;
  onError: (message: string) => void;
}

const createStyles = (c: Palette) => ({
  container: { padding: 14, gap: 10, paddingBottom: 108 },
  flex: { flex: 1 },
  topRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: 8 },
  nameRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, flexWrap: 'wrap' as const },
  sideCol: { gap: 6, minWidth: 68 },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 14, fontWeight: '800' as const, color: c.ink },
  meta: { fontSize: 12, color: c.muted },
  ledgerLink: { fontSize: 11, fontWeight: '800' as const, color: c.blue, marginTop: 2 },
  callBtn: { backgroundColor: c.successSoft, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.sm, alignItems: 'center' as const },
  callText: { color: c.success, fontWeight: '800' as const, fontSize: 12 },
  ledgerBox: { borderTopWidth: 1, borderTopColor: c.border, paddingTop: 10, gap: 8 },
  ledgerTitle: { fontSize: 13, fontWeight: '800' as const, color: c.ink },
  ledgerRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 8 },
  ledgerLabel: { fontSize: 12, fontWeight: '700' as const, color: c.ink },
  ledgerAmt: { fontSize: 12, fontWeight: '800' as const, color: c.ink, ...tabularNums },
  actionRow: { flexDirection: 'row' as const, gap: 8, marginTop: 4, alignItems: 'center' as const },
  waBtn: { flex: 2, backgroundColor: c.successSoft, borderWidth: 1, borderColor: c.success, paddingVertical: 9, borderRadius: radius.sm, alignItems: 'center' as const },
  waText: { color: c.success, fontWeight: '900' as const, fontSize: 12 },
  shareFlex: { flex: 1 },
});

export function ContactScreen({
  lang,
  snapshot,
  activeRole = 'owner',
  busy = false,
  onAddContact,
  onUpdateContact,
  onDeleteContact,
  onError,
}: Props) {
  const t = copy[lang];
  const styles = useThemedStyles(createStyles);
  const isSalesOnly = activeRole === 'sales';
  const [filter, setFilter] = useState<ContactType>('customer');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [editing, setEditing] = useState<Contact | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editLimit, setEditLimit] = useState('');

  const dueMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of snapshot.dues) {
      const key = `${d.type}:${d.partyName.trim().toLowerCase()}`;
      map.set(key, (map.get(key) ?? 0) + d.amount);
    }
    return map;
  }, [snapshot.dues]);

  const { ofType, filtered } = useMemo(() => {
    const byType = snapshot.contacts.filter((ct) => ct.type === filter);
    const q = query.trim().toLowerCase();
    const list = q
      ? byType.filter(
          (ct) =>
            ct.name.toLowerCase().includes(q) ||
            ct.phone.toLowerCase().includes(q) ||
            (ct.address ?? '').toLowerCase().includes(q)
        )
      : byType;
    return { ofType: byType, filtered: list };
  }, [snapshot.contacts, filter, query]);

  const shown = filtered.slice(0, visibleCount);

  const dueOf = (contact: Contact) =>
    dueMap.get(`${contact.type}:${contact.name.trim().toLowerCase()}`) ?? 0;

  const handleAdd = async () => {
    let parsedLimit: number | undefined;
    if (filter === 'customer' && creditLimit.trim() !== '') {
      const n = parseNumberInput(creditLimit);
      if (!Number.isFinite(n) || n < 0) {
        onError('Enter a valid non-negative credit limit.');
        return;
      }
      parsedLimit = n;
    }
    const ok = await onAddContact({ name, phone, type: filter, address, creditLimit: parsedLimit });
    if (ok) {
      setName('');
      setPhone('');
      setAddress('');
      setCreditLimit('');
      setShowAdd(false);
    }
  };

  const openEdit = (contact: Contact) => {
    setEditing(contact);
    setEditName(contact.name);
    setEditPhone(contact.phone);
    setEditAddress(contact.address ?? '');
    setEditLimit(contact.creditLimit ? String(contact.creditLimit) : '');
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    let parsedLimit: number | undefined;
    if (editing.type === 'customer') {
      if (editLimit.trim() === '') {
        parsedLimit = 0;
      } else {
        const n = parseNumberInput(editLimit);
        if (!Number.isFinite(n) || n < 0) {
          onError('Enter a valid non-negative credit limit.');
          return;
        }
        parsedLimit = n;
      }
    }
    const ok = await onUpdateContact({
      id: editing.id,
      name: editName,
      phone: editPhone,
      address: editAddress,
      creditLimit: parsedLimit,
    });
    if (ok) setEditing(null);
  };

  const confirmDelete = (contact: Contact, due: number) => {
    confirmAction(
      'Delete Contact?',
      due > 0
        ? `Remove ${contact.name} from Contacts? Their pending due balance (${formatTaka(due)}) will remain safely in Due Book.`
        : `Remove ${contact.name} from Contacts?`,
      () => {
        void onDeleteContact(contact.id);
        setEditing(null);
        if (expandedId === contact.id) setExpandedId(null);
      },
      { confirmLabel: t.delete, cancelLabel: t.cancel, destructive: true }
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <SectionHeader
        title={t.contactsTitle}
        count={ofType.length}
        action={
          <Button
            label={showAdd ? t.close : `+ Add ${filter === 'customer' ? 'Customer' : 'Supplier'}`}
            tone={showAdd ? 'soft' : 'primary'}
            compact
            onPress={() => setShowAdd((prev) => !prev)}
          />
        }
      />

      <SegmentedControl
        value={filter}
        onChange={(next) => {
          setFilter(next);
          setExpandedId(null);
          setEditing(null);
          setVisibleCount(PAGE_SIZE);
        }}
        options={[
          { key: 'customer', label: t.customers },
          { key: 'supplier', label: t.suppliers },
        ]}
      />

      {showAdd && (
        <Card>
          <Input placeholder={`New ${filter} name`} value={name} onChangeText={setName} />
          <Input
            placeholder="Phone (017xx-xxxxxx)"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
          <Input placeholder="Address (optional)" value={address} onChangeText={setAddress} />
          {filter === 'customer' && (
            <Input
              placeholder={t.creditLimit}
              keyboardType="numeric"
              value={creditLimit}
              onChangeText={setCreditLimit}
            />
          )}
          <Button
            label={busy ? t.loading : `+ Save ${filter === 'customer' ? 'Customer' : 'Supplier'}`}
            disabled={busy}
            onPress={() => void handleAdd()}
          />
        </Card>
      )}

      {ofType.length > 4 && (
        <SearchBar
          value={query}
          onChangeText={(txt) => {
            setQuery(txt);
            setVisibleCount(PAGE_SIZE);
          }}
          placeholder="Search name, phone, or address…"
        />
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon="📇"
          title={`No ${filter}s found`}
          subtitle={query ? 'Try a different search.' : 'Tap + Add to save your first contact.'}
        />
      ) : (
        shown.map((contact) => {
          const due = dueOf(contact);
          const overLimit =
            contact.type === 'customer' && Boolean(contact.creditLimit && due > contact.creditLimit);
          const expanded = expandedId === contact.id;
          const ledger = expanded ? buildPartyLedger(snapshot, contact.name, contact.type) : null;
          const statementText = expanded
            ? buildPartyStatementText(snapshot, contact.name, contact.type, lang)
            : '';

          return (
            <Card key={contact.id}>
              <View style={styles.topRow}>
                <Pressable
                  style={styles.info}
                  onPress={() => setExpandedId(expanded ? null : contact.id)}
                >
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {contact.name}
                    </Text>
                    {due > 0 && (
                      <Badge
                        label={`Due ${formatTaka(due)}`}
                        tone={overLimit ? 'danger' : 'warning'}
                      />
                    )}
                    {overLimit && <Badge label={t.overLimit} tone="danger" />}
                  </View>
                  <Text style={styles.meta} numberOfLines={1}>
                    {contact.phone}
                    {contact.address ? ` • ${contact.address}` : ''}
                    {contact.creditLimit ? ` • Limit ${formatTaka(contact.creditLimit)}` : ''}
                  </Text>
                  <Text style={styles.ledgerLink}>
                    {expanded ? 'Hide Ledger ▲' : 'View Ledger Statement ▼'}
                  </Text>
                </Pressable>
                <View style={styles.sideCol}>
                  <Pressable
                    style={styles.callBtn}
                    onPress={() => void openCall(contact.phone, onError)}
                  >
                    <Text style={styles.callText}>Call</Text>
                  </Pressable>
                  <Button label={t.edit} tone="soft" compact onPress={() => openEdit(contact)} />
                </View>
              </View>

              {expanded && ledger && (
                <View style={styles.ledgerBox}>
                  <Text style={styles.ledgerTitle}>
                    Transaction History ({ledger.entries.length})
                  </Text>
                  {ledger.entries.length === 0 ? (
                    <Text style={styles.meta}>No transactions recorded yet.</Text>
                  ) : (
                    ledger.entries.slice(0, 10).map((entry) => {
                      const bill = contact.type === 'customer' ? entry.debit : entry.credit;
                      const paid = contact.type === 'customer' ? entry.credit : entry.debit;
                      return (
                        <View key={entry.id} style={styles.ledgerRow}>
                          <View style={styles.flex}>
                            <Text style={styles.ledgerLabel} numberOfLines={1}>
                              {entry.label}
                            </Text>
                            <Text style={styles.meta}>{formatDate(entry.date)}</Text>
                          </View>
                          <Text style={styles.ledgerAmt}>
                            {bill > 0 ? `${formatTaka(bill)} ` : ''}
                            {paid > 0 ? `(Cr ${formatTaka(paid)})` : ''}
                          </Text>
                        </View>
                      );
                    })
                  )}

                  <View style={styles.actionRow}>
                    <Pressable
                      style={styles.waBtn}
                      onPress={() => void openWhatsApp(contact.phone, statementText, onError)}
                    >
                      <Text style={styles.waText}>WhatsApp Statement</Text>
                    </Pressable>
                    <Button
                      label="Share"
                      compact
                      onPress={() => void shareText(statementText, onError)}
                      style={styles.shareFlex}
                    />
                  </View>
                </View>
              )}
            </Card>
          );
        })
      )}

      <LoadMoreButton
        shown={shown.length}
        total={filtered.length}
        onPress={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
      />

      <SheetModal
        visible={editing !== null}
        title="Edit Contact"
        onClose={() => setEditing(null)}
      >
        <Input placeholder="Name" value={editName} onChangeText={setEditName} />
        <Input
          placeholder="Phone"
          keyboardType="phone-pad"
          value={editPhone}
          onChangeText={setEditPhone}
        />
        <Input
          placeholder="Address (optional)"
          value={editAddress}
          onChangeText={setEditAddress}
        />
        {editing?.type === 'customer' && (
          <Input
            placeholder={t.creditLimit}
            keyboardType="numeric"
            value={editLimit}
            onChangeText={setEditLimit}
          />
        )}
        <View style={styles.actionRow}>
          <Button
            label={busy ? t.loading : t.save}
            disabled={busy}
            onPress={() => void handleSaveEdit()}
            style={styles.flex}
          />
          {editing && !isSalesOnly && (
            <Button
              label={t.delete}
              tone="danger"
              disabled={busy}
              onPress={() => confirmDelete(editing, dueOf(editing))}
              style={styles.flex}
            />
          )}
        </View>
      </SheetModal>
    </ScrollView>
  );
}
