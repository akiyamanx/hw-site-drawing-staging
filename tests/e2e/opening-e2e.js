#!/usr/bin/env node
// お試し版の起動オープニング。スキップでホームへ。図面は架空データのみ。
"use strict";
const puppeteer = require("puppeteer-core");
const http = require("http");
const fs = require("fs");
const path = require("path");
const CHROME = process.env.CHROME || "/usr/bin/google-chrome-stable";
const ROOT = path.resolve(__dirname, "../..");
const PORT = Number(process.env.PORT || 8788);
const STG = "/hw-site-drawing-staging";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const check = (n, c, d) => { if (c) console.log("  OK  " + n); else { failures.push(n + (d ? " :: " + d : "")); console.log("  NG  " + n + (d ? " :: " + d : "")); } };

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
function startServer() {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    let rel = decodeURIComponent(u.pathname);
    if (rel === STG || rel === STG + "/") rel = "/index.html";
    else if (rel.indexOf(STG + "/") === 0) rel = rel.slice(STG.length);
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

(async () => {
  const files = ["opening.js", "opening-scene.js", "opening-audio.js", "opening.css", "sw.js"];
  for (const f of files) check("ファイルがある: " + f, fs.existsSync(path.join(ROOT, f)));
  const joined = files.map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
  check("オープニング一式に CDN / http URL が無い", !/https?:\/\//.test(joined));
  check("映像は Canvas 2D（getContext('2d')）", fs.readFileSync(path.join(ROOT, "opening-scene.js"), "utf8").includes("getContext('2d')"));
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  check("SW キャッシュ名はお試し版用 hwdraw-stg-v1.68-stg", sw.includes("hwdraw-stg-v1.68-stg") && sw.includes("ownCache"));
  for (const f of ["./opening.js", "./opening-scene.js", "./opening-audio.js", "./opening.css", "./index.html"]) {
    check("SW ASSETS に " + f, sw.includes("'" + f + "'") || sw.includes('"' + f + '"'));
  }
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  check("index は scene→audio→opening の順で読む", (() => {
    const a = html.indexOf("opening-scene.js");
    const b = html.indexOf("opening-audio.js");
    const c = html.indexOf("opening.js");
    return a > 0 && a < b && b < c;
  })());
  check("起動フックとタップでスキップ案内がある", html.includes("beginOpeningThenHome") && fs.readFileSync(path.join(ROOT, "opening.js"), "utf8").includes("タップでスキップ"));
  check("保存先のキーとDB名は変えていない", html.includes('staging ? "HWGenchoDrawDB_stg" : "HWGenchoDrawDB"') && html.includes("indexedDB.open(AppProfile.dbName,1)") && html.includes("key:'autosave:current'"));

  const server = await startServer();
  const browser = await puppeteer.launch({ executablePath: CHROME, args: ["--no-sandbox", "--disable-gpu"], headless: "new" });

  const page = await browser.newPage();
  page.on("pageerror", (e) => failures.push("pageerror " + e));
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:" + PORT + STG + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#opening-overlay", { timeout: 10000 });
  const mid = await page.evaluate(() => {
    const hint = (document.getElementById("op-skip-hint") || {}).textContent;
    const overlay = !!document.getElementById("opening-overlay");
    const homeUnder = document.body.classList.contains("home-pick");
    const db = window.AppProfile && AppProfile.dbName;
    if (window.__drawOpening && window.__drawOpening.seek) window.__drawOpening.seek(8);
    return { hint, overlay, homeUnder, db, hasCtl: !!(window.__drawOpening) };
  });
  check("起動するとオープニングが出て「タップでスキップ」がある", mid.overlay && mid.hint === "タップでスキップ", JSON.stringify(mid));
  check("オープニング中もホームの土台と stg DB 名はそのまま", mid.homeUnder && mid.db === "HWGenchoDrawDB_stg", JSON.stringify({ homeUnder: mid.homeUnder, db: mid.db }));

  await page.click("#opening-overlay");
  await page.waitForFunction(() => !document.getElementById("opening-overlay"), { timeout: 8000 });
  const after = await page.evaluate(() => ({
    overlay: !!document.getElementById("opening-overlay"),
    home: document.body.classList.contains("home-pick"),
    gate: !!(document.getElementById("homeGate") && getComputedStyle(document.getElementById("homeGate")).display !== "none"),
    app: (document.querySelector("#homeGate .mg-app") || {}).textContent,
    newBtn: !!document.getElementById("homeNew"),
    banner: (document.getElementById("stagingBanner") || {}).textContent || "",
    dbName: window.AppProfile && AppProfile.dbName
  }));
  check("スキップするとホームに着く", !after.overlay && after.home && after.gate && after.newBtn, JSON.stringify(after));
  check("ホーム到着後もお試しDB名・橙帯・アプリ名は維持", after.dbName === "HWGenchoDrawDB_stg" && after.banner === "お試し版です（本番とは別のデータ）" && after.app === "COCOMI現調図（お試し）", JSON.stringify(after));

  // reduced-motion: 短い静止のあとホームへ（タップでも即スキップ可）
  const p2 = await browser.newPage();
  p2.on("pageerror", (e) => failures.push("reduced pageerror " + e));
  await p2.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await p2.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
  await p2.goto("http://127.0.0.1:" + PORT + STG + "/", { waitUntil: "domcontentloaded" });
  await p2.waitForSelector("#opening-overlay", { timeout: 10000 });
  await p2.click("#opening-overlay");
  await p2.waitForFunction(() => !document.getElementById("opening-overlay") && document.body.classList.contains("home-pick"), { timeout: 8000 });
  check("prefers-reduced-motion でもスキップでホームに着く", await p2.evaluate(() => !document.getElementById("opening-overlay") && document.body.classList.contains("home-pick")));
  await p2.close();

  await browser.close();
  server.close();
  if (failures.length) { console.log("\nFAILED " + failures.length); failures.forEach((f) => console.log(" - " + f)); process.exit(1); }
  console.log("\nALL PASSED");
})().catch((e) => { console.error(e); process.exit(2); });
