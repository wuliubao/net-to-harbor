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
  const model={mass,measure,ledger,growth,capacityTerm,fit,loss};
  if (typeof module!=='undefined' && module.exports) module.exports=model;
  else root.HarborModel=model;
})(globalThis);
