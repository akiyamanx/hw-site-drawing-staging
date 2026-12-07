#!/usr/bin/env node
// お試し版ホーム画面。図面は架空データのみ。本番の現場名は使わない。
"use strict";
const puppeteer = require("puppeteer-core");
const http = require("http");
const fs = require("fs");
const path = require("path");
const CHROME = process.env.CHROME || "/usr/bin/google-chrome-stable";
const ROOT = path.resolve(__dirname, "../..");
const PORT = Number(process.env.PORT || 8788);
const STG = "/hw-site-drawing-staging";
const PROD = "/hw-site-drawing";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function dismissOpening(page) {
  await page.waitForFunction(() => document.getElementById("opening-overlay") || document.querySelector("#homeGate"), { timeout: 15000 });
  const has = await page.$("#opening-overlay");
  if (has) {
    await page.click("#op-skip"); // v1.69: はじめの画面の「スキップ」
    await page.waitForFunction(() => !document.getElementById("opening-overlay"), { timeout: 8000 });
  }
  await page.waitForFunction(() => document.body.classList.contains("home-pick") && document.getElementById("homeGate") && getComputedStyle(document.getElementById("homeGate")).display !== "none", { timeout: 8000 });
}
const failures = [];
const check = (n, c, d) => { if (c) console.log("  OK  " + n); else { failures.push(n + (d ? " :: " + d : "")); console.log("  NG  " + n + (d ? " :: " + d : "")); } };

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
function startServer() {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    let rel = decodeURIComponent(u.pathname);
    if (rel === STG || rel === STG + "/") rel = "/index.html";
    else if (rel.indexOf(STG + "/") === 0) rel = rel.slice(STG.length);
    else if (rel === PROD || rel === PROD + "/") rel = "/index.html";
    else if (rel.indexOf(PROD + "/") === 0) rel = rel.slice(PROD.length);
    else if (rel === "/") rel = "/index.html";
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

const FIC_PKG = {
  schema: "HWGenchoDrawProject",
  version: "1.42",
  savedAt: "2026-12-01T00:00:00.000Z",
  status: "confirmed",
  meta: { id: "proj_fic_home_1", name: "架空現場A", siteType: "other", siteTypeCustom: "テスト", lastExplicitSave: null },
  drawing: {
    extent: 20,
    objects: [{ id: 1, category: "structure", subtype: "building", kind: "building", name: "建物", x: 2, y: 2, w: 8, h: 6, pos: "center", gap: 0, fx: 0, fy: 0 }],
    doors: [],
    walls: [],
    nextId: 100,
    projectMeta: { id: "proj_fic_home_1", name: "架空現場A", siteType: "other", siteTypeCustom: "テスト", lastExplicitSave: null },
    sketch: { src: "", name: "", x: 1, y: 1, w: 8, h: 6, baseW: 8, baseH: 6, opacity: .33, angle: 0, visible: true, locked: false, edit: false, naturalW: 1, naturalH: 1 }
  }
};

(async () => {
  const src = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  check("プロファイルで本番DB名 HWGenchoDrawDB を残している", src.includes('dbName: staging ? "HWGenchoDrawDB_stg" : "HWGenchoDrawDB"') || src.includes("dbName: staging ? 'HWGenchoDrawDB_stg' : 'HWGenchoDrawDB'") || src.includes('staging ? "HWGenchoDrawDB_stg" : "HWGenchoDrawDB"'));
  check("開くときは AppProfile.dbName を使う", src.includes("indexedDB.open(AppProfile.dbName,1)"));
  check("表示設定キーの元の名前 hwDrawingOnlyProjects は残している", src.includes("storageKey('hwDrawingOnlyProjects')") && src.includes('stgDraw:'));
  check("スキーマ HWGenchoDrawProject は変えていない", src.includes("schema:'HWGenchoDrawProject'"));
  check("autosave:current キーは変えていない", src.includes("key:'autosave:current'"));
  check("HTMLの基本タイトルは COCOMI現調図 v1.69（お試しはプロファイルで付与）", src.includes("<title>COCOMI現調図 v1.69</title>"));
  check("ホーム画面に COCOMI WORKS と新しく描くがある", src.includes("COCOMI WORKS") && src.includes("新しく描く") && src.includes("保存した図面を見る"));
  check("ホームに「ホーム画面に追加」の案内がある", src.includes("ホーム画面に追加") && src.includes("id=\"homeInstallBtn\""));
  check("manifest と apple-touch-icon を読んでいる", src.includes('href="manifest.webmanifest"') && src.includes('href="icons/apple-touch-icon.png"'));
  check("@media print でホームと橙帯を隠す", src.includes("#homeGate,.home-back-btn") && src.includes("#stagingBanner") && src.includes("@media print"));

  const server = await startServer();
  const browser = await puppeteer.launch({ executablePath: CHROME, args: ["--no-sandbox", "--disable-gpu"], headless: "new" });

  // ---- お試しパス ----
  const page = await browser.newPage();
  page.on("pageerror", (e) => failures.push("pageerror " + e));
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:" + PORT + STG + "/", { waitUntil: "domcontentloaded" });
  await dismissOpening(page);

  const start = await page.evaluate(() => ({
    home: document.body.classList.contains("home-pick"),
    gate: !!(document.getElementById("homeGate") && getComputedStyle(document.getElementById("homeGate")).display !== "none"),
    title: document.title,
    app: (document.querySelector(".mg-app") || {}).textContent,
    series: (document.querySelector(".mg-series") || {}).innerText.replace(/\s+/g, " ").trim(),
    newBtn: !!(document.getElementById("homeNew")),
    shellHidden: getComputedStyle(document.querySelector(".appShell")).display === "none",
    banner: (document.getElementById("stagingBanner") || {}).textContent || "",
    staging: window.AppProfile && AppProfile.staging,
    dbName: window.AppProfile && AppProfile.dbName,
    prefix: window.AppProfile && AppProfile.storagePrefix,
    lsKey: window.AppProfile && AppProfile.storageKey("hwDrawingOnlyProjects")
  }));
  check("起動時にホーム画面が出る", start.home && start.gate && start.shellHidden, JSON.stringify(start));
  check("お試し版の見出しとタイトルに（お試し）がある", start.title.includes("COCOMI現調図（お試し）") && start.app === "COCOMI現調図（お試し）" && start.title.includes("v1.69-stg"), JSON.stringify({ title: start.title, app: start.app }));
  check("シリーズ名 COCOMI WORKS", start.series.indexOf("COCOMI WORKS") === 0, start.series);
  check("橙帯「お試し版です（本番とは別のデータ）」が出る", start.banner === "お試し版です（本番とは別のデータ）", start.banner);
  check("お試し版のDBは HWGenchoDrawDB_stg", start.staging === true && start.dbName === "HWGenchoDrawDB_stg", JSON.stringify({ staging: start.staging, dbName: start.dbName }));
  check("お試し版のlocalStorage接頭辞は stgDraw:", start.prefix === "stgDraw:" && start.lsKey === "stgDraw:hwDrawingOnlyProjects", JSON.stringify({ prefix: start.prefix, lsKey: start.lsKey }));

  await page.click("#homeNew");
  await wait(500);
  const edited = await page.evaluate(() => ({
    home: document.body.classList.contains("home-pick"),
    shell: getComputedStyle(document.querySelector(".appShell")).display !== "none",
    back: !!(document.getElementById("homeBackBtn") && getComputedStyle(document.getElementById("homeBackBtn")).display !== "none"),
    status: (document.getElementById("status") || {}).textContent
  }));
  check("「新しく描く」で編集画面に入る", !edited.home && edited.shell && edited.back, JSON.stringify(edited));

  await page.click("#homeBackBtn");
  await wait(400);
  const back = await page.evaluate(() => ({
    home: document.body.classList.contains("home-pick"),
    continueVisible: !!(document.getElementById("homeContinue") && !document.getElementById("homeContinue").hidden)
  }));
  check("「← ホーム」でホームに戻れる", back.home, JSON.stringify(back));
  check("編集したあとは「途中の作業を続ける」が出る", back.continueVisible);

  await page.click("#homeContinue");
  await wait(400);
  check("「途中の作業を続ける」で編集画面に戻る", await page.evaluate(() => !document.body.classList.contains("home-pick")));

  await page.click("#homeBackBtn");
  await wait(300);
  const usedDb = await page.evaluate(async (pkg) => {
    const dbName = AppProfile.dbName;
    await new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName, 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction("records", "readwrite");
        tx.objectStore("records").put({ key: "final:proj_fic_home_1:1", kind: "final", updatedAt: "2026-12-01T00:00:00.000Z", data: pkg });
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      };
    });
    const prodHas = await new Promise((resolve) => {
      const req = indexedDB.open("HWGenchoDrawDB", 1);
      req.onupgradeneeded = () => { req.result.createObjectStore("records", { keyPath: "key" }); };
      req.onsuccess = () => {
        if (!req.result.objectStoreNames.contains("records")) return resolve(false);
        const tx = req.result.transaction("records", "readonly");
        const q = tx.objectStore("records").get("final:proj_fic_home_1:1");
        q.onsuccess = () => resolve(!!q.result);
        q.onerror = () => resolve(false);
      };
      req.onerror = () => resolve(false);
    });
    return { dbName, prodHas };
  }, FIC_PKG);
  check("架空データは stg DB に書き、本番DB名には入れない", usedDb.dbName === "HWGenchoDrawDB_stg" && usedDb.prodHas === false, JSON.stringify(usedDb));

  await page.click("#homeSaved");
  await wait(500);
  const list = await page.evaluate(() => ({
    pane: !document.getElementById("homeSavedPane").classList.contains("hidden"),
    menuHidden: document.getElementById("homeMenu").classList.contains("hidden"),
    text: document.getElementById("homeSavedList").innerText
  }));
  check("「保存した図面を見る」で一覧が出る", list.pane && list.menuHidden && list.text.includes("架空現場A"), JSON.stringify(list));

  const opened = await page.evaluate(async () => {
    const btn = [...document.querySelectorAll("#homeSavedList button")].find((b) => b.textContent === "開く");
    if (!btn) return { noBtn: true };
    btn.click();
    return true;
  });
  await wait(800);
  const afterOpen = await page.evaluate(() => ({
    home: document.body.classList.contains("home-pick"),
    name: (document.getElementById("projectName") || {}).value,
    status: (document.getElementById("status") || {}).textContent
  }));
  check("一覧の「開く」で保存図面が編集画面に入る", opened === true && !afterOpen.home && afterOpen.name === "架空現場A", JSON.stringify({ opened, afterOpen }));

  // ---- 本番パス（同じファイル）では帯なし・元のDB ----
  const p2 = await browser.newPage();
  p2.on("pageerror", (e) => failures.push("prod-path pageerror " + e));
  await p2.goto("http://127.0.0.1:" + PORT + PROD + "/", { waitUntil: "domcontentloaded" });
  await dismissOpening(p2);
  const prod = await p2.evaluate(() => ({
    staging: window.AppProfile && AppProfile.staging,
    dbName: window.AppProfile && AppProfile.dbName,
    prefix: window.AppProfile && AppProfile.storagePrefix,
    banner: !!document.getElementById("stagingBanner"),
    title: document.title,
    app: (document.querySelector(".mg-app") || {}).textContent
  }));
  check("本番パスでは元のDB名・接頭辞なし・橙帯なし", prod.staging === false && prod.dbName === "HWGenchoDrawDB" && prod.prefix === "" && prod.banner === false, JSON.stringify(prod));
  check("本番パスではタイトルに「お試し」も -stg も付かない", prod.title === "COCOMI現調図 v1.69" && prod.app === "COCOMI現調図", JSON.stringify({ title: prod.title, app: prod.app }));
  await p2.close();

  await browser.close();
  server.close();
  if (failures.length) { console.log("\nFAILED " + failures.length); failures.forEach((f) => console.log(" - " + f)); process.exit(1); }
  console.log("\nALL PASSED");
})().catch((e) => { console.error(e); process.exit(2); });
