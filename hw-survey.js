/* ⑥ field survey pilot. Reads a local workbook; only approved cells and the plan change. */
const HWSurvey=(()=>{
 const submission='HW 現地調査票', sample=submission+'（見本）', revision='Rev.20260418';
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const fields=[
 ['お客様・設置先',[
 ['E8','調査日','date'],['E9','調査担当'],['E10','業種'],['E11','会社名'],['L8','立ち合い'],['L9','ご担当者'],['L10','設置希望曜日'],['L11','TEL'],['L13','設置先住所'],['L14','作業開始可能時刻','time'],['O14','作業終了時刻','time'],['L15','営業日作業'],
 ['E13','機種・本体'],['H13','本体台数','integer'],['E14','機種・タンク'],['H14','タンク台数','integer'],['E15','機種・ポンプ'],['H15','ポンプ台数','integer']]],
 ['原水・配管',[
 ['E19','原水'],['F20','井戸の深さ（m）','wellDepth'],['H20','井戸の年数（年）','wellYears'],['F21','ポンプメーカー'],['H21','ポンプ形式'],['E22','水道元確認'],['E23','凍結対策'],['H23','凍結対策・数量','number'],['G25','減圧弁'],['G26','流量センサー'],['G27','配電盤確認'],['G28','分電盤確認'],
 ['N19','解放時（L/分）','number'],['N20','0.1 MPa（L/分）','number'],['N21','0.2 MPa（L/分）','number'],['N22','0.3 MPa（L/分）','number'],['N23','0.4 MPa（L/分）','number'],['N25','原水TDS（µS）','number'],['N26','静水圧（MPa）','number'],['N27','分岐取出口（A）','integer'],['N28','接続取出口（A）','integer']]],
 ['設置先・工事内容',[
 ['G32','設置場所'],['G33','物置'],['G34','設置地面'],['G35','傾斜'],['G36','土間工事'],['H36','土間工事・数量','number'],['N32','穴あけ工事'],['O32','穴あけ工事・数量','integer'],['N33','オイルヒーター'],['N34','機器カバー'],['N35','通信状況']]],
 ['接続予定先・連絡事項',[
 ['G40','洗車機'],['H40','洗車機・箇所数','integer'],['G41','洗濯機'],['H41','洗濯機・箇所数','integer'],['G42','シャワーホース'],['H42','シャワーホース・箇所数','integer'],['N40','高圧洗浄機'],['O40','高圧洗浄機・箇所数','integer'],['N41','新規水栓'],['O41','新規水栓・箇所数','integer'],['C46','お客様へのご連絡事項','memo']]]
 ];
 // Public, non-personal categories from the April input form. Staff names remain
 // only in the user's selected original workbook, never in the published app.
 const optionGroups={
  B:['洗車場','ディーラー','SS','レンタカー','ディテイリング','タクシー','バス','その他'],
  C:['有','無'],D:['月','火','水','木','金','土','日','-'],E:['可','不可'],
  F:['HW-7000','HW-7KR1','HW-14KR2','HW-21KR3','HW-10KP1','HW-20KP2','HW-30KP3','HW-40KP4'].map(x=>'本体（'+x+'）'),
  G:[...['SLT-100','SLT-200','SLT-300','SLT-500','SLT-600','SLT-800','SLT-1000','SLT-1500','SLT-3000','UL-3000','UL-4000','UL-5000','UL-6000','UL-8000','UL-10000','UL-15000','UL-20000','CT-4000','CT-6000','CT-10000','LA-10000','LA-15000','LA-20000','LA-30000','別途手配'].map(x=>'タンク（'+x+'）'),...['1-S','2-SH','2-SL','3-S','4-SH'].map(x=>'三和タンク（'+x+'）'),'タンク（発注無し）'],
  H:['ポンプ（三相PAZ-4031）','ポンプ（手配なし）'],I:['水道水','井戸水','工業用水','地下水','再生水'],
  J:['要','不要'],K:['未確認','確認済み'],L:['屋内','屋外'],M:['設置地面：アスファルト','設置地面：コンクリート','設置地面：土'],
  N:['傾斜:有','傾斜：無'],O:['×','△','〇','◎'],Q:['15','20','25','40'],R:['新規','不要','既設']
 };
 const optionMap={E10:'B',L8:'C',L10:'D',L15:'E',E13:'F',E14:'G',E15:'H',E19:'I',E22:'K',E23:'J',G25:'J',G26:'C',G27:'K',G28:'K',N27:'Q',N28:'Q',G32:'L',G33:'J',G34:'M',G35:'N',G36:'C',N32:'C',N33:'J',N34:'J',N35:'O',G40:'J',G41:'R',G42:'J',N40:'J',N41:'J'};
 const choices=ref=>optionGroups[optionMap[ref]]||[];
 const customAllowed=new Set(['L10','N27','N28']);
 function setControlValue(i,v){
  const value=String(v??'');
  if(i.tagName==='SELECT'&&value&&![...i.options].some(o=>o.value===value)){
   const o=document.createElement('option');o.value=value;o.textContent=value+'（既存・手入力）';i.append(o);
  }
  i.value=value;
  if(i.tagName==='SELECT')i.dataset.previous=value;
 }
 function fieldControl(ref,type,value){
  const opts=choices(ref);
  const i=document.createElement(opts.length?'select':type==='memo'?'textarea':'input');
  if(opts.length){
   const add=(v,label=v)=>{const op=document.createElement('option');op.value=v;op.textContent=label;i.append(op)};
   add('','未入力（選択）');for(const v of opts)add(v);
   if(customAllowed.has(ref))add('__custom__','その他（手入力）');
   i.addEventListener('change',()=>{
    if(i.value==='__custom__'){
     const old=i.dataset.previous||'',v=prompt('原本の選択肢以外の値を入力してください。',old);
     const valid=v!==null&&(ref==='N27'||ref==='N28'?/^[0-9]+$/.test(v.normalize('NFKC').trim()):v.trim().length<=100);
     setControlValue(i,valid?v.normalize('NFKC').trim():old);
    }else i.dataset.previous=i.value;
   });
  }else{if(type==='date'||type==='time')i.type=type;if(type==='number'||type==='integer')i.inputMode=type==='integer'?'numeric':'decimal';}
  if(type==='wellDepth'||type==='wellYears'){i.inputMode='text';i.placeholder='数値 または 不明';}
  setControlValue(i,value);return i;
 }
 const list=fields.flatMap(g=>g[1]);
 const defaultsToClear=new Set(['H13','H14','H15','F20','H20','F21','H21','H23','G32','O32','H36']);
 const keepPlaceholders = new Set(['H40','H41','H42','O40','O41']);
 const el=(d,tag)=>Array.from(d.getElementsByTagNameNS('*',tag));
 const a=(t,k)=>t?.getAttribute(k)||'';
 const xml=(s)=>{const d=new DOMParser().parseFromString(s,'application/xml');if(el(d,'parsererror').length)throw Error('原本の内部形式を読み取れません。');return d};
 const escape=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 const relPath=p=>p.replace(/([^/]+)$/,'_rels/$1.rels');
 const rid=t=>t?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
 const textOf=(c,n)=>el(c,n)[0]?.textContent||'';
 function target(rel,id,base,kind){
  const r=el(rel,'Relationship').filter(x=>a(x,'Id')===id);
  if(r.length!==1||a(r[0],'TargetMode')||!a(r[0],'Type').endsWith('/'+kind))throw Error('原本の参照先が一致しません。');
  const u=new URL(a(r[0],'Target'),'https://xlsx.invalid/'+base);
  if(u.origin!=='https://xlsx.invalid'||!/^\/xl\/[a-zA-Z0-9_/.]+$/.test(u.pathname)||u.search||u.hash)throw Error('原本の参照先が不正です。');
  return u.pathname.slice(1);
 }
 function originalValue(cell,strings){
  if(!cell)return '';
  const v=textOf(cell,'v');
  if(a(cell,'t')==='s')return strings[Number(v)]??'';
  if(a(cell,'t')==='inlineStr')return el(cell,'t').map(x=>x.textContent).join('');
  return v;
 }
 async function open(file){
  if(!/\.xlsx$/i.test(file.name||'')||file.size>12*1024*1024)throw Error('⑥HW現地設置調査票のExcel（.xlsx）を選んでください。');
  const pack=await HWExcel.open(file), p='xl/workbook.xml';
  const bookRaw=await HWExcel.read(pack,p), book=xml(bookRaw), rel=xml(await HWExcel.read(pack,relPath(p)));
  const tabs=el(book,'sheet'), sampleTab=tabs.find(x=>a(x,'name')===sample), submitTab=tabs.find(x=>a(x,'name')===submission);
  if(!sampleTab||!submitTab||tabs.indexOf(submitTab)!==tabs.indexOf(sampleTab)+1)throw Error('⑥の「見本」と「HW 現地調査票」が並んだ原本を選んでください。');
  const readTab=async(t)=>{
   const path=target(rel,rid(t),p,'worksheet'),raw=await HWExcel.read(pack,path),doc=xml(raw);
   return{path,raw,doc,cells:new Map(el(doc,'c').filter(c=>c.namespaceURI===ns).map(c=>[a(c,'r'),c]))};
  };
  const [first,last,sst]=await Promise.all([readTab(sampleTab),readTab(submitTab),HWExcel.read(pack,'xl/sharedStrings.xml')]);
  const strings=el(xml(sst),'si').map(x=>Array.from(x.children).flatMap(n=>n.localName==='t'?[n.textContent]:n.localName==='r'?el(n,'t').map(t=>t.textContent):[]).join(''));
  const rev=originalValue(last.cells.get('AB54'),strings);
  const regulation=tabs.find(t=>a(t,'name')==='規制シート');
  let staffChoices=[];
  if(regulation&&rev===revision){try{const r=await readTab(regulation);staffChoices=[...r.cells].filter(([ref])=>/^A[0-9]+$/.test(ref)).map(([,cell])=>originalValue(cell,strings)).filter(v=>v.trim());}catch{}}

  const styles=xml(await HWExcel.read(pack,'xl/styles.xml'));
  return {pack,first,last,strings,styles,rev,staffChoices,tabIndex:tabs.indexOf(submitTab),bookRaw};
 }
 function sampleValues(w){
  return Object.fromEntries(list.map(([ref,,type])=>{
   let value=originalValue(w.first.cells.get(ref),w.strings);
   if(value&&Number.isFinite(+value)&&type==='date')value=new Date(Date.UTC(1899,11,30)+Number(value)*86400000).toISOString().slice(0,10);
   if(value&&Number.isFinite(+value)&&type==='time'){
    const m=Math.round(Number(value)*1440); value=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
   }
   return [ref,value];
  }));
 }
 function normalized(v,type,label){
  const s=String(v??'').trim();
  if(!s)return null;
  const isWell=type==='wellDepth'||type==='wellYears';
  if(isWell&&s==='不明')return s;
  if(isWell||type==='number'||type==='integer'){
   const integer=type==='integer'||type==='wellYears',n=s.normalize('NFKC');
   if(!/^\d+(?:\.\d+)?$/.test(n)||!Number.isFinite(+n)||Number(n)>9999999||integer&&!Number.isInteger(+n))throw Error(label+'は '+(integer?'整数':'数値')+(isWell?' または「不明」':'')+' で入力してください。');
   return +n;
  }
  if(type==='date'){
   const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
   const t=m?new Date(s+'T00:00:00Z'):null;
   if(!t||!Number.isFinite(t.getTime())||t.toISOString().slice(0,10)!==s||+m[1]<1900)throw Error(label+'を確認してください。');
   return (t-Date.UTC(1899,11,30))/86400000-(s<'1900-03-01'?1:0);
  }
  if(type==='time'){
   const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(s);
   if(!m)throw Error(label+'を確認してください。');
   return (+m[1]*60+ +m[2])/1440;
  }
  if(s.length>(type==='memo'?150:100)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(s))throw Error(label+'の文字数・書式を確認してください。');
  return s;
 }
 function updateSheet(w,values){
  if(w.rev!==revision||!el(w.last.doc,'mergeCell').some(c=>a(c,'ref')==='Q8:AB48')||
    !el(w.last.doc,'pageSetup').some(p=>a(p,'orientation')==='landscape'&&a(p,'paperSize')==='8'))throw Error('このお試し版は Rev.20260418 の原本だけを書き出せます。ほかの版は書き換えていません。');
  const edits=new Map();
  for(const [ref,label,type] of list){
   const raw=values[ref], val=normalized(raw,type,label);
   if(val===null&&!defaultsToClear.has(ref))continue;
   const c=w.last.cells.get(ref);
   if(!c||el(c,'f').length)throw Error(label+'のセルが原本と一致しません。');
   const old=originalValue(c,w.strings);
   if(old!==''&&!defaultsToClear.has(ref)&&!(keepPlaceholders.has(ref)&&old==='箇所'))throw Error(label+'は入力済みです。記入前の原本を選んでください。');
   const body=val===null?'':typeof val==='number'?'<v>'+val+'</v>':'<is><t xml:space="preserve">'+escape(val)+'</t></is>';
   edits.set(ref,{body,isText:typeof val==='string'});
  }
  const result=w.last.raw.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,(all,attrs)=>{
   const hit=/\br="([^"]+)"/.exec(attrs), edit=hit&&edits.get(hit[1]);if(!edit)return all;
   edits.delete(hit[1]);
   const start='<c'+attrs.replace(/\s+t="[^"]*"/,'')+(edit.isText?' t="inlineStr"':'');
   return edit.body?start+'>'+edit.body+'</c>':start+'/>';
  });
  if(edits.size)throw Error('原本のセルを安全に更新できません。');
  xml(result);return result;
 }
 function planPlacement(doc){
  // Estimate the April form's cell geometry in screen pixels. Use a conservative
  // 6px digit width to keep the square within the frame even in mobile viewers.
  const format=el(doc,'sheetFormatPr')[0], cols=el(doc,'col'), rows=new Map(el(doc,'row').map(r=>[+a(r,'r'),r]));
  const widths=Array.from({length:12},(_,i)=>{
   const col=cols.find(c=>+a(c,'min')<=17+i&&+a(c,'max')>=17+i);
   const width=Number(a(col,'width')||a(format,'defaultColWidth'));
   if(a(col,'hidden')==='1'||!(width>0))throw Error('図面枠の列幅を確認してください。');
   return width;
  });
  const heights=Array.from({length:41},(_,i)=>{
   const row=rows.get(8+i), pt=Number(a(row,'ht')||a(format,'defaultRowHeight'));
   if(a(row,'hidden')==='1'||!(pt>0))throw Error('図面枠の行高さを確認してください。');
   return pt*96/72;
  });
  const sum=items=>items.reduce((v,n)=>v+n,0), nominal=widths.map(w=>Math.floor(w*7)), narrow=widths.map(w=>Math.floor(w*6));
  const width=sum(nominal), minWidth=sum(narrow), height=sum(heights), margin=18;
  const side=Math.floor(Math.min(minWidth,height)*0.85);
  if(side<100)throw Error('図面を収める領域が不足しています。');
  const x=Math.min((width-side)/2,minWidth-side-margin), y=(height-side)/2;
  const locate=(pixels,sizes,start)=>{
   let i=0;while(i<sizes.length-1&&pixels>=sizes[i])pixels-=sizes[i++];
   return {index:start+i,off:Math.round(pixels*9525)};
  };
  const col=locate(x,narrow,16),row=locate(y,heights,7);
  return {col,row,side:side*9525};
 }
 function imageXml(id,ref,doc){
  const {col,row,side}=planPlacement(doc);
  return '<xdr:oneCellAnchor xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'+
   '<xdr:from><xdr:col>'+col.index+'</xdr:col><xdr:colOff>'+col.off+'</xdr:colOff><xdr:row>'+row.index+'</xdr:row><xdr:rowOff>'+row.off+'</xdr:rowOff></xdr:from>'+
   '<xdr:ext cx="'+side+'" cy="'+side+'"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="'+id+'" name="現地設置図"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>'+
   '<xdr:blipFill><a:blip r:embed="'+ref+'"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>'+
   '<xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>';
 }
 function append(raw,end,part){
  if(!raw.includes(end))throw Error('原本の図形形式が一致しません。');
  const result=raw.replace(end,part+end);xml(result);return result;
 }
 async function make(w,values,png){
  const sheet=updateSheet(w,values);
  if(png.length<24||![137,80,78,71,13,10,26,10].every((x,i)=>png[i]===x))throw Error('図面画像がありません。');
  const link=rid(el(w.last.doc,'drawing')[0]);
  const dr=target(xml(await HWExcel.read(w.pack,relPath(w.last.path))),link,w.last.path,'drawing');
  const raw=await HWExcel.read(w.pack,dr), tree=xml(raw);
  // Ignore logo/stamps outside the drawing rectangle, but never cover an existing plan.
  const anchors=Array.from(tree.documentElement.children);
  const existing=anchors.some(node=>{
   if(node.localName==='absoluteAnchor')return true;
   const f=el(node,'from')[0],t=el(node,'to')[0];
   if(!f)return false;
   return +textOf(f,'col')<28&&+(t?textOf(t,'col'):textOf(f,'col'))>=16&&+textOf(f,'row')<48&&+(t?textOf(t,'row'):textOf(f,'row'))>=7;
  });
  if(existing)throw Error('原本の右欄に図が入っています。記入前の原本を選んでください。');
  const id=Math.max(0,...el(tree,'cNvPr').map(n=>Number(a(n,'id'))||0))+1;
  const rel=relPath(dr), relRaw=await HWExcel.read(w.pack,rel);
  if(!el(xml(await HWExcel.read(w.pack,'[Content_Types].xml')),'Default').some(n=>a(n,'Extension')==='png'&&a(n,'ContentType')==='image/png'))throw Error('原本の画像設定が一致しません。');
  let i=1;while(w.pack.entries.has('xl/media/hw_survey_plan_'+i+'.png')||relRaw.includes('"rIdSurvey'+i+'"'))i++;
  const name='hw_survey_plan_'+i+'.png', ref='rIdSurvey'+i;
  const view=w.bookRaw.replace(/(<workbookView\b[^>]*?)(?:\/?>)/,(tag)=>tag.replace(/\s+activeTab="[^"]*"/,'').replace(/\s*\/?>$/,end=>' activeTab="'+w.tabIndex+'"'+end));
  if(!/\bactiveTab="/.test(view))throw Error('原本の表示設定が一致しません。');
  let outSheet=sheet.replace(/<sheetView\b([^>]*?)(\/?>)/,(all,attrs,close)=>'<sheetView'+attrs.replace(/\s+tabSelected="[^"]*"/,'')+' tabSelected="1"'+close);
  const first=w.first.raw.replace(/<sheetView\b([^>]*?)(\/?>)/,(all,attrs,close)=>'<sheetView'+attrs.replace(/\s+tabSelected="[^"]*"/,'')+close);
  const changes=new Map([[w.last.path,outSheet],[dr,append(raw,'</xdr:wsDr>',imageXml(id,ref,w.last.doc))],
   [rel,append(relRaw,'</Relationships>','<Relationship Id="'+ref+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/'+name+'"/>')],
   ['xl/media/'+name,png]]);
  if(first!==w.first.raw)changes.set(w.first.path,first);
  if(view!==w.bookRaw)changes.set('xl/workbook.xml',view);
  return HWExcel.patch(w.pack,changes);
 }
 function preview(w,values,drawing){
  const slots=new Set(list.map(([ref])=>ref)),out={};
  for(const [ref] of list)if(Object.hasOwn(values,ref)||defaultsToClear.has(ref))out[ref]=values[ref]??'';
  return{doc:w.last.doc,styles:w.styles,strings:w.strings,area:'A1:AB54',fields:slots,values:out,missing:[...slots].filter(ref=>!String(values[ref]??'').trim()),drawing,emptyDrawing:!drawing,heading:'現地調査票：いまの入力プレビュー'};
 }
 return{fields,revision,open,sampleValues,make,choices,fieldControl,setControlValue,preview};
})();
