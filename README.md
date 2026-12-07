# hw-site-drawing-staging（COCOMI現調図 お試し版）

COCOMI WORKS シリーズの現場現調図アプリの**お試し版**です。本番（https://akiyamanx.github.io/hw-site-drawing/ ）とは別のリポジトリ・別の保存先です。

お試し版の公開URL: https://akiyamanx.github.io/hw-site-drawing-staging/

同じオリジン `akiyamanx.github.io` で本番とデータが混ざらないよう、お試し版だけ IndexedDB 名を `HWGenchoDrawDB_stg`、localStorage キーに接頭辞 `stgDraw:` を付けます。本番の `HWGenchoDrawDB` と `hwDrawingOnlyProjects` は触れません。画面上には橙の「お試し版です（本番とは別のデータ）」帯が出ます。

**本番へは、アキヤさんの GO のあとに移します（このリポジトリを本番にマージしない）。** 同じ `AppProfile` を使えば、本番パス（`/hw-site-drawing/`）では元のDB名・接頭辞なし・橙帯なしになります。見出しの「（お試し）」と版の `-stg` も、お試しパスのときだけ付きます。

## 更新履歴
- v1.69-stg: 起動オープニングに音を付けた。はじめに「タップしてはじめる 🔊」（または「🔇 音なしではじめる」）の画面が出て、タップすると合成した音と一緒に始まる（音声ファイル・外部通信なし）。音あり/なしはホーム画面の「🔊 はじめの音」で切替・「もう一度見る」。記憶のキーは `hwdraw.opening.sound_stg`（本番は `_stg` なし）。iPhone はマナーモードだと音が出ない。保存先・図面データは変更なし。
- v1.68-stg: ホーム画面からスマホにインストールできるようにした（Android Chrome の「アプリをインストール」、iPhone の「ホーム画面に追加」）。名前は「COCOMI現調図（お試し）」（短い名前は「現調図(お試し)」）。アイコンは COCOMI の「C」マークで、下に橙の帯を付けて本番と見分けられる。Service Worker の控えは `hwdraw-stg-v1.68-stg` で、本番や他アプリの控えは消さない。保存先（`HWGenchoDrawDB_stg`）・オープニング・操作は変更なし。
- v1.67-stg: 起動のたびに COCOMI CORE オープニングを再生（星空修正済み）。画面のどこをタップしてもスキップでき、終わるとホームへ。音は自動再生しない。WebGLは使わず Canvas 2D。失敗時や prefers-reduced-motion ではすぐ（または短い静止表示のあと）ホームへ。オープニング用ファイルをリポジトリに含め、お試し版の Service Worker でオフライン再生できるようにした。保存先・ホームの操作は変更なし。
- v1.66-stg: ホーム画面（COCOMI WORKS / COCOMI現調図）と、本番とは別の保存先・お試し版の表示。
- v1.66: 起動時にホーム画面を追加（シリーズ名「COCOMI WORKS」、アプリ名「COCOMI現調図」）。「新しく描く」「保存した図面を見る」「バックアップを読み込む」。前回の作業があれば「途中の作業を続ける」。編集画面から「← ホーム」で戻れる。
- v1.65 以前は本番リポジトリ `akiyamanx/hw-site-drawing` の履歴を参照。
