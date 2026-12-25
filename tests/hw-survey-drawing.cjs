const test=require('node:test'),assert=require('node:assert/strict');
const {fit,shapeGeometry}=require('../hw-survey-drawing.js');
test('places the full square in the original frame without stretching',()=>{
 const m=fit([100,200,1100,1500],20);
 assert.ok(m.side>920 && m.side<1000);
 assert.equal(m.x+m.side/2,600);
 assert.equal(m.y+m.side/2,850);
});
test('a vertical wall polygon does not require an Excel rotation',()=>{
 const part=shapeGeometry([[501,100],[501,900],[499,900],[499,100]],true);
 assert.equal(part.x,499);assert.equal(part.y,100);
 assert.equal(part.w,2);assert.equal(part.h,800);
 assert.ok(part.geom.includes('<a:close/>'));
 assert.ok(!part.geom.includes('rot='));
});
test('a vertical arrow retains direction and has a nonzero anchor width',()=>{
 const part=shapeGeometry([[500,900],[500,100]],false,true);
 assert.equal(part.x,500);assert.equal(part.w,1);assert.equal(part.h,800);
 assert.equal(part.flip,' flipV="1"');
});
