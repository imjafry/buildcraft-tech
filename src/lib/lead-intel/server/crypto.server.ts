/**
 * Encryption at rest for provider API keys and the mailbox password (AES-256-GCM, WebCrypto — works on
 * Cloudflare Workers and Node), plus HMAC tokens for OAuth state and unsubscribe links.
 *
 * The master secret comes from LEAD_INTEL_ENCRYPTION_KEY (server-only). Plaintext secrets are
 * never logged and never returned to the browser.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

function env(name: string) {
  return (typeof process !== "undefined" ? process.env[name] : undefined)?.trim() || "";
}

export class SecretConfigError extends Error {
  constructor() {
    super(
      "LEAD_INTEL_ENCRYPTION_KEY is not set. Add a long random value (for example `openssl rand -base64 32`) to the server environment.",
    );
    this.name = "SecretConfigError";
  }
}

export function encryptionConfigured(masterOverride?: string) {
  return (masterOverride ?? env("LEAD_INTEL_ENCRYPTION_KEY")).length >= 16;
}

const b64 = (bytes: ArrayBuffer | Uint8Array) => {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s);
};
const unb64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
export const b64url = (bytes: ArrayBuffer | Uint8Array | string) =>
  b64(typeof bytes === "string" ? enc.encode(bytes) : bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
export const unb64url = (value: string) => {
  const s = value.replace(/-/g, "+").replace(/_/g, "/");
  return unb64(s + "=".repeat((4 - (s.length % 4)) % 4));
};

async function derive(purpose: string, masterOverride?: string) {
  const master = masterOverride ?? env("LEAD_INTEL_ENCRYPTION_KEY");
  if (master.length < 16) throw new SecretConfigError();
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(`${purpose}:${master}`));
  return new Uint8Array(digest);
}

async function aesKey(masterOverride?: string) {
  const raw = await derive("buildcraft-li-aes-v1", masterOverride);
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptSecret(plaintext: string, masterOverride?: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await aesKey(masterOverride);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plaintext));
  return { ciphertext: b64(ct), iv: b64(iv) };
}

export async function decryptSecret(ciphertext: string, iv: string, masterOverride?: string) {
  const key = await aesKey(masterOverride);
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unb64(iv) },
    key,
    unb64(ciphertext),
  );
  return dec.decode(pt);
}

/** A short, non-reversible hint shown in the admin ("sk-…a1b2"). */
export function keyHint(secret: string) {
  const s = secret.trim();
  if (s.length <= 8) return "••••";
  return `${s.slice(0, 3)}…${s.slice(-4)}`;
}

async function hmacKey(purpose: string, masterOverride?: string) {
  const raw = await derive(`buildcraft-li-hmac-${purpose}`, masterOverride);
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export async function signToken(purpose: string, payload: object, masterOverride?: string) {
  const body = b64url(JSON.stringify(payload));
  const key = await hmacKey(purpose, masterOverride);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return `${body}.${b64url(sig)}`;
}

export async function verifyToken<T extends object>(
  purpose: string,
  token: string,
  masterOverride?: string,
): Promise<T | null> {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    const key = await hmacKey(purpose, masterOverride);
    const ok = await crypto.subtle.verify("HMAC", key, unb64url(sig), enc.encode(body));
    if (!ok) return null;
    const json = JSON.parse(dec.decode(unb64url(body))) as T & { exp?: number };
    if (typeof json.exp === "number" && json.exp < Date.now()) return null;
    return json;
  } catch {
    return null;
  }
}
