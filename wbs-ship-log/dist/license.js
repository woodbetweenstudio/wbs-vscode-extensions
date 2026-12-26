"use strict";
// Offline format check for a Gumroad license key (same pattern as the other
// Wood Between Studio extensions). The extension never phones home and does not
// ship a signing secret. Gumroad issues keys like XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX.
// A well-formed key unlocks the Pro commands that already ship in this extension.
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeKey = normalizeKey;
exports.validateLicense = validateLicense;
const GUMROAD_KEY = /^[A-Z0-9]{8}-[A-Z0-9]{8}-[A-Z0-9]{8}-[A-Z0-9]{8}$/;
function normalizeKey(key) {
    if (!key || typeof key !== 'string')
        return '';
    return key.trim().toUpperCase();
}
function validateLicense(key, _product) {
    return GUMROAD_KEY.test(normalizeKey(key));
}
