(function(){
  'use strict';
  const $=id=>document.getElementById(id), fmt=(x,d=4)=>String(+x.toFixed(d));
  const ice='#aee8ff',mint='#5cebc0',orange='#ffb46d',blue='#67cfff';
  const lessons=[
    {title:'捕走 24 吨，明年还剩多少？',label:'第 0 层　/　一网鱼',topic:'存量与流量',intro:'渔船拿到一份年度配额。先让海里的鱼自然生长，再下网。按播放看一年的收支，或拖动滑块，看看配额能不能捕满。',
    steps:['年初','生长','捕捞','年末'],controls:[['年初鱼量','吨',0,160],['全年净增','吨',0,40],['捕捞配额','吨',0,60]],
    cases:[['收支相抵',0,80,24,24],['配额落空',2,10,2,24],['休渔一年',3,80,24,0]],
    limits:'只结算这一年。净增量来自一条给定记录，含自然出生与死亡，暂不计迁徙。先增长、再捕捞。实际捕捞还要受船只、天气等限制，这里假设有多少就能捕多少。不要把固定的净增量直接套到下一年。'},
    {title:'鱼的长度翻倍，重量也翻倍吗？',label:'第 1 层　/　用尺子称重',topic:'几何相似与尺度',intro:'调查船称过一条长 40 厘米、重 0.8 千克的鱼。假设其他鱼形状相似、密度相同，用一把尺子就能估计整个鱼群的重量。',
    steps:['量长度','算体积','估总重','分组算'],controls:[['鱼长','厘米',20,80],['鱼群规模','万条',1,30]],
    cases:[['参照鱼',0,40,10],['长度翻倍',1,80,10],['大小各半',3,40,10]],
    limits:'每个长度都以尾端到吻端为准。分组画面会自动调整取景，以便同时看清大小两种鱼。假设同形、同密度，数量准确且样本有代表性。前三步假设所有鱼等长，最后一步假设鱼群各有一半比平均长度长、短 10 厘米。模型给出的是估计值，真实场景要采集更多长度和重量做验证。'},
    {title:'一年能长 24 吨，年年都行吗？',label:'第 2 层　/　给增长画一条线',topic:'用边界检验增长模型',
    intro:'调查船只有一条记录。年初有 80 吨鱼，一年净增 24 吨。三位船长各画了一条线。拖动取样线，找出他们意见不同的地方。',
    steps:['看记录','试空湾','到上限','再采样'],controls:[['年初鱼量','吨',0,200]],samples:[80,0,200,160],
    cases:[['唯一记录',0,80],['一条不剩',1,0],['达到容量',2,200]],
    limits:'只看捕捞前一年的自然净增量。假设海湾封闭，没有迁入、迁出和投苗。把环境容量 K 暂定为 200 吨，达到容量时净增长为 0。三个公式都是候选。这里没有考虑温度、食物变化或测量误差。还要在不同存量下采样，才能检验绿线和其中的参数 0.5。'},
    {title:'五次调查，能算出增长系数吗？',label:'第 3 层　/　给模型定参数',topic:'残差与最小二乘',
    intro:'上一层暂时把增长系数定为 0.5。现在调查船带回了五条记录。保持海湾容量 200 吨不变，拖动曲线顶端，试着让它靠近五个白点。',
    steps:['调曲线','看残差','找谷底','算最优'],controls:[['增长系数 r','',.2,.8,.0001]],
    cases:[['先试一条',0,.38],['靠近谷底',3,.5003],['故意偏高',0,.68]],
    limits:'五次调查来自同一海湾，年初鱼量 B 和一年净增量 G 都以吨计。假设环境容量 K 固定，五次观测等权，暂不考虑 B 的测量误差。残差的单位是吨，平方的单位是吨²。较大的误差会对结果影响更大，若有异常点，可再比较绝对误差。最小二乘只保证在这组记录和这个模型里平方和最小。'},
    {title:'旧数据全答对，新数据也准吗？',label:'第 4 层　/　藏起四次调查',topic:'插值与外部检验',
    intro:'同一座海湾，九次调查。用五次记录画出两条曲线，留下四次检验预测。先猜哪条线更准，再揭开答案。',
    steps:['先预测','揭四点','比误差','试外推'],controls:[['取样位置','吨',0,200,5]],
    cases:[['先猜',0,80],['揭开四点',1,40],['空海检验',3,0]],
    limits:'九次调查都是教学模拟数据。四个验证点特意选在容量曲线附近，只演示检验方法。换一批数据，结果可能改变。若根据验证结果调整模型，最后应另留一批没用过的测试数据。验证点都在 20 至 180 吨之间，不能据此保证范围外的预测可靠。'},
    {title:'同样少了 5 吨鱼，哪片海能恢复？',label:'第 5 层　/　两片海的分界线',topic:'双湾对照 · 20 年',
    intro:'两座海湾，年净增量原本相同。改变一次风暴的损失和每年的捕捞配额，看看第一年的差别，怎样改变二十年后的结局。',
    steps:['先猜','第一年','看结局','找平衡'],controls:[['一次损失','吨',0,30],['每年配额','吨',0,32]],
    cases:[['风暴过后',0,5,24],['没有风暴',0,0,24],['减捕 4 吨',0,5,20]],
    limits:'两湾相互独立，没有迁入和放苗。增长系数取第 3 层估计值的近似值 0.5，容量各为 200 吨。风暴只扣一次。之后每年先自然增长，再按固定配额捕捞，最多捕到零。一个完整鱼形约代表 5 吨，尾数用缩小的鱼形表示。恢复标准只比较第 20 年与风暴前的存量，不衡量中途风险。'},
    {title:'平均年份能代表接下来 20 年吗？',label:'第 6 层　/　重来一千次',topic:'随机模拟与风险频率',
    intro:'东湾从 90 吨重新出发。每年有一半机会是丰年（r = 0.6），一半是歉年（r = 0.4）。连续过 20 年，鱼量会跌破 40 吨吗？',
    steps:['看天气','追路径','跑千次','比配额'],controls:[['每年配额','吨',12,30],['模拟次数','次',10,1000,10]],
    cases:[['少量试跑',0,24,10],['重跑千次',2,24,1000],['少捕一些',3,20,1000]],
    limits:'这是教学模拟。每年天气独立，丰歉概率各半。环境容量固定为 200 吨，没有外来补充。每条路径只观察 20 年，频率只估计这段时间内的越线风险。曲线最多展示前 24 条，统计使用当前指定的全部试验。增加次数能减小抽样波动，无法消除模型假设带来的偏差。'},
    {title:'坏年占比一样，连着坏三年也一样吗？',label:'第 7 层　/　天气会记住昨天吗',topic:'条件概率与状态转移',
    intro:'今年是歉年。假如天气有 p 的概率延续到明年，丰年和歉年都遵守这个规律，连续歉收的风险会怎样变化？',
    steps:['看转移','拆路径','看十年','换起点'],controls:[['维持概率 p','%',10,95,5]],
    cases:[['独立年份',0,50],['更易连坏',0,80],['经常交替',0,20]],
    limits:'只分丰年与歉年，下一年的天气只依赖今年。两种状态的维持概率相同且介于 0 和 1 之间。图中的概率描述天气，不代表鱼量。平稳时丰歉各占一半，短短十年却未必各占五年。'},
    {title:'最快的航线，能运完所有鱼吗？',label:'第 8 层　/　渔船到岸',topic:'最短路与最大流',
    intro:'渔场每天要往冷库送 20 吨鱼。两艘船分别经北港和南港出发。先看谁先到，再算一天最多运多少吨。',
    steps:['比航时','装船','找瓶颈','试扩建'],controls:[['北线后段容量','吨/日',0,22]],
    cases:[['窄码头',1,8],['刚好匹配',1,14],['继续扩建',1,20]],
    limits:'航段单向通行，两条线没有共用运力。航时按单次行程计算，容量表示每天能通过的吨数。忽略等候、跨日库存和回程调度。每点一次加 1 代表每天多安排 1 吨。北线后段为 0 时，北线停航。'},
    {title:'鲜卖更赚钱，为什么还要留鱼加工？',label:'第 9 层　/　一箱冰给谁',topic:'可行域与线性规划',
    intro:'今天到了 12 吨鱼。鲜卖每吨赚 5 个单位，加工每吨赚 4 个。冰和工时有限，怎么分才能赚得最多？',
    steps:['分鱼','划边界','推收益线','整吨交付'],controls:[['鲜卖 x','吨',0,12],['加工 y','吨',0,12],['可用冰 I','份',10,24]],
    cases:[['只卖鲜鱼',0,9,0,18],['混合订单',1,7,4,18],['多一份冰',3,8,3,19]],
    limits:'每箱代表 1 吨，12 吨是当日可用的上限，鱼可以留存。每吨收益和资源消耗固定，不计留存成本。连续模型允许拆分订单，实际装箱只接受整吨。'},
    {title:'知道天气再决定，最多值多少钱？',label:'第 10 层　/　预报值多少钱',topic:'决策树与信息价值',
    intro:'租下冷库，丰年多赚 10，歉年多亏 6。不租就记作 0。如果能提前知道天气，你愿意花多少买这条消息？',
    steps:['先决定','先预报','回推','定价'],controls:[['丰年概率 p','%',0,100,0.5],['预报费','单位',0,5,0.01]],
    cases:[['消息便宜',3,50,1],['恰好打平',3,50,3],['几乎肯定丰收',3,95,1]],
    limits:'收益是相对于不租冷库的增量，单位与预报费相同。假设只比较期望收益，预报完全准确，收到预报后仍来得及签约。丰年概率 p 直接给定。预报费无论丰歉、租或不租，都只收一次。'},
    {title:'大家都想多捕一点，结果会更好吗？',label:'第 11 层　/　两支船队',topic:'收益矩阵与最佳回应',
    intro:'两支船队同时决定出几艘船。单船出海代表克制，加派一艘代表抢捕。蓝色是我方，橙色是对方。你会怎么选？',
    steps:['读收益','比回应','找均衡','调费用'],controls:[['抢捕费用 f','单位',0,4,0.5]],
    cases:[['自由抢捕',3,0],['刚好抵消',3,2],['鼓励克制',3,3]],
    limits:'两家各选一次，同时行动。船只数量用来表示两种选择。每个抢捕者各付一次费用 f，克制者不付。数值是独立的教学设定，没有从前面的鱼量模型估计。每次改选都用来对照同一局的另一种可能。'},
    {title:'每年算一次和每天算一次，差在哪里？',label:'第 12 层　/　把一年切开',topic:'变化率与欧拉近似',
    intro:'海湾休渔，起初有 40 吨鱼。此刻的增长速度是每年 16 吨。把这个速度一直用到年底，会比方程的精确解多算还是少算？',
    steps:['走一步','接折线','量误差','切更细'],controls:[['每年计算次数 n','次',1,365]],
    cases:[['按年',0,1],['按月',0,12],['每年 52 步',0,52],['按天',0,365]],
    limits:'封闭海湾休渔 8 年，不计迁徙和随机扰动。初始存量 40 吨，容量 200 吨，连续增长系数单独设为每年 0.5。按月和按天分别等分一年为 12 和 365 段。解析解是这条方程的参照，鱼和船只作示意。'},
    {title:'为什么两群鱼不会同时到达峰值？',label:'第 13 层　/　追着鱼群的鱼',topic:'耦合方程与相图',
    intro:'海湾里多了一群吃小鱼的捕食者。小鱼越多，捕食者的食物越充足。等小鱼开始减少，捕食者还会继续增加多久？',
    steps:['找波峰','画相图','找平衡','辨漂移'],controls:[['小鱼初值 x','',15,55],['捕食者初值 y','',8,36]],
    cases:[['错开的峰',0,40,20],['恰好平衡',0,30,20],['捕食者偏多',0,40,32]],
    limits:'两种数量都用标准化指数表示，鱼群只作示意。不计捕捞、迁徙和自身拥挤。连续模型用四阶龙格库塔法求近似解，每步 0.025 年，共 20 年。波峰在这个时间网格上选取。'},
    {title:'年产量最高的地方，也最赚钱吗？',label:'第 14 层　/　该留下多少鱼',topic:'连续约束优化',
    intro:'海湾最多容纳 200 吨鱼。如果只捕走每年新长出的部分，就能把鱼量维持在原处。鱼少时每吨更难捕，留下多少鱼才划算？',
    steps:['看产量','算收益','划底线','试配额'],controls:[['成本参数 c','吨',0,100,5],['最低存量 M','吨',40,180,5]],
    cases:[['只看产量',0,0,80],['捕捞有成本',1,40,80],['提高保护线',2,40,145]],
    limits:'每吨售价为 1 个收益单位，单位成本为 c/B。只比较稳态，不计达到目标的过渡成本。保护线约束目标存量。最后一步另做一次损失后的 20 年推演，无后续天气扰动。鱼船与鱼群仅作示意。'},
    {title:'明年发多少配额，什么时候要收回？',label:'第 15 层　/　渔港听证会',topic:'有风险约束的政策比较',
    intro:'渔港有 90 吨鱼。A 每年都发 24 吨配额，B 由你定。让两条规则经历相同的 20 年，能否在控制风险的同时，让渔民多捕一点？',
    steps:['定规则','比风险','换天气','写建议'],controls:[['年配额 H','吨',12,32],['停捕线 T','吨',0,130,5],['天气维持率 p','%',10,95,5]],
    cases:[['低于 80 停捕',0,24,80,50],['照旧执行',0,24,0,50],['连年丰歉',0,24,80,80]],
    limits:'海湾容量 200 吨，年初能准确调查。丰年与歉年的增长系数分别为 0.6、0.4。没有额外风暴或迁徙。5% 是课堂筛选线，实捕量不等于渔民收入。仅作教学模拟。'}
  ];
  let pythonSource='',layer=0,step=0,p=[],scene=null,motionOff=matchMedia('(prefers-reduced-motion: reduce)').matches,wire=false,timer=0,choice=-1;
  const icon=paused=>`<svg viewBox="0 0 20 20" aria-hidden="true">${paused?'<path fill="currentColor" stroke="none" d="M5 3l12 7-12 7Z"/>':'<path fill="currentColor" stroke="none" d="M4 3h4v14H4zM12 3h4v14h-4z"/>'}</svg>`;
  const plot=createGrowthPlot($('growthPlot'),B=>{stop();choice=-1;p[0]=B;render()});
  let separate=false;
  function plotView(on){
    separate=on;plot.view(on);
    const label=on?'叠合对比':'三维分层';
    $('split').setAttribute('aria-pressed',String(on));
    $('split').setAttribute('aria-label',label);
    $('split').querySelector('span').textContent=label;
  }
  const fitPlot=createFitPlot($('fitPlot'),r=>{stop();p[0]=r;choice=-1;render()},selectSurvey);
  let lossView=false,zoom=false,squares=false,selected=2;
  function selectSurvey(j){stop();selected=j;render()}
  function setFitView(loss){
    stop();lossView=loss;render()
  }
  $('curveView').onclick=()=>setFitView(false);
  $('lossView').onclick=()=>setFitView(true);
  $('fitDetail').onclick=()=>{
    stop();
    if(lossView){
      zoom=!zoom;
      if(zoom&&(p[0]<.499||p[0]>.501))p[0]=+HarborModel.fit(p[0]).bestRate.toFixed(4)
    }else squares=!squares;
    render()
  };
  $('obsRows').onclick=e=>{
    const btn=e.target.closest('button');
    if(btn){lossView=false;selectSurvey(+btn.dataset.point)}
  };
  function lesson3(){
    const r=p[0],m=HarborModel.fit(r),d=m.points[selected],best=m.bestRate.toFixed(5);
    if(r<.499||r>.501)zoom=false;
    Object.assign(m,{selected,loss:lossView,zoom:lossView&&zoom,squares:!lossView&&squares,reveal:step===3||zoom});
    const heading=['先让曲线靠近五个点','预测高了，还是低了？','五个误差，怎么合起来？','把谷底的位置算出来'][step];
    const direction=Math.abs(d.residual)<1e-10?'刚好一致':`预测偏${d.residual>0?'低':'高'} ${fmt(Math.abs(d.residual))} 吨`;
    const text=[
      (lossView?'每个亮点位置代表一种 r 和对应的平方和。左右拖动，看看它们怎样一起变。':'白点是调查记录，绿线是模型预测。上下拖动绿线，两端始终为零。')+`年初有 ${d.stock} 吨鱼时，模型预测净增 ${fmt(d.predicted)} 吨。`,
      `看第 ${selected+1} 次调查，${direction}。`+(m.squares?`用残差棒当边长，这块正方形的面积约为 ${fmt(d.square)} 吨²。把边长翻倍，面积会变成四倍。`:lossView?'切到「拟合曲线」，点白点对照观测和预测。':'橙棒表示低估，紫棒表示高估。点「展开平方」，看看每根棒对总误差的影响。'),
      `五个残差直接相加得 ${fmt(m.sum)} 吨。为避免正负抵消，把各项平方再相加，得到损失 S。${lossView?'左右拖动亮点，试着走到谷底。':'切到「损失曲线」，看看哪个 r 让 S 最小。'}`,
      `令 u = B(1 − B/200)，预测就是 r × u。把五个残差的平方相加并配方，就能算出最佳系数。${r===.5003?'这个刻度最接近谷底。下方可展开配方过程。':'点「靠近谷底」，对照你选的系数。'}`
    ][step];
    const quiz=[
      ['只增大 r，曲线上哪个位置会升高？',['0 吨','100 吨','200 吨'],1,'两端的增长都是 0。中间 B = 100 时，预测值是 50r。'],
      ['观测为 20 吨，预测为 21 吨，残差是多少？',['−1 吨','0 吨','1 吨'],0,'残差用观测减预测。负号说明模型高估了增长。'],
      ['两个残差分别为 +3 和 −3 吨，平方和是多少？',['0 吨²','6 吨²','18 吨²'],2,'直接相加会抵消，平方后相加得到 9 + 9 = 18 吨²。'],
      ['找到了最小平方和，能保证下一次也预测得准吗？',['能保证','还得验证'],1,'这里只比较了五次调查的拟合误差。下一层将藏起几次调查，检验新数据上的表现。']
    ][step];
    const code=[`r = ${r.toFixed(4)}`,`B = [${m.points.map(t=>t.stock).join(', ')}]`,
      `G = [${m.points.map(t=>t.observed).join(', ')}]`,'u = [b * (1 - b / 200) for b in B]',
      'e = [g - r*x for g, x in zip(G, u)]','S = sum(v*v for v in e)','num = sum(g*x for g, x in zip(G, u))',
      'best = num / sum(x*x for x in u)','print([round(v, 4) for v in e])','print(round(S, 4), round(best, 5))'];
    return {m,heading,text,hud:['残差平方和',m.sse.toFixed(4),'吨²'],
      formula:[`预测净增量 G = rB(1 − B/200)`,`第 ${selected+1} 次残差 = 观测 − 预测`,'S = 五次残差的平方和','最优 r = Σ(uG) ÷ Σ(u²)'][step],
      value:[`${r.toFixed(4)} × ${d.u} = ${fmt(d.predicted)} 吨`,`${d.observed} − ${fmt(d.predicted)} = ${fmt(d.residual)} 吨`,
        `S(${r.toFixed(4)}) ≈ ${fmt(m.sse)} 吨²`,`${m.sumUG} ÷ ${m.sumUU} ≈ ${best}`][step],
      rows:[],key:lossView?[[blue,'平方和 S'],[mint,'当前 r'],[orange,'谷底']]:
        [[ice,'观测'],[mint,'预测'],[orange,'低估'],['#bd9aff','高估']],
      quiz,code,line:[3,4,5,7][step]}
  }
  function fitPanel(m){
    $('curveView').setAttribute('aria-pressed',String(!m.loss));
    $('lossView').setAttribute('aria-pressed',String(m.loss));
    $('fitDetail').textContent=m.loss?(m.zoom?'查看全图':'谷底特写'):(m.squares?'收起平方':'展开平方');
    $('fitDetail').title=m.loss?'切换到 0.499 至 0.501，超出范围时定位到最优刻度':'用正方形的面积表示每项残差平方';
    $('fitDetail').setAttribute('aria-pressed',String(m.zoom||m.squares));
    $('hint').textContent=m.loss?'左右拖动调节 r':m.squares?'拖空白处旋转 · 拖圆环调节 r':'上下拖动调节 r · 点白点看残差';
    const table=$('obsRows');
    if(!table.children.length){
      table.innerHTML=m.points.map((d,j)=>`<button data-point="${j}"><span>${d.stock}</span><span>${d.observed}</span><span></span><span></span><span></span></button>`).join('');
    }
    m.points.forEach((d,j)=>{
      const btn=table.children[j],sign=d.residual>1e-10?'+':'';
      btn.setAttribute('aria-pressed',String(j===m.selected));
      btn.setAttribute('aria-label',`第 ${j+1} 次，存量 ${d.stock} 吨，观测 ${d.observed} 吨，预测 ${fmt(d.predicted)} 吨，残差 ${fmt(d.residual)} 吨，平方 ${fmt(d.square)} 吨平方`);
      btn.children[2].textContent=fmt(d.predicted);
      btn.children[3].textContent=sign+fmt(d.residual);
      btn.children[3].style.color=Math.abs(d.residual)<1e-10?mint:d.residual>0?orange:'#bd9aff';
      btn.children[4].textContent=fmt(d.square)
    });
    const sumGG=m.points.reduce((s,d)=>s+d.observed**2,0);
    const gap=m.sumUU*(m.r-m.bestRate)**2;
    const difference=gap<1e-8?'不到 0.00000001':'约为 '+fmt(gap,8);
    $('proof').innerHTML=`<p>固定容量 K = 200 吨。对每次调查，先算 u = B(1 − B/200)。五个 u 分别为 ${m.points.map(d=>d.u).join('、')}，预测值为 ru。符号 Σ 表示把五次调查的对应项加起来。</p>
    <p>展开每一项再合并，S(r) = Σ(G − ru)² = ${sumGG} − ${2*m.sumUG}r + ${m.sumUU}r²。</p>
    <p>配成平方，S(r) = ${m.sumUU}(r − ${m.sumUG}/${m.sumUU})² + (${sumGG} − ${m.sumUG}²/${m.sumUU})。括号里的平方最小是零，所以 r = ${m.sumUG}/${m.sumUU} ≈ ${m.bestRate.toFixed(7)} 时，S 最小，约为 ${m.minimum.toFixed(7)} 吨²。</p>
    <p>滑块每格为 0.0001，最接近谷底的刻度是 ${m.bestRate.toFixed(4)}。当前平方和与理论最小值的差${difference} 吨²。</p>`
  }
  let lens=-1,forecast=-1;
  const validator=createValidationPlot($('validationPlot'),B=>{
    stop();p[0]=B;render()
  });
  $('lenses').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    stop();lens=Number(b.dataset.lens);render()
  };
  $('reveal').onclick=()=>{stop();setStep(step?0:1)};
  function lesson4(){
    const B=p[0],m=HarborModel.validate(B,step!==0);
    Object.assign(m,{lens,bars:step===2,edges:step===3||m.outside});
    const v=m.validation?.find(d=>d.stock===B);
    const names=['容量模型','四次插值','一样准'];
    const note=forecast<0?'':`你猜的是「${names[forecast]}」。`;
    const heading=['先把四次调查藏起来','让两条曲线做同一份题','每次平均差多少吨？','把曲线延伸到空海'][step];
    const text=[
      '紫线穿过了全部五个白点。蓝线沿用上一层算出的增长系数，允许有些偏差。四个问号下各藏着一次新调查，你更看好谁？',
      note+'四个绿点都没参与建模。这一轮蓝线更准。拖到绿点下方，比较两条线各自偏离了多少。',
      '每次预测和调查结果相差多少吨？把四个差值的绝对值相加再除以 4，就得到平均绝对误差（MAE）。'+
        (lens===0?'蓝柱已放大。点「对比」恢复相同刻度。':lens===1?'紫线在哪两次调查中偏得最远？':'点「容量模型」放大蓝柱。'),
      B===0?'封闭海湾里一条鱼也没有。紫线仍预测净增 10.375 吨。最小的训练鱼量是 20 吨，推到 0 吨已经超出了数据范围。':
        B===200?'达到假定容量 200 吨，净增长应为零。紫线却预测净增 10.375 吨。右端也没有训练点约束它。':
        m.outside?'这里已超出 20 至 180 吨的训练范围，叫作外推。沿橙色区域拖到尽头，再拿海湾的边界条件检验。':
        '四次新调查都在训练范围内。把取样线拖进橙色区域，再看空海和达到容量时各会怎样。'
    ][step];
    const quiz=[
      ['哪条线在四次新调查中平均误差更小？',names,0,''],
      ['这四个点为什么能检验预测能力？',['没参与建模','恰好有四个','都在中间'],0,'画好两条曲线后才拿出这些记录，可避免用同一批数据出题又评分。'],
      ['四次插值在五个旧点上误差为 0，为什么验证误差却更大？',['计算有误','点间仍会偏离'],1,'穿过旧点只约束那五个位置。相邻观测之间，曲线仍可能弯得不合适。'],
      ['在训练范围内验证得好，能保证范围外也准吗？',['能保证','不能保证'],1,'外推还要检验边界和新样本。下一层把容量模型逐年使用，观察 20 年后的两片海。']
    ][step];
    const pairs=points=>'['+points.map(d=>`(${d.stock}, ${d.observed})`).join(', ')+']';
    const code=['from math import prod',`train = ${pairs(m.training)}`,`B = ${B}`,
      'def u(x): return x * (1 - x / 200)',
      'r = sum(u(x)*y for x,y in train) / sum(u(x)**2 for x,y in train)',
      'def bay(x): return r * u(x)','def poly(x):',
      '    return sum(y * prod((x-z)/(a-z) for z,_ in train if z != a)',
      '               for a,y in train)','def mae(f, data):',
      '    return sum(abs(y-f(x)) for x,y in data) / len(data)',
      'models = (bay, poly)','print([round(f(B), 4) for f in models])',
      'print([round(mae(f, train), 4) for f in models])'];
    if(m.validation)code.push(`test = ${pairs(m.validation)}`,'print([round(mae(f, test), 3) for f in models])');
    if(m.bars)code.push('actual = dict(test)[B]','print([round(abs(actual - f(B)), 4) for f in models])');
    const key=[];
    if(lens!==1)key.push(['#65cfff','容量模型']);
    if(lens!==0)key.push(['#c29aff','四次插值']);
    if(!m.bars)key.push([ice,'训练点'],[m.validation?mint:'#8faac5',m.validation?'验证点':'未揭晓']);
    return {m,heading,text,hud:['年初鱼量',B,'吨'],key,rows:[],quiz,code,line:[12,14,17,12][step],
      formula:m.bars?`${B} 吨时的绝对误差`:`${B} 吨时的净增预测`,
      value:(m.bars?v.errors:m.predictions).map(n=>fmt(n)+' 吨')}
  }
  function validationPanel(d){
    const m=d.m,v=m.validation?.find(p=>p.stock===m.stock);
    const c=$('paramSlider0');
    c.min=m.bars?40:0;c.max=m.bars?160:200;c.step=m.bars?40:5;
    $('reveal').textContent=step?'重新遮住':'揭开四点';
    $('limits').textContent=step?lessons[4].limits:'九次调查都是教学模拟数据。我们先固定训练数据、模型和评价方式，另外四个点留到揭晓时再用。';
    $('check0').parentElement.toggleAttribute('data-masked',!step);
    for(const b of $('lenses').children)b.setAttribute('aria-pressed',String(+b.dataset.lens===lens));
    $('substitution').innerHTML=d.value.map((s,i)=>`<span><small>${i?'四次插值':'容量模型'}</small>${s}</span>`).join('');
    for(let i=0;i<2;i++){
      $('train'+i).textContent=(m.trainMAE[i]===0?'0':m.trainMAE[i].toFixed(4))+' 吨';
      $('check'+i).textContent=m.validation?fmt(m.validationMAE[i],3)+' 吨':'待揭晓'
    }
    let note='两条线已确定。揭开四点后，才能比较验证误差。';
    if(m.validation){
      if(m.bars){
        const i=m.lens===0?0:1;
        const terms=m.validation.map(p=>fmt(p.errors[i])).join(' + ');
        note=i?`紫线 MAE = (${terms}) ÷ 4 = ${fmt(m.validationMAE[i],3)} 吨。`:
            `蓝线 MAE ≈ (${terms}) ÷ 4 ≈ ${fmt(m.validationMAE[i],3)} 吨。`
      }else if(m.outside)note='这是外推区域，没有实测点。表中验证误差只来自区间内的四次调查。';
      else if(v)note=`调查净增 ${v.observed} 吨。蓝线差 ${fmt(v.errors[0])} 吨，紫线差 ${fmt(v.errors[1])} 吨。`;
      else note='在 40、80、120 或 160 吨处取样，可核对当次调查的真实净增量。'
    }
    $('scoreNote').textContent=note;
    $('hint').textContent=m.bars?'点选一组误差':m.edges?'橙色区域为外推':'左右拖动取样';
  }
  let year=-1,probe=75,prediction=-1;
  const outcomes=['都能恢复','只有西湾','只有东湾','都未达标'];
  function seekYear(n,playing=false){
    if(!playing)stop();
    year=n;
    const next=year<0?0:year<=1?1:2;
    if(next!==step)choice=next? -1:prediction;
    step=next;render()
  }
  const bayPlot=createBayPlot($('bayPlot'),seekYear,B=>{probe=B;render()},H=>{
    p[1]=H;choice=prediction=-1;render()
  });
  $('bayTime').oninput=e=>seekYear(+e.target.value);
  $('bayTick').onclick=()=>seekYear(year===20?-1:year+1);
  $('bayReturn').onclick=()=>seekYear(year<0?20:year);
  $('baySamples').onclick=e=>{
    const b=e.target.closest('[data-stock]');if(!b)return;
    probe=Number(b.dataset.stock);render()
  };
  function runYears(){
    if(timer){stop();return}
    if(year===20){year=-1;choice=-1}
    function tick(){
      seekYear(year+1,true);
      if(year===20){stop();return}
      timer=setTimeout(tick,year===0?950:year===1?2100:470);playLabel()
    }
    tick()
  }
  $('bayPlay').onclick=runYears;
  function lesson5(){
    const [storm,quota]=p,pair=HarborModel.compareBays(storm,quota);
    const stocks=pair.map(b=>year<0?b.initial:b.stocks[year]);
    const roots=HarborModel.crossings(quota),entry=HarborModel.season(probe,quota);
    const balance=step===3,m={pair,year,probe,storm,quota,stocks,balance,entry,roots};
    const now=pair.map(b=>b.years[Math.max(0,year-1)]);
    const sign=n=>n>0?'增加':n<0?'减少':'不变';
    const change=n=>n===0?'不变':sign(n)+' '+fmt(Math.abs(n))+' 吨';
    const outcome=(pair[0].recovered?0:1)+(pair[1].recovered?0:2);
    const answer=['两湾都达标','只有西湾达标','只有东湾达标','两湾都未达标'][outcome];
    const predictionNote=prediction<0?'':prediction===outcome?'你猜对了。':`你猜的是「${outcomes[prediction]}」。`;
    const conditions=quota===24&&storm===5?'东湾从 75 吨起步，增长不足以补回捕捞，离 80 吨越来越远。西湾从 115 吨起步，增长有余，逐渐靠近 120 吨。80 吨是不稳定平衡，120 吨是稳定平衡。':
      quota===25?'配额线在 100 吨处刚好碰到增长曲线。取 95 和 105 吨试试，两边都在减少，只有右侧会靠近 100 吨。':
      quota>25?'年净增量最多只有 25 吨。配额线高过整条曲线，任何正的存量都会减少。试着把配额降到 25 吨。':
      !quota?'禁捕时，0 吨和 200 吨都不变。只要有鱼且未达到容量，下一年就会增加。':
      `${fmt(roots[0],2)} 吨附近，偏差越变越大，称为不稳定平衡。${fmt(roots[1],2)} 吨附近，偏差逐渐缩小，称为稳定平衡。`;
    const first=year===0?'第 0 年是两湾开始逐年结算的起点。点「走一年」，比较各自的净增量和配额，看看哪边能补回捕走的鱼。':
      `东湾长了 ${fmt(now[0].gain)} 吨，西湾长了 ${fmt(now[1].gain)} 吨。扣掉各自的实捕量，东湾${change(now[0].change)}，西湾${change(now[1].change)}。`;
    const heading=['先猜二十年后的结局',year===0?'第 0 年，从这里出发':'第一年，鱼量怎么变？',
      year===20?'第 20 年，'+answer:`第 ${year} 年 · 从上年接着算`,'哪些鱼量能保持不变？'][step];
    const text=[
      `风暴前，东湾有 80 吨，西湾有 120 吨。两湾一年都能净增 24 吨。${storm?`一场风暴会让两湾各损失 ${storm} 吨。`:'这次没有风暴。'}此后每湾每年的配额为 ${quota} 吨。选好答案，按播放。`,
      first,
      year===20?`${predictionNote}按风暴前鱼量的 95% 算，东湾要达到 76 吨，西湾要达到 114 吨。试试「没有风暴」和「减捕 4 吨」，再看结局。`:
        `上一年留下的鱼，决定了今年能长多少。东湾${change(now[0].change)}，西湾${change(now[1].change)}。拖动时间线可以逐年核对。`,
      conditions
    ][step];
    const direction=now[0].gain-now[1].gain;
    const quiz=[
      ['20 年后，哪一湾能恢复到原先的 95%？',outcomes,-1,''],
      ['风暴后第一年，哪一湾自然净增的鱼更多？',['东湾','西湾','两湾相同'],Math.abs(direction)<1e-9?2:direction>0?0:1,'同一条增长曲线，在 100 吨处最高。第 0 年的存量越接近 100 吨，自然净增越多。'],
      ['下一年要用哪个鱼量算增长？',['风暴前的','本年末的','两湾平均'],1,'当年捕捞后剩下的鱼，才是下一年参与繁殖的鱼。'],
      ['最大年净增长为 25 吨，每年捕 24 吨就一定安全吗？',['一定安全','还要看存量'],1,'当存量低于 80 吨，年净增量就不足 24 吨。下一层再加入丰年和歉年，看看同一个决策会有多大风险。']
    ][step];
    const code=[`loss, H = ${storm}, ${quota}`,'def growth(b): return b * (200 - b) / 400',
      'def advance(b): return max(0, b + growth(b) - H)'];
    if(balance)code.push(`B = ${probe}`,'print(round(growth(B), 4), round(advance(B), 4))',
      'if H <= 25:','    d = 20 * (25 - H)**0.5','    print(sorted({round(100-d, 4), round(100+d, 4)}))',
      'else: print([])');
    else code.push(`year = ${year}  # -1 表示风暴前`,'for initial in (80, 120):',
      '    b = initial if year < 0 else initial - loss','    for _ in range(year):','        b = advance(b)',
      '    print(round(b, 4))','    if year == 20: print(b >= initial * 0.95)');
    return {m,heading,text,quiz,code,line:balance?4:year<1?5:7,rows:[],key:[],hud:['',0,''],
      formula:balance?`${probe} 吨，算一年后的存量`:year<0?'风暴后还剩多少？':year===0?'第 0 年 · 还没捕捞':'年末 = 年初 + 净增 − 实捕',
      value:balance?`${probe} + ${fmt(entry.gain)} − ${fmt(entry.catchT)} ≈ ${fmt(entry.end)}\u00a0吨`:
        (year<0?pair.map(b=>`${b.initial}−${storm}=${b.stocks[0]}`):stocks.map(b=>fmt(b))).map(v=>v+' 吨'),
      now}
  }
  function bayPanel(d){
    const {m,now}=d,{pair,balance,entry,storm,quota}=m;
    $('question').textContent=storm?`同样少了 ${storm} 吨鱼，哪片海能恢复？`:'没有风暴，两湾会怎样？';
    $('bayTransport').hidden=balance;$('baySamples').hidden=!balance;
    $('bayTime').value=year;$('bayTime').style.setProperty('--fill',100*(year+1)/21+'%');
    $('timeText').textContent=year<0?'风暴前':`第 ${year} 年`;
    $('bayTime').setAttribute('aria-valuetext',$('timeText').textContent);
    $('bayTick').textContent=year===20?'复位':year<0?'第 0 年':'走一年';
    $('calc').classList.toggle('compare',!balance);
    $('bayResults').querySelector('table').hidden=balance;
    $('bayMath').hidden=!balance;
    for(const b of $('baySamples').querySelectorAll('[data-stock]'))b.setAttribute('aria-pressed',String(+b.dataset.stock===probe));
    if(balance){
      $('substitution').textContent=d.value;
      const diff=entry.change;
      const note=entry.short>0?`可捕量不足 ${quota} 吨，只捕到 ${fmt(entry.catchT)} 吨。剩下 0 吨后不会自行恢复。`:
        diff===0?'增长刚好抵消捕捞，鱼量不变。':`明年比今年${diff>0?'多':'少'} ${fmt(Math.abs(diff))} 吨。`;
      $('bayNote').textContent=note+(quota===24?'依次点 75、80、85 吨，再对比 115、120、125 吨。再把配额上调 1 吨，交点会怎样？':'拖动橙线，看看配额为 24、25、26 吨时有几个交点。');
      return
    }
    $('substitution').innerHTML=d.value.map((v,i)=>`<span><small>${i?'西湾':'东湾'}</small>${v}</span>`).join('');
    const row=(label,values)=>`<tr><th>${label}</th>${values.map(n=>`<td>${typeof n==='number'?fmt(n):n}</td>`).join('')}</tr>`;
    const rows=year<1?[row('风暴前',[80,120]),row('一次损失',[storm,storm]),row('恢复线',[76,114])]:
      [row('年初',now.map(v=>v.stock)),row('净增',now.map(v=>v.gain)),row('实捕',now.map(v=>v.catchT))];
    if(year===20)rows.push(row('是否达标',pair.map(b=>b.recovered?'达标':'未达标')));
    $('bayRows').innerHTML=rows.join('');
    $('bayNote').textContent=year<1?'恢复标准为第 20 年末达到原存量的 95%。':
      now.some(v=>v.short>0)?'捕不满配额时，只捕现有的鱼。归零后，即使继续给配额也无鱼可捕。':
      year===20?'点「找平衡」，看两湾起步时的增长能否抵消捕捞。':'收支均以吨计，计算时保留完整精度。'
  }
  const riskLab=createRiskLab($('riskPlot'),()=>{stop();render()},n=>{
    stop();p[1]=n;choice=-1;render()
  });
  function lesson6(){return riskLab.lesson(step,p)}
  const memoryLab=createMemoryLab($('memoryPlot'),()=>{stop();choice=-1;render()});
  function lesson7(){return memoryLab.lesson(step,p[0]/100)}
  const flowLab=createFlowLab($('flowPlot'),()=>{stop();choice=-1;render()},j=>{stop();setStep(j)});
  function lesson8(){return flowLab.lesson(step,p[0])}
  const iceLab=createIceLab($('icePlot'),(values={})=>{
    stop();choice=-1;Object.assign(p,values);render()
  });
  function lesson9(){return iceLab.lesson(step,p)}
  const forecastLab=createForecastLab($('forecastPlot'),values=>{
    stop();choice=-1;Object.assign(p,values);render()
  });
  function lesson10(){return forecastLab.lesson(step,p)}
  const fleetLab=createFleetLab($('fleetPlot'),()=>{stop();choice=-1;render()});
  function lesson11(){return fleetLab.lesson(step,p[0])}
  const eulerLab=createEulerLab($('eulerPlot'),n=>{
    stop();choice=-1;if(n!==undefined)p[0]=n;render()
  });
  function lesson12(){return eulerLab.lesson(step,p[0])}
  const chaseLab=createChaseLab($('chasePlot'),(initial,playing)=>{
    if(!playing)stop();
    if(initial){p=initial;choice=-1}
    render()
  });
  function lesson13(){return chaseLab.lesson(step,...p)}
  const stockLab=createStockLab($('stockPlot'),minimum=>{
    stop();choice=-1;
    if(minimum!==undefined)p[1]=minimum;
    render()
  });
  function lesson14(){return stockLab.lesson(step,...p)}
  const hearingLab=createHearingLab($('hearingPlot'),(index,value)=>{
    choice=-1;
    if(index!==undefined)p[index]=value;
    render()
  },()=>setStep(0));
  function lesson15(){return hearingLab.lesson(step,...p)}
  const atlas=createAtlas(lessons);
  let lessonReady=false,onMap=false;
  function ensureScene(){
    if(!scene)try{scene=harborScene($('world'))}catch(e){console.warn('3D',e);fallback()}
  }
  function enterMap(id){
    if(onMap){atlas.show(id);return}
    stop();onMap=true;
    if(wire)toggleWire();
    $('course').hidden=$('atlasLink').hidden=true;
    $('atlas').hidden=$('atlasBack').hidden=false;
    $('atlasBack').href='#layer'+layer;
    $('atlasBack').textContent=lessonReady?'返回第 '+layer+' 层':'从第一网开始';
    $('atlasSea').insertBefore($('world'),$('atlasPorts'));
    $('world').tabIndex=-1;$('world').setAttribute('aria-hidden','true');
    atlas.show(id);
    ensureScene();
    if(scene)try{scene.update({layer:'map',plot:atlas})}catch(e){console.warn(e);fallback()}
    if(!scene){$('world').replaceChildren();atlas.draw(null,null)}
    window.scrollTo(0,0)
  }
  function init(){
    const method=HarborAtlas.parse(location.hash);
    if(method!==null){enterMap(method);return}
    const dest=Math.max(0,lessons.findIndex((_,j)=>location.hash==='#layer'+j));
    $('atlasLink').href='#map/'+dest;
    if(onMap){
      onMap=false;atlas.close();
      $('atlas').hidden=$('atlasBack').hidden=true;
      $('course').hidden=$('atlasLink').hidden=false;
      $('stage').prepend($('world'));
      // Returning to the same experiment keeps its controls and answer.
      if(lessonReady&&dest===layer){
        document.title=lessons[layer].label+' · 从一网鱼到一座渔港';
        $('world').tabIndex=layer>=2?-1:0;
        $('world').setAttribute('aria-hidden',String(layer>=2));
        render();window.scrollTo(0,0);return
      }
    }
    stop();layer=dest;lessonReady=true;step=0;choice=-1;
    const l=lessons[layer];p=l.cases[0].slice(2);
    ['intro','label','topic','limits'].forEach(k=>$(k).textContent=l[k]);$('question').textContent=l.title;
    document.title=l.label+' · 从一网鱼到一座渔港';
    lessons.forEach((_,j)=>$('nav'+j).removeAttribute('aria-current'));
    $('nav'+layer).setAttribute('aria-current','page');
    $('stage').classList.toggle('measure',layer===1);
    $('stage').classList.toggle('growth',layer===2);
    $('growthPlot').hidden=layer!==2;
    $('stage').classList.toggle('fitting',layer===3);
    ['fitPlot','fitTools','derivation','observations'].forEach(id=>$(id).hidden=layer!==3);
    $('stage').classList.toggle('validating',layer===4);
    $('stage').classList.toggle('twins',layer===5);
    ['bayPlot','bayStrip','bayResults','bayMath'].forEach(id=>$(id).hidden=layer!==5);
    $('play').hidden=layer===5||layer===13||layer===15;
    $('stage').classList.toggle('hearing',layer===15);
    ['hearingPlot','hearingStrip','hearingStats','hearingMath','hearingMethod'].forEach(id=>$(id).hidden=layer!==15);
    $('hearingRecord').hidden=$('hearingWeather').hidden=true;
    $('presets').parentElement.hidden=false;
    if(layer===15)hearingLab.enter(0,true);
    $('stage').classList.toggle('forecasting',layer===10);
    $('stage').classList.remove('pricing');
    ['forecastPlot','forecastStrip','forecastStats','forecastMath','forecastExtra'].forEach(id=>$(id).hidden=layer!==10);
    if(layer===10)forecastLab.enter(0,true);
    $('stage').classList.toggle('fleets',layer===11);
    ['fleetPlot','fleetStrip','fleetStats','fleetMath','fleetJoint'].forEach(id=>$(id).hidden=layer!==11);
    if(layer===11)fleetLab.enter(0,true);
    $('stage').classList.toggle('reserving',layer===14);
    ['stockPlot','stockStrip','stockStats','stockMath','stockCheck'].forEach(id=>$(id).hidden=layer!==14);
    if(layer===14)stockLab.enter(0,true);
    $('stage').classList.toggle('chasing',layer===13);
    ['chasePlot','chaseStrip','chaseStats','chaseMath','chaseCheck'].forEach(id=>$(id).hidden=layer!==13);
    if(layer===13)chaseLab.enter(0,true);
    $('stage').classList.toggle('slicing',layer===12);
    ['eulerPlot','eulerStrip','eulerStats','eulerMath','eulerCheck'].forEach(id=>$(id).hidden=layer!==12);
    if(layer===12)eulerLab.enter(0,true);
    $('stage').classList.remove('sorting');
    $('sliders').classList.remove('iceOnly');
    $('stage').classList.toggle('allocation',layer===9);
    ['icePlot','iceTools','iceStrip','iceStats','iceMath'].forEach(id=>$(id).hidden=layer!==9);
    if(layer===9)iceLab.enter(0,p);
    $('stage').classList.toggle('shipping',layer===8);
    ['flowPlot','flowTools','flowStrip','flowStats','flowMath'].forEach(id=>$(id).hidden=layer!==8);
    if(layer===8)flowLab.enter(0);
    $('stage').classList.toggle('memory',layer===7);
    ['memoryPlot','memoryStrip','memoryStats','memoryMath'].forEach(id=>$(id).hidden=layer!==7);
    if(layer===7)memoryLab.enter(0);
    $('stage').classList.toggle('risk',layer===6);
    ['riskPlot','riskStrip','riskTools','riskStats','riskMath'].forEach(id=>$(id).hidden=layer!==6);
    riskLab.reset();if(layer===6)riskLab.enter(0,p,true);
    year=prediction=-1;probe=75;bayPlot.reset();
    $('calc').classList.toggle('compare',layer===4);
    ['validationPlot','validationTools','scores','validationMath'].forEach(id=>$(id).hidden=layer!==4);
    $('accounts').hidden=layer>=3;
    forecast=lens=-1;validator.reset();
    $('world').tabIndex=layer>=2?-1:0;
    $('world').setAttribute('aria-hidden',String(layer>=2));
    lossView=zoom=squares=false;selected=2;fitPlot.reset();
    plotView(false);
    $('steps').innerHTML=l.steps.map((t,j)=>`<button data-s="${j}"><b>0${j+1}</b>${t}</button>`).join('');
    $('sliders').style.setProperty('--cols',l.controls.length);
    $('sliders').innerHTML=l.controls.map(([n,u,min,max,inc=1],j)=>`<label><span><span id="param${j}">${n}</span><output id="val${j}"></output></span><input type="range" min="${min}" max="${max}" step="${inc}" aria-label="${n}" id="paramSlider${j}"></label>`).join('');
    l.controls.forEach((c,j)=>$('paramSlider'+j).oninput=e=>{
      stop();if(layer!==4)choice=-1;p[j]=Number(e.target.value);
      if(layer===5){prediction=-1;if(step===3&&j===0)probe=80-p[0]}
      if(!layer)step=Math.max(step,j);
      render()
    });
    $('presets').innerHTML=l.cases.map(([name],j)=>`<button data-case="${j}">${name}</button>`).join('');
    ensureScene();
    $('motion').hidden=!!layer||!scene;
    $('wire').hidden=layer>=2||!scene;
    $('camera').hidden=!scene||layer>=3;
    $('split').hidden=layer!==2||!scene;
    $('fallback').hidden=!!scene||layer>=2;
    if(wire)toggleWire();render();window.scrollTo(0,0);
  }
  function fallback(){
    scene=null;$('fallback').hidden=layer>=2;
    plotView(false);$('split').hidden=true;
    $('wire').hidden=$('camera').hidden=$('motion').hidden=true;$('hint').textContent='';
  }
  function flat(m){
    let shapes='';
    if(!layer){
      const number=[p[0],m.available,m.catchT,m.end][step];
      shapes=Array.from({length:Math.ceil(number/4)},(_,j)=>`<g transform="translate(${55+j%10*56},${78+Math.floor(j/10)*32})"><path fill="${step===2?orange:mint}" d="M-14 0Q0-15 18 0Q0 15 -14 0L-22 8V-8Z"/></g>`).join('')
    }else shapes=m.lengths.map((L,j)=>`<g transform="translate(310 ${m.lengths.length===1?148:105+j*79}) scale(${L/50})"><path d="M-95 0Q0-55 115 0Q0 55-95 0L-126 28L-116 0L-126-28Z" fill="${j?mint:ice}"/><circle cx="78" cy="-4" r="4" fill="#112639"/></g>`).join('');
    $('world').innerHTML=`<svg viewBox="0 0 620 300" width="100%" height="100%">${shapes}</svg>`;
  }
  function lesson0(){
    const [B,G,H]=p,m=HarborModel.ledger(...p);
    const heading=['先数一数，海里有多少鱼','把今年多出来的鱼加进去','配额是上限，鱼够吗？','把留下的鱼记到下一年'][step];
    const text=[
      `在同一时刻清点，东湾共有 ${B} 吨鱼。这个数叫存量。先记好起点，再看一年里发生了什么。`,
      `一年里自然增长的部分扣除自然死亡后，还多了 ${G} 吨。绿色鱼形代表新增量，和年初的鱼合起来共有 ${m.available} 吨。`,
      m.short?`配额有 ${H} 吨，海里却只有 ${m.available} 吨。即使把鱼全捕走，仍有 ${m.short} 吨配额用不上。`:`网里最多能带走 ${H} 吨。海里有 ${m.available} 吨，所以本年实捕 ${m.catchT} 吨。把配额调高，再试试「配额落空」。`,
      `${m.change===0?'这一年净增恰好抵消了捕捞。':`这一年鱼量比年初${m.change>0?'多':'少'}了 ${Math.abs(m.change)} 吨。`}明年的期初存量是 ${m.end} 吨，明年的净增还得重新调查。`
    ][step];
    return {m,heading,text,
      hud:[['年初存量',B],['捕捞前存量',m.available],['实际捕捞',m.catchT],['年末存量',m.end]][step].concat('吨'),
      formula:['存量 B　·　在某个时刻清点','可捕量 = 年初存量 + 净增量','实捕 = min(配额, 可捕量)','年末 = 年初 + 净增 − 实捕'][step],
      value:[`B = ${B} 吨`,`${B} + ${G} = ${m.available} 吨`,`min(${H}, ${m.available}) = ${m.catchT} 吨`,`${B} + ${G} − ${m.catchT} = ${m.end} 吨`][step],
      rows:[['年初存量',B,ice],['自然净增',G,mint],['实际捕走',m.catchT,orange],['年末余量',m.end,blue]],
      key:step===2?[[ice,'留下'],[orange,'本次捕走']]:step===1?[[ice,'年初'],[mint,'新增']]:[[ice,'每个完整鱼形约 4 吨']],
      quiz:['若年初有 10 吨，净增 2 吨，配额有 24 吨，最多能捕多少？',['2 吨','12 吨','24 吨'],1,'先算可捕量 10 + 2 = 12 吨，实捕取它与 24 吨中的较小值。'],
      code:[`B, G, H = ${B}, ${G}, ${H}`,'available = B + G','caught = min(H, available)','end = available - caught','print(caught, end)'],line:step}
  }
  function lesson1(){
    const [L,N]=p,m=HarborModel.measure(L,N,step===3),q=fmt(L/40);
    const [a,b]=m.lengths;
    const heading=['从一条称过的鱼开始','长度变化，三个方向一起变','把一条鱼换算成整群鱼','平均长度，能代表平均重量吗？'][step];
    const text=[
      `量尺从尾尖到鱼嘴。这条样本长 ${L} 厘米，是参照鱼的 ${q} 倍。试着切到「长度翻倍」，再转动画面看鱼身的厚度。`,
      `长、宽、厚都变成原来的 ${q} 倍。体积变为 ${fmt(m.factor)} 倍，密度相同，重量也就变成 ${fmt(m.factor)} 倍。${L===80?'方框里的 8 个小格展示了这个倍数。':''}`,
      `先假设所有鱼都一样长。每条鱼约重 ${fmt(m.mean)} 千克，乘上 ${N} 万条，再除以 1000，就得到海湾的存量。`,
      `上方小鱼长 ${a} 厘米，下方大鱼长 ${b} 厘米，各占一半。若都按 ${L} 厘米来算，只得到 ${fmt(m.naive)} 吨，比逐组估重少了 ${fmt(m.error)} 吨。`
    ][step];
    const code=[`L, n = ${L}, ${N} * 10000`,'def kg(x): return 0.8 * (x/40)**3',step===3?'mean = (kg(L-10) + kg(L+10)) / 2':'mean = kg(L)','tonnes = n * mean / 1000','print(round(tonnes, 5))'];
    return {m,heading,text,hud:step===3?['分组估重',fmt(m.stock),'吨']:step===2?['鱼群总重',fmt(m.stock),'吨']:['单鱼重量',fmt(m.mean),'千克'],
      formula:['长度比 = 样本长度 ÷ 40','重量 = 0.8 × 长度比³','总吨数 = 单鱼千克数 × 条数 ÷ 1000','先分别估重，再按数量求平均'][step],
      value:[`${L} ÷ 40 = ${q}`,`0.8 × ${q}³ ≈ ${fmt(m.mean)} 千克`,`${fmt(m.mean)} × ${N*10000} ÷ 1000 ≈ ${fmt(m.stock)} 吨`,`(${fmt(m.weights[0])} + ${fmt(m.weights[1]||0)}) ÷ 2 ≈ ${fmt(m.mean)} 千克`][step],
      rows:step===3?[['按均长算',m.naive,orange],['按组算',m.stock,mint],['漏算',m.error,blue]]:[['参照总重',N*8,ice],['按长度正比',N*8*L/40,orange],['按体积正比',m.stock,mint]],
      key:[[mint,step===3?`量尺对应大鱼 · ${b} 厘米`:`尾尖至吻端 · ${L} 厘米`]],
      quiz:['参照鱼长 40 厘米、重 0.8 千克。同形、同密度的 80 厘米鱼有多重？',['1.6 千克','3.2 千克','6.4 千克'],2,'三个方向都扩大 2 倍，所以要乘 2 × 2 × 2，得到 6.4 千克。'],
      code,line:[0,1,3,2][step]}
  }
  function lesson2(){
    const [B]=p, m=HarborModel.growth(B), [fixed,rate,limited]=m.values;
    const colors=plot.colors;
    const sampling={
      80:'三种预测都等于 24 吨。回到这条记录，仍然看不出哪一种解释更好。',
      120:'紫线预测净增 36 吨，橙线和绿线却都给出 24 吨。只看最高与最低的差距，会漏掉这次重合。',
      160:'三种预测两两分开。再试 120 吨，看看哪两条重合。通过两个边界只能暂时保留绿线，还得用新数据检验它的弯曲程度。',
      200:'在这 201 个取样点中，这里的最小间距最大，达到 24 吨。不过，检验绿线怎样弯，还得在空湾和满湾之间取样。'
    };
    const heading=['一个点，三种解释','海里一条鱼也没有呢？','海湾装得下多少鱼？','下一次，去哪里采样？'][step];
    const text=[
      B===80?'三条线在这里相交。每年固定增加 24 吨、每年增加三成、随拥挤程度减速，都能解释这条记录。试着把取样线拖到左端。':
        `年初有 ${B} 吨鱼，三位船长的预测最多相差 ${fmt(m.spread)} 吨。只有 80 吨时的净增量来自调查，其他彩点都是模型预测。`,
      B===0?'湾外没有鱼游进来。海里已经没鱼了，明年谁来繁殖？橙线仍预测净增 24 吨，所以固定增长不符合这个条件。':
        `现在等比例模型预测净增 ${fmt(rate)} 吨。把年初鱼量降到 0 吨，看看哪条线仍然离地。封闭海湾没有外来补充。`,
      B===200?'假设 200 吨是环境容量，此时出生与死亡相抵。紫线仍预测净增 60 吨，只有绿线回到 0，符合两个边界。':
        `绿线把拥挤算进去了。年初有 ${B} 吨鱼，离容量上限还差 ${200-B} 吨。把鱼量调到 200 吨，看看哪条线落回 0。`,
      sampling[B]??
        (m.closest===0?'这里至少有两种预测重合。':'这里三种预测各不相同。')+'把三种预测从小到大排列，看看最近的两个数相差多少。差距越大，越容易用观测区分。'
    ][step];
    const quiz=[
      ['只凭 80 吨净增 24 吨这条记录，能选出唯一的模型吗？',['能，选橙线','能，选绿线','还不能'],2,'三种模型在这个点的预测都是 24 吨。换一个起点才能看出差别。'],
      ['没有外来补充，年初鱼量为 0 时，哪条线最先出局？',['固定增长','等比例增长','容量受限'],0,'固定增长始终给出 24 吨，另外两条线都从 0 出发。'],
      ['哪种模型在空湾和达到环境容量时，净增量都为 0？',['固定增长','容量受限','等比例增长'],1,'B 为 0 或 200 时，绿线公式中都有一个因子为 0。其他鱼量还要再验证。'],
      ['下面哪个起点能让三种预测互不相同？',['80 吨','120 吨','160 吨'],2,
        ['三条线在同一点相交。换个起点再试。','橙线和绿线仍然重合。试试更大的鱼量。','分别净增 24、48、16 吨。下一层用观测数据估计绿线里的 0.5。'][choice]]
    ][step];
    const code=[`B = ${B}`,'fixed = 24','rate = 0.3 * B','limited = 0.5 * B * (1 - B / 200)',
      'values = [fixed, rate, limited]','print([round(x, 4) for x in values])','a, b, c = sorted(values)',
      step===3?'print(round(min(b - a, c - b), 4))':'print(round(c - a, 4))'];
    return {m,heading,text,hud:['年初鱼量',B,'吨'],
      formula:step===3?'最近两种预测相差多少？':'净增量 G · 最高预测 − 最低预测',
      value:step===3?`最小间距 = ${fmt(m.closest)} 吨`:`${fmt(Math.max(...m.values))} − ${fmt(Math.min(...m.values))} = ${fmt(m.spread)} 吨`,
      rows:[['固定　24',fixed,colors[0]],['比例　0.3B',rate,colors[1]],['容量　0.5B(1 − B/200)',limited,colors[2]]],
      key:['固定','比例','容量'].map((name,i)=>[colors[i],`${name} ${fmt(m.values[i])} 吨`]),
      quiz,code,line:[5,1,3,7][step]}
  }
  function render(){
    if(onMap)return;
    const l=lessons[layer],d=[lesson0,lesson1,lesson2,lesson3,lesson4,lesson5,lesson6,lesson7,lesson8,lesson9,lesson10,lesson11,lesson12,lesson13,lesson14,lesson15][layer]();
    if(layer)$('question').textContent=l.title;
    else $('question').textContent='配额 '+p[2]+' 吨，明年还剩多少鱼？';
    const [label,val,unit]=d.hud;
    $('hudlabel').textContent=label;$('hudvalue').innerHTML=`${val}<small>${unit}</small>`;
    $('heading').textContent=d.heading;$('explain').textContent=d.text;$('count').textContent=`0${step+1} / 04`;
    $('formula').textContent=d.formula;
    if(layer<4||layer>=7)$('substitution').textContent=d.value;
    const mx=layer===2?60:Math.max(1,...d.rows.map(r=>r[1]));
    $('accounts').classList.toggle('predictions',layer===2);
    $('accounts').innerHTML=d.rows.map(([n,v,c])=>`<div class="row" style="--color:${c}"><span>${n}</span><div class="line"><i style="width:${100*v/mx}%"></i></div><b>${fmt(v,layer===2?4:3)} 吨</b></div>`).join('');
    $('legend').innerHTML=d.key.map(([c,s])=>`<span><i style="background:${c}"></i>${s}</span>`).join('');
    $('hint').textContent=layer===2?(separate?'拖圆点取样 · 拖空白处旋转':scene?'拖动虚线取样':'平面图 · 拖动虚线取样'):scene?'拖动旋转 · 滚轮缩放':'';
    if(layer===3)fitPanel(d.m);
    if(layer===4)validationPanel(d);
    if(layer===5){bayPanel(d);playLabel()}
    if(layer===6)riskLab.panel(d);

    $('param0').textContent=layer===1&&step===3?'平均鱼长':l.controls[0][0];
    $('paramSlider0').setAttribute('aria-label',$('param0').textContent);
    l.controls.forEach(([,u,min,max],j)=>{
      const el=$('paramSlider'+j);el.value=p[j];el.style.setProperty('--fill',100*(p[j]-el.min)/(el.max-el.min)+'%');$('val'+j).textContent=layer===3?p[j].toFixed(4):p[j]+' '+u;
    });
    const [ask,options,correct,why]=d.quiz;
    if($('guess').textContent!==ask){
      $('guess').textContent=ask;
      $('choices').innerHTML=options.map((v,j)=>`<button data-answer="${j}">${v}</button>`).join('')
    }
    $('reply').className=choice===correct?'good':'';
    $('reply').textContent=choice<0?'':(choice===correct?'答对了。':'再想一步。')+why;
    if(layer===4&&step===0){
      $('reply').className='';
      $('reply').textContent=choice<0?'':'已记下你的判断。揭开四点，看看结果。'
    }
    if(layer===5&&step===0){
      $('reply').className='';
      $('reply').textContent=choice<0?'':'你选了「'+outcomes[choice]+'」。按播放，跟到第 20 年再核对。'
    }
    function mark(parent,check){
      [...$(parent).children].forEach((btn,j)=>{btn.classList.toggle('active',check(j));btn.setAttribute('aria-pressed',String(check(j)))})
    }
    mark('steps',j=>step===j);mark('choices',j=>choice===j);
    mark('presets',j=>(layer!==6||riskLab.isDefault())&&l.cases[j].slice(2).every((v,k)=>v===p[k])&&((layer!==1&&layer!==4)||l.cases[j][1]===step));
    $('back').disabled=step===0&&!layer;
    $('back').textContent=step===0&&layer?'回到第 '+(layer-1)+' 层':'上一步';
    $('advance').textContent=step===3?(layer<lessons.length-1?'进入第 '+(layer+1)+' 层':'填写听证记录'):'下一步';
    if(layer===7)memoryLab.panel(d);
    if(layer===8)flowLab.panel(d);
    if(layer===9)iceLab.panel(d);
    if(layer===10)forecastLab.panel(d);
    if(layer===11)fleetLab.panel(d);
    if(layer===12)eulerLab.panel(d);
    if(layer===13)chaseLab.panel(d);
    if(layer===14)stockLab.panel(d);
    if(layer===15)hearingLab.panel(d);
    if(layer===4&&step===0)$('advance').textContent='揭开四点';
    if(layer===5&&step<3)$('advance').textContent=['看第一年','看第 20 年','找平衡点'][step];
    $('copy').textContent='复制代码';$('python').textContent=pythonSource=d.code.join('\n');
    if(window.NV)NV.code($('python'),d.code.map(s=>[s]),[d.line]);
    $('motion').innerHTML=icon(motionOff);
    $('motion').title=motionOff?'恢复场景动效':'暂停场景动效';$('motion').setAttribute('aria-label',$('motion').title);
    const chart=layer===2?plot:layer===3?fitPlot:layer===4?validator:layer===5?bayPlot:layer===6?riskLab:layer===7?memoryLab:layer===8?flowLab:layer===9?iceLab:layer===10?forecastLab:layer===11?fleetLab:layer===12?eulerLab:layer===13?chaseLab:layer===14?stockLab:layer===15?hearingLab:null;
    if(scene)try{scene.update({layer,p,step,m:d.m,plot:chart})}catch(e){console.warn(e);fallback()}
    if(!scene){
      if(chart){$('world').replaceChildren();chart.draw(d.m,null)}
      else flat(d.m)
    }
  }
  new ResizeObserver(()=>{if(layer===2&&!scene)plot.draw(HarborModel.growth(p[0]),null)}).observe($('growthPlot'));
  new ResizeObserver(()=>{if(layer===3&&!scene)fitPlot.draw(lesson3().m,null)}).observe($('fitPlot'));
  new ResizeObserver(()=>{if(layer===4&&!scene)validator.draw(lesson4().m,null)}).observe($('validationPlot'));
  new ResizeObserver(()=>{if(layer===5&&!scene)bayPlot.draw(lesson5().m,null)}).observe($('bayPlot'));
  new ResizeObserver(()=>{if(layer===6&&!scene)riskLab.draw(lesson6().m,null)}).observe($('riskPlot'));
  new ResizeObserver(()=>{if(layer===7&&!scene)memoryLab.draw(lesson7().m,null)}).observe($('memoryPlot'));
  new ResizeObserver(()=>{if(layer===8&&!scene)flowLab.draw(lesson8().m,null)}).observe($('flowPlot'));
  new ResizeObserver(()=>{if(layer===9&&!scene)iceLab.draw(lesson9().m,null)}).observe($('icePlot'));
  new ResizeObserver(()=>{if(layer===10&&!scene)forecastLab.draw(lesson10().m,null)}).observe($('forecastPlot'));
  new ResizeObserver(()=>{if(layer===11&&!scene)fleetLab.draw(lesson11().m,null)}).observe($('fleetPlot'));
  new ResizeObserver(()=>{if(layer===12&&!scene)eulerLab.draw(lesson12().m,null)}).observe($('eulerPlot'));
  new ResizeObserver(()=>{if(layer===13&&!scene)chaseLab.draw(lesson13().m,null)}).observe($('chasePlot'));
  new ResizeObserver(()=>{if(layer===14&&!scene)stockLab.draw(lesson14().m,null)}).observe($('stockPlot'));
  new ResizeObserver(()=>{if(layer===15&&!scene)hearingLab.draw(lesson15().m,null)}).observe($('hearingPlot'));
  function setStep(j,preset=false){
    const prior=step;step=j;
    if(layer===15){choice=-1;hearingLab.enter(step,preset)}
    if(layer===9){choice=-1;iceLab.enter(step,p)}
    if(layer===10){choice=-1;forecastLab.enter(step)}
    if(layer===11){choice=-1;fleetLab.enter(step,preset)}
    if(layer===12){choice=-1;eulerLab.enter(step)}
    if(layer===13){choice=-1;chaseLab.enter(step)}
    if(layer===14){
      choice=-1;
      const examples=lessons[layer].cases;
      if(!preset&&step<3&&examples.some(a=>a[2]===p[0]&&a[3]===p[1]))p=examples[step].slice(2);
      stockLab.enter(step)
    }
    if(layer===6){choice=-1;riskLab.enter(step,p,preset)}
    if(layer===7){choice=-1;memoryLab.enter(step)}
    if(layer===8){choice=-1;flowLab.enter(step,preset,p[0])}
    if(layer===5){
      choice=j===0?prediction:-1;
      if(j<3)year=[-1,1,20][j];else probe=80-p[0]
    }
    if(layer===4){
      choice=-1;lens=-1;
      if(!j)forecast=-1;
      const nearest=Math.max(40,Math.min(160,40*Math.round(p[0]/40)));
      p[0]=[80,40,prior===1?nearest:40,0][j];
    }
    if(layer===2){p[0]=lessons[layer].samples[j];choice=-1}
    if(layer===3){
      choice=-1;lossView=j>=2;zoom=j===3;squares=j===1;selected=2;
      if(j===0)p[0]=.38;
      if(j===1)p[0]=.68;
      if(j===3)p[0]=.5003;
      fitPlot.reset()
    }
    render()
  }
  function stop(){if(layer===15)hearingLab.pause();if(layer===13)chaseLab.pause();if(layer===8)flowLab.pause();if(layer===5)clearTimeout(timer);else clearInterval(timer);timer=0;playLabel()}
  function playLabel(){
    $('bayPlay').textContent=timer?'暂停':year===20?'重播':'播放';
    $('bayPlay').setAttribute('aria-label',timer?'暂停模拟':year===20?'重播 20 年':'播放 20 年');
    $('play').innerHTML=icon(!timer);$('play').title=timer?'暂停步骤':'播放步骤';
    $('play').setAttribute('aria-label',$('play').title)
  }
  function forward(){
    if(layer===11&&step===1&&fleetLab.advance()){choice=-1;render();return}
    if(layer===7&&step===1&&memoryLab.reveal()){choice=-1;render();return}
    setStep(step+1)
  }
  $('play').onclick=()=>{
    if(timer){stop();return}
    if(step===3)setStep(0);else forward();
    if(step!==3)timer=setInterval(()=>{forward();if(step===3)stop()},2500);
    playLabel()
  };
  $('back').onclick=()=>{stop();if(step)setStep(step-1);else location.hash='layer'+(layer-1)};
  $('advance').onclick=()=>{
    stop();
    if(step<3)forward();
    else if(layer<lessons.length-1)location.hash='layer'+(layer+1);
    else{
      $('hearingDoubt').focus({preventScroll:true});
      $('hearingRecord').scrollIntoView({block:'center'})
    }
  };
  $('steps').onclick=e=>{let b=e.target.closest('button');if(b){stop();setStep(+b.dataset.s)}};
  $('presets').onclick=e=>{
    let b=e.target.closest('button');if(!b)return;
    stop();const [,s,...values]=lessons[layer].cases[+b.dataset.case];
    p=values;choice=-1;
    if(layer===8){setStep(step||s,true);return}
    if(layer===7||layer===12||layer===13){render();return}
    if(layer===6){setStep(s,true);return}
    if(layer===11){setStep(s,true);return}
    if(layer===14){setStep(step===3?3:s,true);return}
    if(layer===5){prediction=-1;probe=80-p[0];render();return}
    if(layer===3){render();return}
    setStep(s);scene?.home()
  };
  $('choices').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    stop();choice=+b.dataset.answer;
    if(layer===2&&step===3)p[0]=[80,120,160][choice];
    if(layer===4&&step===0)forecast=choice;
    if(layer===5&&step===0)prediction=choice;
    render()
  };
  function toggleWire(){wire=!wire;scene?.wire(wire);$('wire').setAttribute('aria-pressed',String(wire))}
  $('wire').onclick=toggleWire;
  $('split').onclick=()=>{stop();plotView(!separate);render()};
  $('camera').onclick=()=>{
    if(layer===2){stop();plotView(separate);setStep(step)}
    else scene?.home()
  };
  $('motion').onclick=()=>{motionOff=!motionOff;scene?.pause(motionOff);render()};
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(pythonSource);$('copy').textContent='已复制'}
    catch{let range=document.createRange();range.selectNodeContents($('python'));let s=getSelection();s.removeAllRanges();s.addRange(range);$('copy').textContent=document.execCommand('copy')?'已复制':'已选中，请复制'}
  };

  addEventListener('hashchange',init);init()
})();
