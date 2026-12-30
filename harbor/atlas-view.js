window.createAtlas=function(lessons){
  'use strict';
  const $=id=>document.getElementById(id),{entries,groups,practice}=HarborAtlas;
  const dialog=$('atlasPractice'),ports=$('atlasPorts');
  const number=n=>String(n).padStart(2,'0');
  const lessonName=id=>lessons[id].label.split('　/　')[1];
  const icons=[
    'M3 16 16 3l5 5L8 21Zm5-5 3 3m1-7 3 3',
    'M3 3v18h18M6 17l5-7 4 3 6-9M7 8h1m10 9h1',
    'M2 13h5l3-9 4 16 3-9h5',
    'M3 4h5v5H3zm13 0h5v5h-5zM9.5 15h5v5h-5zM5.5 9v3H18V9m-6 3v3',
    'M3 4h13v10H9l-5 4v-4H3zm15 4h3v10h-2v3l-4-3h-4',
    'M12 2 3 5v6q0 7 9 11 9-4 9-11V5zm-5 9 4 4 6-7'
  ];
  let selected=-1,trial=0;
  $('evidence').innerHTML=groups.map(([label],i)=>
    `<button data-family="${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg>${label}</button>`).join('');
  ports.innerHTML=entries.map(({id,short,method})=>
    `<button class="atlasPort" data-id="${id}" aria-label="第 ${id} 层，${method}" title="${lessons[id].title}"><b>${number(id)}</b><span>${short}</span></button>`).join('');
  const art=createAtlasArt($('atlasSea'),$('atlasCoast'));
  function show(id){
    const item=entries[id],{group,next}=item;
    if(entries[selected]?.group!==group){
      $('goals').innerHTML=groups[group][1].map(i=>`<button data-id="${i}">${entries[i].goal}</button>`).join('')
    }
    selected=id;
    for(const button of $('evidence').children)button.setAttribute('aria-pressed',+button.dataset.family===group);
    for(const button of $('goals').children)button.setAttribute('aria-pressed',+button.dataset.id===id);
    for(const button of ports.children){
      const i=+button.dataset.id;
      button.classList.toggle('related',entries[i].group===group);
      button.setAttribute('aria-pressed',i===id)
    }
    $('atlasNumber').textContent='第 '+id+' 层';
    $('atlasLesson').textContent=lessonName(id);
    $('atlasMethod').textContent=item.method;
    $('atlasQuestion').textContent=lessons[id].title;
    $('atlasWhy').textContent=item.reason;
    $('atlasRule').textContent=item.rule;
    $('atlasCounter').textContent=item.example;
    $('atlasData').textContent=item.collect;
    $('atlasGo').href='#layer'+id;
    $('atlasGo').textContent='进入第 '+id+' 层实验　→';
    $('atlasNext').textContent='接着看　第 '+next+' 层 · '+entries[next].short+'　↗';
    document.title=item.method+' · 建模方法全景地图';
    art.layout(id)
  }
  // Changing a filter refines this page. Opening an experiment is a new
  // history entry, so Back restores the exact selection.
  function choose(id,focus=false){
    const hash='#map/'+id;
    if(location.hash!==hash){
      try{history.replaceState(history.state,'',hash)}catch{location.replace(hash)}
    }
    show(id);
    if(focus){
      $('atlasMethod').focus({preventScroll:true});
      $('atlasGuide').scrollIntoView({block:'nearest'})
    }
  }
  $('evidence').onclick=e=>{
    const b=e.target.closest('button');
    if(b&&entries[selected].group!==+b.dataset.family)choose(groups[+b.dataset.family][1][0])
  };
  for(const el of [ports,$('goals')])el.onclick=e=>{
    const b=e.target.closest('button');
    if(b)choose(+b.dataset.id,el===ports&&matchMedia('(max-width: 900px)').matches)
  };
  $('atlasNext').onclick=()=>choose(entries[selected].next,true);
  $('findPorts').onclick=()=>{
    ports.children[selected].focus({preventScroll:true});
    $('atlasSea').scrollIntoView({block:'start'})
  };
  function problem(){
    const [question,answer,x,y]=practice[trial];
    const options=[x,y];options.splice([1,0,2,1,2,0][trial],0,answer);
    $('practiceCount').textContent='换题练习　'+number(trial+1)+' / '+number(practice.length);
    $('practiceTitle').textContent=question;
    $('practiceOptions').innerHTML=options.map(id=>
      `<button data-id="${id}" aria-pressed="false">${entries[id].method}</button>`).join('');
    $('practiceRoute').hidden=true;
    $('practiceReason').textContent='';
    $('practiceNext').textContent=trial===practice.length-1?'从头再练':'下一题'
  }
  $('tryMap').onclick=()=>{problem();dialog.showModal()};
  $('endPractice').onclick=()=>dialog.close();
  $('practiceOptions').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const [,answer,,,why]=practice[trial],id=+b.dataset.id,ok=id===answer;
    for(const option of $('practiceOptions').children){
      option.setAttribute('aria-pressed',option===b);
      option.classList.toggle('miss',option===b&&!ok)
    }
    $('practiceReason').textContent=ok?'选对了。'+why:'再想一步。'+entries[id].method+'适合用来'+entries[id].goal+'。'+why;
    $('practiceRoute').hidden=!ok
  };
  $('practiceNext').onclick=()=>{
    trial=(trial+1)%practice.length;problem();$('practiceOptions').firstChild.focus()
  };
  $('practiceRoute').onclick=()=>{dialog.close();choose(practice[trial][1],true)};
  new ResizeObserver(()=>{if(!$('atlas').hidden)art.layout(selected)}).observe($('atlasSea'));
  return {show,draw:art.draw,close(){if(dialog.open)dialog.close()}}
};
