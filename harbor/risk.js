/* One seeded batch per quota. Preview the first 24 paths and compute
   each frequency from the full prefix of the same batch. */
window.createRiskLab=function(host,refresh,resizeSample){
  'use strict';
  const $=id=>document.getElementById(id),svg=host.querySelector('svg'),handle=$('riskMarker');
  const blue='#64cfff',mint='#5cebc0',orange='#ffab66',white='#edf8ff',purple='#c79fff',dim='#abc6da';
  const fmt=(v,d=4)=>String(+v.toFixed(d)),pct=x=>fmt(x*100,2)+'%';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const seeds=[42,97,2026];
  let seed=42,index=0,year=20,depth=false,angle=.19,current,layout,drag,gpu;
  const cache=new Map();
  function batch(h){
    if(!cache.has(h))cache.set(h,HarborModel.weatherStudy(h,1000,seed));
    return cache.get(h)
  }
  function reset(){
    seed=42;cache.clear();index=0;year=20;depth=false;angle=.19;current=layout=drag=null
  }
  function pick(h,n,reference=false){
    const paths=batch(h).traces.slice(0,n);
    const first=paths.findIndex(t=>t.first);
    index=first>=0?first:reference?Math.max(0,batch(24).traces.slice(0,n).findIndex(t=>t.first)):0;
    year=paths[index].first||(reference&&batch(24).traces[index].first)||20
  }
  function enter(step,p,preset){
    if(preset){seed=42;cache.clear()}
    else if(step===0){p[0]=24;p[1]=10}
    else if(step===2)p[1]=1000;
    else if(step===3){p[0]=20;p[1]=1000}
    depth=step===1;angle=.19;
    if(step!==2)pick(p[0],p[1],step===3);
    if(step===0)year=20
  }
  $('riskDepth').onclick=()=>{depth=!depth;refresh()};
  $('riskSeed').onclick=()=>{
    seed=seeds[(seeds.indexOf(seed)+1)%seeds.length];cache.clear();
    if(current.step===1)pick(current.h,current.n);
    refresh()
  };
  $('riskSelect').onchange=e=>{index=Number(e.target.value);refresh()};
  $('riskFind').onclick=()=>{
    const {paths,reference,step}=current;
    const list=paths.some(t=>t.first)?paths:step===3?reference:paths;
    for(let k=1;k<=list.length;k++){
      const j=(index+k)%list.length;
      if(list[j].first){index=j;year=list[j].first;refresh();return}
    }
  };
  $('riskSizes').onclick=e=>{const b=e.target.closest('[data-count]');if(b)resizeSample(+b.dataset.count)};
  $('weatherYears').onclick=e=>{const b=e.target.closest('[data-year]');if(b){year=+b.dataset.year;refresh()}};
  function python(h,n,seed,compare){
    const lines=[`H, n, seed = ${h}, ${n}, ${seed}`,
      'def run(quota):','    state = seed','    def coin():','        nonlocal state',
      '        state = (1664525*state + 1013904223) % 2**32','        return state < 2**31',
      '    fail = total = end = 0','    for _ in range(n):','        B, crossed, good = 90, False, coin()',
      '        for t in range(20):','            if t and not coin(): good = not good',
      '            r = 0.6 if good else 0.4','            ready = B + r * (B * (1 - B/200))',
      '            catch = min(quota, ready)','            B = ready - catch','            total += catch',
      '            crossed |= B < 40','        fail += crossed','        end += B',
      '    return fail/n, total/(20*n), end/n','print(run(H))  # 越线比例、年均实捕、期末均量'];
    if(compare)lines.push('print(run(24))  # 重新使用相同的天气');
    return lines
  }
  function lesson(step,[h,n]){
    const study=batch(h),base=batch(24),row=n/10-1,stats=study.series[row],ref=base.series[row];
    const paths=study.traces.slice(0,n),reference=base.traces.slice(0,n);
    index=Math.min(index,paths.length-1);
    const path=paths[index],other=reference[index],first=path.first;
    const m={step,h,n,seed,index,year,depth:depth&&step<2,study,stats,ref,paths,reference,path,other};
    const {fails,risk}=stats;
    const rule=first?`第 ${first} 年首次越线。之后即使再跌破 40 吨，这条路径也只计一次。`:
      `这条路径最低为 ${fmt(Math.min(...path.stocks),2)} 吨，20 年都没有跌破 40 吨。`;
    const worst=Math.min(...study.worst.stocks);
    const delta=fmt(Math.abs(risk-ref.risk)*100,2);
    const headings=['每年取平均值，会漏掉什么？','哪一年第一次越线？','多跑几次，比例会怎样？','同一批天气，换一个配额'];
    const text=[
      `如果每年都取 r = 0.5，第 20 年还剩 ${fmt(study.average.end,2)} 吨。现在让天气逐年变化，${n} 次里有 ${fails} 次曾跌破 40 吨。`,
      `沿着第 ${index+1} 条路径逐年看。`+rule,
      `每 10 条路径算一次累计比例。前 10 条中有 ${study.series[0].fails} 条越线。换一组天气，比较两端的波动。`,
      h===24?'当前配额与对照组相同，两条线完全重合。把配额调到 20 吨，再比较越线率和年均实捕。':
        `两组各跑 ${n} 次，每一对路径的天气完全相同。年配额从 24 吨改为 ${h} 吨，越线率${risk===ref.risk?'不变':(risk<ref.risk?'下降':'上升')+'了 '+delta+' 个百分点'}。`
    ];
    const quiz=[
      ['每年都用 0.5，能看出连续歉年的风险吗？',['能','不能'],1,'同一个平均系数可以对应不同的天气顺序。鱼量逐年累积，结果也会不同。'],
      ['同一条路径有三年低于 40 吨，算几次越线？',['一次','三次','看最后一年'],0,'统计单位是一整条 20 年路径。年末恰好 40 吨不算越线。'],
      ['从 10 次加到 1,000 次，哪一项通常会减小？',['抽样波动','实际风险','模型偏差'],0,'增加样本能减小频率的抽样误差，但不会改变天气或修正模型假设。'],
      ['只凭 1,000 次都没越线，能断定风险为零吗？',['可以','不能'],1,'试试种子 42、配额 21 吨。即使样本没有越线，连续 20 个歉年仍能让鱼量跌到 40 吨以下。']
    ][step];
    const key=step===2?[[mint,'累计越线率'],[dim,'后续样本预览']].slice(0,n===1000?1:2):
      step===3?[[mint,`配额 ${h} 吨`],[purple,'对照 24 吨'],[orange,'低于 40 吨']]:
      [[blue,'模拟路径'],[mint,'选中路径'],[white,'固定 0.5'],[orange,'低于 40 吨']];
    const note=[
      `图中显示前 ${paths.length} 条。一次试验包含 20 年，分母是全部 ${n} 条路径。`,
      `第 ${year} 年${path.rates[year-1]===.6?'是丰年':'是歉年'}。年初 ${fmt(path.stocks[year-1])} 吨，实捕 ${fmt(path.catches[year-1])} 吨。`,
      `前 ${n} 条来自同一组天气，往右拖动只追加样本。每条越线路径占当前样本的 ${pct(1/n)}。`,
      `如果连续 20 年都是歉年，配额 ${h} 吨时最低为 ${fmt(worst,2)} 吨。`+(worst<40?'存在越线的天气序列。':'这是本模型下的逐年下界，详见下方推导。')
    ][step];
    return {m,heading:headings[step],text:text[step],quiz,key,rows:[],note,
      hud:['越线率',fmt(risk*100,2),'%'],formula:`${n} 次试验中，${fails} 条曾低于 40 吨`,
      value:`${fails} ÷ ${n} ${fails*10000%n?'≈':'='} ${pct(risk)}`,code:python(h,n,seed,step===3),line:[12,17,20,22][step]}
  }
  function panel(d){
    const {m}=d,{step,h,n,path,paths,stats,ref,other,reference}=m;
    const counting=step===2,compare=step===3;
    $('riskDepth').hidden=step>1;
    $('riskDepth').textContent=m.depth?'叠合对比':'三维展开';
    $('riskDepth').setAttribute('aria-pressed',String(m.depth));
    $('riskSeed').textContent='换天气 · '+seed;
    $('riskTracks').hidden=counting;$('riskSizes').hidden=!counting;
    $('hint').textContent=counting?'拖动查看前 N 次':m.depth?'拖空白处转动':'左右拖动看年份';
    $('riskNote').textContent=d.note;
    $('substitution').textContent=d.value;
    const head=compare?['相同天气',`${h} 吨`,'对照 24 吨']:['统计量','全部 '+n+' 条'];
    $('riskColumns').innerHTML='<tr>'+head.map(s=>`<th>${s}</th>`).join('')+'</tr>';
    const cells=(s,f)=>`<tr><th>${s}</th>`+(compare?[stats,ref]:[stats]).map(v=>`<td>${f(v)}</td>`).join('')+'</tr>';
    $('riskRows').innerHTML=(compare?cells('越线率',v=>pct(v.risk)):'')+
      cells('年均实捕',v=>fmt(v.meanCatch)+' 吨')+cells('期末均量',v=>fmt(v.meanEnd)+' 吨');
    if(counting){
      for(const b of $('riskSizes').children){
        const k=+b.dataset.count;
        b.setAttribute('aria-pressed',String(k===n));
        b.innerHTML=`<span>前 ${k} 次</span><b>${pct(m.study.series[k/10-1].risk)}</b>`
      }
      return
    }
    const select=$('riskSelect');
    if(select.options.length!==paths.length)select.innerHTML=paths.map((_,i)=>`<option value="${i}">第 ${i+1} 条</option>`).join('');
    select.value=index;
    const any=paths.some(t=>t.first),contrast=compare&&reference.some(t=>t.first);
    $('riskFind').disabled=!any&&!contrast;
    $('riskFind').textContent=any?'找越线':contrast?'看对照越线':'图中未越线';
    $('weatherInfo').textContent=`第 ${year} 年 · ${path.rates[year-1]===.6?'丰年':'歉年'} · ${fmt(path.stocks[year],2)} 吨`+
      (compare?`　对照 ${fmt(other.stocks[year],2)} 吨`:'');
    const strip=$('weatherYears');
    if(!strip.childElementCount)strip.innerHTML=path.rates.map((_,j)=>`<button data-year="${j+1}"></button>`).join('');
    Array.from(strip.children).forEach((b,j)=>{
      const good=path.rates[j]===.6,bad=path.stocks[j+1]<40;
      b.className=(good?'goodYear':'poorYear')+(bad?' crossed':'');
      b.setAttribute('aria-pressed',String(year===j+1));
      b.title=`第 ${j+1} 年，${good?'丰年':'歉年'}，年末 ${fmt(path.stocks[j+1])} 吨${bad?'，已越线':''}`;
      b.setAttribute('aria-label',b.title);
      b.innerHTML=`<span>${good?'丰':'歉'}</span><small>${j+1}</small>`
    })
  }
  // Orthographic oblique projection: the front axes remain at true scale.
  // Move the other paths back along z, leaving the active path in front.
  function build(T){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,4000);
    camera.position.z=1400;
    const rail=new T.CylinderGeometry(1,1,1,8),bead=new T.SphereGeometry(1,8,6);
    const temp=new T.Object3D(),axis=new T.Vector3(0,1,0),v=new T.Vector3();
    function group(opacity,capacity){
      const material=new T.MeshBasicMaterial({transparent:opacity<1,opacity,depthWrite:opacity===1});
      const batch=[rail,bead].map((geo,i)=>{
        const mesh=new T.InstancedMesh(geo,material,i?2*capacity:capacity);
        // r128 allocates the color buffer using count on the first write.
        mesh.setColorAt(0,new T.Color());
        mesh.frustumCulled=false;scene.add(mesh);return mesh
      });
      return batch
    }
    const faint=group(.53,1024),strong=group(1,256),color=new T.Color();
    const floor=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
      color:orange,transparent:true,opacity:.115,depthWrite:false,side:T.DoubleSide
    }));
    floor.rotation.x=-Math.PI/2;scene.add(floor);
    return (l,segments,r)=>{
      const {w,h,dy,dx,base,left,width,Y}=l;
      camera.top=h;camera.right=w;camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8]=-2*dx/(w*300);
      camera.projectionMatrix.elements[9]=-2*dy/(h*300);
      camera.projectionMatrix.elements[12]-=2*dx*1400/(w*300);
      camera.projectionMatrix.elements[13]-=2*dy*1400/(h*300);
      floor.visible=dy>0;floor.scale.set(width,300,1);
      floor.position.set(left+width/2,h-Y(40),-150);
      for(const mesh of [...faint,...strong])mesh.count=0;
      const put=mesh=>{
        temp.updateMatrix();mesh.setColorAt(mesh.count,color);mesh.setMatrixAt(mesh.count++,temp.matrix)
      };
      for(const {a,b,c,size,z,soft} of segments){
        const [line,tip]=soft?faint:strong;
        color.set(c);const radius=size/2;
        v.set(b[0]-a[0],a[1]-b[1],0);
        const len=v.length();if(len<.001)continue;
        temp.quaternion.setFromUnitVectors(axis,v.normalize());
        temp.position.set((a[0]+b[0])/2,h-(a[1]+b[1])/2,-300*z);
        temp.scale.set(radius,len,radius);put(line);
        temp.scale.setScalar(radius);
        for(const [x,y] of [a,b]){temp.position.set(x,h-y,-300*z);put(tip)}
      }
      for(const mesh of [...faint,...strong]){
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
      }
      r.render(scene,camera)
    }
  }
  function draw(m,renderer){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const small=w<520,trend=m.step===2,compare=m.step===3;
    const left=small?39:54,right=w-(small?21:34),top=w<425?114:92,base=h-70;
    const dx=m.depth?angle*(right-left):0,dy=m.depth?(base-top)*.32:0;
    const width=right-left-dx,height=base-top-dy;
    const maximum=trend?Math.max(.04,Math.ceil(Math.max(...m.study.series.map(s=>s.risk))*25)/25):200;
    const end=trend?1000:20,X=v=>left+v*width/end,Y=g=>base-height*g/maximum;
    layout={w,h,left,width,base,top,dx,dy,X,Y,end};current=m;
    host.classList.toggle('spread',m.depth);
    let out='';
    const segments=[];
    const line=(x,y,u,v,c,n=1,dash='')=>{out+=`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" stroke-width="${n}" stroke-dasharray="${dash}"/>`};
    const txt=(x,y,v,c=dim,a='middle',cl='')=>{out+=`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" class="${cl}">${v}</text>`};
    const point=(x,y,c,r=5)=>{out+=`<circle cx="${x}" cy="${y}" r="${r}" stroke="${c}" stroke-width="2.5" fill="#0a1d30"/>`};
    const poly=(points,c)=>{out+=`<polygon points="${points.map(a=>a.join(',')).join(' ')}" fill="${c}"/>`};
    const seg=(x,y,u,v,c,size,z=0,soft=false)=>{
      const a=[X(x),Y(y)],b=[X(u),Y(v)];
      if(renderer)segments.push({a,b,c,size,z,soft});
      else line(a[0]+dx*z,a[1]-dy*z,b[0]+dx*z,b[1]-dy*z,c+(soft?'99':''),size)
    };
    const path=(t,c,size,z=0,soft=false)=>{
      for(let j=0;j<20;j++){
        const a=t.stocks[j],b=t.stocks[j+1];
        if((a<40)!==(b<40)){
          const k=j+(40-a)/(b-a);
          seg(j,a,k,40,a<40?orange:c,size,z,soft);seg(k,40,j+1,b,b<40?orange:c,size,z,soft)
        }else seg(j,a,j+1,b,a<40?orange:c,size,z,soft)
      }
    };
    const grid='#8fc4ef32',tick='#6990ab',front=left+width;
    txt(left-6,top-16,trend?'累计越线率':'年末鱼量（吨）',dim,'start');
    txt(right,top-16,trend?`前 ${m.n} 次`:compare?'同一条天气序列':`展示 ${m.paths.length} / ${m.n} 条`,mint,'end');
    if(!trend){
      poly([[left,base],[front,base],[front,Y(40)],[left,Y(40)]],'#ff892412');
      if(m.depth){
        const plane=g=>[[left,Y(g)],[front,Y(g)],[right,Y(g)-dy],[left+dx,Y(g)-dy]];
        poly(plane(0),'#66d4ff0a');if(!renderer)poly(plane(40),'#ffa96420');
        for(const v of [0,5,10,15,20])line(X(v),base,X(v)+dx,base-dy,tick+'88');
        for(const v of [0,40,80,120,160,200]){
          line(left,Y(v),left+dx,Y(v)-dy,grid);
          line(left+dx,Y(v)-dy,right,Y(v)-dy,v===40?orange+'88':grid)
        }
        line(right,base-dy,right,top,tick+'66');
        line(front,Y(40),right,Y(40)-dy,orange,1.3,'4 4')
      }
    }
    const ticks=trend?4:5;
    for(let j=0;j<=ticks;j++){
      const v=maximum*j/ticks,warning=!trend&&j===1;
      line(left,Y(v),front,Y(v),warning?orange:j?grid:tick,warning?1.4:1,warning?'6 5':'');
      txt(left-7,Y(v)+4,trend?pct(v):v,warning?orange:dim,'end')
    }
    line(left,Y(maximum),left,base,tick);
    const selected=trend?m.n:year,active=X(selected);
    for(const b of trend?[0,250,500,750,1000]:[0,5,10,15,20]){
      line(X(b),Y(maximum),X(b),base,grid);
      if(Math.abs(X(b)-active)>32)txt(X(b),base+23,b)
    }
    const val=trend?m.stats.risk:m.path.stocks[year];
    const color=trend||val>=40?mint:orange;
    line(active,Y(maximum),active,base,white,1.3,'4 5');
    if(trend){
      const series=m.study.series;
      const area=[[X(10),base]];
      for(const [j,b] of series.entries()){
        if(b.n<=m.n)area.push([X(b.n),Y(b.risk)]);
        if(!j)continue;
        const a=series[j-1],past=b.n<=m.n;
        seg(a.n,a.risk,b.n,b.risk,past?mint:dim,past?3:1.6,0,!past)
      }
      poly([...area,[active,base]],'#46cda81c');
      for(const n of [10,100,1000])point(X(n),Y(series[n/10-1].risk),n<=m.n?mint:dim,3.4)
    }else{
      if(!compare){
        let k=m.paths.length-1;
        m.paths.forEach((t,j)=>{if(j!==index)path(t,blue,small?1.4:2,m.depth?k--/(m.paths.length-1):.05,true)});
        const avg=m.study.average.stocks;
        out+=`<polyline points="${avg.map((v,j)=>`${X(j)},${Y(v)}`).join(' ')}" fill="none" stroke="${white}" stroke-dasharray="6 5" stroke-width="2"/>`
      }else{
        path(m.other,purple,3,.025);
        point(active,Y(m.other.stocks[year]),purple,6)
      }
      path(m.path,mint,small?3:3.6);
      if(m.path.first)point(X(m.path.first),Y(m.path.stocks[m.path.first]),orange,4);
      if(active<front-40||Math.abs(Y(val)-Y(40))>32)txt(front-4,Y(40)-7,'40 吨',orange,'end','halo')
    }
    point(active,Y(val),color,5.6);
    const read=trend?pct(val):fmt(val,2)+' 吨';
    const anchor=active>left+width*.66?'end':'start';
    const offset=anchor==='end'?-12:12;
    txt(active+offset,Y(val)+(Y(val)<top+18?22:-12),read,color,anchor,'readout');
    const tag=trend?44:31,cx=clamp(active,tag/2+3,w-tag/2-3);
    out+=`<rect x="${cx-tag/2}" y="${base+10}" width="${tag}" height="20" rx="5" fill="#1e425d"/>`;
    txt(cx,base+24,selected,white);
    txt(right,base+41,trend?'累计次数':'年份',dim,'end');
    if(renderer){gpu??=build(window.THREE);gpu(layout,segments,renderer)}
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=out;
    handle.style.left=active+'px';handle.style.top=base+'px';
    handle.setAttribute('aria-label',trend?'累计模拟次数':'所选路径的年份');
    handle.setAttribute('aria-valuemin',trend?10:1);handle.setAttribute('aria-valuemax',end);
    handle.setAttribute('aria-valuenow',selected);
    handle.setAttribute('aria-valuetext',trend?`${selected} 次，越线率 ${read}`:`第 ${year} 年，年末 ${read}`)
  }
  function inspect(n){
    if(current.step===2){if(n!==current.n)resizeSample(n)}
    else if(year!==n){year=n;refresh()}
  }
  function move(e){
    if(drag.rotate){
      angle=clamp(drag.angle+(e.clientX-drag.start)/layout.w,.04,.38);
      refresh();return
    }
    const f=(e.clientX-host.getBoundingClientRect().left-layout.left)/layout.width;
    const inc=current.step===2?10:1;
    inspect(clamp(Math.round(f*layout.end/inc)*inc,inc,layout.end))
  }
  host.onpointerdown=e=>{
    if(!current||e.button!==0||!e.isPrimary)return;
    const rect=host.getBoundingClientRect();
    const rotate=current.depth&&e.clientY-rect.top<layout.base-15&&Math.abs(e.clientX-rect.left-layout.X(year))>15;
    host.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,start:e.clientX,angle,rotate};move(e)
  };
  host.onpointermove=e=>{if(drag?.id===e.pointerId)move(e)};
  host.onpointerup=host.onpointercancel=host.onlostpointercapture=()=>{drag=null};
  handle.onkeydown=e=>{
    const trend=current.step===2,n=trend?current.n:year,inc=trend?10:1,hi=layout.end;
    const keys={ArrowLeft:n-inc,ArrowRight:n+inc,ArrowUp:n+inc,ArrowDown:n-inc,Home:inc,End:hi,PageDown:n-hi/10,PageUp:n+hi/10};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();inspect(clamp(keys[e.key],inc,hi))}
  };
  return {lesson,draw,panel,reset,enter,isDefault:()=>seed===42}
};
