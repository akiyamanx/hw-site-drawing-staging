const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.env.HW_SYNC_TEST_URL||'http://127.0.0.1:18738';
const records=[];
const logs=[];
const savedId='12345678-hwstagefixture.apps.googleusercontent.com';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
 async function device(size){
  const ctx=await browser.newContext({viewport:size,isMobile:true,hasTouch:true});
  await ctx.addInitScript(()=>{const t=setInterval(()=>{if(window.__cocomiOpening){window.__cocomiOpening.skip();clearInterval(t)}},50)});
  await ctx.route('https://accounts.google.com/gsi/client',r=>r.fulfill({contentType:'text/javascript',body:`window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:(c)=>({requestAccessToken:()=>c.callback({access_token:'test-only-token',expires_in:3600})})}}};`}));
  await ctx.route('https://openidconnect.googleapis.com/v1/userinfo',r=>r.fulfill({json:{email:'sync-test@example.invalid',email_verified:true},headers:{'access-control-allow-origin':'*'}}));
  await ctx.route('https://www.googleapis.com/**',async r=>{
   const req=r.request(),u=new URL(req.url()),method=req.method();logs.push([method,u.pathname,u.searchParams.get('spaces')]);
   const cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
   if(method==='OPTIONS')return r.fulfill({status:204,headers:cors});
   assert.equal(req.headers().authorization,'Bearer test-only-token');
   if(method==='POST'){
    assert.equal(u.pathname,'/upload/drive/v3/files');
    const content=req.postDataBuffer().toString();const boundary=req.headers()['content-type'].split('boundary=')[1];
    const parts=content.split('--'+boundary);
    const meta=JSON.parse(parts[1].split('\r\n\r\n')[1].trim()),body=parts[2].split('\r\n\r\n')[1].trim();
    assert.deepEqual(meta.parents,['appDataFolder']);
    const id='saved_'+(records.length+1),appProperties=meta.appProperties,size=Buffer.byteLength(body),createdTime=new Date(Date.UTC(2026,11,19,3,15+records.length)).toISOString();
    const file={id,appProperties,size,createdTime};records.unshift({file,body});
    return r.fulfill({json:file,headers:cors});
   }
   assert.equal(method,'GET');
   if(u.searchParams.get('alt')==='media'){
    const rec=records.find(x=>x.file.id===u.pathname.split('/').at(-1));
    return r.fulfill({body:rec.body,contentType:'application/json',headers:cors});
   }
   assert.equal(u.searchParams.get('spaces'),'appDataFolder');
   return r.fulfill({json:{files:records.map(x=>x.file)},headers:cors});
  });
  const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>console.error(e.message));
  await p.goto(root+'/hw-site-drawing-staging/');
  return p;
 }
 async function editorSync(p){
  await p.locator('#projectMenu').evaluate(x=>x.open=true);
  await p.locator('#openHwSync').click();
 }
 async function authorize(p){
  await p.locator('#hwSyncSetup').evaluate(x=>x.open=true);
  await p.locator('#hwSyncClient').fill(savedId);
  await p.locator('#hwSyncConnect').click();
  await p.getByText('接続先：sync-test@example.invalid').waitFor();
 }
 try{
  const phone=await device({width:393,height:852});
  const tablet=await device({width:768,height:1024});
  await phone.locator('#homeNew').click();
  await phone.locator('#projectMenu').evaluate(x=>x.open=true);
  await phone.locator('#projectName').fill('架空の同じ工事');
  await phone.locator('#openSurvey').click();
  await phone.locator('#survey_N20').fill('0');
  await phone.locator('#surveyClose').click();
  await phone.locator('#surveyDialog').waitFor({state:'hidden'});
  await editorSync(phone);
  await authorize(phone);
  assert.equal(records.length,0);
  await phone.locator('#hwSyncPush').click();
  await phone.locator('#hwSyncStatus').getByText('Driveに保存しました', {exact:false}).waitFor();
  const first=JSON.parse(records[0].body);
  assert.equal(first.meta.hwSurvey06.N20,'0');assert.equal(records.length,1);
  assert.doesNotMatch(records[0].body,/test-only-token|survey:reference-layout/);
  await phone.locator('#hwSyncPush').click();
  await phone.getByText('同じ内容がすでにDriveにあります').waitFor();
  assert.equal(records.length,1);
  await tablet.locator('#homeHwSync').click();await authorize(tablet);
  await tablet.locator('#hwSyncList').click();
  await tablet.getByRole('button',{name:'この版を開く'}).click();
  await tablet.locator('#hwSync').waitFor({state:'hidden'});
  await tablet.locator('#projectMenu').evaluate(x=>x.open=true);
  await tablet.locator('#openSurvey').click();
  assert.equal(await tablet.locator('#survey_N20').inputValue(),'0');
  await tablet.locator('#survey_N20').fill('18.4');
  await tablet.locator('#surveyClose').click();
  await editorSync(tablet);
  tablet.once('dialog',d=>d.accept());
  await tablet.locator('#hwSyncPush').click();
  await tablet.getByText('Driveに保存しました').waitFor();
  await phone.locator('#hwSyncClose').click();
  await phone.locator('#projectMenu').evaluate(x=>x.open=true);
  await phone.locator('#openSurvey').click();
  await phone.locator('#survey_N20').fill('20.3');
  await phone.locator('#surveyClose').click();
  await editorSync(phone);
  phone.once('dialog',d=>d.accept());
  await phone.locator('#hwSyncPush').click();
  await phone.getByText('Driveに保存しました').waitFor();
  assert.deepEqual(records.map(x=>JSON.parse(x.body).meta.hwSurvey06.N20),['20.3','18.4','0']);
  assert.equal(new Set(records.map(x=>x.file.appProperties.project)).size,1);
  assert.equal(logs.filter(x=>x[0]==='DELETE'||x[0]==='PATCH').length,0);
  assert.doesNotMatch(await phone.evaluate(()=>JSON.stringify(localStorage)),/test-only-token/);
  await phone.goto(root+'/hw-site-drawing/');
  assert.equal(await phone.locator('#homeHwSync').isVisible(),false);
  console.log('PASS: mocked Drive in two device profiles, zero preserved, duplicate skipped, three intact versions, no token persistence or production control');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
