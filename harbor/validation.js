/* A single stock scale links the two predictions, the four hidden surveys
   and the error chart. The graph and its SVG fallback use the same pixels. */
window.createValidationPlot=function(host,onStock){
  'use strict';
  const svg=host.querySelector('svg'),probe=host.querySelector('[role="slider"]');
  const colors=['#65cfff','#c29aff'],mint='#5cebc0',ice='#edfaff',dim='#a7c3d8',gold='#ffbd78';
  const samples=Array.from({length:201},(_,b)=>HarborModel.predict(b));
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let gpu,current,layout,renderer,drag,frame=0,started=0,closed=false;
  function dimensions(m){
    const w=host.clientWidth,h=host.clientHeight,small=w<535;
    const left=small?43:55,right=small?21:38,top=small?124:94,base=h-80;
    const width=w-left-right,height=base-top;
    const max=m.bars?(m.lens===0 ? .016 : 2):32;
    const x=B=>left+(m.bars?(B-20)/160:B/200)*width,y=g=>base-g*height/max;
    const tight=m.lens===-1&&width<390;
    const pad=tight?Math.min(23,width/12):18,bw=tight?pad*.82:28;
    const barX=(B,i)=>x(B)+(m.lens<0?(i===0?-pad:pad):0);
    return {w,h,small,left,right,top,base,width,height,max,x,y,barX,bw}
  }
  function build(T){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,5000);
    camera.position.z=1900;
    const curves=new T.Group(),chart=new T.Group();scene.add(curves,chart);
    function primitive(parent,geometry,material){
      const obj=new T.Mesh(geometry,material);parent.add(obj);return obj
    }
    const flat=(color,opacity=1)=>new T.MeshBasicMaterial({
      color,side:T.DoubleSide,opacity,transparent:opacity<1,depthWrite:opacity===1
    });
    function lineStrip(i){
      // The rails share the same physical y-axis. Only their x range
      // changes when the two extrapolation regions open.
      const points=samples.map((r,b)=>new T.Vector3(b/20,r[i]/8,0));
      const path=new T.CatmullRomCurve3(points);
      // A draw range of 20..180 must cut at stock values, not arc lengths.
      path.getUtoTmapping=u=>u;
      const geo=new T.TubeGeometry(path,200,.024,8,false);
      const rail=primitive(curves,geo,flat(colors[i]));
      const pos=[],col=[],indices=[],color=new T.Color(colors[i]);
      points.forEach((p,k)=>{
        pos.push(p.x,0,-3,p.x,p.y,-3);
        col.push(.012,.033,.067,...color.toArray());
        if(k){const j=k*2;indices.push(j-2,j-1,j,j-1,j+1,j)}
      });
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(indices);
      const fill=primitive(curves,g,new T.MeshBasicMaterial({
        transparent:true,opacity:.18,vertexColors:true,side:T.DoubleSide,depthWrite:false
      }));
      return {rail,fill}
    }
    const paths=colors.map((_,i)=>lineStrip(i));
    const ball=new T.SphereGeometry(1,20,14),cube=new T.BoxGeometry(1,1,1);
    const training=Array.from({length:5},()=>primitive(scene,ball,new T.MeshPhongMaterial({color:ice,shininess:40})));
    const panels=Array.from({length:4},()=>{
      // Raise a screen behind the two predictions at each survey position.
      // Its height never depends on the concealed observation.
      const hinge=new T.Group();scene.add(hinge);
      const face=primitive(hinge,cube,flat('#83a8d9',.13));
      const rim=new T.LineSegments(new T.EdgesGeometry(cube),new T.LineBasicMaterial({color:'#93bce9',opacity:.45,transparent:true}));
      hinge.add(rim);face.position.x=rim.position.x=.5;
      const pin=primitive(scene,new T.OctahedronGeometry(1),new T.MeshPhongMaterial({color:mint,emissive:'#12624e'}));
      const bars=colors.map(c=>primitive(chart,cube,new T.MeshLambertMaterial({color:c})));
      return {hinge,pin,bars}
    });
    const sun=new T.DirectionalLight(0xf7ffff,.85);sun.position.set(-2,5,7);scene.add(sun);
    scene.add(new T.AmbientLight(0xcbe6ff,.76));
    return function paint(m,l,t){
      const {w,h,base,left,width,height,x,y,barX,bw}=l;
      camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      curves.visible=!m.bars;chart.visible=m.bars;
      curves.position.set(left,h-base,0);curves.scale.set(width/10,height/4,1);
      paths.forEach(({rail,fill},i)=>{
        rail.visible=fill.visible=m.lens===-1||m.lens===i;
        // Each tube segment has 8 quads, each fill segment one.
        const edge=m.edges?0:20;
        rail.geometry.setDrawRange(edge*48,(200-2*edge)*48);
        fill.geometry.setDrawRange(edge*6,(200-2*edge)*6)
      });
      training.forEach((o,i)=>{
        const d=m.training[i];o.visible=!m.bars;
        o.position.set(x(d.stock),h-y(d.observed),10);o.scale.setScalar(5.5)
      });
      panels.forEach(({hinge,pin,bars},j)=>{
        const B=40*(j+1),panelWidth=Math.min(52,width*.105),data=m.validation?.[j];
        const open=progress(t,j);
        hinge.visible=!m.bars&&open<1;
        hinge.position.set(x(B)-panelWidth/2,h-y(18),-15);
        hinge.scale.set(panelWidth,height*.75,1.4);
        hinge.rotation.y=open*Math.PI/2;
        pin.visible=!m.bars&&!!data;
        if(data){
          pin.position.set(x(B),h-y(data.observed),15);pin.scale.setScalar(7*open);
        }
        bars.forEach((o,i)=>{
          o.visible=m.bars&&(m.lens===-1||m.lens===i);
          if(!o.visible)return;
          const size=base-y(data.errors[i]);
          // Oblique projection for the sides only: the front face spans
          // exactly zero to the measured error, including subpixel bars.
          o.matrixAutoUpdate=false;
          const depth=Math.min(size*.22,bw*.2);
          o.matrix.set(bw,0,-depth,barX(B,i)+depth/2,
                       0,size,-depth*.65,h-base+size/2+depth*.325,
                       0,0,bw,0,0,0,0,1);
          o.matrixWorldNeedsUpdate=true
        })
      });
      renderer.render(scene,camera)
    }
  }
  function progress(t,j){
    if(t>=1)return 1;
    const v=clamp((t-j*.085)/.745,0,1);
    return v*v*(3-2*v)
  }
  function labels(m,l,t){
    const {w,h,small,top,base,width,height,left,right,x,y,barX,bw,max}=l;
    let html='';
    const line=(X,Y,U,V,c,n=1,dash='')=>{
      html+=`<line x1="${X}" y1="${Y}" x2="${U}" y2="${V}" stroke="${c}" stroke-width="${n}" stroke-dasharray="${dash}"/>`
    };
    const text=(X,Y,v,c=dim,align='middle')=>{
      html+=`<text x="${X}" y="${Y}" fill="${c}" text-anchor="${align}">${v}</text>`
    };
    const dot=(X,Y,r,c,fill='#091829',n=1.7)=>{
      html+=`<circle cx="${X}" cy="${Y}" r="${r}" fill="${fill}" stroke="${c}" stroke-width="${n}"/>`
    };
    const box=(X,Y,W,H,c,border='none',radius=0)=>{
      html+=`<rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="${radius}" fill="${c}" stroke="${border}"/>`
    };
    const tag=(X,Y,value,c,W)=>{
      X=clamp(X,3+W/2,w-W/2-3);box(X-W/2,Y-11,W,22,'#081c2e',c,6);text(X,Y+4,value,c)
    };
    const grid='#a1c9ea30';
    const axis='#678fa8',active=x(m.stock);
    const visible=i=>m.lens===-1||m.lens===i;
    text(left-6,top-16,m.bars?'绝对误差（吨）':'一年净增量 G（吨）',dim,'start');
    text(w-right+3,h-35,'年初鱼量 B（吨）',dim,'end');
    if(m.bars){
      const slot=width/4;
      box(active-slot*.45,top,slot*.9,height,'#65dcb20e','#6ce5c14a',6);
      text(w-right,top-16,m.lens===0?'容量模型 · 放大刻度':'同一批验证点',m.lens===0?colors[0]:mint,'end');
    }else{
      const c=m.edges?'#ffb46d1a':'#030e1c66';
      for(const b of [0,180]){
        const start=x(b),end=x(b+20);
        box(start,top,end-start,height,c);
        if(!small||m.edges)text((start+end)/2,top+16,m.edges?'外推':'…',m.edges?gold:dim)
      }
      for(let i=0;i<=200;i+=20){
        const boundary=i===20||i===180;
        line(x(i),top,x(i),base,boundary?'#81a8c482':grid,1,boundary?'4 4':'')
      }
      if(!small)text(w-right,top-16,m.edges?'橙色区域超出训练范围':'训练范围 20 – 180 吨',m.edges?gold:dim,'end')
    }
    for(let i=0;i<=4;i++){
      const value=i*max/4,yy=y(value);
      line(left,yy,w-right,yy,i?grid:axis);
      text(left-8,yy+4,Number(value.toFixed(3)),dim,'end')
    }
    line(left,top,left,base,axis);
    if(m.bars){
      m.validation.forEach(d=>{
        d.errors.forEach((v,i)=>{
          if(!visible(i))return;
          const bx=barX(d.stock,i);
          if(!renderer)box(bx-bw/2,y(v),bw,base-y(v),colors[i]);
          line(bx-bw/2,y(v),bx+bw/2,y(v),colors[i],1.5);
          const tightBlue=m.lens===-1&&width<390&&i===0;
          const label=tightBlue?barX(d.stock,1)-bw/2-2:bx;
          text(label,y(v)-9,Number(v.toFixed(4)),colors[i],tightBlue?'end':'middle')
        })
      })
    }else{
      if(!renderer){
        colors.forEach((c,i)=>{
          if(!visible(i))return;
          const offset=m.edges?0:20;
          const path=samples.slice(offset,201-offset).map((r,k)=>[x(k+offset),y(r[i])].join(',')).join(' ');
          html+=`<polyline fill="none" stroke="${c}" stroke-width="3" points="${path}"/>`
        })
      }
      line(active,top,active,base,ice,1.3,'5 4');
      for(const p of m.training){
        dot(x(p.stock),y(p.observed),5,ice,renderer?'none':ice);
        if(!small)text(x(p.stock),y(p.observed)-13,p.observed,ice)
      }
      for(let j=0;j<4;j++){
        const B=(j+1)*40,X=x(B),v=progress(t,j),d=m.validation?.[j];
        if(!renderer&&v<1){
          const sw=Math.min(52,width*.105);
          box(X-sw/2,y(30),sw*(1-v),height*.75,'#8fbde829','#94b8d999',4)
        }
        if(v<.5){
          dot(X,y(29),9,'#8faac5','#122e48');
          text(X,y(29)+4,'?',ice)
        }
        if(!d||v===0)continue;
        const Y=y(d.observed);
        html+=`<g opacity="${v}">`;
        d.predictions.forEach((value,i)=>{
          if(!visible(i))return;
          const end=Y+(y(value)-Y)*v,dx=m.lens<0?(i?3:-3):0;
          line(X+dx,Y,X+dx,end,colors[i],3);
          line(X+dx-4,end,X+dx+4,end,colors[i],1.6);
        });
        html+=`<path d="M${X} ${Y-7}l7 7-7 7-7-7Z" fill="${renderer?'none':mint}" stroke="${mint}" stroke-width="2"/>`;
        tag(X,y(29),d.observed,mint,small?29:36);
        html+='</g>'
      }
      const equal=Math.abs(y(m.predictions[0])-y(m.predictions[1]))<10;
      m.predictions.forEach((v,i)=>{
        if(!visible(i))return;
        const r=equal&&m.lens<0?(i?6:10):6;
        dot(active,y(v),r,colors[i],'none',2.2)
      })
    }
    for(let b=m.bars?40:0;b<=(m.bars?160:200);b+=40){
      if(Math.abs(x(b)-active)>31)text(x(b),base+22,b)
    }
    tag(active,base+20,m.stock,m.outside?gold:ice,36);
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=html;
    probe.style.left=active+'px';probe.style.top=base+'px';
    probe.setAttribute('aria-valuenow',m.stock);
    probe.setAttribute('aria-valuemin',m.bars?40:0);probe.setAttribute('aria-valuemax',m.bars?160:200);
    const vals=m.bars?m.validation.find(d=>d.stock===m.stock).errors:m.predictions;
    probe.setAttribute('aria-valuetext',`${m.stock} 吨，${m.bars?'绝对误差':'预测'}，容量模型 ${+vals[0].toFixed(4)} 吨，四次插值 ${+vals[1].toFixed(4)} 吨`)
  }
  function paint(t){
    if(renderer)gpu(current,layout,t);
    labels(current,layout,t)
  }
  function animate(now){
    frame=0;
    if(host.hidden||!current.validation||current.bars)return;
    const t=clamp((now-started)/660,0,1);
    paint(t);
    if(t<1)frame=requestAnimationFrame(animate)
  }
  function reset(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;drag=null;closed=false;
  }
  function draw(m,r){
    if(!host.clientWidth||!host.clientHeight)return;
    current=m;renderer=r;layout=dimensions(m);
    if(renderer)gpu??=build(window.THREE);
    const transitioning=m.validation&&!m.bars&&!reduce.matches&&(closed||frame);
    closed=!m.validation;
    if(transitioning){
      // Resize and pointer events can redraw the chart mid-reveal.
      if(!frame){started=performance.now();frame=requestAnimationFrame(animate)}
      paint(clamp((performance.now()-started)/660,0,1))
    }else{
      if(frame)cancelAnimationFrame(frame);
      frame=0;paint(m.validation?1:0)
    }
  }
  function move(e){
    const f=(e.clientX-host.getBoundingClientRect().left-layout.left)/layout.width;
    const next=current.bars?clamp(Math.floor(f*4)+1,1,4)*40:clamp(Math.round(f*40)*5,0,200);
    if(next!==current.stock)onStock(next)
  }
  host.onpointerdown=e=>{
    if(!layout||!e.isPrimary||e.button!==0)return;
    host.setPointerCapture(e.pointerId);drag=e.pointerId;move(e)
  };
  host.onpointermove=e=>{if(e.pointerId===drag)move(e)};
  host.onpointercancel=host.onlostpointercapture=host.onpointerup=()=>{drag=null};
  probe.onkeydown=e=>{
    const b=current.stock,lo=current.bars?40:0,hi=current.bars?160:200,inc=current.bars?40:5;
    const keys={Home:lo,End:hi,ArrowUp:b+inc,ArrowRight:b+inc,ArrowLeft:b-inc,ArrowDown:b-inc,PageUp:b+40,PageDown:b-40};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();onStock(clamp(keys[e.key],lo,hi))}
  };
  return {draw,reset}
};
