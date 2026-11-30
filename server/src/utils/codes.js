import crypto from 'node:crypto';
import { config } from '../config.js';

// Unambiguous Crockford-like alphabet (no 0/O, 1/I/L)
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function randomSegment(length) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function computeCheckSegment(payload, secret = config.codeHmacSecret) {
  const digest = crypto.createHmac('sha256', secret).update(payload).digest();
  let check = '';
  for (let i = 0; i < 4; i += 1) {
    check += ALPHABET[digest[i] % ALPHABET.length];
  }
  return check;
}

/**
 * Generate a single tamper-resistant box code: BP-XXXX-XXXX-CCCC
 * where CCCC is a 4-char HMAC signature over the random payload.
 */
export function generateBoxCode(secret = config.codeHmacSecret) {
  const part1 = randomSegment(4);
  const part2 = randomSegment(4);
  const payload = `BP-${part1}-${part2}`;
  const check = computeCheckSegment(payload, secret);
  return `${payload}-${check}`;
}

/**
 * Normalize user input (trim, uppercase).
 */
export function normalizeBoxCode(input) {
  return String(input || '').trim().toUpperCase();
}

/**
 * Verify code format and HMAC signature before database lookup.
 */
export function verifyBoxCodeSignature(rawCode, secret = config.codeHmacSecret) {
  const code = normalizeBoxCode(rawCode);
  const match = /^BP-([2-9A-HJ-KM-NP-Z]{4})-([2-9A-HJ-KM-NP-Z]{4})-([2-9A-HJ-KM-NP-Z]{4})$/.exec(code);
  if (!match) {
    return false;
  }
  const payload = `BP-${match[1]}-${match[2]}`;
  const expected = computeCheckSegment(payload, secret);
  return crypto.timingSafeEqual(Buffer.from(match[3]), Buffer.from(expected));
}

/**
 * Generate a unique fulfillment voucher code for redeemed rewards.
 */
export function generateFulfillmentCode() {
  return `RW-${randomSegment(4)}-${randomSegment(4)}`;
}
