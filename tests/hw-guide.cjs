const test=require('node:test'),assert=require('node:assert/strict'),G=require('../hw-guide.js');
test('all steps are unique and nothing is checked by default',()=>{
 const ids=G.steps.flatMap(s=>s[2].map(x=>x[0]));
 assert.equal(new Set(ids).size,ids.length);assert.equal(G.progress(G.clean()).done,0);assert.ok(ids.length>=40);
});
test('hold and unexplained N/A count as outstanding',()=>{
 const s=G.clean({checks:{kit:'done',selection:'na',contact:'hold',use:'na'},notes:{use:'理由'}});
 assert.equal(G.progress(s).done,2);assert.equal(G.resolved(s,'contact'),false);
});
test('zero is recorded; missing or nonnumeric is not',()=>{assert.equal(G.number('０'),0);assert.equal(G.number(''),null);assert.equal(G.number('-'),null);});
test('no release without reference, adequate photos and measured flow',()=>{
 const s=G.clean({extra:{preModel:'HW-20KP2',photoCount:'14',required:'24.2'}});
 const ref=G.parseReference({schema:'COCOMIFieldGuideReference1',title:'fixture',minPhotos:15,details:Object.fromEntries(G.steps.flatMap(s=>s[2].map(([id])=>[id,'synthetic'])))});
 assert.ok(G.summary(s,{N21:'12.6'},ref).some(x=>x.includes('流量不足')));
 assert.ok(G.summary(s,{N21:'24.2'},ref).some(x=>x.includes('撮影枚数')));
 assert.ok(G.summary(s,{N21:'24.2'},null).some(x=>x.includes('基準ファイル')));
 assert.throws(()=>G.parseReference({schema:'COCOMIFieldGuideReference1',title:'bad',minPhotos:0,details:{kit:'invalid'}}));
 assert.throws(()=>G.parseReference({schema:'COCOMIFieldGuideReference1',title:'bad',minPhotos:15,details:{kit:'incomplete'}}));
});
test('only known keys survive untrusted imported metadata',()=>{
 const s=G.clean({checks:{kit:'done',intruder:'done'},extra:{photoCount:'15',intruder:'bad'},step:99});
 assert.deepEqual(s.checks,{kit:'done'});assert.deepEqual(s.extra,{photoCount:'15'});assert.equal(s.step,0);
});

test('numeric conditions show limits, correct difference, missing and boundary cases',()=>{
 const s=G.clean({extra:{preModel:'HW-20KP2',required:'24.2',flowBasisConfirmed:'yes',photoCount:'15',feedM:'15.1',tankClearCM:'15',drainSlope:'2'}});
 const limits={meterDiameter:20,tankClear:15,drainSlope:2,drainGap:30,feed:15,pure:10,pump:5,out:35,waste:12};
 const r=G.parseReference({schema:'COCOMIFieldGuideReference1',title:'fixture',minPhotos:15,limits,details:Object.fromEntries(G.steps.flatMap(s=>s[2].map(([id])=>[id,'synthetic'])))});
 const read=(vals,id)=>G.assessments(s,vals,r).find(x=>x.id===id);
 assert.equal(read({N21:'24.8'},'flow').state,'clear');
 assert.match(read({N21:'24.8'},'flow').message,/0.6 L\/分/);
 assert.equal(read({N21:'24.2'},'flow').state,'clear');
 assert.equal(read({N21:'24.1'},'flow').state,'over');
 assert.equal(read({N21:''},'flow').state,'unknown');
 assert.equal(read({N28:'15'},'diameter').state,'over');
 assert.equal(read({},'feed').state,'over');
 assert.equal(read({},'tankClear').state,'clear');
 assert.equal(read({},'drainGap').state,'unknown');
 assert.equal(read({},'photos').state,'clear');
 s.extra.required='0';assert.equal(read({N21:'24.8'},'flow').state,'unknown');
});

test('every checklist card has concrete action, record and example',()=>{
 for(const [,,items] of G.steps)for(const [id] of items){assert.equal(G.prompts[id]?.length,3,id);assert.ok(G.prompts[id].every(t=>t.length>7),id);}
});
test('preselection replacement is scoped to the current draft and unknown flow does not inherit another store',()=>{
 const a={preSite:'架空A',preModel:'A',required:'24.2',preNote:'仮定'};
 const b={preSite:'架空B',preModel:'B',preNote:'原本#VALUE!'};
 const s=G.clean({checks:{kit:'done'},notes:{kit:'完了'},extra:{chlorine:'0.2',required:'18.5'}});
 const p=G.applyPreselection(s,a);assert.equal(p.extra.required,'24.2');
 const q=G.applyPreselection(p,b);assert.equal(q.extra.required,undefined);assert.equal(q.extra.preSite,'架空B');assert.equal(q.extra.chlorine,'0.2');assert.equal(q.checks.kit,'done');assert.equal(p.extra.required,'24.2');assert.equal(G.clean(q).extra.preSite,'架空B');
 assert.throws(()=>G.parsePreselection({schema:'COCOMIPreselection1',sites:[{preSite:'架空',required:'#VALUE!'}]}));
 assert.throws(()=>G.parsePreselection({schema:'COCOMIPreselection1',sites:[a,a]}));
});

test('all stages show action, counterpart and escalation conditions; thresholds come from reference',()=>{
 for(const [key] of G.steps){assert.equal(G.keyPoints[key]?.length,4,key);assert.ok(G.keyPoints[key].every(Boolean));}
 assert.match(G.keyPoints.prep[1],/洗濯機/);
 assert.match(G.stageCriteria('route',{limits:{feed:13,out:27}}),/13m以内.*27m以内/);
 assert.match(G.stageCriteria('route',null),/原本確認/);
 assert.match(G.stageCriteria('photo',{minPhotos:17}),/17枚以上/);
});
test('planned contact is only a recognizable appointment name, not an arbitrary value',()=>{
 assert.equal(G.plannedContact('12/22 10:00 テスト様'),'テスト様');
 assert.equal(G.plannedContact('12/23 午後 架空店長'),'架空店長');
 assert.equal(G.plannedContact('未定'),'');
});
test('original PDFs are kept per allowed role in draft, and unrecognized fields are discarded',()=>{
 const data=Buffer.from('%PDF-1.4\nfixture').toString('base64');
 const docs={selection:{name:'架空.pdf',data,gmailId:'abcdef123456',account:'test@example.invalid'},request:{name:'bad.html',data},bad:{name:'x.pdf',data}};
 const clean=G.clean({documents:docs});
 assert.deepEqual(Object.keys(clean.documents),['selection']);
 assert.equal(clean.documents.selection.data,data);
 assert.equal(clean.documents.selection.gmailId,'abcdef123456');
 const fresh=G.clean({});assert.equal(fresh.documents,undefined);
});
test('source candidates fill only named blank fields and never put assumptions into actual measurement cells',()=>{
 const p={preSite:'架空現場',preAddress:'架空住所',preContact:'12/22 10:00 テスト様',preModel:'HW-14KR2',preTank:'SLT-1000（×1基）',prePump:'三相PAZ-4031',preSource:'井戸水',preTds:'150',required:'24.2',preModelQty:'1',prePumpQty:'1'};
 const options=id=>({E13:['本体（HW-14KR2）'],E14:['タンク（SLT-1000）'],E15:['ポンプ（三相PAZ-4031）']}[id]||[]);
 const v=G.prefillCandidates(p,{E11:'既存現場',N21:'12.6'},options);
 assert.equal(v.E11,undefined);assert.equal(v.L9,'テスト様');assert.equal(v.E13,'本体（HW-14KR2）');assert.equal(v.H14,'1');assert.equal(v.H13,'1');assert.equal(v.H15,'1');
 for(const id of ['N21','N25','E19','E8'])assert.equal(v[id],undefined);
});

test('Ishida revised KP and KR comparison uses matching pressure and temperature only',()=>{
 const calc=(extra,vals)=>G.assessments(G.clean({extra}),vals,null,'measure').find(x=>x.id==='flow');
 const kp={flowBasisConfirmed:'yes',preModel:'HW-20KP2',required:'24.2',preRequiredLow:'12',preOpPressure:'0.4'};
 const kr={flowBasisConfirmed:'yes',preModel:'HW-14KR2',required:'24.2',preRequiredLow:'20',preOpPressure:'0.4（機器運転圧力）'};
 assert.equal(calc(kp,{N21:'24.3',N22:'10'}).state,'clear');
 assert.match(calc(kp,{N21:'24.1'}).message,/不足.*マーフィード/);
 assert.equal(calc(kr,{N21:'19.3',N22:'30',N26:'0.4'}).state,'unknown');
 assert.equal(calc(kr,{N23:'21',N22:'25'}).state,'clear');
 assert.equal(calc({...kr,flowBasisConfirmed:''},{N23:'21'}).state,'unknown');
 assert.equal(calc(kr,{N23:'19.3'}).state,'over');
 assert.equal(calc(kr,{N23:'20'}).state,'unknown');
 assert.equal(calc({...kr,preRequiredLow:''},{N23:'99'}).state,'unknown');
 assert.equal(calc({...kr,preOpPressure:''},{N23:'99'}).state,'unknown');
 assert.equal(calc({...kr,preOpPressure:'0.45 MPa',flowMeasuredPressure:'0.450',flowMeasuredRate:'21'},{N22:'25'}).state,'clear');
 assert.equal(calc({...kr,preOpPressure:'0.45',flowMeasuredPressure:'0.4',flowMeasuredRate:'21'},{}).state,'unknown');
 assert.equal(calc({...kr,preModel:''},{N23:'99',N21:'99',E13:'本体（HW-14KR2）'}).state,'unknown');
});

test('a confirmed store-specific pair overrides the unchanged old PDF, never a partial or different-site override',()=>{
 const extra={preSite:'架空A',preAddress:'架空住所1',preModel:'HW-14KR2',preOpPressure:'0.4',preRequiredLow:'9.9',required:'24.2',flowBasisConfirmed:'yes',siteFlowPressure:'0.4',siteFlowRequired:'24.2',siteFlowSource:'2026-12-22 メーカー確認'};
 const calc=(e,v)=>G.flowAssessment(G.clean({extra:e}),v);
 assert.equal(calc(extra,{N23:'20'}).state,'over');
 assert.match(calc(extra,{N23:'20'}).message,/店舗別指定.*24.2/);
 assert.equal(calc(extra,{N23:'24.2'}).state,'unknown');
 assert.equal(calc(extra,{N23:'25',N22:'25'}).state,'clear');
 assert.equal(calc({...extra,siteFlowSource:''},{N23:'25'}).state,'unknown');
 assert.equal(calc({...extra,siteFlowRequired:''},{N23:'25'}).state,'unknown');
 assert.equal(calc({...extra,flowBasisConfirmed:''},{N23:'25'}).state,'unknown');
 const s=G.clean({extra}),d={preSite:'架空別店',preAddress:'架空住所2',preModel:extra.preModel,preOpPressure:'0.4',preRequiredLow:'12'};
 assert.equal(G.applyPreselection(s,d).extra.siteFlowRequired,undefined);
 assert.equal(G.applyPreselection(s,{...d,preSite:extra.preSite,preAddress:extra.preAddress}).extra.siteFlowRequired,'24.2');
 assert.equal(s.extra.preRequiredLow,'9.9');
});

test('KR requires both independent checks and reports each outcome; no green if either is missing',()=>{
 const e={preModel:'HW-14KR2',preOpPressure:'0.4',preRequiredLow:'20',required:'24.2',flowBasisConfirmed:'yes'};
 const run=v=>G.flowAssessment(G.clean({extra:e}),v);
 assert.equal(run({N22:'24.1',N23:'21'}).state,'over');
 assert.equal(run({N22:'25',N23:'19'}).state,'over');
 assert.equal(run({N22:'25'}).state,'unknown');
 assert.equal(run({N23:'21'}).state,'unknown');
 assert.equal(run({N22:'25',N23:'21'}).state,'clear');
 assert.deepEqual(run({N22:'25',N23:'19'}).details.map(d=>d.state),['clear','over']);
});
