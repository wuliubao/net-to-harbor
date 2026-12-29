window.createMemoryLab=function(host,refresh){
  'use strict';
  const $=id=>document.getElementById(id),svg=host.querySelector('svg'),cursor=$('memoryCursor');
  const blue='#6cd4ff',mint='#5cebc0',orange='#ffb46d',dim='#b5cede',white='#edf6ff';
  const num=x=>String(+x.toFixed(3)),pct=x=>x>0&&x<.00001?'<0.001%':num(100*x)+'%';
  const when=t=>['今年','明年','后年'][t]||`${t} 年后`;
  let year=1,route=0,random=false,layout,drag,gpu;
  function enter(step){
    year=step===0?1:2;route=0;random=step===3;drag=layout=null
  }
  function seek(t){
    const v=Math.max(0,Math.min(10,t));
    if(year!==v){year=v;refresh()}
  }
  $('memoryYear').oninput=e=>seek(+e.target.value);
  $('memoryReset').onclick=()=>seek(0);
  $('memoryNext').onclick=()=>seek(year+1);
  $('memoryPaths').onclick=e=>{
    const b=e.target.closest('[data-path]');if(b){route=+b.dataset.path;refresh()}
  };
  $('memoryStart').onclick=e=>{
    const b=e.target.closest('[data-start]');if(b){random=!!+b.dataset.start;refresh()}
  };
  function python(p,t){
    return [`p, t = ${p}, ${t}`,'q = 1.0  # 已知今年歉收',
      'for _ in range(t):','    q = p*q + (1-p)*(1-q)',
      'print(q, p**t)  # 第 t 年歉收、从今年一直歉收',
      'straight = p**2','back = (1-p)**2','print(straight, straight + back)  # 三年连歉、后年歉收',
      'print(0.5 * straight)  # 平稳时随机选起点，三年连歉']
  }
  function lesson(step,p){
    const a=HarborModel.weatherMemory(p),{flip,years,straight,returning,either,randomStart}=a;
    const t=year,q=years[t],m={...a,step,t,q,route,random};
    const P=pct(p),F=pct(flip),at=when(t);
    const quiz=[
      ['如果今年丰收，明年转为歉收的概率是多少？',['p','1 − p','与 p 无关'],1,`保持与切换加起来是 100%。现在切换的概率为 ${F}。`],
      ['已知今年和后年都歉收，明年一定歉收吗？',['一定','未必'],1,'明年可能丰收，后年又转回歉收。点「揭开两条路」看看。'],
      ['把维持概率从 80% 改成 20%，哪一项不变？',['三年连歉','后年歉收'],1,'两种情况下，64% 与 4% 交换位置，加起来仍是 68%。'],
      ['随机选第一年时，为什么要再乘 ½？',['第一年也得歉收','只看两次转移'],0,'在这个对称模型的平稳状态下，随机选中的第一年有一半机会歉收。']
    ][step];
    let heading,text,formula,value,note,hud,key,bars;
    if(step===0){
      heading='明年，留在原岛还是换岛？';
      text=`从歉年岛出发，明年有 ${P} 的概率留在原岛，${F} 的概率转去丰年岛。点「走一年」，看看两座岛上的概率怎么变化。`;
      formula=t?`${at}歉收 = 留在歉年岛 + 从丰年岛转来`:'已知今年歉收';
      value=t?`${pct(q.stay)} + ${pct(q.back)} ${t<=2?'=':'≈'} ${pct(q.poor)}`:'q₀ = 100%';
      note=t?`前一年歉收的概率为 ${pct(years[t-1].poor)}。箭头标的是从各岛出发的条件概率，岛下的横条表示${at}的丰歉概率。`:'第 0 年是起点，还没有经历天气转移。';
      hud=[at+'歉收',q.poor];key=[[orange,'歉年'],[mint,'丰年']];
      bars=[[at+'歉收',q.poor,orange],[at+'丰收',1-q.poor,mint]]
    }else if(step===1){
      heading=['遮住明年，还能看出什么？','沿着一条路相乘','两条路都能到达后年'][route];
      text=[
        '今年已知歉收，后年也标上歉收。猜猜中间那一年有几种可能？先点「只看连歉」，再揭开另一条路。',
        `三年中，第一年已经确定。之后天气连续保持两次，沿着橙色路径把两个 ${P} 相乘。`,
        '中间一年也可能转丰，再转回歉收。两种情况不会同时发生，所以把两条路的概率加起来。'
      ][route];
      formula=['三年里有几次天气转移？','三年连歉 = p²','后年歉收 = p² + (1 − p)²'][route];
      value=['今年 → 明年 → 后年',`${P} × ${P} = ${pct(straight)}`,`${pct(straight)} + ${pct(returning)} = ${pct(either)}`][route];
      note=route===2?`两者相差 ${num(100*returning)} 个百分点，恰好是中间丰收的那条路。`:'这里只关注后年歉收的路径。后年丰收的路径没有画出。';
      hud=route===0?['维持概率',p]:route===1?['三年连歉',straight]:['后年歉收',either];
      key=route===0?[[dim,'明年未知']]:[[orange,'始终歉收'],[mint,'中途转丰']].slice(0,route);
      bars=route===0?[['保持',p,orange],['切换',flip,mint]]:[['歉 → 歉 → 歉',straight,orange],['歉 → 丰 → 歉',returning,mint]].slice(0,route)
    }else if(step===2){
      heading='只看那一年，还是年年都要？';
      text='蓝线允许中途丰收，橙线要求从今年起一直歉收。拖动竖线选一年，再轮流点「更易连坏」和「经常交替」。';
      formula='qₜ₊₁ = pqₜ + (1 − p)(1 − qₜ)';
      value=`${at}歉收概率 ${t<=3?'=':'≈'} ${pct(q.poor)}`;
      note=p===.5?'从明年起，每年歉收的概率都恰好是一半。':
        p<.5?'丰歉更容易交替，蓝线在 50% 上下摆动，幅度逐年缩小。':'天气更容易延续，蓝线从上方逐渐靠近 50%。';
      hud=[at+'歉收',q.poor];key=[[blue,'当年歉收'],[orange,'一直歉收']];
      bars=[[at+'歉收',q.poor,blue],[`连续 ${t+1} 年歉收`,q.streak,orange]]
    }else{
      heading='第一年是已知的，还是抽到的？';
      text='在长期稳定的天气中随机挑一个起点，第一年有一半机会歉收。切换起点，看看三年连歉的概率为什么会减半。';
      formula=random?'随机选起点，三年连歉 = ½p²':'已知今年歉收，三年连歉 = p²';
      value=`${random?'50%':'100%'} × ${pct(straight)} = ${pct(random?randomStart:straight)}`;
      note='海上的天气可能连续恶化。下一层回到渔港，研究鱼上岸后哪段航线会限制运量。';
      hud=['三年连歉',random?randomStart:straight];key=[[orange,'连续三个歉年']];
      bars=[['已知首年歉收',straight,orange],['随机选起点',randomStart,mint]]
    }
    return {m,heading,text,formula,value,note,key,bars,quiz,rows:[],hud:[hud[0],num(100*hud[1]),'%'],
      code:python(p,t),line:[3,route===1?5:7,4,random?8:5][step]}
  }
  function panel(d){
    const {step,t}=d.m,chart=step===2;
    $('stage').classList.toggle('chartView',chart);
    if(step===1&&route<2)$('advance').textContent=route?'揭开两条路':'只看连歉';
    $('memoryTime').hidden=step!==0&&!chart;
    $('memoryPaths').hidden=step!==1;
    $('memoryStart').hidden=step!==3;
    $('memoryYear').value=t;$('memoryYear').style.setProperty('--fill',t*10+'%');
    $('memoryWhen').textContent=when(t);
    $('memoryReset').disabled=!t;$('memoryNext').disabled=t===10;
    for(const b of $('memoryPaths').children)b.setAttribute('aria-pressed',+b.dataset.path===route);
    for(const b of $('memoryStart').children)b.setAttribute('aria-pressed',+b.dataset.start===+random);
    host.classList.toggle('chart',chart);cursor.hidden=!chart;
    $('hint').textContent=['箭头表示下一年去向','只画后年歉收的路径','拖动竖线选年份','切换第一年的条件'][step];
    $('memoryBars').innerHTML=d.bars.map(([label,x,c])=>`<div class="row" style="--color:${c}"><span>${label}</span><div class="line"><i style="width:${100*x}%"></i></div><b>${pct(x)}</b></div>`).join('');
    $('memoryNote').textContent=d.note
  }
  // Local units are island radii. Only the orthographic layout uses pixels.
  function build(T){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,3000);
    camera.position.z=1200;
    scene.add(new T.HemisphereLight(0xfffaff,0x89bad3,.82));
    const light=new T.DirectionalLight(0xffefd2,.72);
    light.position.set(-3,7,5);scene.add(light);
    const materials=new Map(),rock=new T.IcosahedronGeometry(1,0),ball=new T.IcosahedronGeometry(1,1);
    function island(poor){
      const root=new T.Group();root.rotation.x=.38;
      function add(geo,col,x,y,z,lit=true){
        const key=col+':'+lit;
        if(!materials.has(key))materials.set(key,lit?new T.MeshStandardMaterial({color:col,flatShading:true}):new T.MeshBasicMaterial({color:col}));
        const obj=new T.Mesh(geo,materials.get(key));root.add(obj);obj.position.set(x,y,z);return obj
      }
      function cyl(x,y,z,a,b,h,c,s=12){
        return add(new T.CylinderGeometry(a,b,h,s),c,x,y,z)
      }
      function stone(x,y,z,r,c){
        const o=add(rock,c,x,y,z);o.scale.set(r,r*.8,r);return o
      }
      cyl(0,-.25,0,.96,.76,.34,0x145776,18);
      cyl(0,-.07,0,1,.96,.09,poor?0x386997:0x2698ac,18);
      cyl(0,.015,0,.81,.92,.10,poor?0xa8947e:0xffd392);
      cyl(0,.085,0,.72,.8,.075,poor?0x647a78:0x55b28a);
      for(const [x,z,r] of [[.69,.29,.14],[-.48,.6,.12],[-.68,.45,.09],[.41,.59,.08],[-.8,-.27,.14]]){
        stone(x,.1,z,r,poor?0x7892a8:0x99b1ab)
      }
      for(const [x,z,h] of [[-.49,-.08,.33],[-.24,-.29,.52],[.5,-.15,.35],[.4,.24,.22]]){
        cyl(x,.18,z,.027,.036,.2,0x765336,5);
        cyl(x,.22+h*.35,z,0,h*.43,h*.87,poor?0x24566a:0x16765b,7);
        cyl(x,.22+h*.67,z,0,h*.32,h*.68,poor?0x398293:0x32bb80,7)
      }
      const hut=add(new T.BoxGeometry(.42,.26,.34),0xffebbe,-.035,.245,.20);
      hut.rotation.y=-.24;
      const roof=cyl(-.035,.47,.20,.015,.385,.235,0xd65d37,4);roof.rotation.y=Math.PI/4-.24;
      add(new T.BoxGeometry(.09,.16,.04),0x254360,-.095,.2,.37).rotation.y=-.24;
      if(poor){
        for(const [x,y,r] of [[-.39,1.27,.29],[.35,1.29,.33],[0,1.44,.395],[-.06,1.21,.35]]){
          const o=add(ball,y>1.3?0x97b1cf:0x6689ad,x,y,0);o.scale.set(r*1.18,r*.9,r)
        }
        for(let j=0;j<9;j++){
          const streak=add(new T.CylinderGeometry(.009,.014,.17,5),blue,(j-4)*.127,.79+(j%3)*.069,.08,false);
          streak.rotation.z=-.32
        }
      }else{
        const sun=add(ball,0xffc044,.04,1.26,0,false);sun.scale.setScalar(.32);
        for(let i=0;i<12;i++){
          const phi=i*Math.PI/6;
          add(new T.BoxGeometry(.031,.14,.032),0xffdf85,.04+.49*Math.sin(phi),1.26+.49*Math.cos(phi),0,false).rotation.z=-phi
        }
      }
      return root
    }
    const poor=island(true),fair=island(false);
    const pool=[poor,poor.clone(),poor.clone(),fair];
    scene.add(...pool);
    return (w,h,list,r)=>{
      camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      for(const item of pool)item.visible=false;
      let j=0;
      for(const {x,y,s,bad} of list){
        const item=pool[bad?j++:3];item.visible=true;
        item.position.set(x,h-y,0);item.scale.setScalar(s)
      }
      r.render(scene,camera)
    }
  }
  function draw(m,renderer){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const {step,t,q,p,flip,straight,returning,route,random}=m;
    const small=w<485,mid=w/2,list=[];
    const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    layout=null;
    let out='<defs>';
    for(const [i,c] of [orange,mint,blue,dim].entries()){
      out+=`<marker id="arr7${i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10L2 5Z" fill="${c}"/></marker>`
    }
    out+='</defs>';
    const label=(x,y,str,c=white,cls='',anchor='middle')=>{
      out+=`<text x="${x}" y="${y}" fill="${c}" text-anchor="${anchor}" class="${cls}">${String(str).replaceAll('<','&lt;')}</text>`
    };
    const rect=(x,y,width,height,c,r=4)=>{out+=`<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${r}" fill="${c}"/>`};
    function arrow(d,color,value,hidden=false,mass=0){
      const i=[orange,mint,blue,dim].indexOf(color);
      out+=`<path d="${d}" stroke="${color}" fill="none" stroke-width="${1.6+value*3}" marker-end="url(#arr7${i})" ${hidden?'stroke-dasharray="4 5"':''}/>`
      if(motion&&mass>0){
        out+=`<circle r="${2+5*Math.sqrt(mass)}" fill="${color}" stroke="#ecf8ff" visibility="hidden"><set attributeName="visibility" to="visible" dur=".84s"/><animateMotion path="${d}" dur=".84s"/></circle>`
      }
    }
    function island(x,y,s,bad){
      list.push({x,y,s,bad});
      const c=bad?orange:mint;
      out+=`<ellipse cx="${x}" cy="${y+4}" rx="${s*1.14}" ry="${s*.49}" fill="${c}10" stroke="${c}60"/>`;
      if(!renderer){
        out+=`<g transform="translate(${x},${y}) scale(${s})">
        <ellipse cy=".18" rx="1" ry=".44" fill="#236181"/>
        <ellipse rx=".92" ry=".39" fill="${bad?'#80796e':'#3caf86'}" stroke="${c}" stroke-width=".05"/>
        <path d="M-.25 .04v-.32h.5v.32Z" fill="#ffedcd"/><path d="M-.34 -.25L0 -.57L.34 -.25Z" fill="#f38b60"/>
        ${bad?'<path d="M-.4 -1H.4A.24 .24 0 1 0 .29 -1.45A.34 .34 0 0 0 -.33 -1.45A.24 .24 0 1 0 -.4 -1" fill="#8daac7"/><path d="M-.34 -.9l.09 .24M0 -.9l.09 .24M.34 -.9l.09 .24" stroke="#64cfff" stroke-width=".05"/>':'<circle cy="-1.23" r=".39" fill="#ffcc54"/><circle cy="-1.23" r=".51" fill="none" stroke="#ffde8a" stroke-dasharray=".08 .18" stroke-width=".12"/>'}
        </g>`
      }
    }
    function bar(x,y,width,v,c){
      rect(x,y,width,7,'#29445a');rect(x,y,width*v,7,c)
    }
    if(step===0){
      const left=.218*w,right=w-left,y=h*.57,s=Math.min(w*.152,(h-65)*.193);
      label(w-18,34,t<=2?'第 '+t+' 年 · '+when(t):when(t),dim,'','end');
      const prev=t?m.years[t-1].poor:0;
      for(const [x,bad,k] of [[left,true,-1],[right,false,1]]){
        const color=bad?orange:mint,share=bad?q.poor:1-q.poor;
        island(x,y,s,bad);
        const loopY=y-1.9*s;
        arrow(`M${x-.95*s*k} ${y-.49*s} C${x-1.55*s*k} ${loopY-26} ${x+1.54*s*k} ${loopY-26} ${x+.95*s*k} ${y-.49*s}`,color,p,false,t?(bad?prev:1-prev)*p:0);
        label(x,loopY-7,'保持 '+pct(p),color,'halo');
        label(x,y+s*.92+12,(bad?'歉年岛':'丰年岛')+'  '+pct(share),color,'strong');
        bar(x-.155*w,y+s*.92+25,w*.31,share,color)
      }
      for(const k of [1,-1]){
        const a=mid-k*(mid-left-s*1.14),b=w-a;
        const y1=y-s*.36-k*14;
        arrow(`M${a} ${y1} Q${mid} ${y1-k*s*1.25} ${b} ${y1}`,blue,flip,false,t?(k===1?prev:1-prev)*flip:0);
        label(mid,y1-k*(s*.62+15)+5,'转'+(k===1?'丰 ':'歉 ')+pct(flip),blue,'halo')
      }
    }else if(step===1){
      const left=w*.133,right=w-left,y=.55*h,s=Math.min(.085*w,(h-80)*.105);
      const node=(x,y,bad)=>{island(x,y,s,bad);label(x,y+.72*s+12,bad?'歉收':'丰收',bad?orange:mint,'strong')};
      label(w-17,34,'今年已知歉收',dim,'','end');
      for(const [x,name] of [[left,'今年'],[mid,'明年'],[right,'后年']])label(x,71,name,dim);
      node(left,y,true);node(right,y,true);
      if(!route){
        arrow(`M${left+s*1.24} ${y}H${mid-s}`,dim,.35,true);
        arrow(`M${mid+s} ${y}H${right-s*1.24}`,dim,.35,true);
        rect(mid-s*.91,y-s*1.65,s*1.82,s*2.5,'#25465c',12);
        label(mid,y,'?',white,'big');
        label(mid,y+s+22,'点下方按钮揭晓',dim)
      }else{
        const two=route===2;
        for(const k of two?[-1,1]:[-1]){
          const my=two?y+k*(h-100)*.244:y,good=k===1;
          const c=good?mint:orange,v=good?flip:p;
          node(mid,my,!good);
          for(const [a,b,ya,yb] of [[left,mid,y,my],[mid,right,my,y]]){
            const t=s*1.21/(b-a),l=a+s*1.21,u=b-s*1.21;
            arrow(`M${l} ${ya+(yb-ya)*t} L${u} ${yb-(yb-ya)*t}`,c,v);
            label((a+b)/2,(ya+yb)/2+(good?21:-12),pct(v),c,'halo')
          }
          label(mid,my+.72*s+32,pct(good?returning:straight),c,'strong')
        }
      }
    }else if(step===2){
      const left=small?45:57,right=w-24,top=82,bottom=h-75;
      const X=j=>left+(right-left)*j/10,Y=v=>bottom-(bottom-top)*v;
      layout={left,right};
      label(w-16,34,`连歉 ${t+1} 年  ${pct(q.streak)}`,orange,'','end');
      for(let i=0;i<=4;i++){
        const y=Y(i/4);
        out+=`<path d="M${left} ${y}H${right}" stroke="${i===2?'#acbfd3':'#7facca53'}" ${i===2?'stroke-dasharray="5 5"':''}/>`;
        label(left-6,y+4,pct(i/4),dim,'','end')
      }
      for(let j=0;j<=10;j++){
        rect(X(j),top,1,bottom-top,'#83b5df27');
        label(X(j),bottom+23,j,t===j?white:dim)
      }
      label(mid,bottom+42,'从今年算起的年数',dim);
      rect(X(t)-.7,top,1.4,bottom-top,white);
      for(const [field,c] of [['poor',blue],['streak',orange]]){
        const coords=m.years.map(d=>`${X(d.t)},${Y(d[field])}`);
        out+=`<polyline points="${coords.join(' ')}" stroke="${c}" stroke-width="${field==='poor'?3.3:2.5}" stroke-linejoin="round" fill="none"/>`;
        for(const row of m.years){
          const radius=(row.t===t?5:2.5)+(field==='poor'?1.6:0);
          out+=`<circle cx="${X(row.t)}" cy="${Y(row[field])}" r="${radius}" fill="#0c2537" stroke="${c}" stroke-width="2"/>`
        }
      }
      cursor.style.left=X(t)+'px';cursor.style.top=bottom+'px';
      cursor.setAttribute('aria-valuenow',t);
      cursor.setAttribute('aria-valuetext',`${when(t)}歉收 ${pct(q.poor)}，一直歉收 ${pct(q.streak)}`)
    }else{
      const y=h*.49,s=Math.min(w*.097,h*.127),x0=w*.15,f=random?.5:1;
      label(w-16,34,random?'随机选起点':'已知首年歉收',mint,'','end');
      const X=i=>x0+(mid-x0)*i;
      for(let j=0;j<3;j++){
        const x=X(j);
        island(x,y,s,true);
        label(x,y+s*.76+10,['第一年','第二年','第三年'][j],dim);
        label(x,y+s*.76+33,pct(f*p**j),orange,'strong');
        if(j<2){
          arrow(`M${x+s*1.2} ${y}H${X(j+1)-s*1.2}`,orange,p);
          label((x+X(j+1))/2,y-19,'× '+pct(p),orange,'halo')
        }
      }
      const by=h-.178*h;
      bar(.1*w,by,.8*w,f*straight,orange);
      label(mid,by+29,`${pct(f)} × ${pct(p)} × ${pct(p)} = ${pct(f*straight)}`,white,'strong')
    }
    if(renderer){gpu??=build(window.THREE);gpu(w,h,list,renderer)}
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=out
  }
  function move(e){
    if(!layout)return;
    const {left,right}=layout,x=e.clientX-host.getBoundingClientRect().left;
    seek(Math.round(10*(x-left)/(right-left)))
  }
  host.onpointerdown=e=>{
    if(!layout||e.button!==0||!e.isPrimary)return;
    host.setPointerCapture(e.pointerId);drag=e.pointerId;move(e)
  };
  host.onpointermove=e=>{if(drag===e.pointerId)move(e)};
  host.onpointerup=host.onpointercancel=host.onlostpointercapture=()=>{drag=null};
  cursor.onkeydown=e=>{
    const keys={ArrowLeft:year-1,ArrowRight:year+1,ArrowUp:year+1,ArrowDown:year-1,Home:0,End:10};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();seek(keys[e.key])}
  };
  function reveal(){
    if(route===2)return false;
    route++;return true
  }
  return {enter,lesson,panel,draw,reveal}
};
