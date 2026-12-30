window.createForecastLab=function(host,refresh){
  'use strict';
  const $=id=>document.getElementById(id),svg=host.querySelector('svg');
  const mint='#64eac0',blue='#71d5ff',orange='#ffba72',violet='#c9b0ff',dim='#a6bfd2';
  const fmt=x=>String(+x.toFixed(10)).replace('-','−');
  const signed=x=>(x>0?'+':'')+fmt(x),pct=p=>fmt(100*p)+'%',action=rent=>rent?'租':'不租';
  let rent=true,policy=[true,true],known=true,fold=0,m,dock,chart,drag;
  function enter(step,reset=false){
    if(reset){rent=true;policy=[true,true];known=true;signal(80)}
    if(step===2){fold=0;known=true}
    drag=null
  }
  function choose(j,yes){
    if(j===-1){rent=yes;policy=[rent,rent]}else policy[j]=yes;
    refresh()
  }
  $('forecastBlind').onclick=e=>{
    const v=e.target.dataset.rent;if(v!==undefined)choose(-1,v==='1')
  };
  $('forecastDecide').onclick=()=>choose(-1,m.rent>=0);
  $('forecastGood').onclick=()=>choose(0,!policy[0]);
  $('forecastPoor').onclick=()=>choose(1,!policy[1]);
  $('forecastOptimal').onclick=()=>{policy=[true,false];refresh()};
  $('forecastRoll').onclick=e=>{
    const v=e.target.dataset.tree;if(v!==undefined){known=v==='1';fold=0;refresh()}
  };
  $('forecastReset').onclick=()=>{fold=0;refresh()};
  $('forecastFold').onclick=()=>{fold=Math.min(2,fold+1);refresh()};
  $('forecastPeak').onclick=()=>refresh({0:37.5});
  $('forecastTie').onclick=()=>refresh({1:m.value});
  function signal(hit){
    const spec=160-hit,r=HarborModel.forecast(.5,0,hit/100,spec/100);
    for(const b of $('signalOptions').children)b.setAttribute('aria-pressed',+b.dataset.hit===hit);
    $('signalRates').textContent=`假想 100 年。50 个丰年中报对 ${hit/2} 次，50 个歉年中报对 ${spec/2} 次。报丰时租库，能赚 ${hit/2} 次，也会亏 ${(100-spec)/2} 次。`;
    $('signalValue').textContent=`每年期望收益为 (${hit/2} × 10 − ${(100-spec)/2} × 6) ÷ 100 = ${fmt(r.informed)}。减去直接租的 2，这份预报最多值 ${fmt(r.value)}。`
  }
  $('signalOptions').onclick=e=>{if(e.target.dataset.hit)signal(+e.target.dataset.hit)};
  function python(prob,fee){
    return ['from fractions import Fraction as F',`p = F('${prob}') / 100`,`fee = F('${fee}')`,
      'rent = 10*p - 6*(1-p)','blind = max(0, rent)',
      'perfect = p*max(10, 0) + (1-p)*max(-6, 0)',
      'value = perfect - blind','net = value - fee',
      `my_blind = ${rent?'rent':'0'}`,`my_plan = ${policy[0]?10:0}*p - ${policy[1]?6:0}*(1-p)`,
      'print(float(my_blind), float(my_plan))  # 我的两种选择，未扣费',
      'print(float(blind), float(perfect))  # 两种最优期望，未扣费',
      'print(float(value), float(net))  # 信息价值与净增益']
  }
  function lesson(step,[prob,fee]){
    const r=HarborModel.forecast(prob/100,fee),{p,blind,informed,value,net}=r;
    const myRent=rent?r.rent:0,good=policy[0]?10:0,poor=policy[1]?-6:0;
    const plan=+(p*good+(1-p)*poor).toFixed(10);
    const tree=step===1||step===2&&known;
    const verdict=net>0?'值得买':net<0?'不值得买':'恰好打平';
    m={...r,step,tree,prob,fold:step===2?fold:0,choice:step===2?r.rent>=0:rent,
      policy:step===2?[true,false]:policy.slice(),verdict};
    const advice=r.rent===0?'租与不租打平':r.rent>0?'直接租更好':'不租更好';
    const quiz=[
      ['若丰年概率为 50%，直接租库的期望收益是多少？',['2','5','10'],0,'丰年贡献 5，歉年贡献 −3。两项相加得到 2。'],
      ['知道会是歉年后，该怎么选？',['租','不租'],1,'此时不租得 0，租库会亏 6。'],
      ['在代表天气的圆形节点，应该怎样回推？',['选较大值','按概率加权'],1,'天气由机会决定。方形节点才允许按收益选择。'],
      ['丰、歉各半，准确率 80% 的预报也一定值 3 吗？',['一定值','不能照付'],1,'3 是完美预报的上限。展开下方的准确率实验，比较两类误报的代价。']
    ][step];
    let heading,text,formula,result,note,hud,bars;
    if(step===0){
      heading='签约时，天气还是未知数';
      text='先决定租不租。沿亮线看结果，租了就得承担两种天气。把丰年概率往下拖，看看什么时候不租更好。';
      formula='直接租的期望收益';
      result=`10 × ${pct(p)} − 6 × ${pct(1-p)} = ${fmt(r.rent)}`;
      hud=['你的期望',fmt(myRent),''];
      bars=[['直接租',r.rent,blue],['不租',0,dim]];
      note=`你选了${action(rent)}。${advice}，不买消息最多能得到 ${fmt(blind)}。`
    }else if(step===1){
      heading='先听预报，再决定租不租';
      text='先假设预报完全准确，而且免费。丰年和歉年可以分别决定。试着只改'+(rent?'歉年':'丰年')+'那条分支，观察期望收益。';
      formula='你的策略，暂不扣预报费';
      result=`${good} × ${pct(p)} − ${Math.abs(poor)} × ${pct(1-p)} = ${fmt(plan)}`;
      hud=['你的期望',fmt(plan),''];
      bars=[['你的策略',plan,blue],['最优策略',informed,mint]];
      note=plan===informed?`已达到最高期望。与先决定时的最优方案相比，收益增加 ${fmt(value)}。`:
        `试试丰年租、歉年不租。还可以提高 ${fmt(informed-plan)}。`
    }else if(step===2){
      heading='从结果往回算';
      text='从最右边开始。遇到方形，保留能自己选择的较高收益。遇到圆形，按天气概率加权。切换两棵树，比较最优期望。';
      hud=['消息价值',fmt(value),''];
      bars=[['先决定',blind,blue],['先预报',informed,mint]];
      formula=fold===0?'完美信息价值 = 先预报 − 先决定':fold===1?(tree?'先选出各天气下的最优决策':'先算租库的期望收益'):(tree?'按概率加权，得到先预报的期望':'取较大值，得到先决定的期望');
      result=fold===0?`${fmt(informed)} − ${fmt(blind)} = ${fmt(value)}`:
        fold===1&&tree?'max(10, 0) = 10，max(−6, 0) = 0':
        !tree&&fold===2?`max(${fmt(r.rent)}, 0) = ${fmt(blind)}`:
        `10 × ${pct(p)} ${tree?'+ 0':'− 6 × '+pct(1-p)} = ${fmt(tree?informed:r.rent)}`;
      note=[tree?'这棵树先确定天气，再决定是否签约。':'这棵树先签约，再面对天气。',
        tree?'剩下丰年赚 10、歉年得 0。再回推一次，算出平均收益。':'租库的两种结果已合并。再回推一次，与不租的 0 比较。',
        `先预报得 ${fmt(informed)}，先决定得 ${fmt(blind)}。两者相差 ${fmt(value)}，这就是预报的最高价格。`][fold]
    }else{
      heading='这个价格，值得买吗？';
      text='绿线是完美预报的价值，橙线是报价。拖动白点改变丰年概率，上下拖橙线改价。试试丰年概率接近 100% 时，消息还值多少？';
      formula='买预报的净增益 = 消息价值 − 预报费';
      result=`${fmt(value)} − ${fmt(fee)} = ${fmt(net)}`;
      hud=['净增益',signed(net),''];
      bars=[['不买',blind,blue],['买后扣费',r.paid,net<0?orange:mint]];
      note=`${verdict}。`+(p===0||p===1?'天气已经确定，消息没有额外价值。':
        r.rent===0?'此时租与不租本来打平，完美预报最值钱。':r.rent>0?
        `原本会租，消息只帮你避开歉年的损失，价值为 6 × ${pct(1-p)}。`:
        `原本不租，消息能让你抓住丰年的机会，价值为 10 × ${pct(p)}。`)
    }
    const key=step===3?[[mint,'完美信息价值'],[orange,'预报费']]:[[blue,'方形 · 选择'],[violet,'圆形 · 机会']];
    return {m,heading,text,formula,value:result,note,hud,bars,key,quiz,rows:[],code:python(prob,fee),line:[8,9,6,7][step]}
  }
  function panel(d){
    const {step,verdict,net}=d.m;
    ['forecastBlind','forecastPolicy','forecastRoll','forecastTrade'].forEach((id,i)=>$(id).hidden=step!==i);
    for(const b of $('forecastBlind').querySelectorAll('[data-rent]'))b.setAttribute('aria-pressed',+b.dataset.rent===+rent);
    for(const b of $('forecastRoll').querySelectorAll('[data-tree]'))b.setAttribute('aria-pressed',+b.dataset.tree===+known);
    for(const [i,id] of ['forecastGood','forecastPoor'].entries()){
      $(id).textContent=(i?'歉年 · ':'丰年 · ')+action(policy[i]);
      $(id).setAttribute('aria-pressed',policy[i])
    }
    $('forecastFold').disabled=fold===2;$('forecastReset').disabled=fold===0;
    $('forecastFold').textContent=['回推一步','回推到起点','已算完'][fold];
    $('forecastVerdict').textContent=verdict;
    $('forecastVerdict').style.color=net<0?orange:mint;
    $('forecastBars').innerHTML=d.bars.map(([label,v,c])=>{
      const ink=v<0?orange:c;
      return `<div class="row" style="--color:${ink}"><span>${label}</span><div class="line"><i style="margin-left:${(6+Math.min(0,v))*6.25}%;width:${Math.abs(v)*6.25}%"></i></div><b>${fmt(v)}</b></div>`
    }).join('');
    $('forecastNote').textContent=d.note;
    $('hint').textContent=['沿亮线读结果','点击分支换决定','由右向左回推','拖动白点或橙线'][step];
    if(step<3)$('advance').textContent=['先听预报','比较两棵树','试着定价'][step];
    host.classList.toggle('pricing',step===3);
    $('forecastPoint').hidden=$('forecastPrice').hidden=step!==3;
    $('forecastBranches').hidden=step===3;
    $('forecastPoint').setAttribute('aria-valuenow',m.prob);
    $('forecastPrice').setAttribute('aria-valuenow',m.fee);
    $('stage').classList.toggle('pricing',step===3);
    $('hudvalue').style.setProperty('--expect',d.hud[1].startsWith('−')?orange:mint)
  }
  const clamp=(v,max)=>Math.max(0,Math.min(max,v));
  for(const [i,id] of ['forecastPoint','forecastPrice'].entries()){
    $(id).onkeydown=e=>{
      const max=i?5:100,inc=i?.01:.5,value=i?m.fee:m.prob;
      const delta={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:10,PageDown:-10}[e.key];
      if(!delta&&e.key!=='Home'&&e.key!=='End')return;
      e.preventDefault();
      refresh({[i]:e.key==='Home'?0:e.key==='End'?max:+clamp(value+inc*delta,max).toFixed(2)})
    }
  }
  function adjust(e){
    const r=host.getBoundingClientRect(),{x,y,w,h}=chart;
    if(drag.fee)refresh({1:Math.round(clamp(5*(1-(e.clientY-r.top-y)/h),5)*100)/100});
    else refresh({0:Math.round(clamp((e.clientX-r.left-x)*100/w,100)*2)/2})
  }
  host.onpointerdown=e=>{
    if(!chart||!e.isPrimary||e.button!==0)return;
    const r=host.getBoundingClientRect(),py=e.clientY-r.top;
    const fee=e.target===$('forecastPrice')||e.target!==$('forecastPoint')&&Math.abs(py-chart.price)<13;
    drag={id:e.pointerId,fee};host.setPointerCapture(e.pointerId);
    if(e.target!==$('forecastPoint')&&e.target!==$('forecastPrice'))adjust(e)
  };
  host.onpointermove=e=>{if(chart&&drag?.id===e.pointerId)adjust(e)};
  host.onpointercancel=host.onlostpointercapture=host.onpointerup=()=>{drag=null};

  // Share the original fishing boat. The platform shape identifies the
  // node type even without color or a working WebGL context.
  function models(T,kit){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,2500);
    camera.position.z=1000;
    scene.add(new T.HemisphereLight(0xe4fcff,0x789fc5,.78));
    const light=new T.DirectionalLight(0xffedcc,.71);
    light.position.set(-3,7,5);scene.add(light);
    const mats=new Map(),cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,14,9);
    function add(g,geo,c,x,y,z,a=1,b=1,d=1){
      if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c,side:T.DoubleSide}));
      const o=new T.Mesh(geo,mats.get(c));o.scale.set(a,b,d);o.position.set(x,y,z);g.add(o);return o
    }
    const box=(g,...args)=>add(g,cube,...args),ball=(g,...args)=>add(g,sphere,...args);
    const navy=0x163751,white=0xd0f0f2,gold=0xffad39;
    function build(name){
      const g=new T.Group();scene.add(g);g.rotation.set(.43,-.28,0);
      if(name==='tower'){
        add(g,new T.CylinderGeometry(1.07,.94,.3,32),0x4c438a,0,-.2,0);
        add(g,new T.CylinderGeometry(1.11,1.08,.07,32),0x9880d6,0,0,0);
        box(g,navy,0,.16,0,1.15,.23,.92);
        box(g,white,0,.37,0,1,.25,.81);
        for(let k=0;k<4;k++)box(g,k?navy:gold,-.33+k*.22,.38,.416,.14,.12,.03);
        box(g,navy,0,.73,0,.18,.64,.17);
        const dish=new T.Group();g.add(dish);dish.position.y=.95;dish.rotation.z=-.62;
        add(dish,new T.SphereGeometry(.75,24,10,0,Math.PI*2,Math.PI*.5,Math.PI*.5),0xa9deff,0,.22,0,1,.43,1);
        add(dish,new T.TorusGeometry(.75,.036,6,28),white,0,.22,0).rotation.x=Math.PI/2;
        box(dish,navy,0,.29,0,.048,.68,.048);ball(dish,gold,0,.66,0,.095,.095,.095)
      }else if(name==='store'){
        box(g,0x165177,0,-.16,0,2.01,.28,1.89);
        box(g,0x55b4cc,0,0,0,2.1,.08,1.98);
        box(g,white,0,.48,0,1.52,.88,1.33);
        box(g,0x237981,0,.97,0,1.65,.13,1.47);
        for(const x of [-.39,.39]){
          box(g,navy,x,.4,.68,.53,.63,.05);
          for(let k=0;k<4;k++)box(g,0x759aaa,x,.21+.13*k,.713,.45,.04,.03);
          box(g,0x5adddd,x,.81,.69,.43,.084,.04);
          box(g,white,x,1.11,-.18,.44,.16,.5)
        }
        box(g,gold,-.85,.33,.75,.16,.59,.15)
      }else{
        const good=name==='sun';
        const ship=kit.boat.clone();ship.position.set(0,.02,.12);ship.scale.setScalar(.58);g.add(ship);
        add(g,new T.CylinderGeometry(1.14,1,.15,28),good?0x1f9c97:0x36538c,0,-.06,0);
        if(good){
          ball(g,gold,.61,1.37,-.33,.31,.31,.31);
          for(let j=0;j<8;j++){
            const a=j*Math.PI/4;
            box(g,gold,.61+.46*Math.cos(a),1.37+.46*Math.sin(a),-.33,.16,.045,.04).rotation.z=a
          }
        }else{
          for(const [x,y,r] of [[.12,1.49,.29],[.52,1.65,.39],[.93,1.46,.28]]){
            ball(g,0x98afc9,x,y,-.4,r,r*.81,r)
          }
          for(let j=0;j<4;j++)box(g,0x88dcff,.14+.26*j,1.04,-.44,.042,.25,.04).rotation.z=-.33
        }
      }
      return g
    }
    const assets=Object.fromEntries(['tower','store','sun','rain'].map(name=>[name,build(name)]));
    return (renderer,w,h,items)=>{
      camera.right=w;camera.top=h;camera.updateProjectionMatrix();
      for(const obj of Object.values(assets))obj.visible=false;
      for(const [name,x,y,size] of items){
        const obj=assets[name];obj.visible=true;obj.position.set(x,h-y,0);obj.scale.setScalar(size)
      }
      renderer.render(scene,camera)
    }
  }
  const branches=Array.from({length:4},()=>{
    const b=document.createElement('button');
    $('forecastBranches').append(b);return b
  });
  function draw(data,renderer,kit){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    const {p,fee,value,tree,step,fold,choice,policy}=data,small=w<530;
    const items=[];
    chart=null;
    let out='';
    const label=(x,y,s,color=dim,cl='',align='middle')=>{
      out+=`<text x="${x}" y="${y}" fill="${color}" class="${cl}" text-anchor="${align}">${s}</text>`
    };
    const line=(a,b,c,width=1,dash='')=>{
      out+=`<path d="M${a.join(' ')}L${b.join(' ')}" fill="none" stroke="${c}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${dash}"/>`
    };
    const dot=(x,y,r,c)=>{out+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`};
    let n=0;
    function chip(x,y,s,c,selected,onClick,title){
      const b=branches[n++];
      b.hidden=false;b.disabled=!onClick;b.onclick=onClick||null;
      b.setAttribute('aria-label',title||s);
      if(onClick)b.setAttribute('aria-pressed',selected);else b.removeAttribute('aria-pressed');
      b.style.left=x+'px';b.style.top=y+'px';b.textContent=s;
      b.style.setProperty('--ink',selected?c:dim)
    }
    if(step===3){
      renderer?.clear();
      const x=small?30:51,y=86,W=w-x-(small?47:74),H=h-y-74;
      const X=v=>x+W*v,Y=v=>y+H*(1-v/5);
      chart={x,y,w:W,h:H,price:Y(fee)};
      label(w-16,34,`价值 ${fmt(value)}　报价 ${fmt(fee)}`,dim,'','end');
      label(x-12,y-16,'收益单位',dim,'','start');
      label(X(1),y-16,'当前概率 '+pct(p),'#e5f8ff','','end');
      for(let j=0;j<=5;j++){
        line([x,Y(j)],[X(1),Y(j)],j?'#395069':'#a9bfd1');
        label(x-10,Y(j)+4,j,dim,'','end')
      }
      for(const j of [0,.25,.5,.75,1]){
        line([X(j),y],[X(j),Y(0)],'#7892a555');
        label(X(j),Y(0)+21,pct(j))
      }
      label(X(1),Y(0)+42,'丰年概率',dim,'','end');
      out+=`<path d="M${x} ${Y(0)} L${X(.375)} ${Y(3.75)} L${X(1)} ${Y(0)}Z" fill="#4beab517"/>`;
      if(fee<3.75){
        out+=`<path d="M${X(fee/10)} ${Y(fee)} L${X(.375)} ${Y(3.75)} L${X(1-fee/6)} ${Y(fee)}Z" fill="#55eabe30"/>`
      }
      line([x,Y(0)],[X(.375),Y(3.75)],mint,3);
      line([X(.375),Y(3.75)],[X(1),Y(0)],mint,3);
      line([X(p),Y(0)],[X(p),Y(value)],'#fff9',1.5,'4 5');
      line([X(p),Y(value)],[X(p),Y(fee)],value<fee?orange:blue,4);
      line([x,Y(fee)],[X(1)+14,Y(fee)],orange,2.5);
      dot(X(.375),Y(3.75),4,mint);
      label(X(.375),Y(3.75)-15,'37.5% · 3.75',mint,'tagged');
      for(const [id,a,b] of [['forecastPoint',X(p),Y(value)],['forecastPrice',X(1)+24,Y(fee)]]){
        $(id).style.left=a+'px';$(id).style.top=b+'px'
      }
    }else{
      const size=Math.min(w*.083,(h-92)*.117);
      const pos=(a,b)=>[w*a,68+(h-115)*b];
      function path(a,b,active,c=blue){
        line(a,b,active?c+'38':'#6f819522',active?9:5);
        line(a,b,active?c:'#648199',active?2.7:1.4,active?'':'5 6')
      }
      function node([x,y],name,s,kind,c=dim,scale=1){
        const r=size*scale;
        items.push([name,x,y,r]);
        const cy=y+r*.81+12;
        if(kind==='square')out+=`<rect x="${x-r*1.25}" y="${y-r*.74}" width="${r*2.5}" height="${r*1.58}" rx="4" stroke="${blue}" stroke-width="2" fill="#0d2839"/>`;
        else if(kind==='circle')out+=`<circle cx="${x}" cy="${y-r*.35}" r="${r*1.31}" stroke="${violet}" stroke-width="2" fill="#182848"/>`;
        else out+=`<ellipse cx="${x}" cy="${y+3}" rx="${r*1.32}" ry="${r*.67}" fill="#16314b" stroke="${c}99"/>`;
        if(!renderer)label(x,y+3,kind==='square'?'选择':kind==='circle'?'机会':'结果',c,'tagged');
        label(x,cy+7,s,c,'tagged')
      }
      function mid(a,b){return [(a[0]+b[0])/2,(a[1]+b[1])/2]}
      const root=pos(fold===2?.5:fold===1?.23:.135,.49);
      if(step===2)label(w-16,33,(tree?'先预报':'先决定')+`　回推 ${fold}/2`,dim,'','end');
      if(fold===2){
        node(root,tree?'tower':'store',tree?'先预报':'先决定',tree?'circle':'square',tree?violet:blue,1.67);
        label(root[0],root[1]+size*1.44+52,'最优期望  '+fmt(tree?data.informed:data.blind),mint,'total')
      }else if(tree){
        const midX=fold?.73:.50;
        for(let j=0;j<2;j++){
          const center=pos(midX,j?.76:.256),c=j?orange:mint;
          path(root,center,j?p<1:p>0,c);
          if(!fold)for(let k=0;k<2;k++){
            const dest=pos(small?.85:.84,[.065,.355,.635,.925][2*j+k]);
            const on=policy[j]===(k===0),s=k?'不租 0':j?'租 −6':'租 +10';
            path(center,dest,on,c);
            chip(...dest,s,c,on,step===1?()=>choose(j,!k):null,(j?'歉年':'丰年')+s)
          }
          label(...mid(root,center),pct(j?1-p:p),c,'tagged');
          node(center,j?'rain':'sun',(j?'歉年':'丰年')+(fold?(j?' 0':' +10'):''),'square',c)
        }
        node(root,'tower','天气','circle',violet)
      }else{
        const tower=pos(fold?.735:.49,.30),skip=pos(fold?.735:.49,.785);
        path(root,tower,choice,mint);path(root,skip,!choice,blue);
        if(!fold){
          const sun=pos(.846,.142),rain=pos(.846,.692);
          path(tower,sun,choice&&p>0,mint);path(tower,rain,choice&&p<1,orange);
          label(...mid(tower,sun),pct(p),mint,'tagged');
          label(...mid(tower,rain),pct(1-p),orange,'tagged');
          node(sun,'sun','丰年 +10','end',mint);
          node(rain,'rain','歉年 −6','end',orange)
        }
        node(root,'store','签约？','square',blue);
        node(tower,'tower',fold?'期望 '+fmt(data.rent):'天气','circle',violet);
        chip(...mid(root,tower),'租',mint,choice,step===0?()=>choose(-1,true):null);
        chip(...mid(root,skip),'不租',blue,!choice,step===0?()=>choose(-1,false):null);
        dot(...skip,17,'#16334a');
        label(skip[0],skip[1]+6,'0',dim,'total')
      }
      if(renderer){dock??=models(THREE,kit);dock(renderer,w,h,items)}
    }
    for(let j=n;j<branches.length;j++)branches[j].hidden=true;
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=out
  }
  return {lesson,panel,draw,enter}
};
