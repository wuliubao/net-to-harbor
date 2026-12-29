'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ledger, measure, mass, growth } = require('../harbor/model.js');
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
test('第 2 层 · 唯一观测、封闭空湾与环境容量',()=>{
  assert.deepEqual(growth(80),{stock:80,values:[24,24,24],spread:0,closest:0});
  assert.deepEqual(growth(0).values,[24,0,0]);
  assert.deepEqual(growth(200).values,[24,60,0]);
  assert.equal(growth(100).values[2],25);
});
test('第 2 层 · 区分三个模型要看最近的两种预测',()=>{
  assert.deepEqual(growth(120),{stock:120,values:[24,36,24],spread:12,closest:0});
  assert.deepEqual(growth(160),{stock:160,values:[24,48,16],spread:32,closest:8});
});
test('第 2 层 · 逐吨核对公式、峰值、预测间距和取样范围',()=>{
  for(let B=0;B<=200;B++){
    const {values:[f,p,g],spread,closest}=growth(B);
    close(f,24);close(p,.3*B);close(g,.5*B*(1-B/200));
    assert.ok(g>=0&&g<=25&&p>=0&&p<=60);
    const gaps=[Math.abs(f-p),Math.abs(f-g),Math.abs(p-g)];
    close(closest,Math.min(...gaps));close(spread,Math.max(...gaps));
    assert.equal(closest>=24,B===200);
    assert.equal(closest===0,[0,80,120].includes(B));
  }
});
