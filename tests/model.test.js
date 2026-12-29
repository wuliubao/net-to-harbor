'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ledger, measure, mass, growth, capacityTerm, fit, loss, predict, validate, season, compareBays, crossings } = require('../harbor/model.js');
function close(actual, expected) {
  assert.ok(Math.abs(actual-expected) < 1e-9, actual + ' vs ' + expected);
}
test('第 5 层 · 一次风暴、首年收支与三组对照',()=>{
  const [east,west]=compareBays(5,24);
  assert.deepEqual([east.initial,west.initial,east.target,west.target],[80,120,76,114]);
  assert.deepEqual([east.stocks[0],west.stocks[0],east.stocks[1],west.stocks[1]],[75,115,74.4375,115.4375]);
  assert.equal(east.emptyAt,20);assert.equal(west.emptyAt,-1);
  close(east.years[19].catchT,17.832479908753697);
  close(west.stocks[20],119.30846074229353);
  assert.deepEqual([east.recovered,west.recovered],[false,true]);
  for(const b of compareBays(0,24))assert.ok(b.stocks.every(x=>x===b.initial));
  const cut=compareBays(5,20);
  close(cut[0].stocks.at(-1),141.83570785433966);
  close(cut[1].stocks.at(-1),144.4070641573588);
  assert.ok(cut.every(b=>b.recovered))
});
test('第 5 层 · 所有 1023 组参数逐年守恒，恢复只看第 20 年',()=>{
  for(let storm=0;storm<=30;storm++)for(let H=0;H<=32;H++){
    for(const b of compareBays(storm,H)){
      assert.equal(b.stocks.length,21);
      let stock=b.initial-storm;
      for(let j=0;j<20;j++){
        const r=b.years[j];close(r.stock,stock);
        const g=.5*stock*(1-stock/200);close(r.gain,g);
        close(r.catchT,Math.min(stock+g,H));close(r.short+r.catchT,H);
        close(r.stock+r.gain-r.catchT,b.stocks[j+1]);
        stock=Math.max(0,stock+g-H);close(b.stocks[j+1],stock);
        assert.ok(stock>=0&&stock<=200);
        if(r.stock===0)assert.equal(r.end,0)
      }
      assert.equal(b.recovered,stock>=b.initial*.95)
    }
  }
});
test('第 5 层 · 不稳定与稳定平衡、相切、无正平衡、禁捕',()=>{
  assert.deepEqual(crossings(24),[80,120]);
  assert.deepEqual([75,80,85,115,120,125].map(x=>season(x,24).end),[74.4375,80,85.4375,115.4375,120,124.4375]);
  assert.deepEqual(crossings(25),[100]);assert.deepEqual(crossings(26),[]);
  assert.deepEqual(crossings(0),[0,200]);
  assert.ok(season(99,25).end<99&&season(101,25).end<101&&season(101,25).end>100);
  for(let h=0;h<=32;h++){
    for(const b of crossings(h)){close(season(b,h).gain,h);close(season(b,h).end,b)}
    for(let b=1;b<=200;b++){
      assert.equal(Math.sign(season(b,h).change),Math.sign(10000-400*h-(b-100)**2))
    }
  }
});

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
test('第 3 层 · 讲义中的五次调查与三个预设',()=>{
  const m=fit(.5);
  assert.deepEqual(m.points.map(p=>[p.stock,p.observed]),[[20,10],[60,20],[100,26],[140,20],[180,10]]);
  assert.deepEqual(m.points.map(p=>p.u),[18,42,50,42,18]);
  assert.deepEqual(m.points.map(p=>p.residual),[1,-1,1,-1,1]);
  assert.equal(m.sum,1);assert.equal(m.sse,5);
  close(fit(.38).sse,101.6144);close(fit(.5003).sse,4.99940084);
  close(fit(.68).sse,220.5824);
  close(capacityTerm(0),0);close(capacityTerm(200),0);
  for(let B=0;B<=200;B++)close(.5*capacityTerm(B),growth(B).values[2]);
});
test('第 3 层 · 解析解、配方与抵消误差',()=>{
  const m=fit(3340/6676);
  close(m.sumUG,3340);close(m.sumUU,6676);close(m.r,m.bestRate);
  close(m.sse,m.minimum);close(m.minimum,1676-3340**2/6676);
  close(m.points.reduce((s,p)=>s+p.u*p.residual,0),0);
  const zero=fit(86/170);
  close(zero.sum,0);assert.ok(zero.sse>m.minimum);
});
test('第 3 层 · 全部 6001 个刻度的两幅图使用同一损失',()=>{
  let lowest=Infinity,best;
  for(let i=2000;i<=8000;i++){
    const r=i/10000,m=fit(r);
    const direct=2*(10-18*r)**2+2*(20-42*r)**2+(26-50*r)**2;
    close(m.sse,direct);close(loss(r),direct);
    assert.ok(m.sse>=m.minimum&&m.sse<=640);
    if(r>=.499&&r<=.501)assert.ok(m.sse>=4.999&&m.sse<=5.011);
    if(direct<lowest){lowest=direct;best=r}
  }
  assert.equal(best,.5003);
});
test('第 4 层 · 揭晓前只给训练点，揭晓不改变模型',()=>{
  const before=validate(80),after=validate(80,true);
  assert.equal(before.validation,null);assert.equal(before.validationMAE,null);
  assert.deepEqual(before.predictions,after.predictions);
  assert.deepEqual(before.training,after.training);
  assert.deepEqual(before.trainMAE,after.trainMAE);
  assert.equal(before.trainMAE[1],0);
  close(before.bestRate,fit(.38).bestRate);
  for(const d of before.training)close(d.predictions[1],d.observed);
});
test('第 4 层 · 同一组四次新调查与讲义中的三个预设',()=>{
  const {validation,validationMAE}=validate(40,true);
  assert.deepEqual(validation.map(p=>[p.stock,p.observed]),[[40,16],[80,24],[120,24],[160,16]]);
  for(const [b,blue,purple] of [[80,24.0144,24.375],[40,16.0096,14.375],[0,0,10.375]]){
    const v=validate(b,true);
    close(+v.predictions[0].toFixed(4),blue);close(v.predictions[1],purple);
    assert.deepEqual(v.validationMAE,validationMAE);
  }
  close(validationMAE[0],80/6676);close(validationMAE[1],1);
  assert.equal(+validationMAE[0].toFixed(3),.012);
  for(const p of validation){
    assert.ok(p.errors[0]<.016);
    close(p.errors[1],p.stock===40||p.stock===160?1.625:.375);
  }
});
test('第 4 层 · 用对称多项式独立核对插值与外推区间',()=>{
  for(let B=0;B<=200;B++){
    const t=(B-100)/40;
    const [fitValue,interpolated]=predict(B);
    close(fitValue,3340/6676*B*(1-B/200));
    close(interpolated,26+(2*t**4-20*t*t)/3);
    assert.equal(validate(B).outside,B<20||B>180);
    for(const x of [fitValue,interpolated])assert.ok(x>=0&&x<=32);
  }
  assert.deepEqual(predict(0),predict(200))
});
