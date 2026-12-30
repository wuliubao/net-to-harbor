'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const atlas = require('../harbor/atlas.js');
const { ledger, measure, mass, growth, capacityTerm, fit, loss, predict, validate, season, compareBays, crossings, weatherPath, weatherStudy, weatherStream, hearingStudy, weatherMemory, harborFlow, sailingPosition, fishPlan, forecast, fleetGame, stockAt, eulerBay, fishRates, chase, steadyPlan, quotaTrial } = require('../harbor/model.js');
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

test('第 6 层 · 复现讲义，按路径统计越线且不重复计数',()=>{
  const ten=weatherStudy(24,10),all=weatherStudy(24,1000);
  assert.equal(ten.fails,1);
  assert.equal(ten.traces[2].first,16);
  assert.equal(ten.traces[2].stocks.filter(b=>b<40).length,5);
  close(ten.meanCatch,23.936366272514746);
  close(ten.meanEnd,83.74801429516052);
  assert.equal(all.fails,112);
  close(all.risk,.112);
  close(all.meanCatch,23.67188289920965);
  close(all.meanEnd,92.61085097728088);
  close(all.average.end,108.40577368133233);
  assert.deepEqual(all.traces.slice(0,10),ten.traces);
  assert.deepEqual(all.series[0],ten.series[0]);
  assert.equal(all.traces.length,24);
  assert.equal(all.series[9].fails,13);
  assert.equal(weatherPath(50,[0]).first,0);
  const empty=weatherPath(120,[.4,.6]);
  assert.equal(empty.first,1);
  assert.deepEqual(empty.stocks,[90,0,0]);
  close(empty.total,109.8)
});

test('第 6 层 · 配额共用天气，零次越线与最坏情形分开验证',()=>{
  const high=weatherStudy(24,1000),low=weatherStudy(20,1000),rare=weatherStudy(21,1000);
  const next=weatherStream(42);
  for(const [j,t] of low.traces.entries()){
    assert.deepEqual(t.rates,next());
    assert.deepEqual(t.rates,high.traces[j].rates);
    t.stocks.forEach((b,i)=>assert.ok(b>=low.worst.stocks[i]&&b>=high.traces[j].stocks[i]))
  }
  assert.equal(low.fails,0);
  close(low.meanCatch,20);
  close(low.meanEnd,142.75734016926017);
  close(low.worst.end,83.60036853107341);
  assert.equal(rare.fails,0);
  close(rare.worst.end,28.67022139460566);
  assert.ok(rare.worst.first>0)
});

test('第 6 层 · 所有种子、整数配额和样本刻度逐年独立复算',()=>{
  for(const seed of [42,97,2026])for(let h=12;h<=30;h++){
    const study=weatherStudy(h,1000,seed);
    let state=seed,fails=0,total=0,end=0;
    const coin=()=>((state=(1664525*state+1013904223)%2**32)<2**31);
    assert.equal(study.series.length,100);
    for(let i=1;i<=1000;i++){
      let b=90,good=coin(),hit=false;
      for(let year=1;year<=20;year++){
        if(year>1&&!coin())good=!good;
        const available=b+(good?.6:.4)*(b*(1-b/200));
        total+=Math.min(available,h);
        b=Math.max(0,available-h);
        if(b<40)hit=true
      }
      if(hit)fails++;
      end+=b;
      if(i%10===0){
        const row=study.series[i/10-1];
        assert.equal(row.n,i);
        assert.equal(row.fails,fails);
        close(row.risk,fails/i);
        close(row.meanCatch,total/(20*i));
        close(row.meanEnd,end/i)
      }
    }
  }
});

test('第 7 层 · 三组预设，区分连续歉收、终点歉收与随机起点',()=>{
  for(const [p,straight,back,either] of [[.5,.25,.25,.5],[.8,.64,.04,.68],[.2,.04,.64,.68]]){
    const a=weatherMemory(p);
    close(a.straight,straight);close(a.returning,back);close(a.either,either);
    close(a.randomStart,straight/2);
    close(a.years[0].streak,1);close(a.years[0].poor,1);
    close(a.years[1].poor,p);
    close(a.years[2].streak,straight)
  }
});

test('第 7 层 · 枚举所有天气路径，逐年核对每个滑块刻度',()=>{
  for(let n=10;n<=95;n+=5){
    const p=n/100,{years}=weatherMemory(p);
    assert.equal(years.length,11);
    for(let t=0;t<=10;t++){
      let total=0,poor=0,streak=0,stay=0,back=0;
      // Bit j gives the weather in year j+1. The initial year is poor.
      for(let mask=0;mask<2**t;mask++){
        let prev=true,prob=1;
        for(let j=0;j<t;j++){
          const bad=(mask&(1<<j))===0;
          prob*=bad===prev?p:1-p;
          if(j===t-1&&bad){if(prev)stay+=prob;else back+=prob}
          prev=bad
        }
        total+=prob;
        if(prev)poor+=prob;
        if(!mask)streak+=prob
      }
      const row=years[t];
      assert.equal(row.t,t);close(total,1);close(row.poor,poor);close(row.streak,streak);
      close(row.poor,.5+.5*(2*p-1)**t);
      assert.ok(row.streak<=row.poor);
      if(t){close(row.stay,stay);close(row.back,back)}
    }
  }
});

test('第 8 层 · 航时按段累加，关闭北港后改走南线',()=>{
  const base=harborFlow(8);
  assert.deepEqual(base.routes,[{time:3,limit:8},{time:5,limit:10}]);
  assert.equal(base.fastest,0);
  assert.equal(harborFlow(0).fastest,1);
  for(const [j,stop,end] of [[0,1,3],[1,2,5]]){
    close(sailingPosition(j,0),0);
    close(sailingPosition(j,stop/2),.5);
    close(sailingPosition(j,stop),1);
    close(sailingPosition(j,(stop+end)/2),1.5);
    close(sailingPosition(j,end),2);
    close(sailingPosition(j,6),2)
  }
});

test('第 8 层 · 运力预设、订单缺口与扩建方向',()=>{
  for(const [n,flow,front,rear] of [[8,18,18,24],[14,24,24,24],[20,24,30,24]]){
    assert.equal(harborFlow(n).flow,flow);
    assert.equal(harborFlow(n,0).flow,front);
    assert.equal(harborFlow(n,1).flow,rear)
  }
  assert.equal(harborFlow(8).short,2);
  assert.equal(harborFlow(9).short,1);
  assert.equal(harborFlow(10).short,0);
  assert.equal(harborFlow(14).cuts.filter(c=>c.total===24).length,2)
});

test('第 8 层 · 穷举可行调度与四个割，验证每个刻度和扩建方案',()=>{
  for(let n=0;n<=22;n++)for(const upgrade of [-1,0,1]){
    const {flow,routes,capacity,cuts,short}=harborFlow(n,upgrade);
    const [a,b,c,d]=[upgrade===0?20:14,upgrade===1?n+6:n,12,10];
    assert.deepEqual(capacity,[a,b,c,d]);
    let best=0;
    for(let x=0;x<=a;x++)for(let y=0;y<=c;y++){
      if(x<=b&&y<=d)best=Math.max(best,x+y)
    }
    assert.equal(flow,best);
    assert.equal(short,Math.max(0,20-best));
    assert.equal(routes[0].limit+routes[1].limit,best);
    assert.deepEqual(cuts.map(k=>k.total),[a+c,a+d,b+c,b+d]);
    assert.equal(Math.min(...cuts.map(k=>k.total)),best)
  }
});

test('第 9 层 · 三组订单、拆分收益和四舍五入的代价',()=>{
  for(const [x,y,i,value,whole,continuous] of [[9,0,18,45,51,51],[7,4,18,51,51,51],[8,3,19,52,52,53]]){
    const m=fishPlan(x,y,i);
    assert.deepEqual([m.value,m.integer.value,m.continuous.value],[value,whole,continuous])
  }
  const m=fishPlan(8,4,19);
  close(m.continuous.point[0],23/3);
  close(m.continuous.point[1],11/3);
  assert.deepEqual(m.integer.point,[8,3]);
  assert.deepEqual(m.excess,[1,1,0]);
  assert.equal(m.value,null);
  assert.equal(fishPlan(0,0,18).value,0);
  assert.deepEqual(fishPlan(12,12,10).excess,[26,21,12])
});

test('第 9 层 · 核对每份冰的割线、整数格和连续解的两个上界',()=>{
  const gain=([a,b])=>5*a+4*b;
  for(let i=10;i<=24;i++){
    const {cuts,limits,integer,continuous,lattice}=fishPlan(0,0,i);
    const plans=[];
    for(let x=0;x<=12;x++)for(let y=0;y<=12;y++){
      if(2*x+y<=i&&x+2*y<=15&&x+y<=12)plans.push([x,y])
    }
    assert.deepEqual(lattice,plans);
    assert.equal(integer.value,Math.max(...plans.map(gain)));
    assert.equal(gain(integer.point),integer.value);
    // 2 × ice + labor, or ice + 3 × supply. A feasible vertex reaches the tighter bound.
    close(continuous.value,Math.min(2*i+15,i+36));
    close(gain(continuous.point),continuous.value);
    assert.ok(cuts.at(-1).includes(continuous.point));
    for(const [k,polygon] of cuts.entries())for(const [x,y] of polygon){
      assert.ok(x>=0&&x<=12&&y>=0&&y<=12);
      for(const [a,b,c] of limits.slice(0,k))assert.ok(a*x+b*y<=c+1e-8)
    }
  }
});

test('第 10 层 · 预报价值、费用和租库临界点',()=>{
  for(const [p,fee,rent,blind,informed,value,net] of [
    [0,1,-6,0,0,0,-1],[.375,3.75,0,0,3.75,3.75,0],
    [.5,1,2,2,5,3,2],[.5,3,2,2,5,3,0],[.95,1,9.2,9.2,9.5,.3,-.7],[1,0,10,10,10,0,0]
  ]){
    const r=forecast(p,fee);
    assert.deepEqual([r.rent,r.blind,r.informed,r.value,r.net],[rent,blind,informed,value,net]);
    close(r.paid,r.informed-fee)
  }
});

test('第 10 层 · 枚举整条曲线和所有决策，核对每个可调概率下的打平价格',()=>{
  const points=[];
  for(let j=0;j<=200;j++){
    const p=j/200;
    const plans=[0,10*p,-6*(1-p),10*p-6*(1-p)];
    const best=Math.max(...plans),base=Math.max(plans[0],plans[3]);
    const fee=Math.round((best-base)*100)/100,r=forecast(p,fee);
    close(r.informed,best);close(r.blind,base);
    assert.equal(r.net,0);
    assert.equal(forecast(p,fee+.01).net,-.01);
    if(fee>0)assert.equal(forecast(p,fee-.01).net,.01);
    points.push(r.value)
  }
  assert.equal(Math.max(...points),3.75);
  assert.equal(points.indexOf(3.75),75)
});

test('第 10 层 · 同为八成准确率，误报方向改变信息价值',()=>{
  for(const [hit,specificity,v] of [[.6,1,1],[.8,.8,1.4],[1,.6,1.8]]){
    close((hit+specificity)/2,.8);
    close(forecast(.5,0,hit,specificity).value,v)
  }
  for(const p of [0,.2,.375,.5,.95,1]){
    assert.equal(forecast(p,0,.5,.5).value,0);
    assert.equal(forecast(p,0,0,0).value,forecast(p,0).value)
  }
});

test('第 11 层 · 各自扣费，收益顺序和三个预设与讲义一致',()=>{
  for(const [fee,both,ids] of [[0,2,[3]],[2,0,[0,1,2,3]],[3,-1,[0]]]){
    const {cells,equilibria}=fleetGame(fee);
    assert.deepEqual(cells.map(c=>[c.ours,c.theirs]),[[4,4],[0,6-fee],[6-fee,0],[both,both]]);
    assert.deepEqual(equilibria,ids)
  }
});

test('第 11 层 · 逐列和逐行独立找最大值，平局保留双方的所有最佳回应',()=>{
  for(let tick=0;tick<=8;tick++){
    const f=tick/2,{cells,equilibria}=fleetGame(f);
    const overlaps=[];
    for(const c of cells){
      const column=cells.filter(a=>a.col===c.col),row=cells.filter(a=>a.row===c.row);
      const best=[c.ours===Math.max(...column.map(a=>a.ours)),c.theirs===Math.max(...row.map(a=>a.theirs))];
      assert.deepEqual(c.best,best);
      assert.equal(c.total,c.ours+c.theirs);
      assert.deepEqual(c.gain.map(v=>v||0),[c.row?f-2:2-f,c.col?f-2:2-f].map(v=>v||0));
      if(best.every(Boolean))overlaps.push(c.index)
    }
    assert.deepEqual(equilibria,overlaps);
    assert.deepEqual(equilibria,f===2?[0,1,2,3]:f<2?[3]:[0]);
    assert.equal(Math.max(...cells.map(c=>c.total)),8)
  }
});

test('第 11 层 · 从任一格只走严格增益的一步，至多两次就无人愿意单独改选',()=>{
  for(let fee=0;fee<=4;fee+=.5){
    const {cells}=fleetGame(fee);
    for(const start of cells){
      for(const first of [0,1]){
        let c=start;
        for(const side of [first,1-first]){
          if(c.gain[side]<=0)continue;
          const next=cells[c.index^(side?1:2)];
          assert.equal(side?next.row:next.col,side?c.row:c.col);
          assert.ok(side?next.theirs>c.theirs:next.ours>c.ours);
          c=next
        }
        assert.ok(c.equilibrium)
      }
    }
  }
});

test('第 12 层 · 用起点变化率走一步，按同一时刻的解析解核对',()=>{
  const year=eulerBay(1),month=eulerBay(12);
  assert.equal(stockAt(0),40);
  assert.equal(year.points[0].rate,16);
  assert.equal(year.points[1].b,56);
  close(year.points[1].exact,58.37502654811566);
  close(month.points[1].b,40+16/12);
  close(month.points[12].b,58.15640804776071);
  assert.ok(year.points[1].error<0 && year.end.error>0);
  assert.equal(year.peak.t,3);
  assert.ok(year.maxError>Math.abs(year.end.error))
});

test('第 12 层 · 讲义三种步长和每日更新的八年终值、最大误差与时刻',()=>{
  for(const [n,end,max,i] of [[1,189.6226,5.94,3],[12,186.5939,.4677,34],
    [52,186.4042,.1074,144],[365,186.3557,.0153,1012]]){
    const a=eulerBay(n);
    assert.equal(+a.end.b.toFixed(4),end);
    assert.equal(+a.maxError.toFixed(4),max);
    assert.equal(a.peak.i,i);
    close(a.end.exact,186.34769187171432)
  }
});

test('第 12 层 · 逐点复核每年 1 至 365 步的全部网格，不累计时钟舍入误差',()=>{
  for(const invalid of [0,-1,1.5,366,NaN,Infinity])assert.throws(()=>eulerBay(invalid),RangeError);
  for(let n=1;n<=365;n++){
    const {points,peak,maxError,end}=eulerBay(n);
    assert.equal(points.length,8*n+1);
    assert.equal(end.t,8);
    let worst=0,last=40;
    for(const [i,p] of points.entries()){
      const exact=200*Math.exp(i/(2*n))/(Math.exp(i/(2*n))+4);
      if(i)last+=.5*last*(1-last/200)/n;
      assert.equal(p.t,i/n);
      close(p.b,last);close(p.exact,exact);close(p.error,last-exact);
      assert.ok(p.b>=40&&p.b<200&&p.rate>0);
      worst=Math.max(worst,Math.abs(last-exact))
    }
    close(maxError,worst);close(Math.abs(peak.error),worst)
  }
});

test('第 13 层 · 先算同一时刻的两种速度，再沿各自的方向走',()=>{
  const [dx,dy]=fishRates(40,20);
  close(dx,0);close(dy,4);
  for(const x of [15,30,55])close(fishRates(x,20)[0],0);
  for(const y of [8,20,36])close(fishRates(30,y)[1],0);
  const r=chase(40,32);
  close(r.coarse[1].x,40+.2*(-19.2));close(r.coarse[1].y,32+.2*6.4);
  for(const args of [[14,20],[56,20],[40,7],[40,37],[30.1,20],[30,NaN]])
    assert.throws(()=>chase(...args),RangeError)
});

test('第 13 层 · 对齐讲义终值和峰的先后，平衡点没有孤立的峰',()=>{
  for(const [x,y,X,Y,i,j] of [[40,20,31.9265,25.5647,0,81],[40,32,20.5721,31.2929,326,396]]){
    const r=chase(x,y);
    assert.equal(+r.points[800].x.toFixed(4),X);
    assert.equal(+r.points[800].y.toFixed(4),Y);
    assert.equal(r.xPeak.i,i);assert.equal(r.yPeak.i,j)
  }
  const rest=chase(30,20);
  assert.ok(rest.equilibrium);assert.equal(rest.xPeak,null);assert.equal(rest.yPeak,null);
  for(const path of [rest.points,rest.coarse,rest.fine])
    for(const p of path)assert.deepEqual([p.x,p.y,p.dx,p.dy],[30,20,0,0])
});

test('第 13 层 · 全部 1189 组初值的轨迹、对齐时钟与守恒量',()=>{
  const H=({x,y})=>.02*x-.6*Math.log(x)+.04*y-.8*Math.log(y);
  for(let x=15;x<=55;x++)for(let y=8;y<=36;y++){
    const {points,coarse,fine,xPeak,yPeak,equilibrium}=chase(x,y);
    const h0=H(points[0]);
    assert.equal(points.length,801);assert.equal(fine.length,801);assert.equal(coarse.length,101);
    for(const p of points){
      assert.ok(p.x>0&&p.x<80&&p.y>0&&p.y<50);
      assert.ok(Math.abs(H(p)-h0)<1e-8)
    }
    for(const path of [coarse,fine]){
      const stride=path===coarse?8:1;
      for(const p of path){
        assert.ok(p.x>0&&p.y>0);
        assert.equal(p.t,points[stride*p.i].t)
      }
    }
    if(equilibrium)continue;
    assert.ok(xPeak.t<yPeak.t);
    for(const [p,key] of [[xPeak,'x'],[yPeak,'y']]){
      if(p.i)assert.ok(points[p.i-1][key]<=p[key]);
      assert.ok(p[key]>points[p.i+1][key])
    }
    const drift=path=>Math.abs(H(path.at(-1))-h0);
    assert.ok(drift(coarse)>drift(fine)&&drift(fine)>drift(points))
  }
});

test('第 14 层 · 三组预设与成本、收益分账',()=>{
  for(const [c,m,b,h,j] of [[0,80,100,25,25],[40,80,120,24,16],[40,145,145,19.9375,14.4375]]){
    const {optimum:o}=steadyPlan(c,m);
    close(o.b,b);close(o.harvest,h);close(o.net,j);close(o.cost,h-j);close(o.unit,c/b)
  }
  const {yieldPeak,profitPeak,probe}=steadyPlan(40,145,100);
  close(yieldPeak.harvest,25);close(probe.net,15);
  assert.ok(!probe.feasible&&!profitPeak.feasible);
  close(steadyPlan(100,40,40).probe.net,-24);
  close(steadyPlan(5,40).optimum.b,102.5);
  close(steadyPlan(40,120).optimum.b,120);
  close(steadyPlan(40,200).optimum.net,0);
  for(const args of [[-1,80],[200,80],[40,0],[40,201],[NaN,80],[40,80,0],[40,80,201]])
    assert.throws(()=>steadyPlan(...args),RangeError)
});

test('第 14 层 · 遍历 609 组参数，用半吨网格独立核对连续最优解',()=>{
  for(let c=0;c<=100;c+=5)for(let m=40;m<=180;m+=5){
    const {optimum:o}=steadyPlan(c,m);
    assert.ok(o.feasible);
    let best=-Infinity,where=0;
    for(let b=m;b<=200;b+=.5){
      const j=season(b,0).gain*(1-c/b);
      if(j>best){best=j;where=b}
    }
    close(o.net,best);close(o.b,where);close(season(o.b,o.harvest).end,o.b);
    for(const loss of [0,5,45]){
      const {fixed,feedback}=quotaTrial(o.b,loss);
      for(let i=0;i<20;i++){
        const a=fixed.years[i],b=feedback.years[i];
        close(a.end,season(a.stock,o.harvest).end);
        assert.ok(a.end>=0&&b.end>=0&&b.end<=o.b+1e-9);
        close(b.end,Math.min(o.b,b.stock+b.gain));
        close(b.end+b.catchT,b.stock+b.gain);
        if(!loss){close(a.end,o.b);close(b.end,o.b)}
      }
    }
  }
});

test('第 14 层 · 复现第 5 层，固定配额在分界线两侧的后果不同',()=>{
  const mild=quotaTrial(120,5),hard=quotaTrial(120,45);
  assert.deepEqual(mild.fixed.stocks,compareBays(5,24)[1].stocks);
  assert.deepEqual(hard.fixed.stocks,compareBays(5,24)[0].stocks);
  close(mild.fixed.stocks[1],115.4375);
  close(hard.fixed.stocks.at(-1),0);
  close(hard.feedback.stocks.at(-1),120);
  close(hard.feedback.years[0].catchT,0);
  close(quotaTrial(120,40).fixed.stocks.at(-1),80);
  for(const args of [[0,0],[120,-1],[120,121],[Infinity,5]])assert.throws(()=>quotaTrial(...args),RangeError)
});
test('第 15 层 · 听证会与讲义的两种天气对照一致',()=>{
  for(const [p,fail,catchA,endA,catchB,endB] of [
    [.5,112,23.67188289920965,92.61085097728088,23.5152,111.72346335353413],
    [.8,299,22.147788068656347,76.6815903658304,23.0088,114.57518183456128]
  ]){
    const {fixed,proposed,sample,lowerBound}=hearingStudy(24,80,p);
    assert.equal(sample.id,3);
    assert.equal(sample.a.rates,sample.b.rates);
    assert.equal(sample.a.first,p===.5?16:10);
    assert.equal(sample.b.catches[3],0);
    assert.equal(fixed.final.fails,fail);
    assert.equal(fixed.final.passes,false);
    assert.equal(proposed.final.fails,0);
    assert.equal(proposed.final.passes,true);
    close(lowerBound,75.2);
    close(fixed.final.meanCatch,catchA);close(fixed.final.meanEnd,endA);
    close(proposed.final.meanCatch,catchB);close(proposed.final.meanEnd,endB)
  }
});
test('第 15 层 · 规则相同时二十个年份都配对，第 6 层逐个种子复现',()=>{
  for(const seed of [42,97,2026]){
    const {fixed,proposed}=hearingStudy(24,0,.5,seed);
    assert.deepEqual(fixed,proposed);
    const earlier=weatherStudy(24,1000,seed);
    assert.equal(fixed.final.fails,earlier.fails);
    close(fixed.final.meanCatch,earlier.meanCatch);
    close(fixed.final.meanEnd,earlier.meanEnd)
  }
});
test('第 15 层 · 先判断是否停捕，恰好等于阈值仍捕，实捕受可用量限制',()=>{
  const poor=Array(20).fill(.4);
  assert.equal(weatherPath(24,poor,90).catches[0],24);
  assert.equal(weatherPath(24,poor,91).catches[0],0);
  const empty=weatherPath(200,poor,0);
  close(empty.catches[0],109.8);assert.equal(empty.first,1);
  assert.equal(empty.total,empty.catches[0]);
  const never=hearingStudy(32,200,.95);
  assert.equal(never.proposed.final.meanCatch,0);assert.equal(never.lowerBound,90);
  assert.equal(hearingStudy(24,0,.5).lowerBound,0)
});
test('第 15 层 · 分布逐年合计一千，越线后恢复也不撤销，停捕年计入平均',()=>{
  const {fixed,proposed}=hearingStudy(32,40,.95),end=proposed.final;
  for(const policy of [fixed,proposed]){
    let prior=0;
    for(const row of policy.years){
      assert.equal(row.bins.reduce((x,y)=>x+y),1000);
      assert.ok(row.fails>=prior&&row.fails<=1000);
      assert.ok(row.fails>=row.bins[0]+row.bins[1]);
      prior=row.fails
    }
  }
  assert.equal(end.fails,1000);
  assert.ok(end.bins[0]+end.bins[1]<end.fails);
  assert.deepEqual(proposed.years[0].bins,[0,0,0,511,489,0,0,0,0,0]);
  assert.deepEqual(end.bins,[0,497,503,0,0,0,0,0,0,0]);
  close(end.meanCatch,20.7152)
});
test('第 15 层 · 年末 40 吨不越线，恰好 5% 通过筛选',()=>{
  // Use the unrounded available stock to hit exactly 40 in floating point.
  const available=weatherPath(0,[.4]).end;
  const edge=weatherPath(available-40,[.4]);
  assert.equal(edge.end,40);assert.equal(edge.first,0);
  assert.equal(weatherPath(available-40+1e-6,[.4]).first,1);
  const on=hearingStudy(24,0,.35,4).proposed.final,above=hearingStudy(24,0,.35,5).proposed.final;
  assert.equal(on.fails,50);assert.equal(on.passes,true);
  assert.equal(above.fails,51);assert.equal(above.passes,false)
});
test('第 15 层 · 首年丰歉各半，保持与交替使用相同的抽样位置',()=>{
  const same=weatherStream(97,1),flip=weatherStream(97,0),coin=weatherStream(97);
  for(let i=0;i<25;i++){
    const a=same(),b=flip(),c=coin();
    assert.ok(a.every(x=>x===c[0]));
    assert.ok(b.every((x,j)=>x===(j%2?1-c[0]:c[0])))
  }
  for(const args of [[-1,80,.5],[24,201,.5],[24,80,1.1],[24,80,.5,.1]]){
    assert.throws(()=>hearingStudy(...args),RangeError)
  }
});
test('全景地图 · 六类证据覆盖全部 16 层，每层都有独立目标、反例和补采建议',()=>{
  const {groups,entries}=atlas;
  assert.equal(groups.length,6);
  assert.equal(entries.length,16);
  assert.deepEqual(groups.flatMap(([,ids])=>ids).sort((a,b)=>a-b),entries.map(e=>e.id));
  groups.forEach(([,ids],i)=>{
    assert.equal(new Set(ids.map(id=>entries[id].goal)).size,ids.length);
    for(const id of ids){
      const m=entries[id];
      assert.equal(m.group,i);
      for(const key of ['method','goal','rule','reason','example','collect'])assert.ok(m[key]?.trim(),key+' '+id);
      assert.ok(entries[m.next]&&m.next!==id)
    }
  })
});
test('全景地图 · 收藏链接按编号还原，课程链接仍交给原来的路由',()=>{
  assert.equal(atlas.parse('#map'),3);
  for(const {id} of atlas.entries){
    assert.equal(atlas.parse('#map/'+id),id);
    assert.equal(atlas.parse('#layer'+id),null)
  }
  assert.equal(atlas.parse('#map/16'),3);
  for(const hash of ['','#map/2x','#map/-1','#map/1/2'])assert.equal(atlas.parse(hash),null)
});
test('全景地图 · 六道迁移题各有三个不同方法，正确答案覆盖六类证据',()=>{
  const answers=new Set();
  for(const [question,answer,x,y,explain] of atlas.practice){
    assert.equal(new Set([answer,x,y]).size,3);
    assert.ok(question&&explain&&atlas.entries[x]&&atlas.entries[y]);
    answers.add(atlas.entries[answer].group)
  }
  assert.equal(answers.size,atlas.groups.length)
});
test('全景地图 · 反例读数与原实验一致',()=>{
  const value=fishPlan(7,4,18).value;
  assert.equal(value,51);
  assert.ok(atlas.entries[9].example.includes(String(value)));
  for(const p of [.5,.8]){
    const r=hearingStudy(24,80,p);
    const diff=Math.abs(r.proposed.final.meanCatch-r.fixed.final.meanCatch);
    assert.ok(atlas.entries[15].example.includes(diff.toFixed(3)))
  }
});
