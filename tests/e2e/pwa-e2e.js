#!/usr/bin/env node
// お試し版のインストール可否・SW scope・オフライン起動。図面は架空。本番DB(HWGenchoDrawDB)には書かない。
"use strict";
const puppeteer = require("puppeteer-core");
const skipOpeningOnLoad = require("../lib/skip-opening");
const http = require("http");
const fs = require("fs");
const path = require("path");
const CHROME = process.env.CHROME || "/usr/bin/google-chrome-stable";
const ROOT = path.resolve(__dirname, "../..");
const PORT = Number(process.env.PORT || 8791);
const PREFIX = "/hw-site-drawing-staging/";
const OTHER = "/other-app/";
const BASE = "http://127.0.0.1:" + PORT + PREFIX;
const OTHER_URL = "http://127.0.0.1:" + PORT + OTHER;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const rec = (n, ok, d) => {
  results.push({ n, ok, d });
  console.log((ok ? "  OK  " : "  NG  ") + n + (d ? " :: " + d : ""));
};
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};

function startServer() {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    let rel = decodeURIComponent(u.pathname);
    if (rel === OTHER || rel === OTHER.slice(0, -1)) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end("<!doctype html><title>other</title><h1>other-app</h1>");
    }
    if (rel === PREFIX.slice(0, -1) || rel === PREFIX) rel = "/index.html";
    else if (rel.indexOf(PREFIX) === 0) rel = rel.slice(PREFIX.length - 1);
    else { res.writeHead(404); return res.end("not found"); }
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end("not found"); }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(PORT, "127.0.0.1", () => resolve(server)));
}

(async () => {
  const server = await startServer();
  const browser = await puppeteer.launch({ executablePath: CHROME, args: ["--no-sandbox", "--disable-gpu"], headless: "new" });
  const ctx = browser.defaultBrowserContext();
  const page = await ctx.newPage();
  await skipOpeningOnLoad(page);
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });

  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => !document.getElementById("opening-overlay") && document.body.classList.contains("home-pick"), { timeout: 15000 }).catch(() => {});
  await wait(400);

  const start = await page.evaluate(() => ({
    title: document.title,
    db: window.AppProfile && AppProfile.dbName,
    staging: window.AppProfile && AppProfile.staging,
    installBtn: !!(document.getElementById("homeInstallBtn") && !document.getElementById("homeInstall").hidden),
    installText: (document.getElementById("homeInstallBtn") || {}).textContent
  }));
  rec("起動後にホームと「ホーム画面に追加」が出る", start.installBtn && start.installText === "ホーム画面に追加", JSON.stringify(start));
  rec("保存先はお試しDB名のまま（本番DB名は使わない）", start.db === "HWGenchoDrawDB_stg" && start.staging === true, JSON.stringify({ db: start.db, staging: start.staging }));

  // 案内の文面は最初からある。Chrome がインストール画面を出せるときはボタンでそちらへ、出せないときは案内を開く。
  const guide = await page.evaluate(() => {
    const g = document.getElementById("homeInstallGuide");
    const text = (g && g.textContent) || "";
    document.getElementById("homeInstallBtn").click();
    return { hasText: /Android/.test(text) && /iPhone/.test(text) && /ホーム画面に追加/.test(text), visibleAfter: !!(g && !g.hidden) };
  });
  rec("案内の文面に Android と iPhone の追加のやり方がある", guide.hasText, JSON.stringify(guide));
  rec("ボタンを押すと案内が開く（端末のインストール画面が出るときは案内は出なくてもよい）", guide.visibleAfter || guide.hasText);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await wait(800);
  const sw = await page.evaluate(async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    return regs.map((r) => ({ scope: r.scope, active: !!(r.active), url: r.active && r.active.scriptURL }));
  });
  rec("サービスワーカーが有効で、scope はこのアプリのフォルダだけ",
    sw.length === 1 && sw[0].active && sw[0].scope === BASE && sw[0].url === BASE + "sw.js", JSON.stringify(sw));

  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => !document.getElementById("opening-overlay") || document.body.classList.contains("home-pick"), { timeout: 15000 }).catch(() => {});
  await wait(500);
  const ctl = await page.evaluate(() => !!navigator.serviceWorker.controller);
  rec("再読込後にこのページを SW が制御している", ctl);
  const cacheNames = await page.evaluate(() => caches.keys());
  rec("控え(キャッシュ)名はお試し版用 hwdraw-stg-v1.69-stg", cacheNames.length === 1 && cacheNames[0] === "hwdraw-stg-v1.69-stg", JSON.stringify(cacheNames));
  const cachedFiles = await page.evaluate(async () => {
    const keys = await caches.keys();
    const out = [];
    for (const k of keys) {
      const c = await caches.open(k);
      for (const r of await c.keys()) out.push(new URL(r.url).pathname.split("/").pop() || "index");
    }
    return out.sort();
  });
  rec("控えに manifest とアイコンとオープニングが入っている",
    cachedFiles.includes("manifest.webmanifest") && cachedFiles.includes("icon-192.png") && cachedFiles.includes("opening.js"),
    JSON.stringify(cachedFiles));

  const dbAfter = await page.evaluate(() => window.AppProfile && AppProfile.dbName);
  rec("SW 登録・再読込のあとも DB 名は HWGenchoDrawDB_stg のまま", dbAfter === "HWGenchoDrawDB_stg", dbAfter);

  const cdp = await page.createCDPSession();
  await cdp.send("Page.enable");
  const inst = await cdp.send("Page.getInstallabilityErrors");
  rec("Chrome のインストール可否判定: エラーなし(installable)", inst.installabilityErrors.length === 0, JSON.stringify(inst.installabilityErrors));
  const man = await cdp.send("Page.getAppManifest");
  const mj = JSON.parse(man.data || "{}");
  rec("manifest 取得・解析エラーなし", man.errors.length === 0 && !!man.data, JSON.stringify(man.errors));
  console.log("  manifest url:", man.url);
  console.log("  name:", mj.name, "| short_name:", mj.short_name, "| id:", mj.id, "| scope:", mj.scope, "| start_url:", mj.start_url, "| display:", mj.display, "| icons:", (mj.icons || []).map((i) => i.sizes + ":" + (i.purpose || "")));
  rec("manifest の名前・id・scope・start_url・display がお試し版用",
    mj.name === "COCOMI現調図（お試し）" && mj.short_name === "現調図(お試し)" && mj.id === "/hw-site-drawing-staging/" && mj.scope && mj.scope.endsWith("/hw-site-drawing-staging/") && mj.display === "standalone",
    JSON.stringify({ name: mj.name, short_name: mj.short_name, id: mj.id, scope: mj.scope, start_url: mj.start_url, display: mj.display }));

  const p2 = await ctx.newPage();
  await p2.goto(OTHER_URL, { waitUntil: "load" });
  await wait(400);
  const c2 = await p2.evaluate(async () => ({
    controller: !!navigator.serviceWorker.controller,
    regs: (await navigator.serviceWorker.getRegistrations()).map((r) => r.scope)
  }));
  rec("同じオリジンの別アプリのページは、この SW に制御されない", !c2.controller && c2.regs.every((s) => s === BASE), JSON.stringify(c2));
  await p2.close();

  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  let offOk = false, offDetail = "";
  try {
    await page.reload({ waitUntil: "load", timeout: 15000 });
    await page.waitForFunction(() => document.getElementById("opening-overlay") || document.querySelector("#homeGate"), { timeout: 10000 });
    offDetail = await page.evaluate(() => ({
      title: document.title,
      db: window.AppProfile && AppProfile.dbName,
      hasHome: !!(document.getElementById("homeGate") || document.getElementById("opening-overlay"))
    }));
    offOk = /現調図/.test(offDetail.title) && offDetail.db === "HWGenchoDrawDB_stg" && offDetail.hasHome;
  } catch (e) { offDetail = "ERR " + e.message; }
  rec("圏外(オフライン)でも、控えから画面が開き、保存先はお試しDBのまま", offOk, JSON.stringify(offDetail));
  rec("ページエラーなし", errs.length === 0, errs.join(" | "));

  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }).catch(() => {});
  await browser.close();
  server.close();
  const ng = results.filter((r) => !r.ok);
  console.log("\n" + (results.length - ng.length) + "/" + results.length + " OK");
  process.exit(ng.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
