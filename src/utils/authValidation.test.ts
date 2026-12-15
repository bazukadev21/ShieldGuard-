import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getProviderDisplayMeta,
  isValidAuthEmail,
  mapFirebaseAuthErrorToSpanish,
  PROTECTED_FEATURE_LABELS,
  validateDisplayNameDraft,
  validateEmailPasswordDraft,
} from './authValidation';

test('isValidAuthEmail validates standard email addresses cleanly', () => {
  assert.equal(isValidAuthEmail('usuario@forgestudio.com'), true);
  assert.equal(isValidAuthEmail('  admin@shieldguard.ai '), true);
  assert.equal(isValidAuthEmail('sin-arroba.com'), false);
  assert.equal(isValidAuthEmail('usuario@'), false);
});

test('validateEmailPasswordDraft enforces email, password length, and signup confirmation', () => {
  assert.equal(
    validateEmailPasswordDraft({
      mode: 'login',
      email: 'bad-email',
      password: 'secret123',
    }).valid,
    false,
  );

  assert.equal(
    validateEmailPasswordDraft({
      mode: 'login',
      email: 'user@example.com',
      password: '123',
    }).valid,
    false,
  );

  assert.equal(
    validateEmailPasswordDraft({
      mode: 'signup',
      email: 'user@example.com',
      password: 'password123',
      confirmPassword: 'different123',
    }).valid,
    false,
  );

  assert.equal(
    validateEmailPasswordDraft({
      mode: 'signup',
      email: 'user@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    }).valid,
    true,
  );

  assert.equal(
    validateEmailPasswordDraft({
      mode: 'reset',
      email: 'user@example.com',
    }).valid,
    true,
  );
});

test('validateDisplayNameDraft and getProviderDisplayMeta validate profile alias and provider metadata', () => {
  assert.equal(validateDisplayNameDraft('A').valid, false);
  assert.equal(validateDisplayNameDraft('  Carlos   Pérez  ').value, 'Carlos Pérez');
  assert.equal(validateDisplayNameDraft('  Carlos   Pérez  ').valid, true);
  assert.equal(validateDisplayNameDraft('X'.repeat(121)).valid, false);

  const msMeta = getProviderDisplayMeta('microsoft.com');
  assert.equal(msMeta.isMicrosoft, true);
  assert.ok(msMeta.shortLabel.includes('Microsoft'));
  assert.equal(getProviderDisplayMeta('password').shortLabel, 'Correo y contraseña');
  assert.equal(getProviderDisplayMeta(null).shortLabel, 'Invitado Local');
});

test('mapFirebaseAuthErrorToSpanish translates Firebase codes into clear Spanish messages', () => {
  assert.ok(mapFirebaseAuthErrorToSpanish('auth/invalid-credential').includes('incorrectos'));
  assert.ok(mapFirebaseAuthErrorToSpanish('auth/email-already-in-use').includes('Ya existe'));
  assert.ok(
    mapFirebaseAuthErrorToSpanish('auth/popup-closed-by-user', 'Microsoft').includes('Microsoft'),
  );
  assert.ok(
    mapFirebaseAuthErrorToSpanish('auth/user-cancelled', 'Microsoft').includes('canceló'),
  );
  assert.ok(
    mapFirebaseAuthErrorToSpanish('auth/operation-not-allowed', 'Microsoft').includes('Client ID'),
  );
  assert.ok(
    mapFirebaseAuthErrorToSpanish('auth/operation-not-supported-in-this-environment').includes('HTTP'),
  );
  assert.ok(mapFirebaseAuthErrorToSpanish('auth/unauthorized-domain').includes('autorizado'));
  assert.ok(mapFirebaseAuthErrorToSpanish('auth/cancelled-popup-request').includes('canceló'));
  assert.equal(PROTECTED_FEATURE_LABELS.assistant, 'ShieldBot AI');
});
