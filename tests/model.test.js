'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ledger, measure, mass } = require('../harbor/model.js');
function close(actual, expected) {
  assert.ok(Math.abs(actual-expected) < 1e-9, actual + ' vs ' + expected);
}
test('第 0 层 · 三个预设', () => {
  assert.equal(ledger(80,24,24).end,80);
  assert.deepEqual(ledger(10,2,24),{available:12,catchT:12,end:0,short:12,change:-10});
  assert.equal(ledger(80,24,0).end,104);
});
test('离散滑块所有组合 · 鱼量守恒、实捕边界和场景容量', () => {
  for(let B=0;B<=160;B++)for(let G=0;G<=40;G++)for(let H=0;H<=60;H++){
    const m=ledger(B,G,H);
    assert.equal(m.catchT+m.end,B+G);
    assert.equal(m.catchT+m.short,H);
    assert.ok(m.catchT<=H && m.end>=0 && m.short>=0);
    const symbols=[Math.min(B,m.end),Math.max(0,m.end-B),m.catchT].reduce((n,v)=>n+Math.ceil(v/4),0);
    assert.ok(symbols<=52);
  }
});
test('第 1 层 · 参照、几何相似与分组估重', () => {
  close(mass(40),.8); close(mass(80),6.4); close(measure(40,10,false).stock,80);
  const split=measure(40,10,true);
  assert.deepEqual(split.lengths,[30,50]);
  close(split.stock,95);close(split.naive,80);close(split.error,15);
});
test('全量尺 · 各半组比按均长估重多 3 L d² 项',()=>{
  for(let L=20;L<=80;L++)for(let n=1;n<=30;n++){
    close(measure(L,n,true).error,0.8*3*L*10**2/40**3*n*10);
    close(measure(L,n,false).stock,.8*(L/40)**3*n*10);
  }
});
