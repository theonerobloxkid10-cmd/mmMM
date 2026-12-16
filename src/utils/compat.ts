export interface DeviceCapabilities {
  deviceMemoryGB: number | null;
  hardwareConcurrency: number | null;
  maxTextureSize: number;
  webglVersion: 2 | 1 | 0;
  isMobile: boolean;
  isLowTier: boolean;
}

export interface DeviceTierInput {
  deviceMemoryGB: number | null;
  hardwareConcurrency: number | null;
  maxTextureSize: number;
  webglVersion: 2 | 1 | 0;
  isMobile: boolean;
}

const memoryStorageFallback = new Map<string, string>();

/**
 * Pure classification logic for adaptive performance / Lite Mode defaults.
 * Low-tier triggers when RAM <= 2GB, CPU <= 4 cores, GPU max texture <= 2048,
 * or WebGL 2 is unavailable (e.g., iOS 10.1 / Android 8.1 / older Windows 7 PCs).
 */
export function classifyDeviceTier(input: DeviceTierInput): boolean {
  if (input.webglVersion < 2) return true;
  if (input.deviceMemoryGB !== null && input.deviceMemoryGB <= 2) return true;
  if (input.hardwareConcurrency !== null && input.hardwareConcurrency <= 4) return true;
  if (input.maxTextureSize > 0 && input.maxTextureSize <= 2048) return true;
  if (input.isMobile && input.deviceMemoryGB === null) return true;
  return false;
}

export function detectDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      deviceMemoryGB: null,
      hardwareConcurrency: null,
      maxTextureSize: 4096,
      webglVersion: 2,
      isMobile: false,
      isLowTier: false,
    };
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const deviceMemoryGB = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;
  const hardwareConcurrency =
    typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null;
  const ua = navigator.userAgent || '';
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);

  let webglVersion: 2 | 1 | 0 = 0;
  let maxTextureSize = 2048;

  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2');
    if (gl2) {
      webglVersion = 2;
      maxTextureSize = Number(gl2.getParameter(gl2.MAX_TEXTURE_SIZE)) || 4096;
      const lose = gl2.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    } else {
      const gl1 =
        (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
        (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
      if (gl1) {
        webglVersion = 1;
        maxTextureSize = Number(gl1.getParameter(gl1.MAX_TEXTURE_SIZE)) || 2048;
        const lose = gl1.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      }
    }
  } catch {
    webglVersion = 0;
    maxTextureSize = 0;
  }

  const isLowTier = classifyDeviceTier({
    deviceMemoryGB,
    hardwareConcurrency,
    maxTextureSize,
    webglVersion,
    isMobile,
  });

  return {
    deviceMemoryGB,
    hardwareConcurrency,
    maxTextureSize,
    webglVersion,
    isMobile,
    isLowTier,
  };
}

/**
 * Safari Private Browsing (iOS 10.1) & locked-down WebViews throw on storage access.
 */
export function safeStorageGet(key: string, useSession = false): string | null {
  try {
    if (typeof window === 'undefined') return memoryStorageFallback.get(key) ?? null;
    const store = useSession ? window.sessionStorage : window.localStorage;
    return store.getItem(key);
  } catch {
    return memoryStorageFallback.get(key) ?? null;
  }
}

export function safeStorageSet(key: string, value: string, useSession = false): boolean {
  memoryStorageFallback.set(key, value);
  try {
    if (typeof window === 'undefined') return false;
    const store = useSession ? window.sessionStorage : window.localStorage;
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeStorageRemove(key: string, useSession = false): void {
  memoryStorageFallback.delete(key);
  try {
    if (typeof window === 'undefined') return;
    const store = useSession ? window.sessionStorage : window.localStorage;
    store.removeItem(key);
  } catch {
    // ignore
  }
}

/**
 * Bounded Undo/Redo stack helper (default 15 steps on low-RAM/Lite Mode, 25 standard).
 */
export function pushBoundedHistory<T>(stack: T[], entry: T, maxItems: number): T[] {
  const next = [...stack, entry];
  while (next.length > maxItems) {
    next.shift();
  }
  return next;
}

/**
 * Pure-JS FIPS 180-4 SHA-256 implementation for older browsers or non-HTTPS origins
 * where window.crypto.subtle is unavailable.
 */
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function encodeUtf8Bytes(input: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input);
  }
  const utf8: number[] = [];
  for (let i = 0; i < input.length; i++) {
    let charcode = input.charCodeAt(i);
    if (charcode < 0x80) utf8.push(charcode);
    else if (charcode < 0x800) {
      utf8.push(0xc0 | (charcode >> 6), 0x80 | (charcode & 0x3f));
    } else if (charcode < 0xd800 || charcode >= 0xe000) {
      utf8.push(0xe0 | (charcode >> 12), 0x80 | ((charcode >> 6) & 0x3f), 0x80 | (charcode & 0x3f));
    } else {
      i++;
      charcode = 0x10000 + (((charcode & 0x3ff) << 10) | (input.charCodeAt(i) & 0x3ff));
      utf8.push(
        0xf0 | (charcode >> 18),
        0x80 | ((charcode >> 12) & 0x3f),
        0x80 | ((charcode >> 6) & 0x3f),
        0x80 | (charcode & 0x3f)
      );
    }
  }
  return new Uint8Array(utf8);
}

export function sha256PureJs(input: string): Uint8Array {
  const bytes = encodeUtf8Bytes(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  padded[paddedLen - 8] = (highBits >>> 24) & 0xff;
  padded[paddedLen - 7] = (highBits >>> 16) & 0xff;
  padded[paddedLen - 6] = (highBits >>> 8) & 0xff;
  padded[paddedLen - 5] = highBits & 0xff;
  padded[paddedLen - 4] = (lowBits >>> 24) & 0xff;
  padded[paddedLen - 3] = (lowBits >>> 16) & 0xff;
  padded[paddedLen - 2] = (lowBits >>> 8) & 0xff;
  padded[paddedLen - 1] = lowBits & 0xff;

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Int32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const idx = offset + i * 4;
      w[i] =
        (padded[idx] << 24) |
        (padded[idx + 1] << 16) |
        (padded[idx + 2] << 8) |
        padded[idx + 3];
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }

    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
    h5 = (h5 + f) | 0;
    h6 = (h6 + g) | 0;
    h7 = (h7 + h) | 0;
  }

  const out = new Uint8Array(32);
  const words = [h0, h1, h2, h3, h4, h5, h6, h7];
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (words[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (words[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (words[i] >>> 8) & 0xff;
    out[i * 4 + 3] = words[i] & 0xff;
  }
  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(bin)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export async function sha256Bytes(input: string): Promise<Uint8Array> {
  if (
    typeof window !== 'undefined' &&
    window.crypto &&
    window.crypto.subtle &&
    typeof window.crypto.subtle.digest === 'function'
  ) {
    try {
      const data = encodeUtf8Bytes(input);
      const buf = await window.crypto.subtle.digest('SHA-256', data.buffer as ArrayBuffer);
      return new Uint8Array(buf);
    } catch {
      // Fallback to pure JS if subtle fails in insecure context
    }
  }
  return sha256PureJs(input);
}

export async function sha256Hex(input: string): Promise<string> {
  return bytesToHex(await sha256Bytes(input));
}

export async function sha256Base64Url(input: string): Promise<string> {
  return bytesToBase64Url(await sha256Bytes(input));
}

let cachedWebpSupport: boolean | null = null;

export function supportsCanvasWebP(): boolean {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const url = c.toDataURL('image/webp');
    cachedWebpSupport = url.indexOf('data:image/webp') === 0;
  } catch {
    cachedWebpSupport = false;
  }
  return cachedWebpSupport;
}

/**
 * Compresses canvas layers for lightweight multiplayer WebSocket sync & undo memory.
 * Keeps lossless PNG strictly for final Roblox export.
 * Preserves alpha channel cleanly: uses WebP when supported, else PNG on transparent layers
 * or compressed JPEG for opaque 3D albedo snapshots.
 */
export function compressCanvasForSync(
  canvas: HTMLCanvasElement,
  liteMode: boolean,
  hasTransparency = true
): string {
  try {
    const quality = liteMode ? 0.68 : 0.82;
    if (supportsCanvasWebP()) {
      return canvas.toDataURL('image/webp', quality);
    }
    if (!hasTransparency) {
      return canvas.toDataURL('image/jpeg', quality);
    }
  } catch {
    // Fallback to PNG below
  }
  return canvas.toDataURL('image/png');
}

/**
 * Downscales & compresses moodboard / AI preview thumbnails so low-RAM rooms
 * don't sync multi-megabyte data URLs across sockets.
 */
export function compressImageUrlThumbnail(
  imageUrl: string,
  maxSize = 256,
  liteMode = false
): Promise<string> {
  return new Promise((resolve) => {
    if (!imageUrl || imageUrl.startsWith('data:image/svg+xml')) {
      resolve(imageUrl);
      return;
    }
    if (typeof document === 'undefined') {
      resolve(imageUrl);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || maxSize;
        const h = img.naturalHeight || img.height || maxSize;
        const scale = Math.min(1, maxSize / Math.max(w, h));
        const targetW = Math.max(16, Math.round(w * scale));
        const targetH = Math.max(16, Math.round(h * scale));

        const c = document.createElement('canvas');
        c.width = targetW;
        c.height = targetH;
        const ctx = c.getContext('2d');
        if (!ctx) {
          resolve(imageUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const q = liteMode ? 0.65 : 0.78;
        if (supportsCanvasWebP()) {
          resolve(c.toDataURL('image/webp', q));
        } else {
          resolve(c.toDataURL('image/jpeg', q));
        }
      } catch {
        // Cross-origin image tainted canvas -> return original URL safely
        resolve(imageUrl);
      }
    };
    img.onerror = () => resolve(imageUrl);
    img.src = imageUrl;
  });
}
