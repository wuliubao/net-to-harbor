/* The DOM markers, SVG sailing line and orthographic islands all use
   the same positions in CSS pixels. No WebGL is needed to select a port. */
window.createAtlasArt=function(host,coast){
  'use strict';
  const rows=[[0,1],[2,3,4],[5,6,7],[8,9],[10,11],[12,13],[14,15]];
  const positions=[
    [.10,.27], [.478,.667,.863], [.889,.707,.532], [.307,.13],
    [.084,.235], [.424,.578], [.762,.913]
  ];
  const buttons=host.querySelectorAll('.atlasPort');
  let selected=3,paint,flat=false;
  function board(){
    const w=host.clientWidth,h=host.clientHeight,slim=w<605;
    const dy=h/(slim?7:3),ports=[];
    const isles=rows.map((ids,j)=>{
      const line=slim?j:j<2?0:j<4?1:2,top=line*dy;
      const radius=slim?Math.min(63,w*.142):Math.min(w*(j<4?.14:.123),dy*.58);
      const start=slim?radius*2+6:0;
      const points=ids.map((id,k)=>{
        const x=slim?start+(w-start)*(k+.5)/ids.length:w*positions[j][k];
        const y=slim?top+dy*.39:top+dy*(.692+.037*Math.sin(2.1*id+.8));
        return ports[id]={x,y}
      });
      const x=slim?radius+1:(points[0].x+points.at(-1).x)/2;
      const y=top+dy*(slim?.58:.425)+[0,-2,0,-3,-2,1,-2][j];
      return {x,y,radius,ids}
    });
    return {w,h,ports,isles,slim}
  }
  function paperIsland(j){
    const hut='<path fill="#ffd997" d="M-31-14H4V9h-35z"/><path fill="#ff7851" d="M-39-14l26-17 25 17z"/><path fill="#153b50" d="M-19-5h10V9h-10z"/>';
    const sail='<path d="M-30 3H30l-9 10h-39Z" fill="#ff995a"/><path d="M-3-41V0h-27Z" fill="#fff6d5"/><path d="M2-33V0h25Z" fill="#67deed"/>';
    const motifs=[hut,'<circle cy="-24" r="19" fill="#c5edff"/><path d="M-22-21h44V4h-44z" fill="#3383aa"/><path d="M-14-15h28v8h-28z" fill="#173c53"/>',
      '<path d="M-54 8l33-45L11 8M-12 8l36-56L60 8" fill="#7896a0"/><path d="M8-23l16-25 14 22-15-4z" fill="white"/>',
      '<path d="M0 6v-48M-29-36h66L0-44zM29-35v19" stroke="#ffb653" stroke-width="5" fill="none"/><path fill="#f17258" d="M17-15h22V1H17z"/>',
      sail,'<path d="M-47-24Q-12-50 24-24Q-12 0-47-24L-62-37v26Z" fill="#aceafa"/><path d="M52 1Q27-19 1 1Q27 21 52 1L65 10V-8Z" fill="#ffb661"/>',
      '<path fill="#ffefd4" d="M-13 8l6-58H7L13 8Z"/><path d="M-10-13h20M-9-31H9M-10-48h20" stroke="#fc674f" stroke-width="9"/>'];
    return '<ellipse rx="81" ry="23" fill="#448779"/><ellipse cy="-4" rx="76" ry="20" fill="#70b894"/>'+motifs[j]
  }
  function layout(id){
    selected=id;
    const {w,h,ports,isles,slim}=board();
    if(!w||!h)return;
    const group=HarborAtlas.entries[id].group;
    let svg='';
    for(let i=0;i<70;i++){
      const x=(i*173.3+38+Math.sin(i*4.1)*59+w)%w,y=(i*71.7+13)%h;
      svg+=`<path d="M${x} ${y}q4 3 8 0t8 0" fill="none" stroke="#72c9dd" opacity=".${i%3+1}"/>`
    }
    const line=(d,color,width,dashes='')=>`<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dashes}" stroke-linecap="round" fill="none"/>`;
    isles.forEach(({x,y,radius,ids},j)=>{
      const active=ids.includes(id);
      svg+=`<g transform="translate(${x} ${y}) scale(${radius/100})">`;
      for(const [r,alpha] of [[115,.3],[103,.65],[95,.9]]){
        svg+=`<ellipse rx="${r}" ry="${r*.32}" fill="${active?'#098479':'#126180'}" stroke="${active?'#6ff5cb':'#398baa'}" opacity="${alpha}" stroke-width="${r===95?1.8:1}"/>`
      }
      if(flat)svg+=paperIsland(j);
      svg+='</g>'
    });
    ports.forEach(({x,y},i)=>{
      buttons[i].style.left=x+'px';buttons[i].style.top=y+'px';
      if(!i)return;
      const a=ports[i-1],turn=Math.abs(y-a.y)>55;
      if(turn&&slim)return;
      const side=x>w/2?w-7:7;
      const d=turn?`M${a.x} ${a.y} C${side} ${a.y} ${side} ${a.y} ${side} ${(a.y+y)/2} S${side} ${y} ${x} ${y}`:
        `M${a.x} ${a.y} Q${(x+a.x)/2} ${(y+a.y)/2-10} ${x} ${y}`;
      const related=[i-1,i].every(n=>HarborAtlas.entries[n].group===group);
      svg+=line(d,related?'#59edc3':'#79b5cf',related?2:1.6,related?'':'4 6');
      if(!turn){
        const cx=(x+a.x)/2,cy=(y+a.y)/2-5,dir=x>a.x?1:-1;
        svg+=`<path d="M${cx-dir*3} ${cy-4}l${dir*6} 4L${cx-dir*3} ${cy+4}" stroke="${related?'#66eac6':'#92c7db'}" stroke-width="1.8" fill="#11344c"/>`
      }
    });
    coast.setAttribute('viewBox',`0 0 ${w} ${h}`);coast.innerHTML=svg
  }
  function draw(_,renderer,kit){
    if(!host.clientWidth)return;
    flat=!renderer;
    layout(selected);
    if(renderer){
      paint??=build(THREE,kit);
      paint(renderer,board())
    }
  }
  function build(T,kit){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,2000);
    camera.position.z=900;
    scene.add(new T.HemisphereLight(0xf3feff,0x97c6ec,.82));
    const sun=new T.DirectionalLight(0xfff1ce,.75);
    sun.position.set(-5,10,6);scene.add(sun);
    const mats=new Map(),cube=new T.BoxGeometry(),stone=new T.IcosahedronGeometry(1);
    function place(parent,obj,x=0,y=0,z=0){
      parent.add(obj);obj.position.set(x,y,z);return obj
    }
    function mesh(parent,geo,c,x,y,z){
      if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c,flatShading:true,side:T.DoubleSide}));
      return place(parent,new T.Mesh(geo,mats.get(c)),x,y,z)
    }
    function box(g,c,x,y,z,w,h,d){
      const b=mesh(g,cube,c,x,y,z);b.scale.set(w,h,d);return b
    }
    const round=(g,c,x,y,z,top,base,h,n=10)=>mesh(g,new T.CylinderGeometry(top,base,h,n),c,x,y,z);
    const group=(p,...pos)=>place(p,new T.Group(),...pos);
    function clone(p,original,x,y,z,size,turn=0){
      const o=place(p,original.clone(),x,y,z);o.rotation.y=turn;o.scale.setScalar(size);return o
    }
    const ink=0x204764,cream=0xffedcb,red=0xed623a,gold=0xffb832,blue=0x44bfe0;
    function pine(g,x,z,h){
      round(g,0x785539,x,.45,z,.075,.09,.9,6);
      for(let i=0;i<3;i++){
        const radius=h*(.37-i*.075);
        round(g,[0x0d7867,0x189b78,0x65cf91][i],x,.38+h*(.33+i*.225),z,0,radius,h*.65,6)
      }
    }
    function land(p,k){
      const g=group(p);g.rotation.y=k%2?.23:-.21;
      const base=group(g);
      base.scale.z=.62;
      round(base,0x427a86,0,.06,0,3.3,3.78,.54,11);
      round(base,0xdcb784,0,.34,0,3.24,3.42,.18,11);
      round(base,k===3?0x82969b:0x82c581,0,.45,0,3.08,3.18,.09,11);
      for(let i=0;i<16;i++){
        const t=i*2.4+k,size=.19+.17*Math.cos(i*11)**2;
        const b=mesh(g,stone,[0x58969c,0x557d8d,0x8aa3ae][i%3],3.58*Math.cos(t),.03,2.2*Math.sin(t));
        b.scale.set(size*1.5,size,size)
      }
      return group(g,0,.5,0)
    }
    const scenes=rows.map(()=>{const p=group(scene);p.rotation.x=.42;return p});
    // Fishing village, survey station and the weather ridge.
    const village=land(scenes[0],0);
    clone(village,kit.house,-.85,0,-.15,1.85,-.35);
    clone(village,kit.house,.67,0,-.48,1.15,-.35);
    pine(village,-2.1,-.55,1.16);pine(village,1.7,-.18,1.62);
    box(village,0xe4a166,-.5,-.24,1.65,2.6,.2,.75);
    clone(village,kit.boat,1.14,-.4,2.24,.85,.2);
    const lab=land(scenes[1],1);
    round(lab,cream,-.36,.61,0,1.12,1.15,1.22,14);
    round(lab,ink,-.36,1.27,0,1.17,1.17,.14,14);
    mesh(lab,new T.SphereGeometry(1.06,12,5,0,Math.PI*2,0,Math.PI/2),blue,-.36,1.33,0);
    box(lab,ink,-.36,1.88,.4,.28,.98,1.36).rotation.x=-.47;
    for(let i=0;i<7;i++){
      const t=i*.49;
      box(lab,ink,1.11*Math.cos(t)-.36,.69,1.11*Math.sin(t),.27,.43,.13).rotation.y=Math.PI/2-t
    }
    clone(lab,kit.house,1.65,0,0,1.27,.4);
    pine(lab,-1.91,-.41,1.5);pine(lab,-2.31,.37,.85);
    const ridge=land(scenes[2],2);
    for(const [x,y,z] of [[-1.23,2.6,-.45],[.23,1.65,-.35]]){
      round(ridge,0x62889a,x,y*.31,z,.54,1.45,y*.62,6);
      round(ridge,0xd8f6fe,x,y*.81,z,0,.55,y*.38,6)
    }
    pine(ridge,-1.32,.78,1.13);pine(ridge,-.38,1.15,.8);
    const wind=group(ridge,1.6,0,.3);
    round(wind,cream,0,1.1,0,.07,.145,2.2,8);
    for(let i=0;i<3;i++){
      const blade=group(wind,0,2.18,.21);blade.rotation.z=i*Math.PI*2/3+.3;
      box(blade,cream,0,.72,0,.14,1.38,.1);
      box(blade,red,0,1.31,0,.15,.19,.12)
    }
    round(wind,red,0,2.18,.22,.18,.18,.28).rotation.x=Math.PI/2;
    // Container wharf and two competing boats.
    const dock=land(scenes[3],3);
    box(dock,ink,.18,0,1.48,5.45,.4,.66);
    for(const [x,y,c] of [[-1.8,.3,blue],[-.42,.3,red],[-1.8,.89,gold],[1.19,.31,0x2ebd9e]]){
      box(dock,c,x,y,.87,1.28,.56,.8);
      for(let i=-2;i<=2;i++)box(dock,ink,x+i*.21,y,1.28,.03,.49,.04)
    }
    const crane=group(dock,.62,0,-.45);
    for(const x of [-.27,.27])box(crane,gold,x,1.34,0,.14,2.7,.3);
    for(let i=0;i<4;i++)box(crane,gold,0,.4+i*.62,.12,.1,.8,.14).rotation.z=i%2?.72:-.72;
    box(crane,gold,.53,2.68,0,4.22,.22,.28);
    box(crane,ink,-1.22,2.45,0,.7,.36,.4);
    box(crane,ink,2.28,2.02,0,.044,1.29,.06);
    box(crane,red,2.28,1.24,0,.78,.44,.46);
    box(crane,gold,1,3.1,0,2.5,.08,.1).rotation.z=-.33;
    box(crane,gold,-.63,3.1,0,1.51,.08,.1).rotation.z=.53;
    const fleet=scenes[4];
    clone(fleet,kit.boat,-1.38,0,.77,1.25,-.3);
    const other=clone(fleet,kit.boat,1.43,.11,-.83,1.06,Math.PI+.4);
    other.traverse(o=>{
      if(o.isMesh&&o.material.color&&o.material.color.r>.7&&o.material.color.g<.6)o.material=mats.get(blue)
    });
    for(const [x,z] of [[2,1.2],[-2.8,-1.28]]){
      round(fleet,gold,x,.16,z,.19,.28,.26);round(fleet,cream,x,.52,z,.045,.08,.68);
      box(fleet,red,x+.12,.82,z,.29,.19,.07)
    }
    // Scaled populations over a reef and the lighthouse from layer zero.
    const reef=scenes[5];
    for(let i=0;i<9;i++){
      const b=mesh(reef,stone,i%2?0x349ca5:0x52839a,2.45*Math.cos(i*1.5),.01,1.26*Math.sin(i*1.5));
      b.scale.set(.8,.47,.55)
    }
    for(const [x,y,z,size,c] of [[-.64,1.45,-.58,5.3,0x58cdf0],[1.18,.72,1.22,3.47,0xffb747]]){
      const fish=group(reef,x,y,z);fish.scale.setScalar(size);fish.rotation.z=.12;
      fish.rotation.y=size>4?-.22:Math.PI+.18;
      mesh(fish,kit.body,c,0,0,0);mesh(fish,kit.tail,c,-.33,0,0);
      for(const side of [-1,1])mesh(fish,kit.eye,ink,.334,.028,side*.088).scale.setScalar(.039)
    }
    clone(scenes[6],kit.land,0,0,-.26,1.38,.31);
    clone(scenes[6],kit.boat,-2.02,.13,1.54,.7,-.48);
    return (renderer,{w,h,isles,slim})=>{
      camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      scenes.forEach((o,j)=>{
        const {x,y,radius}=isles[j];
        o.position.set(x,h-y,0);
        o.scale.setScalar(Math.min(radius/4,(slim?13:h/31)*(j===6?.79:1)))
      });
      renderer.render(scene,camera)
    }
  }
  return {layout,draw}
};
