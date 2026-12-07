/*
 * İz lisansı. mehmetizzetvardar.com'daki ortak lisansla aynı sistem:
 *   Kod: ISG-<yük>.<imza>  yük = '3|ad|başlangıç|bitiş|seri|e-posta|kapsam'
 *   İmza: ECDSA P-256 / SHA-256 (WebCrypto biçimi, 64 bayt r||s). Burada yalnızca AÇIK anahtar var.
 *   Kapsam 'iz' ya da 'hepsi' olmalı.
 * E-posta doğrulaması: site (mehmetizzetvardar.com/iz/dogrula/) Google ile giriş yaptırır ve
 * Google'ın imzalı kimlik belgesini (JWT) iz://lisans?tok=... ile uygulamaya geri verir.
 * Uygulama belgenin Google imzasını (RS256) Google'ın açık anahtarlarıyla denetler.
 * Lisans bu cihazda saklanır; sonraki açılışlar internetsiz çalışır. Alışkanlık kayıtlarına dokunmaz.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { p256 } from '@noble/curves/nist.js';
import { sha256 } from '@noble/hashes/sha2.js';

const PUB_X = 'PrPqWosV22zWm2ApN3uEMedXj_qAy6ft1aQbCSoGQGg';
const PUB_Y = 'DMADlHPY4yKP_mJDY-FNCgMsykgq3uTvhMech_Js2ss';
export const GOOGLE_CID = '998180057369-ktpdcdtqa17n68mfscnm5flp6kffjghh.apps.googleusercontent.com';
export const VERIFY_URL = 'https://mehmetizzetvardar.com/iz/dogrula/';
export const OWNER = 'Mehmet İzzet Vardar';
const STORE = 'iz.lisans.v1';
const APP = 'iz';

export type License = {
  kod: string;
  ad: string;
  bas: Date;
  bit: Date;
  eposta: string;
  kapsam: string[];
};
export type Stored = { kod: string; onay?: string };

function b64uBytes(s: string): Uint8Array {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const clean = s.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of clean) {
    const v = abc.indexOf(ch);
    if (v < 0) throw new Error('b64');
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}

function utf8(bytes: Uint8Array): string {
  // TextDecoder Hermes'te her sürümde yok; küçük bir UTF-8 çözücü
  let s = '';
  for (let i = 0; i < bytes.length; ) {
    const c = bytes[i++];
    if (c < 0x80) s += String.fromCharCode(c);
    else if (c < 0xe0) s += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i++] & 0x3f));
    else if (c < 0xf0) s += String.fromCharCode(((c & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
    else {
      const cp = ((c & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
      s += String.fromCodePoint(cp);
    }
  }
  return s;
}

function ymd(n: string): Date {
  return new Date(+n.slice(0, 4), +n.slice(4, 6) - 1, +n.slice(6, 8));
}
export function fmt(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}
export function hide(e: string): string {
  return e.replace(/^(.{2}).*(@.*)$/, '$1***$2');
}

const PUB = (() => {
  const x = b64uBytes(PUB_X);
  const y = b64uBytes(PUB_Y);
  const k = new Uint8Array(65);
  k[0] = 4;
  k.set(x, 1);
  k.set(y, 33);
  return k;
})();

/** Kodu çöz ve imzasını denetle. Tarih ve kapsam ayrı (check). */
export function parse(code: string): { ok: true; lic: License } | { ok: false; msg: string } {
  code = String(code || '').replace(/\s+/g, '');
  const m = /^ISG-([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(code);
  if (!m) return { ok: false, msg: 'Kod biçimi tanınmadı. Kodu eksiksiz kopyaladığından emin ol.' };
  let payload: Uint8Array, sig: Uint8Array;
  try {
    payload = b64uBytes(m[1]);
    sig = b64uBytes(m[2]);
  } catch {
    return { ok: false, msg: 'Kod bozuk görünüyor.' };
  }
  let good = false;
  try {
    good = p256.verify(sig, payload, PUB, { lowS: false });
  } catch {
    good = false;
  }
  if (!good) return { ok: false, msg: 'Bu lisans kodu geçerli değil.' };
  const p = utf8(payload).split('|');
  if (p[0] !== '3' || p.length < 7) return { ok: false, msg: 'Bu kod İz için kullanılamıyor. Yeni bir kod iste.' };
  return {
    ok: true,
    lic: {
      kod: code,
      ad: p[1],
      bas: ymd(p[2]),
      bit: ymd(p[3]),
      eposta: String(p[5] || '').toLowerCase(),
      kapsam: String(p[6] || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    },
  };
}

/** Kapsam ve tarih denetimi */
export function check(lic: License): { ok: true } | { ok: false; msg: string; expired?: boolean } {
  if (!(lic.kapsam.includes('hepsi') || lic.kapsam.includes(APP)))
    return { ok: false, msg: 'Bu lisans İz için değil. Yeni kod için ' + OWNER + ' ile iletişime geç.' };
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (now < lic.bas) return { ok: false, msg: `Lisansın ${fmt(lic.bas)} tarihinde başlayacak.` };
  if (now > lic.bit)
    return {
      ok: false,
      expired: true,
      msg: `Lisans süren ${fmt(lic.bit)} tarihinde doldu. Alışkanlıkların yerinde duruyor; yeni kod için ${OWNER} ile iletişime geç.`,
    };
  return { ok: true };
}

export async function loadStored(): Promise<Stored | null> {
  try {
    const raw = await AsyncStorage.getItem(STORE);
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}
export async function saveStored(s: Stored): Promise<void> {
  try {
    await AsyncStorage.setItem(STORE, JSON.stringify(s));
  } catch {}
}

/** Açılışta: kayıtlı lisans geçerli ve e-postası onaylı mı? */
export async function current(): Promise<
  { state: 'ok'; lic: License } | { state: 'need'; lic?: License; msg?: string; needGoogle?: boolean }
> {
  const s = await loadStored();
  if (!s?.kod) return { state: 'need' };
  const r = parse(s.kod);
  if (!r.ok) return { state: 'need', msg: r.msg };
  const c = check(r.lic);
  if (!c.ok) return { state: 'need', msg: c.msg };
  if (r.lic.eposta && s.onay !== r.lic.eposta) return { state: 'need', lic: r.lic, needGoogle: true };
  return { state: 'ok', lic: r.lic };
}

/* ---------- Google kimlik belgesi (JWT, RS256) doğrulaması ---------- */

function bytesToBig(b: Uint8Array): bigint {
  let n = 0n;
  for (const x of b) n = (n << 8n) | BigInt(x);
  return n;
}
function modPow(b: bigint, e: bigint, m: bigint): bigint {
  let r = 1n;
  b %= m;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m;
    e >>= 1n;
    b = (b * b) % m;
  }
  return r;
}
const SHA256_PREFIX = [0x30, 0x31, 0x30, 0x0d, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01, 0x05, 0x00, 0x04, 0x20];

function rs256Verify(data: Uint8Array, sig: Uint8Array, nB64: string, eB64: string): boolean {
  const nBytes = b64uBytes(nB64);
  const n = bytesToBig(nBytes);
  const e = bytesToBig(b64uBytes(eB64));
  const k = nBytes[0] === 0 ? nBytes.length - 1 : nBytes.length;
  const m = modPow(bytesToBig(sig), e, n);
  // beklenen: 00 01 FF..FF 00 || DigestInfo(SHA-256) || hash
  const h = sha256(data);
  const t = [...SHA256_PREFIX, ...h];
  const em: number[] = [0, 1];
  for (let i = 0; i < k - t.length - 3; i++) em.push(0xff);
  em.push(0, ...t);
  return m === bytesToBig(new Uint8Array(em));
}

/** Google'dan gelen belgeyi denetle; geçerliyse belgedeki e-postayı döndür. */
export async function verifyGoogleToken(tok: string): Promise<{ ok: true; email: string } | { ok: false; msg: string }> {
  const parts = tok.split('.');
  if (parts.length !== 3) return { ok: false, msg: 'Google doğrulaması okunamadı. Tekrar dene.' };
  let header: { kid?: string; alg?: string }, body: Record<string, unknown>;
  try {
    header = JSON.parse(utf8(b64uBytes(parts[0])));
    body = JSON.parse(utf8(b64uBytes(parts[1])));
  } catch {
    return { ok: false, msg: 'Google doğrulaması okunamadı. Tekrar dene.' };
  }
  if (header.alg !== 'RS256') return { ok: false, msg: 'Google doğrulaması tanınmadı.' };
  let keys: { kid: string; n: string; e: string }[] = [];
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/certs');
    keys = ((await res.json()) as { keys: { kid: string; n: string; e: string }[] }).keys || [];
  } catch {
    return { ok: false, msg: "Google'a ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene." };
  }
  const key = keys.find((k) => k.kid === header.kid);
  if (!key) return { ok: false, msg: 'Google doğrulaması tanınmadı. Tekrar dene.' };
  const signed = new TextEncoderLite().encode(parts[0] + '.' + parts[1]);
  let good = false;
  try {
    good = rs256Verify(signed, b64uBytes(parts[2]), key.n, key.e);
  } catch {
    good = false;
  }
  if (!good) return { ok: false, msg: 'Google doğrulaması geçersiz.' };
  const iss = String(body.iss || '');
  if (iss !== 'accounts.google.com' && iss !== 'https://accounts.google.com') return { ok: false, msg: 'Google doğrulaması geçersiz.' };
  if (body.aud !== GOOGLE_CID) return { ok: false, msg: 'Google doğrulaması bu uygulama için değil.' };
  const now = Date.now() / 1000;
  if (typeof body.exp !== 'number' || body.exp < now - 300) return { ok: false, msg: 'Google doğrulamasının süresi geçmiş. Tekrar dene.' };
  if (body.email_verified === false) return { ok: false, msg: 'Bu Google hesabının e-postası doğrulanmamış.' };
  const email = String(body.email || '').toLowerCase();
  if (!email) return { ok: false, msg: 'Google hesabının e-postası alınamadı.' };
  return { ok: true, email };
}

// ASCII dışı karakter içermeyen JWT parçaları için yeterli, küçük bir kodlayıcı
class TextEncoderLite {
  encode(s: string): Uint8Array {
    const a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 0xff;
    return a;
  }
}
