const test=require('node:test'), assert=require('node:assert/strict'),H=require('../hw-hearing.js');
test('hourly cells map each original hour to exact two halves; no formula cells editable',()=>{
 assert.equal(H.hourRef(0,0),'D23');assert.equal(H.hourRef(11,4),'L34');assert.equal(H.hourRef(12,0),'O23');assert.equal(H.hourRef(23,4),'W34');
 assert.equal(new Set(Array.from({length:24},(_,h)=>H.categories.map((_,i)=>H.hourRef(h,i))).flat()).size,120);
 assert.equal(H.types.O35,undefined);assert.equal(H.types.X40,undefined);
});
test('check actual entries, missing well depth, and hourly totals',()=>{
 const v={F6:'架空',F7:'架空店',T6:'架空様',T7:'2026-12-22',O10:'30',S11:'1',Q13:'1',V13:'1',P20:'08:00',U20:'20:00',O17:'50',O18:'5',O19:'3',D31:'2',D32:'3'};
 const r=H.report(v);assert.ok(r.missing.includes('井戸深さ'));assert.equal(r.sums[0].ok,true);assert.equal(r.sums[0].total,5);
 v.D32='2';assert.match(H.report(v).warn.join(' '),/不一致/);
 assert.equal(H.normalized('不明','water').kind,'text');assert.equal(H.normalized('1','bool').kind,'bool');assert.throws(()=>H.normalized('abc','integer'));assert.throws(()=>H.normalized('1.2','count'));
});
test('survey transfers only applicable fields and exact matching tab, not working hours or guessed information',()=>{
 const r=H.fromSurvey({E8:'2026-12-22',L9:'架空様',E19:'井戸水',F20:'12',H20:'10',L14:'09:00',O14:'18:00',N21:'24.2'});
 assert.deepEqual(r,{T7:'2026-12-22',T6:'架空様',Q12:'12',V12:'10',Q11:'0',S11:'1',U11:'0',W11:'0'});
 assert.equal(H.matchingTab('架空株式会社 北店',[{name:'南店'},{name:'北店'}]),'北店');
});
test('allow the exact unknown mark only on well inputs, retaining numeric Excel values',()=>{
 for(const k of ['Q12','V12']) assert.deepEqual(H.normalized('不明',H.types[k]),{value:'不明',kind:'text'});
 assert.deepEqual(H.normalized('１２.５',H.types.Q12),{value:'12.5',kind:'number'});
 assert.deepEqual(H.normalized('６',H.types.V12),{value:'6',kind:'number'});
 assert.throws(()=>H.normalized('6.5',H.types.V12));
 assert.throws(()=>H.normalized('不明',H.types.O10));
});
