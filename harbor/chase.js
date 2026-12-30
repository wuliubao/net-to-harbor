window.createChaseLab=function(host,refresh){
  'use strict';
  const $=id=>document.getElementById(id),clock=$('chaseClock'),origin=$('chaseOrigin'),time=$('chaseTime');
  const blue='#73d9ff',gold='#ffb269',mint='#63ebc1',dim='#a9c6db',white='#e9f7ff';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fmt=(v,k=3)=>String(+v.toFixed(k)).replace('-','−');
  const pair=(p,k=2)=>`(${fmt(p.x,k)}, ${fmt(p.y,k)})`;
  const rate=v=>v===0?'0':Math.abs(v)<.001?v.toExponential(1):(v>0?'+':'')+fmt(v);
  let run,step=0,i=0,timer=0,fine=false,trace=false,dxLine=false,dyLine=false,axes,school;
  // In the comparison, only stop at times shared by both Euler grids.
  const stride=()=>step===3?8:1;
  function pause(){
    clearInterval(timer);timer=0;
    $('chaseRun').textContent=i===800?'重播':'播放'
  }
  function enter(s,reset=false){
    step=s;
    if(reset){fine=trace=dxLine=dyLine=false}
    if(step!==1)i=step===3?800:0
  }
  function seek(index){
    i=clamp(Math.round(index/stride())*stride(),0,800);
    refresh()
  }
  clock.oninput=()=>seek(+clock.value);
  $('chaseStart').onclick=()=>seek(0);
  $('chaseEnd').onclick=()=>seek(800);
  $('chaseNext').onclick=()=>seek(i+40);
  $('chaseXPeak').onclick=()=>seek(run.xPeak.i);
  $('chaseYPeak').onclick=()=>seek(run.yPeak.i);
  $('chaseTrace').onclick=()=>{trace=!trace;refresh()};
  $('chaseDX').onclick=()=>{dxLine=!dxLine;refresh()};
  $('chaseDY').onclick=()=>{dyLine=!dyLine;refresh()};
  $('chaseRest').onclick=()=>{dxLine=dyLine=true;i=0;refresh([30,20])};
  $('chaseCoarse').onclick=()=>{fine=false;seek(i)};
  $('chaseFine').onclick=()=>{fine=true;seek(i)};
  $('chaseRun').onclick=()=>{
    if(timer){pause();return}
    if(i===800)i=0;
    const jump=stride()===8?8:2;
    timer=setInterval(()=>{
      i=Math.min(i+jump,800);
      if(i===800)pause();
      refresh(null,true)
    },jump*20);
    refresh(null,true)
  };
  function move(x,y){
    x=clamp(Math.round(x),15,55);y=clamp(Math.round(y),8,36);
    if(x!==run.x0||y!==run.y0)refresh([x,y])
  }
  origin.onkeydown=e=>{
    const key={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    if(!key)return;
    e.preventDefault();move(run.x0+key[0],run.y0+key[1])
  };
  function scrub(el,pick){
    let id=null;
    el.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      pause();id=e.pointerId;el.setPointerCapture(id);
      if(el===time)pick(e)
    };
    el.onpointermove=e=>{if(e.pointerId===id)pick(e)};
    el.onpointercancel=el.onpointerup=el.onlostpointercapture=()=>{id=null}
  }
  scrub(time,e=>{
    const rect=time.getBoundingClientRect();seek(800*(e.clientX-rect.left)/rect.width)
  });
  scrub(origin,e=>{
    const rect=host.getBoundingClientRect(),{X,Y,sx,sy}=axes;
    move((e.clientX-rect.left-X)/sx,(Y+rect.top-e.clientY)/sy)
  });
  function python(x,y,k,h){
    return ['from math import log',`x0, y0, k, h = ${x}, ${y}, ${k}, ${h}  # 初值、四阶步数、欧拉步长`,
      'def speed(x, y):','    return x*(0.8 - 0.04*y), y*(0.02*x - 0.6)',
      'def shift(p, v, dt):','    return (p[0]+dt*v[0], p[1]+dt*v[1])',
      'def rk4(p, dt=0.025):','    a = speed(*p)','    b = speed(*shift(p, a, dt/2))',
      '    c = speed(*shift(p, b, dt/2))','    d = speed(*shift(p, c, dt))',
      '    v = [(a[j]+2*b[j]+2*c[j]+d[j])/6 for j in (0, 1)]','    return shift(p, v, dt)',
      'def H(x, y):','    return 0.02*x - 0.6*log(x) + 0.04*y - 0.8*log(y)',
      'r = [(x0, y0)]','for _ in range(800):','    r.append(rk4(r[-1]))',
      'print(k/40, *r[k], *speed(*r[k]))  # 时刻、两种指数与速度',
      'print(*r[-1])  # 四阶法第 20 年','p = r[0]','for _ in range(round(20/h)):',
      '    p = shift(p, speed(*p), h)','print(*p)  # 欧拉法第 20 年',
      'print(H(*r[-1])-H(*r[0]), H(*p)-H(*r[0]))  # 两种方法的守恒量变化']
  }
  function lesson(s,x,y){
    if(!run||x!==run.x0||y!==run.y0)run=HarborModel.chase(x,y);
    const p=run.points[i],other=fine?run.fine:run.coarse,h=fine? .025:.2;
    const q=s===3?other[fine?i:i/8]:null;
    const {xPeak,yPeak,equilibrium:rest}=run;
    const m={s,run,p,q,other,trace,dxLine,dyLine};
    const quiz=[
      ['从 (40, 20) 出发，此刻谁还在增加？',['小鱼','捕食者'],1,'小鱼的速度为 0，捕食者的速度为每年 4 个指数单位。'],
      ['相图上向左上方移动，说明什么？',['小鱼减，捕食者增','两群都增'],0,'向左表示 x 变小，向上表示 y 变大。时间沿着轨迹向前走。'],
      ['从 (30, 20) 出发，两条时间曲线会怎样？',['各自保持水平','一起涨落'],0,'两个变化率同时为零，状态留在这个点上。'],
      ['粗步长欧拉法画出的圈越来越大，能断定鱼群波动加剧吗？',['能','还不能'],1,'换步长、换算法，再检查守恒量。这个模型的连续解沿同一条等值线运动。']
    ][s];
    let heading,text,formula,value,note,stats;
    if(s===0){
      heading='小鱼开始减少，谁还在长？';
      text=rest?'两种鱼都保持各自的数量。点播放，看看时间经过 20 年，这两条线会怎样。':'先点「小鱼峰」，再点「捕食者峰」。拖动白线，看看两峰之间，小鱼已经变少时，捕食者的食物是否还足够。';
      formula='网格上这一对峰相隔多久？';
      value=rest?'两条水平线，没有单独的峰':`${fmt(yPeak.t)} − ${fmt(xPeak.t)} = ${fmt(yPeak.t-xPeak.t)} 年`;
      stats=[['小鱼指数 x',fmt(p.x,4),blue],['捕食者指数 y',fmt(p.y,4),gold]];
      note=rest?'两条线一直停在 30 和 20。选「错开的峰」再看追赶过程。':
        '小鱼指数高于 30 时，捕食者仍在增加。两个峰取自间隔 0.025 年的网格，时间差是近似值。'
    }else if(s===1){
      heading='把同一时刻的两个数配成一点';
      text='时间图上读出两个数，在相图上用小鱼数作横坐标、捕食者数作纵坐标。点播放，跟着白点走。拖动空心圆可换起点。';
      formula=`第 ${fmt(p.t)} 年的相点 (x, y)`;
      value=pair(p,4);
      stats=[['小鱼每年变化',rate(p.dx),blue],['捕食者每年变化',rate(p.dy),gold]];
      note=rest?'时间仍在往前走，相点一直停在原处。':
        p===xPeak||p===yPeak?'这里取的是网格上的峰值。真正的峰顶可能落在两步之间，所以读到的瞬时速度未必恰好为零。':
        `此刻小鱼${p.dx===0?'瞬时不变':p.dx>0?'增多':'减少'}，捕食者${p.dy===0?'瞬时不变':p.dy>0?'增多':'减少'}。箭头表示此刻的运动方向。`
    }else if(s===2){
      heading='一个速度为零，另一个呢？';
      text='点亮两条零增长线。小鱼的速度在横线 y = 20 上为零，捕食者的速度在竖线 x = 30 上为零。把起点移到交点，观察时间图。';
      formula=`在 ${pair(p)} 处，每年变化量`;
      value=`dx/dt ≈ ${rate(p.dx)}，dy/dt ≈ ${rate(p.dy)}`;
      stats=[['小鱼零增长','y = 20',blue],['捕食者零增长','x = 30',gold]];
      note=rest?'两种速度一直为零。把起点向右挪一点，观察轨迹会不会自己回到交点。':
        '交点 (30, 20) 是两种鱼都存在的平衡点。附近的轨迹会围着它转，始终保持一段距离。'
    }else{
      heading='圈越绕越大，可信吗？';
      text='用四阶法（RK4）作参照。先看橙线如何向外绕，再缩短欧拉步长。每隔 0.2 年对齐一次，比较两点的距离。';
      formula=`第 ${fmt(p.t)} 年，两种算法的相点距离`;
      value=`相距约 ${fmt(Math.hypot(p.x-q.x,p.y-q.y),4)} 个指数单位`;
      stats=[['RK4 · 0.025 年',pair(p,4),mint],[`欧拉 · ${h} 年`,pair(q,4),gold]];
      const level=({x,y})=>.02*x-.6*Math.log(x)+.04*y-.8*Math.log(y);
      const drift=a=>Math.abs(level(a)-level(run.points[0]));
      const size=v=>!v?'0':v<.0001?v.toExponential(2):fmt(v,5);
      stats.push(['欧拉法 |ΔH|',size(drift(q)),gold],['四阶法 |ΔH|',size(drift(p)),mint]);
      note=rest?'从平衡点出发，两种算法都原地不动。切到「错开的峰」才能看到漂移。':
        'H 在连续解上保持不变。|ΔH| 衡量它偏离初值多少，越大说明数值漂移越明显。下方有推导。'
    }
    const key=s===3?[[mint,'RK4'],[gold,'欧拉法']]:[[blue,'小鱼 x'],[gold,'捕食者 y']];
    if(s===1||s===2)key.push([mint,'相轨迹']);
    return {m,heading,text,formula,value,note,stats,quiz,key,rows:[],hud:['第',fmt(p.t),'年'],
      code:python(x,y,i,s===3?h:.2),line:[18,19,4,23][s]}
  }
  function panel(d){
    const {p,s,run:r}=d.m;
    clock.step=stride();clock.value=i;clock.style.setProperty('--fill',i/8+'%');
    clock.setAttribute('aria-valuetext',`第 ${fmt(p.t)} 年`);
    $('chaseRun').textContent=timer?'暂停':i===800?'重播':'播放';
    $('chaseStart').disabled=i===0;
    $('chaseNext').disabled=$('chaseEnd').disabled=i===800;
    $('chaseNext').textContent=i>760?'走到终点':'再走一年';
    ['chasePeaks','chasePhase','chaseLines','chaseMethods'].forEach((id,j)=>$(id).hidden=j!==s);
    for(const [id,val] of [['chaseTrace',trace],['chaseDX',dxLine],['chaseDY',dyLine],['chaseFine',fine],['chaseCoarse',!fine]])
      $(id).setAttribute('aria-pressed',val);
    for(const [id,peak,name] of [['chaseXPeak',r.xPeak,'小鱼峰'],['chaseYPeak',r.yPeak,'捕食者峰']]){
      $(id).disabled=!peak;
      $(id).textContent=peak?`${name} · ${fmt(peak.t)} 年`:name+' · 无';
      $(id).setAttribute('aria-pressed',i===peak?.i)
    }
    origin.hidden=s===0||s===3;time.hidden=s===3;
    origin.setAttribute('aria-label',`起点 ${r.x0}，${r.y0}，用方向键调整小鱼及捕食者初值`);
    $('chaseList').innerHTML=d.stats.map(([k,v,c])=>`<div><span>${k}</span><b style="color:${c}">${v}</b></div>`).join('');
    $('chaseNote').textContent=d.note;
    $('hint').textContent=['拖白线看同一时刻','拖空心圆改变起点','拖空心圆改变起点','虚线连接同一时刻'][s];
    if(s<3)$('advance').textContent=['把两条线配成点','点亮零增长线','检查数值漂移'][s]
  }

  // Project the two schools into the strip above the chart.
  function aquarium(T,kit){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,1100);
    camera.position.z=500;
    scene.add(new T.HemisphereLight(0xf5ffff,0x77accb,.93));
    const light=new T.DirectionalLight(0xfff0d9,.65);
    light.position.set(3,6,4);scene.add(light);
    const eye=new T.MeshBasicMaterial({color:0x061b2d}),rim=new T.MeshBasicMaterial({color:0xe5f4e8});
    const groups=[false,true].map(big=>{
      const geo=kit.body.clone(),colors=geo.getAttribute('color'),pos=geo.getAttribute('position');
      const shades=(big?[0x963c2b,0xe87836,0xffaf51,0xffdf9e]:[0x124785,0x1a9ad9,0x70e7ff,0xdafaff]).map(v=>new T.Color(v));
      for(let j=0;j<pos.count;j++){
        const y=pos.getY(j),c=shades[y>.085?0:y>.035?1:y>-.035?2:3];
        colors.setXYZ(j,c.r,c.g,c.b)
      }
      const body=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
      const fin=new T.MeshLambertMaterial({color:big?0xff8b49:0x47d1fc,side:T.DoubleSide});
      const dorsal=new T.BufferGeometry();
      dorsal.setAttribute('position',new T.Float32BufferAttribute([-.15,.09,0,-.14,.225,0,.06,.095,0],3));
      dorsal.computeVertexNormals();
      return Array.from({length:big?6:20},()=>{
        const fish=new T.Group(),tail=new T.Mesh(kit.tail,fin);
        tail.position.x=-.33;
        fish.add(new T.Mesh(geo,body),tail,new T.Mesh(dorsal,fin));
        for(const [m,r,z] of [[rim,.042,.082],[eye,.027,.106]]){
          const sphere=new T.Mesh(kit.eye,m);sphere.scale.setScalar(r);sphere.position.set(.33,.025,z);fish.add(sphere)
        }
        scene.add(fish);return {fish,tail}
      })
    });
    return (renderer,w,h,p,cy)=>{
      camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      groups.forEach((list,big)=>{
        const count=big?Math.ceil(p.y/8):Math.ceil(p.x/4);
        list.forEach(({fish,tail},j)=>{
          fish.visible=j<count;if(!fish.visible)return;
          const t=p.t*2+j*1.9,col=big?j%3:j%5,row=big?Math.floor(j/3):Math.floor(j/5);
          const u=big? .38-col*.135-row*.03:.92-col*.083-row*.022;
          const v=big?(row-.5)*29+(col%2)*13:(row-1.5)*17+(col%2)*8;
          const size=Math.min(w*(big? .132:.076),big?76:34)*(1-.12*row);
          fish.position.set(w*(u+.012*Math.sin(t*.77)),h-cy-v-5*Math.cos(t*.63),24-8*row);
          fish.scale.set(size,size*(big?1.17:1),size);
          fish.rotation.set(.11,-.24+.19*Math.sin(t),.09*Math.sin(t*.7));
          tail.rotation.y=.51*Math.sin(t*3)
        })
      });
      renderer.render(scene,camera)
    }
  }
  function draw(m,renderer,kit){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const {s,p,q,run:r,other}=m,small=w<560,split=s===1||s===2;
    const margin=small?14:22,L=small?37:46,R=w-margin-6;
    let out='';
    function line(x,y,u,v,c,width=1,dash=''){
      out+=`<path d="M${x} ${y} L${u} ${v}" stroke="${c}" stroke-width="${width}" stroke-dasharray="${dash}"/>`
    }
    function label(x,y,txt,c=dim,anchor='middle',bold=false){
      out+=`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-weight="${bold?700:400}">${txt}</text>`
    }
    function dot(x,y,c,size=5,fill=c){
      out+=`<circle cx="${x}" cy="${y}" r="${size}" fill="${fill}" stroke="${c}" stroke-width="2"/>`
    }
    function curve(data,X,Y,c,size=2.4){
      const pts=data.map(a=>`${X(a).toFixed(2)},${Y(a).toFixed(2)}`).join(' ');
      out+=`<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="${size}" stroke-linejoin="round" stroke-linecap="round"/>`
    }
    function grid(l,t,right,bottom,xx,yy,maxX,maxY){
      const sx=(right-l)/maxX,sy=(bottom-t)/maxY;
      for(const v of xx){
        const x=l+sx*v;
        line(x,t,x,bottom,'#2f4a60',1,'4 4');label(x,bottom+19,v)
      }
      for(const v of yy){
        const y=bottom-sy*v;
        line(l,y,right,y,'#375469',1,'4 4');label(l-8,y+4,v,dim,'end')
      }
      line(l,t,l,bottom,'#708fa6');line(l,bottom,right,bottom,'#708fa6');
      return {sx,sy}
    }
    if(s===0){
      const cy=90;
      if(renderer){
        school??=aquarium(THREE,kit);school(renderer,w,h,p,cy)
      }else{
        for(const big of [true,false]){
          const n=big?Math.ceil(p.y/8):Math.ceil(p.x/4);
          for(let j=0;j<n;j++){
            const x=w*(big? .34-j%3*.13:.89-j%5*.085),y=cy+Math.floor(j/(big?3:5))*(big?27:16)-18+Math.sin(j*1.9+p.t)*7;
            const k=Math.min(w/520,1)*(big?1.4:.76);
            out+=`<g transform="translate(${x} ${y}) scale(${k})"><path fill="${big?gold:blue}" d="M-13 0Q2 -10 16 0Q2 10 -13 0L-20 5L-19 -5Z"/><circle cx="10" cy="-1" r="1.4" fill="#123047"/></g>`
          }
        }
      }
      for(let j=0;j<14;j++)dot(w*(.04+(j*23%53)/59),cy+33*Math.cos(7*j+p.t*.6),'#95dffd44',1+j%3,'none');
      line(margin,cy+48,w-margin,cy+48,'#4fabc750')
    }else renderer?.clear();
    if(s===3){
      label(w-margin,32,`欧拉步长 ${fmt(other[1].t)} 年`,gold,'end',true)
    }else{
      label(w-margin-(small?98:148),32,`小鱼 ${fmt(p.x,2)}`,blue,'end',true);
      label(w-margin,32,`捕食者 ${fmt(p.y,2)}`,gold,'end',true)
    }
    if(s!==3){
      const right=split&&!small?Math.floor(w*.44):R;
      const top=s===0?195:small?84:103,bottom=split&&small?192:h-70;
      const max=Math.max(...r.points.map(a=>Math.max(a.x,a.y)));
      const maxY=Math.max(40,Math.ceil((max+3)/10)*10);
      const yy=Array.from({length:maxY/10+1},(_,k)=>10*k).filter(v=>!small||!split||v%20===0||v===maxY);
      const {sx,sy}=grid(L,top,right,bottom,[0,5,10,15,20],yy,20,maxY);
      label(L,top-18,split?'时间图 · 指数':'数量指数',white,'start',true);
      label(right,top-18,'时间（年）',dim,'end');
      const X=a=>L+sx*a.t,Y=a=>bottom-sy*a.x,Z=a=>bottom-sy*a.y;
      const path=s===1&&m.trace?r.points.slice(0,p.i+1):r.points;
      if(!split&&!r.equilibrium){
        const a=r.xPeak,b=r.yPeak;
        out+=`<rect x="${X(a)}" y="${top}" width="${X(b)-X(a)}" height="${bottom-top}" fill="#63ebc111"/>`;
        line(X(a),top,X(a),bottom,blue,1.4,'4 4');line(X(b),top,X(b),bottom,gold,1.4,'4 4');
        label((L+right)/2,top-18,`相隔 ${fmt(b.t-a.t)} 年`,mint,'middle',true)
      }
      curve(path,X,Y,blue);curve(path,X,Z,gold);
      if(!split&&!r.equilibrium){
        dot(X(r.xPeak),Y(r.xPeak),blue,7,'#0b2438');
        dot(X(r.yPeak),Z(r.yPeak),gold,7,'#0b2438')
      }
      line(X(p),top,X(p),bottom,white,1.5,'5 4');
      dot(X(p),Y(p),white,4.5,blue);dot(X(p),Z(p),white,4.5,gold);
      Object.assign(time.style,{left:L+'px',top:top+'px',width:right-L+'px',height:bottom-top+'px'})
    }

    if(s>0){
      const left=split&&!small?Math.round(w*.44)+70:L;
      const top=split&&small?261:94,bottom=h-70;
      // Both Euler runs share the same axes so the apparent size of a
      // trajectory never changes just because the step is switched.
      const extent=(key,lo,unit)=>Math.max(lo,unit*Math.ceil((3+Math.max(...r.coarse.map(a=>a[key])))/unit));
      const mx=split?80:extent('x',60,20),my=split?50:extent('y',40,10);
      const ticks=(max,unit)=>Array.from({length:Math.floor(max/unit)+1},(_,j)=>j*unit);
      const {sx,sy}=grid(left,top,R,bottom,ticks(mx,mx>100?40:20),ticks(my,my>70?20:10),mx,my);
      axes={X:left,Y:bottom,sx,sy};
      const X=a=>left+sx*a.x,Y=a=>bottom-sy*a.y;
      const middle={x:30,y:20},cx=X(middle),cy=Y(middle);
      label(left,top-18,'相图 · 捕食者 y',white,'start',true);
      label(R,top-18,'小鱼 x →',dim,'end');
      const arrow=(x,y,dx,dy,len,c,size)=>{
        if(!dx&&!dy)return;
        const angle=Math.atan2(-sy*dy,sx*dx),u=x+len*Math.cos(angle),v=y+len*Math.sin(angle);
        line(x,y,u,v,c,size);
        for(const d of [-.55,.55])line(u,v,u-len*.29*Math.cos(angle+d),v-len*.29*Math.sin(angle+d),c,size)
      };
      if(s===2){
        if(m.dxLine&&m.dyLine){
          for(let x=5;x<80;x+=10)for(let y=5;y<50;y+=10){
            const a={x,y};arrow(X(a),Y(a),...HarborModel.fishRates(x,y),small?8:12,'#92c9e67a',1.2)
          }
        }
        if(m.dxLine){
          line(left,cy,R,cy,blue,2,'6 4');label(R-3,cy-7,'y = 20',blue,'end',true)
        }
        if(m.dyLine){
          line(cx,top,cx,bottom,gold,2,'6 4');label(cx+6,top+15,'x = 30',gold,'start',true)
        }
        if(m.dxLine&&m.dyLine)dot(cx,cy,white,5,'#0b2438')
      }
      if(s===3){
        curve(other.slice(0,q.i+1),X,Y,gold,2.4);
        curve(r.points.slice(0,p.i+1),X,Y,mint,2.9);
        line(X(p),Y(p),X(q),Y(q),white,1.6,'4 3');
        dot(X(r.points[0]),Y(r.points[0]),white,7,'none');
        dot(X(q),Y(q),white,5,gold);dot(X(p),Y(p),white,4,mint)
      }else{
        const a=r.points[0];
        origin.style.left=X(a)+'px';origin.style.top=Y(a)+'px';
        curve(s===1&&m.trace?r.points.slice(0,p.i+1):r.points,X,Y,mint,2.6);
        const len=Math.min(29,Math.max(12,Math.min(X(p)-left,R-X(p),Y(p)-top,bottom-Y(p))));
        arrow(X(p),Y(p),p.dx,p.dy,len,white,2);
        dot(X(p),Y(p),white,4.5)
      }
    }
    const svg=$('chaseChart');
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=out
  }
  return {lesson,panel,draw,enter,pause}
};
