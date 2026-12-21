/* Field guide UI. The parent passes only the current draft and its normal save operation. */
function installHWGuide({getMeta,save,queueSave,readRef,writeRef,openSurvey,hasDrawing,setProjectName}) {
  const $=id=>document.getElementById(id), dlg=$('guideDialog');
  const body=$('guideBody'), title=$('guideStepTitle'), notice=$('guideReferenceStatus'), saved=$('guideSaveStatus');
  const progress=$('guideProgress'), counter=$('guideCount'), pending=$('guidePending'), nav=$('guideNav');
  const source=$('guideFile'), next=$('guideNext'), prev=$('guidePrev');
  let state, ref=null, session=0, busy=false, persistError=false, preSites=[],preReference=null;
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
      const v=HWGuide.progress(state,HWGuide.steps[i][2]);b.replaceChildren(node('strong',(i+1)+' '+HWGuide.steps[i][1]+' '+v.done+'/'+v.total),node('small',HWGuide.keyPoints[HWGuide.steps[i][0]][0],'guide-nav-key'));
      b.setAttribute('aria-current',i===state.step?'step':'false');
    });
    const usage=body.querySelector('#guidePreUsageKey');
    if(usage){usage.hidden=!extra().preUsage;usage.textContent=extra().preUsage||'';}
    const flowKey=body.querySelector('#guideFlowKey');
    if(flowKey){const flow=HWGuide.assessments(state,survey(),ref,'measure').find(r=>r.id==='flow');flowKey.dataset.result=flow.state;flowKey.textContent=flow.message;}
    const remain=HWGuide.summary(state,survey(),ref);
    pending.replaceChildren();
    if(state.step===HWGuide.steps.length-1){
      pending.append(node('h3',remain.length?'残っている確認 '+remain.length+' 件':'チェック項目の確認済み'));
      if(remain.length){
        const ul=node('ul');remain.forEach(v=>ul.append(node('li',v)));pending.append(ul);
      } else pending.append(node('p','提出や施工の承認ではありません。原本・写真・責任者確認を最後に照合してください。'));
    }
    for(const box of body.querySelectorAll('.guide-assessments')){
      const key=HWGuide.steps[state.step][0];
      const data=HWGuide.assessments(state,survey(),ref,key==='finish'?null:key);
      box.replaceChildren();
      for(const r of data.filter(r=>!box.dataset.rules||box.dataset.rules.split(',').includes(r.id))){
        const d=node('div',undefined,'guide-assessment');d.dataset.result=r.state;
        if(r.id==='flow')d.id='guideFlowResult';else d.id='guideAssess_'+r.id;
        const mark={clear:'✅ 条件クリア',over:'⚠ 条件未達・要確認',unknown:'❔ 判定待ち',na:'― 対象外'}[r.state];
        d.append(node('strong',r.label+'　'+mark),node('p',r.message));
        box.append(d);
      }
    }
  }
  function inputField(id,label,type,kind='extra'){
    const l=node('label',label,'guide-field'),i=node((type==='text'&&kind==='extra'&&(/Note$/.test(id)||id==='preUsage'))||id==='C46'?'textarea':'input');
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
      if(kind==='extra'&&(id.startsWith('pre')||id==='required')){
        const summary=body.querySelector('#guidePreOverview');if(summary)summary.replaceChildren(node('p',extra().preSite||'店舗名未設定'),node('p','本体：'+(extra().preModel||'未記入')+'／ タンク：'+(extra().preTank||'未記入')),node('p','ポンプ：'+(extra().prePump||'未記入')+'／ 原水：'+(extra().preSource||'未記入')),node('p','必要流量：'+(extra().required?extra().required+' L/分':'不明・判定待ち')));
      }
    });l.append(i);return l;
  }
  const extraField=(id)=>inputField(...HWGuide.extraFields.find(x=>x[0]===id));
  function render(){
    body.replaceChildren();const [key,label,list]=HWGuide.steps[state.step];
    title.textContent='STEP '+(state.step+1)+' / '+HWGuide.steps.length+'　'+label;
    const [headline,action,person,hold]=HWGuide.keyPoints[key];
    const focal=node('section',undefined,'guide-keypoints');focal.id='guideKeyPoints';focal.setAttribute('aria-label','この工程の重要ポイント');
    focal.append(node('h3','★ 重要ポイント：'+headline),node('p',action),
      node('strong','確認する相手'),node('p',person),
      node('strong','⚠ ここで要確認になる条件','guide-key-alert'),node('p',hold,'guide-key-alert'));
    const criteria=HWGuide.stageCriteria(key,ref);
    if(criteria)focal.append(node('p',criteria,'guide-key-criteria'));
    if(key==='prep'){
      const usage=node('p',undefined,'guide-key-criteria');usage.id='guidePreUsageKey';usage.hidden=!extra().preUsage;
      focal.append(node('strong','この店舗の事前資料（想定・選定欄を参照）'),usage);
    }
    if(key==='measure'){const flow=node('p',undefined,'guide-key-criteria guide-assessment');flow.id='guideFlowKey';flow.setAttribute('aria-live','polite');focal.append(flow);}
    if(key==='finish'&&ref?.details.handoff)focal.append(node('p',ref.details.handoff,'guide-key-criteria'));
    body.append(focal);
    const hint=node('p',key==='photo'?'写真はスマホ・タブレットのカメラで撮影して保存してください。この欄はチェックと枚数記録のみで、画像そのものを添付しません。':'終わった項目は確認済へ。対象外・要確認は理由をメモして、未確認のまま次へ進むこともできます。','guide-hint');
    body.append(hint);
    const bySurvey=Object.fromEntries(HWGuide.measuring.map(f=>[f[0],f]));
    const fieldSets={
      contact:[['E11','会社名・現場名','text'],['E8','調査日','date'],['L9','ご担当者','text'],['L13','設置先住所','text']],
      source:[bySurvey.E19],inlet:[bySurvey.N27,bySurvey.N28],
      flow:['N19','N20','N21','N22','N23','N26'].map(id=>bySurvey[id]),
      quality:[bySurvey.N25],
      customer:[['C46','お客様へのご連絡事項（現調票に反映）','text']]
    };
    const extras={selection:[...HWGuide.preFields.map(x=>x[0]),'required'],quality:['chlorine'],judge:['required','measuringNote'],
      tank:['tankClearCM'],drain:['drainSlope','drainGap'],feed:['feedM'],pure:['pureM','pumpM'],out:['outM'],waste:['wasteM'],routeExtra:['routeNote'],phOther:['photoCount'],contractor:['contractorNote'],handoff:['submissionNote']};
    const ruleSets={inlet:'diameter',judge:'flow',tank:'tankClear',drain:'drainSlope,drainGap',feed:'feed',pure:'pure,pump',out:'out',waste:'waste',phOther:'photos'};
    if(key==='prep'){
      const brief=node('p','事前選定は候補です。原水・水圧・TDSなどの実測欄へは自動転記しません。','guide-hint');body.append(brief);
    }
    for(const [id,label] of list){
      const card=node('section',undefined,'guide-card');card.id='guideCard_'+id;
      const numberInStep=list.findIndex(x=>x[0]===id)+1;
      card.append(node('h3',numberInStep+'. '+label));
      const [ask,record,example]=HWGuide.prompts[id]||['原資料を確認する','確認結果と未確定事項を記録','確認待ち'];
      const task=node('div',undefined,'guide-action');
      task.append(node('strong','① 聞く・見る・行う'),node('p',ask),node('strong','② 記入すること'),node('p',record),node('p','記入例（架空）：'+example,'guide-example'));
      card.append(task);
      if(ref?.details[id]){
        const d=node('details',undefined,'guide-manual');d.open=true;
        d.append(node('summary','マニュアルの基準・注意点'),node('p',ref.details[id],'guide-detail'));card.append(d);
      }else if(['selection','inlet','flow','sample','judge','tank','drain','feed','pure','out','waste','power','phOther','handoff'].includes(id)){
        card.append(node('p','⚠ 現場基準ファイルは未読込です。数値・機器条件・手順は原本を確認。','guide-hint'));
      }
      const fields=node('div',undefined,'guide-fields');
      if(id==='selection'){
        const imp=node('div',undefined,'guide-import');imp.append(node('strong','事前機種選定（店舗ごと・候補のみ）'));
        const file=node('input');file.type='file';file.accept='.json,application/json';file.id='guidePreselFile';file.hidden=true;
        const choose=node('button','事前選定ファイルを選ぶ','guide-secondary');choose.type='button';choose.addEventListener('click',()=>file.click());
        const pick=node('select');pick.id='guidePreselSite';pick.setAttribute('aria-label','事前選定の店舗を選ぶ');
        const apply=node('button','選んだ店舗の候補を入れる');apply.type='button';apply.id='guidePreselApply';
        const msg=node('p',extra().preSite?'現在の候補：'+extra().preSite:'手入力、または資料から作成したJSONを選択。','guide-hint');msg.id='guidePreselStatus';
        const displaySites=()=>{pick.replaceChildren();const ph=node('option','店舗を選択');ph.value='';pick.append(ph);preSites.forEach((site,i)=>{const opt=node('option',site.preSite);opt.value=String(i);pick.append(opt)});pick.hidden=!preSites.length;apply.hidden=!preSites.length;apply.disabled=true;};
        displaySites();pick.addEventListener('change',()=>{apply.disabled=pick.value==='';});
        file.addEventListener('change',async()=>{const f=file.files?.[0];file.value='';if(!f)return;const t=session;try{
          if(f.size>100000)throw Error('ファイルが大きすぎます。');
          const raw=JSON.parse(await f.text());const sites=HWGuide.parsePreselection(raw);const embedded=raw.reference?HWGuide.parseReference(raw.reference):null;
          if(t!==session||!dlg.open)return;preSites=sites;preReference=embedded;displaySites();msg.textContent='資料を読み込みました。該当する店舗を選んでください。'+(embedded?' 現場基準も含まれています。':'');
        }catch(e){msg.textContent='読み込みできません：'+e.message;}});
        apply.addEventListener('click',async()=>{if(pick.value==='')return;const site=preSites[Number(pick.value)];if(!site)return;
          const name=getMeta().name||survey().E11||'現場名未設定';
          if(!confirm('現在の現場：'+name+'\n読み込む事前資料：'+site.preSite+'\nこの現場の候補欄と必要流量を置き換えます。実測値・確認状況は変更しません。よろしいですか？'))return;
          state=HWGuide.applyPreselection(state,site);ref=state.ref||ref;if(!ref&&preReference){ref=preReference;state.ref=ref;try{await writeRef(ref)}catch{}}ensure();sourceMessage();persist();render();await flush();body.querySelector('#guideCard_selection')?.scrollIntoView({block:'start'});
        });
        imp.append(file,choose,pick,apply,msg);fields.append(imp);
        if(extra().preSite){
          const overview=node('div',undefined,'guide-result');overview.id='guidePreOverview';
          overview.append(node('p',extra().preSite),node('p','本体：'+(extra().preModel||'未記入')+'／ タンク：'+(extra().preTank||'未記入')),node('p','ポンプ：'+(extra().prePump||'未記入')+'／ 原水：'+(extra().preSource||'未記入')),node('p','必要流量：'+(extra().required?extra().required+' L/分':'不明・判定待ち')));
          fields.append(overview);
        }

      }
      for(const f of fieldSets[id]||[])fields.append(inputField(f[0],f[1],f[2]===undefined?'number':f[2],'survey'));
      if(id==='selection'){
        const details=node('details',undefined,'guide-presel-fields');details.open=!extra().preSite;
        details.append(node('summary','事前選定情報を手入力・修正する'));
        const edit=node('div',undefined,'guide-fields');
        for(const e of extras[id])edit.append(extraField(e));
        details.append(edit);fields.append(details);
      }else for(const e of extras[id]||[])fields.append(extraField(e));
      if(id==='judge'){
        fields.append(node('p','事前資料：'+(extra().preSite||'未設定')+' ／ 本体候補：'+(extra().preModel||'未入力'),'guide-result'));
        fields.append(node('p','最高水温時必要流量に数値がない場合は空欄のまま。仮入力や他店舗の値は使わない。','guide-hint'));
      }
      if(id==='quality')fields.append(node('p','水質の値は記録のみ。別途確認した基準がなければ合否は出しません。','guide-hint'));
      if(id==='phOther')fields.append(node('p',photoMessage(),'guide-result'));
      if(id==='drawing')fields.append(node('p',hasDrawing()?'図面あり。現場と目視照合してください。':'図面未作成。保存して図面に戻り、作成してください。','guide-result'));
      if(id==='handoff'){
        const copy=node('button','確認結果をテキストで控える','guide-secondary');copy.type='button';copy.addEventListener('click',downloadSummary);fields.append(copy);
        fields.append(node('p','実測値・お客様への連絡事項は現調票へ反映。事前候補、その他のガイドメモ、写真チェックは下書きと同期。写真自体と施工業者向けメモはExcelに自動転記されません。','guide-hint'));
      }
      if(ruleSets[id]){
        const box=node('div',undefined,'guide-assessments');box.dataset.rules=ruleSets[id];box.setAttribute('aria-live','polite');fields.append(box);
        fields.append(node('p','数値条件だけの比較です。機器・施工・責任者承認は別途確認。','guide-hint'));
      }
      if(fields.children.length)card.append(fields);
      const sl=node('label','③ 確認状況','guide-state-label');const sel=node('select');sel.id='guideCheck_'+id;sel.setAttribute('aria-label',label+' 確認状況');
      for(const st of ['','done','hold','na']){const op=node('option',statusLabel[st]);op.value=st;sel.append(op);}
      sel.value=state.checks[id]||'';sl.append(sel);card.append(sl);
      const note=node('textarea');note.id='guideNote_'+id;note.maxLength=500;note.rows=2;note.placeholder='結果・補足／対象外・要確認の理由';note.setAttribute('aria-label',label+' メモ');note.value=state.notes[id]||'';
      card.append(note);
      const paint=()=>{card.dataset.status=sel.value;note.required=sel.value==='na'||sel.value==='hold';};
      sel.addEventListener('change',()=>{if(sel.value)state.checks[id]=sel.value;else delete state.checks[id];paint();persist();renderSummary();});
      note.addEventListener('input',()=>{if(note.value.trim())state.notes[id]=note.value;else delete state.notes[id];persist();renderSummary();});
      paint();
      if(numberInStep<list.length){
        const jump=node('button','次の項目へ ↓','guide-item-next');jump.type='button';
        jump.addEventListener('click',()=>body.querySelector('#guideCard_'+list[numberInStep][0])?.scrollIntoView({block:'start',behavior:'smooth'}));card.append(jump);
      }
      body.append(card);
    }
    if(key==='finish'){
      const box=node('div',undefined,'guide-assessments');box.id='guideAssessmentList';box.setAttribute('aria-live','polite');body.append(node('h3','数値判定の一覧'),box);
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
    const t=++session; preSites=[]; preReference=null; state=HWGuide.clean(getMeta().hwGuide);ref=state.ref||null;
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
