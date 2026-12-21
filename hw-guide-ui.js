/* Field guide UI. The parent passes only the current draft and its normal save operation. */
function installHWGuide({getMeta,save,queueSave,readRef,writeRef,openSurvey,hasDrawing,setProjectName}) {
  const $=id=>document.getElementById(id), dlg=$('guideDialog');
  const body=$('guideBody'), title=$('guideStepTitle'), notice=$('guideReferenceStatus'), saved=$('guideSaveStatus');
  const progress=$('guideProgress'), counter=$('guideCount'), pending=$('guidePending'), nav=$('guideNav');
  const source=$('guideFile'), next=$('guideNext'), prev=$('guidePrev');
  let state, ref=null, session=0, busy=false, persistError=false;
  const node=(tag,txt,cl)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cl)e.className=cl;return e;};
  const survey=()=>getMeta().hwSurvey06||{};
  const extra=()=>state.extra;
  const ensure=()=>getMeta().hwGuide=state;
  function persist(){ensure();persistError=false;queueSave();saved.textContent='端末への自動保存を予約しました';}
  async function flush(){
    ensure(); if(await save()){saved.textContent='端末に保存しました';persistError=false;return true;}
    saved.textContent='保存に失敗しました。入力を控えて再試行してください。';persistError=true;return false;
  }
  const statusLabel={done:'確認済',na:'対象外',hold:'要確認','':'未確認'};
  const photoMessage=()=>ref?'写真の基準：'+ref.minPhotos+'枚以上（撮った実数を記録）':'写真の必要枚数は原本で確認してください';
  const sourceMessage=()=>{notice.textContent=ref?'📘 現場基準：'+ref.title:'⚠ 現場基準未読込（ファイルを選択）';$('guideRefPanel').open=!ref;};
  function renderSummary(){
    const p=HWGuide.progress(state);progress.max=p.total;progress.value=p.done;
    counter.textContent=p.done+' / '+p.total+' 確認済・理由付対象外';
    [...nav.children].forEach((b,i)=>{
      const v=HWGuide.progress(state,HWGuide.steps[i][2]);b.textContent=(i+1)+' '+HWGuide.steps[i][1]+' '+v.done+'/'+v.total;
      b.setAttribute('aria-current',i===state.step?'step':'false');
    });
    const remain=HWGuide.summary(state,survey(),ref);
    pending.replaceChildren();
    if(state.step===HWGuide.steps.length-1){
      pending.append(node('h3',remain.length?'残っている確認 '+remain.length+' 件':'チェック項目の確認済み'));
      if(remain.length){
        const ul=node('ul');remain.forEach(v=>ul.append(node('li',v)));pending.append(ul);
      } else pending.append(node('p','提出や施工の承認ではありません。原本・写真・責任者確認を最後に照合してください。'));
    }
    const box=body.querySelector('#guideAssessmentList');
    if(box){
      const key=HWGuide.steps[state.step][0];
      const data=HWGuide.assessments(state,survey(),ref,key==='finish'?null:key);
      box.replaceChildren();
      for(const r of data){
        const d=node('div',undefined,'guide-assessment');d.dataset.result=r.state;
        if(r.id==='flow')d.id='guideFlowResult';
        const mark={clear:'✅ 条件クリア',over:'⚠ 条件未達・要確認',unknown:'❔ 判定待ち',na:'― 対象外'}[r.state];
        d.append(node('strong',r.label+'　'+mark),node('p',r.message));
        box.append(d);
      }
    }
  }
  function inputField(id,label,type,kind='extra'){
    const l=node('label',label,'guide-field'),i=node((type==='text'&&kind==='extra'&&/Note$/.test(id))||id==='C46'?'textarea':'input');
    i.id='guide_'+id;i.autocomplete='off';i.spellcheck=false;i.maxLength=kind==='survey'?(id==='C46'?150:100):500;
    if(type==='number'||type==='integer'||!type)i.inputMode=type==='integer'?'numeric':'decimal';
    if(type==='date')i.type='date';
    i.value=(kind==='survey'?survey()[id]:extra()[id])??'';
    i.addEventListener('input',()=>{
      if(kind==='survey'){
        const vals=getMeta().hwSurvey06||{}, old=vals[id];if(i.value.trim())vals[id]=i.value;else delete vals[id];
        if(id==='E11'&&(!getMeta().name||getMeta().name===old)){setProjectName(i.value.trim());$('guideProject').textContent=i.value.trim()||'現場名未設定';}
        if(Object.keys(vals).length)getMeta().hwSurvey06=vals;else delete getMeta().hwSurvey06;
      }else if(i.value.trim())extra()[id]=i.value;else delete extra()[id];
      persist();renderSummary();
    });l.append(i);return l;
  }
  const extraField=(id)=>inputField(...HWGuide.extraFields.find(x=>x[0]===id));
  function render(){
    body.replaceChildren();const [key,label,list]=HWGuide.steps[state.step];
    title.textContent='STEP '+(state.step+1)+' / '+HWGuide.steps.length+'　'+label;
    const hint=node('p',key==='photo'?'写真はスマホ・タブレットのカメラで撮影して保存してください。この欄はチェックと枚数記録のみで、画像そのものを添付しません。':'終わった項目は確認済へ。対象外・要確認は理由をメモして、未確認のまま次へ進むこともできます。','guide-hint');
    body.append(hint);
    if(ref&&key==='measure'){
      const brief=node('details',undefined,'guide-brief');brief.open=true;brief.append(node('summary','測定前に確認するポイント'));
      ['inlet','flow','judge'].forEach(id=>brief.append(node('p',ref.details[id])));body.append(brief);
    }
    const fieldGrid=node('div',undefined,'guide-fields');
    if(key==='prep'){
      for(const a of [['E11','会社名・現場名','text'],['E8','調査日','date'],['L9','ご担当者','text'],['L13','設置先住所','text']])fieldGrid.append(inputField(...a,'survey'));
    }
    if(key==='measure'){
      HWGuide.measuring.forEach(a=>fieldGrid.append(inputField(a[0],a[1],a[2]||'number','survey')));
      ['chlorine','required','measuringNote'].forEach(id=>fieldGrid.append(extraField(id)));
      fieldGrid.append(node('p','TDS・残留塩素は値の記録のみ。機種・水質ごとの判断基準を確認してから判定してください。','guide-hint'));
    }
    if(key==='route'){
      for(const [field,id] of [['feedM','feed'],['pureM','pure'],['pumpM','pure'],['outM','out'],['wasteM','waste']]){
        const l=extraField(field);if(ref?.details[id])l.append(node('small',ref.details[id],'guide-input-help'));fieldGrid.append(l);
      }fieldGrid.append(extraField('routeNote'));
    }
    if(key==='size')fieldGrid.append(extraField('tankClearCM'));
    if(key==='layout'){fieldGrid.append(extraField('drainSlope'),extraField('drainGap'));}
    if(key==='photo'){fieldGrid.append(node('p',photoMessage(),'guide-result'),extraField('photoCount'));}
    if(key==='finish'){
      fieldGrid.append(inputField('C46','お客様へのご連絡事項（現調票に反映）','text','survey'));
      ['contractorNote','submissionNote'].forEach(id=>fieldGrid.append(extraField(id)));
      const d=node('p',hasDrawing()?'図面あり。内容は別途目視で確認してください。':'図面未作成。図面に戻って作成してください。','guide-result');fieldGrid.append(d);
      const copy=node('button','確認結果をテキストで控える','guide-secondary');copy.type='button';copy.addEventListener('click',downloadSummary);fieldGrid.append(copy);
      fieldGrid.append(node('p','お客様への連絡事項と実測値は現調票に反映します。その他のガイドメモ・写真チェックは下書きと同期しますが、施工業者向け連絡事項等はExcelに自動転記されません。','guide-hint'));
    }
    if(['measure','size','layout','route','photo','finish'].includes(key)){
      const box=node('div',undefined,'guide-assessments');box.id='guideAssessmentList';box.setAttribute('aria-live','polite');
      fieldGrid.append(box);
      fieldGrid.append(node('p','数値条件だけの比較です。機種・施工・責任者の承認は別途確認してください。','guide-hint'));
    }
    if(fieldGrid.children.length){
      const jump=node('button','確認チェックへ移動 ↓','guide-jump');jump.type='button';jump.addEventListener('click',()=>body.querySelector('.guide-card')?.scrollIntoView({block:'start'}));body.append(jump,fieldGrid);
    }
    for(const [id,label] of list){
      const card=node('section',undefined,'guide-card');
      card.append(node('h3',label));
      if(ref?.details[id])card.append(node('p',ref.details[id],'guide-detail'));
      const sl=node('label','確認状況','guide-state-label');const sel=node('select');sel.id='guideCheck_'+id;sel.setAttribute('aria-label',label+' 確認状況');
      for(const st of ['','done','hold','na']){const op=node('option',statusLabel[st]);op.value=st;sel.append(op);}
      sel.value=state.checks[id]||'';sl.append(sel);card.append(sl);
      const note=node('textarea');note.id='guideNote_'+id;note.maxLength=500;note.rows=2;note.placeholder='補足／対象外・要確認の理由';note.setAttribute('aria-label',label+' メモ');note.value=state.notes[id]||'';
      card.append(note);
      const paint=()=>{card.dataset.status=sel.value;note.required=sel.value==='na'||sel.value==='hold';};
      sel.addEventListener('change',()=>{if(sel.value)state.checks[id]=sel.value;else delete state.checks[id];paint();persist();renderSummary();});
      note.addEventListener('input',()=>{if(note.value.trim())state.notes[id]=note.value;else delete state.notes[id];persist();renderSummary();});
      paint();body.append(card);
    }
    prev.disabled=state.step===0;next.textContent=state.step===HWGuide.steps.length-1?'一覧を確認':'次の工程 →';
    renderSummary();
  }
  async function move(i){
    if(busy||i<0||i>=HWGuide.steps.length)return;
    state.step=i;$('guideNavPanel').open=false;render();await flush();dlg.scrollTop=0;
  }
  async function close(toSurvey=false){
    if(busy)return;busy=true;
    try{if(!await flush())return;dlg.close();if(toSurvey)openSurvey();}finally{busy=false;}
  }
  function downloadSummary(){
    const m=getMeta(), vals=survey();
    const lines=['現調ガイド控え（提出・承認ではありません）',m.name||vals.E11||'現場未設定',new Date().toLocaleString('ja-JP'),ref?.title||'現場基準未読込'];
    for(const [,,list] of HWGuide.steps){for(const [id,label] of list)lines.push(statusLabel[state.checks[id]||'']+' | '+label+(state.notes[id]?' | '+state.notes[id]:''));}
    for(const [id,label] of HWGuide.measuring)lines.push(label+'：'+(vals[id]??'未入力'));
    for(const [id,label] of HWGuide.extraFields)lines.push(label+'：'+(extra()[id]??'未入力'));
    lines.push('数値条件の比較：',...HWGuide.assessments(state,vals,ref).map(x=>x.label+'：'+x.message));
    lines.push('残り確認：',...HWGuide.summary(state,vals,ref));
    const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'})),a=node('a');a.href=url;a.download='現調ガイド控え.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  for(let i=0;i<HWGuide.steps.length;i++){const b=node('button');b.type='button';b.addEventListener('click',()=>move(i));nav.append(b);}
  prev.addEventListener('click',()=>move(state.step-1));
  next.addEventListener('click',()=>{if(state.step<HWGuide.steps.length-1)move(state.step+1);else{renderSummary();pending.scrollIntoView({block:'start'});}});
  $('guideClose').addEventListener('click',()=>close());$('guideToSurvey').addEventListener('click',()=>close(true));
  $('guideChoose').addEventListener('click',()=>source.click());
  source.addEventListener('change',async()=>{
    const f=source.files?.[0];source.value='';if(!f||busy)return;
    const t=session;busy=true;
    try {
      if(f.size>100000)throw Error('設定ファイルが大きすぎます。');
      const r=HWGuide.parseReference(JSON.parse(await f.text()));
      if(t!==session||!dlg.open)return;
      if(ref&&JSON.stringify(ref)!==JSON.stringify(r)&&!confirm('この現場の参照基準を選び直しますか？チェックや測定値は変更しません。'))return;
      ref=r;state.ref=r;ensure();
      try{await writeRef(r)}catch{notice.textContent='この端末の既定値保存に失敗しました。現場控えに保存します。';}
      sourceMessage();render();await flush();
    }catch(e){notice.textContent='読み込みできません：'+e.message+(ref?'（前の基準は保持しました）':'');$('guideRefPanel').open=true;}finally{busy=false;}
  });
  dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
  dlg.addEventListener('close',()=>{session++;});
  $('openGuide').addEventListener('click',async()=>{
    $('openGuide').closest('details')?.removeAttribute('open');
    const t=++session; state=HWGuide.clean(getMeta().hwGuide);ref=state.ref||null;
    saved.textContent='現場ごとの下書きに保存します';$('guideProject').textContent=getMeta().name||survey().E11||'現場名未設定（STEP1で入力できます）';
    sourceMessage();$('guideNavPanel').open=false;render();dlg.showModal();dlg.scrollTop=0;
    if(ref){try{if(!await readRef())await writeRef(ref)}catch{} }
    else {try{
      const r=await readRef();if(t!==session||!dlg.open||ref||!r)return;
      ref=HWGuide.parseReference(r);state.ref=ref;sourceMessage();render();await flush();
    }catch(e){if(t===session)notice.textContent='現場基準未読込。設定ファイルを選んでください。';}}
  });
  $('openGuide').hidden=false;
}
