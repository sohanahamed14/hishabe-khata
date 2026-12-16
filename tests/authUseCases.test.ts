// Pure unit tests for Auth Application Use Cases — plain Node.js, no React, no Android.
// Run: npm test

import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuthUseCases } from '../src/application/authUseCases.ts';
import type { AuthUser } from '../src/domain/auth.ts';
import {
  InMemoryAuthGateway,
  InMemoryPendingEmailStore,
} from '../src/infrastructure/auth/inMemoryAuthGateway.ts';

function setup() {
  const gateway = new InMemoryAuthGateway();
  const pendingEmailStore = new InMemoryPendingEmailStore();
  return {
    gateway,
    pendingEmailStore,
    auth: createAuthUseCases(gateway, pendingEmailStore),
  };
}

test('signUp creates user, trims/lowercases email, notifies subscriber, and validates rules', async () => {
  const { auth } = setup();
  const seen: (AuthUser | null)[] = [];
  const unsub = auth.subscribe((u) => seen.push(u));

  const user = await auth.signUp('  Sohan@Shop.COM ', 'secret123', 'secret123');
  assert.equal(user.email, 'sohan@shop.com');
  assert.equal(seen[seen.length - 1]?.email, 'sohan@shop.com');
  unsub();

  await assert.rejects(
    () => auth.signUp('a@b.com', '12345', '12345'),
    /at least 6 characters/
  );
  await assert.rejects(
    () => auth.signUp('a@b.com', 'secret123', 'different'),
    /Passwords do not match/
  );
  await assert.rejects(
    () => auth.signUp('sohan@shop.com', 'secret123', 'secret123'),
    /already exists/
  );
});

test('signIn succeeds with valid credentials and rejects wrong password or bad email', async () => {
  const { auth } = setup();
  await auth.signUp('owner@khata.bd', 'pass1234', 'pass1234');
  await auth.signOut();

  const loggedIn = await auth.signIn('OWNER@KHATA.BD', 'pass1234');
  assert.equal(loggedIn.email, 'owner@khata.bd');

  await assert.rejects(
    () => auth.signIn('owner@khata.bd', 'wrong'),
    /Incorrect email or password/
  );
  await assert.rejects(
    () => auth.signIn('not-an-email', 'pass1234'),
    /valid email/
  );
});

test('resetPassword validates email and succeeds for registered account', async () => {
  const { auth } = setup();
  await auth.signUp('owner@khata.bd', 'pass1234', 'pass1234');

  await auth.resetPassword(' OWNER@KHATA.BD ');
  await assert.rejects(() => auth.resetPassword('bad-email'), /valid email/);
  await assert.rejects(
    () => auth.resetPassword('unknown@khata.bd'),
    /No account found/
  );
});

test('passwordless email link stores pending email, signs in once, and clears pending email', async () => {
  const { auth, pendingEmailStore } = setup();

  const res = await auth.sendEmailLink(' Sohan@Shop.com ', 'hishabekhata://auth/email-link');
  assert.ok(res.demoLink);
  assert.equal(await pendingEmailStore.get(), 'sohan@shop.com');
  assert.equal(auth.isEmailSignInLink(res.demoLink), true);

  const user = await auth.completeEmailLink(res.demoLink);
  assert.equal(user.email, 'sohan@shop.com');
  assert.equal(await pendingEmailStore.get(), null);

  await assert.rejects(
    () => auth.completeEmailLink(res.demoLink!, 'sohan@shop.com'),
    /Invalid or expired/
  );
  await assert.rejects(
    () => auth.completeEmailLink('https://example.com/not-a-link'),
    /Paste a valid sign-in link/
  );
});

test('completeEmailLink works with emailOverride when pendingEmailStore is empty', async () => {
  const { auth, pendingEmailStore } = setup();
  const res = await auth.sendEmailLink('other@device.com', 'hishabekhata://auth/email-link');
  await pendingEmailStore.clear();

  await assert.rejects(
    () => auth.completeEmailLink(res.demoLink!),
    /Enter the email address/
  );

  const user = await auth.completeEmailLink(res.demoLink!, ' OTHER@DEVICE.COM ');
  assert.equal(user.email, 'other@device.com');
});

test('signOut clears current user and pending email', async () => {
  const { auth, pendingEmailStore } = setup();
  let latest: AuthUser | null = null;
  const unsub = auth.subscribe((u) => {
    latest = u;
  });

  await auth.signUp('owner@khata.bd', 'pass1234', 'pass1234');
  await auth.sendEmailLink('owner@khata.bd', 'hishabekhata://auth/email-link');
  assert.ok(latest);
  assert.equal(await pendingEmailStore.get(), 'owner@khata.bd');

  await auth.signOut();
  assert.equal(latest, null);
  assert.equal(await pendingEmailStore.get(), null);
  unsub();
});
