/* Read text-bearing preselection sheets locally, keeping candidate values separate.
   PDFs are never sent to an OCR service. The browser loads the same pinned PDF.js as GyomuPro.
   Any uncertain/missing data stays blank; the user reviews before applying. */
const HWSourceRead=(()=>{
 const norm=s=>String(s??'').normalize('NFKC').trim();
 const numberUnit=(v,unit)=>{const m=norm(v).match(new RegExp('^(\\d+(?:\\.\\d+)?)\\s*(?:'+unit+')$','i'));return m&&+m[1]>0?m[1]:''};
 function rowsFromContent(content){
  const lines=[];for(const item of content.items){if(!item.str?.trim())continue;const y=item.transform[5];let l=lines.find(r=>Math.abs(r.y-y)<3);if(!l){l={y,parts:[]};lines.push(l)}l.parts.push({x:item.transform[4],text:item.str})}
  return lines.sort((a,b)=>b.y-a.y).map(row=>row.parts.sort((a,b)=>a.x-b.x).map(p=>norm(p.text)).filter(Boolean));
 }
 function parseSelection(raw){
  const rows=raw.map(r=>r.map(norm));const text=rows.flat().join(' ');
  if(!/事前機器選定[・･]コスト試算シート/.test(text))throw Error('事前機器選定・コスト試算シートとして確認できません。');
  const row=label=>rows.find(r=>r.some(x=>x.replace(/\s/g,'')===label.replace(/\s/g,'')))||[];
  const right=(label,r=row(label))=>r[r.findIndex(x=>x.replace(/\s/g,'')===label.replace(/\s/g,''))+1]||'';
  const company=right('設置先名称'),shop=right('店舗名'),addressRow=row('設置先住所'),addrIndex=addressRow.indexOf('設置先住所');
  const addr=addrIndex>=0?addressRow.slice(addrIndex+1).join('').replace(/[‐‑‒–—−－]/g,'-'):'';
  if(!company||!shop||!addr)throw Error('店舗名または住所を正しく読み取れません。原本から確認してください。');
  const out={preSite:company+' '+shop,preAddress:addr};
  const date=right('入力日').match(/^(20\d{2})\/(\d{1,2})\/(\d{1,2})$/);if(date)out.preDate=date[1]+'-'+date[2].padStart(2,'0')+'-'+date[3].padStart(2,'0');
  const model=right('製品型式');if(/^HW-[0-9A-Z-]+$/i.test(model))out.preModel=model;
  const water=right('原水種別');if(['水道水','井戸水','工業用水','地下水','再生水'].includes(water))out.preSource=water;
  const lo=numberUnit(right('最低水温'),'°C|℃'),hi=numberUnit(right('最高水温'),'°C|℃');if(lo&&hi)out.preTemps=lo+'〜'+hi;
  const tds=right('原水TDS');if(/^\d+(?:\.\d+)?\s*[μµ]S(?:\/cm)?$/i.test(tds))out.preTds=tds+'（想定）';
  const op=numberUnit(right('運転圧力'),'MPa');if(op)out.preOpPressure=op+'（機器運転圧力）';
  const flow=row('動水圧時流量'),m=flow.findIndex(v=>v==='※2');
  const requiredLow=m>=0?numberUnit(flow[m+1],'[lLℓ]/分'):'';const requiredHigh=m>=0?numberUnit(flow[m+2],'[lLℓ]/分'):'';
  if(requiredLow)out.preRequiredLow=requiredLow;if(requiredHigh)out.required=requiredHigh;
  const equipment=rows.slice(rows.findIndex(r=>r.some(v=>v.includes('機器導入費用')&&r.includes('内訳')))).flatMap(r=>r.flatMap((x,i)=>/^タンク\(.+\)$/.test(x)||/^ポンプ\(.+\)$/.test(x)||x===out.preModel?[{name:x,qty:/^\d+$/.test(r[i+1]||'')&&+r[i+1]>0?r[i+1]:''}]:[]));
  const distinct=(test)=>{const found=equipment.filter(e=>test(e.name)&&e.qty);return found.length===1?found[0]:null};
  const tank=distinct(x=>/^タンク\(/.test(x)),pump=distinct(x=>/^ポンプ\(/.test(x)),body=distinct(x=>x===out.preModel);
  if(tank)out.preTank=tank.name.slice(4,-1)+'（×'+tank.qty+'基）';
  if(pump){out.prePump=pump.name.slice(4,-1);out.prePumpQty=pump.qty;}
  if(body)out.preModelQty=body.qty;
  const uses=[];for(const letter of 'ABCDE'){
   const r=row('用途'+letter),i=r.indexOf('用途'+letter),name=r[i+1],lit=numberUnit(r[i+2],'[lLℓ]'),day=r[i+4];
   if(i>=0&&name&&name!=='-'&&lit&&/^\d+$/.test(day||''))uses.push(name+' '+lit+'L/回・最大'+day+'回/日');
  }
  const totals=rows.find(r=>r.some(x=>/^用途A[~～]E合計$/.test(x)))||[];
  if(totals.length){const max=numberUnit(totals[2],'t'),avg=numberUnit(totals[3],'t');if(max&&avg)uses.unshift('想定最大 '+max+'t/日・平均 '+avg+'t/日');}
  if(uses.length)out.preUsage=uses.join('、')+'。現地確認。';
  const kr=/KR[0-9]+$/i.test(out.preModel||''),kp=/KP[0-9]+$/i.test(out.preModel||'');
  if(kr&&(!requiredLow||!requiredHigh||!op))out.preNote='KRの最低・最高水温時必要流量または⑶の運転圧力が不明・計算エラー。マーフィードに確認し、判定は保留。';
  else if(kp&&!requiredHigh)out.preNote='KPの最高水温時必要流量が不明・計算エラー。マーフィードに確認し、判定は保留。';
  return out;
 }
 let pdfLib;
 async function readSelection(bytes){
  const base='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/';
  pdfLib ||= import(base+'build/pdf.min.mjs').catch(e=>{pdfLib=null;throw e});
  const lib=await pdfLib;lib.GlobalWorkerOptions.workerSrc=base+'build/pdf.worker.min.mjs';
  const task=lib.getDocument({data:bytes,isEvalSupported:false});
  try{const doc=await task.promise;if(doc.numPages>10)throw Error('10ページ以下の選定シートを選んでください。');const page=await doc.getPage(1);return parseSelection(rowsFromContent(await page.getTextContent()));}
  finally{await task.destroy().catch(()=>{});}
 }
 const addressKey=s=>norm(s).replace(/[‐‑‒–—−－]/g,'-').replace(/\s/g,'');
 return {rowsFromContent,parseSelection,readSelection,addressKey};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=HWSourceRead;
