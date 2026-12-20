// Web Push (avisos no celular) sem biblioteca: só WebCrypto.
// Criptografia do conteúdo: RFC 8291 (aes128gcm). Identificação do remetente: VAPID, RFC 8292 (JWT ES256).
// Usado pela Edge Function whatsapp para avisar o CRM quando chega mensagem (20/12).

const te = new TextEncoder();
const B = (u: Uint8Array) => u as unknown as BufferSource; // tipos do Deno: Uint8Array → BufferSource
export const b64u = (b: Uint8Array) => {
  let s = ""; for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const ub64 = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const junta = (...ps: Uint8Array[]) => {
  const o = new Uint8Array(ps.reduce((n, p) => n + p.length, 0)); let i = 0;
  for (const p of ps) { o.set(p, i); i += p.length; }
  return o;
};
async function hmac(chave: Uint8Array, dado: Uint8Array) {
  const k = await crypto.subtle.importKey("raw", B(chave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, B(dado)));
}

/** Gera o par de chaves VAPID: a privada (JWK em texto, vai para o cofre) e a pública (vai para o navegador). */
export async function vapidNovo() {
  const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const priv = JSON.stringify(await crypto.subtle.exportKey("jwk", p.privateKey));
  const pub = b64u(new Uint8Array(await crypto.subtle.exportKey("raw", p.publicKey)));
  return { priv, pub };
}

/** Pública a partir da privada (JWK traz x e y). */
export function vapidPublica(privJwk: string) {
  const j = JSON.parse(privJwk);
  return b64u(junta(new Uint8Array([4]), ub64(j.x), ub64(j.y)));
}

export async function jwtVapid(endpoint: string, privJwk: string) {
  const aud = new URL(endpoint).origin;
  const cab = b64u(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const corpo = b64u(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://aguiardistribuicao.com.br" })));
  const j = JSON.parse(privJwk);
  const k = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", d: j.d, x: j.x, y: j.y, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const ass = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, te.encode(cab + "." + corpo)));
  return cab + "." + corpo + "." + b64u(ass);
}

/** Cifra o conteúdo para uma inscrição (p256dh e auth em base64url). Exportado para teste. */
export async function cifra(texto: string, p256dh: string, auth: string, _salt?: Uint8Array, _par?: CryptoKeyPair) {
  const uaPub = ub64(p256dh), segredo = ub64(auth);
  const par = _par || await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", B(uaPub), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, par.privateKey, 256));
  const prkKey = await hmac(segredo, comum);
  const ikm = await hmac(prkKey, junta(te.encode("WebPush: info\0"), uaPub, asPub, new Uint8Array([1])));
  const salt = _salt || crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, junta(te.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, junta(te.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const k = await crypto.subtle.importKey("raw", B(cek), "AES-GCM", false, ["encrypt"]);
  const claro = junta(te.encode(texto), new Uint8Array([2]));
  const cif = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: B(nonce) }, k, B(claro)));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return junta(salt, rs, new Uint8Array([asPub.length]), asPub, cif);
}

export type Inscricao = { endpoint: string; p256dh: string; auth: string };

/** Manda um aviso. Devolve o código HTTP do serviço de push (201 = entregue; 404/410 = inscrição velha, apagar). */
export async function enviaPush(s: Inscricao, conteudo: unknown, privJwk: string, topico?: string) {
  const corpo = await cifra(JSON.stringify(conteudo), s.p256dh, s.auth);
  const h: Record<string, string> = {
    "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high",
    Authorization: `vapid t=${await jwtVapid(s.endpoint, privJwk)}, k=${vapidPublica(privJwk)}`,
  };
  if (topico) h.Topic = topico.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
  const r = await fetch(s.endpoint, { method: "POST", headers: h, body: B(corpo) });
  await r.body?.cancel();
  return r.status;
}
