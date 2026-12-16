// LAYER 4: PRESENTATION — Opens the phone's own Dialer / SMS app. No server or API involved.

import { Linking } from 'react-native';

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
  if (!cleanPhone(phone)) {
    onError('No phone number saved for this contact.');
    return Promise.resolve();
  }
  return open(`tel:${cleanPhone(phone)}`, 'Cannot open the phone dialer.', onError);
}

export function openSms(phone: string, body: string, onError: (message: string) => void) {
  if (!cleanPhone(phone)) {
    onError('No phone number saved for this contact.');
    return Promise.resolve();
  }
  return open(
    `sms:${cleanPhone(phone)}?body=${encodeURIComponent(body)}`,
    'Cannot open the SMS app.',
    onError
  );
}
