/* Local, workbook-wide hearing editor. Never rebuilds the manufacturer's workbook. */
function installHWHearing({read,write,readPrevious,writePrevious,project,survey}){
 const $=id=>document.getElementById(id),dlg=$('hearingDialog'),content=$('hearingBody'),status=$('hearingStatus'),tabs=$('hearingTabs'),file=$('hearingFile');
 const node=(t,txt,cls)=>{const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
 let master=null,record=null,selected='',busy=false,saveChain=Promise.resolve(true);
 const current=()=>master?.sheets.find(s=>s.name===selected);
 const vals=()=>HWHearing.values(current(),record.edits);
 const visible=()=>dlg.open;
 async function persist(announce=true){
  if(!record)return true;
  const snapshot={...record,edits:JSON.parse(JSON.stringify(record.edits)),reviewed:{...record.reviewed},updatedAt:Date.now()};
  const result=saveChain.catch(()=>false).then(()=>write(snapshot)).then(()=>true).catch(()=>false);saveChain=result;
  const ok=await result;if(announce&&visible())status.textContent=ok?'端末に保存しました。':'端末保存に失敗。閉じずに再試行してください。';return ok;
 }
 function update(ref,value){
  const edit=record.edits[selected]||{};if(String(value)===current().original[ref])delete edit[ref];else edit[ref]=String(value);
  record.edits[selected]=edit;delete record.reviewed[selected];summary();persist();
 }
 function summary(){
  if(!current())return;const r=HWHearing.report(vals()), box=$('hearingCheck');box.replaceChildren();
  for(const l of content.querySelectorAll('.hearing-field')){const ref=l.querySelector('input,textarea')?.id.replace('hearing_','');l.dataset.needed=r.missingRefs.includes(ref)?'yes':'no';}
  for(const ref of ['Q12','V12']){const field=$('hearing_'+ref),wrap=field?.closest('.hearing-field');if(field&&current().original[ref]===''&&wrap?.dataset.locked==='yes'&&r.missingRefs.includes(ref)){wrap.dataset.locked='no';field.readOnly=false;wrap.querySelector('.hearing-unlock')?.remove();}}
  box.append(node('strong',r.missing.length||r.warn.length?'未入力 '+r.missing.length+'／要確認 '+r.warn.length:'入力の空欄なし／時間別の合計一致'));
  if(r.missing.length)box.append(node('p','未入力：'+r.missing.join('、')));
  if(r.warn.length)box.append(node('p','要確認：'+r.warn.join('／')));
  const row=node('label',undefined,'hearing-review'),check=node('input');check.type='checkbox';check.checked=record.reviewed[selected]===true;
  row.append(check,node('span','店舗に事前記載の内容を確認済み'));
  check.addEventListener('change',()=>{if(check.checked)record.reviewed[selected]=true;else delete record.reviewed[selected];persist()});box.append(row);

  for(const [i,s] of r.sums.entries()){const e=$('hearingTotal'+i);if(e){e.textContent=s.total+' / '+(s.max||'未入力');e.dataset.ok=s.ok?'yes':'no';}}
 }
 function protect(i,wrap,ref,label,group=[]){
  const orig=current().original[ref],required=orig===''&&HWHearing.report({...vals(),[ref]:''}).missingRefs.includes(ref);
  if(orig===''&&required)return;
  if(i.type==='checkbox')i.disabled=true;else i.readOnly=true;
  wrap.dataset.locked='yes';
  const button=node('button','🔒 編集','hearing-unlock');button.type='button';button.setAttribute('aria-label',(label||ref)+'の編集を許可');
  const unlock=()=>{
   if(busy||wrap.dataset.locked!=='yes')return;
   const value=i.type==='checkbox'?(i.checked?'チェックあり':'チェックなし'):(i.value||'空欄');
   if(!confirm('「'+selected+'」の '+(label||ref)+' を編集しますか？\n現在：'+value+'\n店舗から変更の指示があった場合だけ編集してください。'+(group.length?'\nこの選択を切り替えると同じグループのチェックも変わります。':'')))return;
   wrap.dataset.locked='no';i.disabled=false;i.readOnly=false;button.remove();if(i.type!=='checkbox')i.focus({preventScroll:true});
  };
  button.addEventListener('click',unlock);if(i.type!=='checkbox')i.addEventListener('click',unlock);
  wrap.append(button);
 }
 function input(ref,label,css=''){
  const l=node('div',undefined,'hearing-field '+css),type=HWHearing.types[ref],v=vals()[ref]??'';
  const i=node(type==='memo'?'textarea':'input');i.id='hearing_'+ref;i.autocomplete='off';i.spellcheck=false;
  if(type==='date'||type==='time')i.type=type;
  if(type==='integer'||type==='number')i.inputMode=type==='integer'?'numeric':'decimal';
  else if(type==='water'||type==='count')i.inputMode='text';
  else if(type==='wellDepth'||type==='wellYears'){i.inputMode='text';i.placeholder='数値 または 不明';}
  if(label)l.append(node('span',label,'hearing-field-caption'));i.value=v;i.setAttribute('aria-label',label||ref);i.maxLength=type==='memo'?300:100;i.addEventListener('input',()=>{if(l.dataset.locked!=='yes')update(ref,i.value)});l.append(i);protect(i,l,ref,label);return l;
 }
 function checkbox(ref,label,exclusive=[]){
  const l=node('div',undefined,'hearing-check-choice'),i=node('input');i.type='checkbox';i.id='hearing_'+ref;i.setAttribute('aria-label',label);i.checked=vals()[ref]==='1';l.append(i,node('span',label));protect(i,l,ref,label,exclusive);
  i.addEventListener('change',()=>{if(l.dataset.locked==='yes')return;const edit=record.edits[selected]||{};if(i.checked)for(const other of exclusive){if(other===ref)continue;edit[other]='0';const e=$('hearing_'+other);if(e)e.checked=false;}record.edits[selected]=edit;update(ref,i.checked?'1':'0');});
  return l;
 }
 function group(title,desc){
  const s=node('section',undefined,'hearing-card');s.append(node('h3',title));if(desc)s.append(node('p',desc,'hearing-help'));return s;
 }
 function grid(items){const x=node('div',undefined,'hearing-grid');x.append(...items);return x}
 function render(){
  tabs.replaceChildren();content.replaceChildren();$('hearingCheck').replaceChildren();
  $('hearingPreview').disabled=!master||busy;$('hearingExport').disabled=!master||busy;$('hearingApplySurvey').disabled=!master||!current()||HWHearing.matchingTab(project(),master.sheets)!==selected||busy;
  if(!master){content.append(node('p','最初にメーカーのヒヤリングシートExcel原本を選んでください。'));return;}
  for(const s of master.sheets){const b=node('button',s.name);b.type='button';b.setAttribute('aria-pressed',String(s.name===selected));b.addEventListener('click',()=>{selected=s.name;render();dlg.scrollTop=0});tabs.append(b);}
  if(!current())return;
  const title=node('h3','入力中：'+selected);content.append(title);
  const base=group('基本情報','原本に既に入っている値も表示します。店舗に確認し、違うところだけ修正してください。');base.append(grid([input('F6','貴社名'),input('F7','店舗名（タブ名は変更しません）'),input('T6','ご担当者名'),input('T7','ご記入日'),input('O10','月間営業日数（日/月）')]));content.append(base);
  const water=group('原水と洗車設備','原水は該当するものを選択。井戸水の場合は深さ・年数も記録。');
  water.append(grid([checkbox('Q11','水道水'),checkbox('S11','井戸水'),checkbox('U11','雨水'),checkbox('W11','工業用水'),input('Q12','井戸深さ（m）'),input('V12','井戸使用年数（年）')]));
  water.append(node('h4','洗車方法'),grid([checkbox('Q13','洗車機',['Q13','Q14','Q15']),checkbox('Q14','手洗い',['Q13','Q14','Q15']),checkbox('Q15','両方',['Q13','Q14','Q15'])]));
  water.append(node('h4','高圧洗浄機'),grid([checkbox('V13','有',['V13','V14']),checkbox('V14','無',['V13','V14'])]));content.append(water);
  const usage=group('使用水量と洗車台数','原本の最大/日は実際の最大台数×1.2以上が目安。既存の試算値を店舗に確認。不使用は「－」、不明は「不明」。');
  for(const [i,name] of HWHearing.categories.entries()){
   const c=HWHearing.dayCols[i],sub=node('div',undefined,'hearing-usage');sub.append(node('strong',name),grid([input(c+17,'平均使用水量 L/回'),input(c+18,'最大/日'),input(c+19,'平均/日')]));usage.append(sub);
  }
  usage.append(node('h4','営業時間'),grid([input('P20','開始'),input('U20','終了')]),node('p','24時間営業は両方 0:00。現調票の「作業開始可能時刻」とは別の項目です。','hearing-help'));content.append(usage);
  const hourly=group('時間別の台数内訳','1時間ごとの最大台数を確認し、上の最大/日と合計を揃えます。原本の空欄は空欄のまま、数字を勝手に追加しません。');
  const details=node('details');details.append(node('summary','24時間分の内訳を開く'));
  const wrap=node('div',undefined,'hearing-table-wrap'),table=node('table'),head=node('thead'),hr=node('tr');hr.append(node('th','時刻'));HWHearing.categories.forEach(n=>hr.append(node('th',n)));head.append(hr);table.append(head);
  const body=node('tbody');for(let h=0;h<24;h++){const tr=node('tr');tr.append(node('th',String(h).padStart(2,'0')+':00'));for(let i=0;i<5;i++){const ref=HWHearing.hourRef(h,i),td=node('td'),box=input(ref,String(h).padStart(2,'0')+'時 '+HWHearing.categories[i]);box.classList.add('hearing-hour-field');box.querySelector('input').setAttribute('aria-label',String(h).padStart(2,'0')+'時 '+HWHearing.categories[i]);td.append(box);tr.append(td);}body.append(tr)}
  const tr=node('tr');tr.append(node('th','合計/最大'));for(let i=0;i<5;i++){const td=node('td');td.id='hearingTotal'+i;tr.append(td)}body.append(tr);table.append(body);wrap.append(table);details.append(wrap);hourly.append(details);content.append(hourly);
  const notes=group('特記事項','必要なことだけ記録。');notes.append(input('O36','特記事項等'));content.append(notes);summary();
 }
 async function load(r){
  const f=new File([r.blob],r.name,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const m=await HWHearing.open(f);
  record={name:r.name,blob:r.blob,edits:r.edits||{},reviewed:r.reviewed||{},updatedAt:r.updatedAt||Date.now()};master=m;
  selected=HWHearing.matchingTab(project(),master.sheets)||master.sheets[0].name;render();
 }
 async function show(){
  if(busy)return;dlg.showModal();busy=true;status.textContent='端末のヒヤリングシートを確認中…';
  try{$('hearingRestore').hidden=!(await readPrevious())?.blob;const r=await read();if(r?.blob){await load(r);status.textContent='保存済みの原本と入力内容を開きました。';}else{master=null;record=null;render();status.textContent='原本はまだ登録されていません。';}}
  catch(e){master=null;record=null;render();status.textContent=e.message;}
  finally{busy=false;render();}
 }
 for(const id of ['guideHearingOpen','openHearing'])$(id).addEventListener('click',show);
 $('hearingChoose').addEventListener('click',()=>file.click());
 file.addEventListener('change',async()=>{
  const f=file.files?.[0];file.value='';if(!f||busy)return;busy=true;$('hearingChoose').disabled=true;
  try{const m=await HWHearing.open(f);if(record&&!confirm('現在のヒヤリングシートを別の原本に切り替えますか？ 先に現在のExcel出力・同期を済ませてください。'))return;
   await saveChain;if(record)await writePrevious(record);$('hearingRestore').hidden=!record;master=m;record={name:f.name,blob:f,edits:{},reviewed:{},updatedAt:Date.now()};selected=HWHearing.matchingTab(project(),m.sheets)||m.sheets[0].name;render();
   if(!await persist(false))throw Error('原本を端末に保存できません。');status.textContent=m.sheets.length+'店舗タブの原本を登録しました。';
  }catch(e){status.textContent='登録できません：'+e.message}finally{busy=false;$('hearingChoose').disabled=false;render();}
 });
 $('hearingRestore').addEventListener('click',async()=>{
  if(busy||!confirm('直前のヒヤリング控えに切り替えますか？ 現在の控えと入れ替えます。'))return;
  busy=true;try{await saveChain;const former=await read(),prev=await readPrevious();if(!prev?.blob)throw Error('直前の控えがありません。');await load(prev);if(!await persist(false))throw Error('保存できませんでした。');if(former)await writePrevious(former);status.textContent='直前の控えを開きました。';}
  catch(e){status.textContent=e.message;}finally{busy=false;render();}
 });
 $('hearingApplySurvey').addEventListener('click',async()=>{
  if(!current()||HWHearing.matchingTab(project(),master.sheets)!==selected)return;
  const proposed=HWHearing.fromSurvey(survey()),labels={T6:'担当者',T7:'記入日',Q12:'井戸深さ',V12:'井戸使用年数',Q11:'水道水',S11:'井戸水',U11:'雨水',W11:'工業用水'};
  if(!Object.keys(proposed).length){status.textContent='現調票に反映できる値がありません。';return;}
  if(!confirm('「'+selected+'」に現調票から次の値を反映します。現場で確認した値ですか？\n'+Object.entries(proposed).map(([k,v])=>labels[k]+'：'+(['Q11','S11','U11','W11'].includes(k)?v==='1'?'有':'無':v)).join('\n')))return;
  record.edits[selected]={...record.edits[selected],...proposed};delete record.reviewed[selected];render();await persist();
 });
 async function leave(){if(busy)return;if(await persist(false))dlg.close();else status.textContent='保存できませんでした。再試行してください。'}
 $('hearingClose').addEventListener('click',leave);dlg.addEventListener('cancel',e=>{e.preventDefault();leave()});
 $('hearingPreview').addEventListener('click',()=>{if(!busy&&current())HWSheetPreview.render(HWHearing.preview(master,current(),record.edits))});
 $('hearingExport').addEventListener('click',async()=>{
  if(busy||!master)return;
  const remaining=master.sheets.map(s=>({name:s.name,reviewed:record.reviewed[s.name]===true,...HWHearing.report(HWHearing.values(s,record.edits))})).filter(r=>r.missing.length||r.warn.length||!r.reviewed);
  if(remaining.length&&!confirm('未入力・未確認の店舗があります。\n'+remaining.map(r=>r.name+'：未入力'+r.missing.length+'／要確認'+r.warn.length+(r.reviewed?'':'／店舗確認前')).join('\n')+'\n途中の控えとして書き出しますか？ 提出前に確認してください。'))return;
  busy=true;$('hearingExport').disabled=true;
  try{if(!await persist(false))throw Error('端末保存に失敗しました。');const blob=await HWHearing.make(master,record.edits);const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=record.name.replace(/\.xlsx$/i,'')+(remaining.length?'_記入途中':'_記入済')+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);status.textContent='原本の全店舗タブを含むExcelコピーを書き出しました。Excelで表示と入力内容を確認してからメール添付してください。';}
  catch(e){status.textContent='書き出せません：'+e.message;}finally{busy=false;$('hearingExport').disabled=false}
 });
}
