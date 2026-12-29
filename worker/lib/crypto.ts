const enc = new TextEncoder()
const dec = new TextDecoder()

export function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (const b of arr) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromB64(s: string): Uint8Array {
  const norm = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(norm + '==='.slice((norm.length + 3) % 4))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function randomToken(bytes = 32): string {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)))
}

export function newId(): string {
  return crypto.randomUUID()
}

export async function sha256(text: string): Promise<string> {
  return b64url(await crypto.subtle.digest('SHA-256', enc.encode(text)))
}

let keyCache: { raw: string; key: CryptoKey } | null = null
async function aesKey(raw: string): Promise<CryptoKey> {
  if (keyCache?.raw === raw) return keyCache.key
  const bytes = fromB64(raw)
  if (bytes.length !== 32) throw new Error('TOKEN_KEY must be 32 bytes, base64')
  const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt'])
  keyCache = { raw, key }
  return key
}

/** AES-256-GCM. Output: base64url(iv).base64url(ciphertext). */
export async function encrypt(plain: string, rawKey: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(rawKey), enc.encode(plain))
  return `${b64url(iv)}.${b64url(ct)}`
}

export async function decrypt(blob: string, rawKey: string): Promise<string> {
  const [iv, ct] = blob.split('.')
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, await aesKey(rawKey), fromB64(ct))
  return dec.decode(pt)
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
