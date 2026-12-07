# インストール（ホーム画面に追加）— お試し版 v1.69-stg

Android の Chrome で、お試し版のページ（https://akiyamanx.github.io/hw-site-drawing-staging/ ）を開き、ホーム画面の「ホーム画面に追加」を押すか、ブラウザ右上のメニューから「アプリをインストール」または「ホーム画面に追加」を押します。

iPhone の Safari では、下の四角と矢印のボタン（共有）から「ホーム画面に追加」を選びます。

名前は「COCOMI現調図（お試し）」（短い名前は「現調図(お試し)」）で、本番の現調図とは別のアプリとして並びます。アイコンはティール地に白い「C」で、下に橙の帯が付きます。

## 中身
- `manifest.webmanifest`: 名前、`id` と `scope` と `start_url` はこのリポのパス（`/hw-site-drawing-staging/`）、`display: standalone`、192/512 のアイコンと maskable、テーマ色 `#0a9396`。
- `sw.js`（サービスワーカー）:
  - 扱うのは、このフォルダの中の同じオリジンの GET だけ。別オリジンや POST、認証付き通信には触れません。登録の scope もこのフォルダだけなので、同じ `akiyamanx.github.io` の他のアプリ（見積り・業務Pro）や本番（`/hw-site-drawing/`）には効きません。
  - HTML・JS・manifest・アイコン・オープニングは、いつもネットを先に見ます。ネットに届かないときだけ、控えを使います。
  - 控えの名前は `hwdraw-stg-<版>`（今は `hwdraw-stg-v1.69-stg`）。起動時に、この名前で始まる古い版の控えだけ消します（本番の `hwdraw-v…` や他アプリの控えは触りません）。
- 保存データ（IndexedDB `HWGenchoDrawDB_stg` と `stgDraw:` 付きの localStorage）は、サービスワーカーもインストールも触りません。

## 確認の方法
`tests/pwa-sw.cjs`（偽の環境で SW の約束を確認）、`tests/e2e/pwa-e2e.js`（Chrome で installable 判定・オフライン・scope・保存先）、既存の `tests/e2e/home-e2e.js` と `tests/e2e/opening-e2e.js`。

## アイコン
`node tools/make-icons.js staging`（橙の帯つき）。本番用は `node tools/make-icons.js prod`（帯なし）。
