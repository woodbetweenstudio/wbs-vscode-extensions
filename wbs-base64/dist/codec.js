"use strict";
// Pure Base64 helpers. No vscode dependency, so they are unit-tested with node:test.
// Everything runs locally; nothing is sent anywhere.
Object.defineProperty(exports, "__esModule", { value: true });
exports.encodeBytes = encodeBytes;
exports.encodeText = encodeText;
exports.normalizeInput = normalizeInput;
exports.decodeBase64 = decodeBase64;
exports.looksLikeBase64 = looksLikeBase64;
exports.toHexDump = toHexDump;
exports.mimeForName = mimeForName;
exports.toDataUri = toDataUri;
exports.sniffExtension = sniffExtension;
exports.inspect = inspect;
const STD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function encodeBytes(bytes, opts = {}) {
    let out = Buffer.from(bytes).toString('base64');
    if (opts.urlSafe)
        out = out.replace(/\+/g, '-').replace(/\//g, '_');
    if (opts.padding === false)
        out = out.replace(/=+$/, '');
    if (opts.wrap && opts.wrap > 0) {
        const lines = [];
        for (let i = 0; i < out.length; i += opts.wrap)
            lines.push(out.slice(i, i + opts.wrap));
        out = lines.join('\n');
    }
    return out;
}
function encodeText(text, opts = {}) {
    return encodeBytes(Buffer.from(text, 'utf8'), opts);
}
/** Remove whitespace, data-URI prefixes, surrounding quotes and percent-encoded padding. */
function normalizeInput(input) {
    let s = input.trim();
    const m = /^data:[^,]*,/.exec(s);
    if (m && /;base64/i.test(m[0]))
        s = s.slice(m[0].length);
    if (s.length >= 2 && ((s[0] === '"' && s.endsWith('"')) || (s[0] === "'" && s.endsWith("'")) || (s[0] === '`' && s.endsWith('`')))) {
        s = s.slice(1, -1);
    }
    s = s.replace(/%3D/gi, '=').replace(/%2B/gi, '+').replace(/%2F/gi, '/');
    return s.replace(/\s+/g, '');
}
function decodeBase64(input) {
    const raw = normalizeInput(input);
    const urlSafe = /[-_]/.test(raw);
    if (!raw)
        return { ok: false, bytes: new Uint8Array(), error: 'Nothing to decode.', urlSafe };
    const body = raw.replace(/=+$/, '');
    const bad = [...body].find((c) => !STD.includes(c) && c !== '-' && c !== '_');
    if (bad !== undefined) {
        return { ok: false, bytes: new Uint8Array(), error: `Not valid Base64: unexpected character ${JSON.stringify(bad)}.`, urlSafe };
    }
    if (/[+\/]/.test(body) && urlSafe) {
        return { ok: false, bytes: new Uint8Array(), error: 'Mixes the standard (+ /) and URL-safe (- _) alphabets.', urlSafe };
    }
    if (body.length % 4 === 1) {
        return { ok: false, bytes: new Uint8Array(), error: 'Not valid Base64: the length is off by one character.', urlSafe };
    }
    const std = body.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = new Uint8Array(Buffer.from(std, 'base64'));
    // Round-trip check catches non-canonical trailing bits.
    const back = Buffer.from(bytes).toString('base64').replace(/=+$/, '');
    if (back !== std) {
        return { ok: false, bytes: new Uint8Array(), error: 'Not valid Base64: trailing bits are inconsistent.', urlSafe };
    }
    let text;
    try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        if (/[\u0000-\u0008\u000E-\u001F]/.test(text))
            text = undefined; // binary control bytes
    }
    catch {
        text = undefined;
    }
    return { ok: true, bytes, text, urlSafe };
}
function looksLikeBase64(input) {
    const s = normalizeInput(input);
    if (s.length < 4)
        return false;
    const r = decodeBase64(s);
    return r.ok && r.text !== undefined;
}
function toHexDump(bytes, width = 16) {
    const lines = [];
    for (let i = 0; i < bytes.length; i += width) {
        const chunk = bytes.slice(i, i + width);
        const hex = [...chunk].map((b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(width * 3 - 1, ' ');
        const ascii = [...chunk].map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.')).join('');
        lines.push(`${i.toString(16).padStart(8, '0')}  ${hex}  |${ascii}|`);
    }
    return lines.join('\n') + (lines.length ? '\n' : '');
}
const MIME = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
    ico: 'image/x-icon', bmp: 'image/bmp', avif: 'image/avif', pdf: 'application/pdf', woff: 'font/woff', woff2: 'font/woff2',
    ttf: 'font/ttf', otf: 'font/otf', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm',
    json: 'application/json', txt: 'text/plain', css: 'text/css', js: 'text/javascript', html: 'text/html', xml: 'application/xml',
    zip: 'application/zip', wasm: 'application/wasm',
};
function mimeForName(name) {
    const ext = name.toLowerCase().split('.').pop() || '';
    return MIME[ext] || 'application/octet-stream';
}
function toDataUri(bytes, mime) {
    return `data:${mime};base64,${encodeBytes(bytes)}`;
}
/** Guess a file extension from decoded magic bytes (for Pro "decode to file"). */
function sniffExtension(bytes) {
    const b = bytes;
    const starts = (...sig) => sig.every((v, i) => b[i] === v);
    if (starts(0x89, 0x50, 0x4e, 0x47))
        return 'png';
    if (starts(0xff, 0xd8, 0xff))
        return 'jpg';
    if (starts(0x47, 0x49, 0x46, 0x38))
        return 'gif';
    if (starts(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45)
        return 'webp';
    if (starts(0x25, 0x50, 0x44, 0x46))
        return 'pdf';
    if (starts(0x50, 0x4b, 0x03, 0x04))
        return 'zip';
    if (starts(0x00, 0x00, 0x01, 0x00))
        return 'ico';
    if (starts(0x77, 0x4f, 0x46, 0x32))
        return 'woff2';
    return 'bin';
}
function inspect(input) {
    const s = normalizeInput(input);
    const r = decodeBase64(input);
    return {
        inputChars: s.length,
        decodedBytes: r.ok ? r.bytes.length : 0,
        valid: r.ok,
        alphabet: r.urlSafe ? 'URL-safe (- _)' : 'standard (+ /)',
        padded: /=\s*$/.test(input.trim().replace(/["'`]$/, '')),
        utf8Text: r.ok && r.text !== undefined,
        detectedType: r.ok ? sniffExtension(r.bytes) : '-',
        error: r.error,
    };
}
