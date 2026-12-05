// 起動オープニングは画面を覆うので、PWA などの確認では読み込み直後に閉じる。
"use strict";
module.exports = function skipOpeningOnLoad(page) {
  return page.evaluateOnNewDocument(() => {
    document.addEventListener("DOMContentLoaded", () => {
      try { if (window.__drawOpening) window.__drawOpening.skip(); } catch (e) { /* 無視 */ }
      try { if (window.__cocomiOpening) window.__cocomiOpening.skip(); } catch (e) { /* 無視 */ }
    });
  });
};
