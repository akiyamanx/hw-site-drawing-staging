/* Read-only preview of the original workbook grid; the Excel output path is unchanged. */
const HWSheetPreview=(()=>{
 const at=(n,k)=>n?.getAttribute(k)||'', es=(d,k)=>Array.from(d?.getElementsByTagNameNS('*',k)||[]);
 const direct=(n,name)=>Array.from(n?.children||[]).find(x=>x.localName===name);
 const num=(s,f)=>Number.isFinite(+s)&&s!==''?+s:f;
 const col=s=>[...s].reduce((v,c)=>26*v+c.charCodeAt(0)-64,0);
 const coord=r=>{const m=/^([A-Z]+)(\d+)$/.exec(r);return m?[col(m[1]),+m[2]]:null};
 const range=s=>s.split(':').map(coord);
 const pos=(e,x,y,w,h)=>Object.assign(e.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
 function node(t,text){const e=document.createElement(t);if(text!==undefined)e.textContent=text;return e;}
 let zoom='fit',paper,scaleW=0,scaleH=0,objectUrl;
 const get=id=>document.getElementById(id);
 function resize(){
  if(!paper)return;
  const viewport=get('sheetPreviewViewport'), shell=get('sheetPreviewShell');
  const factor=zoom==='fit'?Math.min(1,Math.max(.15,(viewport.clientWidth-4)/scaleW)):zoom;
  paper.style.transform='scale('+factor+')';shell.style.width=Math.ceil(scaleW*factor)+'px';shell.style.height=Math.ceil(scaleH*factor)+'px';
  get('sheetPreviewZoom').textContent=Math.round(factor*100)+'%';
 }
 const fmtRGB=x=>/^[0-9A-Fa-f]{8}$/.test(x)?'#'+x.slice(2):'';
 function render({doc,styles,strings,area,values,fields,missing=[],drawing,emptyDrawing,heading}){
  const dlg=get('sheetPreview'),view=get('sheetPreviewViewport'),shell=get('sheetPreviewShell');
  if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}
  get('sheetPreviewTitle').textContent=heading;get('sheetPreviewChoose').hidden=true;
  get('sheetPreviewState').textContent='青：入力済み　黄：空欄（任意欄を含む）';
  get('sheetPreviewTools').hidden=false;shell.replaceChildren();paper=node('div');paper.className='sheet-preview-paper';shell.append(paper);
  const [[c0,r0],[c1,r1]]=range(area),cols=es(doc,'col'),rows=new Map(es(doc,'row').map(x=>[+at(x,'r'),x]));
  const defaults=es(doc,'sheetFormatPr')[0],xs={},ys={};let x=0,y=0;
  for(let c=c0;c<=c1;c++){xs[c]=x;const n=cols.find(v=>+at(v,'min')<=c&&+at(v,'max')>=c);x+=at(n,'hidden')==='1'?0:Math.max(7,Math.round(num(at(n,'width'),num(at(defaults,'defaultColWidth'),8.43))*7));}xs[c1+1]=x;
  for(let r=r0;r<=r1;r++){ys[r]=y;const n=rows.get(r);y+=at(n,'hidden')==='1'?0:Math.max(6,Math.round(num(at(n,'ht'),num(at(defaults,'defaultRowHeight'),15))*4/3));}ys[r1+1]=y;
  scaleW=x;scaleH=y;paper.style.width=x+'px';paper.style.height=y+'px';
  const covered=new Set(),merges=new Map();
  for(const m of es(doc,'mergeCell')){
   const pair=range(at(m,'ref'));if(pair.length!==2||!pair.every(Boolean))continue;
   const [[a,b],[z,w]]=pair;if(a<c0||z>c1||b<r0||w>r1)continue;merges.set(a+','+b,[z,w]);
   for(let j=b;j<=w;j++)for(let i=a;i<=z;i++)if(i!==a||j!==b)covered.add(i+','+j);
  }
  const xfs=Array.from(es(styles,'cellXfs')[0]?.children||[]),fonts=Array.from(es(styles,'fonts')[0]?.children||[]);
  const fills=Array.from(es(styles,'fills')[0]?.children||[]),borders=Array.from(es(styles,'borders')[0]?.children||[]);
  for(const cell of es(doc,'c')){
   const id=at(cell,'r'),p=coord(id);if(!p)continue;const [c,r]=p,k=p.join(',');
   if(c<c0||c>c1||r<r0||r>r1||covered.has(k))continue;
   const [ec,er]=merges.get(k)||p,w=xs[ec+1]-xs[c],h=ys[er+1]-ys[r];if(!w||!h)continue;
   const raw=direct(cell,'v')?.textContent||'',type=at(cell,'t');
   const value=Object.hasOwn(values,id)?(values[id]??''):type==='s'?(strings[+raw]??''):type==='inlineStr'?es(cell,'t').map(n=>n.textContent).join(''):raw;
   const box=node('div',String(value));box.className='sheet-preview-cell';box.dataset.cell=id;pos(box,xs[c],ys[r],w,h);
   const xf=xfs[+at(cell,'s')],font=fonts[+at(xf,'fontId')],border=borders[+at(xf,'borderId')],fill=direct(fills[+at(xf,'fillId')],'patternFill'),align=direct(xf,'alignment');
   box.style.fontSize=Math.min(26,Math.max(9,num(at(direct(font,'sz'),'val'),10)*1.25))+'px';
   if(direct(font,'b'))box.style.fontWeight='700';
   box.style.textAlign=at(align,'horizontal')==='center'?'center':at(align,'horizontal')==='right'?'right':'left';
   for(const side of ['left','right','top','bottom'])if(at(direct(border,side),'style'))box.style['border-'+side]='1px solid #71808b';
   const rgb=fmtRGB(at(direct(fill,'fgColor'),'rgb'));if(at(fill,'patternType')==='solid'&&rgb)box.style.backgroundColor=rgb;
   if(fields.has(id)){
    box.dataset.entry=missing.includes(id)?'missing':String(value).trim()!==''?'filled':'blank';
    box.title=id+(value!==''?'：'+value:'：空欄');
   }else if(value)box.title=String(value);
   paper.append(box);
  }
  if(drawing||emptyDrawing){
   const box=node('div');box.className='sheet-preview-drawing';
   pos(box,xs[17]+3,ys[8]+3,xs[29]-xs[17]-6,ys[49]-ys[8]-6);
   if(drawing){
    const img=node('img');img.alt='現在の設置図';objectUrl=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(drawing)],{type:'image/svg+xml'}));img.src=objectUrl;box.append(img);
   }else box.append(node('span','図面はまだありません'));
   paper.append(box);
  }
  zoom='fit';if(!dlg.open)dlg.showModal();view.scrollTop=0;view.scrollLeft=0;resize();requestAnimationFrame(resize);
 }
 function notice(title,message,choose=false){
  const dlg=get('sheetPreview');paper=null;if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}
  get('sheetPreviewTitle').textContent=title;get('sheetPreviewState').textContent=message;
  get('sheetPreviewTools').hidden=true;get('sheetPreviewChoose').hidden=!choose;get('sheetPreviewShell').replaceChildren();
  if(!dlg.open)dlg.showModal();
 }
 function install(){
  const dlg=get('sheetPreview');
  get('sheetPreviewClose').addEventListener('click',()=>dlg.close());
  dlg.addEventListener('close',()=>{if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}paper=null;get('sheetPreviewShell').replaceChildren()});
  get('sheetPreviewFit').addEventListener('click',()=>{zoom='fit';resize()});
  get('sheetPreviewPlus').addEventListener('click',()=>{zoom=zoom==='fit'?Math.max(.8,Math.min(1,(get('sheetPreviewViewport').clientWidth-4)/scaleW)*1.4):Math.min(2.5,zoom*1.25);resize()});
  get('sheetPreviewMinus').addEventListener('click',()=>{zoom=zoom==='fit'?zoom:Math.max(.25,zoom/1.25);resize()});
  window.addEventListener('resize',()=>{if(dlg.open)resize()});
 }
 return{install,notice,render};
})();
