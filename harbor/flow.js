window.createFlowLab=function(host,refresh,go){
  'use strict';
  const $=id=>document.getElementById(id),svg=host.querySelector('svg');
  const colors=['#68d5ff','#c1a1ff'],mint='#5cebc0',orange='#ffb46d',dim='#a6c5dc';
  const names=['北线前段','北线后段','南线前段','南线后段'],lanes=['北线','南线'];
  const edges=names.map((name,i)=>{
    const b=document.createElement('button');
    b.dataset.edge=i;
    b.onclick=()=>{
      const j=i>>1;
      if(current.step===0)focus=focus===j?-1:j;
      else cut[j]=cut[j]===i?-1:i;
      refresh()
    };
    $('flowEdges').append(b);return b
  });
  let elapsed=0,focus=-1,loads,cut,upgrade,current,frame=0,moveShips;
  function pause(){
    cancelAnimationFrame(frame);frame=0;
    $('flowGo').textContent=elapsed===5?'重播':elapsed?'继续':current?.net.routes[0].limit===0?'南线出发':'同时出发'
  }
  function enter(step,preset,n){
    elapsed=0;focus=-1;pause();moveShips=null;
    if(preset&&step>=2)return;
    loads=preset?HarborModel.harborFlow(n).routes.map(r=>r.limit):[0,0];
    cut=[-1,-1];upgrade=-1
  }
  function clock(){
    const time=Math.round(elapsed*10)/10;
    $('flowClock').value=time;
    $('flowClock').style.setProperty('--fill',time*20+'%');
    $('flowElapsed').textContent=time.toFixed(1)+' 小时';
    const {net}=current;
    const status=net.routes.map(({limit,time:arrival},i)=>!limit?'停航':time>=arrival?'已到达':
      time===0?'待出发':time===net.hours[i*2]?'到港':time<net.hours[i*2]?'在前段':'在后段');
    $('flowNote').textContent=`北线${status[0]}，南线${status[1]}。航线图只表示连接关系，线段长度不代表航时。`;
    moveShips?.(elapsed)
  }
  $('flowTime').onclick=()=>go(0);
  $('flowCapacity').onclick=()=>go(1);
  $('flowClock').oninput=e=>{elapsed=+e.target.value;refresh()};
  $('flowReset').onclick=()=>{elapsed=0;refresh()};
  $('flowGo').onclick=()=>{
    if(frame){pause();return}
    if(elapsed===5)elapsed=0;
    refresh();
    $('flowGo').textContent='暂停';
    const start=performance.now()-elapsed*1000;
    function tick(now){
      elapsed=Math.min(5,Math.max(0,(now-start)/1000));
      clock();
      if(elapsed===5)pause();else frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
  };
  for(const [j,id] of ['flowNorth','flowSouth'].entries())$(id).onclick=()=>{
    loads[j]=Math.min(loads[j]+1,current.net.routes[j].limit);refresh()
  };
  $('flowFill').onclick=()=>{loads=current.net.routes.map(r=>r.limit);refresh()};
  $('flowClear').onclick=()=>{loads=[0,0];refresh()};
  $('cutReset').onclick=()=>{cut=[-1,-1];refresh()};
  $('cutBest').onclick=()=>{cut=current.net.cuts.find(c=>c.total===current.net.flow).edges.slice();refresh()};
  $('flowBuild').onclick=e=>{
    const b=e.target.closest('[data-upgrade]');if(b){upgrade=+b.dataset.upgrade;refresh()}
  };
  function python(n,upgrade){
    const a=upgrade===0?6:0,b=upgrade===1?6:0;
    return [`n = ${n}`,`north = [14 + ${a}, n + ${b}]`,'south = [12, 10]',
      'trips = [([1, 2], north), ([2, 3], south)]',
      'print(min(sum(h) for h, c in trips if min(c) > 0))  # 最快航时',
      'flow = min(north) + min(south)','print(flow)  # 最大日运量',
      'cuts = [a + b for a in north for b in south]','assert flow == min(cuts)',
      'print(max(0, 20 - flow))  # 每天还差几吨']
  }
  function lesson(step,n){
    const base=HarborModel.harborFlow(n),net=upgrade<0?base:HarborModel.harborFlow(n,upgrade);
    const {capacity:c,routes,flow,short,fastest}=net;
    loads=loads.map((v,i)=>Math.min(v,routes[i].limit));
    const sum=loads[0]+loads[1],north=routes[0].limit;
    const chosen=net.cuts.find(k=>k.edges.every((e,j)=>cut[j]===e));
    const pressure=c[0]===c[1]?'前后两段一样窄':c[0]<c[1]?'前段更窄':'后段更窄';
    if(!north&&focus===0)focus=-1;
    const m=current={step,focus,net,loads:loads.slice(),cut:cut.slice(),chosen,upgrade};
    const quiz=[
      ['一条能通航的路线，要怎样算全程用时？',['两段相加','取较小值','取较大值'],0,'一艘船依次走完两段，两段时间都要算。'],
      ['前段每天能运 14 吨，后段能运 8 吨，整条线呢？',['8 吨','14 吨','22 吨'],0,'每天到达冷库的鱼都经过两段，两段的限制必须同时满足。'],
      ['为什么可以把南北两线的最大运量相加？',['航时不同','没有共用运力','都有港口'],1,'两条线路能同时满载。如果共用最后一段，还必须检查那一段的容量。'],
      ['北线后段每天能运 8 吨，只换路线能运完 20 吨吗？',['能','不能'],1,'北线最多 8 吨，南线最多 10 吨。就算同时满载，每天仍差 2 吨。']
    ][step];
    let heading,text,formula,value,note,hud,bars;
    const limits=routes.map((r,j)=>[lanes[j],`${r.limit} 吨/日`,r.limit/20,colors[j]]);
    if(!step){
      heading='哪艘船先到冷库？';
      text=n?'点航时数字，看看两段要走多久。再点「同时出发」，观察第 3 小时的船位。切到「看容量」，先到的路线运得更多吗？':
        '北线后段容量为零，船无法通行。现在只能走南线。调高下方滑块，让北线恢复通航。';
      hud=['最快',routes[fastest].time,'小时'];
      formula=n?'最短航时 = 两条可行路线中较短的用时':'只比较能通航的路线';
      value=n?'min(1 + 2, 2 + 3) = 3 小时':'2 + 3 = 5 小时';
      bars=routes.map((r,j)=>[lanes[j],r.limit?r.time+' 小时':'停航',r.limit?r.time/5:0,colors[j]]);
      note=''
    }else if(step===1){
      heading='给两条线逐吨加货';
      text=sum===flow?'已经满载。切换下方预设，看看北线后段变宽后，总运量会增加多少。点「清空」可以重新逐吨装船。':
        '每点一次「+1」，就给那条线每天多安排 1 吨。图上显示已安排量与容量。先装满北线，再试南线，看看哪一段先满。';
      hud=['已安排',sum,'吨/日'];
      formula='两线满载时的最大日运量';
      value=`min(14, ${n}) + min(12, 10) = ${flow}`;
      bars=routes.map((r,j)=>[lanes[j],`${loads[j]} / ${r.limit} 吨`,r.limit?loads[j]/r.limit:0,colors[j]]);
      note=sum===flow?`已达到每天 ${flow} 吨的上限。${short?'每天仍差 '+short+' 吨。':'足够完成每天 20 吨的订单。'}`:
        `运力测试还可以增加 ${flow-sum} 吨/日。${sum>=20?'订单已满足，多出的运力可留作备用。':'距离订单还差 '+(20-sum)+' 吨/日。'}`
    }else if(step===2){
      heading='怎样证明再也装不下了？';
      text='点航段上的数字，南北两线各切一段。每吨鱼都得经过一个切口。试着让切口总容量尽量小，再和满载方案比一比。';
      hud=['最大流',flow,'吨/日'];bars=limits;
      formula='切口总容量 ≥ 最大流';
      value=chosen?`${c[cut[0]]} + ${c[cut[1]]} = ${chosen.total} ${chosen.total===flow?'=':'>'} ${flow}`:'从南北两线各选一段';
      note=!chosen?'切口用来检验原网络的上限，图中数字保留切断前的容量。':
        chosen.total===flow?`找到了最小割！上限和可行方案都为 ${flow} 吨/日。${n===14?'北线两段一样窄，换一段切也成立。':''}`:
        `这组切口给出的上限还高出 ${chosen.total-flow} 吨/日。试着在同一条线上换个切口。`
    }else{
      heading='把扩建预算投在哪一段？';
      text='北线只能选一段，每天增加 6 吨运力。切换前段和后段，比较扩建前后的最大流。再把下方的基础容量从 14 拉到 20。';
      hud=['最大流',flow,'吨/日'];
      formula=`北线${pressure}，南线上限为 10 吨/日`;
      value=`min(${c[0]}, ${c[1]}) + 10 = ${flow}`;
      bars=[['扩建前',base.flow+' 吨/日',base.flow/30,dim],['当前方案',flow+' 吨/日',flow/30,mint]];
      note=`${upgrade<0?'还没扩建':names[upgrade]+'扩建后，每天多运 '+(flow-base.flow)+' 吨'}。`+
        (short?`每天还差 ${short} 吨。`:`能完成订单，每天还剩 ${flow-20} 吨运力。`)
    }
    const key=[[colors[0],'北线'],[colors[1],'南线']];
    if(step)key.push([orange,['','满载航段','选中切口','较窄航段'][step]]);
    return {m,heading,text,formula,value,note,hud,key,bars,quiz,rows:[],code:python(n,upgrade),line:[4,5,8,9][step]}
  }
  function panel(d){
    const {step,net,chosen}=d.m;
    host.classList.toggle('race',step===0);
    $('flowTime').setAttribute('aria-pressed',step===0);
    $('flowCapacity').setAttribute('aria-pressed',step!==0);
    $('flowCapacity').textContent=step>1?'回装船':'看容量';
    $('flowBars').innerHTML=d.bars.map(([label,str,x,color])=>`<div class="row" style="--color:${color}"><span>${label}</span><div class="line"><i style="width:${x*100}%"></i></div><b>${str}</b></div>`).join('');
    $('flowNote').textContent=d.note;
    ['flowRace','flowLoad','flowCut','flowBuild'].forEach((id,j)=>$(id).hidden=j!==step);
    $('hint').textContent=['拖动时间看船位','已安排 / 容量 · 吨/日','点数字切断航段 · 吨/日','航段容量 · 吨/日'][step];
    $('advance').textContent=['试着装船','验证上限','比较扩建'][step]||$('advance').textContent;
    $('param0').textContent=step===3?'后段基础容量':'北线后段容量';
    $('paramSlider0').setAttribute('aria-label',$('param0').textContent);
    if(!step){moveShips=null;pause();clock()}
    if(step===1){
      ['flowNorth','flowSouth'].forEach((id,j)=>{
        const max=net.routes[j].limit;
        $(id).disabled=loads[j]===max;
        $(id).textContent=lanes[j]+(!max?'停航':loads[j]===max?'已满':' +1')
      });
      $('flowFill').textContent=net.routes[0].limit?'两线满载':'南线满载';
      $('flowFill').disabled=loads[0]+loads[1]===net.flow;
      $('flowClear').disabled=!loads[0]&&!loads[1]
    }
    if(step===2){
      $('cutStatus').textContent=chosen?(chosen.total===net.flow?'最小割 ':'上界 ')+chosen.total+' 吨/日':
        cut[0]<0&&cut[1]<0?'各切一段':cut[0]<0?'再选北线':'再选南线';
      $('cutReset').disabled=cut.every(v=>v<0)
    }
    for(const b of $('flowBuild').children)b.setAttribute('aria-pressed',+b.dataset.upgrade===upgrade)
  }
  // Build one harbor per node. The ship and lighthouse use the same
  // geometry as the first lesson; all networks share a WebGL renderer.
  function build(T,kit){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,3000);
    camera.position.z=1200;
    scene.add(new T.HemisphereLight(0xe3fbff,0x789ec5,.88));
    const light=new T.DirectionalLight(0xfff1cf,.8);
    light.position.set(-4,7,5);scene.add(light);
    const mats=new Map(),cube=new T.BoxGeometry();
    function add(root,geo,c,x,y,z){
      if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}));
      const o=new T.Mesh(geo,mats.get(c));o.position.set(x,y,z);root.add(o);return o
    }
    function box(g,c,x,y,z,a,b,d){
      const o=add(g,cube,c,x,y,z);o.scale.set(a,b,d);return o
    }
    function copy(g,asset,x,y,z,s){
      const item=asset.clone();item.position.set(x,y,z);item.scale.setScalar(s);g.add(item);return item
    }
    const cream=0xffebc0,navy=0x19354b,red=0xf46740,gold=0xffbd43;
    const ports=Array.from({length:4},(_,j)=>{
      const g=new T.Group();scene.add(g);g.rotation.set(.46,-.32,0);
      add(g,new T.CylinderGeometry(1.07,.93,.35,18),0x19537a,0,-.24,0);
      add(g,new T.CylinderGeometry(1.1,1.07,.09,18),0x278fa5,0,-.035,0);
      if(!j){
        for(const x of [-.42,.42])for(const z of [-.33,.33]){
          add(g,new T.CylinderGeometry(.325,.325,.05,20),0x0d4964,x,.02,z);
          add(g,new T.TorusGeometry(.336,.033,6,20),cream,x,.063,z).rotation.x=Math.PI/2;
          for(let k=0;k<3;k++)box(g,0x72cde8,x-.1+k*.08,.06,z-.08+(k%2)*.16,.1,.02,.034)
        }
        box(g,0xe5b878,0,.11,0,.12,.08,1.72);
        box(g,cream,0,.53,-.72,.04,.84,.04);
        box(g,red,.175,.85,-.72,.35,.18,.05)
      }else{
        box(g,0x4e7183,0,.06,0,1.65,.21,1.29);
        box(g,0xdfcca3,0,.2,0,1.7,.12,1.34);
        for(const x of [-.7,-.25,.25,.7])box(g,navy,x,.24,.62,.09,.22,.09);
        if(j===1){
          for(const x of [-.36,.15])box(g,gold,x,.78,-.16,.1,1.08,.14);
          box(g,gold,.14,1.32,-.16,1.66,.12,.17);
          box(g,navy,.78,1.05,-.16,.025,.55,.03);
          box(g,red,.78,.77,-.16,.29,.23,.28);
          box(g,0x4dbce5,-.39,.42,.27,.72,.3,.3);
          box(g,cream,-.31,1.09,-.16,.36,.28,.32)
        }else if(j===2){
          copy(g,kit.tower,-.33,.25,-.15,.45);
          copy(g,kit.house,.35,.26,.08,.76)
        }else{
          box(g,0xc4e4ee,0,.65,-.08,1.46,.8,.97);
          box(g,0x3897b7,0,1.08,-.08,1.6,.12,1.09);
          for(const x of [-.35,.35]){
            box(g,navy,x,.53,.42,.46,.51,.03);
            for(let k=0;k<3;k++)box(g,0x7eb5c3,x,.38+k*.125,.45,.4,.035,.028);
            box(g,0x69deda,x,.9,.43,.33,.1,.025)
          }
          for(const x of [-.42,.34])box(g,cream,x,1.2,-.04,.36,.15,.47)
        }
      }
      return g
    });
    const boats=colors.map((color,i)=>{
      const ship=new T.Group();scene.add(ship);ship.rotation.x=.31;
      copy(ship,kit.boat,0,0,0,1);
      box(ship,color,-.64,.67,.07,.72,.37,.89);
      return ship
    });
    return (w,h,nodes,s,r,race)=>{
      camera.top=h;camera.right=w;camera.updateProjectionMatrix();
      ports.forEach((o,j)=>{o.scale.setScalar(s);o.position.set(nodes[j][0],h-nodes[j][1],0)});
      for(const b of boats)b.visible=false;
      if(!race)r.render(scene,camera);
      return positions=>{
        boats.forEach((o,i)=>{
          const pos=positions[i];o.visible=!!pos;if(!pos)return;
          o.scale.setScalar(s*.34);o.position.set(pos[0],h-pos[1],150);
          o.rotation.y=pos[2]
        });
        r.render(scene,camera)
      }
    }
  }
  let gpu;
  function draw(m,renderer,kit){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const {step,focus,net,loads,cut}=m,small=w<540;
    const top=w<395?72:38,span=h-top-30,mid=top+.5*span;
    const s=Math.min(w*.09,span*.133),x=w*.122;
    const nodes=[[x,mid],[w/2,mid-.292*span],[w/2,mid+.292*span],[w-x,mid]];
    let out='';
    const txt=(x,y,v,c=dim,cl='')=>{out+=`<text x="${x}" y="${y}" fill="${c}" class="${cl}" text-anchor="middle">${v}</text>`};
    const line=(a,b,c,width,dash='')=>{
      out+=`<path d="M${a.join(' ')} L${b.join(' ')}" stroke="${c}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${dash}"/>`
    };
    // Distances on the diagram encode neither travel time nor capacity.
    const links=[[0,1],[1,3],[0,2],[2,3]].map(([a,b],i)=>{
      const [u,v]=nodes[a],[xx,yy]=nodes[b],dx=xx-u,dy=yy-v,len=Math.hypot(dx,dy);
      const pos=t=>[u+t*dx,v+t*dy];
      const lane=i>>1,color=colors[lane],cap=net.capacity[i],off=!net.routes[lane].limit;
      const marked=step===1?cap===loads[lane]:step===2?cut[lane]===i:step===3&&cap===net.routes[lane].limit;
      const margin=Math.min(.32,s*1.07/len),from=pos(margin),to=pos(1-margin);
      const lit=!step&&(focus===-1?net.fastest:focus)===lane;
      const width=step?3+cap*(small?.36:.55):lit?6:3;
      const ink=off&&!step?'#637788':color;
      line(from,to,ink+'41',width+5);
      if(!cap||(!step&&off))line(from,to,'#adc1d2',2,'4 6');
      else{
        line(from,to,ink,step===1?Math.max(1.5,width*loads[lane]/cap):width);
        if(lit)line(from,to,'#d4fbff',1.6,'6 10')
      }
      const [cx,cy]=pos(.5),angle=Math.atan2(dy,dx)*180/Math.PI;
      const [ax,ay]=pos(small?.63:.68);
      if(cap)out+=`<path transform="translate(${ax},${ay}) rotate(${angle})" d="M-6 -6L3 0L-6 6" fill="none" stroke="#edfaff" stroke-width="2.6" stroke-linecap="round"/>`;
      if(marked||(!cap&&step!==2)){
        out+=`<g transform="translate(${cx},${cy}) rotate(${angle})"><rect x="-6" y="-13" width="12" height="26" rx="3" fill="#102032"/>`;
        out+=`<path d="${step===2?'M-6 -11L6 11M6 -11L-6 11':'M-3 -10V10M3 -10V10'}" fill="none" stroke="${orange}" stroke-width="3.5" stroke-linecap="round"/></g>`
      }
      const button=edges[i];
      button.style.left=cx+'px';button.style.top=(cy+(lane?1:-1)*(small?56:42))+'px';
      button.style.setProperty('--ink',marked||!cap?orange:color);
      button.disabled=step!==2&&(step!==0||off);
      if(!button.disabled)button.setAttribute('aria-pressed',step===2?marked:focus===lane);
      else button.removeAttribute('aria-pressed');
      const label=step===0?(off?'停航':net.hours[i]+' 小时'):step===1?`${loads[lane]} / ${cap}`:`${cap} 吨/日`;
      button.textContent=label;
      button.setAttribute('aria-label',names[i]+' '+label+(step===1?' 吨/日':'')+(step===2?(marked?'，已切断':'，点击切断'):!step&&!off?'，切换航线高亮':''));
      return {pos,margin,angle}
    });
    nodes.forEach(([u,v],i)=>{
      const color=[dim,...colors,mint][i];
      out+=`<ellipse cx="${u}" cy="${v+3}" rx="${s*1.23}" ry="${s*.6}" fill="${color}15" stroke="${color}77"/>`;
      if(!renderer){
        out+=`<ellipse cx="${u}" cy="${v}" rx="${s}" ry="${s*.55}" fill="#173d54" stroke="${color}" stroke-width="2"/>`;
        txt(u,v+4,['渔场','北港','南港','冷库'][i],color,'port')
      }else txt(u,v+s*.85+14,['渔场','北港','南港','冷库'][i],color,'port')
    });
    if(step){
      txt(w/2,mid-7,['','已安排','可行运量','最大流'][step],dim);
      txt(w/2,mid+17,(step===1?loads[0]+loads[1]:net.flow)+' 吨/日',mint,'total')
    }else if(focus!==-1){
      txt(w/2,mid-7,lanes[focus]+'航时',colors[focus]);
      const [a,b]=net.hours.slice(focus*2,focus*2+2);
      txt(w/2,mid+17,`${a} + ${b} = ${a+b} 小时`,colors[focus],'total')
    }
    if(!step&&!renderer){
      for(const [j,c] of colors.entries())out+=`<g id="flowShip${j}"><path d="M-12 -4H13L8 3H-8Z M-5 -5V-11H3V-5Z" fill="${c}" stroke="#091521"/></g>`
    }
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=out;
    let sail;
    if(renderer){gpu??=build(window.THREE,kit);sail=gpu(w,h,nodes,s,renderer,!step)}
    if(step){moveShips=null;return}
    moveShips=time=>{
      const positions=net.routes.map((r,i)=>{
        if(!r.limit)return null;
        const t=HarborModel.sailingPosition(i,time);
        const l=links[2*i+(t>=1?1:0)];
        const [u,v]=l.pos(t<1?l.margin+(1-l.margin)*t:(t-1)*(1-l.margin));
        return [u,v+s*(.32+.24*(1-Math.abs(1-t))),l.angle*.012]
      });
      if(sail)sail(positions);
      else positions.forEach((pos,i)=>{
        const boat=$('flowShip'+i);
        if(pos)boat.setAttribute('transform',`translate(${pos[0]},${pos[1]})`);
        else boat.setAttribute('visibility','hidden')
      })
    };
    moveShips(elapsed)
  }
  return {lesson,enter,draw,panel,pause}
};
