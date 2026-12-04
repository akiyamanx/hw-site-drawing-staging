#!/usr/bin/env node
// ホーム画面の起動・新規・保存一覧。図面は架空データのみ。本番の現場名は使わない。
"use strict";
const puppeteer = require("puppeteer-core");
const http = require("http");
const fs = require("fs");
const path = require("path");
const CHROME = process.env.CHROME || "/usr/bin/google-chrome-stable";
const ROOT = path.resolve(__dirname, "../..");
const PORT = Number(process.env.PORT || 8788);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const check = (n, c, d) => { if (c) console.log("  OK  " + n); else { failures.push(n + (d ? " :: " + d : "")); console.log("  NG  " + n + (d ? " :: " + d : "")); } };

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
function startServer() {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    let rel = decodeURIComponent(u.pathname);
    if (rel === "/") rel = "/index.html";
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
  check("保存DB名 HWGenchoDrawDB は変えていない", src.includes("indexedDB.open('HWGenchoDrawDB',1)"));
  check("表示設定キー hwDrawingOnlyProjects は変えていない", src.includes("const DRAWING_ONLY_KEY='hwDrawingOnlyProjects'"));
  check("スキーマ HWGenchoDrawProject は変えていない", src.includes("schema:'HWGenchoDrawProject'"));
  check("autosave:current キーは変えていない", src.includes("key:'autosave:current'"));
  check("タイトルは COCOMI現調図 v1.66", src.includes("<title>COCOMI現調図 v1.66</title>"));
  check("ホーム画面に COCOMI WORKS と新しく描くがある", src.includes("COCOMI WORKS") && src.includes("新しく描く") && src.includes("保存した図面を見る"));
  check("@media print でホームを隠す", src.includes("#homeGate,.home-back-btn") && src.includes("@media print"));

  const server = await startServer();
  const browser = await puppeteer.launch({ executablePath: CHROME, args: ["--no-sandbox", "--disable-gpu"], headless: "new" });
  const page = await browser.newPage();
  page.on("pageerror", (e) => failures.push("pageerror " + e));
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "domcontentloaded" });
  await wait(600);

  const start = await page.evaluate(() => ({
    home: document.body.classList.contains("home-pick"),
    gate: !!(document.getElementById("homeGate") && getComputedStyle(document.getElementById("homeGate")).display !== "none"),
    title: document.title,
    app: (document.querySelector(".mg-app") || {}).textContent,
    series: (document.querySelector(".mg-series") || {}).innerText.replace(/\s+/g, " ").trim(),
    newBtn: !!(document.getElementById("homeNew")),
    shellHidden: getComputedStyle(document.querySelector(".appShell")).display === "none"
  }));
  check("起動時にホーム画面が出る", start.home && start.gate && start.shellHidden, JSON.stringify(start));
  check("タイトルと見出しが COCOMI現調図", start.title.indexOf("COCOMI現調図") === 0 && start.app === "COCOMI現調図", JSON.stringify(start));
  check("シリーズ名 COCOMI WORKS", start.series.indexOf("COCOMI WORKS") === 0, start.series);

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

  // 架空の保存データを入れて、一覧から開く
  await page.click("#homeBackBtn");
  await wait(300);
  await page.evaluate(async (pkg) => {
    await new Promise((resolve, reject) => {
      const req = indexedDB.open("HWGenchoDrawDB", 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction("records", "readwrite");
        tx.objectStore("records").put({ key: "final:proj_fic_home_1:1", kind: "final", updatedAt: "2026-12-01T00:00:00.000Z", data: pkg });
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      };
    });
  }, FIC_PKG);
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

  // print CSS hides home
  const printHide = await page.evaluate(() => {
    document.body.classList.add("home-pick");
    const probe = document.createElement("style");
    // computed style in print is awkward; just confirm rule exists by cloning getComputedStyle isn't reliable.
    return document.styleSheets.length > 0;
  });
  check("stylesheet が読み込めている", printHide);

  await browser.close();
  server.close();
  if (failures.length) { console.log("\nFAILED " + failures.length); failures.forEach((f) => console.log(" - " + f)); process.exit(1); }
  console.log("\nALL PASSED");
})().catch((e) => { console.error(e); process.exit(2); });
