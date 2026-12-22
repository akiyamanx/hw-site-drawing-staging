/* Field guide UI. The parent passes only the current draft and its normal save operation. */
function installHWGuide({getMeta,save,queueSave,readRef,writeRef,openSurvey,hasDrawing,setProjectName,getMailClient}) {
  const $=id=>document.getElementById(id), dlg=$('guideDialog');
  const body=$('guideBody'), title=$('guideStepTitle'), notice=$('guideReferenceStatus'), saved=$('guideSaveStatus');
  const progress=$('guideProgress'), counter=$('guideCount'), pending=$('guidePending'), nav=$('guideNav');
  const source=$('guideFile'), next=$('guideNext'), prev=$('guidePrev');
  let state, ref=null, session=0, busy=false, persistError=false, preSites=[],preReference=null;
  const guidePositions=new Map();
  const node=(tag,txt,cl)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cl)e.className=cl;return e;};
  const survey=()=>getMeta().hwSurvey06||{};
  const extra=()=>state.extra;
  const ensure=()=>getMeta().hwGuide=state;
  function persist(){ensure();persistError=false;queueSave();saved.textContent='端末への自動保存を予約しました';}
  async function flush(){
    ensure(); if(await save()){saved.textContent='端末に保存しました';persistError=false;return true;}
    saved.textContent='保存に失敗しました。入力を控えて再試行してください。';persistError=true;return false;
  }
  const docDlg=$('guideDocsDialog'), docStatus=$('guideDocsStatus'), docSummary=$('guideDocsSummary');
  const docTitles={selection:'事前機種選定・コスト試算シート',request:'業務依頼書'};
  let docRole='selection',docBusy=false,docSession=0,mailAccount='';
  const mail=GmailTransport.create({storage:{getItem:()=>getMailClient?.()||''}});
  const docFields=[['preSite','店舗'],['preContact','事前の訪問予定・担当'],['preAddress','住所'],['preModel','候補機種'],['preTank','タンク'],['prePump','ポンプ'],['preUsage','事前の使用量'],['preOpPressure','⑶ 運転圧力（MPa）'],['preRequiredLow','最低水温時 必要流量（KR・L/分）'],['required','最高水温時 必要流量（KP・KR・L/分）'],['preNote','要確認']];
  const currentName=()=>getMeta().name||survey().E11||extra().preSite||'現場名未設定';
  function docDisplay(){
    $('guideDocsTitle').textContent=docTitles[docRole];$('guideDocsSite').textContent='保存先：'+currentName();
    docSummary.replaceChildren();
    if(docRole==='selection'){
      for(const [id,label] of docFields)if(extra()[id])docSummary.append(node('p',label+'：'+extra()[id]));
      if(!docSummary.children.length)docSummary.append(node('p','事前選定の候補情報はまだありません。'));
      const b=node('button','事前選定情報の入力欄へ');b.type='button';
      b.addEventListener('click',async()=>{docDlg.close();if(state.step!==0)await move(0);body.querySelector('#guideCard_selection')?.scrollIntoView({block:'start'});});docSummary.append(b);
    }else{
      for(const [label,val] of [['現場',survey().E11||extra().preSite],['住所',survey().L13||extra().preAddress],['事前の訪問予定・担当',extra().preContact],['現調票の担当者',survey().L9]])if(val)docSummary.append(node('p',label+'：'+val));
      const person=HWGuide.plannedContact(extra().preContact);
      if(person){
        const b=node('button','事前の担当者「'+person+'」を現調票に反映');b.type='button';
        b.addEventListener('click',async()=>{
          const old=survey().L9;if(!confirm('現調票の担当者を「'+person+'」にしますか？'+(old?' 現在の記入：'+old:'')+'（現地で改めて確認してください）'))return;
          getMeta().hwSurvey06={...survey(),L9:person};persist();render();const ok=await flush();docDisplay();docStatus.textContent=ok?'現調票へ反映しました。現地で担当者を確認してください。':'保存できませんでした。再試行してください。';
        });docSummary.append(b);
      }
      const b=node('button','担当者・住所の記入欄へ');b.type='button';b.addEventListener('click',async()=>{docDlg.close();if(state.step!==0)await move(0);body.querySelector('#guideCard_contact')?.scrollIntoView({block:'start'});});docSummary.append(b);
    }
    const doc=state.documents?.[docRole];$('guideDocsView').hidden=!doc;$('guideDocsDownload').hidden=!doc;$('guideDocsRead').hidden=!doc;
    docStatus.textContent=doc?'保存済み：'+doc.name:'この現場の原本PDFは未登録です。';
    $('guideDocsGmail').href=doc?.gmailId?'https://mail.google.com/mail/u/?authuser='+encodeURIComponent(doc.account)+'#all/'+doc.gmailId:'https://mail.google.com/mail/u/0/#search/'+encodeURIComponent('from:marfied.co.jp has:attachment '+(docRole==='selection'?'機種選定':'業務依頼書'));
  }
  function docOpen(role){
    docRole=role;docSession++;$('guideDocsResults').replaceChildren();$('guideDocsReadResults').replaceChildren();docDisplay();$('guideDocsMailPanel').open=false;docDlg.showModal();
    $('guideDocsAccount').textContent=mail.state().connected&&mailAccount?'接続先：'+mailAccount:'未接続';$('guideDocsSearch').disabled=!mail.state().connected||!mailAccount;
    mail.prepare().catch(()=>{});
  }
  $('guideDocSelection').addEventListener('click',()=>docOpen('selection'));
  $('guideDocRequest').addEventListener('click',()=>docOpen('request'));
  $('guideDocsClose').addEventListener('click',()=>{if(!docBusy)docDlg.close()});
  docDlg.addEventListener('cancel',e=>{if(docBusy)e.preventDefault()});
  docDlg.addEventListener('close',()=>{docSession++;$('guideDocsResults').replaceChildren()});
  function docWorking(on){docBusy=on;for(const id of ['guideDocsClose','guideDocsChoose','guideDocsConnect','guideDocsDisconnect','guideDocsRead'])$(id).disabled=on;$('guideDocsSearch').disabled=on||!mail.state().connected||!mailAccount;for(const b of [...$('guideDocsResults').querySelectorAll('button'),...$('guideDocsReadResults').querySelectorAll('button')])b.disabled=on;}
  async function storeDoc(bytes,name,source={}){
    if(!(bytes instanceof Uint8Array)||bytes.length>HWGuide.documentMax||String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('1.5MB以下のPDF原本を指定してください。');
    if(state.documents?.[docRole]&&!confirm('この現場の「'+docTitles[docRole]+'」の閲覧用PDFを入れ替えますか？'))return;
    let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    const candidate=HWGuide.cleanDocuments({[docRole]:{name,data:btoa(binary),...source}})[docRole];if(!candidate)throw Error('PDF原本として登録できません。');
    const before=state.documents;state.documents={...before,[docRole]:candidate};ensure();
    if(!await flush()){state.documents=before;ensure();throw Error('端末に保存できなかったため登録しませんでした。');}
    docDisplay();docStatus.textContent='原本をこの現場に保存しました：'+candidate.name+'（Drive同期は通常の下書きと同じ）';
  }
  $('guideDocsChoose').addEventListener('click',()=>$('guideDocsFile').click());
  $('guideDocsFile').addEventListener('change',async e=>{
    const f=e.target.files?.[0];e.target.value='';if(!f||docBusy)return;docWorking(true);
    try{if(f.size>HWGuide.documentMax)throw Error('1.5MB以下のPDFを選んでください。');await storeDoc(new Uint8Array(await f.arrayBuffer()),f.name)}catch(e){docStatus.textContent=e.message}finally{docWorking(false)}
  });
  function openDoc(download=false){
    const d=state.documents?.[docRole];if(!d)return;
    const data=Uint8Array.from(atob(d.data),x=>x.charCodeAt(0));const url=URL.createObjectURL(new Blob([data],{type:'application/pdf'}));
    const a=node('a');a.href=url;if(download)a.download=d.name;else{a.target='_blank';a.rel='noopener';}a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  $('guideDocsView').addEventListener('click',()=>openDoc());$('guideDocsDownload').addEventListener('click',()=>openDoc(true));
  // The PDF is decoded on this device. An explicit preview prevents an OCR
  // mistake or the manufacturer's sales rep being recorded as the site contact.
  $('guideDocsRead').addEventListener('click',async()=>{
    if(docBusy)return;const d=state.documents?.[docRole];if(!d)return;
    const token=docSession, out=$('guideDocsReadResults');out.replaceChildren(node('p','PDFの文字を読み取り中…（初回は通信が必要です）'));docWorking(true);
    try{
      const bytes=Uint8Array.from(atob(d.data),x=>x.charCodeAt(0));
      if(docRole==='selection'){
        const candidate=await HWSourceRead.readSelection(bytes);
        if(token!==docSession||!docDlg.open)return;
        out.replaceChildren(node('h3','読み取った事前選定の候補（確認して反映）'));
        const labels=Object.fromEntries(HWGuide.preFields.map(x=>[x[0],x[1]]));labels.required='最高水温時の必要流量';
        for(const [k,v] of Object.entries(candidate))out.append(node('p',(labels[k]||k)+'：'+v));
        const apply=node('button','この候補を現調ガイドと現調票の空欄に反映');apply.type='button';
        apply.addEventListener('click',async()=>{
          if(docBusy||token!==docSession)return;
          const old=extra().preAddress||survey().L13;
          if(old&&HWSourceRead.addressKey(old)!==HWSourceRead.addressKey(candidate.preAddress)){
            docStatus.textContent='住所が現在の現場と一致しません。原本と現場を確認して、別店舗は別の下書きに登録してください。';return;
          }
          const merged={...extra(),...candidate};delete merged.flowBasisConfirmed;
          if(extra().preSite&&old)merged.preSite=extra().preSite;
          // A calculation error is never carried over from another version.
          for(const k of ['preModel','preOpPressure','preRequiredLow','required','preNote'])if(!candidate[k])delete merged[k];
          const fields=HWGuide.prefillCandidates(merged,survey(),HWSurvey.choices);
          if(!confirm('現在の現場：'+currentName()+'\n事前資料：'+candidate.preSite+'\n候補欄を更新し、現調票の空欄だけに反映します。実測値、既存の確認状況、担当者の実績は変更しません。'))return;
          docWorking(true);try{
            state.extra=merged;getMeta().hwSurvey06={...survey(),...fields};if(!getMeta().name&&fields.E11)setProjectName(fields.E11);
            persist();render();if(!await flush())throw Error('保存できませんでした。再試行してください。');docDisplay();out.replaceChildren(node('p','候補を反映しました。実測と照合してください。'));
          }catch(e){docStatus.textContent=e.message}finally{docWorking(false)}
        });out.append(apply);
      }else{
        const items=await RequestReader.read(new File([bytes],d.name,{type:'application/pdf'}),msg=>{if(token===docSession)out.textContent=msg},new AbortController().signal);
        if(token!==docSession||!docDlg.open)return;
        out.replaceChildren(node('h3','依頼書から読み取った候補（店舗を選択）'));
        for(const item of items){
          const name=[item.company,item.listedSite].filter(Boolean).join(' ').trim(),address=String(item.address||'').trim();
          if(!name||!address)continue;
          const box=node('section',undefined,'guide-mail-result');box.append(node('strong',name),node('p',address),node('p','現場担当者：'+(item.contact||'記載なし・別メールで確認')));
          const b=node('button','この店舗の空欄に反映');b.type='button';
          b.addEventListener('click',async()=>{if(docBusy||token!==docSession)return;
            const old=survey().L13||extra().preAddress;if(old&&HWSourceRead.addressKey(old)!==HWSourceRead.addressKey(address)){docStatus.textContent='住所が一致しないため反映しません。OCRの誤読または別店舗を確認してください。';return;}
            if(!confirm('現在の現場：'+currentName()+'\n'+name+'\n'+address+'\n現地担当者：'+(item.contact||'記載なし')+'\n読み取り結果を原本と照合しましたか？ 空欄だけ入力します。'))return;
            const fields={...survey()};for(const [k,v] of Object.entries({E11:name,L13:address,L9:item.contact,L11:item.phone}))if(v&&!fields[k])fields[k]=String(v).slice(0,100);
            getMeta().hwSurvey06=fields;if(!getMeta().name&&fields.E11)setProjectName(fields.E11);docWorking(true);try{persist();render();if(!await flush())throw Error('保存できませんでした。');docDisplay();docStatus.textContent='確認した候補を現調票へ反映しました。';}catch(e){docStatus.textContent=e.message}finally{docWorking(false)}
          });box.append(b);out.append(box);
        }
        if(out.children.length===1)out.append(node('p','会社名と住所を十分に読み取れません。原本から手入力してください。'));
      }
    }catch(e){if(token===docSession)out.replaceChildren(node('p','読み取りできませんでした：'+(e.message||'原本または通信状態を確認してください。')));}
    finally{docWorking(false)}
  });
  const mailErrors={not_configured:'先に「端末間の同期」の現調図専用クライアントIDを設定してください。',api_disabled:'Google CloudでGmail APIの有効化が必要です。原本は端末からも登録できます。',scope_missing:'Gmailの読み取り許可が必要です。',consent_denied:'Google接続は許可されませんでした。',not_connected:'もう一度Gmailにつないでください。',auth_expired:'Gmailの接続期限が切れました。再接続してください。',google_not_ready:'Googleの接続準備中です。少し待ってもう一度押してください。',too_large:'このPDFは1.5MBを超えるため取り込めません。'};
  $('guideDocsConnect').addEventListener('click',async()=>{
    if(docBusy)return;docWorking(true);mailAccount='';
    try{await mail.connect();mailAccount=await GmailSource.create({transport:mail}).getProfile();if(!mailAccount){mail.disconnect();throw Error('接続先アカウントを確認できませんでした。');}$('guideDocsAccount').textContent='接続先：'+mailAccount;}
    catch(e){$('guideDocsAccount').textContent=mailErrors[e.code]||e.message||'接続失敗';}
    finally{docWorking(false)}
  });
  $('guideDocsDisconnect').addEventListener('click',()=>{mail.disconnect();mailAccount='';$('guideDocsAccount').textContent='未接続';$('guideDocsResults').replaceChildren();docWorking(false)});
  $('guideDocsSearch').addEventListener('click',async()=>{
    if(docBusy||!mailAccount)return;docWorking(true);const token=docSession,out=$('guideDocsResults');out.replaceChildren(node('p','現調関連メールを検索中…'));
    try{
      const src=GmailSource.create({transport:mail,limits:{maxPages:2,pageSize:20}});
      const list=await src.listMessageIds({query:'from:marfied.co.jp has:attachment newer_than:60d {subject:現調 subject:機器選 subject:機種選 subject:ヒアリング}',maxMessages:20});
      const rows=await Promise.all(list.ids.map(id=>src.getMessage(id).catch(()=>null)));
      if(token!==docSession||!docDlg.open)return;
      out.replaceChildren();
      for(const m of rows.filter(Boolean)){
        if(!/@marfied\.co\.jp(?:>|\s|$)/i.test(m.from))continue;
        for(const f of m.attachments.filter(a=>/\.pdf$/i.test(a.fileName)&&a.attachmentId&&a.size<=HWGuide.documentMax)){
          const row=node('section',undefined,'guide-mail-result');row.append(node('strong',f.fileName),node('p',m.subject+'／'+new Date(m.internalDateMs).toLocaleDateString('ja-JP')));
          const b=node('button','このPDFを現場に登録');b.type='button';
          b.addEventListener('click',async()=>{if(docBusy||token!==docSession)return;
            if(!confirm('保存先：'+currentName()+'\n資料の種類：'+docTitles[docRole]+'\nPDF：'+f.fileName+'\n店舗と資料の種類を確認しましたか？'))return;
            docWorking(true);try{const bytes=await src.downloadAttachment(m.id,f.attachmentId,{maxBytes:HWGuide.documentMax});if(token!==docSession||!docDlg.open)return;await storeDoc(bytes,f.fileName,{gmailId:m.id,account:mailAccount});}catch(e){docStatus.textContent=mailErrors[e.code]||e.message;}finally{docWorking(false)}
          });row.append(b);out.append(row);
        }
      }
      if(!out.children.length)out.append(node('p','該当するPDFが見つかりませんでした。Gmailで元メールを探すか、端末から登録してください。'));
      if(list.truncated)out.append(node('p','最新20通まで表示しています。'));
    }catch(e){out.replaceChildren(node('p',mailErrors[e.code]||'検索できませんでした。Gmailで元メールをご確認ください。'))}finally{docWorking(false)}
  });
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
    const l=node('label',label,'guide-field'),i=kind==='survey'?HWSurvey.fieldControl(id,id==='C46'?'memo':type,survey()[id]):node((type==='text'&&(/Note$/.test(id)||id==='preUsage'))?'textarea':'input');
    if(kind==='survey')i.dataset.surveyRef=id;
    i.id='guide_'+id;i.autocomplete='off';i.spellcheck=false;i.maxLength=kind==='survey'?(id==='C46'?150:100):500;
    if(type==='number'||type==='integer'||!type)i.inputMode=type==='integer'?'numeric':'decimal';
    if(type==='date')i.type='date';
    if(type==='checkbox'){i.type='checkbox';i.checked=extra()[id]==='yes';l.classList.add('guide-basis-check');l.prepend(i);}
    else if(kind==='extra')i.value=extra()[id]??'';
    i.addEventListener(i.tagName==='SELECT'||type==='checkbox'?'change':'input',()=>{
      if(kind==='survey'){
        const vals=getMeta().hwSurvey06||{}, old=vals[id];if(i.value.trim())vals[id]=i.value;else delete vals[id];
        if(id==='E11'&&(!getMeta().name||getMeta().name===old)){setProjectName(i.value.trim());$('guideProject').textContent=i.value.trim()||'現場名未設定';}
        if(Object.keys(vals).length)getMeta().hwSurvey06=vals;else delete getMeta().hwSurvey06;
      }else{
        const e=extra();
        if(id==='preModel'&&e.preModel&&e.preModel.trim().toUpperCase()!==i.value.trim().toUpperCase()){
          for(const k of ['preOpPressure','preRequiredLow','required']){
            delete e[k];const field=body.querySelector('#guide_'+k);if(field)field.value='';
          }
        }
        if(['preSite','preAddress','preDate','preModel','preOpPressure','preRequiredLow','required','siteFlowPressure','siteFlowRequired','siteFlowSource'].includes(id)&&String(e[id]||'').trim()!==i.value.trim()){
          delete e.flowBasisConfirmed;const confirm=body.querySelector('#guide_flowBasisConfirmed');if(confirm)confirm.checked=false;
        }
        if(type==='checkbox'){if(i.checked)e[id]='yes';else delete e[id];}
        else if(i.value.trim())e[id]=i.value;else delete e[id];
      }
      persist();renderSummary();
      if(kind==='extra'&&(id.startsWith('pre')||id==='required')){
        const summary=body.querySelector('#guidePreOverview');if(summary)summary.replaceChildren(node('p',extra().preSite||'店舗名未設定'),node('p','本体：'+(extra().preModel||'未記入')+'／ タンク：'+(extra().preTank||'未記入')),node('p','ポンプ：'+(extra().prePump||'未記入')+'／ 原水：'+(extra().preSource||'未記入')),node('p','必要流量：最低水温 '+(extra().preRequiredLow||'不明')+' ／ 最高水温 '+(extra().required||'不明')+' L/分'));
      }
    });if(type!=='checkbox')l.append(i);return l;
  }
  const extraField=(id)=>inputField(...HWGuide.extraFields.find(x=>x[0]===id));
  function render(){
    body.replaceChildren();const [key,label,list]=HWGuide.steps[state.step];
    title.textContent='STEP '+(state.step+1)+' / '+HWGuide.steps.length+'　'+label;
    const [headline,action,person,hold]=HWGuide.keyPoints[key];
    const now={prep:'事前資料と持ち物を確認。到着したら店舗の担当者と用途を照合。',measure:'原水と採水の要否を確認してから、引込位置・流量・水圧を測る。',size:'候補機器の寸法と必要な余裕を確認する。',layout:'店舗の動線を見て、設置・排水の案を一緒に確認する。',route:'給水・排水・送水の経路に沿って距離を測る。',mark:'予定位置を記録。電源・下地の不明点は持ち帰る。',photo:'各工程で撮った写真の抜けと枚数を確認する。',finish:'残っている確認を見て、現調票と図面を照合する。'};
    $('guideDoNow').textContent='いまやること：'+now[key];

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
    const allFields=Object.fromEntries(HWSurvey.fields.flatMap(x=>x[1]).map(f=>[f[0],f]));
    const fieldSets=Object.fromEntries(Object.entries({
      contact:['E11','E8','E9','E10','L8','L9','L11','L13','L10','L14','O14','L15'],
      source:['E19','F20','H20','F21','H21'],inlet:['N27','N28','E22','G25','G26'],
      flow:['N19','N20','N21','N22','N23','N26'],quality:['N25'],
      model:['E13','H13'],tank:['E14','H14'],pump:['E15','H15'],
      locations:['G32','G33'],surface:['G34','G35','G36','H36'],
      space:['E23','H23','N33','N34'],hole:['N32','O32'],power:['G27','G28'],signal:['N35'],
      fixtures:['G40','H40','G41','H41','G42','H42','N40','O40','N41','O41'],
      customer:['C46']
    }).map(([k,ids])=>[k,ids.map(id=>allFields[id])]));

    const extras={selection:[...HWGuide.preFields.map(x=>x[0]),'required'],quality:['chlorine'],judge:['preModel','preOpPressure','preRequiredLow','required','flowBasisConfirmed','flowMeasuredPressure','flowMeasuredRate','measuringNote'],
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
        const oldFlow=['selection','flow','judge','model'].includes(id);
        if(oldFlow)d.open=false;
        d.append(node('summary',oldFlow?'元マニュアルの記載（流量判定は最新ルールを優先）':'マニュアルの基準・注意点'),node('p',ref.details[id],'guide-detail'));card.append(d);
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
          if(state.documents&&extra().preSite&&extra().preSite!==site.preSite){msg.textContent='原本PDFが登録済みです。別店舗は別の下書きで開いてください。';return;}
          if(!confirm('現在の現場：'+name+'\n読み込む事前資料：'+site.preSite+'\nこの現場の候補欄と必要流量を置き換えます。実測値・確認状況は変更しません。よろしいですか？'))return;
          state=HWGuide.applyPreselection(state,site);ref=state.ref||ref;if(!ref&&preReference){ref=preReference;state.ref=ref;try{await writeRef(ref)}catch{}}ensure();sourceMessage();persist();render();await flush();body.querySelector('#guideCard_selection')?.scrollIntoView({block:'start'});
        });
        imp.append(file,choose,pick,apply,msg);fields.append(imp);
        if(extra().preSite){
          const overview=node('div',undefined,'guide-result');overview.id='guidePreOverview';
          overview.append(node('p',extra().preSite),node('p','本体：'+(extra().preModel||'未記入')+'／ タンク：'+(extra().preTank||'未記入')),node('p','ポンプ：'+(extra().prePump||'未記入')+'／ 原水：'+(extra().preSource||'未記入')),node('p','必要流量：最低水温 '+(extra().preRequiredLow||'不明')+' ／ 最高水温 '+(extra().required||'不明')+' L/分'));
          fields.append(overview);
        }

      }
      for(const f of fieldSets[id]||[])fields.append(inputField(f[0],f[1],f[2]===undefined?'text':f[2],'survey'));
      if(id==='selection'){
        const copy=node('button','事前資料から現調票の空欄を入力');copy.type='button';copy.id='guidePrefill';copy.addEventListener('click',async()=>{
          const vals=survey(), proposed=HWGuide.prefillCandidates(extra(),vals,HWSurvey.choices), rows=Object.entries(proposed);
          if(!rows.length){alert('入力できる空欄がありません。測定値は現地で入力してください。');return;}
          if(!confirm('現在の現場：'+(getMeta().name||'未設定')+'\n事前資料：'+(extra().preSite||'未設定')+'\n'+rows.map(([k,v])=>allFields[k]?.[1]+'：'+v).join('\n')+'\n空欄だけ反映。機種・担当者は仮情報として現地で確認してください。'))return;
          getMeta().hwSurvey06={...vals,...proposed};
          if(!getMeta().name&&proposed.E11)setProjectName(proposed.E11);
          const top=dlg.scrollTop;persist();render();await flush();dlg.scrollTop=top;
        });fields.append(copy);
        const details=node('details',undefined,'guide-presel-fields');details.open=!extra().preSite;
        details.append(node('summary','事前選定情報を手入力・修正する'));
        const edit=node('div',undefined,'guide-fields');
        for(const e of extras[id])edit.append(extraField(e));
        details.append(edit);fields.append(details);
      }else if(id==='judge'){
        for(const e of extras[id].filter(x=>x!=='flowBasisConfirmed'))fields.append(extraField(e));
        const override=node('details',undefined,'guide-presel-fields');override.open=['siteFlowPressure','siteFlowRequired','siteFlowSource'].some(k=>extra()[k]);
        override.append(node('summary','メーカーからこの店舗だけ別の基準を指定されたとき'));
        const entries=node('div',undefined,'guide-fields');
        entries.append(node('p','3欄そろうと店舗別の指定も必須チェックとして追加。試算シートの最低・最高水温時の値は変えません。','guide-hint'));
        for(const e of ['siteFlowPressure','siteFlowRequired','siteFlowSource'])entries.append(extraField(e));
        override.append(entries);fields.append(override,extraField('flowBasisConfirmed'));
      }else for(const e of extras[id]||[])fields.append(extraField(e));
      if(id==='judge'){
        const sheet=node('button','📄 この店舗の試算シートを開く','guide-secondary');
        sheet.type='button';sheet.addEventListener('click',()=>docOpen('selection'));fields.append(sheet);
        fields.append(node('p','事前資料の店舗：'+(extra().preSite||'未設定・現場と原本を照合'),'guide-result'));
        fields.append(node('p','試算シートの⑶を確認。0.45 MPaなど現調票に専用欄がないときは「追加測定」に圧力と流量をセットで記録。原本が空欄・計算エラーなら、他店舗や仮の値を使わずマーフィードへ連絡。','guide-hint'));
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
      if(fieldSets[id]?.length){
        const jump=node('button','現調票のこの欄へ','guide-item-next');jump.type='button';
        jump.addEventListener('click',()=>close(true,nearestSurveyField(card)));card.append(jump);
      }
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
    state.step=i;$('guideNavPanel').open=false;render();await flush();dlg.scrollTop=0;guidePositions.set(getMeta().id,{step:i,top:0});
  }
  let lastSurveyField;
  body.addEventListener('focusin',e=>{if(e.target.dataset.surveyRef)lastSurveyField=e.target;});
  function guideViewport(){
    const box=dlg.getBoundingClientRect(),footer=dlg.querySelector('.guide-footer').getBoundingClientRect();
    return {top:box.top,bottom:Math.min(box.bottom,footer.top)};
  }
  function nearestSurveyField(card){
    const fields=[...card.querySelectorAll('[data-survey-ref]')],{top,bottom}=guideViewport();
    const focused=fields.find(f=>(f===document.activeElement||f===lastSurveyField)&&f.getBoundingClientRect().bottom>top&&f.getBoundingClientRect().top<bottom);
    return (focused||fields.find(f=>f.getBoundingClientRect().bottom>top&&f.getBoundingClientRect().top<bottom)||fields[0])?.dataset.surveyRef;
  }
  function visibleSurveyField(){
    const {top,bottom}=guideViewport(),anchor=top+(bottom-top)*0.32;
    if(body.contains(lastSurveyField||null)){const b=lastSurveyField.getBoundingClientRect();if(b.bottom>top&&b.top<bottom)return lastSurveyField.dataset.surveyRef;}
    const cards=[...body.querySelectorAll('.guide-card')];
    const card=cards.find(c=>{const b=c.getBoundingClientRect();return b.top<=anchor&&b.bottom>anchor;})||
      cards.find(c=>{const b=c.getBoundingClientRect();return b.bottom>top&&b.top<bottom;});
    return card?nearestSurveyField(card):undefined;
  }
  async function close(toSurvey=false,target){

    if(busy)return;busy=true;
    try{if(!await flush())return;guidePositions.set(getMeta().id,{step:state.step,top:dlg.scrollTop});dlg.close();if(toSurvey)openSurvey(target);}finally{busy=false;}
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
  $('guideClose').addEventListener('click',()=>close());$('guideToSurvey').addEventListener('click',()=>close(true,visibleSurveyField()));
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
    sourceMessage();$('guideNavPanel').open=false;render();dlg.showModal();const place=guidePositions.get(getMeta().id);const restore=()=>{dlg.scrollTop=place?.step===state.step?place.top:0};restore();requestAnimationFrame(()=>{if(t===session&&dlg.open)restore()});
    if(ref){try{if(!await readRef())await writeRef(ref)}catch{} }
    else {try{
      const r=await readRef();if(t!==session||!dlg.open||ref||!r)return;
      ref=HWGuide.parseReference(r);state.ref=ref;sourceMessage();render();await flush();restore();
    }catch(e){if(t===session)notice.textContent='現場基準未読込。設定ファイルを選んでください。';}}
  });
  $('openGuide').hidden=false;
}
