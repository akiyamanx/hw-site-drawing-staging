/* Editable DrawingML for the local ⑥ survey workbook. No customer data leaves the device. */
const HWSurveyDrawing=(()=>{
 const A='http://schemas.openxmlformats.org/drawingml/2006/main';
 const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const S='http://www.w3.org/2000/svg';
 const esc=t=>String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const n=(el,k)=>Number(el.getAttribute(k)||0);
 const fit=([left,top,right,bottom],extent)=>{
  const span=Math.min(right-left,bottom-top), side=Math.floor(span*.95);
  if(!(side>0&&extent>0))throw Error('図面枠の大きさを確認できません。');
  return {x:Math.round((left+right-side)/2),y:Math.round((top+bottom-side)/2),side,scale:side/extent};
 };
 function box(pts){
  if(!pts.length)throw Error('図形の座標がありません。');
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
  if(![...xs,...ys].every(Number.isFinite))throw Error('図形の座標を確認してください。');
  return {x,y,w:Math.max(1,Math.max(...xs)-x),h:Math.max(1,Math.max(...ys)-y)};
 }
 const preset=p=>'<a:prstGeom prst="'+p+'"><a:avLst/></a:prstGeom>';
 function shapeGeometry(pts,closed,line=false,ranges=null){
  const b=box(pts);
  if(line&&pts.length===2){
   b.flip=(pts[0][0]>pts[1][0]?' flipH="1"':'')+(pts[0][1]>pts[1][1]?' flipV="1"':'');
   b.geom=preset('line');
   return b;
  }
  const path=(ranges||[pts]).map(points=>points.map(([x,y],i)=>{
   const tag=i?'lnTo':'moveTo';
   return '<a:'+tag+'><a:pt x="'+(x-b.x)+'" y="'+(y-b.y)+'"/></a:'+tag+'>';
  }).join('')+(closed?'<a:close/>':'')).join('');
  b.geom='<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="'+b.w+'" h="'+b.h+'"'+(closed?'':' fill="none"')+'>'+path+'</a:path></a:pathLst></a:custGeom>';
  return b;
 }
 function grid(doc,tag){
  const format=doc.getElementsByTagNameNS('*','sheetFormatPr')[0];
  if(!format)throw Error('図面欄のサイズが見つかりません。');
  const all=[...doc.getElementsByTagNameNS('*',tag)], edges=[0];
  for(let i=1;i<=60;i++){
   const e=tag==='col'?all.find(c=>n(c,'min')<=i&&n(c,'max')>=i):all.find(r=>n(r,'r')===i);
   const value=e?.getAttribute(tag==='col'?'width':'ht')||format.getAttribute(tag==='col'?'defaultColWidth':'defaultRowHeight');
   const size=e?.getAttribute('hidden')==='1'?0:tag==='col'?Math.floor(8*Number(value))*9525:Math.round(12700*Number(value));
   if(!Number.isFinite(size)||size<0)throw Error('図面欄の列・行サイズを確認できません。');
   edges.push(edges.at(-1)+size);
  }
  return edges;
 }
 function drawingSpace(doc,extent){
  if(![...doc.getElementsByTagNameNS('*','mergeCell')].some(c=>c.getAttribute('ref')==='Q8:AB48'))throw Error('原本の設置現場図の範囲が一致しません。');
  const X=grid(doc,'col'),Y=grid(doc,'row');
  const limits=[X[16],Y[7],X[28],Y[48]], placement=fit(limits,extent);
  const marker=(k,x,y)=>{
   const c=X.findLastIndex(v=>v<=x),r=Y.findLastIndex(v=>v<=y);
   return '<xdr:'+k+'><xdr:col>'+c+'</xdr:col><xdr:colOff>'+(x-X[c])+'</xdr:colOff><xdr:row>'+r+'</xdr:row><xdr:rowOff>'+(y-Y[r])+'</xdr:rowOff></xdr:'+k+'>';
  };
  const anchor=(b,body)=>{
   const{x,y,w,h}=b;
   if(![x,y,w,h].every(Number.isSafeInteger)||x<limits[0]||y<limits[1]||x+w>limits[2]||y+h>limits[3])throw Error('図面のはみ出しを確認してください。');
   return '<xdr:twoCellAnchor xmlns:a="'+A+'" xmlns:r="'+R+'" editAs="oneCell">'+marker('from',x,y)+marker('to',x+w,y+h)+body+'<xdr:clientData/></xdr:twoCellAnchor>';
  };
  return {placement,anchor};
 }
 const off=b=>'<a:xfrm'+(b.flip||'')+(b.rot?' rot="'+b.rot+'"':'')+'><a:off x="'+b.x+'" y="'+b.y+'"/><a:ext cx="'+b.w+'" cy="'+b.h+'"/></a:xfrm>';
 const named=(id,name)=>'<xdr:cNvPr id="'+id+'" name="'+esc(name.slice(0,80))+'"/>';
 function rgb(v){
  const hex=/^#([a-f\d]{6})$/i.exec(v);
  if(hex)return hex[1].toUpperCase();
  const trip=/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/.exec(v);
  return trip?trip.slice(1).map(x=>(+x).toString(16).padStart(2,'0')).join('').toUpperCase():'000000';
 }
 const paint=(color,opacity=1)=>'<a:srgbClr val="'+rgb(color)+'">'+(opacity<.999?'<a:alpha val="'+Math.round(opacity*100000)+'"/>':'')+'</a:srgbClr>';
 const solid=(c,o)=>'<a:solidFill>'+paint(c,o)+'</a:solidFill>';
 const fill=s=>!s.fill||s.fill==='none'?'<a:noFill/>':s.fill.startsWith('url(')?
  '<a:pattFill prst="'+(s.fill.includes('wallHatch')?'ltDnDiag':'ltVert')+'"><a:fgClr>'+paint('#93989B')+'</a:fgClr><a:bgClr>'+paint('#D7D7D7')+'</a:bgClr></a:pattFill>':solid(s.fill,s.fo);
 const arrow=(s,k)=>s[k]&&s[k]!=='none'?'<a:'+k+' type="triangle" w="lg" len="lg"/>':'';
 const stroke=(s,scale)=>!s.stroke||s.stroke==='none'?'<a:ln><a:noFill/></a:ln>':
  '<a:ln w="'+Math.round(Math.min(20116800,Math.max(1,s.sw*scale)))+'" cap="flat">'+solid(s.stroke,s.so)+
  (s.dash&&s.dash!=='none'?'<a:prstDash val="'+(s.dash.split(/[ ,]+/).length>=4?'dashDot':'dash')+'"/>':'')+arrow(s,'headEnd')+arrow(s,'tailEnd')+'</a:ln>';
 const shape=(id,name,b,s,scale,tx='')=>'<xdr:sp><xdr:nvSpPr>'+named(id,name)+(tx?'<xdr:cNvSpPr txBox="1"/>':'<xdr:cNvSpPr/>')+'</xdr:nvSpPr><xdr:spPr>'+off(b)+b.geom+fill(s)+stroke(s,scale)+'</xdr:spPr>'+tx+'</xdr:sp>';
 function textBox(node,b,angle,s,scale){
  const angleNormalized=((angle%360)+360)%360, rightAngle=Math.abs(angleNormalized-90)<.01, leftAngle=Math.abs(angleNormalized-270)<.01;
  if(!rightAngle&&!leftAngle&&Math.min(angleNormalized,360-angleNormalized)>.05){
   b.rot=Math.round(angleNormalized*60000);
   const g=node.getBBox();
   const w=Math.round(g.width*scale),h=Math.round(g.height*scale);
   b.x+=Math.round((b.w-w)/2);b.y+=Math.round((b.h-h)/2);b.w=Math.max(w,1);b.h=Math.max(h,1);
  }
  const mode=rightAngle?' vert="vert"':leftAngle?' vert="vert270"':'';
  const size=Math.max(100,Math.min(400000,Math.round(s.fs*scale/127)));
  const raw=node.textContent.trim();
  return '<xdr:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"'+mode+'/><a:lstStyle/>'+
   raw.split(/\r?\n/).map(t=>'<a:p><a:r><a:rPr lang="ja-JP" sz="'+size+'"'+(s.bold?' b="1"':'')+'>'+solid(s.fill,1)+
   '<a:latin typeface="Arial"/><a:ea typeface="游ゴシック"/></a:rPr><a:t>'+esc(t)+'</a:t></a:r><a:endParaRPr lang="ja-JP" sz="'+size+'"/></a:p>').join('')+'</xdr:txBody>';
 }
 function picture(id,name,b,ref,border=''){
  return '<xdr:pic><xdr:nvPicPr>'+named(id,name)+'<xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>'+
   '<xdr:blipFill><a:blip r:embed="'+ref+'"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr>'+off(b)+preset('rect')+border+'</xdr:spPr></xdr:pic>';
 }
 function style(node){
  const s=getComputedStyle(node);
  return {fill:s.fill,fo:Number(s.fillOpacity)*Number(s.opacity),stroke:s.stroke,so:Number(s.strokeOpacity)*Number(s.opacity),
   sw:parseFloat(s.strokeWidth)||0,dash:s.strokeDasharray,headEnd:s.markerStart,tailEnd:s.markerEnd,
   fs:parseFloat(s.fontSize)||.42,bold:Number(s.fontWeight)>=600};
 }
 const corners=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 function loadImage(src){
  return new Promise((ok,fail)=>{const img=new Image();img.onload=()=>ok(img);img.onerror=()=>fail(Error('写真・記号を読み直してから出力してください。'));img.src=src;});
 }
 function mediaBlob(canvas,type){
  return new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error('写真・記号をシートに入れられませんでした。')),type,.85));
 }
 async function raster(node,m,isSymbol){
  const x=n(node,'x'),y=n(node,'y'),w=n(node,'width'),h=n(node,'height');
  if(!(w>0&&h>0))return null;
  const pts=corners(x,y,w,h).map(p=>m.transformPoint(new DOMPoint(...p)));
  const b=box(pts.map(p=>[p.x,p.y]));
  b.w=Math.ceil(b.x+b.w)-Math.floor(b.x);b.h=Math.ceil(b.y+b.h)-Math.floor(b.y);
  b.x=Math.floor(b.x);b.y=Math.floor(b.y);
  let url='', img;
  const href=node.getAttribute('href')||'';
  try{
   if(isSymbol){
    const svg=node.cloneNode(true);
    svg.removeAttribute('x');svg.removeAttribute('y');svg.setAttribute('width',Math.max(1,Math.ceil(650*w/Math.max(w,h))));svg.setAttribute('height',Math.max(1,Math.ceil(650*h/Math.max(w,h))));
    url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));
    img=await loadImage(url);
   }else{
    if(!/^data:image\/(?:png|jpeg|webp);base64,/i.test(href))throw Error('写真はPNG・JPEG・WebPを使用してください。');
    img=await loadImage(href);
   }
   const f=(isSymbol?650:900)/Math.max(b.w,b.h),can=document.createElement('canvas');
   can.width=Math.max(1,Math.ceil(b.w*f));can.height=Math.max(1,Math.ceil(b.h*f));
   const ctx=can.getContext('2d');
   if(!ctx)throw Error('この端末では写真を出力できません。');
   if(!isSymbol){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,can.width,can.height);}
   ctx.setTransform(m.a*f,m.b*f,m.c*f,m.d*f,(m.e-b.x)*f,(m.f-b.y)*f);
   if(isSymbol)ctx.drawImage(img,x,y,w,h);
   else{
    const aspect=w/h, iw=img.naturalWidth,ih=img.naturalHeight;
    const sw=Math.min(iw,ih*aspect),sh=Math.min(ih,iw/aspect);
    ctx.drawImage(img,(iw-sw)/2,(ih-sh)/2,sw,sh,x,y,w,h);
   }
   let output=can;
   if(isSymbol){
    // Trim the transparent asset padding, not the drawing viewport.
    // At the drawing edge the visible symbol may fit while the source padding does not.
    const {width,height}=can, data=ctx.getImageData(0,0,width,height).data;
    let l=width,t=height,r=-1,bt=-1;
    for(let yy=0;yy<height;yy++)for(let xx=0;xx<width;xx++)if(data[(yy*width+xx)*4+3]){
     l=Math.min(l,xx);r=Math.max(r,xx);t=Math.min(t,yy);bt=Math.max(bt,yy);
    }
    if(r<l||bt<t){can.width=can.height=1;return null;}
    output=document.createElement('canvas');output.width=r-l+1;output.height=bt-t+1;
    output.getContext('2d').drawImage(can,l,t,output.width,output.height,0,0,output.width,output.height);
    b.x+=Math.round(l/f);b.y+=Math.round(t/f);
    b.w=Math.max(1,Math.round(output.width/f));b.h=Math.max(1,Math.round(output.height/f));
   }
   const type=isSymbol?'image/png':'image/jpeg',blob=await mediaBlob(output,type);
   output.width=output.height=can.width=can.height=1;
   return {b,bytes:new Uint8Array(await blob.arrayBuffer()),ext:isSymbol?'png':'jpg'};
  }finally{if(url)URL.revokeObjectURL(url);}
 }
 async function assemble(root,extent,doc,nextId,addMedia,measureBounds){
  const {placement,anchor}=drawingSpace(doc,extent);
  if(document.fonts?.ready)await document.fonts.ready;
  root.style.cssText='position:fixed;left:-10000px;top:0;width:2400px;height:2400px;visibility:hidden;pointer-events:none';
  document.body.appendChild(root);
  try{
   const content=root.querySelector('[data-export-content]'), bounds=measureBounds(content);
   if(bounds.x<-.01||bounds.y<-.01||bounds.x+bounds.width>extent+.01||bounds.y+bounds.height>extent+.01)throw Error('文字・写真・矢印が図面枠の外にあります。枠内へ移動してからExcel出力してください。');
   const localToSheet=new DOMMatrix([placement.scale,0,0,placement.scale,placement.x,placement.y]).multiply(root.getCTM().inverse());
   const trans=e=>localToSheet.multiply(e.getCTM());
   const round=p=>[Math.round(p.x),Math.round(p.y)];
   const out=[];
   const shapePart=(name,b,s,tx)=>out.push(anchor(b,shape(nextId++,name,b,s,placement.scale,tx)));
   const paths=(e,m)=>{
    const p=(x,y)=>round(m.transformPoint(new DOMPoint(x,y)));
    const tag=e.localName;
    if(tag==='line')return [p(n(e,'x1'),n(e,'y1')),p(n(e,'x2'),n(e,'y2'))];
    if(tag==='polygon'||tag==='polyline')return Array.from(e.points,q=>p(q.x,q.y));
    if(tag==='rect')return corners(n(e,'x'),n(e,'y'),n(e,'width'),n(e,'height')).map(a=>p(...a));
    if(tag==='path'){
     // The editor uses SVG path for the single, open swing-door arc.
     const len=e.getTotalLength(), count=Math.min(100,Math.max(12,Math.ceil(len/.03)));
     return Array.from({length:count+1},(_,i)=>{const q=e.getPointAtLength(len*i/count);return p(q.x,q.y);});
    }
    const c=e.getBBox();
    return Array.from({length:48},(_,i)=>{const a=i*Math.PI/24;return p(c.x+c.width/2*(1+Math.cos(a)),c.y+c.height/2*(1+Math.sin(a)));});
   };
   const groupLines=(items,name)=>{
    const parts=items.map(e=>paths(e,trans(e)));
    shapePart(name,shapeGeometry(parts.flat(),false,false,parts),style(items[0]));
   };
   const visit=async(e,border='')=>{
    if(e.hasAttribute('data-export-ink'))return;
    const tag=e.localName,s=style(e),m=trans(e);
    if(e.getAttribute('vector-effect')==='non-scaling-stroke')s.sw*=extent/2400;
    if(tag==='g'){
     const children=[...e.children];
     // Keep a photo and its border together as one picture. Separate overlay rectangles
     // can cover the pixels in viewers that render pictures after all of the shapes.
     const photo=children.find(n=>n.localName==='image');
     if(photo){
      const outline=children.find(n=>n.localName==='rect'&&n.getAttribute('fill')==='none');
      return visit(photo,outline?stroke(style(outline),placement.scale):'');
     }
     // Hatch strokes are one editable patterned part; geometry stays in world coordinates.
     const hatch=children.filter(n=>n.localName==='line'&&n.getAttribute('stroke')==='#FFFFFF');
     const combined=new Set(hatch.length>=8?hatch:[]);
     for(const child of children){
      if(combined.has(child)){if(child===hatch[0])groupLines(hatch,'ハッチ');}
      else await visit(child);
     }
     return;
    }
    if(tag==='image'||tag==='svg'){
     const img=await raster(e,tag==='svg'?trans(e.parentElement):m,tag==='svg');if(!img)return;
     const label=tag==='svg'?'設備記号':'現場写真';
     out.push(anchor(img.b,picture(nextId++,label,img.b,addMedia(img),border)));
     return;
    }
    if(tag==='text'){
     if(!e.textContent.trim())return;
     const eb=e.getBBox(),approx=box(corners(eb.x,eb.y,eb.width,eb.height).map(q=>round(m.transformPoint(new DOMPoint(...q)))));
     const angle=Math.atan2(m.b,m.a)*180/Math.PI;
     approx.geom=preset('rect');
     const tx=textBox(e,approx,angle,s,placement.scale);
     shapePart(e.textContent.trim(),approx,{fill:'none',stroke:'none'},tx);
     return;
    }
    if(!['line','polygon','polyline','rect','path','circle','ellipse'].includes(tag))throw Error('この図形の種類は編集用出力に対応していません。');
    if((s.fill==='none'||s.fo===0)&&(s.stroke==='none'||s.so===0))return;
    const pts=paths(e,m),closed=['rect','polygon','circle','ellipse'].includes(tag);
    if(tag==='line'||tag==='polyline'){
     // Native independent line segments preserve visible arrowheads in mobile viewers.
     for(let i=1;i<pts.length;i++){
      if(pts[i][0]===pts[i-1][0]&&pts[i][1]===pts[i-1][1])continue;
      shapePart(s.tailEnd!=='none'||s.headEnd!=='none'?'矢印・線':'線',
       shapeGeometry(pts.slice(i-1,i+1),false,true),{...s,fill:'none',headEnd:i===1?s.headEnd:'none',tailEnd:i===pts.length-1?s.tailEnd:'none'});
     }
    }else{
     const b=shapeGeometry(pts,closed);
     // Axis-aligned four-corner geometry (including vertical walls) is a native rect, never a rotated horizontal rectangle.
     if(closed&&pts.length===4&&new Set(pts.map(p=>p[0])).size===2&&new Set(pts.map(p=>p[1])).size===2)b.geom=preset('rect');
     shapePart(s.fill.includes('wallHatch')?(Math.max(b.w,b.h)>Math.min(b.w,b.h)*3?'壁':'柱'):'図形',b,s);
    }
   };
   const grid=root.children[2];
   await visit(grid.querySelector('rect'));
   for(const color of ['#e7e9ed','#c4c8cf']){
    const lines=[...grid.querySelectorAll('line[stroke="'+color+'"]')];
    if(lines.length){
     const part=lines.map(e=>paths(e,trans(e)));
     shapePart('方眼',shapeGeometry(part.flat(),false,false,part),{...style(lines[0]),sw:color==='#e7e9ed'?.012:.018});
    }
   }
   for(const child of content.children)await visit(child);
   return out.join('');
  }finally{root.remove();root.removeAttribute('style');}
 }
 return {fit,shapeGeometry,assemble};
})();
if(typeof module!=='undefined')module.exports=HWSurveyDrawing;
