window.createFleetLab=function(host,refresh){
  'use strict';
  const $=id=>document.getElementById(id),matrix=$('fleetMatrix');
  const tiles=[...matrix.querySelectorAll('[data-cell]')];
  const blue='#6cd4ff',orange='#ffb46d';
  const fmt=v=>String(v).replace('-','−'),signed=v=>(v>0?'+':'')+fmt(v);
  const act=v=>v?'抢捕':'克制',who=i=>i?'对方':'我方';
  let selected=0,scan=0,state,sea;
  function enter(step,reset=false){
    if(reset)selected=step===3?3:0;
    if(step===1){scan=0;selected-=selected%2}
  }
  // The four comparisons visit our two columns, then their two rows.
  function inspect(k,notify=true){
    scan=k;
    if(k<2)selected=selected-selected%2+k;
    else if(k<4)selected=2*(k-2)+selected%2;
    if(notify)refresh()
  }
  function advance(){
    if(scan>=4)return false;
    inspect(scan+1,false);return true
  }
  function pick(id){
    selected=id;
    if(state.step===1&&scan<4)scan=scan<2?id%2:2+Math.floor(id/2);
    refresh()
  }
  for(const b of matrix.querySelectorAll('[data-col],[data-row]')){
    const column=b.hasAttribute('data-col'),v=Number(column?b.dataset.col:b.dataset.row);
    b.onclick=()=>{
      if(state.step===1)inspect(column?v:2+v);
      else pick(column?selected-selected%2+v:2*v+selected%2)
    }
  }
  tiles.forEach((el,j)=>{
    el.innerHTML='<span class="fleetTag"></span><span class="fleetPay"><b></b><b></b></span>';
    el.onclick=()=>pick(j);
    el.onkeydown=e=>{
      const next={ArrowUp:j%2,ArrowDown:2+j%2,ArrowLeft:j-j%2,ArrowRight:j-j%2+1}[e.key];
      if(next===undefined)return;
      e.preventDefault();pick(next);tiles[next].focus({preventScroll:true})
    }
  });
  $('fleetMine').onclick=()=>pick(selected^2);
  $('fleetOther').onclick=()=>pick(selected^1);
  $('fleetPrev').onclick=()=>inspect(Math.max(0,scan-1));
  $('fleetNext').onclick=()=>inspect((scan+1)%5);
  $('fleetAll').onclick=()=>inspect(4);
  $('fleetMove').onclick=()=>{
    if(!state.step){pick(0);return}
    const {current,equilibria}=state;
    if(!current.equilibrium)pick(selected^(current.gain[0]>0?2:1));
    else if(equilibria.length>1)pick((selected+1)%4);
    else pick(3-selected)
  };

  function python(fee,row,col){
    return [`f = ${fee}`,`i, j = ${row}, ${col}  # 0 克制，1 抢捕`,
      'M = [[(4, 4), (0, 6-f)],','     [(6-f, 0), (2-f, 2-f)]]',
      'def delta(r, c):','    a, b = M[r][c]',
      '    return M[1-r][c][0] - a, M[r][1-c][1] - b',
      'eq = [(r, c) for r in range(2) for c in range(2)',
      '      if max(delta(r, c)) <= 0]',
      'print(M[i][j])     # 当前收益','print(delta(i,j))  # 各自单独改选的增益',
      'print(eq)          # 纯策略纳什均衡']
  }
  function lesson(step,fee){
    const game=HarborModel.fleetGame(fee),{cells,equilibria}=game;
    const current=cells[selected],{row,col,ours,theirs,total,equilibrium,gain}=current;
    const m={...game,step,current,scan},count=equilibria.length;
    const quiz=[
      ['不收费时，我方抢捕、对方克制，谁得 6？',['我方','对方'],0,'我方决定行，对方决定列。左下格先写我方的 6，再写对方的 0。'],
      ['找我方的最佳回应时，要先固定什么？',['我方的行','对方的列'],1,'让对方保持原选择，只在同一列里比较两个蓝色数字。相等时都圈出。'],
      ['两家一起换选择能多赚，就能排除原来的均衡吗？',['能','不能'],1,'均衡只看单独改变能否多赚。不收费时，从都抢换成都克制需要两家一起改。'],
      ['费用设成 2，能保证两家都克制吗？',['能','不能'],1,'无论对方怎么选，自己改选都不会多赚。两家都抢也符合均衡条件。']
    ][step];
    let heading,text,formula,value,note,hud;
    const pair=`我方${act(row)}，对方${act(col)}`;
    if(step===0){
      heading='一格就是一种出海方案';
      text='我方选行，对方选列。每格左边的蓝色数字是我方收益，右边的橙色数字是对方收益。点一个格子，再试试只让一方改选。';
      formula=pair+'，合计收益';
      value=`${fmt(ours)} + ${theirs<0?'('+fmt(theirs)+')':fmt(theirs)} = ${fmt(total)}`;
      hud=['两家合计',fmt(total),''];
      note=fee===0?'都克制时合计 8，都抢捕时只剩 4。为什么一家会想先加派一艘船？':
        `每支抢捕的船队各付 ${fmt(fee)}。试试「自由抢捕」，比较不收费时的结果。`
    }else if(step===1){
      hud=['已比较',String(Math.min(scan+1,4)),'/ 4'];
      if(scan<4){
        const side=scan<2?0:1,fixed=scan%2;
        const a=side?cells[2*fixed].theirs:cells[fixed].ours;
        const b=side?cells[2*fixed+1].theirs:cells[fixed+2].ours;
        const move=side?'行':'列',color=side?'橙':'蓝';
        heading=`比较同一${move}的${color}色数字`;
        text=`现在${who(1-side)}${act(fixed)}。只比较第 ${fixed+1} ${move}里${who(side)}的两个收益。圈住较大的数，打平就两个都圈。`;
        formula=`${who(side)}从克制换成抢捕`;
        value=`${fmt(b)} − ${fmt(a)} = ${fmt(b-a)}`;
        note=`克制得 ${fmt(a)}，抢捕得 ${fmt(b)}。`+(a===b?'两种选择都是最佳回应。':`${a>b?'克制':'抢捕'}是${who(side)}的最佳回应。`)
      }else{
        heading='把两家的标记叠起来';
        text='蓝圈表示我方在这一列的最佳回应，橙圈表示对方在这一行的最佳回应。找找哪些格子里同时有两种圈。';
        formula='每家从克制换成抢捕的增益';
        value=`2 − ${fmt(fee)} = ${fmt(2-fee)}`;
        note='两种圈落在同一格，意味着两家都没有理由单独改选来提高收益。'
      }
    }else if(step===2){
      heading='谁还愿意单独改选？';
      text='点一格，分别检查两家单独改选能多赚多少。只要有一家能多赚，就让它改一次。两家都无法多赚时，就找到了纳什均衡。';
      formula='单独改选的增益（我方，对方）';
      value=`(${signed(gain[0])}, ${signed(gain[1])})`;
      hud=['纯策略均衡',String(count),'格'];
      note=equilibrium?(fee===2?'两家改选都打平。试试别的格子，看看还有哪些均衡。':
        fee<2?'双方抢捕是均衡。两家一起克制都能拿 4，但单独改成克制只能拿 0。':
        '双方克制是均衡。单独抢捕要付费，净收益低于 4。'):
        `${gain[0]>0?'我方':'对方'}可以多赚 ${fmt(Math.max(...gain))}。点「改进一步」，观察另一家的收益。`
    }else{
      heading='收多少才会改变选择？';
      text='每支抢捕的船队各付一次费用。拖动下方的滑块，从 1.5 经过 2 再到 2.5，观察哪些格子同时出现蓝圈和橙圈。';
      formula='从克制换成抢捕，净增益';
      value=`2 − ${fmt(fee)} = ${fmt(2-fee)}`;
      hud=['纯策略均衡',String(count),'格'];
      note=fee===2?'四格都是均衡。两家都抢各得 0，单独克制也只能拿 0。因此费用为 2 仍不能保证合作。':
        fee<2?`抢捕始终多赚 ${fmt(2-fee)}。只有双方抢捕是均衡，各得 ${fmt(2-fee)}。`:
        `抢捕始终少赚 ${fmt(fee-2)}。只有双方克制是均衡，各得 4。`
    }
    const key=step===0?[[blue,'我方收益'],[orange,'对方收益']]:[[blue,'我方最佳回应'],[orange,'对方最佳回应']];
    return {m,heading,text,formula,value,note,hud,key,quiz,rows:[],code:python(fee,row,col),line:[9,6,8,0][step]}
  }
  function panel(d){
    const {step,cells,current:c,equilibria}=state=d.m;
    const comparing=step===1,focus=comparing&&scan<4;
    const col=focus?scan<2?scan:-1:c.col,row=focus?scan>=2?scan-2:-1:c.row;
    $('fleetSelection').textContent=focus?(scan<2?'我方 · 逐列比较':'对方 · 逐行比较'):
      comparing?'两家 · 全部回应':`我方${act(c.row)} · 对方${act(c.col)}`;
    for(const el of matrix.querySelectorAll('[data-col],[data-row]')){
      const on=el.hasAttribute('data-col')?+el.dataset.col===col:+el.dataset.row===row;
      el.setAttribute('aria-pressed',on&&(!comparing||focus))
    }
    for(const cell of cells){
      const {row:r,col:k,index:j,ours,theirs,best,equilibrium}=cell;
      const el=tiles[j],highlight=focus&&(r===row||k===col);
      const show=step>=2&&equilibrium,selectedHere=j===selected;
      el.setAttribute('aria-pressed',selectedHere);
      el.classList.toggle('muted',focus&&!highlight);
      el.classList.toggle('compare',highlight);
      el.classList.toggle('nash',show);
      const pay=el.querySelectorAll('.fleetPay b');
      el.querySelector('.fleetTag').textContent=show?'均衡':'';
      let label=`我方${act(r)}得 ${fmt(ours)}，对方${act(k)}得 ${fmt(theirs)}`;
      for(const [i,score] of [ours,theirs].entries()){
        const mark=best[i]&&(step>=2||comparing&&scan>=(i?2+r:k));
        const b=pay[i];
        b.textContent=fmt(score);b.classList.toggle('ring',mark);
        b.classList.toggle('secondary',focus&&(i!==(scan<2?0:1)||!highlight));
        if(mark)label+=`，${who(i)}最佳回应`
      }
      el.setAttribute('aria-label',label+(show?'，纯策略纳什均衡':''))
    }
    $('fleetScan').hidden=!comparing;$('fleetActions').hidden=comparing;
    $('fleetPrev').disabled=scan===0;
    $('fleetNext').textContent=['比较第二列','换看对方','比较第二行','合并标记','重新比较'][scan];
    $('fleetAll').disabled=scan===4;
    const move=$('fleetMove');
    move.disabled=step===0&&!selected;
    move.textContent=!step?'都克制':!c.equilibrium?'改进一步':equilibria.length>1?'换一格':c.row?'看都克制':'看都抢捕';
    move.classList.toggle('primary',step>=2&&!c.equilibrium);
    $('hint').textContent=comparing?'圈出较大值，平局全圈':step>=2?'双圈表示均衡':'点格子或行列标题';
    if(step<3)$('advance').textContent=focus?$('fleetNext').textContent:['比较最佳回应','检验均衡','调整费用'][step];
    $('fleetChanges').innerHTML=[0,1].map(i=>{
      const v=i?c.theirs:c.ours,after=i?cells[selected^1].theirs:cells[selected^2].ours;
      return `<div style="--fleet:${i?orange:blue}"><span>只改${who(i)}</span><b>${fmt(v)} → ${fmt(after)}</b><small>${c.gain[i]===0?'打平':signed(c.gain[i])}</small></div>`
    }).join('');
    $('fleetChanges').hidden=comparing;
    $('fleetNote').textContent=d.note
  }

  // One orthographic scene for the four alternatives. Clone the shared
  // fishing boat without changing colors or transforms in the earlier labs.
  function build(T,kit){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,2000);
    camera.position.z=900;
    scene.add(new T.HemisphereLight(0xe4fcff,0x7097b0,.75));
    const sun=new T.DirectionalLight(0xffedcc,.69);
    sun.position.set(-3,6,5);scene.add(sun);
    const base=new T.CylinderGeometry(1,.97,.14,48);
    const wave=new T.SphereGeometry(1,12,6);
    const materials=new Map();
    function mesh(parent,geo,color,x,y,z,a,b,c){
      if(!materials.has(color))materials.set(color,new T.MeshLambertMaterial({color}));
      const part=new T.Mesh(geo,materials.get(color));
      part.position.set(x,y,z);part.scale.set(a,b,c);parent.add(part);return part
    }
    const boats=[blue,orange].map((color,i)=>{
      const ship=kit.boat.clone();
      ship.traverse(o=>{
        if(!o.isMesh)return;
        const hex=o.material.color.getHex();
        if([0xcc4125,0xff7240,0xef5f40].includes(hex)){
          o.material=o.material.clone();
          o.material.color.set(hex===0xcc4125?(i?0xba4d22:0x1470bd):color)
        }
      });
      return ship
    });
    const ports=tiles.map((_,j)=>{
      const g=new T.Group();scene.add(g);g.rotation.x=.48;
      mesh(g,base,0x0c4b6d,0,-.21,0,5.35,1.9,2.59);
      mesh(g,base,0x106076,0,-.08,0,5.35,1,2.59);
      for(const side of [0,1]){
        const sign=side?1:-1,extra=side?j%2:Math.floor(j/2);
        const put=(x,z,scale)=>{
          const boat=boats[side].clone();
          boat.position.set(sign*x,.095,z);boat.scale.setScalar(scale);
          boat.rotation.set(0,side?Math.PI+.18:-.18,0);g.add(boat);
          mesh(g,wave,0x0e5873,sign*x,.013,z,1.7*scale,.048,.6*scale)
        };
        if(extra){put(3.40,-1.18,.73);put(1.85,.82,.88)}
        else put(2.58,.1,1.05);
        for(const [x,z] of [[.55,-1.03],[4.12,.74],[1.42,1.74],[2.6,1.6],[.38,.19]]){
          mesh(g,wave,0x7cdbdf,sign*x,.04,z,.26,.025,.057)
        }
      }
      return g
    });
    return (renderer,w,h)=>{
      camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      for(const [j,el] of tiles.entries()){
        const a=el.clientWidth,b=el.clientHeight;
        const s=Math.min((a-8)/10.9,(b-49)/4.7);
        const x=matrix.offsetLeft+el.offsetLeft+el.offsetWidth/2;
        const y=matrix.offsetTop+el.offsetTop+(b-34)/2+.49*s;
        ports[j].position.set(x,h-y,0);ports[j].scale.setScalar(s)
      }
      renderer.render(scene,camera)
    }
  }
  function draw(m,renderer,kit){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    host.classList.toggle('flatFleet',!renderer);
    if(!renderer){
      for(const {index,row,col} of m.cells){
        const el=tiles[index];
        if(!el.querySelector('svg')){
          const group=(n,x,color)=>`<g fill="${color}" transform="translate(${x} 31)">`+
            (n?'<use href="#vessel'+index+'" transform="translate(9 -11) scale(.72)"/>':'')+
            `<use href="#vessel${index}"/></g>`;
          el.insertAdjacentHTML('beforeend',`<svg aria-hidden="true" viewBox="0 0 124 48"><defs>
            <g id="vessel${index}"><path d="M-16 -3H17L10 4H-11Z M-7 -12H6V-5H-7Z M-4 -21H-2V-12H-4Z M-2 -21L6 -18L-2 -16Z"/></g></defs>
            <ellipse cx="62" cy="33" rx="59" ry="12" fill="#19506b"/>${group(row,31,blue)}${group(col,93,orange)}</svg>`)
        }
      }
      return
    }
    sea??=build(THREE,kit);sea(renderer,w,h)
  }
  return {lesson,panel,enter,draw,advance}
};
