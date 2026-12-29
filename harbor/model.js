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
  const model={mass,measure,ledger,growth,capacityTerm,fit,loss,predict,validate,season,compareBays,crossings};
  if (typeof module!=='undefined' && module.exports) module.exports=model;
  else root.HarborModel=model;
})(globalThis);
