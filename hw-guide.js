/* Field guide: general checklist. Private manufacturer-specific instructions are imported locally. */
const HWGuide = (() => {
  'use strict';
  const steps = [
    ['prep','事前準備',[
      ['kit','計測器・接続部材・必要書類・採水容器を準備'],['selection','仮機種・タンク・送水ポンプと必要流量を確認'],
      ['contact','訪問先・責任者・営業や駐車の制約を確認'],['use','接続用途・台数・希望箇所・営業時間を確認']]],
    ['measure','原水・測定',[
      ['source','原水の種類を店舗に確認'],['inlet','引込予定箇所・測定箇所・口径を確認'],
      ['flow','各動水圧で流量、解放時流量、静水圧を測定'],['quality','TDS・残留塩素を測定'],
      ['sample','井戸水等の採水・容器表示・受渡しを確認'],['judge','仮機種の必要流量と実測を照合・不足時は担当者確認'],
      ['restore','測定後の復旧・漏れ・接続部の状態を確認']]],
    ['size','機器・寸法',[
      ['model','HW本体の最終候補・寸法・屋外条件を確認'],['tank','タンク容量・寸法・吐水口向き・余裕を確認'],
      ['pump','送水ポンプ型式・接続先上限・電源・スペースを確認'],
      ['space','保守スペース・凍結・塩害・機器カバー・外装を確認']]],
    ['layout','設置場所',[
      ['locations','洗車設備と給排水に近い場所を優先検討'],['layout','本体・タンク・ポンプ配置、漏水・動線・美観を確認'],
      ['surface','床材・傾斜・土間工事・物置を確認'],['drain','濃縮水排出先・配管勾配・吐出口・防臭・立上げ条件を確認'],
      ['owner','店舗責任者に配置案を示し、希望・合意を記録']]],
    ['route','配管ルート',[
      ['feed','給水取出しから本体までの距離・口径・分岐'],['pure','本体からタンク、タンクからポンプまでの距離'],
      ['out','送水ポンプから各接続先までの経路・合計距離'],['waste','本体から排水までの距離・高低差'],
      ['fixtures','洗車機・高圧洗浄機などの型式・配管径・切替方法'],['routeExtra','動線・高所・追加工事・接続先追加の有無を記録']]],
    ['mark','位置決め・電気',[
      ['shed','物置・土間の位置を印と基準寸法で記録'],['hole','穴あけ位置・径・壁材・厚さ・下地を確認'],
      ['faucet','新設水栓の位置・固定下地・マーキング'],['power','機種別電源・配電盤／分電盤・コンセント位置を確認（施工条件は有資格者と確認）'],
      ['signal','通信状況・凍結対策・必要な一次工事を記録']]],
    ['photo','写真の撮影',[
      ['phOverall','現場全体・入口・周辺'],['phPlace','機器設置予定場所の詳細・寸法'],['phWater','給水・取出し・水道メーター'],
      ['phDrain','排水・桝・グレーチング'],['phExisting','既設機器と接続部'],['phRoute','給排水・送水配管ルートから末端まで'],
      ['phPower','配電盤・分電盤・電源箇所'],['phMark','テープの印・寸法・穴あけ箇所'],['phOther','測定値・特殊条件・追加工事の証拠写真']]],
    ['finish','最終確認・提出準備',[
      ['sheet','現調票の項目・実測値・未測定の理由を確認'],['drawing','設置図に位置・寸法・接続・配管・写真との対応を記載'],
      ['customer','お客様への連絡事項・一次工事・責任者確認'],['contractor','施工業者向け連絡事項・要確認・別途見積を記録'],
      ['agreement','承認・変更時の再確認方法を記録'],['handoff','提出期限・写真・現調キットの返却段取りを確認']]]
  ];
  // A short, general decision aid. Actual numerical limits still come from the private reference.
  // Each entry: one-line flow label, action, counterpart, condition that needs escalation.
  const keyPoints = {
    prep:['接続先と台数を照合','営業が事前に聞き取った接続用途・台数を店舗で照合する。洗車機・高圧洗浄機・洗濯機など、純水にするものを一つずつ確認。使用回数と同時使用も念のため確認。写真は各工程の作業中にも撮る。','店舗責任者：接続希望と使い方／メーカー担当：事前選定の内容','候補と現場の希望が違う、必要流量が空欄・計算エラーならメーカーへ。仮選定を確定扱いにしない。'],
    measure:['測定値で候補を判定','引込予定位置で測定口径を確認（測定口径と施工分岐径は別）。KPは0.2 MPa・最高水温、KRは0.3 MPa・最高水温と⑶の運転圧力・最低水温の両方で比較。水源・TDS・残留塩素も確認。井戸水は採水、復旧後は漏れ確認。','店舗責任者：水源・測定許可／メーカー担当：流量不足・採水の確認','流量不足・必要値不明・適切な口径で測れない場合は機種確定を保留し、メーカーへ相談。'],
    size:['本体・タンク・ポンプの寸法','機種候補が決まってから3点の寸法、タンクの吐水口と保守余裕、屋外カバー・物置、送水ポンプの接続能力を確認。','メーカー担当：機種と仕様、接続先の上限／店舗：使えるスペース','仮機種未確定、置けない、接続先がポンプの能力を超える場合は配置・仕様の確定を保留。'],
    layout:['安全・動線を優先して提案','洗車場と給排水に近い場所を優先。タンクとポンプは一緒に置き、床・漏水時の影響・動線・保守・排水を確認。既設水栓全部への接続希望などは基本工事内の案を先に検討し、現地に案を示す。','店舗責任者：置き場所、動線、排水先の合意／メーカー担当：例外工事','排水条件を満たさない、設置案に合意がない場合は確定しない。追加工事は別途相談。'],
    route:['基本工事内か・切替を確認','各配管を実際のルートに沿って測り、接続機器の型式・口径・切替方法を確認。配管が通行や高所にかかる箇所も残す。','店舗責任者：通路と既存水道水ライン／メーカー担当：機器別切替方式・基本工事外の扱い','距離超過・接続先追加・高所や貫通が必要なら備考へ記録し、追加工事・再選定の要否を相談。'],
    mark:['一次工事に伝わる位置と寸法','テープの印だけでなく固定基準からの寸法、穴あけ候補の壁材・厚み・下地、水栓位置、電源・分電盤を記録。','現地の店舗責任者：設備位置・工事連絡窓口／後日MFD・一次工事担当や電気業者：施工条件','一次工事業者が不在でも、現調で分かる範囲を記録。下地・電源仕様の不明点はMFDへ引き継ぎ、施工確定はしない。'],
    photo:['第三者が施工できる写真','写真は各工程で撮り、ここでは漏れを確認。全景、機器場所、給排水、既設接続、メーター、配電盤、マーキング、配管の始点から末端まで。寸法・写真番号を対応させる。','店舗責任者：撮影許可／施工担当：写真から分かるか','必要枚数だけでなく撮影箇所が揃っているか。撮れない場合は理由を記録し、未確認とする。'],
    finish:['提出前に承認と不足を確認','現調票と図面、実測・写真・備考を照合。お客様側の一次工事と施工担当向け注意を分けて記載。図面変更は改めて確認を取る。','店舗責任者：配置・変更の承認／メーカー担当：提出・不足・追加見積','未判定・未確認・承認待ちを残したまま完了扱いにしない。提出期限・写真・機材返却も確認。']
  };
  function stageCriteria(key,ref){
    const l=ref?.limits||{};
    const fmtLimit=(v,unit)=>typeof v==='number'&&Number.isFinite(v)?v+unit:'原本確認';
    if(key==='measure')return '測定口径：'+fmtLimit(l.meterDiameter,'A以上')+' ／ KP：0.2 MPa・最高水温 ／ KR：0.3 MPa・最高水温 ＋ ⑶の運転圧力・最低水温';
    if(key==='size')return 'タンク周囲：'+fmtLimit(l.tankClear,'cm以上');
    if(key==='layout')return '排水勾配：'+fmtLimit(l.drainSlope,'%以上')+' ／ 吐出口と水面：'+fmtLimit(l.drainGap,'mm以上');
    if(key==='route')return '給水→本体 '+fmtLimit(l.feed,'m以内')+' ／ 本体→タンク '+fmtLimit(l.pure,'m以内')+' ／ タンク→ポンプ '+fmtLimit(l.pump,'m以内')+' ／ 送水合計 '+fmtLimit(l.out,'m以内')+' ／ 排水 '+fmtLimit(l.waste,'m以内');
    if(key==='photo'||key==='finish')return '必要写真：'+fmtLimit(ref?.minPhotos,'枚以上');
    return '';
  }
  // Generic work aids; the separately imported reference supplies manufacturer-specific criteria.
  // Tuple: ask / do, what to record, example (fictional).
  const prompts = {
    kit:['出発前に持ち物を実物で確認。計測器の電池、接続部材、採水容器、書類はある？','不足品・動作確認の結果を書く。','計測器動作OK、採水容器2本、予備接続金具あり'],
    selection:['事前機種選定表を開き、本体・タンク・ポンプ・想定使用水量・⑶の運転圧力・最低／最高水温時の必要流量を確認。空欄や計算エラーは担当者へ聞く。','事前選定欄へ転記。これは候補であって現地実測ではない。','候補機種A、タンク1基、必要流量は担当者確認待ち'],
    contact:['「今日はどなたに確認を取ればよいですか？ 営業中に測定で水を止めても大丈夫ですか？ 工事可能な曜日・時間、搬入車の駐車場所、通路や立入禁止箇所はありますか？」','責任者・連絡先は必要な範囲で、停止可能な時間、搬入・駐車条件を記録。','店長立会い、断水12〜13時のみ、裏口から搬入、来客用駐車不可'],
    use:['「営業から伺っている用途はこれで合っていますか？ 洗車機・高圧洗浄機・洗濯機など、純水にする機器と台数を確認させてください。」 相違や使用回数・同時使用は念のため確認し、選定変更はMFDへ。','各設備の用途、台数、型式、希望場所、最大使用回数・同時使用と時間を記録。','洗車機1台、高圧洗浄機1台、同時使用あり、8〜19時、奥の洗車場'],
    source:['「こちらの水は水道水ですか、井戸水ですか？ 切替やほかの水源はありますか？」 原水の系統を見て確認。不明ならTDS・残留塩素の測定結果も踏まえ店舗に再確認。','現調票の原水欄に確認できた種類を入力。わからなければ要確認。','井戸水、責任者確認済'],
    inlet:['「機器の引込に使える配管・止水バルブ・水量を測れる口はどこですか？」 指差しで確認し、それぞれの口径を調べる。','引込側と測定側の口径を別々に入力。測定位置を図と写真に残す。','引込15A、測定20A、倉庫手前のバルブ'],
    flow:['測定前に断水・放流の許可を得る。指定の測定キットと手順で、解放時流量、各動水圧時の流量、静水圧を確認。','圧力ごとのL/分と静水圧MPaを各欄へ。出せない圧力は空欄＋理由。','例：0.2MPaで24.8L/分、0.4MPaは到達不可'],
    quality:['原水の測定に適した場所でTDSと残留塩素を指定キット・手順で測る。測定器の表示単位も確認。','TDSと残留塩素は別々に、単位・測定位置も記録。','TDS 150µS/cm、残留塩素0.2mg/L（例）'],
    sample:['井戸水の場合は採水を忘れず、店舗に採水場所を確認。清潔な指定容器に採り、現場名・採水日・水源を表示してMFDへ引き渡す。','容器本数、採水位置、受渡し予定。採らなかった場合は理由。','井戸水、採水1本、12/22、担当者へ返却予定'],
    judge:['KPは最高水温時の必要流量と0.2 MPaの実測を照合。KRは最高水温時の必要流量と0.3 MPa、最低水温時の必要流量と⑶の運転圧力での実測を別々に照合。不足・基準不明はマーフィードへ連絡。','基準値と実測値、候補変更が必要かを控える。数値判定だけで最終確定しない。','基準未記載のため判定待ち、担当者に確認依頼'],
    restore:['測定器を外した箇所を元に戻し、通水後に漏れや緩みがないか目視。店舗に復旧完了を伝える。','復旧時刻・漏れの有無、劣化部材などを記録。','12:10復旧、漏れなし、ホースバンド劣化あり'],
    model:['流量判定で候補を確認してから、候補の仕様図と設置可能な幅・奥行・高さ、屋内外、搬入経路を照合。不足や不明の場合は仮案として記録。','候補型式、寸法、設置場所、カバー・物置の必要性を記録。','候補機種A、屋外予定、機器カバー要確認'],
    tank:['「タンクを置ける範囲はどこまでですか？」 幅・奥行・高さ、吐出口方向と周囲のすき間を測る。','容量、基数、吐出口の向き、最小すき間を記録。','1,000L×1、吐出口右向き、最小すき間20cm'],
    pump:['送水先の台数と同時使用を事前選定と照合。候補ポンプの型式・仕様図・寸法を確認し、接続上限や電源の例外はMFDに確認。名称だけで電源を判断しない。','候補ポンプ、接続先、設置スペース、電源条件を記録。','ポンプ候補A、洗車機と高圧洗浄機、電源要確認'],
    space:['機器の点検・部材交換に必要な前後左右の余裕を測る。凍結・塩害・雨・日射など設置環境を見て聞く。','最も狭い保守スペースと防護設備の要否。','前方作業スペース60cm、冬季凍結対策要確認'],
    locations:['「純水を使いたい場所はどこですか？ 設置希望はありますか？」 洗車場内、近くの屋外、分割配置などを順に検討。基本工事内で使いやすく保守できる案を優先。','優先案と、使えない候補の理由。','洗車場横を第一案、裏側は車両通行のため不可'],
    layout:['本体・タンク・ポンプの仮置き位置を示し、扉開閉、作業動線、車両通行、漏水時の影響を確認。','配置と障害物、立入・保守動線を図に記録。','本体右、タンク左、ポンプ側面、扉開閉OK'],
    surface:['床は土・砂利・コンクリート・アスファルトのどれか、水平か、基礎や物置が必要か確認。','床材、傾斜、土間・固定工事の必要性。','既設コンクリート、傾斜あり、水平土間検討'],
    drain:['「排水してよい場所はどこですか？」 排水先の種類、経路・高低差・水面までの距離を実測し、施設の許可を確認。','排水先、勾配、吐出口の間隔、立上げや防臭の要確認事項を記録。','排水桝へ、勾配2.5%、水面まで40mm、施設確認待ち'],
    owner:['責任者と現場を歩き、設置位置と通路を示す。「この配置・動線でよいですか？ 変更希望は？」','誰がいつ何を確認したか、合意・希望・保留を記録。','店長と位置確認済、工事日程は未定'],
    feed:['原水の分岐予定位置から本体入口まで、実際に管を通すルートの長さを測る。曲がりや壁貫通も見る。','経路長、口径、分岐とバルブ位置を図と数値に記録。','壁沿い7.8m、分岐20A、途中貫通1か所'],
    pure:['本体出口→タンク、タンク出口→ポンプを別々にたどって実距離を測る。','2区間の長さを別欄へ。高さや曲がりはメモ。','本体〜タンク3m、タンク〜ポンプ1.5m'],
    out:['ポンプ出口から接続先を一つずつたどる。共通区間・分岐・末端を図示し、合計長と用途を確認。','各接続先・経路長・合計を記録。重複区間の扱いは担当者確認。','共通6m、洗車機4m、高圧洗浄機3m、合計13m'],
    waste:['本体排水口から承認された排水先まで実際の管路を測り、高低差も確認。','経路長と高低差、立上げなど例外を記録。','8m、下り、途中段差あり'],
    fixtures:['洗車機・高圧洗浄機などの銘板、継手、給水口を確認。HW不具合時も洗車機を既存水道水に切り替えられる経路を確保可能か確認。機器ごとに切替方式は異なる。高圧洗浄機に洗車機用の切替方式をそのまま適用しない。','機器ごとの型式、接続径、継手、水道水ラインの経路・切替可否。方式が不明ならMFDへ。','洗車機型式A、20A、水道水ラインあり、継手要確認'],
    routeExtra:['すべてのルートを歩き、通行、高所、貫通、既設設備との干渉、追加接続・工事を確認。','基本範囲外と追加見積が必要そうな内容、写真番号。','天井を横断、足場の要否確認、写真R-03'],
    shed:['物置や土間の四隅を許可を得て仮表示。壁・柱等の固定基準から縦横距離を測る。','設置位置、外形、壁からの距離を図と写真に残す。','壁から横20cm・縦35cm、四隅テープ'],
    hole:['貫通予定の位置を確認し、壁材・厚さ・裏側・配線配管など下地を調べる。現調では穴を開けない。','候補位置、径、厚み、下地・工事担当の未確定事項。','壁から高さ120cm、厚さ未確認、施工前調査必要'],
    faucet:['「水栓はどの位置・高さが使いやすいですか？」 固定できる下地と配管経路を確認。','取付位置・高さ・下地・種類、写真や図面の対応。','洗車場右壁、高さ100cm、固定下地要確認'],
    power:['店舗責任者に「分電盤と現在使える電源はどこですか？ 一次工事が必要な場合、店舗側の連絡窓口はどなたですか？」と聞く。工事業者の立会いは前提にせず、表示を確認し危険箇所には触れない。','本体とポンプの電源候補、分電盤・コンセント位置、店舗の一次工事窓口、要確認事項。電気仕様は後日MFD・有資格電気業者に引き継ぐ。','本体100V候補、ポンプ仕様未確定、専用回路は電気業者確認'],
    signal:['寒冷地・塩害・既設防護設備を確認。通信環境は遠隔監視など候補機種で必要な場合のみ補足し、現調時点で判断できない一次工事はMFDへ。','防護対策・一次工事の要否と店舗の連絡窓口。必要に応じ通信確認結果。','携帯電波あり、冬季対策と電源工事は担当者確認'],
    phOverall:['入口から現場全体、洗車場と建物の位置関係がわかる遠景を撮る。','写真番号や撮影方向。','P01入口、P02洗車場全景'],
    phPlace:['機器予定位置を全景・近景で撮る。スケールや基準物を入れ寸法が読めるように。','撮影位置と図面上の対応。','P03本体予定、P04タンク幅'],
    phWater:['分岐予定・止水栓・測定口・メーターを撮る。口径や表示が読める近景も。','写真番号と引込・測定の区別。','P05分岐、P06測定口'],
    phDrain:['排水桝やグレーチング、排水予定出口と落差の位置関係を撮る。','排水先と写真番号。','P07排水先、P08落差'],
    phExisting:['接続する既存設備の全景、型式銘板、接続部をそれぞれ撮る。','機器名と写真番号。','P09洗車機、P10銘板、P11接続'],
    phRoute:['給水・純水・送水・排水の各ルートを始点から終点へ順に撮影。曲がり・貫通・高所も。','ルート名と写真番号の順番。','P12給水始点、P13壁沿い、P14末端'],
    phPower:['分電盤の安全な外観、表示、電源予定位置を撮る。盤内部は無理に開けない。','写真番号と電源候補。','P15分電盤外観、P16コンセント候補'],
    phMark:['物置の四隅・穴あけ候補・水栓候補の印と基準寸法が読めるよう撮る。','写真番号と印の種類。','P17四隅、P18取付位置'],
    phOther:['測定器表示、特殊条件、別途工事の根拠を撮る。撮影一覧を数える。','実際に撮った合計枚数を入力。撮影できない箇所は理由。','P19測定表示、P20段差、合計20枚'],
    sheet:['入力した現調票を開き、必須欄・単位・実測値を原記録と照合。空欄の理由を確認。','未記入・誤記・未測定の理由を残す。','測定値照合済、この店舗の必要流量は確認待ち'],
    drawing:['図面に各機器、配管、電源・排水、基準寸法と写真番号が揃っているか現場と照合。','不足・修正した内容。','P05分岐を図へ追記、配管長照合済'],
    customer:['店舗責任者へ予定の配置・工事への影響と店舗側でお願いする一次工事の候補を説明。「ご不明点や希望は？」仕様・費用・日程は未確定なら約束せずMFDへ。','お客様に伝えた内容・未確定の条件を現調票の連絡欄へ。','工事日時別途、電源一次工事は店舗側確認'],
    contractor:['引込・排水・寸法・経路・電源・制約・別途見積候補をMFD連絡事項としてまとめる。現調者以外の施工担当者が読んで分かるようにする。現場に施工担当者がいる前提ではない。','施工業者／担当者向け連絡事項を記録。','壁貫通の下地未確認、排水先施設承認待ち'],
    agreement:['店舗責任者に配置案を示して確認し、承認の有無を記録。設置図に変更が生じた場合は図を作り直し、改めてお客様の承認印を取得する段取りをMFDと確認。チェック済だけで承認扱いにしない。','確認相手、日付、合意・保留・再確認方法。','店長へ配置案説明済、最終図面は再確認'],
    handoff:['提出先・期限・現調票と写真を確認。採水の提出、指示があれば修正再提出、キットの回収はMFDと調整。店舗側でキット回収を頼む前提にしない。','提出と返却予定、連絡済みか、残作業。','担当者へ送付予定、キット回収は別途調整']
  };
  const items = steps.flatMap(([, , a])=>a);
  const validIds = new Set(items.map(([id])=>id));
  const statusValues = new Set(['','done','na','hold']);
  const measuring = [
    ['E19','原水（現調票）','text'],['N19','解放時 L/分'],['N20','0.1 MPa L/分'],['N21','0.2 MPa L/分'],
    ['N22','0.3 MPa L/分'],['N23','0.4 MPa L/分'],['N25','原水TDS µS'],['N26','静水圧 MPa'],
    ['N27','引込側の口径 A'],['N28','測定側の口径 A']
  ];
  const preFields = [
    ['preSite','事前資料の店舗名','text'],['preDate','資料の作成日','date'],['preAddress','事前資料の住所','text'],
    ['preContact','訪問時の担当者・時間','text'],['preModel','候補の本体型式','text'],['preTank','候補タンク容量・基数','text'],
    ['prePump','候補ポンプ型式','text'],['preSource','想定原水（実測ではない）','text'],
    ['preTemps','想定最低〜最高水温（℃）','text'],['preTds','想定原水TDS（資料の値・単位）','text'],
    ['preOpPressure','機器の運転圧力（MPa・現場水圧ではない）','text'],['preUsage','最大／平均水量・使用用途','text'],
    ['preRequiredLow','最低水温時の必要流量 L/分（KRの基準）','number'],
    ['preModelQty','事前資料の本体台数','integer'],['prePumpQty','事前資料のポンプ台数','integer'],['preNote','事前資料の不明点や変更・確認事項','text']
  ];
  const extraFields = [
    ...preFields,
    ['chlorine','残留塩素（数値・単位）','text'],['required','最高水温時の必要流量 L/分（KP・KRの基準）','number'],
    ['siteFlowPressure','指定された動水圧（MPa）','number'],['siteFlowRequired','指定された必要流量（L/分）','number'],
    ['siteFlowSource','確認日・指示元（例：12/22 マーフィード電話）','text'],
    ['flowBasisConfirmed','この店舗の最新試算シート・メーカー回答の判定基準を確認した','checkbox'],
    ['flowMeasuredPressure','追加測定：実際にかけた動水圧（MPa）','number'],['flowMeasuredRate','追加測定：その圧力で測った流量（L/分）','number'],
    ['measuringNote','測定不能・採水・照合の補足','text'],
    ['feedM','給水→本体 m','number'],['pureM','本体→タンク m','number'],['pumpM','タンク→ポンプ m','number'],
    ['outM','送水先合計 m','number'],['wasteM','濃縮水排水 m','number'],['routeNote','配管・寸法の補足','text'],['tankClearCM','タンク周囲の最小すき間 cm','number'],['drainSlope','予定排水勾配 %','number'],['drainGap','吐出口〜想定水面 mm','number'],
    ['photoCount','撮った写真の合計枚数','integer'],['customerNote','お客様向け連絡事項','text'],
    ['contractorNote','施工業者向け連絡事項','text'],['submissionNote','承認・提出・返却の補足','text']
  ];
  const extraIds=new Set(extraFields.map(([id])=>id));
  // The public app knows measurement types; the actual site-specific limits come only from the private reference.
  const rules=[
    ['flow','measure','流量判定','N21','required','min','L/分','judge'],
    ['diameter','measure','流量測定口径','N28','meterDiameter','min','A','inlet'],
    ['tankClear','size','タンク周囲の最小すき間','tankClearCM','tankClear','min','cm','tank'],
    ['drainSlope','layout','排水勾配','drainSlope','drainSlope','min','%','drain'],
    ['drainGap','layout','吐出口と水面の間隔','drainGap','drainGap','min','mm','drain'],
    ['feed','route','給水→本体','feedM','feed','max','m','feed'],
    ['pure','route','本体→タンク','pureM','pure','max','m','pure'],
    ['pump','route','タンク→ポンプ','pumpM','pump','max','m','pure'],
    ['out','route','送水先の合計','outM','out','max','m','out'],
    ['waste','route','本体→排水先','wasteM','waste','max','m','waste'],
    ['photos','photo','撮影枚数','photoCount','minPhotos','min','枚','phOther']
  ];
  const limitIds=new Set(rules.map(x=>x[4]).filter(x=>!['required','minPhotos'].includes(x)));
  const shortText=(v,max=500)=>typeof v==='string'?v.slice(0,max):'';
  const documentMax=1536*1024;
  const docRoles=['selection','request'];
  function cleanDocuments(raw){
    const out={};
    for(const role of docRoles){
      const d=raw?.[role];if(!d||typeof d.name!=='string'||typeof d.data!=='string'||d.data.length>Math.ceil(documentMax*4/3)||d.data.length%4!==0||!/^JVBERi0[A-Za-z0-9+/]*={0,2}$/.test(d.data))continue;
      const name=d.name.replace(/[\u0000-\u001f\u007f\/\\]/g,'_').slice(0,160);
      if(!/\.pdf$/i.test(name))continue;
      const item={name,data:d.data};
      if(/^[0-9a-f]{6,32}$/.test(d.gmailId||'')&&/^[^\s@]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/.test(d.account||'')){item.gmailId=d.gmailId;item.account=d.account;}
      out[role]=item;
    }
    return out;
  }
  function plannedContact(preContact){
    const m=String(preContact||'').trim().match(/^\d{1,2}\/\d{1,2}\s+(?:\d{1,2}[:：]\d{2}|午前|午後)\s+([^\n]{1,60}(?:様|店長))$/);
    return m?m[1]:'';
  }
  // Propose only explicitly named fields; do not invent quantities or
  // pre-populate actual water measurements or actual source classification.
  function prefillCandidates(pre,values,options){
    const out={}, add=(id,value)=>{if(value&&!String(values?.[id]??'').trim())out[id]=String(value).slice(0,100)};
    add('E11',pre.preSite);add('L13',pre.preAddress);add('L9',plannedContact(pre.preContact));
    const match=(id,v)=>options(id).find(x=>x===v||x==='本体（'+v+'）'||x==='ポンプ（'+v+'）'||x==='タンク（'+v+'）');
    add('E13',match('E13',String(pre.preModel||'').trim()));
    const tank=String(pre.preTank||'').match(/(?:SLT|UL|CT|LA)-[0-9]+|別途手配|発注無し/);
    if(tank)add('E14',match('E14',tank[0]));
    add('E15',match('E15',String(pre.prePump||'').trim()));
    const qty=String(pre.preTank||'').match(/[×xX]\s*(\d+)\s*(?:基|個|台)/);
    if(qty&&Number(qty[1])>0)add('H14',qty[1]);
    if(/^\d+$/.test(pre.preModelQty||'')&&+pre.preModelQty>0)add('H13',pre.preModelQty);
    if(/^\d+$/.test(pre.prePumpQty||'')&&+pre.prePumpQty>0)add('H15',pre.prePumpQty);
    return out;
  }
  function clean(value) {
    const s={checks:{},notes:{},extra:{},step:0};
    if(!value||typeof value!=='object'||Array.isArray(value))return s;
    for(const id of validIds){
      const st=value.checks?.[id];if(statusValues.has(st)&&st)s.checks[id]=st;
      const note=shortText(value.notes?.[id]);if(note)s.notes[id]=note;
    }
    for(const id of extraIds){const v=shortText(value.extra?.[id]);if(v)s.extra[id]=v;}
    const docs=cleanDocuments(value.documents);if(Object.keys(docs).length)s.documents=docs;
    if(value.ref){try{s.ref=parseReference(value.ref)}catch{ /* ignore invalid references */ }}
    if(Number.isInteger(value.step)&&value.step>=0&&value.step<steps.length)s.step=value.step;
    return s;
  }
  function parsePreselection(raw) {
    if(!raw||raw.schema!=='COCOMIPreselection1'||!Array.isArray(raw.sites)||!raw.sites.length||raw.sites.length>50)throw Error('事前選定ファイルの形式が違います。');
    const keys=new Set([...preFields.map(x=>x[0]),'required']);
    const sites=raw.sites.map(site=>{
      if(!site||typeof site.preSite!=='string'||!site.preSite.trim())throw Error('店舗名がありません。');
      const out={};for(const id of keys){const v=shortText(site[id]);if(v.trim())out[id]=v;}
      for(const id of ['required','preRequiredLow'])if(out[id]&&!(number(out[id])>0))throw Error('必要流量は数値または未入力にしてください。');
      return out;
    });
    if(new Set(sites.map(s=>s.preSite)).size!==sites.length)throw Error('店舗名が重複しています。');
    return sites;
  }
  function applyPreselection(state,entry){
    const s=clean(state), site=parsePreselection({schema:'COCOMIPreselection1',sites:[entry]})[0];
    delete s.extra.flowBasisConfirmed;
    const key=v=>String(v??'').normalize('NFKC').replace(/\s/g,'');
    const sameSite=key(site.preSite)===key(s.extra.preSite)&&key(site.preAddress)===key(s.extra.preAddress);
    if(!sameSite)for(const id of ['siteFlowPressure','siteFlowRequired','siteFlowSource'])delete s.extra[id];
    for(const id of [...preFields.map(x=>x[0]),'required']){delete s.extra[id];if(site[id])s.extra[id]=site[id];}
    return s;
  }
  function parseReference(raw) {
    if(!raw||raw.schema!=='COCOMIFieldGuideReference1'||typeof raw.title!=='string')throw Error('現調ガイドの設定ファイルではありません。');
    if(!Number.isInteger(raw.minPhotos)||raw.minPhotos<1||raw.minPhotos>1000)throw Error('写真の基準枚数が不正です。');
    if(!raw.details||typeof raw.details!=='object'||Array.isArray(raw.details))throw Error('確認事項がありません。');
    const details={};for(const id of validIds)if(typeof raw.details[id]==='string')details[id]=raw.details[id].slice(0,1000);
    if(Object.keys(details).length!==validIds.size||Object.values(details).some(v=>!v.trim()))throw Error('現場基準の確認事項が揃っていません。');
    const limits={};
    if(raw.limits!==undefined&&Object.keys(raw.limits||{}).length){
      if(!raw.limits||typeof raw.limits!=='object'||Array.isArray(raw.limits))throw Error('数値基準の形式が不正です。');
      for(const id of limitIds){const x=raw.limits[id];if(typeof x!=='number'||!Number.isFinite(x)||x<=0||x>100000)throw Error('数値基準が不正または未入力です。');limits[id]=x;}
    }
    return {schema:raw.schema,title:raw.title.slice(0,100),minPhotos:raw.minPhotos,details,limits,comparison:typeof raw.comparison==='string'?raw.comparison.slice(0,100):'基準流量'};
  }
  const resolved=(s,id)=>s.checks[id]==='done'||(s.checks[id]==='na'&&!!s.notes[id]?.trim());
  function number(s) {
    const v=String(s??'').trim().normalize('NFKC');
    return /^\d+(?:\.\d+)?$/.test(v)&&Number.isFinite(+v)?+v:null;
  }
  function progress(s, subset=items){return {done:subset.filter(([id])=>resolved(s,id)).length,total:subset.length};}
  const fmt=v=>String(Number(v.toFixed(6)));
  function modelSeries(value){
    const model=String(value??'').normalize('NFKC').trim().toUpperCase();
    return /^(?:HW-)?(?:[0-9]+)?(?:KP|KR)(?:[0-9]+)?$/.test(model)?(model.includes('KP')?'KP':'KR'):null;
  }
  function operatingPressure(value){
    const v=String(value??'').normalize('NFKC').trim().match(/^(\d+(?:\.\d+)?)\s*(?:MPa)?\s*(?:\(機器運転圧力\))?$/i);
    return v&&Number.isFinite(+v[1])&&+v[1]>0?+v[1]:null;
  }
  function flowAssessment(s,survey){
    const e=s.extra??{},series=modelSeries(e.preModel);
    const result={id:'flow',stage:'measure',label:'流量判定',actual:null,limit:null,unit:'L/分',dir:'min',state:'unknown',message:'',details:[]};
    if(!series)return {...result,message:'判定保留：試算シートの候補型式（KP／KR）を確認してください。不明ならマーフィードへ連絡。'};
    const evaluate=(id,label,pressure,limit,strict)=>{
      const pLabel=label+(pressure===null?'（圧力未設定）':'・'+fmt(pressure)+' MPa');
      const ref=({0.1:'N20',0.2:'N21',0.3:'N22',0.4:'N23'})[pressure];
      const inSheet=ref?number(survey?.[ref]):null;
      const aux=pressure!==null&&number(e.flowMeasuredPressure)===pressure?number(e.flowMeasuredRate):null;
      const actual=inSheet??aux;
      const d={id,label:pLabel,pressure,actual,limit:limit>0?limit:null,state:'unknown',message:''};
      const hold=reason=>({...d,message:reason});
      if(pressure===null)return hold('⑶の運転圧力が不明。マーフィードへ連絡。');
      if(!(limit>0))return hold('必要流量が未記入・計算エラー。マーフィードへ連絡。');
      if(inSheet!==null&&aux!==null&&inSheet!==aux)return hold('同じ圧力の実測値が異なります。採用する値を確認。');
      if(actual===null)return hold('必要 '+fmt(limit)+' L/分。同じ動水圧での実測値がありません。測れない場合はマーフィードへ連絡。');
      const pair='実測 '+fmt(actual)+' L/分／必要 '+fmt(limit)+' L/分';
      if(strict&&actual===limit)return hold(pair+'。基準と同値。マーフィードへ確認。');
      if(actual<limit)return {...d,state:'over',message:pair+'（'+fmt(limit-actual)+' L/分不足）。マーフィードへ連絡。'};
      return {...d,state:'clear',message:pair+'（'+(actual===limit?'基準と同値':fmt(actual-limit)+' L/分上回る')+'）。'};
    };
    const rows=[evaluate('high',series+' 最高水温時',series==='KR'?0.3:0.2,number(e.required),false)];
    if(series==='KR')rows.push(evaluate('low','KR 最低水温時・⑶の運転圧力',operatingPressure(e.preOpPressure),number(e.preRequiredLow),true));
    if(['siteFlowPressure','siteFlowRequired','siteFlowSource'].some(k=>String(e[k]??'').trim())){
      const p=operatingPressure(e.siteFlowPressure),n=number(e.siteFlowRequired),src=String(e.siteFlowSource??'').trim();
      rows.push(p===null||!(n>0)||!src?{id:'site',label:'店舗別指定',state:'unknown',message:'3欄を記録。旧試算シートの値には戻しません。不明ならマーフィードへ連絡。'}:evaluate('site','店舗別指定（'+src+'）',p,n,true));
    }
    const state=rows.some(r=>r.state==='over')?'over':rows.some(r=>r.state==='unknown')||e.flowBasisConfirmed!=='yes'?'unknown':'clear';
    const headline=state==='over'?'⚠ 流量条件未達：機種を確定せずマーフィードへ連絡。':state==='clear'?'✅ すべての流量条件を満たす（仮選定の流量条件のみ）。':e.flowBasisConfirmed!=='yes'?'❔ 判定保留：最新の試算シート・メーカー指示を確認してください。':'❔ 判定保留：不足・未測定・基準不明を確認してください。';
    return {...result,label:series+' 流量判定',state,details:rows,message:headline+'\n'+rows.map(r=>({clear:'✅ 条件クリア',over:'⚠ 流量不足',unknown:'❔ 保留'}[r.state])+'　'+r.label+'：'+r.message).join('\n')};
  }
  function assessments(s,survey,ref,group=null){
    return rules.filter(r=>!group||r[1]===group).map(([id,stage,label,key,limitKey,dir,unit,check])=>{
      if(id==='flow')return flowAssessment(s,survey);
      const actual=number(key[0]==='N'&&/^N\d+$/.test(key)?survey?.[key]:s.extra[key]);
      let limit=limitKey==='minPhotos'?ref?.minPhotos:ref?.limits?.[limitKey];
      if(!(typeof limit==='number'&&Number.isFinite(limit)&&limit>0))limit=null;
      const result={id,stage,label,actual,limit,unit,dir,state:'unknown',message:''};
      if(!['flow','photos'].includes(id)&&s.checks[check]==='na'&&s.notes[check]?.trim()){
        result.state='na';result.message='対象外として記録：'+s.notes[check];return result;
      }
      if(actual===null||['photos','diameter'].includes(id)&&!Number.isInteger(actual)){result.message='要確認：実測値・枚数が未入力または不正';return result;}
      if(limit===null){result.message='要確認：比較する基準値が未設定';return result;}
      const pass=dir==='min'?actual>=limit:actual<=limit;
      const diff=Math.abs(actual-limit);
      const condition=dir==='min'?'以上':'以内';
      result.state=pass?'clear':'over';
      const direction=diff===0?'（基準と同じ）':'（基準より '+fmt(diff)+' '+unit+(actual>limit?' 多い／大きい':' 少ない／小さい')+'）';
      result.message=(pass?'数値条件クリア':'数値条件未達・要確認')+'：実測 '+fmt(actual)+' '+unit+' ／ 基準 '+fmt(limit)+' '+unit+condition+' '+direction;
      return result;
    });
  }
  function summary(s, survey, ref){
    const pending=items.filter(([id])=>!resolved(s,id)).map(([,label])=>label);
    if(!ref)pending.push('現場固有の基準ファイルの読込');
    if(!String(survey?.E19??'').trim())pending.push('原水の種類を記録');
    const missing=measuring.slice(1).filter(([id])=>id!=='N21'&&number(survey?.[id])===null).map(([,label])=>label);
    if(missing.length&&!s.extra.measuringNote?.trim())pending.push('測定値の未入力：'+missing.join('、')+'（測定不可は理由を記録）');
    if(!s.extra.chlorine?.trim()&&!s.extra.measuringNote?.trim())pending.push('残留塩素の値または測定不可の理由を記録');
    for(const r of assessments(s,survey,ref))if(r.state==='unknown'||r.state==='over')pending.push(r.label+'：'+r.message);
    return pending;
  }
  const api={steps,keyPoints,stageCriteria,prompts,documentMax,cleanDocuments,plannedContact,prefillCandidates,measuring,preFields,extraFields,clean,parseReference,parsePreselection,applyPreselection,resolved,number,progress,summary,assessments,flowAssessment,modelSeries};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  return api;
})();
