/* Private Drive sync for the field drawing pilot. No token or customer workbook is persisted by this module. */
const HWDriveSync=(()=>{
 const host='https://www.googleapis.com', marker='hw-field-draft-stg-1';
 const driveScope='https://www.googleapis.com/auth/drive.appdata', scope='openid email '+driveScope;
 const maxBytes=10*1024*1024, maxFiles=150, enc=new TextEncoder();
 const clientOK=v=>/^\d{6,}-[a-z0-9_-]{8,}\.apps\.googleusercontent\.com$/i.test(v);
 const idOK=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(v);
 const hashOK=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
 const imageOK=s=>!s||(/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/i.test(s));
 const fields='id,name,createdTime,size,appProperties';
 const manualMarker='hw-field-manual-stg-1', maxManual=20*1024*1024;
 async function prepareManual(blob,name){
  if(!(blob instanceof Blob)||blob.size<5||blob.size>maxManual)throw Error('20MB以下のPDF原本を選んでください。');
  const buf=await blob.arrayBuffer(), bytes=new Uint8Array(buf);
  if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('PDF原本ではありません。');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),n=>n.toString(16).padStart(2,'0')).join('');
  const filename=String(name||'現調マニュアル原本.pdf').replace(/[\u0000-\u001f\u007f\/\\]/g,'_').slice(0,160);
  return {blob:new Blob([buf],{type:'application/pdf'}),name:/\.pdf$/i.test(filename)?filename:filename+'.pdf',digest};
 }
 function validManual(f){return idOK(f?.id)&&f.appProperties?.layout===manualMarker&&hashOK(f.appProperties.digest)&&Number(f.size)>4&&Number(f.size)<=maxManual&&typeof f.name==='string';}
 async function listManual(config){
  const p={spaces:'appDataFolder',q:"trashed = false and appProperties has { key='layout' and value='"+manualMarker+"' }",orderBy:'createdTime desc',pageSize:'100',fields:'nextPageToken,files('+fields+')'};
  const data=await request(config,host+'/drive/v3/files?'+query(p));
  if(!Array.isArray(data.files))throw Error('Driveの原本一覧を取得できません。');
  return data.files.filter(validManual);
 }
 async function addManual(config,manual){
  const v=await prepareManual(manual.blob,manual.name);
  const boundary='hw_pdf_'+crypto.randomUUID();
  const metadata={name:v.name,parents:['appDataFolder'],mimeType:'application/pdf',appProperties:{layout:manualMarker,digest:v.digest}};
  const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: application/pdf\r\n\r\n',v.blob,'\r\n--'+boundary+'--\r\n']);
  return request(config,host+'/upload/drive/v3/files?'+query({uploadType:'multipart',fields}),{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
 }
 async function getManual(config,f){
  if(!validManual(f))throw Error('このPDF原本は取得できません。');
  const res=await call(config,host+'/drive/v3/files/'+encodeURIComponent(f.id)+'?alt=media');
  if(Number(res.headers.get('Content-Length'))>maxManual||!res.body)throw Error('PDF原本が大きすぎます。');
  const reader=res.body.getReader(),parts=[];let len=0;
  try{while(true){const r=await reader.read();if(r.done)break;len+=r.value.length;if(len>maxManual)throw Error('PDF原本が大きすぎます。');parts.push(r.value);}}
  catch(e){await reader.cancel().catch(()=>{});throw e;}
  const v=await prepareManual(new Blob(parts,{type:'application/pdf'}),f.name);
  if(v.digest!==f.appProperties.digest)throw Error('PDF原本が一致しないため保存しませんでした。');
  return v;
 }

 const hearingMarker='hw-field-hearing-stg-1',maxHearing=4*1024*1024,hearingMime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
 async function prepareHearing(blob,name){
  if(!(blob instanceof Blob)||blob.size<4||blob.size>maxHearing)throw Error('4MB以下のヒヤリングExcelを選んでください。');
  const buf=await blob.arrayBuffer(),bytes=new Uint8Array(buf);
  if(![80,75,3,4].every((n,i)=>bytes[i]===n))throw Error('Excel形式の原本ではありません。');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),n=>n.toString(16).padStart(2,'0')).join('');
  const filename=String(name||'ヒヤリングシート.xlsx').replace(/[\u0000-\u001f\u007f\/\\]/g,'_').slice(0,160);
  return{blob:new Blob([buf],{type:hearingMime}),name:/\.xlsx$/i.test(filename)?filename:filename+'.xlsx',digest};
 }
 function validHearing(f){return idOK(f?.id)&&f.appProperties?.layout===hearingMarker&&hashOK(f.appProperties.digest)&&Number(f.size)>3&&Number(f.size)<=maxHearing&&typeof f.name==='string';}
 async function listHearing(config){
  const p={spaces:'appDataFolder',q:"trashed = false and appProperties has { key='layout' and value='"+hearingMarker+"' }",orderBy:'createdTime desc',pageSize:'100',fields:'nextPageToken,files('+fields+')'};
  const data=await request(config,host+'/drive/v3/files?'+query(p));if(!Array.isArray(data.files))throw Error('ヒヤリング控えの一覧を取得できません。');return data.files.filter(validHearing);
 }
 async function addHearing(config,hearing){
  const v=await prepareHearing(hearing.blob,hearing.name),boundary='hw_hearing_'+crypto.randomUUID();
  const metadata={name:v.name,parents:['appDataFolder'],mimeType:hearingMime,appProperties:{layout:hearingMarker,digest:v.digest}};
  const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: '+hearingMime+'\r\n\r\n',v.blob,'\r\n--'+boundary+'--\r\n']);
  return request(config,host+'/upload/drive/v3/files?'+query({uploadType:'multipart',fields}),{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
 }
 async function getHearing(config,f){
  if(!validHearing(f))throw Error('このヒヤリング控えは取得できません。');
  const res=await call(config,host+'/drive/v3/files/'+encodeURIComponent(f.id)+'?alt=media');if(Number(res.headers.get('Content-Length'))>maxHearing||!res.body)throw Error('ヒヤリング控えが大きすぎます。');
  const reader=res.body.getReader(),parts=[];let len=0;
  try{while(true){const r=await reader.read();if(r.done)break;len+=r.value.length;if(len>maxHearing)throw Error('ヒヤリング控えが大きすぎます。');parts.push(r.value)}}catch(e){await reader.cancel().catch(()=>{});throw e}
  const v=await prepareHearing(new Blob(parts,{type:hearingMime}),f.name);
  if(v.digest!==f.appProperties.digest)throw Error('ヒヤリング控えが一致しないため保存しませんでした。');return v;
 }

 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
 const query=(p)=>new URLSearchParams(p).toString();
 const authError=()=>Object.assign(Error('Googleとの接続が切れました。もう一度つないでください。'),{needsLogin:true});
 let loader;
 function prepare(){
  if(window.google?.accounts?.oauth2)return Promise.resolve();
  if(!loader)loader=new Promise((resolve,reject)=>{
   const el=document.createElement('script');el.src='https://accounts.google.com/gsi/client';el.async=true;el.referrerPolicy='origin';
   const done=setTimeout(()=>{el.remove();reject(Error('Googleの接続画面を読み込めませんでした。'));},12000);
   el.onload=()=>{clearTimeout(done);window.google?.accounts?.oauth2?resolve():reject(Error('Googleの接続画面を読み込めませんでした。'))};
   el.onerror=()=>{clearTimeout(done);el.remove();reject(Error('Googleの接続画面を読み込めませんでした。'))};
   document.head.append(el);
  }).catch(e=>{loader=null;throw e});
  return loader;
 }
 function authorize(client){
  if(!clientOK(client))return Promise.reject(Error('現調図専用のGoogleクライアントIDを入力してください。'));
  const gis=window.google?.accounts?.oauth2;
  if(!gis)return Promise.reject(Error('接続画面を準備中です。少し待って押してください。'));
  return new Promise((resolve,reject)=>{
   const fail=()=>reject(Error('Googleに接続できませんでした。アカウント選択と権限を確認してください。'));
   const ctl=gis.initTokenClient({client_id:client,scope,include_granted_scopes:false,callback:async result=>{
    if(result.error||!result.access_token||!gis.hasGrantedAllScopes(result,driveScope)){fail();return}
    const cfg={token:result.access_token,until:Date.now()+(Number(result.expires_in)||3600)*1000-30000};
    try{
     const profile=await request(cfg,'https://openidconnect.googleapis.com/v1/userinfo');
     if(typeof profile.email!=='string'||!profile.email_verified)throw Error('Googleアカウントを特定できませんでした。');
     resolve({...cfg,email:profile.email});
    }catch(e){reject(e)}
   },error_callback:fail});
   ctl.requestAccessToken({prompt:'select_account'});
  });
 }
 async function call(config,url,options){
  if(!config?.token||Date.now()>=config.until)throw authError();
  const headers=new Headers(options?.headers||{});headers.set('Authorization','Bearer '+config.token);
  let response;
  try{response=await fetch(url,{...options,headers,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'});}
  catch(e){throw Error('Driveに接続できません。端末の下書きはそのままです。');}
  if(response.status===401)throw authError();
  if(response.status===403)throw Error('Driveへのアクセスが許可されていません。Googleの接続設定を確認してください。');
  if(!response.ok)throw Error('Driveで処理できませんでした（'+response.status+'）。端末の下書きはそのままです。');
  return response;
 }
 async function request(config,url,options){return (await call(config,url,options)).json()}
 function validFile(f){
  const a=f?.appProperties;
  return idOK(f?.id)&&a?.layout===marker&&hashOK(a?.project)&&hashOK(a?.digest)&&typeof a?.label==='string'&&Number(f.size)>0&&Number(f.size)<=maxBytes;
 }
 function trimLabel(s){
  let o='';for(const c of String(s||'無題の現場').replace(/[\u0000-\u001f\u007f]/g,' ')){if(enc.encode(o+c).length>84)break;o+=c;}return o||'無題の現場';
 }
 async function list(config){
  const files=[];let pageToken, hasMore=false;const seen=new Set();
  do{
   const p={spaces:'appDataFolder',q:"trashed = false and appProperties has { key='layout' and value='"+marker+"' }",orderBy:'createdTime desc',pageSize:'100',fields:'nextPageToken,files('+fields+')'};
   if(pageToken)p.pageToken=pageToken;
   const data=await request(config,host+'/drive/v3/files?'+query(p));
   if(!Array.isArray(data.files))throw Error('Driveの一覧を確認できませんでした。');
   files.push(...data.files.filter(validFile));
   pageToken=data.nextPageToken;
   if(pageToken&&seen.has(pageToken))throw Error('Driveの一覧が重複しています。');
   if(pageToken)seen.add(pageToken);hasMore=!!pageToken||files.length>maxFiles;
  }while(pageToken&&files.length<maxFiles&&seen.size<4);
  return {files:files.slice(0,maxFiles),atLimit:hasMore||files.length>=maxFiles};
 }
 function scrub(pkg){
  const copy=JSON.parse(JSON.stringify(pkg));
  if(!copy?.drawing||!Array.isArray(copy.drawing.objects)||!copy.meta?.id)throw Error('保存できる下書きがありません。');
  if(copy.drawing.objects.some(x=>!imageOK(x.img))||!imageOK(copy.drawing.sketch?.src))throw Error('同期できる図面画像はPNG・JPEG・WebP・GIFです。別形式の写真は書き直す前にバックアップしてください。');
  if(copy.meta.hwSurvey06){
   const f=copy.meta.hwSurvey06;
   if(Array.isArray(f)||typeof f!=='object'||Object.entries(f).length>80||Object.entries(f).some(([k,v])=>!/^[A-Z]{1,2}\d{1,2}$/.test(k)||typeof v!=='string'||v.length>150))throw Error('調査票に未対応のデータがあります。');
  }
  copy.status='draft';delete copy.savedAt;delete copy.meta.lastExplicitSave;
  copy.drawing.projectMeta=copy.meta;
  return copy;
 }
 async function prepareDraft(pkg){
  const clean=scrub(pkg), body=JSON.stringify(clean);
  if(enc.encode(body).length>maxBytes)throw Error('この下書きは10MBを超えます。写真を減らすか、端末間でバックアップを受け渡してください。');
  const project=await hash(String(clean.meta.id)),digest=await hash(body);
  return{body,project,digest,label:trimLabel(clean.meta.name)};
 }
 async function add(config,draft){
  const boundary='hw_'+crypto.randomUUID();
  const metadata={name:'hw-field-draft.json',parents:['appDataFolder'],mimeType:'application/json',appProperties:{layout:marker,project:draft.project,digest:draft.digest,label:draft.label}};
  const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n',draft.body,'\r\n--'+boundary+'--\r\n']);
  return request(config,host+'/upload/drive/v3/files?'+query({uploadType:'multipart',fields}),{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
 }
 async function get(config,file){
  if(!validFile(file))throw Error('この控えは開けません。');
  const res=await call(config,host+'/drive/v3/files/'+encodeURIComponent(file.id)+'?alt=media');
  if(Number(res.headers.get('Content-Length'))>maxBytes||!res.body)throw Error('Driveの控えが大きすぎます。');
  const reader=res.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true}), parts=[];
  let len=0;
  try{while(true){const x=await reader.read();if(x.done)break;len+=x.value.length;
   if(len>maxBytes)throw Error('Driveの控えが大きすぎます。');parts.push(decoder.decode(x.value,{stream:true}));}
   parts.push(decoder.decode());
  }catch(e){await reader.cancel().catch(()=>{});throw e}
  const raw=parts.join('');
  if(await hash(raw)!==file.appProperties.digest)throw Error('Driveの控えが一致しないため、現在の図面は変更しませんでした。');
  const pkg=scrub(JSON.parse(raw));
  if(await hash(String(pkg.meta.id))!==file.appProperties.project)throw Error('図面の識別情報が一致しません。');
  return pkg;
 }
 return{prepare,authorize,clientOK,list,prepareDraft,add,get,prepareManual,listManual,addManual,getManual,prepareHearing,listHearing,addHearing,getHearing};
})();
