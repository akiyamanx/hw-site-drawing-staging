const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const { resolve,basename }=require('node:path');
const { readFileSync }=require('node:fs');
const root=process.env.HW_SURVEY_TEST_URL||'http://127.0.0.1:18736';
const master=process.env.HW_SURVEY_MASTER;
if(!master)throw Error('Set HW_SURVEY_MASTER to a private Rev.20260418 template kept outside the repository.');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
 try{
 const ctx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,acceptDownloads:true});
 const p=await ctx.newPage();
 p.on('pageerror',e=>console.error('pageerror',e.message));
 p.setDefaultTimeout(5000);
 await p.addInitScript(()=>{const t=setInterval(()=>{if(window.__cocomiOpening){window.__cocomiOpening.skip();clearInterval(t)}},50)});
 await p.goto(root+'/hw-site-drawing-staging/');
 await p.locator('#homeNew').click();
 console.log('new project');
 const open=async()=>{
  await p.locator('#openSurvey').evaluate(x=>x.closest('details').open=true);
  await p.locator('#openSurvey').click();
 };
 await open();
 await p.getByRole('button',{name:'⑥ Excel原本を登録',exact:true}).waitFor();
 assert.equal(await p.locator('#surveyExport').isDisabled(),true);
 await p.locator('#survey_E11').fill('試験 株式会社・青空設備');
 await p.locator('#survey_N19').fill('12.6');
 await p.locator('#survey_N20').fill('0');
 await p.locator('#survey_N27').selectOption('25');
 await p.locator('#survey_N34').evaluate(x=>x.closest('details').open=true);await p.locator('#survey_N34').selectOption('要');
 await p.locator('#surveyTemplate').setInputFiles(master);
 await p.waitForFunction(()=>!document.querySelector('#surveyExport').disabled);
 assert.ok(await p.locator('#surveyStaffList option').count()>0);
 await p.getByRole('button',{name:'記入例（文字）'}).click();
 assert.match(await p.locator('#surveyExample').innerText(),/閲覧のみ/);
 console.log('example');
 assert.equal(await p.locator('#survey_N19').inputValue(),'12.6');
 assert.equal(await p.locator('#survey_N21').inputValue(),'');
 await p.locator('#surveyClose').click();
 await p.locator('#surveyDialog').waitFor({state:'hidden'});
 await p.reload();
 await p.locator('#homeContinue').click();
 console.log('reopened');
 await open();
 await p.waitForFunction(()=>!document.querySelector('#surveyExport').disabled);
 assert.ok((await p.locator('#surveyMasterStatus').innerText()).includes(basename(master)));
 assert.equal(await p.locator('#surveyChoose').innerText(),'⑥ Excel原本を変更');
 assert.equal(await p.locator('#survey_N20').inputValue(),'0');
 assert.equal(await p.locator('#survey_N21').inputValue(),'');
 await p.locator('#surveyLivePreview').click();await p.locator('#sheetPreview [data-cell=N19]').waitFor();
 assert.equal(await p.locator('#sheetPreview [data-cell=N19]').textContent(),'12.6');
 assert.equal(await p.locator('#sheetPreview [data-cell=N20]').textContent(),'0');
 assert.equal(await p.locator('#sheetPreview [data-cell=N21]').getAttribute('data-entry'),'missing');
 await p.locator('#sheetPreviewPlus').click();await p.locator('#sheetPreviewClose').click();
 const [fileChooser]=await Promise.all([p.waitForEvent('filechooser'),p.locator('#surveyChoose').click()]);
 await fileChooser.setFiles({name:'違うファイル.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from('not xlsx')});
 await p.getByText('変更していません。',{exact:false}).waitFor();
 assert.ok((await p.locator('#surveyMasterStatus').innerText()).includes(basename(master)));
 assert.equal(await p.locator('#surveyExport').isDisabled(),false);
 await p.locator('#surveyTemplate').setInputFiles({name:'再登録した原本.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:readFileSync(master)});
 await p.getByText('使用中：再登録した原本.xlsx',{exact:false}).waitFor();
 await p.locator('#surveyClose').click();
 await p.reload();
 await p.locator('#homeContinue').click();
 await open();
 await p.getByText('使用中：再登録した原本.xlsx',{exact:false}).waitFor();
 assert.equal(await p.locator('#surveyExport').isDisabled(),false);
 // Test through the visible drawing UI: place a wall. Default editor is empty.
 await p.locator('#surveyClose').click();
 const tool=p.locator('#wallTool');
 await p.locator("#toggleTools").evaluate(x=>x.click());
 await tool.click();
 await p.locator("#toggleTools").evaluate(x=>x.click());
 if(await p.locator(".settingsPane").isVisible())await p.locator("#toggleSettings").evaluate(x=>x.click());
 for(const y of [5,12]){
  const xy=await p.locator('#cv').evaluate((svg,y)=>{const pt=new DOMPoint(8,y).matrixTransform(svg.getScreenCTM());return [pt.x,pt.y]},y);
  await p.touchscreen.tap(...xy);
 }
 console.log('draw:',await p.locator('#status').textContent());
 await open();
 await ctx.setOffline(true);
 await p.locator('#surveyLivePreview').click();await p.locator('#sheetPreview img[alt="現在の設置図"]').waitFor();
 await p.locator('#sheetPreviewClose').click();
 const dl=p.waitForEvent('download',{timeout:12000});
 await p.locator('#surveyExport').click();
 try{const download=await dl;await download.saveAs(resolve(process.env.HW_SURVEY_TEST_OUTPUT||'/tmp/hw-survey-fixture-output.xlsx'));}
 catch(e){throw Error(await p.locator('#surveyStatus').innerText()+' / '+e.message)}
 await ctx.setOffline(false);
 await p.goto(root+'/hw-site-drawing/');
 assert.equal(await p.locator('#openSurvey').isVisible(),false);
 console.log('PASS mobile open, local sheet, read-only example, draft reload, canvas to XLSX, production control hidden');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
