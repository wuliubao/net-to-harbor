window.createIceLab=function(host,refresh){
  'use strict';
  const $=id=>document.getElementById(id),svg=host.querySelector('svg');
  const blue='#68d5ff',violet='#c39bff',mint='#60ebc3',gold='#ffbf69',red='#ff9188',dim='#a7c4db';
  const colors=[blue,violet,'#acbacc'],names=['冰','工时','鱼量'],units=['份','份','吨'];
  const types=['待分配','鲜卖','加工'];
  const frac=v=>Math.abs(v-Math.round(v))<1e-7?String(Math.round(v)):Math.round(v*3)+'/3';
  const pair=p=>'('+p.map(frac).join(', ')+')';
  const clamp=v=>Math.max(0,Math.min(12,Math.round(v)));
  let view,cut,level,m,locate,drag,dock,hill;
  let crates=[];
  const buttons=Array.from({length:12},(_,i)=>{
    const button=document.createElement('button');
    button.onclick=()=>{
      crates[i]=(crates[i]+1)%3;
      refresh([count(1),count(2)])
    };
    $('iceCrates').append(button);return button
  });
  const count=t=>crates.filter(k=>k===t).length;
  function enter(step,[x,y]){
    cut=3;level=Math.min(60,5*x+4*y);crates=[];drag=null;
    view=['dock','plane','hill','plane'][step]
  }
  $('iceTools').onclick=e=>{
    const v=e.target.dataset.view;if(v){view=v;refresh()}
  };
  $('iceCuts').onclick=e=>{
    const j=e.target.dataset.cut;if(j){cut=+j;refresh()}
  };
  $('iceClear').onclick=()=>refresh([0,0]);
  $('iceOnly').onclick=()=>refresh([Math.floor(m.ice/2),0]);
  $('iceMix').onclick=()=>refresh(m.integer.point);
  $('iceLevel').oninput=e=>{level=+e.target.value;refresh()};
  $('icePeak').onclick=()=>{level=m.continuous.value;refresh()};
  $('iceAdd').onclick=()=>refresh({2:Math.min(24,m.ice+1)});
  $('iceNear').onclick=()=>refresh(m.continuous.point.map(Math.round));
  $('iceBest').onclick=()=>refresh(m.integer.point);
  const cursor=$('icePoint');
  cursor.onkeydown=e=>{
    const delta={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    if(!delta)return;
    e.preventDefault();refresh([clamp(m.x+delta[0]),clamp(m.y+delta[1])])
  };
  function select(e){
    const r=host.getBoundingClientRect(),[x,y]=locate(e.clientX-r.left,e.clientY-r.top);
    if(x!==m.x||y!==m.y)refresh([x,y])
  }
  host.onpointerdown=e=>{
    if(!locate||!e.isPrimary||e.button!==0)return;
    drag=e.pointerId;host.setPointerCapture(drag);select(e)
  };
  host.onpointermove=e=>{if(locate&&drag===e.pointerId)select(e)};
  host.onlostpointercapture=host.onpointercancel=host.onpointerup=()=>{drag=null};
  function python(x,y,I){
    return [
      'from fractions import Fraction as F',
      `x, y, I = ${x}, ${y}, ${I}`,
      'def ok(a, b):',
      '    return min(a,b) >= 0 and 2*a+b <= I and a+2*b <= 15 and a+b <= 12',
      'def gain(a, b): return 5*a + 4*b',
      'print(gain(x,y) if ok(x,y) else "不可行")',
      'lines = [(1,0,0), (0,1,0), (2,1,I), (1,2,15), (1,1,12)]',
      'vertices = []',
      'for a,b,c in lines:',
      '    for d,e,f in lines:',
      '        det = a*e - b*d',
      '        if not det: continue',
      '        u, v = F(c*e-b*f,det), F(a*f-c*d,det)',
      '        if ok(u,v): vertices.append((u,v))',
      'print(max(gain(u,v) for u,v in vertices))  # 连续最优',
      'grid = [(u,v) for u in range(13) for v in range(13) if ok(u,v)]',
      'print(max(gain(u,v) for u,v in grid))  # 整吨最优'
    ]
  }
  function lesson(step,[x,y,I]){
    m=HarborModel.fishPlan(x,y,I);
    const {value,integer,continuous,excess}=m;
    if(view==='dock'&&x+y>12)view='plane';
    const mode=view;
    Object.assign(m,{mode,step,cut:step===1?cut:3,level});
    if(mode==='dock'&&(crates.length!==12||count(1)!==x||count(2)!==y)){
      crates=Array.from({length:12},(_,i)=>i<x?1:i<x+y?2:0)
    }
    const errors=excess.map((v,i)=>v?names[i]+'超出 '+v+' '+units[i]:'').filter(Boolean);
    const feasible=value!==null;
    let note=feasible?(value===integer.value?'已达到整吨最优。':`还有 ${12-x-y} 吨鱼、${I-2*x-y} 份冰、${15-x-2*y} 份工时可用。`):
      errors.join('，')+'。请调低鲜卖量或加工量。';
    const heading=['每箱鱼怎么卖？','哪些订单做得到？','收益线能推多远？','只能整吨交货怎么办？'][step];
    const text=[
      '鲜卖每吨用 2 份冰、1 份工时，加工用 1 份冰、2 份工时。少鲜卖 2 吨，省下的冰能加工多少吨鱼？',
      '从「只看冰」开始，逐条加上限制。拖动圆点，看看哪些格点被排除。绿色区域满足已选的限制，资源条始终核对全部条件。',
      '允许拆分订单。金线上的方案收益相同。拖动目标收益，找到金线与绿色区域最后接触的位置。',
      '点「多一份冰」，再把连续解四舍五入，检查冰和工时。点「整吨最优」，看看最赚钱的可行格点在哪里。'
    ][step];
    let formula='收益 = 5 × 鲜卖量 + 4 × 加工量';
    let result=`5 × ${x} + 4 × ${y} = ${5*x+4*y}`+(feasible?'':'（不可行）');
    if(step===1){
      formula=['','冰　2x + y ≤ I','工时　x + 2y ≤ 15','鱼量　x + y ≤ 12'][cut];
      const [a,b,c]=m.limits[cut-1];
      result=`${a===1?'':a+' × '}${x} + ${b===1?'':b+' × '}${y} = ${a*x+b*y} ${excess[cut-1]?'>':'≤'} ${c}`;
      if(feasible&&cut===3)note='这个方案满足全部限制。试着再加 1 吨，哪项资源会先用完？'
    }
    if(step===2){
      formula='等收益线　5x + 4y = '+level;
      const gap=continuous.value-level;
      result=gap>0?'还可以提高 '+gap:gap<0?'超出最高收益 '+(-gap):pair(continuous.point)+' → '+continuous.value;
      note=gap===0?'最后一个接触点恰好用尽'+(I<21?'冰和工时。':I===21?'冰、工时和鱼量。':'冰和鱼量。'):
        gap>0?'金线还与可行域相交。继续增加目标收益。':'金线已离开可行域，这个收益无法实现。'
    }
    if(step===3){
      formula='连续最优　'+pair(continuous.point)+' → '+continuous.value;
      result='整吨最优　'+pair(integer.point)+' → '+integer.value;
      if(feasible&&value===integer.value)note=continuous.value===value?'连续最优点恰好落在整数格上。':
        `整吨交付损失 ${continuous.value-value} 个收益单位。试试「四舍五入」会发生什么。`
    }
    const quiz=[
      ['9 吨全鲜卖用掉多少份冰？',['9 份','18 份','27 份'],1,'每吨要 2 份冰，共用 18 份。'],
      ['一个点满足冰的限制，工时却超了，能交货吗？',['能','不能'],1,'三个限制要同时满足。'],
      ['沿同一条金线移动，哪项保持不变？',['收益','用冰量','工时'],0,'金线上的每一点都有相同的 5x + 4y。'],
      ['有 19 份冰时，哪个整吨方案最赚钱且可行？',['7 鲜 4 加','8 鲜 4 加','8 鲜 3 加'],2,'8 鲜 3 加赚 52，用冰 19 份、工时 14 份。8 鲜 4 加两项都超了。']
    ][step];
    const key=mode==='dock'?[[blue,`鲜卖 ${x} 吨`],[violet,`加工 ${y} 吨`],[dim,`待分配 ${12-x-y} 吨`]]:
      step===2?[[mint,'可行方案'],[gold,'等收益线'],[blue,'连续最优']]:
      step===3?[[dim,'整吨格点'],[blue,'连续最优'],[gold,'整吨最优'],[feasible?'white':red,'你的选择']]:
      [...colors.slice(0,m.cut).map((c,i)=>[c,names[i]]),[mint,step===1&&cut<3?'暂留区域':'可行域']];
    if(step===0&&feasible&&x===7&&y===4&&I===18)note='少鲜卖 2 吨，省下 4 份冰，正好加工 4 吨。收益从 45 增到 51。';
    m.warning=errors.join('，');
    const hud=step===2?['连续最优',continuous.value,'']:['你的收益',feasible?value:'不可行',''];
    return {m,heading,text,formula,value:result,quiz,key,hud,note,rows:[],code:python(x,y,I),line:[5,3,14,16][step]}
  }
  function panel(d){
    const {mode,step,used,excess,limits,x,y,ice}=d.m;
    ['iceSort','iceCuts','iceSweep','iceRound'].forEach((id,i)=>$(id).hidden=i!==step);
    $('iceTools').hidden=step===1||step===3;
    for(const b of $('iceTools').children){
      const v=b.dataset.view;
      b.hidden=v==='dock'?step!==0:v==='hill'&&step!==2;
      b.disabled=v==='dock'&&x+y>12;
      b.setAttribute('aria-pressed',v===mode)
    }
    for(const b of $('iceCuts').children)b.setAttribute('aria-pressed',+b.dataset.cut===cut);
    $('iceAdd').disabled=ice>=24;
    $('iceLevel').value=level;$('iceLevel').style.setProperty('--fill',level/65*100+'%');
    $('iceGoal').textContent=level;
    $('iceBars').innerHTML=limits.map(([, ,cap],i)=>{
      const color=excess[i]?red:colors[i];
      return `<div class="row" style="--color:${color}"><span>${names[i]}</span><div class="line"><i style="width:${Math.min(100,100*used[i]/cap)}%"></i></div><b>${used[i]} / ${cap} ${units[i]}</b></div>`
    }).join('');
    $('iceNote').textContent=d.note;
    $('iceNote').classList.toggle('over',step!==2&&d.m.value===null);
    $('iceBars').hidden=step===2;
    $('sliders').classList.toggle('iceOnly',step===2);
    $('iceAlert').textContent=step===2?'':d.m.warning;
    host.parentElement.classList.toggle('sorting',mode==='dock');
    $('iceSort').firstElementChild.textContent=mode==='dock'?'点箱子切换用途':'拖动圆点调整分配';
    $('hint').textContent=mode==='dock'?'每箱代表 1 吨':step===2?'拖动下方收益滑块':'拖动圆点或按方向键';
    if(step<3)$('advance').textContent=['看可行域','找最高收益','回到整吨'][step];
    host.classList.toggle('movable',mode==='plane'&&step!==2);
    cursor.hidden=mode!=='plane'||step===2;
    cursor.setAttribute('aria-label',`鲜卖 ${x} 吨，加工 ${y} 吨，左右调整鲜卖，上下调整加工`);
    $('iceCrates').hidden=mode!=='dock'
  }

  // The HTML buttons follow the projected centers of the actual 3D crates.
  function createDock(T,kit){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,4,-4,.1,100);
    camera.position.set(0,14,10);camera.lookAt(0,0,0);
    scene.add(new T.HemisphereLight(0xe2faff,0x86a4cc,.64));
    const sun=new T.DirectionalLight(0xffe9cb,.57);
    sun.position.set(-3,7,4);scene.add(sun);
    const pier=new T.Group(),deck=new T.Group();scene.add(pier);pier.add(deck);
    const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,16),mats=new Map();
    function mesh(g,geo,c,x,y,z,a,b,d){
      if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c}));
      const o=new T.Mesh(geo,mats.get(c));
      g.add(o);o.scale.set(a,b,d);o.position.set(x,y,z);return o
    }
    const box=(g,...args)=>mesh(g,cube,...args);
    const drum=(g,c,x,y,z,r,h)=>mesh(g,cylinder,c,x,y,z,r,h,r);
    const navy=0x122f47,cream=0xffe5b0;
    box(deck,navy,0,-.24,0,9.94,.46,5.82);
    for(let i=0;i<15;i++)box(deck,i%2?0xa77650:0xbc8657,0,-.06,(i-7)*.38,9.92,.16,.362);
    for(const x of [-4.77,4.77]){
      box(deck,0x774c36,x,.05,0,.25,.16,5.8);
      for(const z of [-2.64,2.64]){
        drum(deck,navy,x,.02,z,.23,.94);
        drum(deck,cream,x,.47,z,.25,.08);
        drum(deck,0xe4743a,x,.33,z,.24,.1)
      }
    }
    for(let j=0;j<8;j++)box(deck,j%2?cream:navy,(j-3.5)*.27,-.21,2.93,.27,.21,.04);
    // Soft, broken lines of reflected light around the timber platform.
    for(let i=0;i<55;i++){
      const x=((i*37)%59-29)*.34,z=((i*23)%47-23)*.18;
      if(Math.abs(x)>5.6||Math.abs(z)>3.3)box(scene,i%3?0x26677c:0x4399a7,x,-.45,z,.26+i%5*.11,.018,.032)
    }
    const fishMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const tailMat=new T.MeshLambertMaterial({color:0xff8539,side:T.DoubleSide});
    const bins=buttons.map((_,i)=>{
      const g=new T.Group();pier.add(g);

      box(g,0x523d34,.06,.038,.05,2.14,.04,1.6);
      box(g,navy,0,.17,0,2.06,.21,1.48);
      const rims=[];
      for(const k of [-1,1]){
        rims.push(box(g,navy,k*1,.34,0,.11,.48,1.54),box(g,navy,0,.34,k*.72,2.1,.48,.1));
        box(g,navy,0,.4,k*.779,.55,.105,.02);
        for(const x of [-.87,.87])box(g,cream,x,.32,k*.785,.046,.39,.03)
      }
      const fresh=new T.Group(),cans=new T.Group();g.add(fresh,cans);
      box(fresh,0x85cdea,0,.38,0,1.9,.24,1.34);
      for(let j=0;j<12;j++){
        const ice=box(fresh,j%2?0xbee8f6:0x81c1de,(j%4-1.5)*.46,.5,(Math.floor(j/4)-1)*.46,.34,.15,.33);
        ice.rotation.y=j*.78;ice.rotation.x=.16
      }
      for(const k of [-1,1]){
        const f=new T.Group();fresh.add(f);f.position.set(.06,.67,k*.31);
        f.rotation.set(-Math.PI/2,0,k*.1);f.scale.setScalar(1.55);
        f.add(new T.Mesh(kit.body,fishMat));
        const tail=new T.Mesh(kit.tail,tailMat);tail.position.x=-.33;f.add(tail);
        mesh(f,kit.eye,0x092335,.355,.025,.064,.029,.029,.014);
        for(const x of [-.59,0,.59]){
          drum(cans,0xa76dd9,x,.48,k*.31,.258,.46);
          drum(cans,0xf9ce7d,x,.54,k*.31,.265,.12);
          drum(cans,0xf9ebc9,x,.72,k*.31,.264,.06);
          drum(cans,0xa388bf,x,.753,k*.31,.2,.018);
          box(cans,cream,x,.772,k*.31,.2,.025,.065)
        }
      }
      return {g,fresh,cans,rims}
    });
    const paint=[0x597087,0x288cc2,0x9258cc].map(c=>new T.MeshLambertMaterial({color:c}));
    return (renderer,w,h)=>{
      const compact=w<480,cols=compact?3:4;
      deck.scale.set(compact?.77:1,1,compact?1.32:1);
      pier.rotation.y=compact?-.085:-.19;
      const scale=Math.min((w-18)/(compact?8.4:10.9),(h-90)/(compact?7.65:6.9));
      camera.left=-w/2/scale;camera.right=-camera.left;
      camera.top=(h/2+6)/scale;camera.bottom=camera.top-h/scale;
      camera.updateProjectionMatrix();
      bins.forEach(({fresh,cans,rims,g},i)=>{
        g.position.set((i%cols-(cols-1)/2)*2.26,0,(Math.floor(i/cols)-(12/cols-1)/2)*1.75);
        fresh.visible=crates[i]===1;cans.visible=crates[i]===2;
        rims.forEach(r=>r.material=paint[crates[i]])
      });
      renderer.render(scene,camera);
      bins.forEach(({g},i)=>{
        const pt=g.localToWorld(new T.Vector3(0,.46,0)).project(camera);
        Object.assign(buttons[i].style,{left:(pt.x+1)*w/2+'px',top:(1-pt.y)*h/2+'px',
          width:scale*2.06+'px',height:scale*1.28+'px',transform:'translate(-50%,-50%) rotate('+(-pier.rotation.y*.81)+'rad)'})
      })
    }
  }
  // Oblique projection. One common basis keeps the SVG grid and the
  // Three.js surface aligned, including on small screens.
  function createHill(T){
    const scene=new T.Scene(),camera=new T.Camera(),geo=new T.BufferGeometry();
    const surface=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    surface.frustumCulled=false;scene.add(surface);
    const pos=new T.BufferAttribute(new Float32Array(90),3),rgb=new T.BufferAttribute(new Float32Array(90),3);
    geo.setAttribute('position',pos);geo.setAttribute('color',rgb);
    return (renderer,polygon,w,h,base,dx,dy,dz)=>{
      camera.projectionMatrix.set(2*dx[0]/w,2*dy[0]/w,0,2*base[0]/w-1,
        -2*dx[1]/h,-2*dy[1]/h,2*dz/h,1-2*base[1]/h,
        0,.025,-.01,0, 0,0,0,1);
      let i=0;
      function vertex([x,y],bottom=false){
        const z=bottom?0:5*x+4*y;
        const color=new T.Color(bottom?0x0b344e:0x166082).lerp(new T.Color(0x4cdeb0),z/63);
        pos.setXYZ(i,x,y,z);rgb.setXYZ(i++,color.r,color.g,color.b)
      }
      for(let j=1;j<polygon.length-1;j++){vertex(polygon[0]);vertex(polygon[j]);vertex(polygon[j+1])}
      for(const [j,a] of polygon.entries()){
        const b=polygon[(j+1)%polygon.length];
        if(a[1]===0&&b[1]===0||a[0]===0&&b[0]===0){
          vertex(a,true);vertex(b,true);vertex(b);vertex(a,true);vertex(b);vertex(a)
        }
      }
      geo.setDrawRange(0,i);pos.needsUpdate=rgb.needsUpdate=true;renderer.render(scene,camera)
    }
  }

  function draw(data,renderer,kit){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const {mode,step,cut,level,limits,x,y,value,cuts,continuous,integer,lattice}=data;
    const small=w<510,raised=mode==='hill',polygon=cuts[cut];
    locate=null;
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    if(mode==='dock'){
      svg.replaceChildren();
      $('iceCrates').classList.toggle('flat',!renderer);
      buttons.forEach((b,i)=>{
        b.setAttribute('aria-label',`第 ${i+1} 箱，${types[crates[i]]}，点击改为${types[(crates[i]+1)%3]}`);
        b.dataset.type=crates[i];b.textContent=renderer?'':types[crates[i]];
        if(!renderer)b.removeAttribute('style')
      });
      if(renderer){dock??=createDock(THREE,kit);dock(renderer,w,h)}
      return
    }
    const left=small?33:55,right=w-(small?22:47),top=small?96:86,bottom=h-76;
    const width=right-left,height=bottom-top;
    const base=[left,bottom-(raised?.13*height:0)];
    const dx=[width*(raised?.74:1)/12,raised?height*.13/12:0],dy=[raised?width*.26/12:0,-height*(raised?.57:1)/12];
    const dz=raised?height*.435/60:0;
    const project=([a,b],z=0)=>[base[0]+dx[0]*a+dy[0]*b,base[1]+dx[1]*a+dy[1]*b-z*dz];
    const lift=([a,b])=>project([a,b],5*a+4*b);
    if(renderer){
      if(raised){hill??=createHill(THREE);hill(renderer,polygon,w,h,base,dx,dy,dz)}
      else renderer.clear()
    }
    let out='';
    function line(a,b,c,size=1,dash=''){
      out+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${size}" stroke-dasharray="${dash}" stroke-linecap="round"/>`
    }
    function dot([a,b],r,c,stroke='none',sw=1){
      out+=`<circle cx="${a}" cy="${b}" r="${r}" fill="${c}" stroke="${stroke}" stroke-width="${sw}"/>`
    }
    function label(a,b,s,c=dim,align='middle'){
      out+=`<text x="${a}" y="${b}" fill="${c}" text-anchor="${align}">${s}</text>`
    }
    function segment(a,b,c){
      return [[Math.max(0,(c-12*b)/a),Math.min(12,c/b)],[Math.min(12,c/a),Math.max(0,(c-12*a)/b)]]
    }
    function face(points,fill,stroke){
      out+=`<polygon points="${points.join(' ')}" stroke="${stroke}" stroke-width="1.6" fill="${fill}"/>`
    }
    for(let j=0;j<=12;j++){
      const a=project([j,0]),b=project([0,j]),ink=j?'#95bcda29':'#9cc3d8';
      line(a,project([j,12]),ink);line(b,project([12,j]),ink);
      if(j%2===0){
        label(a[0],a[1]+19,j);
        if(j)label(b[0]-10,b[1]+4,j,dim,'end')
      }
    }
    label(left-10,top-9,'加工 y / 吨',violet,'start');
    label(right,bottom+38,'鲜卖 x / 吨',blue,'end');
    if(raised){
      face(polygon.map(lift),renderer?'none':'#217e7b',mint);
      for(const point of polygon)line(project(point),lift(point),'#83dabd99',1.3,'4 4');
      for(let j=1;j<=12;j++){
        const maxY=Math.min(...limits.map(([a,b,c])=>(c-a*j)/b));
        const maxX=Math.min(...limits.map(([a,b,c])=>(c-b*j)/a));
        if(maxY>0)line(lift([j,0]),lift([j,maxY]),'#dbffff70');
        if(maxX>0)line(lift([0,j]),lift([maxX,j]),'#dbffff70')
      }
      label(right,top-12,'高度 = 收益',mint,'end')
    }else{
      face(polygon.map(lift),'#35e1b436',mint);
      for(const [i,limit] of limits.slice(0,cut).entries()){
        const [a,b]=segment(...limit).map(lift);
        line(a,b,colors[i],i===2?1.7:2.5,i===2?'6 5':'')
      }
      if(step!==2){
        const grid=cut===3?lattice:[];
        if(cut<3){
          for(let u=0;u<=12;u++)for(let v=0;v<=12;v++){
            if(limits.slice(0,cut).every(([a,b,c])=>a*u+b*v<=c))grid.push([u,v])
          }
        }
        for(const point of grid)dot(project(point),small?1.8:2.5,'#d7f7ff90')
      }
    }
    if(step===2){
      const ends=segment(5,4,level).map(p=>project(p,level));
      line(...ends,'#422d20',5);line(...ends,gold,2.7);
      dot(ends[0],4,gold);dot(ends[1],4,gold);
      for(const p of polygon)dot(lift(p),3,mint);
      label(right,top+(raised?13:-12),'P = '+level,gold,'end')
    }
    if(step>=2){
      const [a,b]=lift(continuous.point);
      out+=`<path d="M${a} ${b-8}l8 8 -8 8 -8 -8Z" fill="${blue}" stroke="#062337" stroke-width="2"/>`;
      if(step===3)dot(project(integer.point),10,'none',gold,2.5);
      const side=a>left+.53*width?-1:1;
      if(step===2||value!==continuous.value){
        const close=step===3&&Math.abs(y-continuous.point[1])<1.5;
        label(a+side*12,b-(close?26:14),pair(continuous.point),blue,side>0?'start':'end')
      }
    }
    if(step!==2){
      locate=(u,v)=>[clamp((u-left)/dx[0]),clamp((v-bottom)/dy[1])];
      const [a,b]=project([x,y]),ink=value===null?red:'#fff';
      line([left,b],[a,b],ink,1.2,'3 5');line([a,b],[a,bottom],ink,1.2,'3 5');
      cursor.style.left=a+'px';cursor.style.top=b+'px';cursor.style.color=ink;
      const side=x>8?-1:1;
      const below=y>=11||(step===3&&y>0&&y<continuous.point[1]+1.5);
      label(a+side*13,b+(below?20:-12),pair([x,y]),ink,side>0?'start':'end')
    }
    svg.innerHTML=out
  }
  return {enter,lesson,panel,draw}
};
