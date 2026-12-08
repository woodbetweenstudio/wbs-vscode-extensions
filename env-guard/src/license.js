'use strict';

// Offline format check for a Gumroad license key.
// The extension never phones home and does not ship a signing secret
// (a secret inside a public .vsix would not actually be secret).
// Gumroad issues keys like XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX.
// A well-formed key unlocks the Pro commands that already ship in this
// extension. This is an honest format check, not remote verification.

const GUMROAD_KEY = /^[A-Z0-9]{8}-[A-Z0-9]{8}-[A-Z0-9]{8}-[A-Z0-9]{8}$/;

function normalizeKey(key) {
  if (!key || typeof key !== 'string') {
    return '';
  }
  return key.trim().toUpperCase();
}

function validateLicense(key, _product) {
  return GUMROAD_KEY.test(normalizeKey(key));
}

module.exports = { validateLicense };
