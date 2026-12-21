const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const original=process.env.HEARING_MASTER,output=process.env.HEARING_OUTPUT;if(!original||!output)throw Error('Private master/output paths required');
const root=process.env.HW_HEARING_TEST_URL||'http://127.0.0.1:18738';
const records=[],token='test-only-token',cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});try{
 async function device(w,h){
  const context=await b.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,acceptDownloads:true});await context.addInitScript(()=>{const t=setInterval(()=>{if(window.__cocomiOpening){window.__cocomiOpening.skip();clearInterval(t)}},50)});
  await context.route('https://accounts.google.com/gsi/client',r=>r.fulfill({contentType:'text/javascript',body:`window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:(c)=>({requestAccessToken:()=>c.callback({access_token:'test-only-token',expires_in:3600})})}}};`}));
  await context.route('https://openidconnect.googleapis.com/v1/userinfo',r=>r.fulfill({json:{email:'test@example.invalid',email_verified:true},headers:cors}));
  await context.route('https://www.googleapis.com/**',async r=>{
   const u=new URL(r.request().url()),method=r.request().method();
   if(method==='OPTIONS')return r.fulfill({status:204,headers:cors});
   assert.equal(r.request().headers().authorization,'Bearer '+token);
   if(method==='POST'){
    const buf=r.request().postDataBuffer(),boundary=r.request().headers()['content-type'].split('boundary=')[1];
    const first=buf.indexOf(Buffer.from('\r\n\r\n'))+4,second=buf.indexOf(Buffer.from('\r\n--'+boundary),first),meta=JSON.parse(buf.subarray(first,second));
    const start=buf.indexOf(Buffer.from('\r\n\r\n'),second)+4,end=buf.lastIndexOf(Buffer.from('\r\n--'+boundary));
    const data=buf.subarray(start,end);
    assert.deepEqual(meta.parents,['appDataFolder']);assert.equal(meta.appProperties.layout,'hw-field-hearing-stg-1');
    const f={id:'saved_hearing_'+(records.length+1),name:meta.name,appProperties:meta.appProperties,size:data.length,createdTime:new Date().toISOString()};records.unshift({f,data});return r.fulfill({json:f,headers:cors});
   }
   assert.equal(method,'GET');
   if(u.searchParams.get('alt')==='media'){const rec=records.find(x=>x.f.id===u.pathname.split('/').at(-1));return r.fulfill({body:rec.data,contentType:'application/octet-stream',headers:cors});}
   assert.equal(u.searchParams.get('spaces'),'appDataFolder');return r.fulfill({json:{files:records.map(r=>r.f)},headers:cors});
  });
  const p=await context.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>console.error('pageerror',e.message));await p.goto(root+'/hw-site-drawing-staging/');await p.locator('#homeNew').click();return p;
 }
 const phone=await device(393,852),tablet=await device(768,1024);
 async function hearing(p){await p.locator('#projectMenu').evaluate(x=>x.open=true);await p.locator('#openHearing').click();await p.locator('#hearingDialog').waitFor({state:'visible'});}
 async function sync(p){await p.locator('#projectMenu').evaluate(x=>x.open=true);await p.locator('#openHwSync').click();await p.locator('#hwSyncSetup').evaluate(x=>x.open=true);await p.locator('#hwSyncClient').fill('12345678-syntheticfixture.apps.googleusercontent.com');await p.locator('#hwSyncConnect').click();await p.getByText('接続先：test@example.invalid').waitFor();}
 async function unlock(p,ref,accept=true){
  p.once('dialog',d=>accept?d.accept():d.dismiss());
  await p.locator('#hearing_'+ref+' + .hearing-unlock, .hearing-check-choice:has(#hearing_'+ref+') .hearing-unlock').click();
 }
 await hearing(phone);await phone.locator('#hearingFile').setInputFiles(original);await phone.locator('#hearingStatus').getByText('3店舗タブの原本を登録しました。').waitFor();
 assert.equal(await phone.locator('#hearingTabs button').count(),3);await phone.locator('#hearing_T6').fill('試験・店舗A');
 await phone.locator('#hearing_Q12').fill('12.5');await phone.locator('#hearing_V12').fill('9');
 await unlock(phone,'T7',false);assert.equal(await phone.locator('#hearing_T7').inputValue(),'2026-12-18');assert.equal(await phone.locator('#hearing_T7').getAttribute('readonly'),'');
 await unlock(phone,'T7');await phone.locator('#hearing_T7').fill('2026-12-22');await unlock(phone,'O36');await phone.locator('#hearing_O36').fill('架空試験・提出しない');
 await phone.locator('#hearingTabs button').nth(1).click();assert.equal(await phone.locator('#hearing_T6').inputValue(),'');
 await phone.locator('#hearing_T6').fill('試験・店舗B');await phone.locator('#hearing_T7').fill('2026-12-22');
 await unlock(phone,'Q11');await phone.locator('#hearing_Q11').uncheck();await unlock(phone,'S11');await phone.locator('#hearing_S11').check();
 await phone.locator('#hearing_Q12').fill('15');await phone.locator('#hearing_V12').fill('7');
 await phone.locator('#hearingTabs button').nth(0).click();assert.equal(await phone.locator('#hearing_T6').inputValue(),'試験・店舗A');
 await phone.locator('#hearingClose').click();await phone.locator('#hearingDialog').waitFor({state:'hidden'});
 await phone.reload();await phone.locator('#homeNew').click();await hearing(phone);await phone.locator('#hearingStatus').getByText('保存済みの原本と入力内容を開きました。').waitFor();assert.equal(await phone.locator('#hearing_T6').inputValue(),'試験・店舗A');
 const review=phone.getByRole('checkbox',{name:'店舗に事前記載の内容を確認済み'});await review.check();await phone.locator('#hearing_T6').fill('試験・店舗A修正');assert.equal(await review.isChecked(),false);await phone.locator('#hearing_T6').fill('試験・店舗A');
 await phone.locator('#hearingPreview').click();await phone.locator('#sheetPreview [data-cell=T6]').waitFor();
 assert.equal(await phone.locator('#sheetPreview [data-cell=T6]').textContent(),'試験・店舗A');
 assert.equal(await phone.locator('#sheetPreview [data-cell=O35]').textContent(),'30');
 await phone.locator('#sheetPreviewClose').click();
 const download=phone.waitForEvent('download');phone.once('dialog',d=>d.accept());await phone.locator('#hearingExport').click();await (await download).saveAs(output);
 await phone.locator('#hearingClose').click();await sync(phone);phone.once('dialog',d=>d.accept());await phone.locator('#hwHearingPush').click();await phone.getByText('全店舗のヒヤリング控えをDriveに保存しました。').waitFor();assert.equal(records.length,1);
 await sync(tablet);await tablet.locator('#hwHearingPull').click();await tablet.getByRole('button',{name:'この控えを端末に保存'}).click();await tablet.getByText('全店舗のヒヤリング控えを端末に保存しました。',{exact:false}).waitFor();await tablet.locator('#hwSyncClose').click();await hearing(tablet);
 await tablet.locator('#hearingStatus').getByText('保存済みの原本と入力内容を開きました。').waitFor();assert.equal(await tablet.locator('#hearing_T6').inputValue(),'試験・店舗A');await tablet.locator('#hearingTabs button').nth(1).click();assert.equal(await tablet.locator('#hearing_T6').inputValue(),'試験・店舗B');assert.equal(await tablet.locator('#hearing_S11').isChecked(),true);
 await tablet.locator('#hearingTabs button').nth(2).click();assert.equal(await tablet.locator('#hearing_T6').inputValue(),'');
 if(process.env.HEARING_SCREENSHOT)await tablet.screenshot({path:process.env.HEARING_SCREENSHOT});
 console.log('PASS real original workbook, three store tabs, per-tab local save, export and mock private Drive transfer');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
