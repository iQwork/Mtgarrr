// Pure Web Crypto & validation helpers compatible with Cloudflare Workers and Node.js 20+

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 100000;

export interface TokenPayload {
  sub: 'admin';
  jti: string;
  exp: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(str.length / 4) * 4, '=');
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return new Uint8Array(digest);
}

export function stripQuotes(value: string | undefined): string {
  return (value || '').trim().replace(/^['"]+|['"]+$/g, '').trim();
}

export function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export async function hashPasswordWeb(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return `pbkdf2$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

export async function verifyPasswordHashWeb(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const saltHex = parts[1];
  const expectedHex = parts[2];
  if (!saltHex || !expectedHex) return false;
  try {
    const salt = hexToBytes(saltHex);
    const expectedBytes = hexToBytes(expectedHex);
    const saltBuf = new Uint8Array(salt.byteLength);
    saltBuf.set(salt);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const derived = new Uint8Array(
      await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBuf,
          iterations: PBKDF2_ITERATIONS,
          hash: 'SHA-256',
        },
        keyMaterial,
        expectedBytes.length * 8,
      ),
    );
    return timingSafeEqualBytes(derived, expectedBytes);
  } catch {
    return false;
  }
}

export async function verifyPlainSecretWeb(candidate: string, expected: string): Promise<boolean> {
  const hashA = await sha256(candidate);
  const hashB = await sha256(expected);
  return timingSafeEqualBytes(hashA, hashB);
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function deriveSessionSecret(env: {
  SESSION_SECRET?: string;
  ADMIN_PASSWORD?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}): Promise<string> {
  const explicit = stripQuotes(env.SESSION_SECRET);
  if (explicit && explicit.length >= 16) return explicit;
  const material = `lp-cf-session:${stripQuotes(env.ADMIN_PASSWORD)}:${stripQuotes(env.SUPABASE_SERVICE_ROLE_KEY)}`;
  const digest = await sha256(material);
  return bytesToHex(digest);
}

export async function createAdminTokenWeb(secret: string): Promise<string> {
  const payload: TokenPayload = {
    sub: 'admin',
    jti: crypto.randomUUID(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = base64UrlEncode(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(encodedPayload)),
  );
  return `${encodedPayload}.${base64UrlEncode(signature)}`;
}

export async function verifyAdminTokenWeb(
  token: string,
  secret: string,
): Promise<TokenPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sigPart] = parts;
  if (!encodedPayload || !sigPart) return null;
  try {
    const key = await importHmacKey(secret);
    const sigBytes = base64UrlDecode(sigPart);
    const sigBuf = new Uint8Array(sigBytes.byteLength);
    sigBuf.set(sigBytes);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBuf,
      encoder.encode(encodedPayload),
    );
    if (!valid) return null;
    const payload = JSON.parse(decoder.decode(base64UrlDecode(encodedPayload))) as TokenPayload;
    if (payload.sub !== 'admin') return null;
    if (typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function sanitizeImageUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 1000) return '';
  if (trimmed.startsWith('/api/uploads/') || trimmed.startsWith('/src/assets/images/')) {
    if (trimmed.includes('..') || trimmed.includes('\\')) return '';
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function slugify(input: string): string {
  const randomSuffix = bytesToHex(crypto.getRandomValues(new Uint8Array(2)));
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (base.length >= 2) {
    return `${base.slice(0, 60)}-${randomSuffix}`;
  }
  return `item-${bytesToHex(crypto.getRandomValues(new Uint8Array(4)))}`;
}

export function detectImageType(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  const riff = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
  const webp = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
  if (riff === 'RIFF' && webp === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

export function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomBuf = new Uint32Array(1);
  crypto.getRandomValues(randomBuf);
  const randomPart = 1000 + (randomBuf[0]! % 9000);
  return `LP-${datePart}-${randomPart}`;
}
