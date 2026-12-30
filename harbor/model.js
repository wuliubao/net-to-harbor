/* These functions are also used by the numerical tests. Input units are
   tonnes per annual ledger, centimetres, kg and groups of 10,000 fish. */
(function(root) {
  'use strict';
  const mass = length => 0.8 * (length / 40) ** 3;
  function measure(length, shoal, split) {
    const lengths = split ? [length - 10, length + 10] : [length];
    const weights = lengths.map(mass);
    const mean = weights.reduce((a,b)=>a+b,0) / weights.length;
    const scale = shoal * 10000 / 1000;
    return {lengths, weights, mean, stock:mean*scale, naive:mass(length)*scale,
      factor:(length/40)**3, error:(mean-mass(length))*scale};
  }
  function ledger(start, growth, quota) {
    const available = start + growth;
    const catchT = Math.min(available, quota);
    return {available, catchT, end:available-catchT, short:quota-catchT, change:growth-catchT};
  }
  // B is the stock before growth. All three predictions are annual net
  // additions, before harvesting. The closed bay has capacity 200 tonnes.
  function growth(B) {
    const fixed = 24, proportional = 0.3 * B, limited = B * (200 - B) / 400;
    const values = [fixed, proportional, limited];
    const sorted = [...values].sort((a,b)=>a-b);
    const spread = sorted[2] - sorted[0];
    const closest = Math.min(sorted[1] - sorted[0], sorted[2] - sorted[1]);
    return {stock:B, values, spread, closest};
  }
  // One-parameter least squares for the same bay, with K held at 200 t.
  const capacityTerm=B=>B*(200-B)/200;
  const surveys=[[20,10],[60,20],[100,26],[140,20],[180,10]]
    .map(([stock,observed])=>({stock,observed,u:capacityTerm(stock)}));
  const sumUG=surveys.reduce((s,d)=>s+d.u*d.observed,0);
  const sumUU=surveys.reduce((s,d)=>s+d.u*d.u,0);
  const bestRate=sumUG/sumUU;
  const minimum=surveys.reduce((s,d)=>s+(d.observed-bestRate*d.u)**2,0);
  function loss(r){return minimum+sumUU*(r-bestRate)**2}
  function fit(r){
    const points=surveys.map(d=>{
      const predicted=r*d.u, residual=d.observed-predicted;
      return {...d,predicted,residual,square:residual**2};
    });
    const sum=points.reduce((s,d)=>s+d.residual,0);
    const sse=points.reduce((s,d)=>s+d.square,0);
    return {r,points,sum,sse,sumUG,sumUU,bestRate,minimum};
  }
  // Both predictors are fixed by the same five surveys. The four extra
  // observations are used for scoring only, never for fitting.
  const heldOut=[[40,16],[80,24],[120,24],[160,16]];
  function interpolate(B){
    return surveys.reduce((total,{stock:x,observed:y})=>{
      const weight=surveys.reduce((w,{stock:z})=>x===z?w:w*(B-z)/(x-z),1);
      return total+y*weight
    },0)
  }
  const predict=B=>[bestRate*capacityTerm(B),interpolate(B)];
  function score(stock,observed){
    const predictions=predict(stock);
    return {stock,observed,predictions,errors:predictions.map(v=>Math.abs(v-observed))}
  }
  const mae=points=>[0,1].map(i=>points.reduce((s,p)=>s+p.errors[i],0)/points.length);
  function validate(stock,reveal=false){
    const training=surveys.map(d=>score(d.stock,d.observed));
    const validation=reveal?heldOut.map(([x,y])=>score(x,y)):null;
    return {stock,predictions:predict(stock),training,trainMAE:mae(training),
      validation,validationMAE:reveal?mae(validation):null,
      outside:stock<training[0].stock||stock>training.at(-1).stock,bestRate};
  }
  // For this experiment r is rounded to 0.5. Keep the recurrence exact
  // until display, including the last year in which the catch falls short.
  function season(stock,quota){
    const gain=growth(stock).values[2];
    return {stock,gain,...ledger(stock,gain,quota)}
  }
  function compareBays(storm,quota){
    return [80,120].map(initial=>{
      const stocks=[initial-storm],years=[];
      for(let j=0;j<20;j++){
        const entry=season(stocks[j],quota);
        years.push(entry);stocks.push(entry.end)
      }
      const target=initial*.95;
      return {initial,stocks,years,target,recovered:stocks[20]>=target,emptyAt:stocks.indexOf(0)}
    })
  }
  // G(B) = 25 - (B - 100)^2 / 400. These are intersections with H,
  // distinct from the absorbing state at zero when H is positive.
  function crossings(quota){
    if(quota>25)return [];
    if(quota===25)return [100];
    const offset=20*Math.sqrt(25-quota);
    return [100-offset,100+offset]
  }
  // The first year is always fair. Later draws keep or flip the weather.
  // Draw exactly 20 times per path, even if a rule empties the bay.
  function weatherStream(seed,stay=.5){
    const draw=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    return function(){
      let good=draw()<.5;
      return Array.from({length:20},(_,j)=>{
        if(j&&draw()>=stay)good=!good;
        return good?.6:.4
      })
    }
  }
  function weatherPath(quota,rates,threshold=0){
    const stocks=[90],catches=[];
    let first=0,total=0;
    for(const r of rates){
      const b=stocks.at(-1);
      const row=ledger(b,r*(b*(1-b/200)),b<threshold?0:quota);
      stocks.push(row.end);catches.push(row.catchT);
      total+=row.catchT;
      if(!first&&row.end<40)first=catches.length
    }
    return {rates,stocks,catches,first,total,end:stocks.at(-1)}
  }
  function weatherStudy(quota,count,seed=42){
    const weather=weatherStream(seed),traces=[],series=[];
    let fails=0,total=0,end=0;
    for(let i=1;i<=count;i++){
      const path=weatherPath(quota,weather());
      if(i<=24)traces.push(path);
      if(path.first)fails++;
      total+=path.total;end+=path.end;
      if(i%10===0)series.push({n:i,fails,risk:fails/i,meanCatch:total/(20*i),meanEnd:end/i})
    }
    return {quota,count,seed,traces,series,fails,risk:fails/count,meanCatch:total/(20*count),meanEnd:end/count,
      average:weatherPath(quota,Array(20).fill(.5)),worst:weatherPath(quota,Array(20).fill(.4))}
  }
  // Each prefix reports cumulative risk, catch per year and a snapshot
  // of stocks. Count a path once, even after recovery or repeated breaches.
  function hearingStudy(quota,threshold,stay,seed=42){
    if(![quota,threshold,stay].every(Number.isFinite)||quota<0||threshold<0||threshold>200||
       stay<0||stay>1||!Number.isInteger(seed))throw new RangeError('Invalid hearing scenario');
    const count=1000,weather=weatherStream(seed,stay);
    function rule(h,t){
      const years=Array.from({length:20},(_,i)=>({year:i+1,fails:0,catchSum:0,endSum:0,bins:Array(10).fill(0)}));
      return {quota:h,threshold:t,years,final:years.at(-1)}
    }
    function collect(plan,rates){
      const path=weatherPath(plan.quota,rates,plan.threshold);
      let total=0;
      for(const row of plan.years){
        const b=path.stocks[row.year];
        if(path.first&&path.first<=row.year)row.fails++;
        total+=path.catches[row.year-1];
        row.catchSum+=total;row.endSum+=b;
        row.bins[Math.min(9,Math.floor(b/20))]++
      }
      return path
    }
    const fixed=rule(24,0),proposed=rule(quota,threshold);
    let sample;
    for(let id=1;id<=count;id++){
      const rates=weather(),a=collect(fixed,rates),b=collect(proposed,rates);
      // Prefer the first baseline breach for the close-up. Never select
      // the example by the proposed policy's performance.
      if(!sample||(!sample.a.first&&a.first))sample={id,a,b}
    }
    for(const plan of [fixed,proposed])for(const row of plan.years){
      row.risk=row.fails/count;row.passes=row.risk<=.05;
      row.meanCatch=row.catchSum/(count*row.year);row.meanEnd=row.endSum/count
    }
    const lowerBound=Math.max(0,Math.min(90,threshold+.4*capacityTerm(threshold)-quota));
    return {quota,threshold,stay,seed,count,fixed,proposed,sample,lowerBound}
  }
  // Condition on a poor harvest at t=0. "Poor at t" allows a recovery;
  // "poor throughout" follows just the all-poor branch.
  function weatherMemory(p){
    const flip=1-p;
    const years=[{t:0,poor:1,streak:1}];
    for(let t=1;t<=10;t++){
      const prev=years[t-1],stay=prev.poor*p,back=(1-prev.poor)*flip;
      years.push({t,stay,back,poor:stay+back,streak:prev.streak*p})
    }
    return {p,flip,years,straight:years[2].stay,returning:years[2].back,
      either:years[2].poor,randomStart:.5*years[2].streak}
  }
  // Two directed, edge-disjoint routes. Each minimal source/sink cut
  // selects exactly one segment per route, including ties and closures.
  const hours=Object.freeze([1,2,2,3]);
  function harborFlow(n,upgrade=-1){
    const capacity=[14,n,12,10];
    if(upgrade===0||upgrade===1)capacity[upgrade]+=6;
    const routes=[0,2].map(i=>({
      time:hours[i]+hours[i+1],
      limit:Math.min(capacity[i],capacity[i+1])
    }));
    const flow=routes[0].limit+routes[1].limit;
    const cuts=[[0,2],[0,3],[1,2],[1,3]].map(edges=>({
      edges,total:capacity[edges[0]]+capacity[edges[1]]
    }));
    const fastest=routes[0].limit>0&&routes[0].time<=routes[1].time?0:1;
    return {capacity,hours,routes,flow,cuts,fastest,short:Math.max(0,20-flow)}
  }
  function sailingPosition(route,elapsed){
    const first=hours[route*2],second=hours[route*2+1];
    return elapsed<=first?Math.max(0,elapsed)/first:1+Math.min(1,(elapsed-first)/second)
  }
  // Clip the plotting square one resource at a time. Retain each intermediate
  // polygon so the lesson can show exactly which plans a constraint removes.
  function fishPlan(x,y,ice){
    const limits=[[2,1,ice],[1,2,15],[1,1,12]];
    const used=limits.map(([a,b])=>a*x+b*y);
    const excess=limits.map(([, ,c],i)=>Math.max(0,used[i]-c));
    const profit=([u,v])=>5*u+4*v;
    const possible=(u,v)=>u>=0&&v>=0&&limits.every(([a,b,c])=>a*u+b*v<=c+1e-9);
    const cuts=[[[0,0],[12,0],[12,12],[0,12]]];
    for(const [a,b,c] of limits){
      const polygon=cuts.at(-1),next=[];
      for(const [j,[u,v]] of polygon.entries()){
        const [s,t]=polygon[(j+1)%polygon.length];
        const d=a*u+b*v-c,e=a*s+b*t-c;
        if(d<=1e-9)next.push([u,v]);
        if((d>1e-9&&e< -1e-9)||(e>1e-9&&d< -1e-9)){
          const k=d/(d-e);
          next.push([u+k*(s-u),v+k*(t-v)])
        }
      }
      cuts.push(next)
    }
    const lattice=[];
    for(let u=0;u<=12;u++)for(let v=0;v<=12;v++)if(possible(u,v))lattice.push([u,v]);
    function best(points){
      const point=points.reduce((a,b)=>profit(a)>profit(b)?a:b);
      return {point,value:+profit(point).toFixed(9)}
    }
    return {x,y,ice,limits,used,excess,cuts,lattice,value:possible(x,y)?profit([x,y]):null,
      integer:best(lattice),continuous:best(cuts.at(-1))}
  }
  // p is the probability of a good year. With an imperfect forecast the
  // branch weights below are joint probabilities, not posterior odds.
  function forecast(p,fee,hit=1,specificity=1){
    const round=v=>+v.toFixed(10);
    const rent=round(10*p-6*(1-p)),blind=Math.max(0,rent);
    const goodSignal=round(10*p*hit-6*(1-p)*(1-specificity));
    const poorSignal=round(10*p*(1-hit)-6*(1-p)*specificity);
    const informed=round(Math.max(0,goodSignal)+Math.max(0,poorSignal));
    const value=round(informed-blind);
    return {p,fee,rent,blind,goodSignal,poorSignal,informed,value,
      paid:round(informed-fee),net:round(value-fee)}
  }
  // Row = our fleet, column = the other fleet. The fee applies only to a
  // fleet that races. Switching one coordinate keeps the other action fixed.
  function fleetGame(fee){
    const pay=[[4,4],[0,6-fee],[6-fee,0],[2-fee,2-fee]];
    const cells=pay.map(([ours,theirs],index)=>{
      const row=Math.floor(index/2),col=index%2;
      const gain=[pay[2*(1-row)+col][0]-ours,pay[2*row+1-col][1]-theirs];
      const best=gain.map(v=>v<=0);
      return {index,row,col,ours,theirs,total:ours+theirs,gain,best,equilibrium:best[0]&&best[1]}
    });
    return {fee,cells,equilibria:cells.filter(c=>c.equilibrium).map(c=>c.index)}
  }
  // A closed bay with no harvest. Time is in years and rates in tonnes/year.
  const stockAt=t=>200/(1+4*Math.exp(-.5*t));
  function eulerBay(n){
    if(!Number.isInteger(n)||n<1||n>365)throw new RangeError('Expected 1 to 365 steps per year');
    const h=1/n,points=[];
    let b=40,worst=0;
    for(let i=0;i<=8*n;i++){
      // Index the clock directly so even the daily grid ends at exactly 8.
      const t=i/n,exact=stockAt(t),rate=.5*capacityTerm(b);
      const error=b-exact;
      points.push({i,t,b,rate,exact,error});
      if(Math.abs(error)>Math.abs(points[worst].error))worst=i;
      b+=h*rate
    }
    const end=points.at(-1),peak=points[worst];
    return {n,h,points,peak,end,maxError:Math.abs(peak.error)}
  }
  // Two interacting populations. Both rates use the same state.
  function fishRates(x,y){
    return [x*(.8-.04*y),y*(.02*x-.6)]
  }
  function chase(x0,y0){
    if(!Number.isInteger(x0)||x0<15||x0>55||!Number.isInteger(y0)||y0<8||y0>36)
      throw new RangeError('Expected integer indices x = 15..55, y = 8..36');
    const atRest=x0===30&&y0===20;
    function path(steps,rk){
      const h=1/steps,points=[];
      let x=x0,y=y0;
      for(let i=0;i<=20*steps;i++){
        const [dx,dy]=fishRates(x,y);
        points.push({i,t:i/steps,x,y,dx,dy});
        if(i===20*steps)break;
        if(!rk){x+=h*dx;y+=h*dy;continue}
        const [u,v]=fishRates(x+h*dx/2,y+h*dy/2);
        const [a,b]=fishRates(x+h*u/2,y+h*v/2);
        const [c,d]=fishRates(x+h*a,y+h*b);
        x+=h*(dx+2*u+2*a+c)/6;
        y+=h*(dy+2*v+2*b+d)/6
      }
      return points
    }
    const points=path(40,true),coarse=path(5,false),fine=path(40,false);
    // Match the first prey crest to the following predator crest on the
    // 0.025-year grid. Include a stationary maximum at the initial instant.
    function crest(key,start){
      for(let i=start;i<points.length-1;i++){
        const p=points[i];
        if((i?p[key]>=points[i-1][key]:p['d'+key]===0)&&p[key]>points[i+1][key])return p
      }
      return null
    }
    const xPeak=atRest?null:crest('x',0);
    const yPeak=xPeak?crest('y',xPeak.i+1):null;
    return {x0,y0,points,coarse,fine,xPeak,yPeak,equilibrium:atRest}
  }
  // Annual revenue uses a normalized price of 1. Use the factored
  // quadratic to keep the two peaks exact even at half-tonne stocks.
  function steadyPlan(c,minimum,stock){
    if(!(Number.isFinite(c)&&c>=0&&c<200&&Number.isFinite(minimum)&&minimum>0&&minimum<=200))
      throw new RangeError('Expected 0 <= c < 200 and 0 < M <= 200');
    function at(b){
      if(!(Number.isFinite(b)&&b>0&&b<=200))throw new RangeError('Expected 0 < B <= 200');
      const harvest=.5*capacityTerm(b),cost=c*(200-b)/400;
      return {b,harvest,cost,unit:c/b,net:(b-c)*(200-b)/400,feasible:b>=minimum}
    }
    const yieldPeak=at(100),profitPeak=at((200+c)/2);
    const optimum=at(Math.max(minimum,profitPeak.b));
    return {c,minimum,yieldPeak,profitPeak,optimum,probe:stock===undefined?optimum:at(stock)}
  }

  // A single loss comes before the first season. Use the same stock
  // accounting as layer 5 for both policies, including the catch cap.
  function quotaTrial(target,loss){
    if(!(Number.isFinite(target)&&target>0&&target<=200&&Number.isFinite(loss)&&loss>=0&&loss<=target))
      throw new RangeError('Expected 0 <= loss <= target <= 200 and target > 0');
    const quota=.5*capacityTerm(target);
    function follow(feedback){
      const stocks=[target-loss],years=[];
      for(let i=0;i<20;i++){
        const stock=stocks[i],gain=.5*capacityTerm(stock);
        const requested=feedback?Math.max(0,stock+gain-target):quota;
        const row={stock,gain,...ledger(stock,gain,requested)};
        stocks.push(row.end);years.push(row)
      }
      return {stocks,years}
    }
    return {target,loss,quota,fixed:follow(false),feedback:follow(true)}
  }
  const model={mass,measure,ledger,growth,capacityTerm,fit,loss,predict,validate,season,compareBays,crossings,
    weatherStream,weatherPath,weatherStudy,hearingStudy,weatherMemory,harborFlow,sailingPosition,fishPlan,forecast,fleetGame,stockAt,eulerBay,fishRates,chase,steadyPlan,quotaTrial};
  if (typeof module!=='undefined' && module.exports) module.exports=model;
  else root.HarborModel=model;
})(globalThis);
