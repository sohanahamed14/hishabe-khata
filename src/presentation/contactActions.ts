// LAYER 4: PRESENTATION — Opens the phone's own Dialer / SMS / WhatsApp / Share sheet.

import { Alert, Linking, Platform, Share } from 'react-native';

function cleanPhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

async function open(url: string, failMessage: string, onError: (message: string) => void) {
  try {
    await Linking.openURL(url);
  } catch {
    onError(failMessage);
  }
}

export function openCall(phone: string, onError: (message: string) => void) {
  const cleaned = cleanPhone(phone);
  if (!cleaned) {
    onError('No phone number saved for this contact.');
    return Promise.resolve();
  }
  return open(`tel:${cleaned}`, 'Cannot open the phone dialer.', onError);
}

export function openSms(phone: string, body: string, onError: (message: string) => void) {
  const cleaned = cleanPhone(phone);
  if (!cleaned) {
    onError('No phone number saved for this contact.');
    return Promise.resolve();
  }
  const sep = Platform.OS === 'ios' ? '&' : '?';
  return open(
    `sms:${cleaned}${sep}body=${encodeURIComponent(body)}`,
    'Cannot open the SMS app.',
    onError
  );
}

export function openWhatsApp(phone: string, body: string, onError: (message: string) => void) {
  let digits = cleanPhone(phone).replace(/^\+/, '').replace(/^00/, '');
  if (!digits) {
    onError('No phone number saved for this contact.');
    return Promise.resolve();
  }
  // Bangladesh local 11-digit mobile numbers (01XXXXXXXXX) -> 8801XXXXXXXXX
  if (digits.length === 11 && digits.startsWith('01')) {
    digits = `88${digits}`;
  }
  return open(
    `https://wa.me/${digits}?text=${encodeURIComponent(body)}`,
    'Cannot open WhatsApp.',
    onError
  );
}

export async function shareText(
  message: string,
  onError?: (message: string) => void,
  title?: string
): Promise<void> {
  try {
    await Share.share(title ? { title, message } : { message });
  } catch {
    onError?.('Could not open the share sheet.');
  }
}

export function parseNumberInput(raw: string): number {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return NaN;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : NaN;
}

// Cross-platform confirmation dialog (Alert.alert is a no-op on React Native Web).
export function confirmAction(
  title: string,
  message: string,
  onConfirm: () => unknown,
  options?: { confirmLabel?: string; cancelLabel?: string; destructive?: boolean }
): void {
  const confirmLabel = options?.confirmLabel ?? 'Confirm';
  const cancelLabel = options?.cancelLabel ?? 'Cancel';
  if (Platform.OS === 'web') {
    const fn = (globalThis as { confirm?: (msg: string) => boolean }).confirm;
    if (typeof fn !== 'function' || fn(`${title}\n\n${message}`)) {
      void onConfirm();
    }
    return;
  }
  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    {
      text: confirmLabel,
      style: options?.destructive ? 'destructive' : 'default',
      onPress: () => void onConfirm(),
    },
  ]);
}
