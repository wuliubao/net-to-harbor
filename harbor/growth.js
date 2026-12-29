/* One coordinate system for the WebGL graph, its accessible sampling
   control and the SVG fallback. Stock is always measured along x. */
window.createGrowthPlot=function(host,onStock){
  'use strict';
  const svg=host.querySelector('svg'), knob=host.querySelector('[role="slider"]');
  const palette=['#ffb46d','#b49aff','#51edc2'], lanes=[0,-.5,.5];
  const rows=Array.from({length:201},(_,B)=>HarborModel.growth(B).values);
  const modelNames=['固定','等比例','有容量上限'];
  let gpu,layout,current,renderer,split=false,turn=-.41,pitch=.32,drag;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const num=n=>String(+n.toFixed(4));

  function createScene(T){
    const root=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,4000);
    const chart=new T.Group();root.add(chart);
    const transparent=(color,opacity)=>new T.MeshBasicMaterial({
      color,opacity,transparent:true,side:T.DoubleSide,depthWrite:false
    });
    const grid=[];
    function segment(a,b){grid.push(...a,...b)}
    // In local coordinates x is 0..10, y is 0..4 and depth is −0.5..0.5.
    for(let i=0;i<=10;i++)segment([i,0,-.56],[i,4,-.56]);
    for(let j=0;j<=4;j++)segment([0,j,-.56],[10,j,-.56]);
    function lines(points,opacity){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      const o=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x99cafa,opacity,transparent:true,depthWrite:false}));
      chart.add(o);o.renderOrder=-5;return o
    }
    const backplane=lines(grid,.17);
    grid.length=0;
    for(let j=0;j<=10;j++)segment([j,0,-.56],[j,0,.56]);
    for(let j=-2;j<=2;j++)segment([0,0,j/4],[10,0,j/4]);
    for(let j=0;j<=4;j++)segment([0,j,-.56],[0,j,.56]);
    const floor=lines(grid,.27);
    const ball=new T.SphereGeometry(1,20,14);
    const tracks=palette.map((color,i)=>{
      const path=new T.CatmullRomCurve3(rows.map((r,k)=>new T.Vector3(k/20,r[i]/15,0)));
      const rail=new T.Mesh(new T.TubeGeometry(path,200,.021,8,false),new T.MeshBasicMaterial({color}));
      chart.add(rail);
      const pos=[],rgb=[],indices=[];
      const shade=new T.Color(color);
      for(let k=0;k<rows.length;k++){
        pos.push(k/20,0,0,k/20,rows[k][i]/15,0);
        rgb.push(.035,.105,.18,...shade.toArray());
        const j=k*2;
        if(k)indices.push(j-2,j-1,j,j-1,j+1,j);
      }
      const surface=new T.BufferGeometry();
      surface.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      surface.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      surface.setIndex(indices);
      const fill=new T.Mesh(surface,new T.MeshBasicMaterial({
        side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false,opacity:.2
      }));
      chart.add(fill);
      const bead=new T.Mesh(ball,new T.MeshPhongMaterial({color,emissive:color,emissiveIntensity:.32,shininess:40}));
      root.add(bead);
      const stem=new T.Mesh(new T.CylinderGeometry(1,1,1,8),transparent(color,.85));
      root.add(stem);
      return {rail,fill,bead,stem}
    });
    const sheet=new T.Mesh(new T.PlaneGeometry(1,1),transparent('#9bdfff',.10));
    sheet.rotation.y=Math.PI/2;root.add(sheet);
    root.add(new T.AmbientLight(0xffffff,.68));
    const light=new T.DirectionalLight(0xfffaff,.83);light.position.set(2,6,6);root.add(light);
    return function draw(m,l){
      const {w,h,cx,cy,sw,sh,depth,yaw,elev}=l;
      // The camera is offset so the complete plot stays inside the padded viewport.
      camera.left=-cx;camera.right=w-cx;camera.top=cy;camera.bottom=cy-h;
      camera.position.set(Math.sin(yaw)*Math.cos(elev),Math.sin(elev),Math.cos(yaw)*Math.cos(elev)).multiplyScalar(1600);
      camera.lookAt(0,0,0);camera.updateProjectionMatrix();
      chart.position.set(-sw/2,-sh/2,0);chart.scale.set(sw/10,sh/4,1);
      floor.visible=split;floor.scale.z=depth;
      // Only the backplane grid is behind the ribbons. The floor has its own depth.
      backplane.scale.z=depth;
      const x=(m.stock/200-.5)*sw;
      sheet.visible=split;sheet.scale.set(depth*1.09,sh,1);sheet.position.set(x,0,0);
      tracks.forEach(({rail,fill,bead,stem},i)=>{
        const z=lanes[i]*depth,y=m.values[i]*sh/60;
        rail.position.z=fill.position.z=z;fill.material.opacity=split?.45:.18;
        // Only the separated view needs depth: equal screen heights must
        // coincide in the front view even when the response curves cross.
        bead.position.set(x,y-sh/2,z);bead.scale.setScalar(w<520?4.7:6.2);
        stem.position.set(x,(y-sh)/2,z);stem.scale.set(1.15,y,1.15);stem.visible=split&&y>0;
      });
      renderer.render(root,camera)
    }
  }

  function dimensions(){
    const w=host.clientWidth,h=host.clientHeight,mobile=w<530;
    const left=mobile?33:50,right=mobile?20:39,top=mobile?90:94,base=h-(mobile?83:88);
    const width=w-left-right,height=base-top;
    const yaw=split?turn:0;
    const a=Math.cos(yaw),b=Math.sin(yaw);
    const depth=split?Math.min(height*.82,width*.42):0;
    const sw=(width-depth*Math.abs(b)*1.12)/a;
    // Keep enough space for the y axis even in a very wide viewport.
    const s=split?Math.min(Math.sin(pitch),height*.46/(sw*Math.abs(b)+depth*1.12*a)):0;
    const elev=Math.asin(s),c=Math.cos(elev);
    const sh=(height-s*(sw*Math.abs(b)+depth*1.12*a))/c;
    const cx=left+width/2,cy=top+height/2;
    function point(stock,value,lane=0){
      const x=(stock/200-.5)*sw,y=(value/60-.5)*sh,z=lane*depth;
      return [cx+x*a-z*b,cy-y*c+s*(b*x+a*z)];
    }
    return {w,h,mobile,top,left,right,base,sw,sh,cx,cy,depth,yaw,elev,point}
  }

  function labels(m,l){
    const {w,h,left,right,mobile,top,base,point}=l,ink='#a9c8dc',axis='#608aa4',light='#edfaff';
    const front=split?.5:0,back=split?-.56:0;
    let html='';
    const line=(a,b,color,stroke=1,dash='')=>{
      html+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${color}" stroke-width="${stroke}" stroke-dasharray="${dash}"/>`;
    };
    const label=([x,y],t,c=ink,anchor='middle')=>{
      html+=`<text x="${x}" y="${y}" fill="${c}" text-anchor="${anchor}">${t}</text>`
    };
    const dot=([x,y],r,fill,c,stroke=1.6)=>{
      html+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${c}" stroke-width="${stroke}"/>`
    };
    const tag=([x,y],text,color,wide)=>{
      html+=`<rect x="${x-wide/2}" y="${y-12}" width="${wide}" height="23" rx="6" fill="#081b2a" stroke="${color}" stroke-opacity=".55"/>`;
      label([x,y+4],text,color)
    };
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    if(!renderer){
      for(let k=0;k<=200;k+=20)line(point(k,0),point(k,60),'#294863');
      for(let k=0;k<=60;k+=15)line(point(0,k),point(200,k),'#294863');
      palette.forEach((c,i)=>{
        const d=rows.map((r,k)=>point(k,r[i]).join(',')).join(' ');
        html+=`<polyline points="${d}" fill="none" stroke="${c}" stroke-width="2.8"/>`
      })
    }
    const start=point(0,0,front),end=point(200,0,front);
    line(start,end,axis);line(point(0,0,back),point(0,60,back),axis);
    label([left-8,top-16],'净增量 G（吨/年）',ink,'start');
    label([w-right+4,h-(mobile?35:38)],'年初鱼量 B（吨）',ink,'end');
    if(w<520&&split)label([w-15,top-16],'拖空白处旋转',ink,'end');
    for(let v=0;v<=60;v+=15){
      const [x,y]=point(0,v,back);label([x-(v===0?15:9),y+4],v,ink,'end')
    }
    const handle=point(m.stock,0,front);
    for(let v=0;v<=200;v+=40){
      const [x,y]=point(v,0,front);
      if(Math.abs(handle[0]-x)>30)label([x,y+22],v)
    }
    if(!split){
      line(point(m.stock,0),point(m.stock,60),'#e5f5ffbd',1.5,'5 4');
      const anchor=point(80,24);
      dot(anchor,9,'#0a253c',light,2);
      dot(anchor,3,light,light);
      if(!mobile||m.stock===80){
        const t=[anchor[0]+(mobile?-15:-37),anchor[1]-(mobile?36:45)];
        line([anchor[0]-3,anchor[1]-9],[t[0],t[1]+10],light);
        tag(t,'观测 80, 24',light,99);
      }
      // Concentric coloured rings preserve coincident readings.
      const seen=new Set();
      m.values.forEach((v,i)=>{
        const same=m.values.reduce((ids,x,j)=>x===v?[...ids,j]:ids,[]);
        if(seen.has(v))return;seen.add(v);
        same.forEach((j,k)=>dot(point(m.stock,v),5+(same.length-k-1)*3,k===same.length-1?palette[j]:'#081622',palette[j],2));
      });
    }else{
      line(point(m.stock,0,-.5),handle,light,1.1,'3 4');
      for(let i=0;i<3;i++){
        const v=m.values[i],a=point(m.stock,v,lanes[i]);
        dot(a,7,'none',palette[i],1.3);
      }
    }
    tag([handle[0],handle[1]+20],m.stock,light,36);
    knob.classList.toggle('zero',m.stock===0||m.stock===200);
    svg.innerHTML=html;
    knob.style.left=handle[0]+'px';knob.style.top=handle[1]+'px';
    knob.setAttribute('aria-valuenow',m.stock);
    knob.setAttribute('aria-valuetext',m.stock+' 吨。'+m.values.map((v,i)=>modelNames[i]+'净增 '+num(v)+' 吨').join('。'));
    layout={...l,start,end,hx:handle[0]};
  }
  function draw(m,r){
    current=m;renderer=r;
    if(!renderer)split=false;
    const l=dimensions();
    if(l.h<=0||l.w<=0)return;
    if(renderer){gpu??=createScene(window.THREE);gpu(m,l)}
    labels(m,l)
  }
  function sampleAt(x){
    const {start,end}=layout;
    const B=clamp(Math.round(200*(x-start[0])/(end[0]-start[0])),0,200);
    if(B!==current.stock)onStock(B)
  }
  host.onpointerdown=e=>{
    if(!layout||e.button!==0||!e.isPrimary)return;
    const x=e.clientX-host.getBoundingClientRect().left;
    host.setPointerCapture(e.pointerId);
    const rotate=split&&Math.abs(x-layout.hx)>19;
    drag={rotate,x:e.clientX,y:e.clientY,turn,pitch,id:e.pointerId};
    if(!rotate&&Math.abs(x-layout.hx)>8)sampleAt(x)
  };
  host.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.rotate){sampleAt(e.clientX-host.getBoundingClientRect().left);return}
    turn=clamp(drag.turn+(e.clientX-drag.x)*.003,-.65,.65);
    pitch=clamp(drag.pitch+(e.clientY-drag.y)*.003,.08,.49);
    draw(current,renderer)
  };
  host.onlostpointercapture=host.onpointercancel=host.onpointerup=()=>{drag=null};
  knob.onkeydown=e=>{
    const B=current.stock;
    const keys={Home:0,End:200,ArrowLeft:B-1,ArrowRight:B+1,ArrowUp:B+1,ArrowDown:B-1,PageUp:B+10,PageDown:B-10};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();onStock(clamp(keys[e.key],0,200))}
  };
  return {draw,colors:palette,view(separate){split=separate;turn=-.41;pitch=.32;drag=null;
    host.classList.toggle('separate',split)
  }}
};
