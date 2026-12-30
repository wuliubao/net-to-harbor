window.createStockLab=function(host,refresh){
  'use strict';
  const $=id=>document.getElementById(id),floor=$('stockFloor'),probe=$('stockProbe');
  const blue='#72d7ff',mint='#5becbd',amber='#ffb568',dim='#aac6da',white='#effaff',red='#ff9188';
  const fmt=(v,k=4)=>String(+v.toFixed(k)).replace('-','−');
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  let current,selection,loss=5,year=20,axis,tank,drag=null,showCost=false;
  function enter(s,reset=false){
    drag=null;selection=undefined;showCost=false;
    if(reset)loss=5;
    if(s===3)year=20
  }
  function select(value){
    if(current.trial)year=clamp(Math.round(value),0,20);
    else selection=clamp(Math.round(2*value)/2,.5,200);
    refresh()
  }
  function protect(value){
    selection=undefined;refresh(clamp(5*Math.round(value/5),40,180))
  }
  $('stockSides').onclick=e=>{
    const btn=e.target.closest('[data-b]');
    if(btn)select(+btn.dataset.b)
  };
  $('stockCost').onclick=()=>{showCost=!showCost;refresh()};
  $('stockYield').onclick=()=>select(100);
  $('stockProfit').onclick=()=>select(current.plan.profitPeak.b);
  $('stockBest').onclick=()=>select(current.plan.optimum.b);
  $('stockStorm').onclick=e=>{
    const button=e.target.closest('[data-loss]');
    if(button){loss=+button.dataset.loss;refresh()}
  };
  function pick(e){
    const u=e.clientX-host.getBoundingClientRect().left-axis.left;
    const value=axis.max*u/axis.width;
    if(drag.floor)protect(value);else select(value)
  }
  host.onpointerdown=e=>{
    if(!axis||!e.isPrimary||e.button!==0)return;
    const box=host.getBoundingClientRect(),y=e.clientY-box.top;
    const nearFloor=!current.trial&&Math.abs(e.clientX-box.left-axis.floorX)<8;
    if(e.target===host&&(y<(nearFloor?83:axis.top)||y>axis.bottom+15))return;
    drag={id:e.pointerId,floor:e.target===floor||(nearFloor&&e.target===host&&y<=axis.bottom)};
    host.setPointerCapture(e.pointerId);
    if(e.target!==floor&&e.target!==probe)pick(e)
  };
  host.onpointermove=e=>{if(drag?.id===e.pointerId)pick(e)};
  host.onpointerup=host.onpointercancel=host.onlostpointercapture=()=>{drag=null};
  function keys(e){
    const rule=e.target===floor;
    const b=rule?current.plan.minimum:current.trial?year:current.plan.probe.b;
    const change=rule?5:current.trial?1:.5;
    const inc={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1,PageUp:10,PageDown:-10}[e.key];
    if(!inc&&e.key!=='Home'&&e.key!=='End')return;
    e.preventDefault();
    const v=e.key==='Home'?0:e.key==='End'?200:b+inc*change;
    if(rule)protect(v);else select(v)
  }
  floor.onkeydown=probe.onkeydown=keys;
  function python(c,m,b,shock,t){
    return [`c, M, B = ${c}, ${m}, ${b}  # 成本参数、保护线、试留存量`,
      'def growth(b):','    return b*(200-b)/400',
      'def net(b):','    return growth(b)*(1-c/b)',
      'peak = (200+c)/2','target = max(M, peak)',
      'quota = growth(target)','print(growth(B), net(B), B >= M)  # 试留方案',
      'print(target, quota, net(target))  # 可行最优',
      `loss, year = ${shock}, ${t}`,
      'a = b = target - loss','for _ in range(year):',
      '    a = max(0, a + growth(a) - quota)',
      '    b = min(target, b + growth(b))',
      'print(a, b)  # 固定配额、只捕超过目标的部分']
  }
  function lesson(s,c,m){
    if(current&&(c!==current.plan.c||m!==current.plan.minimum))selection=undefined;
    const plan=HarborModel.steadyPlan(c,m,selection);
    const {yieldPeak:g,profitPeak:j,optimum:o,probe:p}=plan;
    const trial=s===3?HarborModel.quotaTrial(o.b,loss):null;
    const match=p.b===o.b;
    const status=!p.feasible?'低于底线':match?'可行最优':'试留';
    const hud=trial?['第',year,'年']:[status,fmt(p.b),'吨'];
    const key=trial?[[amber,'固定配额'],[mint,'只捕超出部分']]:
      c?[[blue,'年产量'],[mint,'净收益'],[amber,'保护线']]:[[blue,'年产量与净收益重合'],[amber,'保护线']];
    const quiz=[
      ['只从年产量看，留 80 吨和留 120 吨，哪边能多捕？',['80 吨','一样多'],1,'两边离 100 吨同样远，年净增长都是 24 吨。'],
      ['c = 40、M = 80 时，留多少鱼能让净收益最高？',['100 吨','120 吨'],1,'多留 20 吨，少捕 1 吨，但成本从 10 降到 8，净收益多 1。'],
      ['保护线高过收益峰后，再多留一吨，年净收益会怎样？',['下降','上升'],0,'可行区间全在收益曲线的下降段上，左端点最优。'],
      ['目标为 120 吨，就能无条件每年发 24 吨配额吗？',['不能','可以'],0,'24 吨是存量在 120 吨时的年净增长。风暴后的存量和后续捕捞规则都会改变结果。']
    ][s];
    let heading,text,formula,value,note,stats;
    const limit=p.feasible?'':`比保护线低 ${fmt(m-p.b)} 吨，这个方案不可选。`;
    if(s===0){
      heading='每年只取新长出的鱼';
      text='拖动白色手柄，比较留 80、100 和 120 吨时的年产量。存量太少，亲鱼不足。存量太多，空间又变紧。';
      formula='年产量 G(B) = B × (200 − B) / 400';
      value=`${fmt(p.b)} × ${fmt(200-p.b)} / 400 = ${fmt(p.harvest,6)} 吨`;
      stats=[['试留存量',fmt(p.b)+' 吨',white],['年产量',fmt(p.harvest)+' 吨',blue],['距最高产量',fmt(g.harvest-p.harvest)+' 吨',dim]];
      note=limit||(c?'成本改变净收益，蓝色产量曲线保持原样。':'每吨售价为 1，不计成本时两条曲线重合，峰顶都在 100 吨。')
    }else if(s===1){
      heading=c===40?'少捕一吨，能多赚多少？':'成本怎样改变收益峰？';
      text='每吨售价是 1，单位成本是 c/B。点「显示成本」，再切换「产量峰」和「收益峰」。两条曲线之间的高度差就是总成本。';
      formula='年净收益 J(B) = 年产量 − 总成本';
      value=`${fmt(p.harvest,6)} − ${fmt(p.cost,6)} = ${fmt(p.net,6)}`;
      stats=[['每吨成本',fmt(p.unit),dim],['年产量',fmt(p.harvest)+' 吨',blue],['年净收益',fmt(p.net),mint]];
      note=limit||(c?`从 ${g.b} 吨改留 ${j.b} 吨，少捕 ${fmt(g.harvest-j.harvest,6)} 吨，成本少 ${fmt(g.cost-j.cost,6)}，净收益多 ${fmt(j.net-g.net,6)}。`:'成本为零，两座峰重合。试把 c 调到 40。')
    }else if(s===2){
      heading='保护线会把目标推到哪里？';
      text='拖动橙色 M。斜线区的存量低于底线，只能用来比较。把线拖过收益峰，再点「可行最优」，看目标如何移动。';
      formula='最优存量 B* = max(M, (200 + c) / 2)';
      value=`max(${m}, ${j.b}) = ${o.b} 吨`;
      stats=[['试留方案',p.feasible?'可行':'不可行',p.feasible?mint:red],['试留净收益',fmt(p.net),p.feasible?mint:dim],['最优净收益',fmt(o.net),mint]];
      note=limit||(m>j.b?`保护线越过了 ${j.b} 吨的收益峰。可行区内，留得越多收益越低，所以选左端点 ${m} 吨。`:
        m===j.b?'保护线恰好通过收益峰。再提高 5 吨试试。':'收益峰仍在可行区内，提高底线暂时不会改变最优存量。')
    }else{
      const {fixed:a,feedback:b,quota}=trial;
      heading='遇到风暴，还照旧捕吗？';
      text='只在第一年初损失一次。橙线沿用原配额，绿线只捕增长后超过目标的部分。选「捕捞有成本」，再比较损失 5 吨和 45 吨。';
      formula=`稳态目标 ${o.b} 吨，固定年配额 ${fmt(quota)} 吨`;
      value=`起点 ${o.b} − ${loss} = ${o.b-loss} 吨`;
      stats=[['首年净增长',fmt(a.years[0].gain)+' 吨',blue],
        [`第 ${year} 年 · 固定配额`,fmt(a.stocks[year])+' 吨',amber],
        [`第 ${year} 年 · 只捕超出部分`,fmt(b.stocks[year])+' 吨',mint]];
      const next=a.stocks[1]-a.stocks[0];
      note=!loss?'没有损失，两种规则都能维持目标。现在试试损失 45 吨。':
        `固定配额下，首年存量${next===0?'不变':`${next>0?'增加':'减少'} ${fmt(Math.abs(next))} 吨`}。另一种规则首年实捕 ${fmt(b.years[0].catchT)} 吨。只比较存量，尚未扣除停捕代价。`
    }
    return {m:{s,plan,trial,year,showCost:s===1&&showCost},heading,text,formula,value,hud,stats,note,key,quiz,rows:[],
      code:python(c,m,p.b,loss,year),line:[3,5,7,14][s]}
  }
  function panel(d){
    current=d.m;
    const {s,plan,trial}=current;
    const {minimum,probe:p,profitPeak:j,optimum:o}=plan;
    host.classList.toggle('outside',!trial&&!p.feasible);
    floor.hidden=!!trial;
    const sides=s===0&&plan.c===0&&minimum<=100;
    $('stockSides').hidden=!sides;
    for(const btn of $('stockSides').children)btn.setAttribute('aria-pressed',p.b===+btn.dataset.b);
    $('stockPeaks').hidden=!!trial||sides;
    $('stockCost').hidden=s!==1;
    $('stockCost').textContent=showCost?'隐藏成本':'显示成本';
    $('stockCost').setAttribute('aria-pressed',showCost);
    $('stockBest').hidden=s===1;
    $('stockStorm').hidden=!trial;
    floor.textContent=`M ${minimum}`;
    floor.setAttribute('aria-valuenow',minimum);
    probe.setAttribute('aria-label',trial?'查看年份':'试留存量，单位吨');
    probe.setAttribute('aria-valuemin',trial?0:.5);
    probe.setAttribute('aria-valuemax',trial?20:200);
    probe.setAttribute('aria-valuenow',trial?year:p.b);
    probe.setAttribute('aria-valuetext',trial?`第 ${year} 年`:`${p.b} 吨，${p.feasible?'可行':'低于保护线'}`);
    for(const [id,title,b] of [['stockYield','产量峰',100],['stockProfit','收益峰',j.b],['stockBest','可行最优',o.b]]){
      $(id).textContent=`${title} ${b}`;
      $(id).setAttribute('aria-pressed',p.b===b)
    }
    for(const btn of $('stockStorm').children)btn.setAttribute('aria-pressed',+btn.dataset.loss===loss);
    $('stockList').innerHTML=d.stats.map(([k,v,c])=>`<div><span>${k}</span><b style="color:${c}">${v}</b></div>`).join('');
    $('stockNote').textContent=d.note;
    $('hint').textContent=trial?'拖白线查看年份':'拖白线试留 · 拖橙线设底线';
    if(s<3)$('advance').textContent=['加入捕捞成本','提高保护线','试发固定配额'][s]
  }
  // One orthographic stock gauge shares its horizontal scale with the
  // optimization chart. Keep the water, boat and fish meshes across edits.
  function makeTank(T,kit){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,1500);
    camera.position.z=650;
    scene.add(new T.HemisphereLight(0xf5ffff,0x79b6d6,.87));
    const key=new T.DirectionalLight(0xffedd4,.68);
    key.position.set(-3,6,5);scene.add(key);
    const boat=kit.boat.clone();scene.add(boat);
    const box=new T.BoxGeometry(1,1,1);
    const panels=[0x112e45,0x235167,0x0e5c7a,0x2799ad,0x50c2cb].map(color=>{
      const block=new T.Mesh(box,new T.MeshBasicMaterial({color}));
      scene.add(block);return block
    });
    const body=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const tail=new T.MeshLambertMaterial({color:0x6de3d3,side:T.DoubleSide});
    const iris=new T.MeshBasicMaterial({color:0x082640});
    const school=Array.from({length:40},(_,k)=>{
      const fish=new T.Group(),fin=new T.Mesh(kit.tail,tail),eye=new T.Mesh(kit.eye,iris);
      fin.position.x=-.33;eye.position.set(.335,.026,.086);eye.scale.setScalar(.035);
      fish.add(new T.Mesh(kit.body,body),fin,eye);
      fish.rotation.set(.16,-.18,.105*Math.sin(k*4));
      scene.add(fish);return fish
    });
    return (renderer,w,h,left,width,b)=>{
      camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      const level=width*b/200,scale=Math.min(17,width*.05);
      function slab(j,length,y,height,z){
        panels[j].position.set(left+length/2,h-y,z);panels[j].scale.set(length,height,1)
      }
      slab(0,width,110,42,0);slab(1,width,86,6,0);
      slab(2,level,110,42,2);slab(3,level,86,6,2);
      slab(4,level,89,1.4,4);
      boat.scale.setScalar(scale);boat.rotation.set(.28,-.37,.015);
      boat.position.set(clamp(left+level,left+1.5*scale,left+width-1.5*scale),h-86,22);
      school.forEach((fish,k)=>{
        const x=(Math.floor(k/2)+(k%2? .68:.35))*width/20;
        fish.visible=x<level;
        if(!fish.visible)return;
        fish.position.set(left+x,h-102-k%2*16+3*Math.sin(k*2.3),10);
        fish.scale.setScalar(Math.min(width/22,25)*(1+.08*Math.cos(k)))
      });
      renderer.render(scene,camera)
    }
  }
  function draw(m,renderer,kit){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    const {plan,trial,year}=m,{c,minimum,probe:p,optimum:o,profitPeak:j}=plan;
    const small=w<535,left=small?35:49,right=w-(small?23:34),width=right-left;
    const top=trial?111:188,bottom=h-98,max=trial?20:200;
    const lowest=trial?Math.min(...trial.fixed.stocks,...trial.feedback.stocks):0;
    const lo=trial?Math.max(0,10*Math.floor((lowest-3)/10)):-10*Math.ceil(c/20);
    const hi=trial?Math.ceil((o.b+4)/10)*10:30;
    const X=n=>left+width*n/max,Y=n=>bottom-(bottom-top)*(n-lo)/(hi-lo);
    axis={left,width,top,bottom,max,floorX:X(minimum)};
    let out='';
    const path=(d,stroke,size=1,dash='',fill='none')=>`<path d="${d}" stroke="${stroke}" stroke-width="${size}" stroke-dasharray="${dash}" fill="${fill}" stroke-linejoin="round" stroke-linecap="round"/>`;
    function line(x,y,u,v,color,size,dash){
      out+=path(`M${x} ${y} L${u} ${v}`,color,size,dash)
    }
    function label(x,y,text,color=dim,anchor='middle',bold=false){
      out+=`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-weight="${bold?700:400}">${text}</text>`
    }
    function dot(x,y,color,r=5,fill='#092334'){
      out+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${color}" stroke-width="2"/>`
    }
    function curve(rows,color,size=2.7,dash=''){
      out+=path(rows.map(([x,y],k)=>(k?'L':'M')+X(x).toFixed(2)+' '+Y(y).toFixed(2)).join(' '),color,size,dash)
    }
    const x=X(trial?year:p.b);
    const a=axis.floorX;
    if(trial){
      renderer?.clear();
      label(right,32,`稳态目标 ${o.b} 吨`,white,'end',true);
      label(left,67,`固定 ${fmt(trial.fixed.stocks[year],2)} 吨`,amber,'start',true);
      label(right,67,`只捕超出部分 ${fmt(trial.feedback.stocks[year],2)} 吨`,mint,'end',true);
      label(left,top-12,lo?`存量（吨） · 纵轴从 ${lo} 起`:'存量（吨）',dim,'start')
    }else{
      if(renderer){
        tank??=makeTank(THREE,kit);tank(renderer,w,h,left,width,p.b)
      }else{
        out+=`<rect x="${left}" y="83" width="${width}" height="48" fill="#112e45"/>
          <rect x="${left}" y="83" width="${x-left}" height="48" fill="#116487"/>`;
        line(left,85,x,85,'#41bac9',5);
        for(let k=0;k<40;k++){
          const u=(Math.floor(k/2)+(k%2? .68:.35))*width/20+left;
          if(u>=x)continue;
          out+=`<path transform="translate(${u} ${102+k%2*16+Math.sin(k)*3}) scale(${Math.min(.9,width/500)})" fill="#8de2dc" d="M-7 0Q1 -7 11 0Q1 7 -7 0L-13 4V-4Z"/>`
        }
      }
      label(right,31,`净收益 ${fmt(p.net)}`,p.net<0?red:mint,'end',true);
      label(right-(small?0:174),small?56:31,`产量 ${fmt(p.harvest)} 吨`,blue,'end',true);
      for(let n=0;n<=200;n+=20)line(X(n),90,X(n),131,'#99eaf037');
      line(left,131,right,131,'#5498b5');line(x,89,x,131,white,2);
      line(a,82,a,top,amber,2,'4 4');
      out+=`<defs><pattern id="stockHatch" width="9" height="9" patternUnits="userSpaceOnUse">
       <rect width="9" height="9" fill="#f38a4012"/><path d="M0 9L9 0" stroke="#ffb56830"/></pattern></defs>
       <rect x="${left}" y="${top}" width="${a-left}" height="${bottom-top}" fill="url(#stockHatch)"/>`;
      floor.style.left=a+'px';floor.style.top=(top-31)+'px';
      label(left-9,top-13,'年值',dim,'start')
    }
    const tickY=trial?(hi-lo>140?40:hi-lo>70?20:hi-lo>30?10:5):((hi-lo)>60?20:10);
    for(let v=Math.ceil(lo/tickY)*tickY;v<=hi;v+=tickY){
      line(left,Y(v),right,Y(v),v?'#39576c':'#839bad',v?1:1.4,v?'4 4':'');
      label(left-7,Y(v)+4,fmt(v),dim,'end')
    }
    const ticks=trial?[0,5,10,15,20]:small?[0,50,100,150,200]:[0,20,40,60,80,100,120,140,160,180,200];
    for(const v of ticks){
      line(X(v),top,X(v),bottom,'#344e64',1,'3 5');
      label(X(v),bottom+43,v)
    }
    line(left,top,left,bottom,'#7596ae');line(left,bottom,right,bottom,'#7596ae');
    label(right,h-35,trial?'时间（年）':'存量 B（吨）',dim,'end');
    if(trial){
      const {fixed,feedback}=trial;
      line(left,Y(o.b),right,Y(o.b),white,1,'4 5');
      curve(feedback.stocks.map((v,k)=>[k,v]),mint,3);
      curve(fixed.stocks.map((v,k)=>[k,v]),amber,2.8,trial.loss?'':'7 7');
      line(x,top,x,bottom,white,1.5,'5 4');
      dot(x,Y(feedback.stocks[year]),mint,6,mint);
      dot(x,Y(fixed.stocks[year]),white,4,amber)
    }else{
      // Draw the B -> 0+ limits as open endpoints. Zero is never selectable.
      const G=b=>b*(200-b)/400,J=b=>(b-c)*(200-b)/400;
      const samples=Array.from({length:201},(_,n)=>n);
      curve(samples.map(n=>[n,G(n)]),blue,3);
      if(c){
        curve(samples.map(n=>[n,J(n)]),mint,3);
        dot(left,Y(J(0)),mint,3.4);
        dot(X(j.b),Y(j.net),mint,6)
      }
      dot(left,Y(0),blue,3.4);
      dot(X(100),Y(25),blue,6);
      line(a,top,a,bottom,amber,2,'6 4');
      line(x,top,x,bottom,white,1.5,'4 4');
      const u=X(o.b),v=Y(o.net);
      out+=path(`M${u} ${v-9}l9 9 -9 9 -9 -9Z`,white,1.6);
      if(m.showCost){
        const y1=Y(p.harvest),y2=Y(p.net),mid=(y1+y2)/2;
        const side=x>left+width*.56?-1:1;
        line(x,y1,x,y2,amber,3);
        line(x,mid,x+side*14,mid,amber,1.8);
        label(x+side*19,mid+4,'成本 '+fmt(p.cost,5),amber,side<0?'end':'start',true)
      }
      if(c)dot(x,Y(p.net),white,4.5,mint);
      dot(x,Y(p.harvest),white,4.5,blue)
    }
    line(x,bottom,x,bottom+8,white,1.4);
    probe.style.left=x+'px';probe.style.top=(bottom+18)+'px';
    const chart=$('stockChart');
    chart.setAttribute('viewBox',`0 0 ${w} ${h}`);chart.innerHTML=out
  }
  return {enter,lesson,panel,draw}
};
