// Basecamp Archives — storage relay (Cloudflare Worker)
// Keeps the trips, photos and videos for jarinfehr.github.io/basecamparchives/, and sends
// "new archive" notifications to everyone who turned them on.
// Needs, in the worker's settings:
//   KV binding   DB              (a KV namespace that holds everything)
//   Secret       ADMIN_PASSWORD  (the passcode for the site's Admin button)
// Anyone can read trips and photos and turn notifications on; only someone with the passcode can change things.
// The notification keys are made by the worker itself the first time they're needed and kept in DB.

const ORIGINS = ["https://jarinfehr.github.io"];
const MAX_PHOTO = 8 * 1024 * 1024;   // photos are shrunk before upload
const MAX_VIDEO = 24 * 1024 * 1024;  // storage holds at most 25 MB per file
const SESSION_DAYS = 30;
const SITE_URL = "https://jarinfehr.github.io";
const enc = new TextEncoder();

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/[+/=]/g, c => ({ "+": "-", "/": "_", "=": "" }[c]));
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const cat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };

async function sign(env, exp) {
  const key = await crypto.subtle.importKey("raw", enc.encode("basecamp|" + env.ADMIN_PASSWORD), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return exp + "." + b64(await crypto.subtle.sign("HMAC", key, enc.encode(String(exp))));
}

function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function isAdmin(req, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const exp = Number(tok.split(".")[0]);
  if (!exp || exp < Date.now()) return false;
  return same(await sign(env, exp), tok);
}

/* ---------- web push (the standard browsers use; no outside service) ---------- */
// the worker's own signing key pair, made once and kept in DB
async function vapid(env) {
  const saved = await env.DB.get("vapid", { type: "json" });
  if (saved) return { pub: saved.pub, key: await crypto.subtle.importKey("jwk", saved.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]) };
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const pub = b64(await crypto.subtle.exportKey("raw", pair.publicKey));
  await env.DB.put("vapid", JSON.stringify({ jwk, pub }));
  return { pub, key: pair.privateKey };
}

async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

// encrypt one message for one subscriber (RFC 8291, aes128gcm)
async function encrypt(sub, text) {
  const uaPub = unb64(sub.keys.p256dh), auth = unb64(sub.keys.auth);
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc.encode("WebPush: info\0"), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, cat(enc.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), asPub, body);
}

async function push(sub, text, keys) {
  const aud = new URL(sub.endpoint).origin;
  const head = b64(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE_URL })));
  const sig = b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, keys.key, enc.encode(head + "." + claims)));
  return fetch(sub.endpoint, {
    method: "POST",
    headers: { Authorization: `vapid t=${head}.${claims}.${sig}, k=${keys.pub}`, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "172800", Urgency: "normal" },
    body: await encrypt(sub, text),
  });
}

const subKey = async endpoint => "s:" + b64(await crypto.subtle.digest("SHA-256", enc.encode(endpoint))).slice(0, 32);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin");
    const allowed = (env.ORIGINS ? env.ORIGINS.split(",") : ORIGINS).map(s => s.trim());
    const cors = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, Range",
      "Access-Control-Expose-Headers": "Content-Range, Content-Length, Accept-Ranges",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    };
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (req.method === "OPTIONS") return new Response(null, { headers: cors });

    // health check
    if (path === "/" && req.method === "GET") return json({ ok: true, db: !!env.DB, passcode: !!env.ADMIN_PASSWORD, version: 3 });
    if (!env.DB) return json({ error: "The DB storage isn't connected yet." }, 500);

    // everything the site shows
    if (path === "/site" && req.method === "GET") {
      const site = await env.DB.get("site");
      return new Response(site || "null", { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
    }

    // a photo or video (videos can be fetched in pieces, which phones need to play them)
    const photo = path.match(/^\/photo\/([\w-]{8,64})$/);
    if (photo && req.method === "GET") {
      const { value, metadata } = await env.DB.getWithMetadata("p:" + photo[1], { type: "arrayBuffer", cacheTtl: 86400 });
      if (!value) return new Response("Not found", { status: 404, headers: cors });
      const headers = { ...cors, "Content-Type": (metadata && metadata.type) || "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", "Accept-Ranges": "bytes" };
      const range = (req.headers.get("Range") || "").match(/^bytes=(\d*)-(\d*)$/);
      if (range && (range[1] || range[2])) {
        const size = value.byteLength;
        let start = range[1] ? +range[1] : Math.max(0, size - +range[2]);
        let end = range[1] && range[2] ? Math.min(+range[2], size - 1) : size - 1;
        if (start >= size || start > end) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
        return new Response(value.slice(start, end + 1), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
      }
      return new Response(value, { headers });
    }

    // notifications: the public key browsers need, and turning them on or off
    if (path === "/push/key" && req.method === "GET") return json({ key: (await vapid(env)).pub });
    if (path === "/push/subscribe" && req.method === "POST") {
      let sub = null;
      try { sub = (await req.json()).subscription; } catch (e) {}
      if (!sub || typeof sub.endpoint !== "string" || !/^https:\/\//.test(sub.endpoint) || !sub.keys || !sub.keys.p256dh || !sub.keys.auth || JSON.stringify(sub).length > 2000) return json({ error: "That isn't a notification sign-up." }, 400);
      await env.DB.put(await subKey(sub.endpoint), JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, at: Date.now() }));
      return json({ ok: true });
    }
    if (path === "/push/unsubscribe" && req.method === "POST") {
      let endpoint = "";
      try { endpoint = (await req.json()).endpoint; } catch (e) {}
      if (typeof endpoint === "string" && endpoint) await env.DB.delete(await subKey(endpoint));
      return json({ ok: true });
    }

    // sign in with the passcode
    if (path === "/login" && req.method === "POST") {
      await new Promise(r => setTimeout(r, 400)); // slows down guessing
      let body = {};
      try { body = await req.json(); } catch (e) {}
      if (!env.ADMIN_PASSWORD) return json({ error: "No passcode has been set up yet." }, 500);
      if (typeof body.password !== "string" || !same(body.password, env.ADMIN_PASSWORD)) return json({ error: "That passcode isn't right." }, 401);
      const exp = Date.now() + SESSION_DAYS * 864e5;
      return json({ token: await sign(env, exp), expires: exp });
    }

    // everything below needs the passcode
    if (!(await isAdmin(req, env))) return json({ error: "Please sign in again." }, 401);

    if (path === "/check" && req.method === "GET") return json({ ok: true });

    if (path === "/site" && req.method === "PUT") {
      const text = await req.text();
      if (text.length > 2_000_000) return json({ error: "That's too much text to save at once." }, 413);
      let data;
      try { data = JSON.parse(text); } catch (e) { return json({ error: "Couldn't read that." }, 400); }
      if (!data || !Array.isArray(data.trips)) return json({ error: "Missing the list of trips." }, 400);
      data.saved = new Date().toISOString();
      await env.DB.put("site", JSON.stringify(data));
      return json({ ok: true, saved: data.saved });
    }

    if (path === "/photo" && req.method === "POST") {
      const type = (req.headers.get("Content-Type") || "").split(";")[0];
      const video = /^video\/(mp4|quicktime|webm)$/.test(type);
      if (!video && !/^image\/(jpeg|png|webp|gif)$/.test(type)) return json({ error: "That isn't a photo or video." }, 415);
      const buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > (video ? MAX_VIDEO : MAX_PHOTO)) return json({ error: video ? "That video is over 24 MB." : "That photo is too big." }, 413);
      const id = crypto.randomUUID();
      await env.DB.put("p:" + id, buf, { metadata: { type } });
      return json({ id, src: new URL("/photo/" + id, url).href });
    }

    if (photo && req.method === "DELETE") {
      await env.DB.delete("p:" + photo[1]);
      return json({ ok: true });
    }

    // how many people have notifications on
    if (path === "/push/count" && req.method === "GET") {
      let n = 0, cursor;
      do { const l = await env.DB.list({ prefix: "s:", cursor }); n += l.keys.length; cursor = l.list_complete ? null : l.cursor; } while (cursor);
      return json({ count: n });
    }

    // send a notification to everyone who turned them on
    if (path === "/notify" && req.method === "POST") {
      let m = {};
      try { m = await req.json(); } catch (e) {}
      if (!m.title) return json({ error: "The notification needs a title." }, 400);
      const text = JSON.stringify({ title: String(m.title).slice(0, 120), body: String(m.body || "").slice(0, 240), url: String(m.url || SITE_URL), image: m.image ? String(m.image) : "", tag: String(m.tag || "basecamp") });
      const keys = await vapid(env);
      let sent = 0, removed = 0, failed = 0, cursor;
      do {
        const l = await env.DB.list({ prefix: "s:", cursor });
        await Promise.all(l.keys.map(async k => {
          const sub = await env.DB.get(k.name, { type: "json" });
          if (!sub) return;
          try {
            const r = await push(sub, text, keys);
            if (r.status === 404 || r.status === 410) { await env.DB.delete(k.name); removed++; }
            else if (r.ok) sent++;
            else failed++;
          } catch (e) { failed++; }
        }));
        cursor = l.list_complete ? null : l.cursor;
      } while (cursor);
      return json({ ok: true, sent, removed, failed });
    }

    return json({ error: "Not found" }, 404);
  },
};
