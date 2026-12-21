const test=require('node:test'),assert=require('node:assert/strict'),R=require('../hw-source-read.js');
function rows(flow){return [
 ['HW','事前機器選定・コスト試算シート'],
 ['設置先名称','架空株式会社','入力日','2026/12/18','担当者名','架空営業'],
 ['店舗名','架空店','設置先住所','千葉県','架空市1-2-3'],
 ['用途A','洗車機','50 L','2','20','10','300 回'],
 ['原水 種別','井戸水'],['最低水温','14℃'],['最高水温','17℃'],
 ['動水圧時流量','-','※2',...flow,'合計','30'],
 ['製品型式','HW-14KR2'],['運転圧力','0.40 Mpa'],
 ['機器導入費用','内訳'],['HW-14KR2','1'],['タンク（SLT-1000）','1'],['ポンプ（三相PAZ-4031）','1']
 ]}
test('preselection text extracts explicit model/quantity and high vs low flow without treating salesperson as site contact',()=>{
 const p=R.parseSelection(rows(['8.9 L/分','23.4 L/分']));
 assert.equal(p.required,'23.4');assert.equal(p.preRequiredLow,'8.9');assert.equal(p.preModelQty,'1');assert.equal(p.prePumpQty,'1');assert.match(p.preTank,/SLT-1000.*1基/);assert.match(p.preUsage,/50L\/回.*20回/);assert.equal(p.preContact,undefined);
 const q=R.parseSelection(rows(['#VALUE!','#VALUE!']));assert.equal(q.required,undefined);assert.match(q.preNote,/計算エラー/);
 assert.throws(()=>R.parseSelection([['別の帳票']]));
});
