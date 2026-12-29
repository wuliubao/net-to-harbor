/* Geometry, tick labels and drag targets share one orthographic projection.
   Each square has side |observed - predicted| in world space. */
window.createFitPlot=function(host,change,pick){
  'use strict';
  const svg=host.querySelector('svg'),knob=host.querySelector('[role="slider"]');
  const mint='#5cebc0',amber='#ffb46d',purple='#bd9aff',blue='#81ceff',light='#effaff',dim='#a4c2d8';
  const signColor=e=>Math.abs(e)<1e-10?mint:e>0?amber:purple;
  const fmt=x=>String(+x.toFixed(4));
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  let draw3d,layout,model,renderer,drag,angle=.68;
  const N=160;
  function setup(T){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,5000);
    function mesh(geo,color,opacity=1){
      const mat=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1});
      const obj=new T.Mesh(geo,mat);scene.add(obj);return obj
    }
    // Reuse the strips when the rate or camera changes.
    function strip(alpha){
      const geo=new T.BufferGeometry(),indices=[];
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array((N+1)*6),3));
      for(let i=0;i<N*2;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2);
      geo.setIndex(indices);
      const m=mesh(geo,mint,alpha);m.frustumCulled=false;return m
    }
    const fill=strip(.15),edge=strip(1);
    const rod=new T.CylinderGeometry(1,1,1,12),plane=new T.PlaneGeometry(1,1);
    const sphere=new T.SphereGeometry(1,24,16);
    const posts=Array.from({length:5},()=>{
      const bar=mesh(rod,amber),square=mesh(plane,amber,.44);
      square.rotation.y=Math.PI/2;
      const ball=new T.Mesh(sphere,new T.MeshPhongMaterial({color:0xffffff,shininess:60}));
      scene.add(ball);
      return {bar,square,ball}
    });
    scene.add(new T.AmbientLight(0xcde8ff,.8));
    const sun=new T.DirectionalLight(0xffffff,1);sun.position.set(-3,6,4);scene.add(sun);
    return {scene,camera,posts,fill,edge}
  }
  function paint(m,l){
    const {scene,camera,posts,fill,edge}=draw3d;
    const {w,h,left,base,a,b,c,s,curve,marks}=l;
    camera.left=-left;camera.right=w-left;camera.top=base;camera.bottom=base-h;
    camera.position.set(b*c,s,a*c).multiplyScalar(2000);camera.lookAt(0,0,0);camera.updateProjectionMatrix();
    fill.material.color.set(m.loss?blue:mint);edge.material.color.copy(fill.material.color);
    const area=fill.geometry.attributes.position,line=edge.geometry.attributes.position;
    curve.forEach(([x,y],i)=>{
      area.setXYZ(2*i,x,0,0);area.setXYZ(2*i+1,x,y,0);
      const lo=curve[Math.max(0,i-1)],hi=curve[Math.min(N,i+1)];
      const dx=hi[0]-lo[0],dy=hi[1]-lo[1],scale=1.65/Math.hypot(dx,dy);
      line.setXYZ(2*i,x+dy*scale,y-dx*scale,0);line.setXYZ(2*i+1,x-dy*scale,y+dx*scale,0);
    });
    area.needsUpdate=line.needsUpdate=true;
    posts.forEach(({bar,square,ball},j)=>{
      const d=marks[j];bar.visible=square.visible=ball.visible=!!d;
      if(!d)return;
      const {x,y,yhat,side,color}=d;
      ball.position.set(x,y,0);ball.scale.setScalar(m.loss?6:j===m.selected?6:5);
      bar.visible=side>.01;bar.scale.set(2.5,side,2.5);
      bar.material.color.set(color);bar.position.set(x,(y+yhat)/2,0);
      square.visible=m.squares&&side>.01;
      square.material.color.set(color);square.scale.set(side,side,1);
      square.position.set(x,(y+yhat)/2,side/2);
    });
    renderer.render(scene,camera)
  }
  function geometry(m){
    const w=host.clientWidth,h=host.clientHeight,small=w<535;
    const left=small?43:55,right=small?22:38,top=small?126:94,base=h-78;
    const width=w-left-right,height=base-top;
    const lo=m.loss?(m.zoom ? .499 : .2):0, hi=m.loss?(m.zoom ? .501 : .8):200;
    const ymin=m.zoom?4.999:0, ymax=m.loss?(m.zoom?5.011:640):40;
    const yaw=m.squares?-Math.min(angle,Math.asin(Math.min(1,.5*width/height))):0;
    const a=Math.cos(yaw),b=Math.sin(yaw),sx=width/a;
    const s=m.squares?Math.min(.18,.2*height/Math.max(1,-sx*b)):0,c=Math.sqrt(1-s*s);
    const sy=(height+sx*b*s)/c;
    const X=t=>(t-lo)*sx/(hi-lo), Y=v=>(v-ymin)*sy/(ymax-ymin);
    const project=(x,y,z=0)=>[left+a*x-b*z,base+s*(b*x+a*z)-c*y];
    const point=(t,v)=>project(X(t),Y(v));
    const curve=Array.from({length:N+1},(_,i)=>{
      const t=lo+(hi-lo)*i/N;
      return [X(t),Y(m.loss?HarborModel.loss(t):m.r*HarborModel.capacityTerm(t))]
    });
    const marks=m.loss?[{x:X(m.r),y:Y(m.sse),yhat:0,side:Y(m.sse),color:mint}]:
      m.points.map(d=>({x:X(d.stock),y:Y(d.observed),yhat:Y(d.predicted),
        side:Math.abs(Y(d.observed)-Y(d.predicted)),color:signColor(d.residual)}));
    const peak=m.loss?point(m.r,m.sse):point(100,50*m.r);
    const handle=m.loss?peak:[peak[0]+(small?21:27),peak[1]+(m.r>.52?-15:15)];
    return {w,h,small,left,right,top,base,width,lo,hi,ymin,ymax,a,b,c,s,sy,project,point,curve,marks,peak,handle}
  }
  function labels(m,l){
    const {w,h,small,left,right,top,base,lo,hi,ymin,ymax,project,point,curve,marks,peak,handle}=l;
    let html='';
    const stroke=(p,q,c,width=1,dash='')=>{
      html+=`<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${c}" stroke-width="${width}" stroke-dasharray="${dash}"/>`
    };
    const label=(x,y,t,c=dim,anchor='middle')=>{
      html+=`<text x="${x}" y="${y}" fill="${c}" text-anchor="${anchor}">${t}</text>`
    };
    const dot=([x,y],r,c,border,width=1.6)=>{
      html+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${border}" stroke-width="${width}"/>`
    };
    const tag=(x,y,t,color,len)=>{
      x=clamp(x,len/2+5,w-5-len/2);
      html+=`<rect x="${x-len/2}" y="${y-12}" width="${len}" height="23" rx="6" fill="#081b2a" stroke="${color}" stroke-opacity=".62"/>`;
      label(x,y+4,t,color)
    };
    const grid='#8cc7ef33',axis='#698aa6';
    const xticks=m.loss?(m.zoom?(small?2:4):6):10;
    for(let i=0;i<=xticks;i++){
      const v=lo+i*(hi-lo)/xticks,p=point(v,ymin);
      stroke(p,point(v,ymax),i?grid:axis);
      if(!m.loss&&i%2===1)continue;
      if(m.loss&&Math.abs(p[0]-peak[0])<(m.zoom?53:40))continue;
      label(p[0],p[1]+21,fmt(v))
    }
    for(let i=0;i<=4;i++){
      const v=ymin+i*(ymax-ymin)/4,p=point(lo,v);
      stroke(p,point(hi,v),i?grid:axis);
      label(left-8,p[1]+4,fmt(v),dim,'end')
    }
    label(left-6,top-16,m.loss?'残差平方和 S（吨²）':'一年净增量 G（吨）',dim,'start');
    label(w-right+4,h-34,m.loss?'增长系数 r':'年初鱼量 B（吨）',dim,'end');
    if(!renderer){
      const path=curve.map(([x,y])=>project(x,y).join(',')).join(' ');
      html+=`<polyline points="${path}" fill="none" stroke="${m.loss?blue:mint}" stroke-width="3"/>`
    }
    if(m.loss){
      const [x,y]=point(m.bestRate,m.minimum);
      stroke([x,top],[x,y],amber,1.4,'4 5');
      dot([x,y],10,'none',amber,2);
      const showY=top+(Math.abs(x-peak[0])<75?30:12);
      tag(x,showY,m.reveal?'谷底 ≈ '+m.bestRate.toFixed(5):'谷底',amber,m.reveal?116:56);
      stroke([peak[0],base],peak,mint,2);
      tag(peak[0],base+19,m.r.toFixed(4),mint,62);
      if(m.zoom){
        const ref=point(.5,HarborModel.loss(.5));
        dot(ref,4,'#142139',blue);
        stroke([ref[0]-5,ref[1]-5],[ref[0]-22,ref[1]-29],blue);
        label(ref[0]-24,ref[1]-32,'r = 0.5',blue,'end')
      }
    }else{
      marks.forEach(({x,y,yhat,side,color},i)=>{
        const obs=project(x,y),pred=project(x,yhat);
        if(m.squares){
          const shape=[obs,project(x,y,side),project(x,yhat,side),pred];
          html+=`<polygon points="${shape.join(' ')}" fill="${renderer?'none':color}" fill-opacity=".3" stroke="${color}" stroke-width="1.3"/>`
        }
        if(!renderer)stroke(obs,pred,color,4);
        dot(pred,4,'#071b2c',mint);
        dot(obs,5,renderer?'none':light,light,1.8);
        if(i===m.selected)dot(obs,10,'none',color,2);
        if(!small||i===m.selected){
          // Above the observation on a low fit, below it on a high fit.
          // Keep the cross-section label clear of the peak's drag affordance.
          const below=pred[1]<obs[1];
          if(i===m.selected)tag(obs[0],obs[1]+(below?25:-25),`${m.points[i].stock}, ${m.points[i].observed}`,light,68);
          else label(obs[0],obs[1]+(below?20:-15),m.points[i].observed,light);
        }
      });
      stroke(peak,handle,mint,1.6);
    }
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=html;
    knob.style.left=handle[0]+'px';knob.style.top=handle[1]+'px';
    knob.setAttribute('aria-valuenow',m.r);
    knob.setAttribute('aria-valuetext',`增长系数 ${m.r.toFixed(4)}，残差平方和 ${fmt(m.sse)} 吨平方`);
    host.classList.toggle('loss',m.loss);host.classList.toggle('squares',m.squares);
  }
  function draw(m,r){
    if(!host.clientWidth||!host.clientHeight)return;
    model=m;renderer=r;layout=geometry(m);
    if(renderer){draw3d??=setup(window.THREE);paint(m,layout)}
    labels(m,layout)
  }
  function setRate(v){
    const r=clamp(Math.round(v*10000)/10000,.2,.8);
    if(r!==model.r)change(r)
  }
  function slide(e){
    if(drag.mode==='turn'){
      angle=clamp(drag.angle+(e.clientX-drag.x)*.004,.22,1.04);
      draw(model,renderer)
    }else if(model.loss){
      const {left,width,lo,hi}=layout;
      const x=e.clientX-host.getBoundingClientRect().left;
      setRate(lo+clamp((x-left)/width,0,1)*(hi-lo))
    }else{
      setRate(drag.r-(e.clientY-drag.y)*40/(layout.sy*layout.c*50))
    }
  }
  host.onpointerdown=e=>{
    if(!layout||e.button!==0||!e.isPrimary)return;
    const rect=host.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    const distance=([a,b])=>Math.hypot(x-a,y-b);
    let mode='rate';
    if(!model.loss&&distance(layout.handle)>16){
      const hit=layout.marks.findIndex(d=>distance(layout.project(d.x,d.y))<14);
      if(hit>=0)pick(hit);
      if(model.squares&&hit<0&&distance(layout.peak)>22)mode='turn';
    }
    host.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,r:model.r,angle,mode,id:e.pointerId};
    if(model.loss)slide(e)
  };
  host.onpointermove=e=>{if(drag&&e.pointerId===drag.id)slide(e)};
  host.onpointercancel=host.onlostpointercapture=host.onpointerup=()=>{drag=null};
  knob.onkeydown=e=>{
    const r=model.r;
    const keys={Home:.2,End:.8,ArrowUp:r+.0001,ArrowDown:r-.0001,ArrowLeft:r-.0001,ArrowRight:r+.0001,
      PageUp:r+.01,PageDown:r-.01};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();setRate(keys[e.key])}
  };
  return {draw,reset(){angle=.68;drag=null}}
};
