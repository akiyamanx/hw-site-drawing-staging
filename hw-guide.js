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
  const items = steps.flatMap(([, , a])=>a);
  const validIds = new Set(items.map(([id])=>id));
  const statusValues = new Set(['','done','na','hold']);
  const measuring = [
    ['E19','原水（現調票）','text'],['N19','解放時 L/分'],['N20','0.1 MPa L/分'],['N21','0.2 MPa L/分'],
    ['N22','0.3 MPa L/分'],['N23','0.4 MPa L/分'],['N25','原水TDS µS'],['N26','静水圧 MPa'],
    ['N27','引込側の口径 A'],['N28','測定側の口径 A']
  ];
  const extraFields = [
    ['chlorine','残留塩素（数値・単位）','text'],['required','仮機種の必要流量 L/分','number'],
    ['measuringNote','測定不能・採水・照合の補足','text'],
    ['feedM','給水→本体 m','number'],['pureM','本体→タンク m','number'],['pumpM','タンク→ポンプ m','number'],
    ['outM','送水先合計 m','number'],['wasteM','濃縮水排水 m','number'],['routeNote','配管・寸法の補足','text'],['tankClearCM','タンク周囲の最小すき間 cm','number'],['drainSlope','予定排水勾配 %','number'],['drainGap','吐出口〜想定水面 mm','number'],
    ['photoCount','撮った写真の合計枚数','integer'],['customerNote','お客様向け連絡事項','text'],
    ['contractorNote','施工業者向け連絡事項','text'],['submissionNote','承認・提出・返却の補足','text']
  ];
  const extraIds=new Set(extraFields.map(([id])=>id));
  // The public app knows measurement types; the actual site-specific limits come only from the private reference.
  const rules=[
    ['flow','measure','動水圧0.2 MPaの流量','N21','required','min','L/分','judge'],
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
  function clean(value) {
    const s={checks:{},notes:{},extra:{},step:0};
    if(!value||typeof value!=='object'||Array.isArray(value))return s;
    for(const id of validIds){
      const st=value.checks?.[id];if(statusValues.has(st)&&st)s.checks[id]=st;
      const note=shortText(value.notes?.[id]);if(note)s.notes[id]=note;
    }
    for(const id of extraIds){const v=shortText(value.extra?.[id]);if(v)s.extra[id]=v;}
    if(value.ref){try{s.ref=parseReference(value.ref)}catch{ /* ignore invalid references */ }}
    if(Number.isInteger(value.step)&&value.step>=0&&value.step<steps.length)s.step=value.step;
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
  function assessments(s,survey,ref,group=null){
    return rules.filter(r=>!group||r[1]===group).map(([id,stage,label,key,limitKey,dir,unit,check])=>{
      const actual=number(key[0]==='N'&&/^N\d+$/.test(key)?survey?.[key]:s.extra[key]);
      let limit=limitKey==='required'?number(s.extra.required):limitKey==='minPhotos'?ref?.minPhotos:ref?.limits?.[limitKey];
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
      if(id==='flow'&&!pass)result.message+='。流量不足：担当者による再選定の確認';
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
  const api={steps,measuring,extraFields,clean,parseReference,resolved,number,progress,summary,assessments};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  return api;
})();
