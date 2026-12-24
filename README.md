# hw-site-drawing-staging（COCOMI現調図 お試し版）

COCOMI WORKS シリーズの現場現調図アプリの**お試し版**です。本番（https://akiyamanx.github.io/hw-site-drawing/ ）とは別のリポジトリ・別の保存先です。

お試し版の公開URL: https://akiyamanx.github.io/hw-site-drawing-staging/

同じオリジン `akiyamanx.github.io` で本番とデータが混ざらないよう、お試し版だけ IndexedDB 名を `HWGenchoDrawDB_stg`、localStorage キーに接頭辞 `stgDraw:` を付けます。本番の `HWGenchoDrawDB` と `hwDrawingOnlyProjects` は触れません。画面上には橙の「お試し版です（本番とは別のデータ）」帯が出ます。

**本番へは、アキヤさんの GO のあとに移します（このリポジトリを本番にマージしない）。** 同じ `AppProfile` を使えば、本番パス（`/hw-site-drawing/`）では元のDB名・接頭辞なし・橙帯なしになります。見出しの「（お試し）」と版の `-stg` も、お試しパスのときだけ付きます。

## 端末間の同期（v1.72-stg・接続試験）
現調図専用のGoogle OAuth WebクライアントID（許可するJavaScript生成元は Pages のオリジン、例：`https://akiyamanx.github.io`）と、同じGoogleアカウントを両端末で使います。Google Drive API と Google Identity Services を利用し、Drive のアプリ専用領域だけを読み書きします。業務プロのIDやクライアントシークレットは使いません。
- 現場メニュー「端末間の同期（試験）」→「この下書きを送る」。もう一方の端末で「Driveの控えを見る」から版を選びます。自動送信・自動削除・上書きはしません。開く前の下書きも端末に残ります。
- 日時ごとの版を残します。同じ内容の再送は一覧との照合で省きます。両方が前の版から別々に編集した場合も2版を保持し、自動で混ぜません。
- 対象は図面・調査票の入力値・図面に置いた画像。見本画像・Excel原本・出力したExcelは同期外です。試験上限は1件10MB、一覧150版。配置先はお試し版と専用クライアントのDrive領域に限定。
- ログインの認可トークンはページのメモリだけ。認可が切れたらアプリの接続ボタンから入り直してください。

## 現調ガイド（v1.75-stg）
現場メニュー → 「現調ガイド」。8工程・46確認項目を、未確認／確認済／要確認／対象外で記録。対象外には理由が必要です。工程移動・閉じるときに端末保存を確認でき、未入力や要確認の項目は最後に一覧表示します。入力された値と基準値の差を表示し、数値条件クリア／未達／判定待ちを区別します。機種・施工の最終判断はしません。測定値やお客様への連絡事項は⑥現地調査票と共通です。
- このリポジトリには特定メーカーの非公開マニュアルや現場データを入れていません。必要な現場固有基準は利用者が手元の JSON 参照ファイルを「現場基準ファイルを選ぶ」から読み込む方式。一般チェックのみでも利用できますが、参照未読込を明示します。
- ガイド控え・確認状況・補足・現場参照基準は現在の図面下書きと一緒に端末保存されます。既存の Drive 手動同期／利用者が有効にした自動同期の対象です。受信側は Drive 控えから該当版を開いてください。版は上書きせず、同時編集を自動結合しません。写真の枚数確認は手入力です。原本写真の保存・同期・提出は行いません。
- ガイドのチェックは施工可否や責任者承認、提出を意味しません。施工者向けメモ等はテキスト控えで確認し、必要事項を提出用調査票・図面へ転記してください。
- 端末をオフラインにする前に一度オンラインで開き、控えが利用できるか確認してください。本番の図面／Drive保存先／認証は未変更。
- 検証: `node --test tests/hw-guide.cjs tests/pwa-sw.cjs`、ブラウザ `tests/e2e/hw-guide-e2e.cjs`（架空データとMock Drive）、既存の調査票・見本・同期E2E。実アカウント・実端末の同期は未検証。

## 更新履歴
- v1.75-stg: 現調ガイド、工程別チェックと測定記録、参照基準のローカル読込、下書き同期、未確認一覧。
- v1.71-stg: ⑥現地調査票の「書式の見本を見る」で、端末内のPNG/JPEGを拡大表示できます。初回のみ画像を選択します。画像のコピーはその端末にだけ保存し、Excel・バックアップや公開リポジトリには追加しません。
- v1.70-stg: 現場メニューに「⑥ 現地調査票（試験）」を追加。測定値は図面と同じ端末内の下書きに保存。原本を選ぶと見本タブから記入例を閲覧のみで確認でき、書き出しは提出用タブの所定欄と右側の図だけに反映します。Rev.20260418 の記入前原本が対象（原本・実案件を同梱しない）。⑤ Excel出力は従来どおり。提出前に Excel の印刷プレビューで確認してください。
- v1.69-stg: 起動オープニングに音を付けた。はじめに「タップしてはじめる 🔊」（または「🔇 音なしではじめる」）の画面が出て、タップすると合成した音と一緒に始まる（音声ファイル・外部通信なし）。音あり/なしはホーム画面の「🔊 はじめの音」で切替・「もう一度見る」。記憶のキーは `hwdraw.opening.sound_stg`（本番は `_stg` なし）。iPhone はマナーモードだと音が出ない。保存先・図面データは変更なし。
- v1.68-stg: ホーム画面からスマホにインストールできるようにした（Android Chrome の「アプリをインストール」、iPhone の「ホーム画面に追加」）。名前は「COCOMI現調図（お試し）」（短い名前は「現調図(お試し)」）。アイコンは COCOMI の「C」マークで、下に橙の帯を付けて本番と見分けられる。Service Worker の控えは `hwdraw-stg-v1.68-stg` で、本番や他アプリの控えは消さない。保存先（`HWGenchoDrawDB_stg`）・オープニング・操作は変更なし。
- v1.67-stg: 起動のたびに COCOMI CORE オープニングを再生（星空修正済み）。画面のどこをタップしてもスキップでき、終わるとホームへ。音は自動再生しない。WebGLは使わず Canvas 2D。失敗時や prefers-reduced-motion ではすぐ（または短い静止表示のあと）ホームへ。オープニング用ファイルをリポジトリに含め、お試し版の Service Worker でオフライン再生できるようにした。保存先・ホームの操作は変更なし。
- v1.66-stg: ホーム画面（COCOMI WORKS / COCOMI現調図）と、本番とは別の保存先・お試し版の表示。
- v1.66: 起動時にホーム画面を追加（シリーズ名「COCOMI WORKS」、アプリ名「COCOMI現調図」）。「新しく描く」「保存した図面を見る」「バックアップを読み込む」。前回の作業があれば「途中の作業を続ける」。編集画面から「← ホーム」で戻れる。
- v1.65 以前は本番リポジトリ `akiyamanx/hw-site-drawing` の履歴を参照。

### v1.76 staging: practical field guidance
- All 46 cards now present concrete questions/actions, what to enter, a clearly fictional entry example, and optional private reference details. Related inputs and numeric comparisons are on the same card.
- A private `COCOMIPreselection1` JSON file can contain named sites and an optional `COCOMIFieldGuideReference1` object. Import and explicitly choose a site; only that draft's candidate equipment, estimated conditions, and required flow are set. The reference is adopted if none is already set. Actual readings, checks, and other drafts are not changed.
- Blank/error criteria stay unknown, never copied from another site. The candidate fields can be entered manually and follow the existing draft-save and opt-in Drive handoff. Neither the private manufacturer reference nor any real customer data is stored in this public repository.

### v1.77 staging: original PDF
- The guide opens a separate original-PDF viewer: import an unmodified PDF up to 20 MiB, keep it locally, and open or export it without changing the current drawing. Native browser PDF viewing or downloading depends on the device.
- Explicit manual upload/download to the user's app-private Drive is separate from drawing drafts and uses the existing appData authorization. Original bytes are checked by SHA-256 and same-file uploads are deduplicated. No customer or manufacturer PDF is committed to this repository.

### v1.78 staging: flow highlights
Each stage has a prominent concise action, verification owner, escalation conditions, and numeric criteria from the loaded private reference. No draft-schema or sync changes.

### v1.79 staging: survey references and mailbox
The guide groups preselection, request PDF, and manual. Site PDFs can be registered from a local file or after a separate, user-initiated Gmail read-only connection (Gmail API must be enabled for the existing Gencho OAuth client). The list is bounded to manufacturer survey messages; only a selected PDF, with confirmation of site and document role, is stored with the draft. The draft still uses its normal 10 MiB Drive limit; each source PDF is limited to 1.5 MiB. The existing appointment name can be copied to the form only after confirmation. No automatic OCR or extraction from arbitrary PDFs, sending, deletion, or background polling. First-stage contractors need not be on site: note store contact, observed conditions and later manufacturer/contractor confirmation.

### v1.80 staging: one-pass field entry
April template list selections appear in the survey form and matching guide inputs. The personal staff list is read only from the locally selected original workbook, not bundled. Manual exceptions for weekday and pipe diameter follow the original warning-style lists. The guide and survey each restore the current draft's last position when switching between them; a direct return button is visible in the survey. Guided cards and survey form use the same cells. Candidate prefill fills empty fields only after review; no assumed water values are copied to measured fields. The new original-PDF reading button supports text-bearing preselection sheets and uses the local OCR reader shared with GyomuPro for request PDFs; first use of PDF/OCR libraries requires internet. Source names and account data are never bundled; review candidate site/address and do not conflate the manufacturer's requester with site contact.

### v1.81 staging: original hearing workbook
A separate workbook editor supports Rev.20260420, any matching store tabs (up to 20), the original's input cells, checkbox values, daily and hourly counts, notes and missing/balance warnings. The original layout and all non-input records are retained. Only changed input cell XML and the workbook's recalc-on-open flag change in an exported copy; Excel will recompute original formulas and conditional formatting on open. Original workbook file and edited values stay local; a separate manual Drive private version transfer keeps all stores together without changing drawing drafts. Confirm before switching versions, with prior local copy retained. No external email is sent by the app.

### お試し版 v1.93：図面の文字を移動
記号・壁・建具を選び、選択中の設定の「横向き」「縦向き」で名称と寸法をひとまとめにします。「文字を移動」から図面内の置き場所をタップし、移動した文字は直接ドラッグで微調整できます。記号本体は動かず、自動の引出線は入りません。元の個別位置へは「標準に戻す」。編集画面と図面画像出力で同じ位置・向きを使い、文字の設定は図面データに保存されます。

### お試し版 v1.95：名前と寸法を別々に表示

記号の設定で「名前を表示」「寸法を表示」を切り替えます。非表示は文字だけで、記号・寸法の値・設定済みの文字位置は残ります。

### お試し版 v1.94：スマホ縦表示
自動保存の表示は見出しの下の独立した行に配置。画面が短いときも図面の高さを確保するため、必要に応じて図面の外側を縦スクロールできます。

### お試し版 v1.96：図面の表記と文字サイズ
選択中の設定の「表記・文字サイズを変える」で、記号・壁・建具の名前と寸法を別々に入力し、文字の大きさを別々のスライダーで調整できます。写真の名前と矢印コメントにも対応。表示用の上書きなので型式、実寸、採寸値や元のコメントは変えません。空欄に戻すと自動表記。「表記・文字サイズを戻す」は表示位置・向き・表示のオン／オフを維持します。元から記号画像に描かれた印字は画像の一部です。

### お試し版 v1.97：柱を角ハンドルで調整
柱を選んで「大きさを変える」を押すと、指やペンでオレンジの角をドラッグできます。小さい柱でも角をつかめるようにし、正方形と反対側の角を維持します。「横幅」「縦幅」のどちらかを数値入力しても、もう片方が同じ寸法になります。

### v1.98-stg: 給水・排水・浄水の配管を縦・横・L字にする

配管を選択すると、設定の「配管の向き・90°曲がり」で上下左右に揃えられます。直線の丸を指やSペンで引く場合も、上下左右の近い方向に揃います。L字は「上に曲げる」などを押し、青丸で曲げた先の長さ、白い四角で曲がる位置を調整します。寸法の自動表記は2区間の合計で、排水・浄水の矢印は終点だけです。「直線に戻す」で曲がりを解除できます。既存の直線は操作するまで形状を変更しません。

回帰試験: `python tests/e2e/pipe-routing.py`。指・ペンのポインター、表示、Excel用画像、保存後の再開を確認します。

### v1.99-stg: 記号の縦横比を外したときは図形にも反映

「縦横比を固定」を外すと、角ハンドルまたは横幅・縦幅の数値で、記号そのものを長方形にできます。再び固定すると変更後の比率が維持されます。旧版で別々の寸法を保存した雨水枡・汚水枡も表示に反映されます。名称文字や柱を引き伸ばす変更ではありません。画面・保存後・Excel用画像を `python tests/e2e/free-symbol-aspect.py` で確認しています。

### v2.00-stg: 図面に置いた写真を角ハンドルで拡大・縮小

写真を選ぶと「↔ 大きさを変える」が出ます。オレンジの角を指やSペンで動かすと、写真枠の比率と矢印の先を保ったまま、反対の角を支点に拡大・縮小します。数値の横幅・縦幅でも従来どおり変更できます。保存・再開とExcel用画像は `python tests/e2e/photo-resize.py` で確認できます。

### v2.01-stg: 写真の矢印線を枠の外だけに表示

写真枠から指定した矢印の先までを描き、写真の中には線を描きません。矢印の先が枠内にある場合は線を表示せず、編集時は青丸を動かせます。既存の写真位置や矢印の先は保存値のままで、拡縮・再開やExcel用画像でも枠に接します。

### v2.02-stg: 写真の矢印の付け根を移動

写真を選び、緑の四角を枠に沿ってドラッグして、矢印の先は青丸で別々に調整できます。線が写真の内側を通らない辺だけが移動範囲です。写真を拡縮しても枠上の比率を維持します。「写真・矢印」から付け根の自動位置に戻せます。以前の写真は調整するまで従来どおりです。

### v2.03-stg: 井戸の深さ・使用年数に不明を記入

⑥の現地調査票・事前ヒヤリングシートの井戸欄は、数値または「不明」を記入できます。数値なら原本の単位・数値型のまま、「不明」はその欄の文字として出力します。原本のレイアウトと他の店舗タブは維持します。
