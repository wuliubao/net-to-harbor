window.createEulerLab=function(host,refresh){
  'use strict';
  const $=id=>document.getElementById(id),cursor=$('eulerCursor'),ranks=$('eulerRanks');
  const mint='#61e9c0',orange='#ffb364',blue='#79d8ff',dim='#acc6d9',white='#eaf8ff';
  const fmt=(v,k=4)=>String(+v.toFixed(k)).replace('-','−');
  // Keep the sign on either side of a crossing, even for sub-gram errors.
  const tiny=v=>v!==0&&Math.abs(v)<.00005;
  const signed=v=>(v>0?'+':'')+(tiny(v)?v.toExponential(2).replace('-','−'):fmt(v));
  const stepSize=n=>n===1?'1':'1/'+n;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const reference=[1,12,52,365],labels=['按年','按月','52 步','按天'];
  let state,run,selected=null,showExact=false,finalOnly=false,plot,drag,view,benchmarks;
  function enter(step,reset=false){
    selected=null;drag=null;
    if(reset){showExact=false;finalOnly=false}
    if(step===3)finalOnly=false
  }
  function seek(i){
    selected=clamp(i,state.step===2?0:1,state.end.i);
    refresh()
  }
  $('eulerAnnual').onclick=()=>refresh(1);
  $('eulerFiner').onclick=()=>refresh(2*state.n);
  $('eulerReveal').onclick=()=>{showExact=!showExact;refresh()};
  $('eulerPrev').onclick=()=>seek(state.pt.i-1);
  $('eulerNext').onclick=()=>seek(state.pt.i+1);
  $('eulerEnd').onclick=()=>seek(state.end.i);
  $('eulerJump').onclick=()=>seek(state.step===2?state.peak.i:state.pt.i===state.end.i?1:state.pt.i+state.n);
  $('eulerWorst').onclick=()=>{finalOnly=false;refresh()};
  $('eulerLast').onclick=()=>{finalOnly=true;refresh()};
  ranks.onclick=e=>{
    const b=e.target.closest('[data-n]');if(b)refresh(+b.dataset.n)
  };
  function pick(e){
    if(!plot)return;
    const t=clamp((e.clientX-host.getBoundingClientRect().left-plot.x)/plot.w,0,1);
    if(state.step===0){
      const n=clamp(Math.round(1/Math.max(t,1/365)),1,365);
      if(n!==state.n)refresh(n)
    }else{
      const i=Math.round(t*state.end.i);if(i!==state.pt.i)seek(i)
    }
  }
  host.onpointerdown=e=>{
    if(state.step===3||!plot||!e.isPrimary||e.button!==0)return;
    drag=e.pointerId;host.setPointerCapture(drag);
    if(e.target!==cursor)pick(e)
  };
  host.onpointermove=e=>{if(e.pointerId===drag)pick(e)};
  host.onpointerup=host.onpointercancel=host.onlostpointercapture=()=>{drag=null};
  cursor.onkeydown=e=>{
    const first=state.step===0,lo=state.step===2?0:1,hi=first?365:state.end.i;
    const inc={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageDown:-state.n,PageUp:state.n}[e.key];
    if(!inc&&e.key!=='Home'&&e.key!=='End')return;
    e.preventDefault();
    const v=first?366-state.n:state.pt.i;
    const next=e.key==='Home'?lo:e.key==='End'?hi:clamp(v+inc,lo,hi);
    if(first)refresh(366-next);else seek(next)
  };
  function python(n,i){
    return ['from math import exp',`n, k = ${n}, ${i}    # 每年步数、查看第几步`,
      'def exact(t):','    return 200 / (1 + 4*exp(-0.5*t))',
      'b = [40.0]','for j in range(8*n):','    x = b[-1]',
      '    speed = 0.5*x*(1 - x/200)','    b.append(x + speed/n)',
      'err = [x - exact(j/n) for j, x in enumerate(b)]',
      'peak = max(range(len(b)), key=lambda j: abs(err[j]))',
      'print(k/n, b[k], exact(k/n), err[k])  # 时刻、两种解、偏差',
      'print(b[-1], abs(err[-1]))  # 终值、终点绝对误差',
      'print(peak/n, abs(err[peak]))  # 最大偏差的时刻和大小']
  }
  function lesson(step,n){
    if(!run||run.n!==n){
      if(step===1&&selected!==null&&run)selected=clamp(Math.round(selected*n/run.n),1,8*n);
      else selected=null;
      run=HarborModel.eulerBay(n)
    }
    const {points,peak,end,maxError}=run;
    const i=step===0?1:step===3?end.i:selected??(step===1?n:peak.i);
    const pt=points[i],prev=points[Math.max(0,i-1)];
    const m={...run,pt,prev,step,showExact,finalOnly};
    const quiz=[
      ['起点速度为每年 16 吨，按月计算的第一步增加多少？',['16 吨','16/12 吨'],1,'速度的单位是吨/年。一个月是 1/12 年，增量要乘以这段时间。'],
      ['每次走到新节点，要重新计算什么？',['增长速度','环境容量'],0,'速度取决于当前存量，容量在本实验中固定为 200 吨。'],
      ['怎样找出整个网格的最大绝对误差？',['只看最后一点','逐点比较'],1,'先对齐时刻，逐点取两种解之差的绝对值，再取最大值。'],
      ['按月计算，模型对现实就一定准确了 12 倍吗？',['一定','不一定'],1,'这里只比较欧拉解和同一方程的解析解。步长再小，也不会自动补上真实的迁徙。']
    ][step];
    let heading,text,formula,value,note,hud,stats,key;
    if(step===0){
      heading='把速度换成这一段的增量';
      text='把 40 代入增长式，得到 0.5 × 40 × (1 − 40/200) = 16 吨/年。向左拖动白线，试试只按这个速度走半年或一个月。';
      formula='下一步存量 = 起点存量 + 速度 × 步长';
      value=`40 + 16 × ${stepSize(n)} ${Number.isInteger(pt.b)?'=':'≈'} ${fmt(pt.b)}`;
      hud=['第一步',fmt(pt.b),'吨'];
      stats=[['每步时长',stepSize(n)+' 年',white],['首步增加',fmt(pt.b-40)+' 吨',orange]];
      if(showExact)stats.push(['同时刻解析解',fmt(pt.exact)+' 吨',mint]);
      note=showExact?`第一步少算了 ${fmt(-pt.error,6)} 吨。起初鱼群增长得越来越快，沿用起点速度会低估增长。`:
        '橙线是第一步。先猜它在连续曲线的上方还是下方，再点「叠加解析解」核对。';
      key=[[orange,'欧拉第一步'],showExact?[mint,'解析解']:[blue,n===1?'起点存量':'起点速度']]
    }else if(step===1){
      heading='每走一段，重算一次速度';
      text='把上一步算出的鱼量当成新起点。沿橙线前进，留意斜率先变大、再变小。拖动白线可以回看任意一步。';
      formula=`第 ${i} 步，从 ${fmt(prev.t)} 年走到 ${fmt(pt.t)} 年`;
      value=`${fmt(prev.b)} + ${fmt(prev.rate)} × ${stepSize(n)} ≈ ${fmt(pt.b)}`;
      hud=['欧拉存量',fmt(pt.b),'吨'];
      stats=[['这段的速度',fmt(prev.rate)+' 吨/年',blue],['这段增加',fmt(pt.b-prev.b)+' 吨',orange],['下段的速度',fmt(pt.rate)+' 吨/年',mint]];
      note='存量接近 100 吨时，增长最快。再往上，空间越来越紧，增长逐渐放慢。';
      key=[[orange,'已走过的折线'],[dim,'后续折线']]
    }else if(step===2){
      heading='最远的地方在第几年？';
      text='上图叠加解析解，下图把同一时刻的差放大。橙线在零线下方表示少算，在上方表示多算。切换「最大误差」和「第 8 年」比较。';
      formula=`第 ${fmt(pt.t)} 年，欧拉值 − 解析值`;
      value=tiny(pt.error)?`Bₖ − B(tₖ) ≈ ${signed(pt.error)}`:
        `${fmt(pt.b)} − ${fmt(pt.exact)} ≈ ${signed(pt.error)}`;
      hud=['最大误差',fmt(maxError),'吨'];
      stats=[['最大误差时刻',fmt(peak.t)+' 年',mint],['第 8 年偏差',signed(end.error)+' 吨',orange]];
      note=i===peak.i?`这套网格里，第 ${i} 步偏得最远，少算了 ${fmt(maxError)} 吨。`:
        i===0?'两种解从同一个初值出发。':`这里${pt.error<0?'少算':'多算'}了 ${tiny(pt.error)?Math.abs(pt.error).toExponential(2):fmt(Math.abs(pt.error),6)} 吨。${i===end.i?'只看终点会漏掉中途更大的误差。':'拖动白线继续比较。'}`;
      key=[[orange,'欧拉近似'],[mint,'解析解']]
    }else{
      heading='算得更细，能证明什么？';
      text='点一行切换步长。各行用同一把尺子，条越短，离解析解越近。再把比较标准换成第 8 年，看看误差会怎样变化。';
      formula=finalOnly?'终点绝对误差 = |欧拉终值 − 解析终值|':'全网格最大误差 = 各时刻绝对误差的最大值';
      value=finalOnly?`|${fmt(end.b)} − ${fmt(end.exact)}| ≈ ${fmt(Math.abs(end.error))}`:
        `第 ${fmt(peak.t)} 年，约 ${fmt(maxError)} 吨`;
      hud=['第 8 年',fmt(end.b),'吨'];
      stats=[['更新次数',String(8*n)+' 次',blue],['第 8 年解析解',fmt(end.exact)+' 吨',mint]];
      note='缩小步长能减小数值误差。真实海湾一旦有鱼群迁出，还得修改增长方程。';
      key=[[orange,'绝对误差'],[mint,'当前步长']]
    }
    return {m,heading,text,formula,value,hud,key,note,stats,quiz,rows:[],code:python(n,i),line:[7,8,9,finalOnly?12:10][step]}
  }
  function panel(d){
    state=d.m;
    const {step,n,pt,end,peak}=state;
    $('eulerFirst').hidden=step!==0;$('eulerWalk').hidden=step!==1&&step!==2;
    $('eulerMetric').hidden=ranks.hidden=step!==3;cursor.hidden=step===3;
    host.classList.toggle('comparing',step===3);
    $('eulerFiner').disabled=n*2>365;$('eulerAnnual').disabled=n===1;
    $('eulerReveal').setAttribute('aria-pressed',showExact);
    $('eulerReveal').textContent=showExact?'隐藏解析解':'叠加解析解';
    $('eulerPrev').disabled=pt.i<=(step===1?1:0);
    $('eulerNext').disabled=$('eulerEnd').disabled=pt.i===end.i;
    $('eulerJump').textContent=step===2?'最大误差':pt.i===end.i?'回到首步':pt.i+n>end.i?'走到终点':'再走一年';
    $('eulerJump').disabled=step===2&&pt.i===peak.i;
    $('eulerLast').setAttribute('aria-pressed',finalOnly);
    $('eulerWorst').setAttribute('aria-pressed',!finalOnly);
    $('hint').textContent=['拖白线切分第一年','拖动白线回看','上下两图共用时间轴','点击一行切换步长'][step];
    if(step<3)$('advance').textContent=['接成八年折线','寻找最大误差','对比四种步长'][step];
    $('eulerList').innerHTML=d.stats.map(([label,v,c])=>`<div><span>${label}</span><b style="color:${c}">${v}</b></div>`).join('');
    $('eulerNote').textContent=d.note;
    if(step<3){
      cursor.setAttribute('aria-label',step?'查看网格时刻':'第一步时长');
      cursor.setAttribute('aria-valuemin',step===0?1/365:step===1?1:0);
      cursor.setAttribute('aria-valuemax',step?end.i:1);
      cursor.setAttribute('aria-valuenow',step?pt.i:1/n);
      cursor.setAttribute('aria-valuetext',step?`第 ${pt.i} 步，${fmt(pt.t)} 年`:stepSize(n)+' 年')
    }else{
      benchmarks??=reference.map(k=>HarborModel.eulerBay(k));
      const list=reference.includes(n)?benchmarks:[...benchmarks,state].sort((a,b)=>a.n-b.n);
      const measure=a=>finalOnly?Math.abs(a.end.error):a.maxError;
      const max=measure(list[0]);
      const focus=ranks.contains(document.activeElement);
      ranks.innerHTML=list.map(a=>{
        const v=measure(a),name=labels[reference.indexOf(a.n)]||a.n+' 步';
        return `<button data-n="${a.n}" aria-pressed="${a.n===n}" aria-label="每年 ${a.n} 步，${finalOnly?'终点绝对误差':'最大绝对误差'} ${fmt(v)} 吨"><span>${name}</span><span class="eTrack"><i style="width:${v/max*100}%"></i></span><b>${fmt(v)}</b></button>`
      }).join('');
      if(focus)ranks.querySelector('[aria-pressed=true]').focus({preventScroll:true})
    }
  }

  // Project the cutaway into the plot's pixel coordinates. The front edge
  // of each slab joins two Euler nodes. Its rear edge gives the bay depth.
  function bay(T,kit){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,2000);
    camera.position.z=800;
    scene.add(new T.HemisphereLight(0xe5faff,0x78aec4,.81));
    const sun=new T.DirectionalLight(0xffefce,.67);
    sun.position.set(-2,7,5);scene.add(sun);
    const boat=kit.boat.clone();scene.add(boat);
    const fish=[];
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const fin=new T.MeshLambertMaterial({color:0x65c8d2,side:T.DoubleSide});
    for(let j=0;j<32;j++){
      const a=new T.Group();a.add(new T.Mesh(kit.body,material));
      const tail=new T.Mesh(kit.tail,fin);tail.position.x=-.33;a.add(tail);
      a.rotation.set(.3,j%4===2?Math.PI-.3:-.18,.09*Math.sin(j*9));
      scene.add(a);fish.push(a)
    }
    // Reuse one vertex buffer while scrubbing through the timeline.
    const capacity=640*18,geo=new T.BufferGeometry();
    const pos=new T.BufferAttribute(new Float32Array(capacity*3),3);
    const rgb=new T.BufferAttribute(new Float32Array(capacity*3),3);
    geo.setAttribute('position',pos);geo.setAttribute('color',rgb);
    const water=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    water.frustumCulled=false;scene.add(water);
    const colors=[0x0a2b48,0x135575,0x1c7593,0x248da2,0x12425f,0x15627d].map(c=>new T.Color(c));
    return (renderer,w,h,path,bottom,at,first)=>{
      camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      const width=path.at(-1)[0]-path[0][0],dx=w<500?6:13,dy=dx*.64;
      let k=0;
      const vertex=([x,y,z,c])=>{
        pos.setXYZ(k,x,h-y,z);
        const color=colors[c];rgb.setXYZ(k++,color.r,color.g,color.b)
      };
      function face(a,b,c,d){for(const v of [a,b,c,a,c,d])vertex(v)}
      for(let j=1;j<path.length;j++){
        const [x,y]=path[j-1],[u,v]=path[j];
        face([x,y,0,1],[u,v,0,1],[u,bottom,0,0],[x,bottom,0,0]);
        face([x,y,0,3],[x+dx,y-dy,-8,2],[u+dx,v-dy,-8,2],[u,v,0,3]);
        if(j===path.length-1)face([u,v,0,5],[u+dx,v-dy,-8,4],[u+dx,bottom-dy,-8,0],[u,bottom,0,0])
      }
      geo.setDrawRange(0,k);pos.needsUpdate=rgb.needsUpdate=true;
      const left=path[0][0],right=path.at(-1)[0],target=first?left+width*.56:at;
      const scale=Math.min(19,width*.072);
      const boatX=clamp(target,left+1.8*scale,right-1.8*scale);
      function level(x){
        const j=clamp(Math.floor((x-left)/width*(path.length-1)),0,path.length-2);
        const [x0,y0]=path[j],[x1,y1]=path[j+1];
        return y0+(y1-y0)*(x-x0)/(x1-x0)
      }
      const hullY=level(boatX)-dy+(first&&showExact?0:2);
      boat.visible=hullY-2.5*scale>48;
      boat.scale.setScalar(scale);boat.position.set(boatX,h-hullY,36);
      boat.rotation.set(.29,-.26,Math.min(.25,Math.atan((level(boatX-scale)-level(boatX+scale))/(2*scale))));
      fish.forEach((a,j)=>{
        const school=j%3,row=Math.floor(j/3);
        const u=[.20,.51,.80][school]+.10*Math.sin(row*2.37+school)+.042*(row%2);
        const x=left+width*u;
        const top=level(x)+17,depth=bottom-top;
        a.visible=depth>17&&j<width/18;
        a.position.set(x,h-top-depth*(.34+.27*(school%2)+.24*Math.cos(row*3.89+school)),15);
        a.scale.setScalar(Math.min(26,width*.057,depth*.48)*(1+.16*Math.sin(j*12)))
      });
      renderer.render(scene,camera)
    }
  }
  function draw(m,renderer,kit){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    const {step,n,points,peak,end,pt,maxError}=m,small=w<510;
    const first=step===0,diff=step===2;
    const x=small?39:57,right=w-(small?27:45),top=small?88:82;
    const bottom=diff?Math.round(h*.54):h-76,width=right-x;
    let out='',grid='';
    const line=(a,b,u,v,c,size=1,dash='')=>`<path d="M${a} ${b}L${u} ${v}" stroke="${c}" stroke-width="${size}" stroke-dasharray="${dash}" fill="none"/>`;
    const label=(a,b,s,c=dim,align='middle',cls='')=>`<text x="${a}" y="${b}" text-anchor="${align}" fill="${c}" class="${cls}">${s}</text>`;
    const dot=(a,b,r,c)=>`<circle cx="${a}" cy="${b}" r="${r}" fill="${c}" stroke="#0c2636" stroke-width="1.5"/>`;
    const curve=(path,c,size=2,dash='')=>`<polyline points="${path.map(([a,b])=>a.toFixed(2)+','+b.toFixed(2)).join(' ')}" fill="none" stroke="${c}" stroke-width="${size}" stroke-linejoin="round" stroke-dasharray="${dash}"/>`;
    const flush=()=>{for(const [id,html] of [['eulerGrid',grid],['eulerLines',out]]){
      $(id).setAttribute('viewBox',`0 0 ${w} ${h}`);$(id).innerHTML=html
    }};
    const caption=first?`步长 ${stepSize(n)} 年`:step===3?`每年 ${n} 步`:`第 ${fmt(pt.t,3)} 年`;
    out+=label(w-16,33,caption,white,'end');
    if(step===3){
      plot=null;renderer?.clear();
      out+=label(18,73,m.finalOnly?'第 8 年绝对误差（吨）':'全网格最大绝对误差（吨）',dim,'start');
      out+=label(w-18,h-52,`步长 ${stepSize(n)} 年 · 共算 ${8*n} 步`,dim,'end');
      flush();return
    }
    plot={x,w:width};
    const years=first?1:8,y0=first?32:0,y1=first?60:200;
    const X=t=>x+t*width/years,Y=b=>bottom-(b-y0)*(bottom-top)/(y1-y0);
    const a=X(pt.t),b=Y(pt.b);
    const samples=first?n:end.i;
    const count=Math.min(600,samples);
    // Plot all breakpoints on coarse grids. On dense grids only the drawing
    // is sampled; comparisons, cursor positions and errors use the full grid.
    const path=Array.from({length:count+1},(_,j)=>{
      const q=points[Math.round(j*samples/count)];return [X(q.t),Y(q.b)]
    });
    const ticks=first?[0,.25,.5,.75,1]:small?[0,2,4,6,8]:[0,1,2,3,4,5,6,7,8];
    for(const v of first?[32,40,48,56,60]:[0,50,100,150,200]){
      grid+=line(x,Y(v),right,Y(v),'#385169',1,'4 4');
      out+=label(x-9,Y(v)+4,v,dim,'end')
    }
    for(const t of ticks){
      grid+=line(X(t),top,X(t),bottom,'#29455c');
      out+=label(X(t),h-54,fmt(t))
    }
    out+=line(x,top,x,bottom,'#7193aa')+line(x,bottom,right,bottom,'#7193aa');
    out+=label(x,top-15,'存量（吨）',dim,'start');
    out+=label(right,h-35,'时间（年）',dim,'end');
    if(diff)renderer?.clear();
    else if(renderer){
      view??=bay(THREE,kit);view(renderer,w,h,path,bottom,a,first)
    }else{
      grid+=`<polygon points="${x},${bottom} ${path.map(q=>q.join(',')).join(' ')} ${right},${bottom}" fill="#155879" opacity=".62"/>`
    }
    if(diff||first&&m.showExact){
      const exact=Array.from({length:257},(_,j)=>[X(years*j/256),Y(HarborModel.stockAt(years*j/256))]);
      out+=curve(exact,mint,3)
    }
    if(first){
      if(n>1)out+=line(x,Y(40),right,Y(56),blue,2,'6 5');
      out+=line(x,Y(40),right,Y(40),n===1?blue:'#9fd3e5aa',1,'3 5');
      if(n>1)out+=curve(path,dim,1.7,'5 4');
      out+=line(x,Y(40),a,b,orange,4);
      if(n<=24)for(let j=2;j<=n;j++){
        const q=points[j];out+=line(X(q.t),Y(q.b),X(q.t),bottom,'#80dbfa50')
      }
      out+=label(x+7,Y(40)-(small?36:24),'起点 40',white,'start','strong');
      out+=label(right-8,top+15,m.showExact?`年底解析值 ${fmt(points[n].exact,3)}`:'起点速度 16 吨/年',m.showExact?mint:blue,'end','strong');
      if(m.showExact)out+=dot(a,Y(pt.exact),5,mint);
      out+=dot(x,Y(40),5,orange)
    }else if(!diff){
      out+=curve(path,dim,2,'5 5');
      const covered=path.filter(q=>q[0]<a);covered.push([a,b]);
      out+=curve(covered,orange,3.5);
      if(n<=4)for(const q of points)out+=dot(X(q.t),Y(q.b),n===1?4.5:3,q.i<=pt.i?orange:dim);
      out+=label(right,top-15,`第 ${pt.i} / ${end.i} 步`,dim,'end')
    }else{
      out+=curve(path,orange,2.5);
      if(n<=3)for(const q of points)out+=dot(X(q.t),Y(q.b),3,orange);
      const center=(bottom+h-100)/2+14,amplitude=(h-100-bottom)/2-14;
      const E=v=>center-v*amplitude/maxError;
      out+=label(x,bottom+23,'偏差（吨）',dim,'start');
      out+=label(right,bottom+23,`此处 ${signed(pt.error)}`,white,'end','strong');
      out+=line(x,center,right,center,'#728fa8',1.2)+label(x-9,center+4,'0',dim,'end');
      const errors=Array.from({length:count+1},(_,j)=>{
        const q=points[Math.round(j*samples/count)];return [X(q.t),E(q.error)]
      });
      out+=`<polygon fill="#f9b47420" points="${x},${center} ${errors.map(q=>q.join(',')).join(' ')} ${right},${center}"/>`;
      out+=curve(errors,orange,2.5);
      out+=dot(X(peak.t),E(peak.error),5,mint);
      out+=label(X(peak.t)+11,E(peak.error)+3,fmt(peak.error),mint,'start','strong');
      out+=dot(a,E(pt.error),4,white)+dot(a,Y(pt.exact),5,mint);
      out+=label(right,top-15,'每年 '+n+' 步',dim,'end')
    }
    out+=line(a,top,a,h-75,'#e6f6ffcd',1.6,'4 4')+dot(a,b,5,orange);
    cursor.style.left=a+'px';cursor.style.top=(h-76)+'px';
    flush()
  }
  return {lesson,panel,draw,enter}
};
