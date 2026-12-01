(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {roster,stages,cleanName,PackRoom,PackBattle,PackRollback,scene}=window.DogPack;
  const query=new URLSearchParams(location.search), story=query.has('story'), solo=query.has('solo')||story;
  const read=k=>{try{return localStorage.getItem(k);}catch{return null;}};
  const write=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
  const calls=[
    {title:'The missing lantern',dog:'fern',rival:'clover',stage:'viaduct',
      line:'The last mail train is coming through dark. Clover has the signal lantern and a broken whistle. Race her for the right to run it across the viaduct.',
      clear:'Clover hands you the lantern. Down at Lowbell, a hammer taps twice. Otis is still inside.'},
    {title:'The last shift',dog:'fern',rival:'otis',stage:'foundry',
      line:'Otis has kept the furnace burning all night. Win his three-stock shift change so he can catch the last train home.',
      clear:'Otis banks the furnace. Fern hangs the lantern on the last carriage. For the first time all week, both dogs ride home.'}
  ];
  const save='dog-fight-3.lantern-shift.v1',saved=Number(read(save));
  let chapter=Number.isInteger(saved)&&saved>=0&&saved<=2?saved:0;
  let dog=story?'fern':read('dog-fight-3.pack-dog')||'pip';if(!Object.hasOwn(roster,dog))dog='pip';
  let world=null,net=null,mine=0,seats=[],roundStage='',intro=0,last=0,debt=0,ended=false;
  const ctx=$('ring').getContext('2d'),flashes=[];
  let audio=null;
  function unlock(){
    if(!audio){try{audio=new AudioContext();}catch{return;}}
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }
  document.addEventListener('pointerdown',unlock,{once:true});
  document.addEventListener('keydown',unlock,{once:true});
  function impact(type,e){
    if(!['hit','parry','ko','jump','shieldHit'].includes(type))return;
    if(e.point && (type==='hit'||type==='parry'))flashes.push({x:e.point.x,y:e.point.y,at:performance.now(),parry:type==='parry'});
    if(!audio||audio.state!=='running'||$('sound').getAttribute('aria-pressed')!=='true')return;
    const start=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
    const [a,b,d]=type==='ko'?[210,45,.22]:type==='parry'?[640,1040,.11]:type==='jump'?[210,330,.045]:[145,52,.065];
    osc.type=type==='parry'?'sine':'triangle';osc.frequency.setValueAtTime(a,start);osc.frequency.exponentialRampToValueAtTime(b,start+d);
    gain.gain.setValueAtTime(.06,start);gain.gain.exponentialRampToValueAtTime(.001,start+d);
    osc.connect(gain);gain.connect(audio.destination);osc.start(start);osc.stop(start+d);osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
  $('sound').setAttribute('aria-pressed',String(read('dog-fight-3.pack-sound')!=='off'));
  $('sound').onclick=()=>{unlock();const on=$('sound').getAttribute('aria-pressed')!=='true';
    $('sound').setAttribute('aria-pressed',String(on));$('sound').textContent=on?'Sound on':'Sound off';write('dog-fight-3.pack-sound',on?'on':'off');};
  $('sound').textContent=$('sound').getAttribute('aria-pressed')==='true'?'Sound on':'Sound off';
  const nameKey='dog-fight-3.tag.0';$('tag').value=cleanName(read(nameKey));
  const person=()=>({dog,name:cleanName($('tag').value)});
  let layout;try{layout=JSON.parse(read('dog-fight-3.controls'));}catch{}
  layout=window.FightControls.load(layout);
  const keys=new Set(),touch=new Set(),taps=new Set(),tints=['#ffd580','#9ce5ed','#c8eaa2','#f3aebb'];
  const tagFor=(s,i)=>s.name||'P'+(i+1);
  function thumb(canvas,kind,scale,time=0){
    const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.imageSmoothingEnabled=false;
    window.DogArt.draw(c,kind,canvas.width*.5,canvas.height*.93,{scale,face:1,time,pose:'idle'});
  }
  function choose(id){
    dog=id;if(!story)write('dog-fight-3.pack-dog',dog);
    $('dog-name').textContent=roster[dog].name;$('breed').textContent=roster[dog].breed+' · '+roster[dog].style;
    $('tip').textContent=roster[dog].tip;document.documentElement.style.setProperty('--accent',roster[dog].color);
    for(const b of $('roster').children)b.setAttribute('aria-pressed',String(b.dataset.dog===dog));
    thumb($('hero'),dog,2.05);room.pick(person());
  }
  function showSelect(){
    if($('result').open)$('result').close();world=net=null;ended=false;keys.clear();touch.clear();taps.clear();
    $('select').hidden=false;$('arena').hidden=true;$('call').textContent='';
    const lobby=room.phase==='lobby',busy=room.phase==='connecting';
    $('entry').hidden=solo||lobby||busy;$('room').hidden=solo||!lobby;
    $('offline').hidden=!solo||story;$('story').hidden=!story;$('cancel').hidden=!busy;
    $('choose').hidden=story;$('duel').hidden=solo||lobby||busy;
    $('room-title').textContent=story?'After the Night Mail':solo?'Exhibition':lobby?'Fight room':'Matchmaking';
    $('seats').replaceChildren();
    if(lobby){
      for(const [i,s] of room.seats.entries()){
        const li=document.createElement('li'),label=document.createElement('span'),state=document.createElement('small'),mug=document.createElement('canvas');
        mug.width=64;mug.height=48;mug.setAttribute('aria-hidden','true');thumb(mug,s.dog,.57);
        li.style.setProperty('--tint',tints[i]);li.dataset.ready=String(s.ready);
        label.textContent=tagFor(s,i)+' · '+roster[s.dog].name;state.textContent=s.ready?'Ready':s.id===0?'Host':'Picking';
        li.append(mug,label,state);$('seats').append(li);
      }
      $('address').textContent=room.code;$('stage').value=room.stage;$('stage').disabled=!room.host;
      const me=room.seats.find(s=>s.id===room.id);$('ready').disabled=room.seats.length<2;
      $('ready').textContent=me?.ready?'Cancel ready':'Ready';
    }
    if(story){
      const act=calls[Math.min(chapter,1)];$('act').textContent=chapter===2?'Shift complete':act.title;
      $('story-copy').textContent=chapter===2?act.clear:act.line;
      $('take-call').textContent=chapter===2?'Play again':chapter?'Fight Otis':'Fight Clover';
    }
  }
  function countdown(){
    if(room.phase!=='lobby')return;
    if(room.deadline){const message='Fight starts in '+Math.max(1,Math.ceil((room.deadline-Date.now())/1000))+'…';
      if($('status').textContent!==message)$('status').textContent=message;}
  }
  const room=new PackRoom({
    status:s=>{$('status').textContent=s;showSelect();},
    unavailable:code=>{$('duel').href='./index.html#room/'+code;$('duel').textContent='Try '+code+' in Duel rules';},
    lobby:(r,note)=>{showSelect();if(r.phase==='lobby'){
      $('status').textContent=note||(r.seats.length===1?'Share the invite to fill up to four places.':r.host?'Ready starts a 10-second countdown. All ready starts now.':'Pick your dog, then ready up.');
      countdown();}},
    input:(i,n,v)=>net?.receive(i,n,v)??false,
    start:(list,stage,seed,slot)=>start(list,stage,seed,slot,true)
  },person());
  for(const [id,d] of Object.entries(roster)){
    const b=document.createElement('button'),c=document.createElement('canvas'),t=document.createElement('b');
    c.width=88;c.height=64;b.dataset.dog=id;b.type='button';b.append(c,t);t.textContent=d.name;
    b.onclick=()=>choose(id);$('roster').append(b);thumb(c,id,.77);$('rival').add(new Option(d.name,id));
  }
  for(const [id,s] of Object.entries(stages))for(const el of [$('stage'),$('solo-stage')])el.add(new Option(s.name,id));
  if(solo){
    $('mode').textContent=story?'Side story · The Last Dispatch':'Solo fight';
    $('heading').textContent=story?'Lantern shift':'Fighter select';
    $('switch-mode').textContent='Online versus';$('switch-mode').href='./pack.html';
    $('rival').value='otis';if(story){$('home').href='./index.html#adventure';$('home').textContent='‹ Story map';}
  }
  $('tag').onchange=()=>{$('tag').value=cleanName($('tag').value);write(nameKey,$('tag').value);room.pick(person());};
  $('create').onclick=()=>room.open('create');$('quick').onclick=()=>room.open('quick');
  function parseCode(v){try{v=new URL(v).searchParams.get('room')||new URL(v).hash.split('/').pop();}catch{}
    return String(v||'').trim().toUpperCase();}
  $('join-form').onsubmit=e=>{e.preventDefault();const value=$('code').value.trim(),code=parseCode(value);
    if(window.DogOnline.validCode(code)&&/#room\/[a-z2-9]{6}$/i.test(value)){location.href='./index.html#room/'+code;return;}
    $('duel').textContent='Duel rules & sets';$('duel').href='./index.html#online/duel';room.open('join',code);};
  $('cancel').onclick=$('leave').onclick=()=>{room.close();$('status').textContent='';showSelect();$('quick').focus();};
  $('copy').onclick=async()=>{const u=new URL('pack.html',location.href);u.searchParams.set('room',room.code);
    try{await navigator.clipboard.writeText(u.href);$('status').textContent='Invite copied.';}catch{$('status').textContent=u.href;}};
  $('stage').onchange=e=>room.setStage(e.target.value);$('ready').onclick=()=>room.ready();
  $('spar').onclick=()=>start([person(),{dog:$('rival').value,name:'CPU'}],$('solo-stage').value,Date.now()>>>0,0,false);
  let filmTime=0;
  $('take-call').onclick=()=>{if(chapter===2){chapter=0;write(save,0);showSelect();return;}
    filmTime=performance.now();$('speaker').textContent=chapter===0?'Clover':'Otis';
    $('line').textContent=chapter===0?'“Last train. One lantern. Let’s see those legs, Fern.”':'“That fire’s been mine for thirty winters. Show me I can leave it.”';
    $('film').showModal();$('roll').focus();};
  $('roll').onclick=()=>{const a=calls[chapter];$('film').close();
    start([{...person(),dog:a.dog},{dog:a.rival,name:roster[a.rival].name}],a.stage,Date.now()>>>0,0,false);};
  function start(list,stage,seed,slot,network){
    seats=list.map(s=>({...s}));mine=slot;roundStage=stage;
    net=network?new PackRollback(seats,stage,seed,mine,(n,v)=>room.frame(n,v)):null;
    world=net?net.world:new PackBattle(seats,stage,seed);intro=network?0:72;ended=false;debt=0;last=performance.now();
    flashes.length=0;(net?net.known:world).emit=impact;
    keys.clear();touch.clear();taps.clear();$('select').hidden=true;$('arena').hidden=false;
    $('touch').hidden=!matchMedia('(pointer:coarse)').matches;
    $('stage-title').textContent=stages[stage].name;$('call').textContent=network?'': 'Ready?';$('hud').replaceChildren();
    for(const [i,s] of seats.entries()){const tile=document.createElement('div'),name=document.createElement('b'),score=document.createElement('strong');
      name.textContent=tagFor(s,i)+' · '+roster[s.dog].name;tile.style.setProperty('--tint',tints[i]);tile.append(name,score);$('hud').append(tile);}
    document.activeElement?.blur();
  }
  function finish(end){
    ended=true;const win=end>=0&&end===mine;
    $('result-stage').textContent=stages[roundStage].name;
    $('winner').textContent=end<0?'Draw':tagFor(seats[end],end)+' wins';
    $('outcome').textContent=end<0?'The last stocks fell together.':roster[seats[end].dog].name+' · '+world.dogs[end].stocks+' stocks left';
    if(story&&win){$('outcome').textContent=calls[chapter].clear;chapter++;write(save,chapter);}
    $('again').textContent=net?(room.host?'Back to room':'Waiting for host'):story?'Back to dispatch':'Fighter select';
    $('again').disabled=!!net&&!room.host;$('result').showModal();
  }
  $('result').oncancel=e=>e.preventDefault();
  $('again').onclick=()=>{if(net)room.back();else showSelect();};
  $('exit').onclick=()=>{if(net){room.close();$('status').textContent='You left the room.';}showSelect();};
  const keyMap=Object.fromEntries(Object.entries(layout.keyboard[0]).map(([a,k])=>[k,a]));
  addEventListener('keydown',e=>{if(!world||ended||!keyMap[e.code])return;e.preventDefault();if(!keys.has(keyMap[e.code]))taps.add(keyMap[e.code]);keys.add(keyMap[e.code]);});
  addEventListener('keyup',e=>keys.delete(keyMap[e.code]));
  addEventListener('blur',()=>{keys.clear();touch.clear();taps.clear();});
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch.add(b.dataset.key);taps.add(b.dataset.key);};
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>touch.delete(b.dataset.key);
  }
  function input(pad){
    const pressed=a=>keys.has(a)||touch.has(a)||!!pad?.buttons[layout.pad[0][a]]?.pressed;
    const axis=(neg,pos,axis)=>pressed(neg)?-1:pressed(pos)?1:Math.abs(pad?.axes[axis]||0)>.17?pad.axes[axis]:0;
    const x=axis('left','right',0)||(+!!pad?.buttons[15]?.pressed)-(+!!pad?.buttons[14]?.pressed);
    const y=axis('up','down',1)||(+!!pad?.buttons[13]?.pressed)-(+!!pad?.buttons[12]?.pressed);
    const ax=axis('aimLeft','aimRight',2),ay=axis('aimUp','aimDown',3);
    const state={x:pressed('walk')?x*.45:x,y,grabX:x,airDodgeX:x,airDodgeY:y,smashX:ax||x,smashY:ay||y,aimStick:!!(ax||ay),tapped:{}};
    for(const a of ['jump','attack','special','smash','grab','shield']){state[a]=pressed(a);state.tapped[a]=taps.has(a);}
    state.shortHop=pressed('hop');if(state.shortHop)state.jump=true;state.shield||=pressed('shieldAlt');return state;
  }
  let padMask=0,stick=0;
  function menuPad(p){
    const bits=(p.buttons[0]?.pressed?1:0)|(p.buttons[1]?.pressed?2:0),dx=p.axes[0]||0,dy=p.axes[1]||0;
    const dir=p.buttons[15]?.pressed||dx>.6?1:p.buttons[14]?.pressed||dx<-.6?-1:p.buttons[13]?.pressed||dy>.6?1:p.buttons[12]?.pressed||dy<-.6?-1:0;
    const buttons=[...(ended?$('result'):$('select')).querySelectorAll('a,button,input,select')].filter(b=>!b.disabled&&b.getClientRects().length);
    if(dir && dir!==stick && buttons.length)buttons[(buttons.indexOf(document.activeElement)+dir+buttons.length)%buttons.length].focus();
    if((bits&1)&&!(padMask&1))document.activeElement?.click();
    if((bits&2)&&!(padMask&2)&&!world){if(room.phase!=='idle')$('leave').click();else $('home').click();}
    padMask=bits;stick=dir;
  }
  function loop(now){
    const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
    if($('film').open){
      const c=$('reel'),z=Math.min(1,1000/innerWidth);
      if(c.width!==Math.round(innerWidth*z)||c.height!==Math.round(innerHeight*z)){c.width=Math.round(innerWidth*z);c.height=Math.round(innerHeight*z);}
      window.DogPack.lanternFilm(c,chapter,matchMedia('(prefers-reduced-motion:reduce)').matches?3:(now-filmTime)/1000);
      const down=pad?.buttons[0]?.pressed;if(down&&!padMask)$('roll').click();padMask=down?1:0;
      last=now;requestAnimationFrame(loop);return;
    }
    if(!world||ended){if(pad)menuPad(pad);if(!world){countdown();if(!matchMedia('(prefers-reduced-motion: reduce)').matches && Math.floor(now/160)!==Math.floor(last/160))thumb($('hero'),dog,2.05,now/1000);}
      last=now;requestAnimationFrame(loop);return;}
    debt=Math.min(.09,debt+Math.max(0,now-last)/1000);last=now;
    while(debt>=1/60&&!ended){debt-=1/60;
      if(intro>0){if(!--intro)$('call').textContent='';continue;}
      const inp=input(pad);
      if(net){if(net.tick(inp))taps.clear();}
      else{world.frame([inp,world.cpu(1/60)]);taps.clear();}
      const end=net?net.known.end:world.end;if(end!==null)finish(end);
    }
    const canvas=$('ring'),ratio=Math.min(1,1440/Math.max(1,innerWidth)),w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    while(flashes.length && now-flashes[0].at>145)flashes.shift();
    scene(ctx,w,h,world,world.time,seats,flashes,now);
    world.dogs.forEach((f,i)=>{const score=f.absent?'OUT':Math.round(f.damage)+'% · '+f.stocks+'♥';
      const el=$('hud').children[i].lastChild;if(el.textContent!==score)el.textContent=score;});
    requestAnimationFrame(loop);
  }
  addEventListener('pagehide',()=>room.close());
  choose(dog);showSelect();
  if(!solo&&query.has('room')){$('code').value=parseCode(query.get('room'));$('join').focus();}
  requestAnimationFrame(loop);
})();
