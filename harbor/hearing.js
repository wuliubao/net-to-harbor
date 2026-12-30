window.createHearingLab=function(host,refresh,edit){
  'use strict';
  const $=id=>document.getElementById(id),mark=$('hearingMark');
  const amber='#ffb569',mint='#5cebc0',red='#ff9089',white='#f1fbff',dim='#aac6d9',blue='#72d7ff';
  const fmt=(x,n=4)=>String(+x.toFixed(n)),pct=x=>fmt(100*x,1)+'%';
  const delta=x=>Math.abs(x)<1e-9?'两案持平':'B 比 A '+(x>0?'多捕':'少捕')+' '+(Math.abs(x)<.00005?'不足 0.0001':fmt(Math.abs(x)))+' 吨';
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const seeds=[42,97,2026],cache=new Map();
  let seed=42,year=20,bin=5,current,timer=0,axis,drag=null,tank,towers;
  function study(h,t,p){
    const key=[h,t,p,seed].join('/');
    if(!cache.has(key)){
      if(cache.size>=4)cache.delete(cache.keys().next().value);
      cache.set(key,HarborModel.hearingStudy(h,t,p/100,seed))
    }
    return cache.get(key)
  }
  function pause(){
    clearInterval(timer);timer=0;
    $('hearingPlay').textContent=year===20?'重播':'播放'
  }
  function enter(s,reset=false){
    pause();drag=null;
    if(reset)seed=42;
    year=s?20:null;bin=5
  }
  $('hearingPlay').onclick=()=>{
    if(timer){pause();return}
    if(year===20)year=0;
    const tick=()=>{if(++year===20)pause();refresh()};
    timer=setInterval(tick,620);tick()
  };
  $('hearingTime').oninput=e=>{pause();year=+e.target.value;refresh()};
  $('hearingJump').onclick=()=>{pause();year=current.s?20:current.study.sample.a.first||20;refresh()};
  $('hearingEdit').onclick=edit;
  $('hearingSeed').onclick=()=>{pause();seed=seeds[(seeds.indexOf(seed)+1)%seeds.length];year=20;refresh()};
  for(const button of $('hearingWeather').querySelectorAll('[data-stay]')){
    button.onclick=()=>{pause();year=20;refresh(2,+button.dataset.stay)}
  }
  function select(v){
    pause();
    if(current.s){bin=clamp(Math.round(v),0,9);refresh()}
    else refresh(1,clamp(5*Math.round(v/5),0,130))
  }
  function pick(e){
    const u=(e.clientX-host.getBoundingClientRect().left-axis.left)/axis.width;
    if(drag.time){pause();year=clamp(Math.round(20*u),1,20);refresh()}
    else select(current.s?10*u-.5:200*u)
  }
  host.onpointerdown=e=>{
    if(!axis||!e.isPrimary||e.button!==0)return;
    const y=e.clientY-host.getBoundingClientRect().top;
    const time=!current.s&&y>=axis.top;
    if(e.target!==mark&&(y<(current.s?axis.top:78)||y>axis.bottom+18))return;
    drag={time,id:e.pointerId};host.setPointerCapture(e.pointerId);
    if(e.target!==mark)pick(e)
  };
  host.onpointermove=e=>{if(e.pointerId===drag?.id)pick(e)};
  host.onpointerup=host.onpointercancel=host.onlostpointercapture=()=>{drag=null};
  mark.onkeydown=e=>{
    const diff={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1,PageUp:4,PageDown:-4}[e.key];
    if(!diff&&e.key!=='Home'&&e.key!=='End')return;
    e.preventDefault();
    select(e.key==='Home'?0:e.key==='End'?200:current.s?bin+diff:current.study.threshold+5*diff)
  };
  function python(h,t,p,seed){
    return [`H, T, p, seed = ${h}, ${t}, ${p}/100, ${seed}`,
      'def draw():','    global seed',
      '    seed = (1664525*seed + 1013904223) % 2**32','    return seed / 2**32',
      'def weather():','    good = draw() < .5','    for i in range(20):',
      '        if i and draw() >= p: good = not good','        yield .6 if good else .4',
      'paths = [list(weather()) for _ in range(1000)]',
      'for h, t in [(24, 0), (H, T)]:','    fails = total = ends = 0','    bins = [0]*10',
      '    for rates in paths:', '        b, crossed = 90, False',
      '        for r in rates:', '            ready = b + r*(b*(1-b/200))',
      '            catch = 0 if b < t else min(h, ready)',
      '            b = ready - catch','            total += catch','            crossed |= b < 40',
      '        fails += crossed','        ends += b','        bins[min(9, int(b//20))] += 1',
      '    print(fails, fails/1000 <= .05, total/20000, ends/1000, bins)']
  }
  function verdict(a,b){
    if(!b.passes)return a.passes?'B 超过 5%，保留 A。':'两案都超过 5%，需要修改规则。';
    if(!a.passes)return '只有 B 通过 5% 筛选。';
    return '两案都通过筛选，'+(Math.abs(b.meanCatch-a.meanCatch)<1e-9?'年均实捕相同。':(b.meanCatch>a.meanCatch?'B':'A')+' 年均实捕更多。')
  }
  function lesson(s,h,t,p){
    const studyNow=study(h,t,p),{fixed,proposed,sample,lowerBound}=studyNow;
    const a=fixed.final,b=proposed.final;
    const firstStop=sample.b.stocks.slice(0,20).findIndex(x=>x<t)+1;
    if(year===null)year=firstStop||sample.a.first||1;
    const start=sample.b.stocks[year-1],caught=sample.b.catches[year-1];
    const change=delta(b.meanCatch-a.meanCatch);
    const bound=`当前下界为 ${fmt(lowerBound)} 吨。`+(lowerBound>=40?'在这些假设下，存量不会跌破 40 吨。':'这条下界不足以排除越线，仍需检查其他证据。');
    const key=[[amber,'A 固定 24 吨'],[mint,`B 配额 ${h} 吨`],[red,s?'筛选线 5%':'风险线 40 吨']];
    const hud=s?['累计越线率',year,'年内']:[`路径 ${sample.id} · 年初`,fmt(start,2),'吨'];
    const quiz=[
      ['年初刚好等于停捕线，能出海吗？',['能出海','要停捕'],0,'严格低于停捕线才停捕。是否能捕满，还要看增长后的鱼量。'],
      ['一条路径有三年低于 40 吨，记几次越线？',['三次','一次'],1,'只问这 20 年里有没有发生过。即使后来恢复，仍计一次。'],
      ['维持率从 50% 升到 80%，每年歉收的边际概率呢？',['升到 80%','仍是 50%'],1,'首年丰歉各半，两种天气的维持率相同。改变的是它们连续出现的机会。'],
      ['千次模拟都没越线，就足以证明一定安全吗？',['还不够','足够了'],0,'有限样本可能漏掉小概率事件。展开下面的下界推理，检查它依赖的假设。']
    ][s];
    let heading,text,formula,value,note;
    if(s===0){
      heading='多少吨以下要停捕？';
      text='拖动水槽下的 T，决定年初能否出海。沿时间线看同一场天气下，两条规则从哪一年开始分开。';
      formula=`第 ${year} 年 · B 年初存量 ${start<t?'<':'≥'} ${t} 吨`;
      value=`${start<t?'停捕':'实捕 '+fmt(caught,2)+' 吨'}，年末剩 ${fmt(sample.b.stocks[year],2)} 吨`;
      note=(sample.a.first?`选取 A 首条越线路径，第 ${sample.a.first} 年跌破 40 吨。`:'选取第 1 条路径。')+
        (firstStop?`B 第 ${firstStop} 年首次停捕。`:'B 在这条路径上从未停捕。')
    }else if(s===1){
      heading='先看风险，再比实捕';
      text='拖动年份，比较累计越线率和当年末的存量分布。柱子只记录当年末，表格按完整 20 年计算。';
      formula='B 在 20 年内的越线率';
      value=`${b.fails} / 1000 = ${pct(b.risk)} ${b.passes?'≤':'>'} 5%`;
      note=verdict(a,b)+`按年均实捕算，${change}。`
    }else if(s===2){
      const alt=p===50?80:50,other=study(h,t,alt);
      heading='连着几个歉年，选择会变吗？';
      text='配额和停捕线已锁定。切换天气维持率，看 B 相对 A 的年均实捕差怎样变化，再换种子复核。';
      formula=`维持率 ${alt}% 时，${delta(other.proposed.final.meanCatch-other.fixed.final.meanCatch)}`;
      value=`维持率 ${p}% 时，${change}`;
      note=`种子 ${seed}，当前越线率从 A 的 ${pct(a.risk)} 变为 B 的 ${pct(b.risk)}。`+verdict(a,b)
    }else{
      heading='哪些证据会让你改变主意？';
      text='为渔民写下对提案最有力的反对意见，说明还要调查什么。再为渔港写一条可以执行的撤回条件。';
      formula=`提案 B · 每年最多 ${h} 吨`+(t?`，低于 ${t} 吨停捕`:'，不停捕');
      value=verdict(a,b);note=bound
    }
    return {m:{study:studyNow,s,year,bin,start},heading,text,formula,value,hud,key,quiz,rows:[],note,bound,
      evidence:`A 固定每年 24 吨，B 每年最多 ${h} 吨，${t?'年初低于 '+t+' 吨时停捕一年':'不设停捕线'}。天气维持率 p = ${p}%，种子 ${seed}，共用 1,000 条天气路径。20 年内越线率从 A 的 ${pct(a.risk)} 变为 B 的 ${pct(b.risk)}。按年均实捕算，${change}。`+verdict(a,b),
      code:python(h,t,p,seed),line:[19,22,9,26][s]}
  }
  function panel(d){
    current=d.m;
    const {s,study:r}=current,a=r.fixed.final,b=r.proposed.final;
    const locked=s>0;
    $('hearingTime').value=year;
    $('hearingTime').style.setProperty('--fill',100*(year-1)/19+'%');
    $('hearingYear').textContent='第 '+year+' 年';
    $('hearingPlay').textContent=timer?'暂停':year===20?'重播':'播放';
    $('hearingJump').textContent=!locked&&r.sample.a.first?'看 A 越线':'看第 20 年';
    $('hearingWeather').hidden=!locked;
    $('presets').parentElement.hidden=locked;
    $('paramSlider0').disabled=$('paramSlider1').disabled=locked;
    $('hearingSeed').textContent='换天气 · '+seed;
    for(const button of $('hearingWeather').querySelectorAll('[data-stay]')){
      button.setAttribute('aria-pressed',+button.dataset.stay===Math.round(r.stay*100))
    }
    const row=(name,x,y)=>`<tr><th scope="row">${name}</th><td>${x}</td><td>${y}</td></tr>`;
    $('hearingRows').innerHTML=row('越线率',pct(a.risk),pct(b.risk))+
      row('年均实捕 / 吨',fmt(a.meanCatch),fmt(b.meanCatch))+
      row('期末均量 / 吨',fmt(a.meanEnd),fmt(b.meanEnd));
    $('hearingNote').textContent=(!locked&&seed!==42?'种子 '+seed+'。':'')+d.note;
    $('hearingBound').textContent=d.bound;
    $('hearingRecord').hidden=s!==3;
    if($('hearingEvidence').textContent!==d.evidence){
      $('hearingStatus').textContent='';
      $('hearingEvidence').textContent=d.evidence
    }
    $('hint').textContent=locked?'点柱子读路径数':'拖 T 设停捕线 · 拖折线图看年份';
    $('advance').textContent=['锁定并对照','换天气复核','准备听证','填写听证记录'][s];
    mark.textContent=locked?'↔':'T '+r.threshold;
    mark.setAttribute('aria-label',locked?'年末存量分组':'年初停捕线，单位吨');
    mark.setAttribute('aria-valuemin',0);
    mark.setAttribute('aria-valuemax',locked?9:130);
    mark.setAttribute('aria-valuenow',locked?bin:r.threshold);
    mark.setAttribute('aria-valuetext',locked?`${20*bin} 到 ${20*(bin+1)} 吨，A ${r.fixed.years[year-1].bins[bin]} 条，B ${r.proposed.years[year-1].bins[bin]} 条`:r.threshold+' 吨');
    host.classList.toggle('locked',locked)
  }
  $('hearingRecord').oninput=()=>{$('hearingStatus').textContent=''};
  $('hearingSave').onclick=()=>{
    pause();
    const fields=[$('hearingDoubt'),$('hearingWithdraw')],status=$('hearingStatus');
    for(const field of fields){
      if(!field.value.trim()){
        status.textContent='请先写下反对意见和撤回条件。';field.focus();return
      }
    }
    const {study:r}=current;
    function result(name,row){
      return `${name}　越线 ${row.fails}/1000（${pct(row.risk)}），年均实捕 ${fmt(row.meanCatch)} 吨，期末均量 ${fmt(row.meanEnd)} 吨。`
    }
    const lines=['渔港听证会 · 20 年配额建议书','', $('hearingEvidence').textContent,
      result('A',r.fixed.final),result('B',r.proposed.final),'',
      '反对意见与补采计划',fields[0].value.trim(),'','撤回条件与替代方案',fields[1].value.trim(),'',
      '复核方法 · 教学模拟',
      '初始 90 吨，容量 200 吨。先按年初真值确定配额，再按 rB(1−B/200) 增长，实捕不超过增长后的可用量。',
      '首年丰歉各半，增长系数为 0.6 或 0.4。随后以 p 保持天气。每条路径连续抽 20 次，两案共用。',
      '每次先更新种子 x = (1664525x + 1013904223) mod 2³²，以 x/2³² 小于 0.5 判首年丰收，后续小于 p 判保持。',
      '任一年末低于 40 吨即记一次，每条路径最多计一次。先筛选越线率 ≤ 5% 的方案，再比较年均实捕，停捕年计入分母。',
      $('hearingBound').textContent+'假设调查准确、增长系数不低于 0.4、没有额外损失。样本频率本身不提供保证。'];
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob(['\ufeff',lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
    link.download=`渔港听证会-H${r.quota}-T${r.threshold}-p${fmt(r.stay*100)}-种子${r.seed}.txt`;
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    status.textContent='已生成 '+link.download
  };
  // Oblique depth, orthographic front faces. The upper front edge of
  // each column sits exactly on its count, just like the flat SVG bars.
  function makeTowers(T){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,1500);
    camera.position.z=650;
    const geometry=new T.BoxGeometry(1,1,1);
    geometry.translate(0,0,-.5);
    const colors=[amber,mint].map(color=>new T.MeshLambertMaterial({color}));
    const blocks=Array.from({length:20},(_,i)=>{
      const block=new T.Mesh(geometry,colors[i%2]);scene.add(block);return block
    });
    const light=new T.DirectionalLight(0xffffff,.6);
    light.position.set(-3,6,5);
    scene.add(new T.HemisphereLight(0xffffff,0xb1c4de,.78),light);
    return (renderer,w,h,rects)=>{
      camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      blocks.forEach((block,i)=>{
        const {x,y,width,height}=rects[i];
        block.visible=height>0;
        const depth=Math.min(5,width*.26,height*.45);
        block.matrixAutoUpdate=false;
        block.matrix.set(width,0,-depth,x+width/2, 0,height,-depth,h-y-height/2, 0,0,depth,0, 0,0,0,1);
        block.matrixWorldNeedsUpdate=true
      });
      renderer.render(scene,camera)
    }
  }
  function draw(m,renderer,kit){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    const {s,study:r,year,start,bin}=m;
    const small=w<535,left=small?37:54,right=w-(small?19:32),width=right-left;
    const top=s?187:202,bottom=h-(s?100:76);
    axis={left,width,top,bottom};
    let out='';
    function rect(x,y,b,d,color,rx=0){
      out+=`<rect x="${x}" y="${y}" width="${b}" height="${d}" fill="${color}" rx="${rx}"/>`
    }
    function line(x,y,u,v,color,size=1,dash=''){
      out+=`<path d="M${x} ${y}L${u} ${v}" stroke="${color}" stroke-width="${size}" stroke-dasharray="${dash}"/>`
    }
    function label(x,y,str,color=dim,anchor='middle',bold=false){
      out+=`<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" font-weight="${bold?700:400}">${str}</text>`
    }
    function grid(limit,n){
      for(let i=0;i<=n;i++){
        const y=bottom-(bottom-top)*i/n;
        line(left,y,right,y,i?'#b0ddfb38':'#80b5d4',1,i?'4 5':'');
        label(left-7,y+4,limit*i/n,dim,'end')
      }
    }
    const markAt=(x,y)=>{mark.style.left=x+'px';mark.style.top=y+'px'};
    if(!s){
      const {a,b}=r.sample,X=i=>left+width*i/20,Y=v=>bottom-(bottom-top)*v/200;
      const x=X(start/10),t=X(r.threshold/10);
      if(renderer){
        tank??=createStockTank(THREE,kit);tank(renderer,w,h,left,width,start)
      }else{
        rect(left,83,width,48,'#112e45');rect(left,83,x-left,48,'#116487');
        line(left,85,x,85,'#41bac9',5)
      }
      label(right,small?55:32,`第 ${year} 年 · ${b.rates[year-1]===.4?'歉年':'丰年'} · B ${start<r.threshold?'停捕':'出海'}`,mint,'end',true);
      for(let i=0;i<=20;i+=2)line(X(i),89,X(i),131,'#c2f6ff38');
      rect(left,89,t-left,42,'#ffae601c');
      line(x,88,x,131,white,2);line(t,78,t,152,amber,2,'4 3');markAt(t,151);
      label(right,157,'200 吨',dim,'end');
      label(left,top-12,'年末存量 / 吨',dim,'start');
      label(right,top-12,`A ${fmt(a.stocks[year],1)}  ·  B ${fmt(b.stocks[year],1)}`,white,'end',true);
      rect(left,Y(40),width,bottom-Y(40),'#ff705312');
      grid(200,5);
      line(left,Y(40),right,Y(40),red,1.4,'5 4');
      for(const i of [0,5,10,15,20])label(X(i),bottom+20,i);
      label(right,bottom+39,'年份',dim,'end');
      for(const [path,color,n] of [[a,amber,4.8],[b,mint,2.6]]){
        const points=path.stocks.map((v,i)=>X(i)+','+Y(v)).join(' ');
        out+=`<polyline points="${points}" stroke="${color}" fill="none" stroke-width="${n}" stroke-linejoin="round"/>`
      }
      line(X(year),top,X(year),bottom,white,1.2,'4 3');
      for(const [path,color,size] of [[a,amber,6],[b,mint,4]]){
        out+=`<circle cx="${X(year)}" cy="${Y(path.stocks[year])}" r="${size}" fill="${color}" stroke="white"/>`
      }
    }else{
      const a=r.fixed.years[year-1],b=r.proposed.years[year-1],unit=width/10;
      const end=right-(small?89:150),barWidth=end-left-(small?46:72);
      label(right,small?49:31,'年均实捕 / 吨',dim,'end');
      for(const [row,color,name,y] of [[a,amber,'A',70],[b,mint,'B',105]]){
        label(left-12,y+4,name,color,'end',true);
        rect(left,y-6,barWidth,12,'#27445a',3);
        rect(left,y-6,barWidth*row.risk,12,color,3);
        line(left+barWidth*.05,y-11,left+barWidth*.05,y+11,red,2);
        label(end,y+5,pct(row.risk),color,'end',true);
        label(right,y+5,fmt(row.meanCatch),color,'end',true)
      }
      line(left,130,right,130,'#6583a355');
      label(left,155,'年末存量分布',white,'start',true);
      label(right,155,`每组 20 吨 · ${r.count} 条`,dim,'end');
      const limit=Math.ceil(Math.max(...a.bins,...b.bins)/200)*200;
      const rects=[];
      for(let i=0;i<10;i++){
        const x=left+i*unit;
        for(const [j,row,color] of [[0,a,amber],[1,b,mint]]){
          const height=(bottom-top)*row.bins[i]/limit;
          const bar={x:x+unit*(.1+.43*j),y:bottom-height,width:unit*.32,height};
          rects.push(bar);
          if(!renderer)rect(bar.x,bar.y,bar.width,height,color)
        }
      }
      if(renderer){
        towers??=makeTowers(THREE);towers(renderer,w,h,rects)
      }
      grid(limit,4);
      rect(left+unit*bin,top-6,unit,bottom-top+6,'#c5faff17');
      for(let i=0;i<=10;i+=small?2:1)label(left+unit*i,bottom+19,i*20);
      const mid=left+unit*(bin+.5);
      line(mid,bottom+22,mid,bottom+29,blue,1.6);markAt(mid,bottom+37);
      label(w/2,bottom+61,`[${bin*20}, ${(bin+1)*20}${bin===9?']':')'} 吨　A ${a.bins[bin]} 条　B ${b.bins[bin]} 条`,white,'middle',true)
    }
    $('hearingChart').setAttribute('viewBox',`0 0 ${w} ${h}`);
    $('hearingChart').innerHTML=out
  }
  return {lesson,panel,enter,draw,pause}
};
