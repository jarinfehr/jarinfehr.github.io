// Basecamp Archives — storage relay (Cloudflare Worker)
// Keeps the trips and photos for jarinfehr.github.io/basecamparchives/.
// Needs, in the worker's settings:
//   KV binding   DB              (a KV namespace that holds everything)
//   Secret       ADMIN_PASSWORD  (the passcode for the site's Admin button)
// Anyone can read trips and photos; only someone with the passcode can change them.

const ORIGINS = ["https://jarinfehr.github.io"];
const MAX_PHOTO = 8 * 1024 * 1024; // 8 MB (the site shrinks photos before upload)
const SESSION_DAYS = 30;
const enc = new TextEncoder();

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/[+/=]/g, c => ({ "+": "-", "/": "_", "=": "" }[c]));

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

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin");
    const allowed = (env.ORIGINS ? env.ORIGINS.split(",") : ORIGINS).map(s => s.trim());
    const cors = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    };
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (req.method === "OPTIONS") return new Response(null, { headers: cors });

    // health check
    if (path === "/" && req.method === "GET") return json({ ok: true, db: !!env.DB, passcode: !!env.ADMIN_PASSWORD });
    if (!env.DB) return json({ error: "The DB storage isn't connected yet." }, 500);

    // everything the site shows
    if (path === "/site" && req.method === "GET") {
      const site = await env.DB.get("site");
      return new Response(site || "null", { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
    }

    // a photo
    const photo = path.match(/^\/photo\/([\w-]{8,64})$/);
    if (photo && req.method === "GET") {
      const { value, metadata } = await env.DB.getWithMetadata("p:" + photo[1], { type: "arrayBuffer", cacheTtl: 86400 });
      if (!value) return new Response("Not found", { status: 404, headers: cors });
      return new Response(value, { headers: { ...cors, "Content-Type": (metadata && metadata.type) || "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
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
      if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) return json({ error: "That isn't a photo." }, 415);
      const buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > MAX_PHOTO) return json({ error: "That photo is too big." }, 413);
      const id = crypto.randomUUID();
      await env.DB.put("p:" + id, buf, { metadata: { type } });
      return json({ id, src: new URL("/photo/" + id, url).href });
    }

    if (photo && req.method === "DELETE") {
      await env.DB.delete("p:" + photo[1]);
      return json({ ok: true });
    }

    return json({ error: "Not found" }, 404);
  },
};
