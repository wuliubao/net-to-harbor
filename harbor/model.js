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
  const model={mass,measure,ledger};
  if (typeof module!=='undefined' && module.exports) module.exports=model;
  else root.HarborModel=model;
})(globalThis);
