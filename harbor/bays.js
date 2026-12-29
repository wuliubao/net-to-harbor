/* Two synchronized dioramas share a clock and one renderer. Plot positions
   always come from the unrounded annual ledger, never the fish count. */
window.createBayPlot=function(host,seek,sample,changeQuota){
  'use strict';
  const $=id=>document.getElementById(id),svg=host.querySelector('svg'),cursor=$('bayCursor');
  const hues=['#67d7ff','#c39aff'],ice='#edfaff',soft='#a8c6db',mint='#5cebc0',gold='#ffb571';
  const fmt=(v,n=2)=>String(+v.toFixed(n)),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let gpu,renderer,current,layout,drag,frame=0,visible=true,last=0;
  function createModels(T,kit){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,2000);
    camera.position.z=980;
    scene.add(new T.HemisphereLight(0xe0faff,0x8ba9cd,.69));
    const sun=new T.DirectionalLight(0xfff4d7,.93);sun.position.set(-5,9,6);scene.add(sun);
    const rim=new T.DirectionalLight(0x82dfff,.4);rim.position.set(6,4,-6);scene.add(rim);
    const dummy=new T.Object3D(),eye=new T.Vector3(),mat=new T.Matrix4();
    const islands=hues.map((hue,i)=>{
      const group=new T.Group(),water=kit.sea.clone(),land=kit.land.clone(),boat=kit.boat.clone();
      group.add(water,land,boat);scene.add(group);
      // A fishing village in the west, a lighthouse in the east.
      if(i){
        land.remove(land.children[kit.land.children.indexOf(kit.tower)]);
        const hut=kit.house.clone();hut.position.set(-.54,.48,.02);hut.scale.set(1.14,1.53,1.08);
        const small=kit.house.clone();small.position.set(.04,.48,-.75);small.scale.setScalar(.83);
        land.add(hut,small);land.position.x=2.25;land.rotation.y=-.38;
        boat.position.x=-1.85;boat.rotation.y=Math.PI+.32;
        const surface=water.children.find(o=>o.material?.vertexColors&&o.material.transparent&&o.material.opacity>.8);
        if(surface){surface.material=surface.material.clone();surface.material.color.set(0xb28bff)}
      }
      const ring=new T.Mesh(new T.RingGeometry(5.08,5.15,96),new T.MeshBasicMaterial({color:hue,side:T.DoubleSide}));
      ring.rotation.x=-Math.PI/2;ring.position.y=.025;group.add(ring);
      function batch(geometry,color){
        const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({color,side:T.DoubleSide}),40);
        mesh.frustumCulled=false;group.add(mesh);return mesh
      }
      const body=batch(kit.body,i?0xe6d6ff:0xbdf5ff),tail=batch(kit.tail,i?0xf6aaff:0x53ffcb),eyes=batch(kit.eye,0x082f49);
      return {group,boat,body,tail,eyes}
    });
    return function paint(m,l,t){
      const {w,h,cy,scale}=l;
      camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      islands.forEach(({group,boat,body,tail,eyes},i)=>{
        group.position.set(w*(i?.75:.25),h-cy,0);group.scale.setScalar(scale);
        group.rotation.x=.31;
        boat.position.y=.06+.045*Math.sin(t*1.8+i);
        boat.rotation.z=.035*Math.cos(1.6*t+i);
        const amount=m.stocks[i]/5,n=Math.ceil(amount);
        body.count=tail.count=eyes.count=n;
        for(let j=0;j<n;j++){
          const row=j%4,col=(Math.floor(j/4)*3+row*7)%10,dir=(row+i)%2?1:-1;
          const a=1.7*j+t*1.31,s=.75*Math.cbrt(Math.min(1,amount-j));
          const x=(col-4.5)*.87+.12*Math.sin(a),y=-.49-row*.62+.048*Math.cos(a);
          const z=Math.sqrt(4.72**2-x*x)*(.89+.032*Math.cos(a));
          dummy.position.set(x,y,z);
          dummy.rotation.set(0,(dir<0?Math.PI:0)+.14*Math.sin(a),.074*Math.cos(a));
          dummy.scale.setScalar(s);dummy.updateMatrix();body.setMatrixAt(j,dummy.matrix);
          eye.set(.347,.025,.076*dir).applyMatrix4(dummy.matrix);
          eyes.setMatrixAt(j,mat.makeScale(.038*s,.038*s,.038*s).setPosition(eye));
          dummy.translateX(-.33*s);dummy.rotateY(.34*Math.sin(j+t*5));dummy.updateMatrix();tail.setMatrixAt(j,dummy.matrix)
        }
        for(const f of [body,tail,eyes])f.instanceMatrix.needsUpdate=true
      });
      renderer.render(scene,camera)
    }
  }
  function animate(now){
    frame=0;
    if(!visible||!renderer||!current||host.hidden||current.balance||reduce.matches)return;
    if(now-last>=50){gpu(current,layout,now/1000);last=now}
    frame=requestAnimationFrame(animate)
  }
  function reset(){
    cancelAnimationFrame(frame);frame=0;drag=null;current=null
  }
  new IntersectionObserver(([e])=>{
    visible=e.isIntersecting;
    if(visible&&!frame&&current)animate(performance.now())
  }).observe(host);
  function draw(m,r,kit){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const small=w<520,margin=small?14:24,half=w/2;
    const top=m.balance?74:m.year<0?h-(small?133:143):Math.round(h*.635);
    const bottom=h-(m.balance?89:36),left=small?37:49,right=w-margin-5;
    const base=m.year<0?top:top-29;
    const scale=Math.min((half-2*margin)/10.4,(base-61)/8.8);
    const cy=(base+48)/2-.54*scale;
    const x=b=>left+(right-left)*b/(m.balance?200:20);
    const y=g=>bottom-(bottom-top)*g/(m.balance?32:200);
    current=m;renderer=r;layout={w,h,top,bottom,left,right,cy,scale,x,y};
    if(renderer){
      if(m.balance)renderer.clear();
      else{
        gpu??=createModels(window.THREE,kit);
        gpu(m,layout,performance.now()/1000);
        if(!frame&&!reduce.matches)frame=requestAnimationFrame(animate)
      }
    }
    $('bayNames').hidden=$('bayClock').hidden=m.balance;
    $('eastStock').textContent=fmt(m.stocks[0]);$('westStock').textContent=fmt(m.stocks[1]);
    $('bayClock').textContent=m.year<0?'风暴前':m.year===0?'第 0 年':`第 ${m.year} 年`;
    host.classList.toggle('balance',m.balance);
    let html='';
    const text=(u,v,str,c=soft,anchor='middle',extra='')=>{
      html+=`<text x="${u}" y="${v}" fill="${c}" text-anchor="${anchor}" ${extra}>${str}</text>`
    };
    const line=(u,v,a,b,c='#80afcd38',width=1,dash='')=>{
      html+=`<line x1="${u}" y1="${v}" x2="${a}" y2="${b}" stroke="${c}" stroke-width="${width}" stroke-dasharray="${dash}"/>`
    };
    const rect=(u,v,dx,dy,c,r=0)=>{
      html+=`<rect x="${u}" y="${v}" width="${dx}" height="${dy}" rx="${r}" fill="${c}"/>`
    };
    const dot=(u,v,c,r=5,fill='#0a1a2a')=>{
      html+=`<circle cx="${u}" cy="${v}" r="${r}" stroke="${c}" stroke-width="2.4" fill="${fill}"/>`
    };
    const curve=(points,c,width=3)=>{
      html+=`<polyline fill="none" stroke="${c}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" points="${points.map(([a,b])=>[x(a),y(b)].join(',')).join(' ')}"/>`
    };
    function flatBay(i,cx){
      const fish=Array.from({length:Math.ceil(m.stocks[i]/5)},(_,k)=>{
        const s=Math.cbrt(Math.min(1,m.stocks[i]/5-k));
        return `<path transform="translate(${(k*3%10-4.5)*.87} ${.88+(k%4)*.54}) scale(${s})" d="M-.36-.12 L-.18 0 Q.08-.24 .39 0 Q.08 .24 -.18 0 L-.36 .12Z" fill="${hues[i]}"/>`
      }).join('');
      html+=`<g transform="translate(${cx} ${cy}) scale(${scale})">
       <path d="M-5 0v2.75a5 1.65 0 0 0 10 0V0" fill="#0f4966" stroke="${hues[i]}" stroke-width=".04"/>
       <ellipse rx="5" ry="1.55" fill="${i?'#524d97':'#1386a0'}" stroke="${hues[i]}" stroke-width=".065"/>
       <ellipse cx="-1.8" cy="-.48" rx="2" ry=".7" fill="#8bc59c"/>
       <path d="M-2.42-.58l.31-2.72h.52l.31 2.72Zm3.7.27v-1h1.3v1" fill="#fff0c9"/>
       <path d="M-2.34-1.15l.08-.54h.88l.04.54Zm-.08-1.6.58-.83.62.83ZM.55-.31h3.2l-.58.64H1.03Z" fill="#ff794c"/>${fish}</g>`
    }
    if(!m.balance){
      line(half,61,half,top-27,'#77a4c632',1,'3 6');
      if(!renderer){flatBay(0,w*.25);flatBay(1,w*.75)}
    }
    cursor.hidden=!m.balance&&m.year<0;
    if(m.year<0&&!m.balance){
      line(margin,top,w-margin,top,'#629ec94d');
      m.pair.forEach((b,i)=>{
        const a=half*i+margin,bw=half-2*margin,filled=bw*b.initial/120,remain=bw*b.stocks[0]/120;
        text(a,top+33,'原有 '+b.initial+' 吨',hues[i],'start');
        text(a+bw,top+33,(m.storm?'−'+m.storm:'0')+' 吨',gold,'end');
        rect(a,top+47,bw,10,'#193048',5);
        rect(a,top+47,filled,10,gold,5);rect(a,top+47,remain,10,hues[i],5);
        text(a,top+86,'风暴后',soft,'start');
        text(a+bw,top+87,b.stocks[0]+' 吨',ice,'end','class="after"')
      });
      text(half,h-14,(m.storm?'风暴只发生一次':'没有风暴')+' · 年配额每湾 '+m.quota+' 吨',soft)
    }else{
      const active=m.balance?m.probe:m.year;
      const ticks=m.balance?[0,8,16,24,32]:[0,50,100,150,200];
      const grid=m.balance?[0,40,80,120,160,200]:[0,5,10,15,20];
      for(const g of ticks){
        line(left,y(g),right,y(g),g?'#7faed336':'#5883a3');
        text(left-8,y(g)+4,g,soft,'end')
      }
      for(const b of grid){
        line(x(b),top,x(b),bottom);
        if(!m.balance||Math.abs(x(b)-x(active))>32)text(x(b),bottom+23,!m.balance&&b===20?'20 年':b)
      }
      if(m.balance){
        const H=m.quota,roots=m.roots;
        text(left-7,30,'一年净增量（吨）',mint,'start');
        text(right,30,`年配额 ${H} 吨`,gold,'end');
        text(left-7,52,small?'拖竖线取样 · 拖橙线调配额':'左右拖动白线取样，上下拖动橙线调整配额',soft,'start');
        const edges=[0,...roots,200];
        for(let j=1;j<edges.length;j++){
          const a=edges[j-1],b=edges[j],u=x(a),v=x(b);
          if(v-u<.01)continue;
          const up=HarborModel.growth((a+b)/2).values[2]>H,c=up?mint:gold;
          rect(u,top,v-u,bottom-top,c+'0c');
          if(v-u<32)continue;
          const label=up?'增加 →':'← 减少';
          text((u+v)/2,bottom+55,v-u>45?label:up?'→':'←',c)
        }
        text(right,h-10,'年初鱼量 B（吨）',soft,'end');
        curve(Array.from({length:201},(_,k)=>[k,HarborModel.growth(k).values[2]]),mint);
        line(left,y(H),right,y(H),gold,2.5,'8 5');
        rect(right-13,y(H)-5,16,10,gold,3);
        for(const b of roots){
          const X=x(b),Y=y(H);
          line(X,Y,X,bottom,'#daf4ff88',1.2,'4 5');dot(X,Y,ice,6);
          text(clamp(X,left+11,right-11),Y-16,fmt(b,2),ice,'middle','class="root"')
        }
        const a=x(active),Y=y(m.entry.gain);
        line(a,top,a,bottom,ice,1.3,'3 4');
        line(a,Y,a,y(H),ice,2);
        dot(a,Y,mint,4,mint);
        // Keep both post-storm starting stocks visible on the new axis.
        // Place labels away from H, even when the quota is near zero.
        m.pair.forEach((bay,i)=>{
          const b=bay.stocks[0],X=x(b),Y=y(H<12?15:6),c=hues[i];
          const width=small?42:68;
          line(X,Y+9,X,bottom-8,c,1.3,'3 3');
          rect(X-width/2,Y-11,width,22,'#0a1d30',5);
          text(X,Y+4,(small?(i?'西':'东'):(i?'西湾 ':'东湾 '))+b,c);
          if(Math.abs(X-a)>9)dot(X,bottom-5,c,2.5,c)
        });
        rect(a-16,bottom+9,32,20,'#254660',5);text(a,bottom+23,active,ice)
      }else{
        text(margin,top-15,'存量（吨）',soft,'start');
        text(w-margin,top-15,small?'虚线为恢复线 · 横轴为年':'虚线为恢复线 · 第 0 年为风暴后 · 拖动年份线回看',soft,'end');
        m.pair.forEach((b,i)=>line(left,y(b.target),right,y(b.target),hues[i]+'88',1.2,'5 5'));
        const X=x(active);
        line(X,top,X,bottom,ice,1.3,'4 4');
        m.pair.forEach((b,i)=>{
          const c=hues[i];
          if(active)curve(b.stocks.slice(0,active+1).map((v,k)=>[k,v]),c);
          dot(X,y(b.stocks[active]),c,i?4:6,ice)
        })
      }
      cursor.style.left=x(active)+'px';cursor.style.top=bottom+'px';
      cursor.setAttribute('aria-valuenow',active);cursor.setAttribute('aria-valuemax',m.balance?200:20);
      cursor.setAttribute('aria-valuemin',0);
      cursor.setAttribute('aria-label',m.balance?'年初鱼量':'年份');
      cursor.setAttribute('aria-valuetext',m.balance?`${active} 吨，次年 ${fmt(m.entry.end,4)} 吨`:`第 ${active} 年，东湾 ${fmt(m.stocks[0])} 吨，西湾 ${fmt(m.stocks[1])} 吨`)
    }
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=html
  }
  function move(e){
    const rect=host.getBoundingClientRect(),{left,right,bottom,top}=layout;
    if(drag.kind==='quota'){
      const H=clamp(Math.round(32*(bottom+rect.top-e.clientY)/(bottom-top)),0,32);
      if(H!==current.quota)changeQuota(H)
    }else{
      const max=current.balance?200:20;
      const b=clamp(Math.round(max*(e.clientX-rect.left-left)/(right-left)),0,max);
      if(current.balance)sample(b);else seek(b)
    }
  }
  host.onpointerdown=e=>{
    if(!current||!e.isPrimary||e.button!==0||cursor.hidden)return;
    const {top,y,x}=layout,rect=host.getBoundingClientRect(),v=e.clientY-rect.top;
    if(v<top-10)return;
    const quota=current.balance&&e.target!==cursor&&Math.abs(v-y(current.quota))<13&&
      (Math.abs(e.clientX-rect.left-x(current.probe))>12||e.clientX-rect.left>layout.right-14);
    host.setPointerCapture(e.pointerId);drag={id:e.pointerId,kind:quota?'quota':'stock'};move(e)
  };
  host.onpointermove=e=>{if(drag?.id===e.pointerId)move(e)};
  host.onpointercancel=host.onlostpointercapture=host.onpointerup=()=>{drag=null};
  cursor.onkeydown=e=>{
    const max=current.balance?200:20,b=current.balance?current.probe:current.year;
    const keys={ArrowLeft:b-1,ArrowDown:b-1,ArrowRight:b+1,ArrowUp:b+1,Home:0,End:max,PageUp:b+max/10,PageDown:b-max/10};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();(current.balance?sample:seek)(clamp(keys[e.key],0,max))}
  };
  return {draw,reset}
}
