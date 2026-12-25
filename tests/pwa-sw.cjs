// サービスワーカー(sw.js)の約束を、偽のブラウザ環境で確かめる。node --test tests/pwa-sw.cjs
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const ORIGIN = "https://akiyamanx.github.io";
const SCOPE = ORIGIN + "/hw-site-drawing-staging/";

function makeEnv(opt) {
  opt = opt || {};
  const listeners = {};
  const stores = new Map();
  for (const n of opt.existingCaches || []) stores.set(n, new Map());
  let online = opt.online !== false;
  const fetched = [];
  function mkRes(body, init) {
    init = init || {};
    return { ok: init.status ? init.status < 400 : true, status: init.status || 200, type: "basic", redirected: false, body, clone() { return this; } };
  }
  const cachesApi = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const m = stores.get(name);
      return {
        async put(k, v) { m.set(typeof k === "string" ? k : k.url, v); },
        async match(k, opts) {
          const key = typeof k === "string" ? k : k.url;
          if (m.has(key)) return m.get(key);
          if (opts && opts.ignoreSearch) {
            const base = key.split("?")[0];
            for (const [x, v] of m) if (x.split("?")[0] === base) return v;
          }
          return undefined;
        },
        async add(req) {
          const url = typeof req === "string" ? req : req.url;
          const res = await ctx.fetch(new FakeRequest(url));
          if (res && res.ok) m.set(url, res);
        }
      };
    },
    async keys() { return [...stores.keys()]; },
    async delete(n) { return stores.delete(n); }
  };
  class FakeRequest {
    constructor(input, init) {
      const r = typeof input === "string" ? { url: input, method: "GET", headers: new Map(), cacheMode: undefined } : input;
      this.url = typeof input === "string" ? input : (input.url || input);
      if (typeof this.url !== "string") this.url = String(this.url);
      this.method = (init && init.method) || r.method || "GET";
      this.headers = (init && init.headers) || r.headers || new Map();
      this.cacheMode = (init && init.cache) || r.cacheMode;
      this.mode = (init && init.mode) || r.mode || "cors";
    }
  }
  const self = {
    location: new URL(SCOPE + "sw.js"),
    registration: { scope: SCOPE },
    clients: { claim: async () => { self._claimed = true; } },
    skipWaiting: async () => { self._skipped = true; },
    addEventListener(t, f) { listeners[t] = f; },
    _claimed: false, _skipped: false
  };
  const ctx = vm.createContext({
    self, caches: cachesApi, URL, Request: FakeRequest, Promise, console,
    fetch: async (req) => {
      const url = typeof req === "string" ? req : req.url;
      fetched.push({ url, cache: req && req.cacheMode });
      if (!online) throw new TypeError("offline");
      const body = (opt.bodies && opt.bodies[url]) || "NET:" + url;
      return mkRes(body, { status: (opt.status && opt.status[url]) || 200 });
    }
  });
  vm.runInContext(SRC + "\n;this.__out={CACHE_NAME,ASSETS,shouldHandle,ownCache,IS_STAGING};", ctx);
  return {
    self, stores, fetched, out: ctx.__out,
    setOnline(v) { online = v; },
    async fire(type) { let p; listeners[type]({ waitUntil(x) { p = x; } }); await p; },
    fetchEvent(url, extra) {
      const headers = extra && extra.headers ? extra.headers : new Map();
      const req = Object.assign({ url, method: (extra && extra.method) || "GET", mode: "cors", headers }, extra || {});
      let responded = null;
      listeners.fetch({ request: req, respondWith(p) { responded = p; } });
      return responded;
    }
  };
}

test("控えの名前はお試し版用 hwdraw-stg-v2.05-stg で、本番用とは分かれている", () => {
  const e = makeEnv();
  assert.equal(e.out.CACHE_NAME, "hwdraw-stg-v2.05-stg");
  assert.equal(e.out.IS_STAGING, true);
  assert.equal(e.out.ownCache("hwdraw-stg-v1.67-stg"), true);
  assert.equal(e.out.ownCache("hwdraw-stg-v2.05-stg"), true);
  assert.equal(e.out.ownCache("hwdraw-v1.69"), false);
  assert.equal(e.out.ownCache("hwdraw-v1.67"), false);
  assert.equal(e.out.ownCache("hwpc-staging-v2.4-stg"), false);
  assert.equal(e.out.ownCache("gyomupro-stg-v130"), false);
});

test("ASSETS は実在し、オープニングと manifest・アイコンを含む", () => {
  const e = makeEnv();
  for (const asset of e.out.ASSETS) {
    const rel = asset.replace(/^\.\//, "").split("?")[0];
    const file = path.join(ROOT, rel === "" ? "index.html" : rel);
    assert.ok(fs.existsSync(file), asset + " が無い");
  }
  const need = ["./manifest.webmanifest", "./opening.js", "./opening-scene.js", "./opening-audio.js", "./opening.css", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-192.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png"];
  for (const n of need) assert.ok(e.out.ASSETS.includes(n), n);
  assert.ok(e.out.ASSETS.includes("./hw-survey.js?v=2.05"));
  assert.ok(e.out.ASSETS.includes("./hw-survey-drawing.js?v=2.04"));
  for(const path of ["./hw-guide.js?v=1.89","./hw-guide-ui.js?v=1.89","./hw-guide.css?v=1.89"]) assert.ok(e.out.ASSETS.includes(path),path);
});

test("別オリジン・他アプリのパス・非GET・認証付きは respondWith しない", () => {
  const e = makeEnv();
  const urls = [
    ["https://accounts.google.com/gsi/client", "GET"],
    ["https://www.googleapis.com/drive/v3/files", "GET"],
    [SCOPE + "index.html", "POST"],
    [ORIGIN + "/hw-site-drawing/index.html", "GET"],
    [ORIGIN + "/hw-parts-calculator-staging/index.html", "GET"],
    [ORIGIN + "/CULOchanGyomuPro-staging/index.html", "GET"]
  ];
  for (const [u, m] of urls) assert.strictEqual(e.fetchEvent(u, { method: m }), null, u + " " + m);
  const auth = new Map(); auth.set("Authorization", "Bearer x");
  assert.strictEqual(e.fetchEvent(SCOPE + "index.html", { headers: auth }), null);
  assert.ok(e.fetchEvent(SCOPE + "index.html"));
});

test("起動時に、このアプリのお試し版の古い控えだけ消す。本番や他アプリの控えは残す", async () => {
  const e = makeEnv({ existingCaches: ["hwdraw-stg-v1.67-stg", "hwdraw-stg-v1.85-stg", "hwdraw-stg-v1.86-stg", "hwdraw-stg-v1.87-stg", "hwdraw-stg-v1.88-stg", "hwdraw-stg-v1.94-stg", "hwdraw-stg-v1.95-stg", "hwdraw-stg-v1.96-stg", "hwdraw-stg-v1.97-stg", "hwdraw-stg-v1.98-stg", "hwdraw-stg-v1.99-stg", "hwdraw-stg-v2.00-stg", "hwdraw-stg-v2.01-stg", "hwdraw-stg-v2.02-stg", "hwdraw-stg-v2.03-stg", "hwdraw-stg-v2.04-stg", "hwdraw-stg-v2.05-stg", "hwdraw-v1.67", "hwdraw-v1.69", "hwpc-staging-v2.4-stg", "hwpc-main-v2.4", "gyomupro-stg-v130", "gyomupro-v101"] });
  await e.fire("activate");
  const keys = [...e.stores.keys()].sort();
  assert.deepStrictEqual(keys, ["gyomupro-stg-v130", "gyomupro-v101", "hwdraw-stg-v2.05-stg", "hwdraw-v1.67", "hwdraw-v1.69", "hwpc-main-v2.4", "hwpc-staging-v2.4-stg"]);
  assert.ok(e.self._claimed);
});

test("sw.js は保存データ(IndexedDB・localStorage)や顧客情報を参照しない", () => {
  assert.doesNotMatch(SRC, /IndexedDB|HWGenchoDrawDB|localStorage|stgDraw|sessionStorage/);
  assert.doesNotMatch(SRC, /AIza|GOCSPX|apps\.googleusercontent/);
});

test("manifest: 名前・id・scope・start_url・アイコン(192/512/maskable)・standalone", () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf8"));
  assert.equal(m.name, "COCOMI現調図（お試し）");
  assert.equal(m.short_name, "現調図(お試し)");
  assert.equal(m.id, "/hw-site-drawing-staging/");
  assert.equal(m.scope, "/hw-site-drawing-staging/");
  assert.equal(m.start_url, "/hw-site-drawing-staging/");
  assert.equal(m.display, "standalone");
  assert.equal(m.theme_color, "#0a9396");
  const sizes = m.icons.map((i) => i.sizes + ":" + i.purpose).sort();
  assert.deepStrictEqual(sizes, ["192x192:any", "192x192:maskable", "512x512:any", "512x512:maskable"]);
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(ROOT, i.src)), i.src);
  assert.ok(fs.existsSync(path.join(ROOT, "icons/apple-touch-icon.png")));
});
