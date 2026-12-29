/* One orthographic scene, two scales. x is length, y is height.
   All surfaces, structures and fish are built in world space. */
window.harborScene = function (el) {
  'use strict';
  const T=THREE,V=T.Vector3,TAU=Math.PI*2;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-9,9,5,-5,.1,150);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(1.8,devicePixelRatio||1));
  el.replaceChildren(renderer.domElement);
  const orbit=new T.OrbitControls(camera,renderer.domElement);
  orbit.enablePan=false;orbit.rotateSpeed=.58;orbit.minZoom=.66;orbit.maxZoom=3;orbit.zoomSpeed=.8;
  let seed=148;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colors=new Map();
  function mat(c){
    if(typeof c!=='number')return c;
    if(!colors.has(c))colors.set(c,window.MV?MV.mat(c):new T.MeshLambertMaterial({color:c}));
    return colors.get(c)
  }
  const basic=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide});
  const put=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o};
  const group=(p,x,y,z)=>put(p,new T.Group(),x,y,z);
  const mesh=(p,g,c,x,y,z)=>put(p,new T.Mesh(g,mat(c)),x,y,z);
  const boxGeo=new T.BoxGeometry(1,1,1);
  function box(p,c,x,y,z,w,h,d){
    const b=window.MV?put(p,MV.boxMesh(w,h,d,mat(c),x,y,z),x,y,z):mesh(p,boxGeo,c,x,y,z);
    b.scale.set(w,h,d);return b
  }
  const cyl=(p,c,x,y,z,rt,rb,h,n=12)=>mesh(p,new T.CylinderGeometry(rt,rb,h,n),c,x,y,z);
  const globe=new T.IcosahedronGeometry(1,0);
  function rock(p,c,x,y,z,w,h,d){
    let a=mesh(p,globe,c,x,y,z);a.scale.set(w,h,d);a.rotation.y=rand()*6;return a
  }
  function line(p,color,pts,opacity=1){
    const g=new T.BufferGeometry().setFromPoints(pts.map(x=>new V(...x)));
    const o=new T.Line(g,new T.LineBasicMaterial({color,transparent:true,opacity}));
    o.userData.wire=false;return put(p,o)
  }
  function ring(p,x,y,z,r,c,op=.6){
    const b=mesh(p,new T.RingGeometry(r-.018,r,64),basic(c,op),x,y,z);
    b.rotation.x=-Math.PI/2;b.userData.wire=false;b.renderOrder=4;return b
  }
  function custom(pts,colors,idx){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    if(idx)g.setIndex(idx);g.computeVertexNormals();return g
  }
  function fin(p,c,coords){
    let tri=[];for(let k=1;k<coords.length-1;k++)tri.push(0,k,k+1);
    const m=mat(c);m.side=T.DoubleSide;
    return mesh(p,custom(coords.flat(),null,tri),m)
  }
  const bay=group(scene),lab=group(scene);
  scene.add(new T.HemisphereLight(0xe1faff,0x89aacc,.61));
  put(scene,new T.DirectionalLight(0xfff2db,.86),-5,9,6);
  put(scene,new T.DirectionalLight(0x75d6ff,.48),6,4,-6);
  const lights=group(scene);lights.userData.wire=false;
  const stars=window.NV&&NV.starsFor(lights,[],{count:1250,seed:54,opacity:.68,k:.63});
  let wire=null;
  if(window.Wireframe&&renderer.capabilities.isWebGL2){
    try{wire=new Wireframe(T,renderer,{mode:'twice',edges:'quad',amount:0,color:'#84eeff',opacity:.65,width:1.1}).install()}catch(e){console.warn(e)}
  }
  // Opaque back wall, translucent front, and a faceted water surface.
  const R=5.1,depth=3.05,sea=group(bay);sea.userData.wire=false;
  const wall=new T.CylinderGeometry(R,R,depth,88,1,true),tint=[];
  for(let k=0;k<wall.attributes.position.count;k++)new T.Color(wall.attributes.position.getY(k)>0?0x157e9c:0x082f49).toArray(tint,k*3);
  wall.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  mesh(sea,wall,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide}),0,-depth/2,0);
  mesh(sea,wall,new T.MeshBasicMaterial({vertexColors:true,side:T.FrontSide,transparent:true,opacity:.18,depthWrite:false}),0,-depth/2,0).renderOrder=3;
  cyl(sea,0x153c53,0,-3.16,0,R,R-.10,.26,88);
  cyl(sea,0x17344d,0,-3.33,0,R-.1,R-.34,.18,88);
  cyl(sea,0x09334b,0,-3.05,0,R-.02,R-.06,.09,88);
  ring(sea,0,-3.03,0,R+.012,0x5ed7d9,.8);ring(sea,0,-3.30,0,R-.08,0x90cce7,.5);
  const verts=[],tints=[];
  function tri(a,b,c){
    const shade=new T.Color(0x087ca3).lerp(new T.Color(0x45e1d0),.07+.23*rand()+.32*Math.max(0,1-Math.hypot(a[0]+2,a[2]+.9)/4));
    verts.push(...a,...b,...c);for(let i=0;i<3;i++)tints.push(...shade.toArray())
  }
  const polar=(i,j)=>[R*i/10*Math.cos(j*TAU/64),0,R*i/10*Math.sin(j*TAU/64)];
  for(let i=1;i<=10;i++)for(let j=0;j<64;j++){
    const a=polar(i-1,j),b=polar(i,j),c=polar(i,j+1),d=polar(i-1,j+1);
    tri(a,c,b);if(i>1)tri(a,d,c)
  }
  mesh(sea,custom(verts,tints),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.83,depthWrite:false})).renderOrder=2;
  ring(sea,0,.013,0,R+.012,0x8dfff3,.95);
  const streaks=[];
  for(let j=0;j<100;j++){
    let a=TAU*rand(),r=4.80*Math.sqrt(rand()),x=r*Math.cos(a),z=r*Math.sin(a);
    let s=box(sea,basic(j%4?0xb5fff6:0xeffeff,.3+rand()*.4),x,.024,z,.045+rand()*.32,.012,.012+rand()*.022);
    s.renderOrder=4;s.rotation.y=-.14+rand()*.27;streaks.push([s,x]);
  }
  for(let j=0;j<70;j++){
    let a=TAU*rand(),r=2.86+rand()*1.9,k=.1+rand()*.34;
    rock(sea,[0x244b61,0x336178,0x203d5b,0x59879a][j%4],r*Math.cos(a),-2.94,r*Math.sin(a),k*1.18,k*.82,k)
  }
  for(let j=0;j<22;j++){
    const a=TAU*j/22,x=Math.cos(a)*4.56,z=Math.sin(a)*4.56;
    for(let k=-1;k<=1;k++){
      let h=.27+rand()*.38;
      const tip=cyl(sea,[0x159882,0x2da59e,0xe27e72,0x269985,0x45bda3][j%5],x+k*.1,-2.95+h*.41,z,.017,.085,h,5);
      tip.rotation.z=-k*.3+rand()*.18;
    }
  }
  const bubbles=[],bubbleMat=basic(0x99efff,.53);
  for(let j=0;j<48;j++){
    let a=rand()*6.28,r=1.8+rand()*2.8;
    let b=mesh(sea,globe,bubbleMat,r*Math.cos(a),0,r*Math.sin(a));
    b.scale.setScalar(.012+rand()*.025);bubbles.push([b,rand()*2.8])
  }
  // Island, lighthouse, keeper's house and pier.
  const land=group(bay,-2.29,0,-1.05);
  cyl(land,0x6a8990,0,.14,0,1.69,1.97,.53,11);
  cyl(land,0x92c7a2,0,.405,0,1.56,1.7,.16,11);
  for(let j=0;j<22;j++){
    const a=j*TAU/22;let k=.34+rand()*.34;
    rock(land,[0x648997,0x46657a,0x7e9ca3,0x9cabb1][j%4],1.71*Math.cos(a),.08,1.66*Math.sin(a),k,k*.82,k*.89)
  }
  [2.08,2.16].forEach(r=>ring(sea,-2.29,.031,-1.05,r,0xd5ffff,.65));
  const tower=group(land,-.42,.46,.08),cream=0xffefce,red=0xef5f40,navy=0x20394c;
  cyl(tower,navy,0,.07,0,.54,.58,.16);
  for(let k=0;k<5;k++)cyl(tower,k%2?red:cream,0,.32+k*.388,0,.47-(k+1)*.041,.47-k*.041,.391,16);
  box(tower,navy,0,.34,.45,.17,.39,.055);
  [1.04,1.77].forEach(y=>box(tower,navy,.09,y,.458-.1*y,.105,.17,.045));
  cyl(tower,navy,0,2.10,0,.51,.36,.15,20);
  cyl(tower,cream,0,2.19,0,.48,.48,.055,20);
  cyl(tower,basic(0xffe19d),0,2.41,0,.3,.31,.41);
  for(let j=0;j<8;j++){
    let a=TAU*j/8;box(tower,navy,.302*Math.cos(a),2.4,.302*Math.sin(a),.031,.47,.031);
    box(tower,navy,.465*Math.cos(a),2.27,.465*Math.sin(a),.025,.18,.025)
  }
  ring(tower,0,2.365,0,.48,0x243b48,1);
  cyl(tower,red,0,2.76,0,.06,.465,.32,12);cyl(tower,navy,0,3,0,.017,.03,.33,8);
  if(window.NV){
    let flare=put(tower,new T.Sprite(new T.SpriteMaterial({map:NV.softTex(.36),color:0xffc06b,transparent:true,opacity:.72,depthWrite:false,blending:T.AdditiveBlending})),0,2.4,.37);
    flare.scale.setScalar(1.7);flare.userData.wire=false;
  }
  const house=group(land,.57,.48,.15);
  box(house,0xffcf89,0,.34,0,.79,.68,.77);
  for(const s of [-1,1])box(house,red,s*.242,.83,0,.6,.09,.98).rotation.z=-s*.55;
  fin(house,cream,[[-.41,.66,.39],[.41,.66,.39],[0,.98,.39]]);
  box(house,navy,.14,.25,.403,.21,.49,.06);
  box(house,0x3588a5,-.17,.38,.407,.2,.21,.04);box(house,navy,.23,.94,-.25,.14,.47,.13);
  for(const [x,z,h] of [[-1.2,-.4,1.09],[.19,-1.13,1.34],[1.13,-.59,1.07],[1.28,-.11,.76],[-.96,.68,.71],[-.25,.93,.56]]){
    cyl(land,0x865946,x,.67,z,.054,.07,.42,7);
    for(let j=0;j<3;j++)cyl(land,[0x147767,0x249172,0x55b786][j],x,.67+h*(.23+.21*j),z,0,h*(.33-.05*j),h*.6,7)
  }
  const pier=group(land,.53,.32,1.13);
  for(let j=0;j<11;j++)box(pier,j%2?0xd89960:0xe3ad71,0,0,j*.185,.72,.115,.17);
  for(let j=0;j<3;j++)for(let s of [-1,1])cyl(pier,0x775342,s*.32,-.22,.11+j*.81,.055,.062,.76,8);
  for(const [x,z,s] of [[-3.7,1.3,.43],[-3.1,1.53,.27],[2.8,-2.65,.53],[3.4,-2.12,.32],[3.72,-1.71,.18]]){
    rock(bay,0x638193,x,.02,z,s*1.17,s,s);ring(sea,x,.03,z,s*1.25,0xadffff,.73)
  }
  const boat=group(bay,1.74,.02,.25);boat.rotation.y=-.17;
  const hull=[[-1.43,.24],[-1.18,.54],[.69,.56],[1.21,.31],[1.63,.011]];
  function band(lo,hi,s1,s2,c){
    const pts=[],idx=[];
    for(let j=0;j<hull.length;j++){
      let [x,w]=hull[j];pts.push(x*s1,lo,-w*s1,x*s1,lo,w*s1,x*s2,hi,-w*s2,x*s2,hi,w*s2);
      if(!j)continue;
      let k=(j-1)*4;
      for(let f of [[0,4,6,2],[1,3,7,5],[2,6,7,3]])idx.push(...[f[0],f[1],f[2],f[2],f[3],f[0]].map(n=>k+n));
    }
    idx.push(0,2,3,0,3,1);const m=mat(c);m.side=T.DoubleSide;mesh(boat,custom(pts,null,idx),m)
  }
  band(-.1,.22,.81,.96,0xcc4125);band(.22,.42,.96,1,0xff7240);band(.42,.5,1,1.03,cream);
  box(boat,cream,.31,.88,0,.95,.82,.81);
  for(const s of [-1,1]){
    for(const x of [.08,.52])box(boat,0x116185,x,1.035,s*.42,.349,.32,.03);
    box(boat,0x165778,.798,1.035,s*.18,.03,.32,.29);
    for(let j=0;j<4;j++)mesh(boat,new T.TorusGeometry(.104,.034,6,12),navy,-1+j*.49,.39,s*.57).userData.wire=false;
  }
  box(boat,navy,.31,1.32,0,1.13,.11,.98);
  cyl(boat,red,.49,1.58,0,.105,.118,.46,10);
  cyl(boat,navy,.49,1.82,0,.12,.12,.09,10);
  cyl(boat,cream,-.1,1.35,0,.025,.037,1.98);
  fin(boat,red,[[-.1,2.35,0],[-.76,2.19,0],[-.1,2.02,0]]);
  line(boat,cream,[[-1.36,.56,0],[-.1,2.09,0],[1.4,.55,0]],.9);
  box(boat,0xffae47,-.94,1.08,0,1.42,.092,.09).rotation.z=-.52;
  box(boat,0xe0a04d,-.48,.83,0,.105,.73,.11);
  line(boat,cream,[[-1.55,1.43,0],[-1.55,.23,0]]);
  for(let j=0;j<2;j++){
    const wake=ring(sea,1.75,.028,.25,1.78+j*.19,0xd4fffe,.7-j*.2);
    wake.scale.y=.41;wake.rotation.z=.17;
  }
  const net=group(bay,.24,-.3,.32);
  for(let j=0;j<6;j++)ring(net,0,-j*.18,0,.67-j*.08,0xffcc7d,.92);
  for(let j=0;j<12;j++){
    let a=j*TAU/12;line(net,0xffdd92,[[.67*Math.cos(a),0,.67*Math.sin(a)],[.27*Math.cos(a+.4),-.9,.27*Math.sin(a+.4)]],.95)
  }
// Cross-sections define the height and width of a one-unit long fish.
  const stations=[[-.33,.032,.015],[-.23,.06,.033],[-.12,.102,.056],[.04,.134,.079],[.15,.137,.08],[.25,.123,.075],[.34,.101,.063],[.415,.071,.046],[.485,.026,.023],[.5,.003,.002]];
  function bodyGeometry(n){
    const points=[],rgb=[],index=[];
    for(let j=0;j<stations.length;j++){
      const [x,h,d]=stations[j];
      for(let k=0;k<n;k++){
        const a=k*TAU/n,y=Math.sin(a),z=Math.cos(a);
        points.push(x,y*h-Math.max(0,x-.34)*.11,z*d);
        const c=y>.81?0x125378:y>.46?0x2486aa:y>.13?0x64c7d7:y>-.09?0xf2c467:y>-.47?0xbce4db:0xfff1d2;
        rgb.push(...new T.Color(c).toArray());
        if(j===0)continue;
        const i=(j-1)*n+k,u=(j-1)*n+(k+1)%n;
        index.push(i,i+n,u,u,i+n,u+n)
      }
    }
    return custom(points,rgb,index)
  }
  function fish(){
    const obj=new T.Group();
    mesh(obj,bodyGeometry(28),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    const tail=group(obj,-.33,0,0);
    for(const side of [1,-1]){
      fin(tail,0xf38e41,[[.017,side*.027,0],[-.17,side*.139,0],[-.114,side*.015,0],[-.055,0,0],[.017,0,0]]);
      fin(tail,0xffc16b,[[-.17,side*.139,0],[-.114,side*.015,0],[-.085,0,0]]);
      for(let k=0;k<5;k++)line(tail,0xffebbd,[[.007,.018*side,.002*side],[-.112-k*.012,side*(.015+.022*k),.002*side]],.64);
      const iris=mesh(obj,new T.SphereGeometry(1,20,12),0xeab550,.353,.026,side*.060);
      iris.scale.set(.031,.031,.013);
      mesh(obj,new T.SphereGeometry(1,20,12),0x071323,.356,.026,side*.067).scale.set(.023,.023,.011);
      mesh(obj,globe,basic(0xffffff),.362,.033,side*.079).scale.setScalar(.006);
      line(obj,0x0a5574,[[.281,.094,.039*side],[.257,.056,.07*side],[.246,-.002,.079*side],[.261,-.062,.067*side],[.287,-.094,.04*side]],.96);
      line(obj,0x1a4e5b,[[.499,-.018,0],[.478,-.021,.026*side],[.436,-.02,.043*side],[.419,-.013,.047*side]],.95);
      fin(obj,0xf3a454,[[.216,.005,.08*side],[.14,-.076,.133*side],[.065,-.085,.156*side],[.162,-.014,.086*side]]);
      for(let j=2;j<=5;j++){
        const [a,h,d]=stations[j];
        for(let k=0;k<3;k++){
          const t=.39+.14*((j+2*k)%3);
          const mark=mesh(obj,globe,0x185277,a+.012*(k-1),h*t+.003,side*d*Math.sqrt(1-t*t));
          mark.scale.set(.007,.008,.006)
        }
      }
    }
    fin(obj,0x277999,[[-.121,.092,0],[-.035,.206,0],[.114,.115,0]]);
    fin(obj,0xeda048,[[-.135,-.088,0],[-.203,-.143,0],[-.062,-.103,0]]);
    fin(obj,0xffac54,[[.08,-.116,0],[.021,-.18,0],[.152,-.118,0]]);
    return obj
  }
  const school=[],smallMats=[basic(0xd7f5ff),basic(0x49ffc5),basic(0xffbd63)];
  const schoolParent=group(bay);schoolParent.userData.wire=false;
  function batch(geo){return smallMats.map(m=>{
    const o=put(schoolParent,new T.InstancedMesh(geo,m,52));o.frustumCulled=false;return o
  })}
  const bodies=batch(bodyGeometry(10)),dummy=new T.Object3D();
  const eye=new V(),eyeMatrix=new T.Matrix4();
  const eyes=put(schoolParent,new T.InstancedMesh(globe,basic(0x153753),52));eyes.frustumCulled=false;
  const tails=batch(custom([.025,.026,0,-.17,.15,0,-.108,0,0,-.17,-.15,0,.025,-.026,0],null,[0,1,2,0,2,4,2,3,4]));
  for(let i=0;i<52;i++){
    const row=i%5,col=(Math.floor(i/5)*3+row*4)%11;
    const x=(col-5)*.79+(.5-rand())*.17,z=Math.sqrt(4.64**2-x*x)*(.80+rand()*.13);
    school.push({x,z,y:-.51-.455*row+rand()*.09,k:rand()*TAU,dir:row%3===1?-1:1})
  }
  function shoal(time){
    const {p:[B],step,m}=state;
    const now=step===0?B:step===3?m.end:m.available;
    const caught=step===2?m.catchT:0;
    const counts=[0,0,0];
    let i=0;
    const keep=now-caught,head=Math.min(B,keep);
    for(const [kind,amount] of [[0,head],[1,keep-head],[2,caught]]){
      for(let left=amount;left>0;left-=4){
        const {x,y,z,k,dir}=school[i++],factor=left<4?Math.cbrt(left/4):1;
        const sway=Math.sin(k+time*1.45),size=(now>136?.63:.77)*factor;
        const cx=x+.15*sway,cz=z+.11*Math.sin(k+time*.77);
        const a=.19+.15*Math.sin(time*1.2+k)+(dir<0?Math.PI:0);
        const v=kind===2?.18*(1+Math.sin(time*1.9+k))**2:0;
        dummy.position.set(cx*(1-v)+.24*v,y+.06*sway+v*(-.83-y),cz*(1-v)+.32*v);
        dummy.rotation.set(0,a,.055*sway);dummy.scale.setScalar(size);
        dummy.updateMatrix();bodies[kind].setMatrixAt(counts[kind],dummy.matrix);
        eye.set(.355,.025,.07*dir).applyMatrix4(dummy.matrix);
        eyes.setMatrixAt(i-1,eyeMatrix.makeScale(.031*size,.031*size,.031*size).setPosition(eye));
        dummy.translateX(-.33*size);dummy.rotateY(.29*Math.sin(6*time+k));dummy.updateMatrix();
        tails[kind].setMatrixAt(counts[kind]++,dummy.matrix)
      }
    }
    eyes.count=i;eyes.instanceMatrix.needsUpdate=true;
    for(let j=0;j<3;j++)for(const o of [bodies[j],tails[j]]){o.count=counts[j];o.instanceMatrix.needsUpdate=true}
    net.visible=step===2&&caught>0;
    net.position.y=-.08-.19*(1+Math.sin(time*1.9));
  }
  const sample=fish(),smaller=sample.clone(),guide=group(lab);
  lab.add(sample,smaller);guide.userData.wire=false;
  const ruler=group(guide),gridGroup=group(guide);
  function letters(p,text,x,y,w,h){
    const c=document.createElement('canvas');c.width=144;c.height=70;
    const ctx=c.getContext('2d');ctx.font='bold 43px monospace';ctx.fillStyle='#d8f8ff';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,72,36);
    const tex=new T.CanvasTexture(c);tex.minFilter=T.LinearFilter;
    const sprite=put(p,new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false})),x,y,0);
    sprite.scale.set(w,h,1);return sprite
  }
  const ticks=[],numbers=[];
  for(let k=0;k<=90;k++){
    const h=k%10===0?.235:k%5===0?.145:.07;
    let o=group(ruler,k*.12,0,0);
    box(o,basic(0x9ac6db),0,-h/2,0,.015,h,.02);
    if(!(k%10))numbers.push(letters(o,String(k),0,-.46,.82,.40));
    ticks.push(o)
  }
  const rulerMark=box(ruler,basic(0x60facc),0,.035,0,1,.054,.046);
  const jaw=[0,1].map(()=>box(guide,basic(0x60facc,.75),0,0,0,.025,1,.025));
  const cage=new T.LineSegments(new T.EdgesGeometry(boxGeo),new T.LineBasicMaterial({color:0x95eae4,transparent:true,opacity:.77}));
  gridGroup.add(cage);
  const planes=[];
  for(const axis of ['x','y','z']){
    const o=cage.clone();o.scale[axis]=.001;gridGroup.add(o);planes.push(o);
  }
  let state,playing=!reduce,clock=0,last=0,handle=0,visible=true;
  function size(){
    if(!state)return;
    const w=el.clientWidth||800,h=el.clientHeight||450,aspect=w/h;
    const height=state.layer?Math.max(7.55,14.55/aspect):Math.max(9.65,11.65/aspect);
    const fontScale=w<500?1.64:w<700?1.3:1;
    numbers.forEach(o=>{o.scale.set(.82*fontScale,.40*fontScale,1);o.position.y=-.46*fontScale});
    camera.left=-aspect*height/2;camera.right=-camera.left;
    camera.top=height/2;camera.bottom=-camera.top;camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);if(stars)NV.starsSize(stars,h,renderer.getPixelRatio());draw()
  }
  function specimens(){
    const {p:[L],m,step}=state,split=m.lengths.length>1;
    const longest=m.lengths.at(-1),x0=-longest*.06;
    // A fixed world-to-centimetre ratio makes 80 cm visibly twice 40 cm.
    lab.scale.setScalar(split?Math.min(1.26,56/longest):1.12);
    sample.scale.setScalar(longest*.12);sample.position.set(0,split?-.055*longest*.12-.12:.38,0);
    smaller.visible=split;
    if(split){
      smaller.scale.setScalar(m.lengths[0]*.12);
      smaller.position.set(x0+.06*m.lengths[0],.155*longest*.12+.49,0)
    }
    gridGroup.visible=step===1&&!split;
    gridGroup.position.copy(sample.position);
    gridGroup.scale.set(L*.12,L*.12*.415,L*.12*.325);
    planes.forEach(o=>o.visible=L===80);
    ruler.position.set(x0,sample.position.y-.12*longest*.21-.16,0);
    ticks.forEach((o,j)=>o.visible=j<=longest);
    rulerMark.scale.x=longest*.12;rulerMark.position.x=.06*longest;
    jaw.forEach((o,k)=>{o.position.set(k?-x0:x0,(ruler.position.y+sample.position.y)/2,0);o.scale.y=sample.position.y-ruler.position.y+.23});
  }
  function home(){
    if(!state)return;
    if(state.plot){draw();return}
    orbit.minPolarAngle=state.layer?.48:.51;
    orbit.maxPolarAngle=state.layer?2.35:Math.PI/2-.03;
    camera.position.set(...(state.layer?(state.step===1?[9,4.3,26]:[0,0,26]):[7.2,7.35,25]));
    orbit.target.set(0,state.layer?-.1:-.26,0);camera.zoom=1;camera.updateProjectionMatrix();orbit.update();draw()
  }
  // Reuse the harbor and fish geometry in the two-bay experiment.
  const bayAssets={sea,land,boat,tower,house,body:bodies[0].geometry,tail:tails[0].geometry,eye:globe};
  function draw(){
    if(!state||!visible)return;
    if(state.plot){state.plot.draw(state.m,renderer,bayAssets);return}
    if(!state.layer){
      shoal(clock);
      boat.position.y=.038+.044*Math.sin(clock*1.6);
      boat.rotation.z=.023*Math.cos(clock*1.62);
      bubbles.forEach(([b,offset])=>b.position.y=-2.88+(offset+clock*.18)%2.8);
      streaks.forEach(([s,x],j)=>s.position.x=x+.092*Math.sin(clock*.91+j));
    }
    renderer.render(scene,camera)
  }
  function animate(t){
    handle=0;if(!playing||!visible||!state||state.layer)return;
    if(t-last>32){clock+=Math.min(.09,(t-last)/1000);last=t;draw()}
    wake()
  }
  function wake(){if(!handle&&state&&playing&&visible&&!state.layer)handle=requestAnimationFrame(animate)}
  function toggleWire(on){
    if(wire)wire.to(on?1:0,0);
    else [bay,lab].forEach(root=>root.traverse(o=>{
      if(o.isMesh&&!o.isInstancedMesh)o.material.wireframe=on
    }));
    draw()
  }
  orbit.addEventListener('change',draw);
  el.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','=','Home'].includes(e.key))return;
    e.preventDefault();if(e.key==='Home'){home();return}
    const sp=new T.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
    if(e.key==='ArrowLeft')sp.theta+=.14;if(e.key==='ArrowRight')sp.theta-=.14;
    if(e.key==='ArrowUp')sp.phi-=.11;if(e.key==='ArrowDown')sp.phi+=.11;
    if('+-='.includes(e.key))camera.zoom=T.MathUtils.clamp(camera.zoom*(e.key==='-'?.9:1.1),.66,3);
    camera.position.setFromSpherical(sp).add(orbit.target);camera.updateProjectionMatrix();orbit.update();draw()
  });
  new ResizeObserver(size).observe(el);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){draw();wake()}}).observe(el);
  return {
    update(s){
      const changed=!state||state.layer!==s.layer;
      const newView=s.layer===1&&state&&state.step!==s.step&&(s.step===1||state.step===1);
      state=s;orbit.enabled=!s.plot;
      bay.visible=!s.layer;lab.visible=s.layer===1;if(s.layer===1)specimens();
      if(changed){if(!s.plot)home();size()}else if(newView)home();else draw();wake()
    },
    home,wire:toggleWire,
    pause(off){playing=!off;if(playing)wake()}
  }

}
