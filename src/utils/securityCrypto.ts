// Pure TypeScript client-side cryptography & security utilities.
// Uses Web Crypto API (crypto.subtle / crypto.getRandomValues) exclusively — never Math.random().

const subtle = () => {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Web Crypto API is unavailable in this environment (requires HTTPS or localhost).');
  }
  return c.subtle;
};

export function randomBytes(length: number): Uint8Array {
  if (length < 0 || !Number.isInteger(length)) {
    throw new Error('Byte length must be a non-negative integer.');
  }
  const out = new Uint8Array(length);
  if (length > 0) {
    globalThis.crypto.getRandomValues(out);
  }
  return out;
}

/** Unbiased cryptographically secure integer in [0, max). Uses rejection sampling to avoid modulo bias. */
export function secureRandomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error('Upper bound must be a positive integer.');
  }
  if (max === 1) return 0;
  const range = 0x100000000;
  const limit = range - (range % max);
  const buf = new Uint32Array(1);
  let val = 0;
  do {
    globalThis.crypto.getRandomValues(buf);
    val = buf[0];
  } while (val >= limit);
  return val % max;
}

export function bytesToHex(bytes: Uint8Array, uppercase = false): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return uppercase ? hex.toUpperCase() : hex;
}

export function bytesToColonHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(':');
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const cleaned = b64.trim().replace(/\s+/g, '');
  if (!cleaned) return new Uint8Array(0);
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned) || cleaned.length % 4 === 1) {
    throw new Error('Invalid Base64 characters or length.');
  }
  const mod = cleaned.length % 4;
  const padded = mod === 0 ? cleaned : cleaned + '='.repeat(4 - mod);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new Error('Unable to decode Base64 payload.');
  }
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ba = enc.encode(a);
  const bb = enc.encode(b);
  const max = Math.max(ba.length, bb.length);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < max; i++) {
    diff |= (ba[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

// ============================================================================
// 1. PASSWORD, PASSPHRASE, RANDOM STRING, PIN
// ============================================================================

export const PASSPHRASE_WORDS: string[] = [
  'amber', 'anchor', 'angle', 'apple', 'apron', 'arch', 'arena', 'arrow', 'aspen', 'atlas',
  'attic', 'audio', 'avocado', 'badge', 'baker', 'bamboo', 'banjo', 'basin', 'beach', 'beacon',
  'berry', 'bison', 'blade', 'blank', 'blaze', 'bloom', 'board', 'bonus', 'booth', 'brass',
  'bread', 'brick', 'brief', 'brisk', 'brook', 'brush', 'build', 'cabin', 'cable', 'cactus',
  'camel', 'canal', 'candy', 'canoe', 'canvas', 'canyon', 'cargo', 'carve', 'castle', 'cedar',
  'cello', 'chain', 'chalk', 'charm', 'chase', 'chess', 'chill', 'chime', 'cider', 'circle',
  'citrus', 'claim', 'clamp', 'cliff', 'climb', 'clock', 'cloud', 'clover', 'coach', 'coast',
  'cobalt', 'coffee', 'comet', 'comic', 'compass', 'copper', 'coral', 'cotton', 'couch', 'crane',
  'crate', 'creek', 'crest', 'crisp', 'crown', 'crystal', 'cubic', 'curve', 'daisy', 'dance',
  'delta', 'denim', 'depot', 'desert', 'dial', 'diary', 'diesel', 'diner', 'disco', 'docker',
  'dolphin', 'donkey', 'donut', 'draft', 'dragon', 'drain', 'drape', 'dream', 'drift', 'drill',
  'drive', 'drone', 'eagle', 'earth', 'easel', 'echo', 'editor', 'elbow', 'elder', 'ember',
  'emerald', 'engine', 'entry', 'epoch', 'equal', 'escape', 'essay', 'event', 'fable', 'facet',
  'falcon', 'fancy', 'farmer', 'feather', 'fence', 'ferry', 'fetch', 'fiber', 'field', 'figma',
  'filter', 'finch', 'fjord', 'flame', 'flask', 'fleet', 'flint', 'float', 'flock', 'flora',
  'flute', 'focus', 'forest', 'forge', 'fossil', 'fountain', 'frame', 'frost', 'fruit', 'gable',
  'galaxy', 'garden', 'garlic', 'garnet', 'gauge', 'gecko', 'genius', 'geyser', 'giant', 'ginger',
  'glacier', 'glade', 'glass', 'globe', 'glory', 'glove', 'golden', 'goose', 'gorge', 'grain',
  'granite', 'grape', 'graph', 'gravel', 'green', 'griffin', 'groove', 'ground', 'grove', 'guide',
  'guitar', 'harbor', 'harvest', 'haven', 'hazel', 'hearth', 'helmet', 'heron', 'hiking', 'hollow',
  'honey', 'horizon', 'horse', 'hotel', 'hound', 'humble', 'hunter', 'husky', 'hybrid', 'icicle',
  'igloo', 'image', 'index', 'indigo', 'ink', 'inlet', 'insect', 'iris', 'iron', 'island',
  'ivory', 'jacket', 'jaguar', 'jasper', 'jelly', 'jigsaw', 'jockey', 'journal', 'journey', 'jungle',
  'juniper', 'kayak', 'kettle', 'kernel', 'khaki', 'kindle', 'kitten', 'koala', 'label', 'ladder',
  'lagoon', 'lantern', 'larch', 'laser', 'latch', 'laurel', 'lava', 'lemon', 'lemur', 'lens',
  'level', 'lever', 'lichen', 'light', 'lilac', 'linen', 'lizard', 'llama', 'locket', 'lodge',
  'lotus', 'lunar', 'lyric', 'magnet', 'magpie', 'mango', 'mantis', 'maple', 'marble', 'marina',
  'market', 'marsh', 'meadow', 'medal', 'melon', 'memory', 'mesa', 'metal', 'meter', 'method',
  'metro', 'mint', 'mirror', 'mitten', 'mobile', 'mocha', 'model', 'modern', 'molar', 'monkey',
  'monsoon', 'moss', 'motion', 'mount', 'mouse', 'muffin', 'mulch', 'museum', 'music', 'mystic',
  'napkin', 'narrow', 'nature', 'nebula', 'nectar', 'needle', 'nickel', 'nimble', 'noble', 'noodle',
  'north', 'notebook', 'novel', 'nutmeg', 'oasis', 'object', 'ocean', 'octave', 'olive', 'omega',
  'onion', 'onyx', 'opal', 'opera', 'orange', 'orbit', 'orchid', 'organ', 'origami', 'osprey',
  'otter', 'oval', 'oven', 'oxygen', 'oyster', 'paddle', 'palace', 'panda', 'panel', 'pantry',
  'paper', 'parcel', 'parrot', 'pasta', 'patch', 'path', 'patio', 'pebble', 'pedal', 'pelican',
  'pencil', 'pepper', 'perch', 'petal', 'piano', 'pickle', 'picnic', 'pigeon', 'pillow', 'pilot',
  'pine', 'pirate', 'pixel', 'planet', 'plank', 'plasma', 'plaza', 'plover', 'plum', 'pocket',
  'poet', 'polar', 'pollen', 'pond', 'pony', 'poplar', 'portal', 'poster', 'potion', 'powder',
  'prairie', 'pretzel', 'prism', 'pulse', 'pumpkin', 'puppy', 'puzzle', 'python', 'quartz', 'quest',
  'quilt', 'rabbit', 'radar', 'radish', 'raft', 'rain', 'raisin', 'ranger', 'raven', 'razor',
  'recipe', 'record', 'redwood', 'reef', 'relay', 'ribbon', 'ridge', 'ripple', 'river', 'robin',
  'robot', 'rocket', 'roller', 'roof', 'rooster', 'rose', 'rover', 'rowan', 'rubber', 'ruby',
  'rudder', 'runner', 'rustic', 'saddle', 'safari', 'saffron', 'sailor', 'salmon', 'salute', 'sandal',
  'saturn', 'saucer', 'scarf', 'scenic', 'scone', 'scout', 'scroll', 'season', 'sector', 'sensor',
  'sequoia', 'shadow', 'shell', 'shield', 'shimmer', 'signal', 'silver', 'sketch', 'slate', 'sleigh',
  'slope', 'smart', 'smile', 'smoke', 'snack', 'snail', 'snow', 'solar', 'sonar', 'song',
  'sorrel', 'sound', 'source', 'sparrow', 'spice', 'spider', 'spiral', 'splash', 'sponge', 'spoon',
  'spring', 'spruce', 'square', 'squash', 'squid', 'stable', 'stage', 'stamp', 'star', 'static',
  'steam', 'steel', 'stereo', 'stitch', 'stone', 'stork', 'storm', 'story', 'strand', 'stream',
  'street', 'stride', 'string', 'studio', 'submit', 'sugar', 'summer', 'summit', 'sun', 'sunset',
  'surf', 'survey', 'swallow', 'swift', 'switch', 'symbol', 'syrup', 'system', 'table', 'tackle',
  'talent', 'tango', 'target', 'tassel', 'teapot', 'temple', 'tempo', 'tenant', 'tennis', 'terrace',
  'thistle', 'thread', 'throne', 'thrush', 'ticket', 'tidal', 'tiger', 'timber', 'tinsel', 'toast',
  'toffee', 'token', 'tomato', 'topaz', 'torch', 'tower', 'track', 'trail', 'train', 'travel',
  'tray', 'tread', 'trench', 'tribute', 'trident', 'trophy', 'trout', 'trowel', 'truck', 'trumpet',
  'tulip', 'tunnel', 'turbo', 'turnip', 'turtle', 'tusk', 'tutor', 'twilight', 'umbrella', 'unison',
  'unit', 'uplift', 'urban', 'valley', 'valve', 'vanish', 'vapor', 'vault', 'vector', 'velvet',
  'vendor', 'venue', 'verge', 'vessel', 'vest', 'viaduct', 'vigor', 'villa', 'violin', 'vista',
  'vivid', 'vocal', 'voice', 'voyage', 'waffle', 'wagon', 'walnut', 'walrus', 'wander', 'warmth',
  'wasp', 'water', 'wave', 'wax', 'weather', 'weaver', 'wedge', 'whale', 'wheat', 'wheel',
  'whisk', 'willow', 'window', 'winter', 'wire', 'wizard', 'wombat', 'wonder', 'wood', 'woven',
  'wrench', 'yacht', 'yard', 'yarn', 'yarrow', 'year', 'yellow', 'yodel', 'yogurt', 'yonder',
  'zenith', 'zephyr', 'zero', 'zigzag', 'zinc', 'zipper', 'zodiac', 'zone',
];

export interface PassphraseOptions {
  wordCount: number;
  separator: string;
  capitalize: boolean;
  includeNumber: boolean;
  includeSymbol: boolean;
}

export function generatePassphrase(opts: PassphraseOptions): { value: string; entropyBits: number } {
  const count = Math.min(16, Math.max(3, Math.floor(opts.wordCount)));
  const poolSize = PASSPHRASE_WORDS.length;
  const words: string[] = [];
  for (let i = 0; i < count; i++) {
    let w = PASSPHRASE_WORDS[secureRandomInt(poolSize)];
    if (opts.capitalize) {
      w = w.charAt(0).toUpperCase() + w.slice(1);
    }
    words.push(w);
  }
  let extraBits = 0;
  if (opts.includeNumber) {
    const idx = secureRandomInt(words.length);
    words[idx] += String(secureRandomInt(100));
    extraBits += Math.log2(100 * words.length);
  }
  const syms = '!@#$%^&*?-_+=';
  if (opts.includeSymbol) {
    const idx = secureRandomInt(words.length);
    words[idx] += syms[secureRandomInt(syms.length)];
    extraBits += Math.log2(syms.length * words.length);
  }
  return {
    value: words.join(opts.separator),
    entropyBits: Math.round(count * Math.log2(poolSize) + extraBits),
  };
}

export interface RandomStringOptions {
  length: number;
  useUpper: boolean;
  useLower: boolean;
  useNumbers: boolean;
  useSymbols: boolean;
  customCharset?: string;
  excludeAmbiguous: boolean;
}

export function generateRandomString(opts: RandomStringOptions): { value: string; entropyBits: number } {
  const len = Math.min(512, Math.max(1, Math.floor(opts.length)));
  let pool = opts.customCharset?.trim()
    ? Array.from(new Set(opts.customCharset.split(''))).join('')
    : [
        opts.useUpper ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '',
        opts.useLower ? 'abcdefghijklmnopqrstuvwxyz' : '',
        opts.useNumbers ? '0123456789' : '',
        opts.useSymbols ? '!@#$%^&*()-_=+[]{}|;:,.<>?' : '',
      ].join('');

  if (opts.excludeAmbiguous) {
    pool = pool.replace(/[O0Il1]/g, '');
  }
  if (!pool) {
    throw new Error('Select at least one character set or enter custom characters.');
  }
  const chars: string[] = [];
  for (let i = 0; i < len; i++) {
    chars.push(pool[secureRandomInt(pool.length)]);
  }
  return {
    value: chars.join(''),
    entropyBits: Math.round(len * Math.log2(pool.length)),
  };
}

export function generatePin(length: number, allowRepeats = true, avoidSequences = false): string {
  const len = Math.min(16, Math.max(3, Math.floor(length)));
  if (!allowRepeats && len > 10) {
    throw new Error('Unique digits PINs can be at most 10 digits long.');
  }
  for (let attempt = 0; attempt < 200; attempt++) {
    const digits: string[] = [];
    const used = new Set<string>();
    while (digits.length < len) {
      const d = String(secureRandomInt(10));
      if (!allowRepeats && used.has(d)) continue;
      used.add(d);
      digits.push(d);
    }
    const candidate = digits.join('');
    if (!avoidSequences) return candidate;
    let isSeq = true;
    for (let i = 1; i < digits.length; i++) {
      if (Math.abs(Number(digits[i]) - Number(digits[i - 1])) !== 1) {
        isSeq = false;
        break;
      }
    }
    if (!isSeq && !/^(\d)\1+$/.test(candidate)) return candidate;
  }
  return Array.from({ length: len }, () => String(secureRandomInt(10))).join('');
}

export async function pbkdf2Hash(
  password: string,
  opts: {
    iterations: number;
    algorithm: 'SHA-256' | 'SHA-512';
    saltBytes?: number;
    saltHex?: string;
    keyLengthBytes?: number;
  }
): Promise<{
  algorithm: 'SHA-256' | 'SHA-512';
  iterations: number;
  saltHex: string;
  hashHex: string;
  hashBase64: string;
  mcf: string;
}> {
  if (!password) throw new Error('Enter a password to hash.');
  const iterations = Math.min(1000000, Math.max(1000, Math.floor(opts.iterations)));
  const keyLengthBytes = opts.keyLengthBytes ?? 32;
  const salt = opts.saltHex
    ? hexDecodeToBytes(opts.saltHex)
    : randomBytes(opts.saltBytes ?? 16);

  const keyMaterial = await subtle().importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await subtle().deriveBits(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: opts.algorithm,
    },
    keyMaterial,
    keyLengthBytes * 8
  );
  const hashBytes = new Uint8Array(bits);
  const saltHex = bytesToHex(salt);
  const hashHex = bytesToHex(hashBytes);
  const hashBase64 = bytesToBase64(hashBytes);
  const algId = opts.algorithm === 'SHA-256' ? 'pbkdf2-sha256' : 'pbkdf2-sha512';
  const mcf = `$${algId}$i=${iterations}$${saltHex}$${hashBase64}`;
  return { algorithm: opts.algorithm, iterations, saltHex, hashHex, hashBase64, mcf };
}

// ============================================================================
// 2. BASE32 & TOTP (RFC 6238)
// ============================================================================

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[\s-]+/g, '').replace(/=+$/, '');
  if (!clean) throw new Error('Secret key cannot be empty.');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) {
      throw new Error(`Invalid Base32 character "${clean[i]}". Allowed characters are A–Z and 2–7.`);
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export type TotpAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-512';

export async function generateTotp(
  secretBase32: string,
  opts: {
    digits?: number;
    period?: number;
    algorithm?: TotpAlgorithm;
    timestampMs?: number;
  } = {}
): Promise<{ code: string; remainingSeconds: number; counter: number; period: number }> {
  const digits = opts.digits ?? 6;
  const period = opts.period ?? 30;
  const algorithm = opts.algorithm ?? 'SHA-1';
  if (digits < 6 || digits > 8) throw new Error('TOTP digits must be 6, 7, or 8.');
  if (period < 10 || period > 300) throw new Error('Time step must be between 10 and 300 seconds.');

  const keyBytes = base32Decode(secretBase32);
  const nowSec = Math.floor((opts.timestampMs ?? Date.now()) / 1000);
  const counter = Math.floor(nowSec / period);
  const remainingSeconds = period - (nowSec % period);

  const counterBuf = new Uint8Array(8);
  let tmp = counter;
  for (let i = 7; i >= 0; i--) {
    counterBuf[i] = tmp & 0xff;
    tmp = Math.floor(tmp / 256);
  }

  const key = await subtle().importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: algorithm },
    false,
    ['sign']
  );
  const mac = new Uint8Array(await subtle().sign('HMAC', key, toArrayBuffer(counterBuf)));
  const offset = mac[mac.length - 1] & 0x0f;
  const binCode =
    ((mac[offset] & 0x7f) << 24) |
    ((mac[offset + 1] & 0xff) << 16) |
    ((mac[offset + 2] & 0xff) << 8) |
    (mac[offset + 3] & 0xff);
  const mod = 10 ** digits;
  const code = String(binCode % mod).padStart(digits, '0');
  return { code, remainingSeconds, counter, period };
}

export function buildOtpAuthUri(params: {
  issuer: string;
  account: string;
  secret: string;
  algorithm?: TotpAlgorithm;
  digits?: number;
  period?: number;
}): string {
  const issuer = params.issuer.trim();
  const account = params.account.trim();
  const secret = params.secret.toUpperCase().replace(/[\s-]+/g, '').replace(/=+$/, '');
  base32Decode(secret); // validate
  if (!account) throw new Error('Enter an account name or email.');
  const label = issuer ? `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}` : encodeURIComponent(account);
  const qs = new URLSearchParams();
  qs.set('secret', secret);
  if (issuer) qs.set('issuer', issuer);
  qs.set('algorithm', (params.algorithm ?? 'SHA-1').replace('-', ''));
  qs.set('digits', String(params.digits ?? 6));
  qs.set('period', String(params.period ?? 30));
  return `otpauth://totp/${label}?${qs.toString()}`;
}

// ============================================================================
// 3. HASHING & HMAC (Web Crypto API)
// ============================================================================

export type DigestAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';

export async function hashBytes(bytes: Uint8Array, algorithm: DigestAlgorithm): Promise<Uint8Array> {
  const buf = await subtle().digest(algorithm, toArrayBuffer(bytes));
  return new Uint8Array(buf);
}

export async function hashText(text: string, algorithm: DigestAlgorithm, uppercase = false): Promise<string> {
  const digest = await hashBytes(new TextEncoder().encode(text), algorithm);
  return bytesToHex(digest, uppercase);
}

export async function hmacText(
  message: string,
  secret: string,
  algorithm: DigestAlgorithm,
  encoding: 'hex' | 'base64' = 'hex',
  uppercase = false
): Promise<string> {
  if (!secret) throw new Error('Enter a secret key to compute HMAC.');
  const key = await subtle().importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: algorithm },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await subtle().sign('HMAC', key, new TextEncoder().encode(message)));
  return encoding === 'base64' ? bytesToBase64(sig) : bytesToHex(sig, uppercase);
}

export function detectHashAlgorithm(hash: string): string {
  const clean = hash.trim().replace(/^0x/i, '');
  if (!/^[a-fA-F0-9]+$/.test(clean)) return 'Non-hex / custom format';
  switch (clean.length) {
    case 32: return 'MD5 (128-bit — legacy/insecure)';
    case 40: return 'SHA-1 (160-bit — deprecated)';
    case 56: return 'SHA-224 (224-bit)';
    case 64: return 'SHA-256 (256-bit)';
    case 96: return 'SHA-384 (384-bit)';
    case 128: return 'SHA-512 (512-bit)';
    default: return `Unknown (${clean.length * 4}-bit hex)`;
  }
}

// ============================================================================
// 4. ENCODING & DECODING (UTF-8 / Vietnamese Safe)
// ============================================================================

export function base64UrlEncodeBytes(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlEncodeText(text: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(text));
}

export function base64UrlDecodeBytes(input: string): Uint8Array {
  const cleaned = input.trim().replace(/\s+/g, '');
  if (!cleaned) return new Uint8Array(0);
  if (!/^[A-Za-z0-9\-_]+={0,2}$/.test(cleaned)) {
    throw new Error('Invalid Base64URL string. Allowed characters are A–Z, a–z, 0–9, "-", and "_".');
  }
  const unpadded = cleaned.replace(/=+$/, '');
  if (unpadded.length % 4 === 1) {
    throw new Error('Invalid Base64URL length (cannot have length mod 4 === 1).');
  }
  const std = unpadded.replace(/-/g, '+').replace(/_/g, '/');
  return base64ToBytes(std);
}

export function base64UrlDecodeText(input: string): string {
  const bytes = base64UrlDecodeBytes(input);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('Decoded bytes are not valid UTF-8 text.');
  }
}

export function hexEncodeText(text: string, opts: { uppercase?: boolean; separator?: string } = {}): string {
  const bytes = new TextEncoder().encode(text);
  const sep = opts.separator ?? '';
  return Array.from(bytes, (b) => {
    const h = b.toString(16).padStart(2, '0');
    return opts.uppercase ? h.toUpperCase() : h;
  }).join(sep);
}

export function hexDecodeToBytes(input: string): Uint8Array {
  const cleaned = input.trim().replace(/0x/gi, '').replace(/[\s:,\-]+/g, '');
  if (!cleaned) return new Uint8Array(0);
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
    throw new Error('Invalid hexadecimal characters. Only 0–9 and A–F are allowed.');
  }
  if (cleaned.length % 2 !== 0) {
    throw new Error('Hex string must have an even number of characters (2 hex digits per byte).');
  }
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function hexDecodeText(input: string): string {
  const bytes = hexDecodeToBytes(input);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('Hex bytes are not valid UTF-8 text.');
  }
}

export function binaryEncodeText(text: string, spaced = true): string {
  const bytes = new TextEncoder().encode(text);
  return Array.from(bytes, (b) => b.toString(2).padStart(8, '0')).join(spaced ? ' ' : '');
}

export function binaryDecodeText(input: string): string {
  const cleaned = input.trim().replace(/[\s,]+/g, '');
  if (!cleaned) return '';
  if (!/^[01]+$/.test(cleaned)) {
    throw new Error('Invalid binary input. Only 0 and 1 digits are allowed.');
  }
  if (cleaned.length % 8 !== 0) {
    throw new Error('Binary input length must be a multiple of 8 bits per byte.');
  }
  const out = new Uint8Array(cleaned.length / 8);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(cleaned.slice(i * 8, i * 8 + 8), 2);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(out);
  } catch {
    throw new Error('Binary bytes are not valid UTF-8 text.');
  }
}

export function rotN(text: string, shift = 13): string {
  const s = ((shift % 26) + 26) % 26;
  return text.replace(/[A-Za-z]/g, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + s) % 26) + base);
  });
}

// ============================================================================
// 5. ENCRYPTION (AES-256-GCM & RSA-OAEP SHA-256)
// ============================================================================

export interface AesEnvelope {
  v: 1;
  alg: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA-256';
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

export async function aesGcmEncrypt(
  plaintext: string,
  password: string,
  iterations = 210000
): Promise<{ envelope: AesEnvelope; json: string; compact: string }> {
  if (!password) throw new Error('Enter a passphrase to encrypt the message.');
  const iter = Math.min(1000000, Math.max(10000, Math.floor(iterations)));
  const salt = randomBytes(16);
  const iv = randomBytes(12);

  const keyMaterial = await subtle().importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const aesKey = await subtle().deriveKey(
    { name: 'PBKDF2', salt: toArrayBuffer(salt), iterations: iter, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const ctBuf = await subtle().encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    aesKey,
    new TextEncoder().encode(plaintext)
  );

  const envelope: AesEnvelope = {
    v: 1,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA-256',
    iter,
    salt: base64UrlEncodeBytes(salt),
    iv: base64UrlEncodeBytes(iv),
    ct: base64UrlEncodeBytes(new Uint8Array(ctBuf)),
  };
  const json = JSON.stringify(envelope, null, 2);
  const compact = base64UrlEncodeText(JSON.stringify(envelope));
  return { envelope, json, compact };
}

export async function aesGcmDecrypt(payload: string, password: string): Promise<string> {
  if (!payload.trim()) throw new Error('Paste an encrypted AES-256-GCM payload.');
  if (!password) throw new Error('Enter the passphrase used during encryption.');
  let parsed: Partial<AesEnvelope>;
  const trimmed = payload.trim();
  try {
    if (trimmed.startsWith('{')) {
      parsed = JSON.parse(trimmed) as Partial<AesEnvelope>;
    } else {
      parsed = JSON.parse(base64UrlDecodeText(trimmed)) as Partial<AesEnvelope>;
    }
  } catch {
    throw new Error('Invalid encrypted payload format. Paste the JSON or compact Base64URL envelope from AES Encryption.');
  }

  if (parsed.alg !== 'AES-256-GCM' || !parsed.salt || !parsed.iv || !parsed.ct || !parsed.iter) {
    throw new Error('Payload is missing required AES-256-GCM metadata (salt, iv, iter, or ct).');
  }

  const salt = base64UrlDecodeBytes(parsed.salt);
  const iv = base64UrlDecodeBytes(parsed.iv);
  const ct = base64UrlDecodeBytes(parsed.ct);
  const iter = Number(parsed.iter);
  if (!Number.isInteger(iter) || iter < 1000 || iter > 2000000) {
    throw new Error('Invalid PBKDF2 iteration count in payload.');
  }

  const keyMaterial = await subtle().importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const aesKey = await subtle().deriveKey(
    { name: 'PBKDF2', salt: toArrayBuffer(salt), iterations: iter, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  try {
    const plainBuf = await subtle().decrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, aesKey, toArrayBuffer(ct));
    return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(plainBuf));
  } catch {
    throw new Error('Decryption failed: wrong passphrase or ciphertext has been tampered with.');
  }
}

export function formatPem(bytes: Uint8Array, label: string): string {
  const b64 = bytesToBase64(bytes);
  const lines = b64.match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`;
}

export async function generateRsaKeyPair(modulusLength: 2048 | 3072 | 4096 = 2048): Promise<{
  publicKeyPem: string;
  privateKeyPem: string;
  modulusLength: number;
  maxOaepSha256Bytes: number;
  fingerprint256: string;
}> {
  const pair = await subtle().generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt']
  );
  const spki = new Uint8Array(await subtle().exportKey('spki', pair.publicKey));
  const pkcs8 = new Uint8Array(await subtle().exportKey('pkcs8', pair.privateKey));
  const fp = await hashBytes(spki, 'SHA-256');
  return {
    publicKeyPem: formatPem(spki, 'PUBLIC KEY'),
    privateKeyPem: formatPem(pkcs8, 'PRIVATE KEY'),
    modulusLength,
    maxOaepSha256Bytes: modulusLength / 8 - 2 * 32 - 2,
    fingerprint256: bytesToColonHex(fp),
  };
}

function pemBodyToDer(pem: string, expectedLabel: string): Uint8Array {
  const re = new RegExp(`-----BEGIN ${expectedLabel}-----([\\s\\S]+?)-----END ${expectedLabel}-----`);
  const m = pem.match(re);
  if (!m) {
    throw new Error(`Expected a valid -----BEGIN ${expectedLabel}----- PEM block.`);
  }
  return base64ToBytes(m[1]);
}

export async function rsaOaepEncrypt(publicKeyPem: string, plaintext: string): Promise<string> {
  const spki = pemBodyToDer(publicKeyPem, 'PUBLIC KEY');
  const key = await subtle().importKey('spki', toArrayBuffer(spki), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const algo = key.algorithm as RsaHashedKeyAlgorithm;
  const maxBytes = algo.modulusLength / 8 - 2 * 32 - 2;
  const data = new TextEncoder().encode(plaintext);
  if (data.length > maxBytes) {
    throw new Error(
      `Message is ${data.length} bytes, exceeding the RSA-${algo.modulusLength}-OAEP-SHA256 limit of ${maxBytes} bytes. Encrypt large data with AES-256-GCM and wrap only the AES key with RSA.`
    );
  }
  const ct = await subtle().encrypt({ name: 'RSA-OAEP' }, key, toArrayBuffer(data));
  return bytesToBase64(new Uint8Array(ct));
}

export async function rsaOaepDecrypt(privateKeyPem: string, ciphertextB64: string): Promise<string> {
  const pkcs8 = pemBodyToDer(privateKeyPem, 'PRIVATE KEY');
  const key = await subtle().importKey('pkcs8', toArrayBuffer(pkcs8), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
  const ct = base64ToBytes(ciphertextB64);
  try {
    const pt = await subtle().decrypt({ name: 'RSA-OAEP' }, key, toArrayBuffer(ct));
    return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(pt));
  } catch {
    throw new Error('RSA decryption failed: verify that the private key matches the public key and the ciphertext is intact.');
  }
}

// ============================================================================
// 6. JWT (ENCODE / DECODE / VERIFY / INSPECT)
// ============================================================================

export type JwtHmacAlg = 'HS256' | 'HS384' | 'HS512';

const JWT_HASH_MAP: Record<JwtHmacAlg, DigestAlgorithm> = {
  HS256: 'SHA-256',
  HS384: 'SHA-384',
  HS512: 'SHA-512',
};

export async function jwtEncode(
  payloadJson: string,
  secret: string,
  alg: JwtHmacAlg = 'HS256',
  extraHeaderJson = ''
): Promise<string> {
  if (!secret) throw new Error('Enter a signing secret key.');
  let payload: unknown;
  try {
    payload = JSON.parse(payloadJson);
  } catch {
    throw new Error('Payload must be valid JSON.');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('JWT payload must be a JSON object.');
  }
  let extraHeader: Record<string, unknown> = {};
  if (extraHeaderJson.trim()) {
    try {
      const parsed = JSON.parse(extraHeaderJson);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Header extras must be a JSON object.');
      }
      extraHeader = parsed as Record<string, unknown>;
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : 'Extra header must be valid JSON.');
    }
  }
  const header = { ...extraHeader, alg, typ: (extraHeader.typ as string) || 'JWT' };
  const hSeg = base64UrlEncodeText(JSON.stringify(header));
  const pSeg = base64UrlEncodeText(JSON.stringify(payload));
  const signingInput = `${hSeg}.${pSeg}`;

  const key = await subtle().importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: JWT_HASH_MAP[alg] },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await subtle().sign('HMAC', key, new TextEncoder().encode(signingInput)));
  return `${signingInput}.${base64UrlEncodeBytes(sig)}`;
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signatureSegment: string;
  signingInput: string;
  rawParts: [string, string, string];
  issuedAt: string | null;
  expiresAt: string | null;
  notBefore: string | null;
  isExpired: boolean | null;
}

export function jwtDecode(token: string): DecodedJwt {
  const cleaned = token.trim().replace(/^Bearer\s+/i, '');
  if (!cleaned) throw new Error('Paste a JWT token (header.payload.signature).');
  const parts = cleaned.split('.');
  if (parts.length !== 3) {
    throw new Error(`Invalid JWT structure: expected 3 dot-separated segments, found ${parts.length}.`);
  }
  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(base64UrlDecodeText(parts[0])) as Record<string, unknown>;
  } catch {
    throw new Error('Invalid JWT header: not valid Base64URL-encoded JSON.');
  }
  try {
    payload = JSON.parse(base64UrlDecodeText(parts[1])) as Record<string, unknown>;
  } catch {
    throw new Error('Invalid JWT payload: not valid Base64URL-encoded JSON.');
  }
  if (!header || typeof header !== 'object' || Array.isArray(header)) {
    throw new Error('JWT header must be a JSON object.');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('JWT payload must be a JSON object.');
  }

  const fmtEpoch = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? new Date(v * 1000).toISOString() : null);
  const nowSec = Math.floor(Date.now() / 1000);
  const isExpired = typeof payload.exp === 'number' ? payload.exp < nowSec : null;

  return {
    header,
    payload,
    signatureSegment: parts[2],
    signingInput: `${parts[0]}.${parts[1]}`,
    rawParts: [parts[0], parts[1], parts[2]],
    issuedAt: fmtEpoch(payload.iat),
    expiresAt: fmtEpoch(payload.exp),
    notBefore: fmtEpoch(payload.nbf),
    isExpired,
  };
}

export async function jwtVerifyHmac(token: string, secret: string): Promise<{ valid: boolean; algorithm: string; reason: string }> {
  const decoded = jwtDecode(token);
  const alg = String(decoded.header.alg || '');
  if (!(alg in JWT_HASH_MAP)) {
    return {
      valid: false,
      algorithm: alg || 'unknown',
      reason: `Local HMAC verification supports HS256/HS384/HS512 only (token declares "${alg || 'none'}").`,
    };
  }
  if (!secret) {
    throw new Error('Enter a secret key to verify the HMAC signature.');
  }
  const key = await subtle().importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: JWT_HASH_MAP[alg as JwtHmacAlg] },
    false,
    ['sign']
  );
  const expectedSig = base64UrlEncodeBytes(
    new Uint8Array(await subtle().sign('HMAC', key, new TextEncoder().encode(decoded.signingInput)))
  );
  const valid = timingSafeEqualStrings(expectedSig, decoded.signatureSegment);
  return {
    valid,
    algorithm: alg,
    reason: valid ? 'HMAC signature matches the provided secret key.' : 'Signature mismatch — secret key is incorrect or token was modified.',
  };
}

export interface JwtFinding {
  severity: 'critical' | 'warning' | 'info' | 'pass';
  title: string;
  detail: string;
}

export function jwtInspect(token: string): { decoded: DecodedJwt; findings: JwtFinding[]; riskLevel: 'High' | 'Medium' | 'Low' } {
  const decoded = jwtDecode(token);
  const findings: JwtFinding[] = [];
  const alg = String(decoded.header.alg || '').trim();
  const nowSec = Math.floor(Date.now() / 1000);

  if (!alg || alg.toLowerCase() === 'none') {
    findings.push({
      severity: 'critical',
      title: 'Unsigned token (alg: none)',
      detail: 'Tokens with alg="none" or missing alg offer zero integrity protection and must be rejected by servers.',
    });
  } else if (/^(HS|RS|ES|PS)(256|384|512)$/.test(alg) || alg === 'EdDSA') {
    findings.push({
      severity: 'pass',
      title: `Standard algorithm (${alg})`,
      detail: 'Ensure the verifying server pins the expected algorithm explicitly instead of trusting the header.',
    });
  } else {
    findings.push({
      severity: 'warning',
      title: `Uncommon algorithm (${alg})`,
      detail: 'Verify that this algorithm is intentionally allowed and supported by your verifier.',
    });
  }

  if (typeof decoded.payload.exp !== 'number') {
    findings.push({
      severity: 'warning',
      title: 'Missing expiration claim (exp)',
      detail: 'Tokens without an exp claim may remain valid indefinitely if compromised.',
    });
  } else if (decoded.payload.exp < nowSec) {
    findings.push({
      severity: 'warning',
      title: 'Token is expired',
      detail: `Expired at ${decoded.expiresAt}.`,
    });
  } else {
    const lifetimeHours =
      typeof decoded.payload.iat === 'number'
        ? Math.round((decoded.payload.exp - decoded.payload.iat) / 3600)
        : null;
    if (lifetimeHours !== null && lifetimeHours > 24 * 30) {
      findings.push({
        severity: 'warning',
        title: `Very long lifetime (${Math.round(lifetimeHours / 24)} days)`,
        detail: 'Access tokens should typically be short-lived (minutes to hours).',
      });
    } else {
      findings.push({
        severity: 'pass',
        title: 'Valid expiration window',
        detail: `Expires at ${decoded.expiresAt}.`,
      });
    }
  }

  if (typeof decoded.payload.nbf === 'number' && decoded.payload.nbf > nowSec) {
    findings.push({
      severity: 'info',
      title: 'Token not yet active (nbf)',
      detail: `Not valid before ${decoded.notBefore}.`,
    });
  }

  const sensitiveKeys = Object.keys(decoded.payload).filter((k) =>
    /(password|passwd|secret|private|ssn|card|cvv|api[_-]?key|token)/i.test(k)
  );
  if (sensitiveKeys.length > 0) {
    findings.push({
      severity: 'critical',
      title: `Potential sensitive fields in payload: ${sensitiveKeys.join(', ')}`,
      detail: 'Standard JWT (JWS) payloads are Base64URL-encoded, NOT encrypted. Anyone with the token can read them.',
    });
  } else {
    findings.push({
      severity: 'pass',
      title: 'No obvious secret field names detected',
      detail: 'Remember that JWT payloads remain readable by any party possessing the token.',
    });
  }

  if (!decoded.signatureSegment) {
    findings.push({
      severity: 'critical',
      title: 'Empty signature segment',
      detail: 'This token has no signature and must never be trusted.',
    });
  }

  if (typeof decoded.payload.iss === 'string' && typeof decoded.payload.aud !== 'undefined') {
    findings.push({
      severity: 'pass',
      title: 'Issuer (iss) & Audience (aud) present',
      detail: 'Always validate both claims on the server side.',
    });
  } else {
    findings.push({
      severity: 'info',
      title: 'Consider setting iss and aud claims',
      detail: 'Explicit issuer and audience claims reduce cross-service token confusion.',
    });
  }

  const hasCrit = findings.some((f) => f.severity === 'critical');
  const hasWarn = findings.some((f) => f.severity === 'warning');
  return {
    decoded,
    findings,
    riskLevel: hasCrit ? 'High' : hasWarn ? 'Medium' : 'Low',
  };
}

// ============================================================================
// 7. SECURITY ANALYSIS (HEADERS, CSP, SRI)
// ============================================================================

export interface HeaderAuditItem {
  header: string;
  status: 'pass' | 'warning' | 'missing';
  value: string;
  recommendation: string;
  snippet: string;
}

export function analyzeSecurityHeaders(rawHeaders: string): {
  parsed: Record<string, string>;
  items: HeaderAuditItem[];
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
} {
  const parsed: Record<string, string> = {};
  const lines = rawHeaders.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || /^HTTP\/\d/i.test(trimmed)) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const name = trimmed.slice(0, colon).trim().toLowerCase();
    const val = trimmed.slice(colon + 1).trim();
    parsed[name] = parsed[name] ? `${parsed[name]}, ${val}` : val;
  }
  if (Object.keys(parsed).length === 0) {
    throw new Error('No valid HTTP headers found. Paste lines formatted as "Header-Name: value".');
  }

  const checks: HeaderAuditItem[] = [];
  let earned = 0;
  let maxScore = 0;

  const check = (
    header: string,
    weight: number,
    evaluator: (val: string | undefined) => { status: HeaderAuditItem['status']; recommendation: string; pts: number },
    snippet: string
  ) => {
    maxScore += weight;
    const val = parsed[header];
    const res = evaluator(val);
    earned += res.pts;
    checks.push({ header, status: res.status, value: val || '', recommendation: res.recommendation, snippet });
  };

  check(
    'content-security-policy',
    25,
    (v) => {
      if (!v) return { status: 'missing', recommendation: 'Add a restrictive CSP to mitigate XSS and data injection.', pts: 0 };
      if (/'unsafe-inline'|'unsafe-eval'/.test(v)) return { status: 'warning', recommendation: 'CSP present, but avoid unsafe-inline / unsafe-eval where possible.', pts: 14 };
      return { status: 'pass', recommendation: 'CSP header is set without unsafe script keywords.', pts: 25 };
    },
    "Content-Security-Policy: default-src 'self'; object-src 'none'; frame-ancestors 'none'"
  );

  check(
    'strict-transport-security',
    20,
    (v) => {
      if (!v) return { status: 'missing', recommendation: 'Enable HSTS to force HTTPS connections.', pts: 0 };
      const m = v.match(/max-age\s*=\s*(\d+)/i);
      const age = m ? Number(m[1]) : 0;
      if (age < 15552000) return { status: 'warning', recommendation: 'HSTS max-age is shorter than 180 days (recommended: 31536000).', pts: 12 };
      return { status: 'pass', recommendation: 'Strong HSTS policy configured.', pts: 20 };
    },
    'Strict-Transport-Security: max-age=31536000; includeSubDomains; preload'
  );

  check(
    'x-content-type-options',
    15,
    (v) => {
      if (!v) return { status: 'missing', recommendation: 'Set nosniff to prevent MIME-type sniffing attacks.', pts: 0 };
      return v.toLowerCase() === 'nosniff'
        ? { status: 'pass', recommendation: 'MIME sniffing disabled correctly.', pts: 15 }
        : { status: 'warning', recommendation: 'Expected exact value "nosniff".', pts: 5 };
    },
    'X-Content-Type-Options: nosniff'
  );

  check(
    'x-frame-options',
    10,
    (v) => {
      const csp = parsed['content-security-policy'] || '';
      if (!v && /frame-ancestors/i.test(csp)) {
        return { status: 'pass', recommendation: 'Covered by CSP frame-ancestors directive.', pts: 10 };
      }
      if (!v) return { status: 'missing', recommendation: 'Prevent clickjacking via DENY / SAMEORIGIN or CSP frame-ancestors.', pts: 0 };
      return /^(deny|sameorigin)$/i.test(v)
        ? { status: 'pass', recommendation: 'Clickjacking protection enabled.', pts: 10 }
        : { status: 'warning', recommendation: 'Use DENY or SAMEORIGIN.', pts: 4 };
    },
    'X-Frame-Options: DENY'
  );

  check(
    'referrer-policy',
    10,
    (v) => {
      if (!v) return { status: 'missing', recommendation: 'Control Referer leakage across origins.', pts: 0 };
      if (/unsafe-url/i.test(v)) return { status: 'warning', recommendation: 'Avoid unsafe-url; use strict-origin-when-cross-origin or no-referrer.', pts: 3 };
      return { status: 'pass', recommendation: 'Referrer policy is configured.', pts: 10 };
    },
    'Referrer-Policy: strict-origin-when-cross-origin'
  );

  check(
    'permissions-policy',
    10,
    (v) =>
      v
        ? { status: 'pass', recommendation: 'Browser feature restrictions configured.', pts: 10 }
        : { status: 'missing', recommendation: 'Restrict sensitive APIs (camera, microphone, geolocation).', pts: 0 },
    'Permissions-Policy: camera=(), microphone=(), geolocation=()'
  );

  check(
    'cross-origin-opener-policy',
    10,
    (v) =>
      v
        ? { status: 'pass', recommendation: 'Cross-origin browsing context isolation configured.', pts: 10 }
        : { status: 'missing', recommendation: 'Consider same-origin to harden against XS-Leaks.', pts: 0 },
    'Cross-Origin-Opener-Policy: same-origin'
  );

  const score = Math.round((earned / maxScore) * 100);
  const grade: 'A' | 'B' | 'C' | 'D' | 'F' =
    score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 55 ? 'C' : score >= 35 ? 'D' : 'F';

  return { parsed, items: checks, score, grade };
}

export interface CspEvaluationFinding {
  severity: 'high' | 'medium' | 'low' | 'pass';
  directive: string;
  message: string;
}

export function evaluateCsp(policy: string): {
  directives: Record<string, string[]>;
  findings: CspEvaluationFinding[];
  score: number;
} {
  const cleaned = policy.trim().replace(/^content-security-policy\s*:\s*/i, '');
  if (!cleaned) throw new Error('Paste a Content-Security-Policy header value.');

  const directives: Record<string, string[]> = {};
  for (const part of cleaned.split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const name = tokens[0].toLowerCase();
    directives[name] = tokens.slice(1);
  }
  if (Object.keys(directives).length === 0) {
    throw new Error('Could not parse any CSP directives.');
  }

  const findings: CspEvaluationFinding[] = [];
  let penalties = 0;

  const scriptSrc = directives['script-src'] || directives['default-src'] || [];
  if (scriptSrc.length === 0) {
    findings.push({ severity: 'high', directive: 'script-src / default-src', message: 'No script-src or default-src fallback is defined.' });
    penalties += 35;
  } else {
    if (scriptSrc.includes("'unsafe-inline'")) {
      const hasNonceOrHash = scriptSrc.some((t) => /^'(nonce|sha256|sha384|sha512)-/i.test(t));
      findings.push({
        severity: hasNonceOrHash ? 'low' : 'high',
        directive: 'script-src',
        message: hasNonceOrHash
          ? "'unsafe-inline' is present alongside a nonce/hash (modern browsers ignore it, remove if legacy support isn't needed)."
          : "'unsafe-inline' in script-src significantly weakens XSS protection.",
      });
      penalties += hasNonceOrHash ? 5 : 30;
    }
    if (scriptSrc.includes("'unsafe-eval'")) {
      findings.push({ severity: 'high', directive: 'script-src', message: "'unsafe-eval' permits dynamic code execution (eval, new Function)." });
      penalties += 25;
    }
    if (scriptSrc.includes('*') || scriptSrc.includes('https:') || scriptSrc.includes('http:')) {
      findings.push({ severity: 'high', directive: 'script-src', message: 'Wildcard or broad scheme source lets attackers load scripts from arbitrary hosts.' });
      penalties += 25;
    }
    if (scriptSrc.includes('data:')) {
      findings.push({ severity: 'high', directive: 'script-src', message: 'Allowing data: URIs for scripts enables XSS bypasses.' });
      penalties += 20;
    }
    if (!penalties) {
      findings.push({ severity: 'pass', directive: 'script-src', message: 'No unsafe inline/eval/wildcard script sources detected.' });
    }
  }

  const objSrc = directives['object-src'] || directives['default-src'] || [];
  if (!objSrc.includes("'none'")) {
    findings.push({ severity: 'medium', directive: 'object-src', message: "Consider setting object-src 'none' to block legacy plugins." });
    penalties += 10;
  } else {
    findings.push({ severity: 'pass', directive: 'object-src', message: "object-src 'none' is properly set." });
  }

  if (!directives['base-uri']) {
    findings.push({ severity: 'medium', directive: 'base-uri', message: "Missing base-uri directive (recommended: base-uri 'self' or 'none')." });
    penalties += 10;
  }
  if (!directives['frame-ancestors']) {
    findings.push({ severity: 'low', directive: 'frame-ancestors', message: "Missing frame-ancestors directive to guard against clickjacking." });
    penalties += 5;
  }
  if (cleaned.includes('http://')) {
    findings.push({ severity: 'medium', directive: 'mixed-content', message: 'Policy references insecure http:// origin.' });
    penalties += 10;
  }

  return { directives, findings, score: Math.max(0, Math.min(100, 100 - penalties)) };
}

export async function computeSriHash(
  bytes: Uint8Array,
  algorithm: 'SHA-256' | 'SHA-384' | 'SHA-512' = 'SHA-384'
): Promise<{ integrity: string; tagScript: string; tagStyle: string }> {
  const digest = await hashBytes(bytes, algorithm);
  const prefix = algorithm.toLowerCase().replace('-', '');
  const integrity = `${prefix}-${bytesToBase64(digest)}`;
  return {
    integrity,
    tagScript: `<script src="https://example.com/app.js" integrity="${integrity}" crossorigin="anonymous"></script>`,
    tagStyle: `<link rel="stylesheet" href="https://example.com/app.css" integrity="${integrity}" crossorigin="anonymous" />`,
  };
}

// ============================================================================
// 8. DATA PROTECTION (EMAIL & PII MASKER)
// ============================================================================

export function maskEmailAddress(
  email: string,
  opts: { keepStart?: number; keepEnd?: number; maskDomain?: boolean; maskChar?: string } = {}
): string {
  const trimmed = email.trim();
  const at = trimmed.indexOf('@');
  if (at <= 0 || at === trimmed.length - 1) return trimmed;
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  const mc = (opts.maskChar || '*').charAt(0) || '*';
  const keepStart = Math.max(0, Math.min(local.length, opts.keepStart ?? 2));
  const keepEnd = Math.max(0, Math.min(local.length - keepStart, opts.keepEnd ?? 1));
  const maskedLocal =
    local.length <= keepStart + keepEnd
      ? local.charAt(0) + mc.repeat(Math.max(1, local.length - 1))
      : local.slice(0, keepStart) + mc.repeat(Math.max(3, local.length - keepStart - keepEnd)) + local.slice(local.length - keepEnd);

  if (!opts.maskDomain) return `${maskedLocal}@${domain}`;
  const dot = domain.lastIndexOf('.');
  if (dot <= 0) return `${maskedLocal}@${mc.repeat(3)}`;
  const host = domain.slice(0, dot);
  const tld = domain.slice(dot);
  return `${maskedLocal}@${host.charAt(0)}${mc.repeat(Math.max(3, host.length - 1))}${tld}`;
}

export interface PiiMaskOptions {
  emails: boolean;
  phones: boolean;
  creditCards: boolean;
  nationalIds: boolean;
  ipv4: boolean;
  customPattern?: string;
  replacementLabel?: string;
}

export function maskPiiText(text: string, opts: PiiMaskOptions): { masked: string; counts: Record<string, number> } {
  const counts: Record<string, number> = {};
  let out = text;
  const repl = (label: string) => (opts.replacementLabel ? opts.replacementLabel : `[${label}]`);

  if (opts.emails) {
    let n = 0;
    out = out.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, (m) => {
      n++;
      return maskEmailAddress(m, { keepStart: 1, keepEnd: 0, maskDomain: false });
    });
    if (n) counts.Emails = n;
  }

  if (opts.creditCards) {
    let n = 0;
    out = out.replace(/\b(?:\d[ -]*?){13,16}\b/g, (m) => {
      const digits = m.replace(/\D/g, '');
      if (digits.length < 13 || digits.length > 16) return m;
      n++;
      return `****-****-****-${digits.slice(-4)}`;
    });
    if (n) counts['Card Numbers'] = n;
  }

  if (opts.nationalIds) {
    let n = 0;
    // SSN-like (123-45-6789) and 9/12-digit ID numbers (e.g., VN CCCD/CMND)
    out = out.replace(/\b\d{3}-\d{2}-\d{4}\b/g, () => {
      n++;
      return repl('REDACTED-ID');
    });
    out = out.replace(/\b(?<!\d)\d{12}(?!\d)\b/g, (m) => {
      n++;
      return `********${m.slice(-4)}`;
    });
    if (n) counts['National IDs'] = n;
  }

  if (opts.phones) {
    let n = 0;
    out = out.replace(/(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,4}(?!\w)/g, (m) => {
      const digits = m.replace(/\D/g, '');
      if (digits.length < 9 || digits.length > 13) return m;
      n++;
      return `${'*'.repeat(Math.max(4, digits.length - 3))}${digits.slice(-3)}`;
    });
    if (n) counts['Phone Numbers'] = n;
  }

  if (opts.ipv4) {
    let n = 0;
    out = out.replace(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, (m) => {
      n++;
      const parts = m.split('.');
      return `${parts[0]}.${parts[1]}.***.***`;
    });
    if (n) counts['IPv4 Addresses'] = n;
  }

  if (opts.customPattern?.trim()) {
    let re: RegExp;
    try {
      re = new RegExp(opts.customPattern.trim(), 'g');
    } catch {
      throw new Error('Custom regex pattern is invalid.');
    }
    let n = 0;
    out = out.replace(re, () => {
      n++;
      return repl('REDACTED');
    });
    if (n) counts['Custom Matches'] = n;
  }

  return { masked: out, counts };
}

// ============================================================================
// 9. TOKENS & IDENTIFIERS (UUID VALIDATOR & ULID GENERATOR)
// ============================================================================

export interface UuidValidationResult {
  input: string;
  valid: boolean;
  canonical: string;
  version: string;
  variant: string;
  reason?: string;
}

export function validateUuid(input: string): UuidValidationResult {
  const raw = input.trim();
  const stripped = raw.replace(/^urn:uuid:/i, '').replace(/^\{|\}$/g, '');
  const noHyphen = stripped.replace(/-/g, '');
  const isStrictHyphen = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(stripped);
  const isCompactHex = /^[0-9a-fA-F]{32}$/.test(stripped);

  if (!isStrictHyphen && !isCompactHex) {
    return {
      input: raw,
      valid: false,
      canonical: '',
      version: '—',
      variant: '—',
      reason: 'UUID must contain 32 hexadecimal digits (8-4-4-4-12 hyphenated or compact).',
    };
  }

  const h = noHyphen.toLowerCase();
  const canonical = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  if (h === '0'.repeat(32)) {
    return { input: raw, valid: true, canonical, version: 'Nil UUID (RFC 4122)', variant: 'Nil' };
  }
  if (h === 'f'.repeat(32)) {
    return { input: raw, valid: true, canonical, version: 'Max UUID (RFC 9562)', variant: 'Max' };
  }

  const verNibble = parseInt(h[12], 16);
  const varNibble = parseInt(h[16], 16);
  let variant = 'NCS / Reserved';
  if ((varNibble & 0x8) === 0) variant = 'NCS Backward Compatible (0xxx)';
  else if ((varNibble & 0xc) === 0x8) variant = 'RFC 4122 / RFC 9562 (10xx)';
  else if ((varNibble & 0xe) === 0xc) variant = 'Microsoft GUID (110x)';
  else variant = 'Future Reserved (111x)';

  const versionLabel =
    verNibble >= 1 && verNibble <= 8
      ? `v${verNibble}`
      : `Non-standard nibble (${h[12]})`;

  return { input: raw, valid: true, canonical, version: versionLabel, variant };
}

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function encodeCrockfordTime(ms: number): string {
  let time = Math.floor(ms);
  const chars = new Array<string>(10);
  for (let i = 9; i >= 0; i--) {
    chars[i] = CROCKFORD[time % 32];
    time = Math.floor(time / 32);
  }
  return chars.join('');
}

let lastUlidTime = -1;
let lastUlidRand: Uint8Array | null = null;

export function generateUlid(opts: { timestampMs?: number; monotonic?: boolean } = {}): string {
  const now = Math.floor(opts.timestampMs ?? Date.now());
  if (opts.monotonic && now === lastUlidTime && lastUlidRand) {
    const next = new Uint8Array(lastUlidRand);
    for (let i = 15; i >= 0; i--) {
      if (next[i] < 31) {
        next[i] += 1;
        break;
      }
      next[i] = 0;
    }
    lastUlidRand = next;
    return encodeCrockfordTime(now) + Array.from(next, (v) => CROCKFORD[v]).join('');
  }
  const bytes = randomBytes(16);
  const rand = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    rand[i] = bytes[i] & 31;
  }
  if (opts.monotonic) {
    lastUlidTime = now;
    lastUlidRand = rand;
  }
  return encodeCrockfordTime(now) + Array.from(rand, (v) => CROCKFORD[v]).join('');
}

export function decodeUlidTimestamp(ulid: string): Date | null {
  const clean = ulid.trim().toUpperCase();
  if (!/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(clean)) return null;
  let ms = 0;
  for (let i = 0; i < 10; i++) {
    const idx = CROCKFORD.indexOf(clean[i]);
    if (idx === -1) return null;
    ms = ms * 32 + idx;
  }
  return new Date(ms);
}

// ============================================================================
// 10. CERTIFICATES & PUBLIC KEY INSPECTOR (ASN.1 DER / PEM)
// ============================================================================

interface Asn1Node {
  tag: number;
  valueStart: number;
  valueEnd: number;
  children?: Asn1Node[];
}

function parseAsn1Der(bytes: Uint8Array, offset: number, limit: number): Asn1Node {
  if (offset + 2 > limit) throw new Error('Truncated ASN.1 structure.');
  const tag = bytes[offset];
  const lenByte = bytes[offset + 1];
  let headerLen = 2;
  let length = 0;
  if (lenByte < 0x80) {
    length = lenByte;
  } else {
    const numOctets = lenByte & 0x7f;
    if (numOctets === 0 || numOctets > 4 || offset + 2 + numOctets > limit) {
      throw new Error('Invalid ASN.1 length encoding.');
    }
    headerLen = 2 + numOctets;
    for (let i = 0; i < numOctets; i++) {
      length = (length << 8) | bytes[offset + 2 + i];
    }
  }
  const valueStart = offset + headerLen;
  const valueEnd = Math.min(limit, valueStart + length);
  const node: Asn1Node = { tag, valueStart, valueEnd };
  if ((tag & 0x20) !== 0) {
    node.children = [];
    let cursor = valueStart;
    while (cursor < valueEnd) {
      const child = parseAsn1Der(bytes, cursor, valueEnd);
      node.children.push(child);
      if (child.valueEnd <= cursor) break;
      cursor = child.valueEnd;
    }
  }
  return node;
}

function decodeOidDer(bytes: Uint8Array, start: number, end: number): string {
  if (start >= end) return '';
  const first = bytes[start];
  const parts = [Math.floor(first / 40), first % 40];
  let val = 0;
  for (let i = start + 1; i < end; i++) {
    val = (val << 7) | (bytes[i] & 0x7f);
    if ((bytes[i] & 0x80) === 0) {
      parts.push(val);
      val = 0;
    }
  }
  return parts.join('.');
}

const DER_OID_NAMES: Record<string, string> = {
  '2.5.4.3': 'CN',
  '2.5.4.6': 'C',
  '2.5.4.7': 'L',
  '2.5.4.8': 'ST',
  '2.5.4.10': 'O',
  '2.5.4.11': 'OU',
  '1.2.840.113549.1.1.1': 'RSA',
  '1.2.840.113549.1.1.10': 'RSASSA-PSS',
  '1.2.840.113549.1.1.11': 'SHA256withRSA',
  '1.2.840.113549.1.1.12': 'SHA384withRSA',
  '1.2.840.113549.1.1.13': 'SHA512withRSA',
  '1.2.840.10045.2.1': 'EC (Elliptic Curve)',
  '1.2.840.10045.3.1.7': 'P-256 (secp256r1 / prime256v1)',
  '1.3.132.0.34': 'P-384 (secp384r1)',
  '1.3.132.0.35': 'P-521 (secp521r1)',
  '1.3.132.0.10': 'secp256k1',
  '1.3.101.110': 'X25519',
  '1.3.101.112': 'Ed25519',
  '1.3.101.113': 'Ed448',
  '1.2.840.10045.4.3.2': 'ECDSAwithSHA256',
  '1.2.840.10045.4.3.3': 'ECDSAwithSHA384',
};

function decodeDn(bytes: Uint8Array, node: Asn1Node): string {
  const parts: string[] = [];
  const td = new TextDecoder();
  for (const rdn of node.children || []) {
    for (const atv of rdn.children || []) {
      const oidNode = atv.children?.[0];
      const valNode = atv.children?.[1];
      if (!oidNode || !valNode) continue;
      const oid = decodeOidDer(bytes, oidNode.valueStart, oidNode.valueEnd);
      parts.push(`${DER_OID_NAMES[oid] || oid}=${td.decode(bytes.subarray(valNode.valueStart, valNode.valueEnd))}`);
    }
  }
  return parts.join(', ');
}

function decodeDerTime(bytes: Uint8Array, node: Asn1Node): string {
  const raw = new TextDecoder().decode(bytes.subarray(node.valueStart, node.valueEnd));
  if (node.tag === 0x17 && raw.length >= 13) {
    const yy = Number(raw.slice(0, 2));
    const yyyy = yy >= 50 ? 1900 + yy : 2000 + yy;
    return `${yyyy}-${raw.slice(2, 4)}-${raw.slice(4, 6)} ${raw.slice(6, 8)}:${raw.slice(8, 10)}:${raw.slice(10, 12)} UTC`;
  }
  if (node.tag === 0x18 && raw.length >= 15) {
    return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)} ${raw.slice(8, 10)}:${raw.slice(10, 12)}:${raw.slice(12, 14)} UTC`;
  }
  return raw;
}

export interface PemBlockSummary {
  index: number;
  label: string;
  isPrivateKey: boolean;
  derBytes: number;
  sha256Fingerprint: string;
  details: Array<{ label: string; value: string }>;
}

export async function parsePemBlocks(pemInput: string): Promise<PemBlockSummary[]> {
  if (!pemInput.trim()) throw new Error('Paste one or more PEM blocks to decode.');
  const re = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]+?)-----END \1-----/g;
  const results: PemBlockSummary[] = [];
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = re.exec(pemInput)) !== null) {
    idx++;
    const label = match[1].trim();
    const isPrivateKey = /PRIVATE KEY/i.test(label);
    const der = base64ToBytes(match[2]);
    const fp = await hashBytes(der, 'SHA-256');
    const details: Array<{ label: string; value: string }> = [
      { label: 'PEM Type', value: label },
      { label: 'DER Size', value: `${der.length} bytes` },
    ];

    if (isPrivateKey) {
      details.push({
        label: 'Privacy Warning',
        value: 'Private key detected. Contents are intentionally withheld from display for safety and never leave your browser.',
      });
    } else {
      try {
        const root = parseAsn1Der(der, 0, der.length);
        if (label === 'CERTIFICATE' && root.children?.[0]?.children) {
          const tbs = root.children[0].children;
          let i = 0;
          let version = 'v1';
          if (tbs[0].tag === 0xa0) {
            const vn = tbs[0].children?.[0];
            version = vn ? `v${der[vn.valueStart] + 1}` : 'v3';
            i = 1;
          }
          const sigOid = tbs[i + 1]?.children?.[0]
            ? decodeOidDer(der, tbs[i + 1].children![0].valueStart, tbs[i + 1].children![0].valueEnd)
            : '';
          details.push({ label: 'X.509 Version', value: version });
          if (tbs[i]) details.push({ label: 'Serial', value: bytesToColonHex(der.subarray(tbs[i].valueStart, tbs[i].valueEnd)) });
          if (sigOid) details.push({ label: 'Signature Alg', value: DER_OID_NAMES[sigOid] || sigOid });
          if (tbs[i + 2]) details.push({ label: 'Issuer', value: decodeDn(der, tbs[i + 2]) });
          if (tbs[i + 3]?.children?.[0]) details.push({ label: 'Not Before', value: decodeDerTime(der, tbs[i + 3].children![0]) });
          if (tbs[i + 3]?.children?.[1]) details.push({ label: 'Not After', value: decodeDerTime(der, tbs[i + 3].children![1]) });
          if (tbs[i + 4]) details.push({ label: 'Subject', value: decodeDn(der, tbs[i + 4]) });
        } else if (label === 'PUBLIC KEY' && root.children?.[0]?.children) {
          const algOid = root.children[0].children[0]
            ? decodeOidDer(der, root.children[0].children[0].valueStart, root.children[0].children[0].valueEnd)
            : '';
          const paramNode = root.children[0].children[1];
          const paramOid = paramNode && paramNode.tag === 0x06
            ? decodeOidDer(der, paramNode.valueStart, paramNode.valueEnd)
            : '';
          details.push({ label: 'Algorithm', value: DER_OID_NAMES[algOid] || algOid || 'Unknown' });
          if (paramOid) details.push({ label: 'Curve / Parameter', value: DER_OID_NAMES[paramOid] || paramOid });
        } else if (label === 'CERTIFICATE REQUEST' && root.children?.[0]?.children) {
          const reqInfo = root.children[0].children;
          if (reqInfo[1]) details.push({ label: 'Subject', value: decodeDn(der, reqInfo[1]) });
          const sigOid = root.children[1]?.children?.[0]
            ? decodeOidDer(der, root.children[1].children[0].valueStart, root.children[1].children[0].valueEnd)
            : '';
          if (sigOid) details.push({ label: 'Signature Alg', value: DER_OID_NAMES[sigOid] || sigOid });
        } else {
          details.push({ label: 'ASN.1 Root Tag', value: `0x${root.tag.toString(16).toUpperCase()} (${root.children?.length ?? 0} children)` });
        }
      } catch (e) {
        details.push({ label: 'Parse Note', value: e instanceof Error ? e.message : 'Unable to parse ASN.1 structure.' });
      }
    }

    results.push({
      index: idx,
      label,
      isPrivateKey,
      derBytes: der.length,
      sha256Fingerprint: bytesToColonHex(fp),
      details,
    });
  }

  if (results.length === 0) {
    throw new Error('No valid PEM blocks found (expected -----BEGIN ...----- and matching -----END ...-----).');
  }
  return results;
}

export interface PublicKeyInfo {
  format: string;
  algorithm: string;
  curveOrBits: string;
  derBytes: number;
  sha256Fingerprint: string;
  sha1Fingerprint: string;
  exponent?: string;
}

export async function inspectPublicKey(pem: string): Promise<PublicKeyInfo> {
  if (!pem.trim()) throw new Error('Paste a PEM public key (PUBLIC KEY or RSA PUBLIC KEY).');
  if (/PRIVATE KEY/i.test(pem)) {
    throw new Error('This tool inspects public keys only. Do not paste private keys here.');
  }
  const spkiMatch = pem.match(/-----BEGIN PUBLIC KEY-----([\s\S]+?)-----END PUBLIC KEY-----/);
  const pkcs1Match = pem.match(/-----BEGIN RSA PUBLIC KEY-----([\s\S]+?)-----END RSA PUBLIC KEY-----/);

  if (!spkiMatch && !pkcs1Match) {
    throw new Error('Expected -----BEGIN PUBLIC KEY----- (SPKI) or -----BEGIN RSA PUBLIC KEY----- (PKCS#1).');
  }

  const der = base64ToBytes((spkiMatch || pkcs1Match)![1]);
  const fp256 = await hashBytes(der, 'SHA-256');
  const fp1 = await hashBytes(der, 'SHA-1');

  const root = parseAsn1Der(der, 0, der.length);
  if (root.tag !== 0x30) throw new Error('Invalid ASN.1 SEQUENCE in public key.');

  let algorithm = 'Unknown';
  let curveOrBits = 'Unknown';
  let exponent: string | undefined;

  if (pkcs1Match && root.children && root.children.length >= 2) {
    algorithm = 'RSA (PKCS#1)';
    let modStart = root.children[0].valueStart;
    if (der[modStart] === 0x00) modStart++;
    const modLen = root.children[0].valueEnd - modStart;
    curveOrBits = `${modLen * 8} bits`;
    let exp = 0;
    for (let i = root.children[1].valueStart; i < root.children[1].valueEnd; i++) {
      exp = exp * 256 + der[i];
    }
    exponent = String(exp);
  } else if (spkiMatch && root.children && root.children.length >= 2) {
    const algSeq = root.children[0];
    const algOid = algSeq.children?.[0]
      ? decodeOidDer(der, algSeq.children[0].valueStart, algSeq.children[0].valueEnd)
      : '';
    algorithm = DER_OID_NAMES[algOid] || algOid || 'Unknown';
    const paramNode = algSeq.children?.[1];
    const bitStr = root.children[1];

    if (algOid === '1.2.840.113549.1.1.1' && bitStr.tag === 0x03) {
      // Skip unused-bits byte inside BIT STRING
      const innerStart = bitStr.valueStart + 1;
      const rsaRoot = parseAsn1Der(der, innerStart, bitStr.valueEnd);
      if (rsaRoot.children && rsaRoot.children.length >= 2) {
        let modStart = rsaRoot.children[0].valueStart;
        if (der[modStart] === 0x00) modStart++;
        curveOrBits = `${(rsaRoot.children[0].valueEnd - modStart) * 8} bits`;
        let exp = 0;
        for (let i = rsaRoot.children[1].valueStart; i < rsaRoot.children[1].valueEnd; i++) {
          exp = exp * 256 + der[i];
        }
        exponent = String(exp);
      }
    } else if (paramNode && paramNode.tag === 0x06) {
      const paramOid = decodeOidDer(der, paramNode.valueStart, paramNode.valueEnd);
      curveOrBits = DER_OID_NAMES[paramOid] || paramOid;
    } else if (bitStr.tag === 0x03) {
      curveOrBits = `${(bitStr.valueEnd - bitStr.valueStart - 1) * 8} raw key bits`;
    }
  }

  return {
    format: spkiMatch ? 'X.509 SPKI (PUBLIC KEY)' : 'PKCS#1 (RSA PUBLIC KEY)',
    algorithm,
    curveOrBits,
    derBytes: der.length,
    sha256Fingerprint: bytesToColonHex(fp256),
    sha1Fingerprint: bytesToColonHex(fp1),
    exponent,
  };
}
