import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { decodeBase64, encodeBytes, encodeText, inspect, looksLikeBase64, mimeForName, normalizeInput, sniffExtension, toDataUri, toHexDump } from '../src/codec';
import { validateLicense } from '../src/license';

test('encodes ASCII like btoa', () => {
  assert.equal(encodeText('hello'), 'aGVsbG8=');
  assert.equal(encodeText(''), '');
  assert.equal(encodeText('Man'), 'TWFu');
});

test('encodes UTF-8 text (emoji, accents)', () => {
  assert.equal(encodeText('héllo 🌲'), Buffer.from('héllo 🌲', 'utf8').toString('base64'));
  const r = decodeBase64(encodeText('héllo 🌲'));
  assert.equal(r.text, 'héllo 🌲');
});

test('url-safe and no padding', () => {
  const src = '\xff\xee\xdd??>>';
  const std = encodeText(src);
  const url = encodeText(src, { urlSafe: true });
  assert.ok(!/[+/]/.test(url));
  assert.equal(decodeBase64(url).text, src);
  assert.ok(!encodeText('hello', { padding: false }).endsWith('='));
  assert.equal(decodeBase64(encodeText('hello', { padding: false })).text, 'hello');
  assert.ok(std.length > 0);
});

test('wraps at column width', () => {
  const out = encodeText('a'.repeat(200), { wrap: 76 });
  const lines = out.split('\n');
  assert.equal(lines[0].length, 76);
  assert.equal(decodeBase64(out).text, 'a'.repeat(200));
});

test('decodes with whitespace, quotes and data URI prefix', () => {
  assert.equal(decodeBase64('aGVs\nbG8=').text, 'hello');
  assert.equal(decodeBase64('"aGVsbG8="').text, 'hello');
  assert.equal(decodeBase64('data:text/plain;base64,aGVsbG8=').text, 'hello');
  assert.equal(normalizeInput('  aGVsbG8%3D '), 'aGVsbG8=');
});

test('rejects invalid input with a clear error', () => {
  assert.equal(decodeBase64('').ok, false);
  assert.match(decodeBase64('abc$def').error || '', /unexpected character/);
  assert.match(decodeBase64('abcde').error || '', /length/);
  assert.equal(decodeBase64('a+b-_c').ok, false);
});

test('binary results are flagged, not mangled', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1, 2]);
  const r = decodeBase64(encodeBytes(png));
  assert.ok(r.ok);
  assert.equal(r.text, undefined);
  assert.deepEqual([...r.bytes], [...png]);
  assert.equal(sniffExtension(r.bytes), 'png');
  assert.match(toHexDump(png), /^00000000  89 50 4e 47/);
});

test('looksLikeBase64', () => {
  assert.equal(looksLikeBase64('aGVsbG8gd29ybGQ='), true);
  assert.equal(looksLikeBase64('not base64!'), false);
});

test('data URI and mime', () => {
  assert.equal(mimeForName('logo.PNG'), 'image/png');
  assert.equal(mimeForName('x.unknown'), 'application/octet-stream');
  assert.equal(toDataUri(Buffer.from('hello'), 'text/plain'), 'data:text/plain;base64,aGVsbG8=');
});

test('inspect reports alphabet, padding and size', () => {
  const i = inspect('aGVsbG8');
  assert.equal(i.valid, true);
  assert.equal(i.padded, false);
  assert.equal(i.decodedBytes, 5);
  assert.equal(inspect('-_8=').alphabet, 'URL-safe (- _)');
});

test('license format check matches the WBS pattern', () => {
  assert.equal(validateLicense('ABCD1234-ABCD1234-ABCD1234-ABCD1234'), true);
  assert.equal(validateLicense(' abcd1234-abcd1234-abcd1234-abcd1234 '), true);
  assert.equal(validateLicense('nope'), false);
  assert.equal(validateLicense(''), false);
});
