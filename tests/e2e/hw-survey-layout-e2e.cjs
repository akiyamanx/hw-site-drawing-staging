const assert=require('node:assert/strict');
const { chromium }=require('playwright');
const root=process.env.HW_SURVEY_TEST_URL||'http://127.0.0.1:18737';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgaAgAAAFUANHPeLpjAAAAAElFTkSuQmCC','base64');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  const page=await ctx.newPage();page.setDefaultTimeout(7000);
  await page.addInitScript(()=>{const t=setInterval(()=>{if(window.__cocomiOpening){window.__cocomiOpening.skip();clearInterval(t)}},50)});
  const url=root+'/hw-site-drawing-staging/';
  const open=async()=>{
   await page.locator('#openSurvey').evaluate(x=>x.closest('details').open=true);
   await page.locator('#openSurvey').click();
   await page.getByRole('button',{name:'書式の見本を見る'}).click();
  };
  await page.goto(url);
  await page.locator('#homeNew').click();
  await open();
  await page.getByText('初回だけ、保存した見本').waitFor();
  await page.locator('#surveyLayoutFile').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
  await page.getByText('ExcelやPDFではなく').waitFor();
  await page.locator('#surveyLayoutFile').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:png});
  await page.getByText('この端末に保存しました').waitFor();
  await page.waitForFunction(()=>document.querySelector('#surveyLayoutImage').naturalWidth===1);
  await page.getByRole('button',{name:'見本を拡大'}).click();
  assert.equal(await page.locator('#surveyLayoutZoom').textContent(),'150%');
  assert.equal(await page.locator('#surveyLayoutImage').evaluate(i=>i.style.width),'150%');
  await page.locator('#surveyLayoutClose').click();
  await page.locator('#survey_E11').fill('テスト会社');
  await page.locator('#surveyClose').click();
  await page.locator('#surveyDialog').waitFor({state:'hidden'});
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload();
  await page.locator('#homeContinue').click();
  await ctx.setOffline(true);
  await open();
  await page.getByText('提出用Excelには入りません').waitFor();
  await page.waitForFunction(()=>document.querySelector('#surveyLayoutImage').naturalWidth===1);
  assert.equal(await page.locator('#surveyLayoutZoom').textContent(),'100%');
  await page.locator('#surveyLayoutClose').click();
  assert.equal(await page.locator('#survey_E11').inputValue(),'テスト会社');
  await ctx.setOffline(false);
  await page.goto(root+'/hw-site-drawing/');
  assert.equal(await page.locator('#openSurvey').isVisible(),false);
  console.log('PASS: staging mobile popup, invalid file rejected, zoom, local-only reopen offline, draft preserved');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
