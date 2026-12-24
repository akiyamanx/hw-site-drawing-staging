/* Rev.20260420 hearing workbook. Only existing input cell records are patched.
   Original sheets, names, formatting, checkbox metadata, drawings, formulas,
   printer settings and other ZIP entries remain untouched. */
const HWHearing=(()=>{
 const revision='Rev.20260420',ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const workbookPath='xl/workbook.xml';
 const types={F6:'text',F7:'text',T6:'text',T7:'date',O10:'integer',Q11:'bool',S11:'bool',U11:'bool',W11:'bool',Q12:'wellDepth',V12:'wellYears',Q13:'bool',Q14:'bool',Q15:'bool',V13:'bool',V14:'bool',P20:'time',U20:'time',O36:'memo'};
 const categories=['洗車機A','洗車機B','手洗い','高圧洗浄機','洗濯機'];
 const dayCols=['O','Q','S','U','W'],morningCols=['D','F','H','J','L'];
 for(const c of dayCols)for(const r of [17,18,19])types[c+r]=r===17?'water':'count';
 function hourRef(h,i){return (h<12?morningCols:dayCols)[i]+(23+h%12)}
 for(let h=0;h<24;h++)for(let i=0;i<5;i++)types[hourRef(h,i)]='integer';
 const inputIds=Object.keys(types);
 const el=(doc,tag)=>Array.from(doc.getElementsByTagNameNS('*',tag)),a=(t,k)=>t?.getAttribute(k)||'',textOf=(c,t)=>el(c,t)[0]?.textContent||'';
 function xml(raw){const doc=new DOMParser().parseFromString(raw,'application/xml');if(el(doc,'parsererror').length)throw Error('Excel原本を読み取れません。');return doc;}
 const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 const readValue=(cell,strings)=>{
  if(!cell)return '';
  if(a(cell,'t')==='s')return strings[Number(textOf(cell,'v'))]??'';
  if(a(cell,'t')==='inlineStr')return el(cell,'t').map(n=>n.textContent).join('');
  return textOf(cell,'v');
 };
 function format(v,type){
  if(v==='')return '';
  if(type==='bool')return v==='1'?'1':'0';
  if(type==='date'&&Number.isFinite(+v))return new Date(Date.UTC(1899,11,30)+Number(v)*86400000).toISOString().slice(0,10);
  if(type==='time'&&Number.isFinite(+v)){const m=Math.round(+v*1440);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
  return v;
 }
 function normalized(value,type){
  const s=String(value??'').trim();if(!s){if(type==='bool')throw Error('チェック欄は有無を選んでください。');return {value:'',kind:'blank'};}
  if(type==='bool'){if(s!=='1'&&s!=='0')throw Error('チェック欄が不正です。');return {value:s,kind:'bool'};}
  if(type==='date'){const d=new Date(s+'T00:00:00Z');if(!/^20\d{2}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)throw Error('日付を確認してください。');return{value:String((d-Date.UTC(1899,11,30))/86400000),kind:'number'};}
  if(type==='time'){const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(s);if(!m)throw Error('時刻を確認してください。');return{value:String((+m[1]*60+ +m[2])/1440),kind:'number'};}
  if(type==='wellDepth'||type==='wellYears'){
   if(s==='不明')return{value:s,kind:'text'};
   return normalized(s,type==='wellYears'?'integer':'number');
  }
  if(['integer','number','water','count'].includes(type)){
   if(['water','count'].includes(type)&&['ー','－','-','不明'].includes(s))return{value:s,kind:'text'};
   const n=s.normalize('NFKC');if(!/^\d+(?:\.\d+)?$/.test(n)||!Number.isFinite(+n)||+n>999999||['integer','count'].includes(type)&&!Number.isInteger(+n))throw Error('数値、または対象外・不明を原本に従って入力してください。');
   return{value:String(+n),kind:'number'};
  }
  if(s.length>(type==='memo'?300:100)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))throw Error('文字数・内容を確認してください。');
  return{value:s,kind:'text'};
 }
 async function open(file){
  if(!/\.xlsx$/i.test(file.name||'')||file.size>4*1024*1024)throw Error('4MB以下のヒヤリングシート（.xlsx）を選んでください。');
  const pack=await HWExcel.open(file),bookRaw=await HWExcel.read(pack,workbookPath),book=xml(bookRaw),rels=xml(await HWExcel.read(pack,'xl/_rels/workbook.xml.rels'));
  const strings=el(xml(await HWExcel.read(pack,'xl/sharedStrings.xml')),'si').map(x=>el(x,'t').map(n=>n.textContent).join(''));
  const tabs=el(book,'sheet');if(!tabs.length||tabs.length>20)throw Error('原本の店舗タブを確認してください。');
  const sheets=[];
  for(const tab of tabs){
   const name=a(tab,'name'),id=tab.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),rel=el(rels,'Relationship').find(x=>a(x,'Id')===id);
   if(!rel||a(rel,'TargetMode')||!a(rel,'Type').endsWith('/worksheet'))throw Error('店舗タブの参照先が不正です。');
   const url=new URL(a(rel,'Target'),'https://xlsx.invalid/xl/workbook.xml');
   if(url.origin!=='https://xlsx.invalid'||!/^\/xl\/worksheets\/sheet\d+\.xml$/.test(url.pathname)||url.search||url.hash)throw Error('店舗タブの参照先が不正です。');
   const path=url.pathname.slice(1),raw=await HWExcel.read(pack,path),doc=xml(raw);
   const cells=new Map(el(doc,'c').filter(c=>c.namespaceURI===ns).map(c=>[a(c,'r'),c]));
   if(readValue(cells.get('X37'),strings)!==revision||!readValue(cells.get('B3'),strings).includes('事前ヒヤリングシート')||!el(doc,'mergeCell').some(x=>a(x,'ref')==='O36:X36')||!el(doc,'pageSetup').some(x=>a(x,'orientation')==='landscape'))throw Error('「'+name+'」は対応するRev.20260420の原本ではありません。書式は変更していません。');
   for(const ref of inputIds){const cell=cells.get(ref);if(!cell||el(cell,'f').length||(types[ref]==='bool'&&a(cell,'t')!=='b'))throw Error('「'+name+'」の入力欄 '+ref+' が原本と一致しません。');}
   const original=Object.fromEntries(inputIds.map(ref=>[ref,format(readValue(cells.get(ref),strings),types[ref])]));
   sheets.push({name,path,raw,doc,original});
  }
  if(new Set(sheets.map(s=>s.name)).size!==sheets.length)throw Error('店舗タブが重複しています。');
  const styles=xml(await HWExcel.read(pack,'xl/styles.xml'));
  return{pack,bookRaw,sheets,file,strings,styles};
 }
 function values(sheet,changes){return {...sheet.original,...(changes?.[sheet.name]||{})};}
 function report(v){
  const missing=[],missingRefs=[],warn=[],need=(ref,name)=>{if(!String(v[ref]??'').trim()){missing.push(name);missingRefs.push(ref)}};
  for(const [r,l] of [['F6','会社名'],['F7','店舗名'],['T6','ご担当者名'],['T7','ご記入日'],['O10','営業日数'],['P20','営業開始時刻'],['U20','営業終了時刻']])need(r,l);
  if(!['Q11','S11','U11','W11'].some(r=>v[r]==='1'))missing.push('原水の種類');
  if(v.S11==='1'){need('Q12','井戸深さ');need('V12','井戸使用年数');}
  if(['Q13','Q14','Q15'].filter(r=>v[r]==='1').length!==1)warn.push('洗車方法は1つ選んでください。');
  if(['V13','V14'].filter(r=>v[r]==='1').length!==1)warn.push('高圧洗浄機の有無を1つ選んでください。');
  const sums=categories.map((name,i)=>{
   const c=dayCols[i];for(const r of [17,18,19])need(c+r,name+' '+({17:'使用水量/回',18:'最大/日',19:'平均/日'}[r]));
   const total=Array.from({length:24},(_,h)=>Number(v[hourRef(h,i)]||0)).reduce((a,b)=>a+b,0),max=v[c+18];
   const target=/^\d+$/.test(max||'')?+max:null,ok=target===null?!!max&&total===0:target===total;
   if(!ok&&max)warn.push(name+'：時間別合計 '+total+' と最大/日 '+max+' が不一致');
   return{label:name,total,target,max,ok};
  });
  return{missing,missingRefs,warn,sums};
 }
 async function make(w,changes){
  const patch=new Map();
  for(const sheet of w.sheets){
   const edits=new Map();for(const [ref,val] of Object.entries(changes?.[sheet.name]||{})){
    if(!(ref in types))throw Error('書き換え対象外のセルです。');
    const old=sheet.original[ref];if(String(val)===old)continue;
    try{edits.set(ref,normalized(val,types[ref]));}catch(e){throw Error(sheet.name+' '+ref+'：'+e.message);}
   }
   if(!edits.size)continue;
   const next=sheet.raw.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,(all,attrs)=>{
    const ref=/\br="([^"]+)"/.exec(attrs)?.[1], edit=edits.get(ref);if(!edit)return all;edits.delete(ref);
    const head='<c'+attrs.replace(/\s+t="[^"]*"/,'');
    if(edit.kind==='blank')return head+'/>';
    if(edit.kind==='text')return head+' t="inlineStr"><is><t xml:space="preserve">'+esc(edit.value)+'</t></is></c>';
    return head+(edit.kind==='bool'?' t="b"':'')+'><v>'+edit.value+'</v></c>';
   });
   if(edits.size)throw Error('入力セルの更新を確認できませんでした。');xml(next);patch.set(sheet.path,next);
  }
  if(!patch.size)return w.file.slice(0,w.file.size,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  // Keep all formula definitions and cached XML; ask Excel to recalculate on open.
  const book=w.bookRaw.replace(/<calcPr\b([^>]*?)(\/?>)/,(_,attrs,end)=>'<calcPr'+attrs.replace(/\s+(?:fullCalcOnLoad|forceFullCalc)="[^"]*"/g,'')+' fullCalcOnLoad="1" forceFullCalc="1"'+end);
  if(!book.includes('fullCalcOnLoad="1"'))throw Error('原本の計算設定が一致しません。');xml(book);patch.set(workbookPath,book);
  return HWExcel.patch(w.pack,patch);
 }
 const key=s=>String(s||'').normalize('NFKC').replace(/\s/g,'');
 function matchingTab(project,sheets){
  const p=key(project),matches=sheets.filter(s=>p===key(s.name)||p.endsWith(key(s.name)));
  return matches.length===1?matches[0].name:null;
 }
 function fromSurvey(v){
  const out={};for(const [from,to] of [['E8','T7'],['L9','T6'],['F20','Q12'],['H20','V12']])if(String(v?.[from]??'').trim())out[to]=String(v[from]);
  const map={'水道水':'Q11','井戸水':'S11','雨水':'U11','工業用水':'W11'};
  if(map[v?.E19])for(const id of Object.values(map))out[id]=id===map[v.E19]?'1':'0';
  return out;
 }
 function preview(w,sheet,edits){
  const v=values(sheet,edits),r=report(v),out={...v};
  r.sums.forEach((s,i)=>{out[dayCols[i]+'35']=s.total;out[['P','R','T','V','X'][i]+'35']=s.ok||!s.max?'':'不一致';});
  for(const [i,c] of ['D','F','H','J','L'].entries()){const source=el(sheet.doc,'c').find(n=>a(n,'r')===dayCols[i]+'16');const label=readValue(source,w.strings);out[c+'22']=label;out[dayCols[i]+'22']=label;}
  for(const ref of inputIds)if(types[ref]==='bool')out[ref]=v[ref]==='1'?'☑':'☐';
  return{doc:sheet.doc,styles:w.styles,strings:w.strings,area:'B1:X37',fields:new Set(inputIds),values:out,missing:r.missingRefs,heading:sheet.name+'：ヒヤリングの入力プレビュー'};
 }
 return{preview,revision,types,inputIds,categories,dayCols,hourRef,open,values,report,make,normalized,matchingTab,fromSurvey};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=HWHearing;
