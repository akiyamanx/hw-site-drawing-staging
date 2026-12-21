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
    const file={id,appProperties,size,createdTime,name:meta.name};records.unshift({file,body});
    return r.fulfill({json:file,headers:cors});
   }
   assert.equal(method,'GET');
   if(u.searchParams.get('alt')==='media'){
    const rec=records.find(x=>x.file.id===u.pathname.split('/').at(-1));
    return r.fulfill({body:rec.body,contentType:'application/json',headers:cors});
   }
   assert.equal(u.searchParams.get('spaces'),'appDataFolder');
   const q=u.searchParams.get('q')||'';return r.fulfill({json:{files:records.map(x=>x.file).filter(f=>q.includes(f.appProperties.layout))},headers:cors});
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
  const openguide=async p=>{
   await p.locator('#projectMenu').evaluate(x=>x.open=true);
   await p.locator('#openGuide').click();
   await p.locator('#guideDialog').waitFor({state:'visible'});
  };
  const go=async (p,n)=>{await p.locator('#guideNavPanel').evaluate(x=>x.open=true);await p.locator('#guideNav button').nth(n).click();await p.locator('#guideSaveStatus').getByText('端末に保存しました').waitFor();};
  const close=async p=>{await p.locator('#guideClose').click();await p.locator('#guideDialog').waitFor({state:'hidden'});};
  const fixture={schema:'COCOMIFieldGuideReference1',title:'架空の現場基準',minPhotos:15,limits:{meterDiameter:10,tankClear:10,drainSlope:1,drainGap:25,feed:10,pure:10,pump:10,out:10,waste:10},details:Object.fromEntries(require('../../hw-guide.js').steps.flatMap(s=>s[2].map(([id])=>[id,'架空の手順']))),comparison:'架空'};
  await phone.locator('#homeNew').click();
  await openguide(phone);
  assert.match(await phone.locator('#guideKeyPoints').innerText(),/接続先と台数.*洗濯機.*確認する相手.*要確認/s);
  await phone.locator('#guideFile').setInputFiles({name:'synthetic-guide.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
  await phone.locator('#guideReferenceStatus').getByText('架空の現場基準',{exact:false}).waitFor();
  await phone.locator('#guideFile').setInputFiles({name:'invalid-guide.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...fixture,details:{kit:'incomplete'}}))});
  await phone.locator('#guideReferenceStatus').getByText('読み込みできません',{exact:false}).waitFor();
  await phone.locator('#guideCheck_kit').selectOption('done');
  await phone.locator('#guideNote_kit').fill('架空の採水容器を準備');
  await close(phone);
  // Guide-only, no name, no drawing, no survey. Verify local reload & Drive handoff.
  await phone.evaluate(()=>navigator.serviceWorker.ready);
  await phone.context().setOffline(true);await phone.reload();await phone.locator('#homeContinue').click();await openguide(phone);
  assert.equal(await phone.locator('#guideCheck_kit').inputValue(),'done');
  assert.equal(await phone.locator('#guideNote_kit').inputValue(),'架空の採水容器を準備');
  await close(phone);await phone.context().setOffline(false);await editorSync(phone);await authorize(phone);
  await phone.locator('#hwSyncPush').click();await phone.getByText('Driveに保存しました').waitFor();
  assert.equal(records.length,1);
  const first=JSON.parse(records[0].body);
  assert.equal(first.meta.hwGuide.checks.kit,'done');
  assert.equal(first.meta.hwGuide.notes.kit,'架空の採水容器を準備');
  assert.equal(first.meta.hwGuide.ref.title,fixture.title);
  assert.equal(first.meta.hwSurvey06,undefined);
  await tablet.locator('#homeHwSync').click();await authorize(tablet);
  await tablet.locator('#hwSyncList').click();await tablet.getByRole('button',{name:'この版を開く'}).click();
  await tablet.locator('#hwSync').waitFor({state:'hidden'});
  await openguide(tablet);
  assert.equal(await tablet.locator('#guideCheck_kit').inputValue(),'done');
  assert.equal(await tablet.locator('#guideNote_kit').inputValue(),'架空の採水容器を準備');
  assert.match(await tablet.locator('#guideReferenceStatus').innerText(),/架空の現場基準/);
  await tablet.locator('#guide_E11').fill('架空の現場A');
  assert.match(await tablet.locator('#guideCard_contact').innerText(),/駐車場所.*記入例/s);
  const pre={schema:'COCOMIPreselection1',sites:[{preSite:'架空A',preModel:'候補A',required:'24.2',preTds:'100 µS'},{preSite:'架空B',preModel:'候補B',preNote:'必要値不明'}]};
  await tablet.locator('#guidePreselFile').setInputFiles({name:'synthetic-pre.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pre))});
  await tablet.locator('#guidePreselSite').selectOption('0');tablet.once('dialog',d=>d.accept());await tablet.locator('#guidePreselApply').click();
  await tablet.locator('.guide-presel-fields').evaluate(x=>x.open=true);await tablet.locator('#guide_preModel').waitFor();assert.equal(await tablet.locator('#guide_preModel').inputValue(),'候補A');
  assert.equal(await tablet.locator('#guide_required').inputValue(),'24.2');
  await tablet.locator('#guidePreselSite').selectOption('1');tablet.once('dialog',d=>d.accept());await tablet.locator('#guidePreselApply').click();
  assert.equal(await tablet.locator('#guide_required').inputValue(),'');
  await tablet.locator('#guidePreselSite').selectOption('0');tablet.once('dialog',d=>d.accept());await tablet.locator('#guidePreselApply').click();
  await go(tablet,1);
  assert.match(await tablet.locator('#guideKeyPoints').innerText(),/測定値で候補を判定.*10A以上.*0.2 MPa/s);
  assert.equal(await tablet.locator('#guide_N25').inputValue(),'');
  await tablet.locator('#guide_N21').fill('12.6');
  await tablet.locator('#guide_required').fill('24.2');
  assert.match(await tablet.locator('#guideFlowResult').innerText(),/不足/);
  await tablet.locator('#guide_N21').fill('24.8');
  assert.match(await tablet.locator('#guideFlowResult').innerText(),/条件クリア.*0.6 L\/分/s);
  await tablet.locator('#guide_N21').fill('12.6');
  await go(tablet,4);assert.match(await tablet.locator('#guideKeyPoints').innerText(),/基本工事内.*10m以内/s);await tablet.locator('#guide_feedM').fill('10.6');
  assert.match(await tablet.locator('#guideAssess_feed').innerText(),/条件未達.*0.6 m/s);
  await go(tablet,1);
  await tablet.locator('#guideCheck_judge').selectOption('hold');
  await tablet.locator('#guideNote_judge').fill('担当者へ相談');
  await go(tablet,6);await tablet.locator('#guide_photoCount').fill('14');
  await go(tablet,7);
  assert.match(await tablet.locator('#guidePending').innerText(),/撮影枚数|流量不足/);
  await tablet.locator('#guideToSurvey').click();await tablet.locator('#surveyDialog').waitFor({state:'visible'});
  assert.equal(await tablet.locator('#survey_N21').inputValue(),'12.6');
  await tablet.locator('#surveyClose').click();
  await editorSync(tablet);
  tablet.once('dialog',d=>d.accept());
  await tablet.locator('#hwSyncPush').click();await tablet.getByText('Driveに保存しました').waitFor();
  assert.equal(records.length,2);
  assert.equal(JSON.parse(records[0].body).meta.hwSurvey06.N21,'12.6');
  assert.equal(JSON.parse(records[0].body).meta.hwGuide.notes.judge,'担当者へ相談');
  assert.equal(JSON.parse(records[0].body).meta.hwGuide.extra.preSite,'架空A');
  assert.equal(first.meta.hwGuide.checks.judge,undefined);
  // Second site stays distinct; new checklist has no carried-over check statuses.
  await tablet.locator('#hwSyncClose').click();
  await tablet.locator('#projectMenu').evaluate(x=>x.open=true);
  tablet.once('dialog',d=>d.accept());
  await tablet.locator('#newBlank').click();
  await tablet.waitForFunction(()=>document.querySelector('#projectName').value==='');
  await openguide(tablet);
  assert.equal(await tablet.locator('#guideCheck_kit').inputValue(),'');
  assert.equal(await tablet.locator('#guideNote_kit').inputValue(),'');
  assert.equal(await tablet.locator('#guide_preSite').inputValue(),'');
  await tablet.locator('#guide_E11').fill('架空の現場B');
  await tablet.locator('#guideCheck_kit').selectOption('done');await close(tablet);
  await phone.locator('#hwSyncClose').click();
  await editorSync(phone);await phone.locator('#hwSyncList').click();
  await phone.getByRole('button',{name:'この版を開く'}).first().click();
  await phone.locator('#hwSync').waitFor({state:'hidden'});
  await openguide(phone);await go(phone,0);assert.equal(await phone.locator('#guide_preSite').inputValue(),'架空A');await go(phone,1);
  assert.equal(await phone.locator('#guide_N21').inputValue(),'12.6');
  assert.equal(await phone.locator('#guideCheck_judge').inputValue(),'hold');
  assert.equal(await phone.locator('#guideNote_judge').inputValue(),'担当者へ相談');
  const third=await device({width:393,height:852});
  await third.locator('#homeNew').click();await openguide(third);
  await third.locator('#guidePreselFile').setInputFiles({name:'combined.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...pre,reference:fixture}))});
  await third.locator('#guidePreselSite').selectOption('1');third.once('dialog',d=>d.accept());await third.locator('#guidePreselApply').click();
  await third.locator('#guideReferenceStatus').getByText(fixture.title,{exact:false}).waitFor();
  await third.locator('#guideManualOpen').click();
  await third.locator('#guideManualFile').setInputFiles({name:'synthetic-original.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nsynthetic-only\n%%EOF')});
  await third.locator('#guideManualStatus').getByText('端末保存済み',{exact:false}).waitFor();
  assert.equal(await third.locator('#guideManualView').isVisible(),true);
  await third.locator('#guideManualClose').click();await close(third);
  await editorSync(third);await authorize(third);
  third.once('dialog',d=>d.accept());await third.locator('#hwManualPush').click();
  await third.getByText('原本PDFをDriveに保存しました。',{exact:false}).waitFor();
  const manual=records.find(r=>r.file.appProperties.layout==='hw-field-manual-stg-1');assert.equal(manual.body,'%PDF-1.4\nsynthetic-only\n%%EOF');
  await editorSync(tablet);await tablet.locator('#hwManualPull').click();
  await tablet.getByRole('button',{name:'この原本PDFを端末に保存'}).click();await tablet.getByText('原本PDFを端末に保存しました。',{exact:false}).waitFor();
  await tablet.locator('#hwSyncClose').click();await openguide(tablet);await tablet.locator('#guideManualOpen').click();
  await tablet.locator('#guideManualStatus').getByText('synthetic-original.pdf',{exact:false}).waitFor();
  await tablet.context().setOffline(true);assert.equal(await tablet.locator('#guideManualView').isVisible(),true);await tablet.context().setOffline(false);await tablet.locator('#guideManualClose').click();await close(tablet);
  await third.locator('#hwSyncClose').click();await openguide(third);

  assert.equal(await third.locator('#guide_required').inputValue(),'');await close(third);
  const shot=process.env.GUIDE_SCREENSHOT;if(shot)await phone.screenshot({path:shot});
  await close(phone);
  await phone.goto(root+'/hw-site-drawing/');
  assert.equal(await phone.locator('#openGuide').isVisible(),false);
  console.log('PASS guide-only local reload, two-device mock Drive sync, same survey value, reference travels, second site isolation, pending warning, production control hidden');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
