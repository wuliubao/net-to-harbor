(function(){
  'use strict';
  const $=id=>document.getElementById(id), fmt=(x,d=4)=>String(+x.toFixed(d));
  const ice='#aee8ff',mint='#5cebc0',orange='#ffb46d',blue='#67cfff';
  const lessons=[
    {title:'捕走 24 吨，明年还剩多少？',label:'第 0 层　/　一网鱼',topic:'存量与流量',intro:'渔船拿到一份年度配额。先让海里的鱼自然生长，再下网。按播放看一年的收支，或拖动滑块，看看配额能不能捕满。',
    steps:['年初','生长','捕捞','年末'],controls:[['年初鱼量','吨',0,160],['全年净增','吨',0,40],['捕捞配额','吨',0,60]],
    cases:[['收支相抵',0,80,24,24],['配额落空',2,10,2,24],['休渔一年',3,80,24,0]],
    limits:'只结算这一年。净增量来自一条给定记录，含自然出生与死亡，暂不计迁徙。先增长、再捕捞。实际捕捞还要受船只、天气等限制，这里假设有多少就能捕多少。不要把固定的净增量直接套到下一年。'},
    {title:'鱼的长度翻倍，重量也翻倍吗？',label:'第 1 层　/　用尺子称重',topic:'几何相似与尺度',intro:'调查船称过一条长 40 厘米、重 0.8 千克的鱼。假设其他鱼形状相似、密度相同，用一把尺子就能估计整个鱼群的重量。',
    steps:['量长度','算体积','估总重','分组算'],controls:[['鱼长','厘米',20,80],['鱼群规模','万条',1,30]],
    cases:[['参照鱼',0,40,10],['长度翻倍',1,80,10],['大小各半',3,40,10]],
    limits:'每个长度都以尾端到吻端为准。分组画面会自动调整取景，以便同时看清大小两种鱼。假设同形、同密度，数量准确且样本有代表性。前三步假设所有鱼等长，最后一步假设鱼群各有一半比平均长度长、短 10 厘米。模型给出的是估计值，真实场景要采集更多长度和重量做验证。'},
    {title:'一年能长 24 吨，年年都行吗？',label:'第 2 层　/　给增长画一条线',topic:'用边界检验增长模型',
    intro:'调查船只有一条记录。年初有 80 吨鱼，一年净增 24 吨。三位船长各画了一条线。拖动取样线，找出他们意见不同的地方。',
    steps:['看记录','试空湾','到上限','再采样'],controls:[['年初鱼量','吨',0,200]],samples:[80,0,200,160],
    cases:[['唯一记录',0,80],['一条不剩',1,0],['达到容量',2,200]],
    limits:'只看捕捞前一年的自然净增量。假设海湾封闭，没有迁入、迁出和投苗。把环境容量 K 暂定为 200 吨，达到容量时净增长为 0。三个公式都是候选。这里没有考虑温度、食物变化或测量误差。还要在不同存量下采样，才能检验绿线和其中的参数 0.5。'}
  ];
  let pythonSource='',layer=0,step=0,p=[],scene=null,motionOff=matchMedia('(prefers-reduced-motion: reduce)').matches,wire=false,timer=0,choice=-1;
  const icon=paused=>`<svg viewBox="0 0 20 20" aria-hidden="true">${paused?'<path fill="currentColor" stroke="none" d="M5 3l12 7-12 7Z"/>':'<path fill="currentColor" stroke="none" d="M4 3h4v14H4zM12 3h4v14h-4z"/>'}</svg>`;
  const plot=createGrowthPlot($('growthPlot'),B=>{stop();choice=-1;p[0]=B;render()});
  let separate=false;
  function plotView(on){
    separate=on;plot.view(on);
    const label=on?'叠合对比':'三维分层';
    $('split').setAttribute('aria-pressed',String(on));
    $('split').setAttribute('aria-label',label);
    $('split').querySelector('span').textContent=label;
  }
  function init(){
    stop();layer=Math.max(0,lessons.findIndex((_,j)=>location.hash==='#layer'+j));step=0;choice=-1;
    const l=lessons[layer];p=l.cases[0].slice(2);
    ['intro','label','topic','limits'].forEach(k=>$(k).textContent=l[k]);$('question').textContent=l.title;
    document.title=l.label+' · 从一网鱼到一座渔港';
    lessons.forEach((_,j)=>$('nav'+j).removeAttribute('aria-current'));
    $('nav'+layer).setAttribute('aria-current','page');
    $('stage').classList.toggle('measure',layer===1);
    $('stage').classList.toggle('growth',layer===2);
    $('growthPlot').hidden=layer!==2;
    $('world').tabIndex=layer===2?-1:0;
    $('world').setAttribute('aria-hidden',String(layer===2));
    plotView(false);
    $('steps').innerHTML=l.steps.map((t,j)=>`<button data-s="${j}"><b>0${j+1}</b>${t}</button>`).join('');
    $('sliders').style.setProperty('--cols',l.controls.length);
    $('sliders').innerHTML=l.controls.map(([n,u,min,max],j)=>`<label><span><span id="param${j}">${n}</span><output id="val${j}"></output></span><input type="range" min="${min}" max="${max}" aria-label="${n}" id="paramSlider${j}"></label>`).join('');
    l.controls.forEach((c,j)=>$('paramSlider'+j).oninput=e=>{
      stop();choice=-1;p[j]=Number(e.target.value);
      if(!layer)step=Math.max(step,j);
      render()
    });
    $('presets').innerHTML=l.cases.map(([name],j)=>`<button data-case="${j}">${name}</button>`).join('');
    if(!scene){
      try{scene=harborScene($('world'))}catch(e){console.warn('3D',e);fallback()}
    }
    $('motion').hidden=!!layer||!scene;
    $('wire').hidden=layer===2||!scene;
    $('camera').hidden=!scene;
    $('split').hidden=layer!==2||!scene;
    $('fallback').hidden=!!scene||layer===2;
    if(wire)toggleWire();render();window.scrollTo(0,0);
  }
  function fallback(){
    scene=null;$('fallback').hidden=layer===2;
    plotView(false);$('split').hidden=true;
    $('wire').hidden=$('camera').hidden=$('motion').hidden=true;$('hint').textContent='';
  }
  function flat(m){
    let shapes='';
    if(!layer){
      const number=[p[0],m.available,m.catchT,m.end][step];
      shapes=Array.from({length:Math.ceil(number/4)},(_,j)=>`<g transform="translate(${55+j%10*56},${78+Math.floor(j/10)*32})"><path fill="${step===2?orange:mint}" d="M-14 0Q0-15 18 0Q0 15 -14 0L-22 8V-8Z"/></g>`).join('')
    }else shapes=m.lengths.map((L,j)=>`<g transform="translate(310 ${m.lengths.length===1?148:105+j*79}) scale(${L/50})"><path d="M-95 0Q0-55 115 0Q0 55-95 0L-126 28L-116 0L-126-28Z" fill="${j?mint:ice}"/><circle cx="78" cy="-4" r="4" fill="#112639"/></g>`).join('');
    $('world').innerHTML=`<svg viewBox="0 0 620 300" width="100%" height="100%">${shapes}</svg>`;
  }
  function lesson0(){
    const [B,G,H]=p,m=HarborModel.ledger(...p);
    const heading=['先数一数，海里有多少鱼','把今年多出来的鱼加进去','配额是上限，鱼够吗？','把留下的鱼记到下一年'][step];
    const text=[
      `在同一时刻清点，东湾共有 ${B} 吨鱼。这个数叫存量。先记好起点，再看一年里发生了什么。`,
      `一年里自然增长的部分扣除自然死亡后，还多了 ${G} 吨。绿色鱼形代表新增量，和年初的鱼合起来共有 ${m.available} 吨。`,
      m.short?`配额有 ${H} 吨，海里却只有 ${m.available} 吨。即使把鱼全捕走，仍有 ${m.short} 吨配额用不上。`:`网里最多能带走 ${H} 吨。海里有 ${m.available} 吨，所以本年实捕 ${m.catchT} 吨。把配额调高，再试试「配额落空」。`,
      `${m.change===0?'这一年净增恰好抵消了捕捞。':`这一年鱼量比年初${m.change>0?'多':'少'}了 ${Math.abs(m.change)} 吨。`}明年的期初存量是 ${m.end} 吨，明年的净增还得重新调查。`
    ][step];
    return {m,heading,text,
      hud:[['年初存量',B],['捕捞前存量',m.available],['实际捕捞',m.catchT],['年末存量',m.end]][step].concat('吨'),
      formula:['存量 B　·　在某个时刻清点','可捕量 = 年初存量 + 净增量','实捕 = min(配额, 可捕量)','年末 = 年初 + 净增 − 实捕'][step],
      value:[`B = ${B} 吨`,`${B} + ${G} = ${m.available} 吨`,`min(${H}, ${m.available}) = ${m.catchT} 吨`,`${B} + ${G} − ${m.catchT} = ${m.end} 吨`][step],
      rows:[['年初存量',B,ice],['自然净增',G,mint],['实际捕走',m.catchT,orange],['年末余量',m.end,blue]],
      key:step===2?[[ice,'留下'],[orange,'本次捕走']]:step===1?[[ice,'年初'],[mint,'新增']]:[[ice,'每个完整鱼形约 4 吨']],
      quiz:['若年初有 10 吨，净增 2 吨，配额有 24 吨，最多能捕多少？',['2 吨','12 吨','24 吨'],1,'先算可捕量 10 + 2 = 12 吨，实捕取它与 24 吨中的较小值。'],
      code:[`B, G, H = ${B}, ${G}, ${H}`,'available = B + G','caught = min(H, available)','end = available - caught','print(caught, end)'],line:step}
  }
  function lesson1(){
    const [L,N]=p,m=HarborModel.measure(L,N,step===3),q=fmt(L/40);
    const [a,b]=m.lengths;
    const heading=['从一条称过的鱼开始','长度变化，三个方向一起变','把一条鱼换算成整群鱼','平均长度，能代表平均重量吗？'][step];
    const text=[
      `量尺从尾尖到鱼嘴。这条样本长 ${L} 厘米，是参照鱼的 ${q} 倍。试着切到「长度翻倍」，再转动画面看鱼身的厚度。`,
      `长、宽、厚都变成原来的 ${q} 倍。体积变为 ${fmt(m.factor)} 倍，密度相同，重量也就变成 ${fmt(m.factor)} 倍。${L===80?'方框里的 8 个小格展示了这个倍数。':''}`,
      `先假设所有鱼都一样长。每条鱼约重 ${fmt(m.mean)} 千克，乘上 ${N} 万条，再除以 1000，就得到海湾的存量。`,
      `上方小鱼长 ${a} 厘米，下方大鱼长 ${b} 厘米，各占一半。若都按 ${L} 厘米来算，只得到 ${fmt(m.naive)} 吨，比逐组估重少了 ${fmt(m.error)} 吨。`
    ][step];
    const code=[`L, n = ${L}, ${N} * 10000`,'def kg(x): return 0.8 * (x/40)**3',step===3?'mean = (kg(L-10) + kg(L+10)) / 2':'mean = kg(L)','tonnes = n * mean / 1000','print(round(tonnes, 5))'];
    return {m,heading,text,hud:step===3?['分组估重',fmt(m.stock),'吨']:step===2?['鱼群总重',fmt(m.stock),'吨']:['单鱼重量',fmt(m.mean),'千克'],
      formula:['长度比 = 样本长度 ÷ 40','重量 = 0.8 × 长度比³','总吨数 = 单鱼千克数 × 条数 ÷ 1000','先分别估重，再按数量求平均'][step],
      value:[`${L} ÷ 40 = ${q}`,`0.8 × ${q}³ ≈ ${fmt(m.mean)} 千克`,`${fmt(m.mean)} × ${N*10000} ÷ 1000 ≈ ${fmt(m.stock)} 吨`,`(${fmt(m.weights[0])} + ${fmt(m.weights[1]||0)}) ÷ 2 ≈ ${fmt(m.mean)} 千克`][step],
      rows:step===3?[['按均长算',m.naive,orange],['按组算',m.stock,mint],['漏算',m.error,blue]]:[['参照总重',N*8,ice],['按长度正比',N*8*L/40,orange],['按体积正比',m.stock,mint]],
      key:[[mint,step===3?`量尺对应大鱼 · ${b} 厘米`:`尾尖至吻端 · ${L} 厘米`]],
      quiz:['参照鱼长 40 厘米、重 0.8 千克。同形、同密度的 80 厘米鱼有多重？',['1.6 千克','3.2 千克','6.4 千克'],2,'三个方向都扩大 2 倍，所以要乘 2 × 2 × 2，得到 6.4 千克。'],
      code,line:[0,1,3,2][step]}
  }
  function lesson2(){
    const [B]=p, m=HarborModel.growth(B), [fixed,rate,limited]=m.values;
    const colors=plot.colors;
    const sampling={
      80:'三种预测都等于 24 吨。回到这条记录，仍然看不出哪一种解释更好。',
      120:'紫线预测净增 36 吨，橙线和绿线却都给出 24 吨。只看最高与最低的差距，会漏掉这次重合。',
      160:'三种预测两两分开。再试 120 吨，看看哪两条重合。通过两个边界只能暂时保留绿线，还得用新数据检验它的弯曲程度。',
      200:'在这 201 个取样点中，这里的最小间距最大，达到 24 吨。不过，检验绿线怎样弯，还得在空湾和满湾之间取样。'
    };
    const heading=['一个点，三种解释','海里一条鱼也没有呢？','海湾装得下多少鱼？','下一次，去哪里采样？'][step];
    const text=[
      B===80?'三条线在这里相交。每年固定增加 24 吨、每年增加三成、随拥挤程度减速，都能解释这条记录。试着把取样线拖到左端。':
        `年初有 ${B} 吨鱼，三位船长的预测最多相差 ${fmt(m.spread)} 吨。只有 80 吨时的净增量来自调查，其他彩点都是模型预测。`,
      B===0?'湾外没有鱼游进来。海里已经没鱼了，明年谁来繁殖？橙线仍预测净增 24 吨，所以固定增长不符合这个条件。':
        `现在等比例模型预测净增 ${fmt(rate)} 吨。把年初鱼量降到 0 吨，看看哪条线仍然离地。封闭海湾没有外来补充。`,
      B===200?'假设 200 吨是环境容量，此时出生与死亡相抵。紫线仍预测净增 60 吨，只有绿线回到 0，符合两个边界。':
        `绿线把拥挤算进去了。年初有 ${B} 吨鱼，离容量上限还差 ${200-B} 吨。把鱼量调到 200 吨，看看哪条线落回 0。`,
      sampling[B]??
        (m.closest===0?'这里至少有两种预测重合。':'这里三种预测各不相同。')+'把三种预测从小到大排列，看看最近的两个数相差多少。差距越大，越容易用观测区分。'
    ][step];
    const quiz=[
      ['只凭 80 吨净增 24 吨这条记录，能选出唯一的模型吗？',['能，选橙线','能，选绿线','还不能'],2,'三种模型在这个点的预测都是 24 吨。换一个起点才能看出差别。'],
      ['没有外来补充，年初鱼量为 0 时，哪条线最先出局？',['固定增长','等比例增长','容量受限'],0,'固定增长始终给出 24 吨，另外两条线都从 0 出发。'],
      ['哪种模型在空湾和达到环境容量时，净增量都为 0？',['固定增长','容量受限','等比例增长'],1,'B 为 0 或 200 时，绿线公式中都有一个因子为 0。其他鱼量还要再验证。'],
      ['下面哪个起点能让三种预测互不相同？',['80 吨','120 吨','160 吨'],2,
        ['三条线在同一点相交。换个起点再试。','橙线和绿线仍然重合。试试更大的鱼量。','分别净增 24、48、16 吨。下一层用观测数据估计绿线里的 0.5。'][choice]]
    ][step];
    const code=[`B = ${B}`,'fixed = 24','rate = 0.3 * B','limited = 0.5 * B * (1 - B / 200)',
      'values = [fixed, rate, limited]','print([round(x, 4) for x in values])','a, b, c = sorted(values)',
      step===3?'print(round(min(b - a, c - b), 4))':'print(round(c - a, 4))'];
    return {m,heading,text,hud:['年初鱼量',B,'吨'],
      formula:step===3?'最近两种预测相差多少？':'净增量 G · 最高预测 − 最低预测',
      value:step===3?`最小间距 = ${fmt(m.closest)} 吨`:`${fmt(Math.max(...m.values))} − ${fmt(Math.min(...m.values))} = ${fmt(m.spread)} 吨`,
      rows:[['固定　24',fixed,colors[0]],['比例　0.3B',rate,colors[1]],['容量　0.5B(1 − B/200)',limited,colors[2]]],
      key:['固定','比例','容量'].map((name,i)=>[colors[i],`${name} ${fmt(m.values[i])} 吨`]),
      quiz,code,line:[5,1,3,7][step]}
  }
  function render(){
    const l=lessons[layer],d=[lesson0,lesson1,lesson2][layer]();
    if(layer)$('question').textContent=l.title;
    else $('question').textContent='配额 '+p[2]+' 吨，明年还剩多少鱼？';
    const [label,val,unit]=d.hud;
    $('hudlabel').textContent=label;$('hudvalue').innerHTML=`${val}<small>${unit}</small>`;
    $('heading').textContent=d.heading;$('explain').textContent=d.text;$('count').textContent=`0${step+1} / 04`;
    $('formula').textContent=d.formula;$('substitution').textContent=d.value;
    const mx=layer===2?60:Math.max(1,...d.rows.map(r=>r[1]));
    $('accounts').classList.toggle('predictions',layer===2);
    $('accounts').innerHTML=d.rows.map(([n,v,c])=>`<div class="row" style="--color:${c}"><span>${n}</span><div class="line"><i style="width:${100*v/mx}%"></i></div><b>${fmt(v,layer===2?4:3)} 吨</b></div>`).join('');
    $('legend').innerHTML=d.key.map(([c,s])=>`<span><i style="background:${c}"></i>${s}</span>`).join('');
    $('hint').textContent=layer===2?(separate?'拖圆点取样 · 拖空白处旋转':scene?'拖动虚线取样':'平面图 · 拖动虚线取样'):scene?'拖动旋转 · 滚轮缩放':'';
    $('param0').textContent=layer===1&&step===3?'平均鱼长':l.controls[0][0];
    $('paramSlider0').setAttribute('aria-label',$('param0').textContent);
    l.controls.forEach(([,u,min,max],j)=>{
      const el=$('paramSlider'+j);el.value=p[j];el.style.setProperty('--fill',100*(p[j]-min)/(max-min)+'%');$('val'+j).textContent=p[j]+' '+u;
    });
    const [ask,options,correct,why]=d.quiz;
    if($('guess').textContent!==ask){
      $('guess').textContent=ask;
      $('choices').innerHTML=options.map((v,j)=>`<button data-answer="${j}">${v}</button>`).join('')
    }
    $('reply').className=choice===correct?'good':'';
    $('reply').textContent=choice<0?'':(choice===correct?'答对了。':'再想一步。')+why;
    function mark(parent,check){
      [...$(parent).children].forEach((btn,j)=>{btn.classList.toggle('active',check(j));btn.setAttribute('aria-pressed',String(check(j)))})
    }
    mark('steps',j=>step===j);mark('choices',j=>choice===j);
    mark('presets',j=>l.cases[j].slice(2).every((v,k)=>v===p[k])&&(layer!==1||l.cases[j][1]===step));
    $('back').disabled=step===0&&!layer;
    $('back').textContent=step===0&&layer?'回到第 '+(layer-1)+' 层':'上一步';
    $('advance').textContent=step===3?(layer<lessons.length-1?'进入第 '+(layer+1)+' 层':'继续第 '+(layer+1)+' 层 · 讲义'):'下一步';
    $('copy').textContent='复制代码';$('python').textContent=pythonSource=d.code.join('\n');
    if(window.NV)NV.code($('python'),d.code.map(s=>[s]),[d.line]);
    $('motion').innerHTML=icon(motionOff);
    $('motion').title=motionOff?'恢复场景动效':'暂停场景动效';$('motion').setAttribute('aria-label',$('motion').title);
    if(scene)try{scene.update({layer,p,step,m:d.m,plot})}catch(e){console.warn(e);fallback()}
    if(!scene){
      if(layer===2){$('world').replaceChildren();plot.draw(d.m,null)}
      else flat(d.m)
    }
  }
  new ResizeObserver(()=>{if(layer===2&&!scene)plot.draw(HarborModel.growth(p[0]),null)}).observe($('growthPlot'));
  function setStep(j){
    step=j;
    if(layer===2){p[0]=lessons[layer].samples[j];choice=-1}
    render()
  }
  function stop(){clearInterval(timer);timer=0;playLabel()}
  function playLabel(){
    $('play').innerHTML=icon(!timer);$('play').title=timer?'暂停步骤':'播放步骤';
    $('play').setAttribute('aria-label',$('play').title)
  }
  $('play').onclick=()=>{
    if(timer){stop();return}
    if(step===3)setStep(0);else setStep(step+1);
    if(step!==3)timer=setInterval(()=>{setStep(step+1);if(step===3)stop()},2500);
    playLabel()
  };
  $('back').onclick=()=>{stop();if(step)setStep(step-1);else location.hash='layer'+(layer-1)};
  $('advance').onclick=()=>{stop();if(step<3)setStep(step+1);else if(layer<lessons.length-1)location.hash='layer'+(layer+1);else openBook('#layer'+(layer+1))};
  $('steps').onclick=e=>{let b=e.target.closest('button');if(b){stop();setStep(+b.dataset.s)}};
  $('presets').onclick=e=>{
    let b=e.target.closest('button');if(!b)return;
    stop();const [,s,...values]=lessons[layer].cases[+b.dataset.case];
    p=values;choice=-1;setStep(s);scene?.home()
  };
  $('choices').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    stop();choice=+b.dataset.answer;
    if(layer===2&&step===3)p[0]=[80,120,160][choice];
    render()
  };
  function toggleWire(){wire=!wire;scene?.wire(wire);$('wire').setAttribute('aria-pressed',String(wire))}
  $('wire').onclick=toggleWire;
  $('split').onclick=()=>{stop();plotView(!separate);render()};
  $('camera').onclick=()=>{
    if(layer===2){stop();plotView(separate);setStep(step)}
    else scene?.home()
  };
  $('motion').onclick=()=>{motionOff=!motionOff;scene?.pause(motionOff);render()};
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(pythonSource);$('copy').textContent='已复制'}
    catch{let range=document.createRange();range.selectNodeContents($('python'));let s=getSelection();s.removeAllRanges();s.addRange(range);$('copy').textContent=document.execCommand('copy')?'已复制':'已选中，请复制'}
  };
  function openBook(hash=''){
    const link=$('book').getAttribute('href')+hash;location.href=link;
  }
  addEventListener('hashchange',init);init()
})();
