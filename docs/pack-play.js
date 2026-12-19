(() => {
  'use strict';
  if(window.packOpening?.failed)return;
  const $=id=>document.getElementById(id);
  const {roster,seatCoat,stages,stageCatalog,stockMinutes,teamFor,teamColors,ballot,duelDraw,cleanName,PackRoom,PackBattle,PackRollback,scene}=window.DogPack;
  const query=new URLSearchParams(location.search), story=query.has('story'), couch=query.has('local'), ledge=query.has('ledge')&&!story&&!couch, grabs=query.has('grabs')&&!story&&!couch&&!ledge;
  const lantern=ledge && query.get('ledge')==='lantern';
  const intercept=query.has('intercept') && !story && !couch && !ledge && !grabs;
  const rush=query.has('rush') && !story && !couch && !ledge && !grabs && !intercept;
  const reel=intercept && ['guide','speed','defend'].includes(query.get('intercept'));
  const crossfire=query.has('crossfire') && !story && !couch && !ledge && !grabs && !intercept && !rush;
  const rim=query.has('rim') && !story && !couch && !ledge && !grabs && !intercept && !rush && !crossfire;
  const bench=query.has('bench') && !story && !couch && !ledge && !grabs && !intercept && !rush && !crossfire && !rim;
  const lasso=query.has('lasso') && !story && !couch && !ledge && !grabs && !intercept && !rush && !crossfire && !rim && !bench;
  const practice=ledge||grabs||intercept||rush||crossfire||rim||bench||lasso;
  const bell=query.has('bell') && !couch && !story && !practice;
  const buzzer=bell && ['steal','guard'].includes(query.get('bell'));
  const solo=query.has('solo')||story||couch||practice||bell;
  const read=k=>{try{return localStorage.getItem(k);}catch{return null;}};
  let disk;
  try{disk=window.localStorage;}catch{}
  const historyBook=new window.FightRecords.Book(disk);
  const write=(k,v)=>{try{disk.setItem(k,v);return true;}catch{$('save-warning').hidden=false;return false;}};
  const calls=[
    {title:'The missing lantern',dog:'fern',rivals:['clover'],stage:'viaduct',level:'rookie',speaker:'Fern',
      quote:'“Clover, give me that lantern. I promised Otis he’d be on the last train.”',
      line:'Take Clover’s three stocks to win the lantern. Hold Shield until her disc comes back.',
      clear:'Clover hands you the lantern. Down at Lowbell, a hammer taps twice. Otis is still inside.'},
    {title:'The last shift',dog:'fern',rivals:['otis'],stage:'foundry',level:'arcade',speaker:'Otis',
      quote:'“That fire’s been mine for thirty winters. Show me I can leave it.”',
      line:'Otis won’t hand over the furnace key until Fern proves she can handle the job. Take his three stocks and get him on that train.',
      clear:'Otis banks the furnace. Fern hangs the lantern on the last carriage. Both dogs ride home.'},
    {title:'The dawn bell',dog:'noodle',rivals:['fern','clover','otis'],stage:'signal',level:'rookie',speaker:'Noodle',
      quote:'“I fixed the whistle. First one to ring it buys breakfast!”',
      line:'Noodle fixed the whistle while the others slept. Win the four-way fight to sound the morning call. Three stocks each.',
      clear:'Noodle rings the dawn bell. The homebound train rolls past open gates, and four bowls line the counter at the depot.'},
    {title:'First Boat Home',dog:'pip',partner:'fern',rivals:['brisket','clover'],stage:'wharf',level:'rookie',speaker:'Brisket',
      quote:'“First boat takes the bell. You two think you can beat our crew?”',
      line:'Pip and Fern have Otis’s retirement bell aboard the mail boat. Beat Brisket and Clover in three-stock doubles. When the scow passes underneath, tap Down + Jump to drop onto their deck.',
      opening:[[2,.65,1],[2,.28,1],[3,.32,-1],[3,.72,-1]],
      clear:'The first boat makes the crossing. This time Otis rings the bell for himself.',
      ending:{speaker:'Otis',quote:'“Thirty winters waiting for that bell to stop. Give it here, Pip. One more.”'}}
  ];
  const save='dog-fight-3.lantern-shift.v1',wharfDispatch=query.get('story')==='wharf';
  const progressCount=text=>/^[0-4]$/.test(text)?Number(text):0;
  let shiftSlot=read(save),cleared=progressCount(shiftSlot),chapter=Math.min(cleared,calls.length-1),nextChapter=null;
  function refreshShift(){
    const current=read(save);
    if(current===shiftSlot)return;
    shiftSlot=current;cleared=progressCount(current);
    if(!wharfDispatch)chapter=Math.min(cleared,calls.length-1);
  }
  if(wharfDispatch)chapter=calls.length-1;
  const currentAct=()=>calls[chapter];
  let dog=buzzer?(query.get('bell')==='guard'?'brisket':'pip'):lasso?'noodle':rim?(query.get('rim')==='attack'?'clover':'fern'):rush?(query.get('rush')==='otis'?'otis':'fern'):intercept?(query.get('intercept')==='defend'?'pip':'noodle'):story?currentAct().dog:read('dog-fight-3.pack-dog')||'pip';if(!Object.hasOwn(roster,dog))dog='pip';
  const ropeEntry=couch && query.get('duel')==='rope';
  // Only use Back when this tab actually came from the practice directory.
  // A pasted URL always gets a normal link, even with a missing referrer.
  if(practice || bell || wharfDispatch || couch && (query.has('duel') || query.has('pairs') || query.has('review'))){
    try{
      const key='dog-fight-3.to-drill',trip=JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
      const via=trip?.target===location.href && Date.now()-trip.at<60000;
      const parent=document.referrer && new URL(document.referrer);
      const direct=parent && parent.origin===location.origin &&
        ['.','index.html'].some(path=>new URL(path,location.href).pathname===parent.pathname);
      if(via && direct && history.length>1){
        if((ledge || grabs || crossfire || bench || bell&&!buzzer) && Object.hasOwn(roster,trip.fighter))dog=trip.fighter;
        $('home').addEventListener('click',e=>{
          if(e.button || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey)return;
          e.preventDefault();history.back();
        });
      }
    }catch{}
    $('home').href='./index.html#training/practice';$('home').textContent='‹ Find a drill';
  }
  let edgeEntry=ropeEntry || couch && query.get('duel')==='edge';
  let edgeOpening,nextEdgeOpening;
  const finishOpening=couch && query.get('review')==='haymaker';
  const openingFrames=72;
  let exercise=null,localSeats=0,waitingSince=0,waitNotice=false;
  let couchSeries=null, couchSpar=false, firstToTwo=couch && query.get('set')==='2';
  let stockTape=null,stockReview=null;
  let checkNext=couch && query.has('check'),buttonCheck=null;
  const checkToggle=$('button-check-toggle');
  checkToggle.onclick=()=>{checkNext=!checkNext;checkToggle.setAttribute('aria-pressed',String(checkNext));};
  let world=null,net=null,mine=0,seats=[],roundStage='',intro=0,last=0,debt=0,ended=false;
  const ctx=$('ring').getContext('2d'),flashes=[];
  // Read overlays when their size changes. Camera calculations otherwise stay independent of DOM layout.
  let arenaBottom=0,arenaTop=0,radarView,redrawPause=false;
  const watchOverlay=new ResizeObserver(()=>{
    if(!$('arena').hidden){
      const top=($('touch').hidden?$('hud'):$('touch')).getBoundingClientRect().top;
      arenaBottom=Math.max(0,innerHeight-top+6);
      arenaTop=$('fight-top').getBoundingClientRect().bottom+4;redrawPause=true;
    }
  });
  for(const id of ['arena','hud','touch','fight-top'])watchOverlay.observe($(id));
  let config;try{config=JSON.parse(read('dog-fight-3.config'));}catch{}
  let volume=Number.isFinite(config?.volume)?Math.max(0,Math.min(100,config.volume)):75;
  let effects=Number.isFinite(config?.effectsVolume)?Math.max(0,Math.min(100,config.effectsVolume)):100;
  window.DogFightView.FightView.flashes=config?.flashes!==false;
  let soundOn=typeof config?.sound==='boolean'?config.sound:read('dog-fight-3.pack-sound')!=='off';
  let audio=null,mix=null;
  let music=null,track=null,musicLevel=Number.isFinite(config?.musicVolume)?Math.max(0,Math.min(100,config.musicVolume)):55;
  let previousLevel=musicLevel || 55;
  function writeSoundSettings(){
    let latest;try{latest=JSON.parse(read('dog-fight-3.config'));}catch{}
    write('dog-fight-3.config',JSON.stringify({...latest,sound:soundOn,musicVolume:musicLevel}));
    write('dog-fight-3.pack-sound',soundOn?'on':'off');
  }
  function updateScore(){
    if(!audio || !window.PackScore || !world || buttonCheck || !track || !soundOn || !volume || !musicLevel ||
       unfocused || document.hidden || stockReview?.dialog.open || fightMenu.open || $('film').open ||
       net && (room.holding || net.confirmed<net.openingFrames) || intro>0){
      if(music?.bus)music.stop();
      return;
    }
    const fight=net?net.known:world;
    if(!fight || audio.state!=='running')return;
    music ||= new window.YardScore.Player(audio);
    const urgent=!ended && window.PackScore.lastStock(fight);
    music.update(track,urgent,musicLevel*volume/10000*(practice ? .55 : 1),true);
  }
  $('fight-music').onclick=()=>{
    if(musicLevel){previousLevel=musicLevel;musicLevel=0;}
    else musicLevel=previousLevel;
    soundButton();writeSoundSettings();unlock();
  };
  const rootScreen=document.documentElement;
  const canFill=!!((document.fullscreenEnabled && rootScreen.requestFullscreen) ||
    (document.webkitFullscreenEnabled && rootScreen.webkitRequestFullscreen));
  const isFull=()=>!!(document.fullscreenElement || document.webkitFullscreenElement);
  let screenBusy=false;
  async function changeScreen(){
    if(!canFill || screenBusy)return;
    screenBusy=true;
    try{
      if(isFull())await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if(rootScreen.requestFullscreen)await rootScreen.requestFullscreen({navigationUI:'hide'});
      else await rootScreen.webkitRequestFullscreen();
      updateFullscreen();
    }catch{
      for(const id of ['select-full','fight-full'])$(id).textContent='Retry fullscreen';
    }finally{screenBusy=false;}
  }
  function updateFullscreen(){
    for(const id of ['select-full','fight-full']){
      const b=$(id);b.hidden=!canFill;
      b.textContent=isFull()?'Exit fullscreen':'Fullscreen';
      b.title=b.textContent+' (F)';b.setAttribute('aria-keyshortcuts','F');
      b.onclick=changeScreen;
    }
  }
  updateFullscreen();
  document.addEventListener('fullscreenchange',updateFullscreen);
  document.addEventListener('webkitfullscreenchange',updateFullscreen);
  document.addEventListener('keydown',e=>{
    if(e.code!=='KeyF'||!canFill||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||
      e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
    e.preventDefault();
    if(!e.repeat)changeScreen();
  });
  // The compressor can still boost short transients. Leave room for the
  // independent music bus when four fighters hit on one confirmed tick.
  function effectsBus(context){
    const compressor=context.createDynamicsCompressor(),trim=context.createGain();
    compressor.threshold.value=-9;compressor.knee.value=4;compressor.ratio.value=10;
    compressor.attack.value=.002;compressor.release.value=.08;
    trim.gain.value=.8;
    compressor.connect(trim);trim.connect(context.destination);
    return compressor;
  }
  window.DogPack.effectsBus=effectsBus;
  function unlock(){
    if(!soundOn || !volume)return;
    if(!audio){
      const Context=window.AudioContext || window.webkitAudioContext;
      if(!Context)return;
      try{
        audio=new Context();
        mix=effectsBus(audio);
      }catch{return;}
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }
  function tone(...notes){if(effects)window.FightAudio.voice(audio,mix,volume*effects/7500,...notes);}
  const audible=new Set(['go','clockBeat','attackClash','hit','sweetSpot','parry','ko','jump','block','ledgeTrump',
    'pummelHit','grabClash','smashReady','smashRelease','break','shieldPoke']);
  document.addEventListener('pointerdown',unlock,{once:true});
  document.addEventListener('keydown',unlock,{once:true});
  let reportUntil=0;
  function impact(type,e){
    if(couchSpar==='edgeDuel' && e?.moveId==='noodleLeadSnap'){
      const title=$('stage-title');
      if(type==='hit' && e.owner.index===edgeOpening.attacker)title.textContent='Lead Snap · '+Math.round(e.damage*10)/10+'%';
      if(type==='sweetSpot' && e.f.index===edgeOpening.attacker)title.textContent+=' · Rope tip';
      if((type==='block' || type==='parry') && e.owner.index===edgeOpening.attacker)title.textContent=type==='parry'?'Lead Snap · Parried':'Lead Snap · Shielded';
    }
    if(type==='hit' || type==='attackClash' || type==='smashCharge')stockTape?.recordContact(type,e);
    if(type==='tiebreak'){
      $('stock-report').hidden=true;reportUntil=0;flashes.length=0;return;
    }
    if(type==='shareStock'){
      const report=$('stock-report'),number=f=>'P'+((seats[f.index].slot??f.index)+1);
      report.textContent=number(e.donor)+' gave '+number(e.f)+' a stock';
      report.hidden=false;reportUntil=performance.now()+2300;return;
    }
    if(type==='stockReport' && !practice && !story && !buttonCheck){
      const {losses}=e,tag=i=>tagFor(seats[i],i),loss=losses[0];
      const report=$('stock-report');
      report.textContent=losses.length>1?(world?.timePoints && !world.suddenDeath?'KOs · ':'Stocks lost · ')+losses.map(item=>tag(item.seat)).join(', '):
        loss.by===null?tag(loss.seat)+' fell':tag(loss.by)+' KO’d '+tag(loss.seat);
      if(e.leadChange)report.textContent=window.DogPack.pointCall(net?net.known:world,e.leadChange,true);
      const move=losses.length===1 && window.DogPack.contactName(loss.contact);
      if(move)report.textContent+=' · '+move;
      report.hidden=false;reportUntil=performance.now()+2300;
      return;
    }
    if(type==='sweetSpot' && e.point){
      const hit=flashes.at(-1);
      if(hit && hit.x===e.point.x && hit.y===e.point.y)hit.sweet=true;
      else flashes.push({...e.point,at:performance.now(),sweet:true});
    }
    if(type==='attackClash')flashes.push({type,x:e.point.x,y:e.point.y,face:e.face,breakthrough:e.winner!==null,projectile:e.projectile,at:performance.now()});
    if(!audible.has(type))return;
    if(type==='ko' && e.zone)flashes.push({type,x:e.x,y:e.y,zone:e.zone,seat:e.f.index,at:performance.now()});
    if(type==='hit' && (e.chargingSmash || e.interruptedSmash))
      flashes.push({type:'hardImpact',x:e.f.x,y:e.f.y-e.f.stats.height,face:e.face,color:'#f17d65',at:performance.now()});
    else if(type==='hit' && e.emphatic)flashes.push({...e.point,at:performance.now(),heavy:true,face:e.face,power:e.power});
    else if(e.point && ['hit','block','parry','ledgeTrump','pummelHit','grabClash'].includes(type))flashes.push({x:e.point.x,y:e.point.y,at:performance.now(),parry:type==='parry',block:type==='block'?e.face:0,ledge:type==='ledgeTrump'?e.dir:0});
    if(!unfocused && !document.hidden && soundOn && volume && effects && mix && audio.state==='running'){
      if(type==='ko' || type==='break')music?.duck(.4);
      window.FightAudio.cue(tone,type,e);
    }
  }
  function soundButton(){
    $('fight-music').setAttribute('aria-pressed',String(!!musicLevel));
    $('fight-music').textContent=musicLevel?'Music on':'Music off';
    $('sound').setAttribute('aria-pressed',String(soundOn));
    $('sound').textContent=soundOn?'Sound on':'Sound off';
  }
  soundButton();
  function refreshMix(){
    let s;try{s=JSON.parse(read('dog-fight-3.config'));}catch{return;}
    const level=(value,current)=>Number.isFinite(value)?Math.min(100,Math.max(0,value)):current;
    if(typeof s?.sound==='boolean')soundOn=s.sound;
    volume=level(s?.volume,volume);effects=level(s?.effectsVolume,effects);
    if(musicLevel)previousLevel=musicLevel;
    musicLevel=level(s?.musicVolume,musicLevel);
    soundButton();updateScore();
  }
  addEventListener('storage',e=>{if(e.key==='dog-fight-3.config')refreshMix();});
  $('sound').onclick=()=>{
    soundOn=!soundOn;soundButton();
    if(soundOn)unlock();
    writeSoundSettings();
  };
  const nameKey='dog-fight-3.tag.0';$('tag').value=cleanName(read(nameKey));
  const hiddenKey='dog-fight-3.hide-names';
  $('hide-names').checked=read(hiddenKey)==='1';
  function publicSeat(s,i,local){
    const masked=$('hide-names').checked && i!==local;
    return {...s,name:masked?'':cleanName(s.name)};
  }
  const person=()=>({dog,name:cleanName($('tag').value)});
  let layout;try{layout=JSON.parse(read('dog-fight-3.controls'));}catch{}
  const preferences=window.DogPack.packPreferences(config,layout?.prefs);
  const styles=layout?.labelStyles;
  layout=window.FightControls.load(layout);
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),cameraButton=$('camera-mode');
  let wideCamera=config?.fixedCamera===true;
  function syncCameraButton(){
    const wide=wideCamera || motion.matches;
    for(const button of [cameraButton,$('fight-camera')]){
      button.textContent='Camera · '+(wide?'Wide':'Follow');
      button.setAttribute('aria-pressed',String(wide));
      button.disabled=motion.matches;
      button.title=motion.matches?'Wide camera for reduced motion':wide?'Follow the fighters':'Keep the whole stage in view';
    }
    redrawPause=true;
  }
  cameraButton.onclick=$('fight-camera').onclick=()=>{
    wideCamera=!wideCamera;
    let latest;
    try{latest=JSON.parse(read('dog-fight-3.config'));}catch{}
    write('dog-fight-3.config',JSON.stringify({...latest,fixedCamera:wideCamera}));
    syncCameraButton();
  };
  motion.addEventListener('change',syncCameraButton);syncCameraButton();
  const readPads=window.FightControls.readPads;
  const table=couch?new window.DogPack.CouchTable([0,1,2,3].map(i=>read('dog-fight-3.tag.'+i))):null;
  const padKey=i=>'dog-fight-3.couch.layout.'+i;
  let layouts;
  if(table){
    let profiles=[];
    try{profiles=window.PlayerProfiles.library(localStorage);}catch{}
    layouts=window.DogPack.couchLayouts(layout,preferences,profiles,styles);
    for(const seat of table.seats){
      const key=read(padKey(seat.slot));
      const index=layouts.findIndex(l=>l.key===key);
      seat.padLayout=index<0?Number(seat.slot===1):index;
    }
  }
  if(ropeEntry)table.seats[0].dog='noodle';
  const pairOpening=couch && query.has('pairs');
  const pairedEdges=pairOpening && query.get('pairs')==='edges';
  let pairedEdgeSeed=null;
  if(pairOpening){table.setSource(2,'cpu');table.setSource(3,'cpu');}
  if(table && (finishOpening || Object.hasOwn(window.DogFight.cpuLevels,query.get('cpu')))){
    table.setSource(1,'cpu');table.seats[0].dog=finishOpening?'pip':'brisket';table.choose(finishOpening?'brisket':'pip',table.seats[1]);
    table.edit=1;table.setLevel(finishOpening?'rookie':query.get('cpu'));
  }
  const fightMenu=$('break'),menuButton=$('fight-menu');
  let couchPanel,menuHeld=new Set(),missingSeat=null;
  const keyboards=[new window.DogPack.PackKeys(),new window.DogPack.PackKeys()];
  let inputsBySeat=[],openingBySeat=[],stallInput=null;
  function resetInputs(maskHeld=false){
    for(const keyboard of keyboards)keyboard.clear();
    const pads=readPads();
    inputsBySeat=seats.map((s,i)=>{
      const pad=couch?pads.find(p=>s.source==='pad'+p.index):i===mine?pads[0]:null;
      const reader=new window.DogPack.PackInput(!!pad?.buttons[0]?.pressed);
      if(maskHeld)reader.suppressHeld(pad);
      return reader;
    });
    openingBySeat=[];stallInput=null;
  }
  const tints=['#ffd580','#9ce5ed','#c8eaa2','#f3aebb'];
  function tagFor(s,i,distinguish=true){
    const number='P'+((s.slot??i)+1);
    if(!solo && $('hide-names').checked && s.id!==room.id)return number;
    return distinguish && s===seats[i]?window.DogPack.seatTag(seats,i):s.name||number;
  }
  function fighterLabel(seat,index){
    const tag=tagFor(seat,index,false),name=roster[seat.dog].name;
    return tag===name?name:tag+' · '+name;
  }
  let heroCoat=0;
  function thumb(canvas,kind,scale,coat=0,time=0){
    const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.imageSmoothingEnabled=false;
    window.DogArt.draw(c,kind,canvas.width*.5,canvas.height*.93,{scale,coat,face:1,time,pose:'idle'});
  }
  function choose(id){
    dog=id;if(!story&&!couch&&!intercept&&!rush&&!rim&&!lasso&&!buzzer)write('dog-fight-3.pack-dog',dog);
    $('dog-name').textContent=roster[dog].name;
    $('tip').textContent=roster[dog].tip;document.documentElement.style.setProperty('--accent',roster[dog].color);
    for(const b of $('roster').children)b.setAttribute('aria-pressed',String(b.dataset.dog===dog));
    refreshCoats();room.pick(person());
  }
  function refreshCoats(){
    const list=couch?table.seats:room.phase==='lobby'?room.seats:[];
    const slot=couch?table.edit:Math.max(0,list.findIndex(s=>s.id===room.id));
    const mirror=list.some((s,i)=>i!==slot && s.source!=='off' && s.dog===dog);
    heroCoat=seatCoat(list,slot,dog);
    $('breed').textContent=roster[dog].breed+' · '+(mirror?window.DogArt.coatNames[dog][heroCoat]:roster[dog].style);
    thumb($('hero'),dog,2.05,heroCoat);
    for(const button of $('roster').children){
      const kind=button.dataset.dog,coat=seatCoat(list,slot,kind);
      if(Number(button.dataset.coat || 0)===coat)continue;
      button.dataset.coat=String(coat);
      button.querySelector('img').src=window.DogArt.portrait(kind,coat);
    }
  }
  const openingRow=$('wharf-opening-row'), boatOpening=$('wharf-opening');
  if(['catch','special','guard'].includes(query.get('opening')))boatOpening.value=query.get('opening');
  const boatPractice=()=>wharfDispatch || story && currentAct().stage==='wharf' && boatOpening.value!=='standard';
  boatOpening.onchange=()=>{if(story)showSelect();};
  function stagePreview(){
    const lastCouchStage=couch && window.DogPack.stageIdsForPlayers(table.lineup().length).includes(roundStage)?roundStage:'viaduct';
    const id=lasso||buzzer||(edgeEntry && table.edgeDuel)?'nightmail':bench?'picnic':grabs||intercept||rush||crossfire||rim||bell||lantern?'viaduct':ledge?'foundry':story?currentAct().stage:couch?lastCouchStage:solo?$('solo-stage').value:room.stage;
    openingRow.hidden=id!=='wharf' || !solo || couch || practice || bell;
    if(!openingRow.hidden){
      const button=$(story?'take-call':'spar');
      if(openingRow.nextElementSibling!==button)button.before(openingRow);
    }
    const lobby=room.phase==='lobby',leaders=lobby?ballot(room.seats,room.stagePool()).leaders:[];
    const preview=stageCatalog[lobby?(leaders.length===1?leaders[0]:null):id];
    const ticket=$('stage-ticket');ticket.hidden=!preview;
    if(preview)window.DogPack.stageTicket(ticket,preview);
  }
  const ballotDialog=$('stage-ballot');
  const stageFeatures={
    viaduct:'Long span · lantern baskets',foundry:'Furnace gap · low platform',signal:'Tower · moving lifts',
    garden:'Three tiers · benches',wharf:'Channel · passing boats',picnic:'Twin platforms',laundry:'Rooftops · moving basket',bandstand:'Three stacked perches',
    nightmail:'Single flat roof',canal:'Traveling ferry'
  };
  const stageName=id=>id==='random'?'Random stage':id===duelDraw?'Random duel stage':stageCatalog[id]?.name;
  function stageCard(id,pool){
    const b=document.createElement('button'),name=document.createElement('strong'),count=document.createElement('small');
    b.type='button';b.dataset.vote=id;
    if(id==='random' || id===duelDraw){
      const icon=document.createElement('span');icon.className='shuffle-mark';icon.textContent='?';icon.setAttribute('aria-hidden','true');b.append(icon);
      name.textContent=id===duelDraw?'Random duel':pool.every(key=>stages[key])?'Random large':'Random all';
    }else{
      const art=document.createElement('canvas');art.width=256;art.height=112;art.setAttribute('aria-hidden','true');
      if(id==='wharf' || id==='signal' || stageCatalog[id].movingPlatform!=null)art.dataset.motionPreview=id;
      window.DogPack.stageTicket(art,stageCatalog[id]);b.append(art);
      name.textContent=stageCatalog[id].name;b.title=stageCatalog[id].description;
    }
    b.append(name);
    if(id==='random' || id===duelDraw){
      const scope=document.createElement('span');scope.className='draw-scope';
      const all=id==='random',choices=all?pool:pool.filter(key=>!stages[key]);
      scope.textContent=choices.length+(all && choices.every(key=>stages[key])?' large arenas':all?' arenas':' duel maps');
      b.append(scope);
    }else if(stageFeatures[id]){
      const feature=document.createElement('span');feature.className='stage-feature';
      feature.textContent=stageFeatures[id];b.append(feature);
    }
    b.append(count);
    b.onclick=()=>{
      if(couch)launchCouch(id);
      else{if(ended)room.voteNext(id);else room.voteStage(id);ballotDialog.close();}
    };
    return b;
  }
  let lastChoice=null,clearedChoice=null;
  const voteLead=leaders=>leaders.length>1?'Tied · '+leaders.map(stageName).join(' / '):
    leaders.length?'Leading · '+stageName(leaders[0]):'';
  function updateBallot(){
    const me=room.seats.find(s=>s.id===room.id),{pool,counts,leaders}=ballot(room.seats,room.stagePool());
    const voted=[...counts.values()].reduce((sum,n)=>sum+n,0);
    $('stage').textContent=me?.ready?'View stage votes':me?.vote?'Your vote · '+stageName(me.vote):'Vote for a stage';
    const choice=me?.vote || null;
    if(choice)clearedChoice=null;
    else if(lastChoice && lastChoice!=='random')clearedChoice=lastChoice;
    lastChoice=choice;
    if(clearedChoice && (clearedChoice===duelDraw?pool.some(key=>!stages[key]):pool.includes(clearedChoice)))clearedChoice=null;
    $('vote-summary').textContent=clearedChoice?
      'Vote cleared · '+(room.seats.length>2?'3–4 players need a large stage.':stageName(clearedChoice)+' is unavailable.'):
      voted+'/'+room.seats.length+' voted · '+(voteLead(leaders)||'Random draw');
    if(ballotDialog.open)renderStageCards(pool,me?.vote,counts,me?.ready);
  }
  let stageFamily='duel';
  function showStageFamily(family){
    stageFamily=family;
    for(const row of $('stage-cards').querySelectorAll('[data-family]'))row.hidden=row.dataset.family!==family;
    for(const b of $('stage-families').children)b.setAttribute('aria-pressed',String(b.dataset.filter===family));
  }
  $('stage-families').onclick=e=>{if(e.target.dataset.filter)showStageFamily(e.target.dataset.filter);};
  function renderStageCards(pool,selection,counts=new Map(),locked=false,voters=room.seats){
    const grid=$('stage-cards'),key=pool.join('/');
    const grouped=!couch && pool.some(id=>!stages[id]) && pool.some(id=>stages[id]);
    const filters=$('stage-families'),lostFilter=!grouped && filters.contains(document.activeElement);
    filters.hidden=!grouped;
    const status=$('stage-update');
    const note=couch?'':!ended && clearedChoice?$('vote-summary').textContent:voteLead(ballot(voters,pool).leaders);
    if(status.textContent!==note)status.textContent=note;
    status.hidden=!note;
    if(grid.dataset.pool!==key){
      const previous=document.activeElement?.dataset.vote;
      grid.replaceChildren();grid.dataset.pool=key;grid.dataset.largeOnly=String(pool.every(id=>stages[id]));
      const draws=!couch && pool.some(id=>!stages[id])?['random',duelDraw]:['random'];
      for(const [label,ids] of [['',draws],['Duel stages',pool.filter(id=>!stages[id])],['Large stages',pool.filter(id=>stages[id])]]){
        if(!ids.length)continue;
        if(label && !grouped && grid.dataset.largeOnly!=='true'){const header=document.createElement('h3');header.textContent=label;grid.append(header);}
        const row=document.createElement('div');row.className=label?'stage-grid':'stage-grid draws';row.append(...ids.map(id=>stageCard(id,pool)));
        if(label && grouped){
          row.dataset.family=stages[ids[0]]?'large':'duel';
          row.setAttribute('role','group');row.setAttribute('aria-label',label);
        }
        grid.append(row);
      }
      if(grouped)showStageFamily(stageFamily);
      if(lostFilter)grid.querySelector('[data-vote]')?.focus();
      else if(previous){
        const old=grid.querySelector('[data-vote="'+previous+'"]');
        (old?.getClientRects().length?old:$('close-ballot')).focus();
      }
    }
    for(const b of grid.querySelectorAll('[data-vote]')){
      const id=b.dataset.vote,n=counts.get(id)||0,mine=id===selection;
      b.disabled=!!locked;b.setAttribute('aria-pressed',String(mine));
      const count=b.lastElementChild;
      count.hidden=n===0;
      count.textContent=n?n+(n===1?' vote':' votes'):'';
      if(n){
        const supporters=voters.filter(s=>s.vote===id);
        count.title=supporters.map(s=>tagFor(s,voters.indexOf(s))).join(', ');
        count.setAttribute('aria-label',count.textContent+' · '+count.title);
        const pins=document.createElement('span');pins.className='voter-pins';pins.setAttribute('aria-hidden','true');
        for(const voter of supporters){
          const seat=voters.indexOf(voter),pin=document.createElement('i');
          pin.style.setProperty('--pin',tints[seat]);pin.textContent=voter.id===room.id?'You':'P'+(seat+1);pins.append(pin);
        }
        count.append(pins);
      }
      else{count.removeAttribute('title');count.removeAttribute('aria-label');}
    }
  }
  const setRoster=$('set-roster'),changeFighter=$('change-set-fighter');
  let nextDog=null;
  function showCounterpickDog(){
    const i=couchSeries?.fighterPicker;
    changeFighter.hidden=i==null;
    if(i!=null)changeFighter.textContent=roster[nextDog].name+' · Change fighter';
  }
  function backToStages(){
    setRoster.close();
    changeFighter.focus();
  }
  $('back-to-stages').onclick=backToStages;
  setRoster.oncancel=e=>{e.preventDefault();backToStages();};
  function moveCounterpickFocus(key){
    const grid=$('set-dogs'),buttons=[...grid.children],at=buttons.indexOf(document.activeElement);
    const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const step={ArrowUp:-columns,ArrowDown:columns,ArrowLeft:-1,ArrowRight:1}[key];
    if(step)buttons[(Math.max(0,at)+step+buttons.length)%buttons.length].focus();
  }
  setRoster.onkeydown=e=>{
    if(e.key.startsWith('Arrow')){e.preventDefault();moveCounterpickFocus(e.key);}
  };
  changeFighter.onclick=()=>{
    const i=couchSeries?.fighterPicker;
    if(i==null || !ballotDialog.open)return;
    const other=1-i,grid=$('set-dogs');
    $('set-roster-title').textContent=tagFor(seats[i],i)+' · Choose fighter';
    $('set-matchup').textContent='Game '+(couchSeries.games.length+1)+' · '+couchSeries.score[i]+'–'+couchSeries.score[other]+
      ' vs '+roster[seats[other].dog].name;
    grid.replaceChildren();
    for(const [kind,info] of Object.entries(roster)){
      const card=document.createElement('button');
      card.type='button';card.dataset.counterDog=kind;
      card.innerHTML=window.DogArt.rosterFace(kind,seatCoat(seats,i,kind));
      card.querySelector('small').textContent=info.style;
      card.setAttribute('aria-pressed',String(kind===nextDog));
      card.onclick=()=>{
        nextDog=kind;showCounterpickDog();setRoster.close();
        ballotDialog.querySelector('[data-vote][aria-pressed=true]:enabled')?.focus();
      };
      grid.append(card);
    }
    setRoster.showModal();grid.querySelector('[aria-pressed=true]').focus();
  };
  const seriesToggle=$('couch-series');
  const isCounterpick=()=>ended && couchSeries?.champion===null && couchSeries.current.winner!==null;
  function pickerNames(indices){
    return indices.map(i=>tagFor(seats[i],i)).join(' / ');
  }
  seriesToggle.setAttribute('aria-pressed',String(firstToTwo));
  seriesToggle.onclick=()=>{
    firstToTwo=!firstToTwo;
    seriesToggle.setAttribute('aria-pressed',String(firstToTwo));
  };
  const rulesToggle=$('match-rules-toggle'),rulesPanel=$('stage-rules');
  const stockValue=value=>value==='time'?'time':Number(value);
  const scoreLabel=value=>value==='time'?'Time Battle':value+(Number(value)===1?' stock':' stocks');
  function gallerySummary(){
    const score=$('couch-stocks').value,clock=$('couch-clock').value,teams=table.teamPartner;
    $('ballot-rule').textContent=table.lineup().length+' fighters · '+scoreLabel(score)+(score==='time'?'':' each')+
      (clock==='0'?' · No clock':' · '+clock+' min')+(teams && score!=='time'?' · Attack + Special borrows a spare stock when out.':'');
  }
  function updateRuleChoices(){
    for(const [id,select] of [['score-choices',$('couch-stocks')],['clock-choices',$('couch-clock')]]){
      for(const b of $(id).children){
        b.disabled=select.id==='couch-clock' && b.value==='0' && $('couch-stocks').value==='time';
        b.setAttribute('aria-pressed',String(b.value===select.value));
      }
    }
    $('scoring-note').textContent=$('couch-stocks').value==='time'?
      'Earn a point for a KO. Lose a point when you fall. Tied leaders fight in Sudden Death.':
      'Run your rivals out of stocks. At the bell, the most stocks wins.';
    gallerySummary();
  }
  function editRules(edit){
    rulesPanel.hidden=!edit;ballotDialog.classList.toggle('editing-rules',edit);
    rulesToggle.setAttribute('aria-expanded',String(edit));
    $('ballot-title').textContent=edit?'Match rules':'Choose stage';
    $('close-ballot').setAttribute('aria-label',edit?'Back to stages':'Back to fighter select');
    updateRuleChoices();
    (edit?$('score-choices').querySelector('[aria-pressed=true]'):rulesToggle).focus();
  }
  rulesToggle.onclick=()=>editRules(true);$('rules-done').onclick=()=>editRules(false);
  function openStages(){
    nextDog=couchSeries?.fighterPicker!=null?seats[couchSeries.fighterPicker].dog:null;
    showCounterpickDog();
    rulesPanel.hidden=true;ballotDialog.classList.remove('editing-rules');rulesToggle.setAttribute('aria-expanded','false');
    rulesToggle.hidden=!couch || ended;
    ballotDialog.showModal();
    const back=ended?'Back to results':couch?'Back to fighter select':'Close stage vote';
    $('close-ballot').textContent=ended||couch?'Back':'Close';$('close-ballot').setAttribute('aria-label',back);
    if(couch){
      // Both stations may confirm on the same frame. Require a fresh press in the gallery.
      const pads=readPads();
      table.syncPads(pads);
      if(ended)for(const pad of pads)scorePads.set(pad.index,menuState(pad));
      const count=table.lineup().length,stocks=$('couch-stocks').value;
      $('ballot-title').textContent=ended?'Next stage':'Choose stage';
      $('ballot-rule').textContent=count+' fighters · '+scoreLabel(stocks)+(stocks==='time'?'':' each');
      seriesToggle.hidden=ended;
      checkToggle.hidden=ended;checkToggle.setAttribute('aria-pressed',String(checkNext));
      if(isCounterpick()){
        $('ballot-title').textContent='Game '+(couchSeries.games.length+1)+' · Choose stage';
        $('ballot-rule').textContent=pickerNames(couchSeries.humans)+' · Your stage pick';
      }else if(ended && couchSeries)$('ballot-title').textContent='New set · Choose stage';
      else if(ended)$('ballot-rule').textContent+=' · Random skips the last stage';
      const pool=window.DogPack.stageIdsForPlayers(count);
      renderStageCards(pool,pool.includes(roundStage)?roundStage:'random');
    }else if(ended){
      $('ballot-title').textContent='Vote for next stage';
      $('ballot-rule').textContent='Most votes wins. A new leader or tie clears ready checks. Random skips the last stage.';
      updateRematch();
    }else{
      $('ballot-title').textContent='Stage vote';
      $('ballot-rule').textContent='The stage with the most votes wins. Ties are drawn at random.';
      updateBallot();
    }
    const minutes=couch?Number($('couch-clock').value):room.canClock?room.minutes:0;
    if(!couch)$('ballot-rule').textContent+=' · '+scoreLabel(room.stocks)+(room.stocks==='time'?'':' each');
    if(minutes)$('ballot-rule').textContent+=' · '+minutes+' min';
    if((couch?table.teamPartner:room.teamPartner) && (couch?$('couch-stocks').value:room.stocks)!=='time')$('ballot-rule').textContent+=' · Attack + Special borrows a spare stock when out.';
    if(couch && !ended)gallerySummary();
    const selected=ballotDialog.querySelector('[data-vote][aria-pressed="true"]:enabled') ||
      (ended?ballotDialog.querySelector('[data-vote="'+roundStage+'"]:enabled'):null);
    if(!$('stage-families').hidden){
      const choice=ballotDialog.querySelector('[data-vote][aria-pressed="true"]') || selected;
      showStageFamily(choice?.closest('[data-family]')?.dataset.family || 'duel');
    }
    (selected||ballotDialog.querySelector('[data-vote]:enabled')||$('close-ballot')).focus();
  }
  for(const id of ['couch-stocks','room-stocks']){
    for(const stocks of window.DogPack.stockCounts)$(id).add(new Option(scoreLabel(stocks),String(stocks)));
    $(id).add(new Option('Time Battle','time'));
    $(id).value='3';
  }
  $('room-stocks').onchange=e=>room.setStocks(stockValue(e.target.value));
  for(const id of ['couch-clock','room-clock']){
    const select=$(id);
    for(const minutes of stockMinutes)select.add(new Option(minutes?minutes+' min':'Off',String(minutes)));
    select.value='7';
  }
  function syncClock(prefix,timed){
    const select=$(prefix+'-clock');select.querySelector('[value="0"]').disabled=timed;
    if(timed && select.value==='0')select.value='3';
  }
  $('couch-stocks').onchange=()=>syncClock('couch',$('couch-stocks').value==='time');
  if(couch && query.has('time')){$('couch-stocks').value='time';$('couch-clock').value='3';$('couch-stocks').onchange();}
  for(const [id,select] of [['score-choices',$('couch-stocks')],['clock-choices',$('couch-clock')]]){
    for(const option of select.options){
      const button=document.createElement('button');button.type='button';button.value=option.value;button.textContent=option.text;
      button.onclick=()=>{select.value=option.value;select.onchange?.();updateRuleChoices();};
      $(id).append(button);
    }
  }
  $('room-clock').onchange=e=>room.setMinutes(Number(e.target.value));
  for(const id of ['couch-format','room-format']){
    const select=$(id);select.add(new Option('Free-for-all','0'));
    for(const partner of [1,2,3])select.add(new Option('2v2 · P1 + P'+(partner+1),String(partner)));
  }
  $('room-format').onchange=e=>room.setTeams(Number(e.target.value));
  $('stage').onclick=$('next-stage').onclick=openStages;
  function backFromStages(){if(rulesPanel.hidden)ballotDialog.close();else editRules(false);}
  $('close-ballot').onclick=backFromStages;
  ballotDialog.addEventListener('cancel',e=>{if(!rulesPanel.hidden){e.preventDefault();editRules(false);}});
  function moveStageFocus(key){
    const active=document.activeElement;
    if(!rulesPanel.hidden){
      const rows=[$('score-choices'),$('clock-choices'),$('rules-done')];
      const row=rows.findIndex(el=>el.contains(active));
      if(row<0){$('score-choices').querySelector('[aria-pressed=true]').focus();return;}
      if(key==='ArrowUp' || key==='ArrowDown'){
        const next=rows[Math.max(0,Math.min(2,row+(key==='ArrowDown'?1:-1)))];
        (next.querySelector('[aria-pressed=true]') || next).focus();
      }else if(row<2){
        const choices=[...rows[row].querySelectorAll('button:enabled')];
        const next=(choices.indexOf(active)+(key==='ArrowLeft'?-1:1)+choices.length)%choices.length;
        choices[next].focus();
      }
      return;
    }
    const first=ballotDialog.querySelector('[data-vote]:enabled');
    if(!changeFighter.hidden && active===first && key==='ArrowUp'){changeFighter.focus();return;}
    if(active===changeFighter && key==='ArrowDown'){first?.focus();return;}
    if(!seriesToggle.hidden && key==='ArrowUp' && active===first){seriesToggle.focus();return;}
    if(active===seriesToggle && key==='ArrowRight' && !checkToggle.hidden){checkToggle.focus();return;}
    if(active===checkToggle && key==='ArrowRight' && !rulesToggle.hidden){rulesToggle.focus();return;}
    if(active===rulesToggle && key==='ArrowLeft'){checkToggle.focus();return;}
    if(active===checkToggle && key==='ArrowLeft'){seriesToggle.focus();return;}
    if((active===seriesToggle || active===checkToggle || active===rulesToggle) && key==='ArrowDown'){first?.focus();return;}
    if(active!==seriesToggle && active!==checkToggle && active!==rulesToggle && !active?.dataset.vote && !active?.dataset.filter){ballotDialog.querySelector('[data-vote]:enabled')?.focus();return;}
    const cards=[...ballotDialog.querySelectorAll('[data-vote]:enabled,[data-filter],#couch-series,#button-check-toggle,#match-rules-toggle')].filter(b=>b.getClientRects().length),rect=active.getBoundingClientRect();
    const x=rect.x+rect.width/2,y=rect.y+rect.height/2,vertical=key==='ArrowUp'||key==='ArrowDown',sign=key==='ArrowLeft'||key==='ArrowUp'?-1:1;
    const nearest=cards.map(card=>{const r=card.getBoundingClientRect(),dx=r.x+r.width/2-x,dy=r.y+r.height/2-y;
      return {card,forward:sign*(vertical?dy:dx),cross:Math.abs(vertical?dx:dy)};}).filter(o=>o.forward>2).sort((a,b)=>a.forward+a.cross*2-b.forward-b.cross*2)[0];
    // Both columns lead back through Random before the match options, even when labels wrap.
    if(key==='ArrowUp' && !seriesToggle.hidden && active.dataset.vote &&
        [seriesToggle,checkToggle,rulesToggle].includes(nearest?.card)){
      first?.focus();
    }else nearest?.card.focus();
  }
  ballotDialog.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();moveStageFocus(e.key);}
  });
  function couchStageInput(action){
    if(!ballotDialog.open)return;
    if(setRoster.open){
      if(action==='back')backToStages();
      else if(action==='choose')document.activeElement?.click();
      else moveCounterpickFocus(action);
      return;
    }
    if(action==='back')backFromStages();
    else if(action==='choose')document.activeElement?.click();
    else moveStageFocus(action);
  }
  ballotDialog.addEventListener('close',()=>{
    if(setRoster.open)setRoster.close();
    if(ended && $('result').open)$(couchSeries?'rematch':'next-stage').focus();
    else if(couch&&!world)$('couch-start').focus();
  });
  let warmingUp=false;
  function showSelect(){
    warmingUp=false;
    stockReview?.dismiss();
    exercise=null;$('ledge-cue').hidden=true;closeFightMenu();
    if($('result').open){
      if(ballotDialog.open)ballotDialog.close();$('result').close();
    }
    if(couch && world){
      for(const seat of table.seats)seat.ready=false;
      table.syncPads(readPads());
    }
    waitingSince=0;waitNotice=false;
    world=net=couchSeries=stockTape=buttonCheck=null;couchSpar=false;ended=false;resetInputs();
    edgeOpening={attacker:0,damage:120,tip:ropeEntry};
    $('select').hidden=false;$('arena').hidden=true;$('call').textContent='';
    const lobby=room.phase==='lobby',busy=room.phase==='connecting';
    $('select').classList.toggle('in-room',lobby);
    $('privacy').hidden=solo||busy;
    $('neutral').hidden=!cleanName($('tag').value);
    $('control-link').hidden=busy||lobby;
    $('seat-controls').hidden=!lobby;
    if(roomPrompt.open && roomPrompt.dataset.phase!==room.phase)roomPrompt.close();
    if(!lobby && activeLayout)applyRoomLayout(0);
    $('entry').hidden=solo||lobby||busy;$('room').hidden=solo||!lobby;
    $('couch').hidden=!couch;$('ledge-setup').hidden=!practice&&!bell;$('offline').hidden=!solo||story||couch||practice||bell;$('story').hidden=!story;$('cancel').hidden=!busy;
    $('choose').hidden=story||intercept||rush||rim||lasso||buzzer;$('duel').hidden=solo||lobby||busy;
    $('room-title').textContent=story?'After the Night Mail':couch?'Choose a seat':buzzer?'Last three seconds':bell?'Beat the bell':lasso?'Last-rope return':bench?'Cross the benches':rim?'Rim Rattle':crossfire?'Cover both sides':rush?'Running attacks':reel?'Slip Lead into Loop Lift':intercept?'Meet the rush':lantern?'Lantern return':ledge?'Foundry ledge scramble':grabs?'Viaduct grab practice':solo?'Exhibition':lobby?'Fight room':'Matchmaking';
    $('seats').replaceChildren();
    if(!lobby)lastChoice=clearedChoice=null;
    if(!lobby && ballotDialog.open)ballotDialog.close();
    if(lobby){
      const local=room.seats.findIndex(s=>s.id===room.id);
      for(const [i,seat] of room.seats.entries()){
        const s=publicSeat(seat,i,local);
        const li=document.createElement('li'),label=document.createElement('span'),state=document.createElement('small'),mug=document.createElement('canvas');
        mug.width=64;mug.height=48;mug.setAttribute('aria-hidden','true');thumb(mug,s.dog,.57,seatCoat(room.seats,i));
        const team=teamFor(room.teamPartner,i);li.style.setProperty('--tint',team?teamColors[team]:tints[i]);li.dataset.ready=String(s.ready);
        const tag=tagFor(s,i,false),name=roster[s.dog].name;
        label.className='seat-name';
        if(tag!==name){
          const nickname=document.createElement('bdi');
          nickname.textContent=tag;label.append(nickname,' · ');
        }
        label.append(name);
        state.textContent=(team?team+' · ':'')+(s.id===room.id?'You · ':'')+(s.ready?'Ready':s.id===0?'Host':'Picking');
        li.append(mug,label,state);
        if(room.host && s.id!==0){
          const kick=document.createElement('button');
          kick.className='remove-seat quiet';kick.type='button';kick.textContent='Remove';
          kick.setAttribute('aria-label','Remove '+label.textContent+' from room');
          kick.onclick=()=>room.removeGuest(s.id);li.append(kick);
        }
        $('seats').append(li);
      }
      $('room-stocks-row').hidden=!room.canStocks;$('room-stocks').disabled=!room.host;
      const timeChoice=$('room-stocks').querySelector('[value="time"]');
      timeChoice.hidden=timeChoice.disabled=!room.canTimeBattle;
      $('room-stocks').value=String(room.stocks);syncClock('room',room.stocks==='time');
      $('room-clock-row').hidden=!room.canClock;$('room-clock').disabled=!room.host;
      $('room-clock').value=String(room.canClock?room.minutes:0);
      $('room-format-row').hidden=!room.canTeams;$('room-format').disabled=!room.host;
      $('room-format-label').textContent=room.host?'Format':'Host’s format';$('room-format').value=String(room.teamPartner);
      $('room-settings').hidden=!room.host;
      $('guest-rules').hidden=room.host;
      if(!room.host){
        $('guest-rules').textContent=[
          room.canTeams && $('room-format').selectedOptions[0]?.text,
          scoreLabel(room.stocks),
          room.canClock && room.minutes ? room.minutes+' min' : 'No time limit'
        ].filter(Boolean).join(' · ');
      }
      refreshInvite();updateBallot();
      const me=room.seats.find(s=>s.id===room.id);$('ready').disabled=room.seats.length<2;
      $('warmup').hidden=room.seats.length!==1 || !room.host;
      $('ready').hidden=!$('warmup').hidden;
      $('ready').textContent=me?.ready?'Cancel ready':'Ready';
    }
    stagePreview();
    if(couch)couchPanel?.refresh();else refreshCoats();
    if(story){
      refreshShift();
      const act=currentAct(),picker=$('story-act');
      if(dog!==act.dog)choose(act.dog);
      picker.replaceChildren();
      calls.forEach((call,i)=>{
        if(wharfDispatch?i===calls.length-1:i<=cleared)picker.add(new Option((i<cleared?'✓ ':'')+call.title,String(i)));
      });
      picker.value=String(chapter);
      $('story-list').hidden=picker.options.length<2;
      $('room-title').textContent=wharfDispatch?'Boat practice':cleared===calls.length?'Shift complete':'Call '+(chapter+1)+' of '+calls.length;
      $('act').textContent=act.title;$('act').hidden=!$('story-list').hidden;
      $('story-copy').textContent=boatPractice()?'Practice the crossing with Fern. This won’t change your story progress.':act.line;
      $('take-call').textContent=boatPractice()?'Practice crossing':chapter<cleared?'Replay mission':act.partner?'Board the mailboat':act.rivals.length===1?'Fight '+roster[act.rivals[0]].name:'Fight for the dawn bell';
    }
  }
  function countdown(){
    if(room.phase!=='lobby')return;
    if(room.deadline){const message='Fight starts in '+Math.max(1,Math.ceil((room.deadline-Date.now())/1000))+'…';
      if($('status').textContent!==message)$('status').textContent=message;}
    if(roomPrompt.open){
      const message=room.deadline?$('status').textContent:'';
      if($('room-timer').textContent!==message)$('room-timer').textContent=message;
    }
  }
  function lobbyPrompt(r){
    if(r.invitesPaused && r.seats.length===1)return 'You can warm up while you wait.';
    return (r.seats.length===1?(r.quick?'Looking for players. Warm up until someone joins.':'Send the invite. Warm-up ends when a player joins.'):r.host?'Your Ready button starts a 10-second countdown. If everyone is ready, the fight starts now.':'Pick a dog and press Ready.');
  }
  function refreshInvite(changed=false){
    if(room.phase!=='lobby')return;
    const paused=room.invitesPaused;
    $('address').textContent=paused?'':room.code;
    $('address').hidden=$('copy').hidden=$('copy').disabled=paused;
    $('invite-pause').hidden=!paused;
    if(warmingUp)$('ledge-cue').textContent=paused?$('invite-pause').textContent:'Waiting for players…';
    if(changed && !room.deadline)$('status').textContent=lobbyPrompt(room);
  }
  const room=new PackRoom({
    invites:()=>refreshInvite(true),
    delay:slow=>{$('room-lag').hidden=!slow;},
    status:s=>{$('status').textContent=s;showSelect();},
    unavailable:code=>{$('duel').href='./index.html#room/'+code;$('duel').textContent='Try '+code+' in Duel rules';},
    lobby:(r,note)=>{
      if(warmingUp && r.phase==='lobby' && r.seats.length===1)return;
      const joined=warmingUp && r.phase==='lobby' && r.seats.length>1;
      showSelect();
      if(r.phase==='lobby'){
      if(joined){
        // Do not carry a held attack or jump through to Ready.
        const pad=readPads()[0];
        if(pad){const state=menuState(pad);padMask=state.bits;stick=state.dir;}
        $('status').tabIndex=-1;$('status').focus();
        note='Player joined. Pick your fighter and press Ready.';
      }
      if($('hide-names').checked && typeof note==='string' && note.endsWith(' returned to fighter select.'))note='A player returned to fighter select.';
      $('status').textContent=note||lobbyPrompt(r);
      countdown();}},
    connection:note=>{
      if(!net)return;
      waitingSince=0;waitNotice=false;
      const cue=$('ledge-cue');cue.textContent=note;cue.hidden=!note;
      resetInputs(true);
      if(ended)updateRematch();
      if(fightMenu.open)setMenuNotice(null);
    },
    input:(i,n,v)=>net?.receive(i,n,v)??false,
    label:tagFor,confirmed:()=>net?.confirmed ?? 0,
    results:()=>{
      if(net && !ended && room.phase==='results' && net.known.end!==null)finish(net.known.end);
      else updateRematch();
    },
    start:(list,stage,seed,slot)=>start(list,stage,seed,slot,true)
  },person());
  for(const [id,d] of Object.entries(roster)){
    const b=document.createElement('button');
    b.dataset.dog=id;b.type='button';b.className='roster-card';
    b.innerHTML=window.DogArt.rosterFace(id,0);
    b.setAttribute('aria-label','Choose '+d.name+', '+d.breed+', '+d.style);
    b.onclick=()=>{if(couch){if(table.current.source==='off')table.setSource(table.edit,'cpu');table.choose(id);couchPanel.refresh();}else choose(id);};
    $('roster').append(b);$('rival').add(new Option(d.name,id));
  }
  for(const [id,s] of Object.entries(stages))$('solo-stage').add(new Option(s.name,id));
  if(solo && stages[query.get('stage')])$('solo-stage').value=query.get('stage');
  if(solo){
    $('mode').textContent=story?'Side story · The Last Dispatch':'Solo fight';
    $('heading').textContent=story?'Lantern shift':'Fighter select';
    $('switch-mode').textContent='Online versus';$('switch-mode').href='./pack.html';
    $('rival').value='otis';if(story){
      $('switch-mode').hidden=true;
      $('home').href=wharfDispatch?'./index.html#training/practice':'./index.html#adventure';
      $('home').textContent=wharfDispatch?'‹ Find a drill':'‹ Story map';
    }
  }
  if(buzzer){
    $('mode').textContent='Time Battle · Night Mail';$('switch-mode').hidden=true;
    $('home').href='./index.html#training/practice';$('home').textContent='‹ Find a drill';
    $('ledge-roof').parentElement.hidden=true;
    const role=$('ledge-role');
    role.replaceChildren(new Option('Pip · Take the lead','steal'),new Option('Brisket · Keep the lead','guard'));
    role.value=query.get('bell');
    role.onchange=()=>{
      const defend=role.value==='guard';choose(defend?'brisket':'pip');
      $('heading').textContent='Play as '+roster[dog].name;
      $('ledge-brief').textContent=defend?'You lead by one at 142%. Pip is charging at the right ledge. Roll left past him and hold the lead until the bell.':
        'You trail by one. Brisket’s grab missed at 142%. Tap a side smash toward the ledge. A KO puts you ahead.';
    };
    role.onchange();$('ledge-start').textContent='Fight';$('ledge-start').onclick=startBell;
  }else if(bell){
    $('mode').textContent='Training · Lantern Viaduct';$('heading').textContent='Choose your dog';
    $('home').href='./index.html#training/practice';$('home').textContent='‹ Find a drill';$('switch-mode').hidden=true;
    $('ledge-roof').parentElement.hidden=true;
    const role=$('ledge-role');
    role.replaceChildren(new Option('Chase the leader','chase'),new Option('Protect your lead','hold'));
    role.value=query.get('bell')==='hold'?'hold':'chase';
    role.onchange=()=>$('ledge-brief').textContent=role.value==='hold'?
      'You have two stocks at 135%. Three rivals have one each. Keep your lead for ten seconds.':
      'Ten seconds left. The leader is on your right with two stocks at 135%. Take their stock before the bell.';
    role.onchange();$('ledge-start').textContent='Fight';$('ledge-start').onclick=startBell;
  }else if(lasso){
    $('mode').textContent='Night Mail';$('switch-mode').hidden=true;
    $('home').href='./index.html#training/practice';$('home').textContent='‹ Find a drill';
    const role=$('ledge-role');
    role.replaceChildren(new Option('Guided return','guide'),new Option('Full speed','speed'),new Option('Guard the ledge · 3 stocks','guard'));
    role.value=['speed','guard'].includes(query.get('lasso'))?query.get('lasso'):'guide';
    $('roof-label').textContent='Starting ledge';
    $('ledge-roof').replaceChildren(new Option('Left ledge','0'),new Option('Right ledge','1'));
    $('ledge-roof').value=query.get('side')==='right'?'1':'0';
    role.onchange=()=>{
      const guard=role.value==='guard';
      choose(guard?'pip':'noodle');$('heading').textContent='Play as '+roster[dog].name;
      $('ledge-start').textContent=guard?'Fight Noodle':'Try the return';
      $('ledge-brief').textContent=guard?'Play Pip in a three-stock fight. Noodle starts low with one way back. Cover his return.':
        'Your jump and air dodge are spent. Drift toward the roof, then cast Ledge Lasso with Up + Special.'+
        (role.value==='guide'?' Time pauses when the rope can reach.':'');
    };
    role.onchange();$('ledge-start').onclick=startDrill;
  }else if(bench){
    $('mode').textContent='Training · Picnic Table';$('heading').textContent='Choose your dog';
    $('home').href='./index.html#training/practice';$('home').textContent='‹ Find a drill';$('switch-mode').hidden=true;
    const role=$('ledge-role');
    role.replaceChildren(new Option('Guided takeoff','guide'),new Option('Full speed','speed'));
    role.value=query.get('bench')==='speed'?'speed':'guide';
    $('roof-label').textContent='Starting bench';
    $('ledge-roof').replaceChildren(new Option('Left bench','0'),new Option('Right bench','1'));
    $('ledge-roof').value=query.get('side')==='right'?'1':'0';
    role.onchange=()=>$('ledge-brief').textContent='Run off the bench toward the gap. Tap Jump + Attack in the air, then jump again to reach the other side.'+
      (role.value==='guide'?' The fight waits at the edge.':'');
    role.onchange();$('ledge-start').onclick=startDrill;
  }else if(rim){
    $('mode').textContent='Training · Lantern Viaduct';$('switch-mode').hidden=true;
    $('home').href='./index.html#training/practice';$('home').textContent='‹ Find a drill';
    $('ledge-roof').parentElement.hidden=true;
    const role=$('ledge-role');
    role.replaceChildren(new Option('Clover · Land both hits','attack'),new Option('Fern · Guided escape','guide'),new Option('Fern · Full speed','speed'));
    role.value=['attack','speed'].includes(query.get('rim'))?query.get('rim'):'guide';
    role.onchange=()=>{
      choose(role.value==='attack'?'clover':'fern');
      $('heading').textContent='Play as '+roster[dog].name;
      $('ledge-brief').textContent=role.value==='attack'?'Fern starts at the edge of the disc’s reach with 150% damage. Hit her with both swings of down smash.':
        'Flick right when Clover’s first hit connects.'+(role.value==='guide'?' The fight waits at impact. Tap Attack to see what happens if you stay still.':'');
    };
    role.onchange();$('ledge-start').onclick=startDrill;
  }else if(crossfire){
    $('mode').textContent='Training · Lantern Viaduct';$('heading').textContent='Choose your dog';
    $('home').href='./index.html#training/practice';$('home').textContent='‹ Find a drill';$('switch-mode').hidden=true;
    for(const id of ['ledge-role','ledge-roof'])$(id).closest('label').hidden=true;
    $('ledge-brief').textContent='Hold Shield as Brisket jumps. Block Air Ram and Pip’s jab together, or release just before they hit to parry both.';
    $('ledge-start').onclick=startDrill;
  }else if(practice && !intercept && !rush){
    $('mode').textContent=grabs||lantern?'Training · Lantern Viaduct':'Training · Lowbell Foundry';$('heading').textContent='Choose your dog';
    $('home').href='./index.html#training/practice';$('home').textContent='‹ Find a drill';$('switch-mode').hidden=true;
    const role=$('ledge-role');
    $('ledge-roof').closest('label').hidden=grabs;
    if(lantern){
      role.parentElement.hidden=true;
      $('ledge-roof').replaceChildren(new Option('Left lantern','0'),new Option('Right lantern','1'));
      $('ledge-roof').value=query.get('side')==='right'?'1':'0';
    }else if(grabs){
      role.replaceChildren(new Option('Double grab','pairs'),new Option('Break up a grab','rescue'));
      role.value=query.get('grabs')==='rescue'?'rescue':'pairs';
    }else if(['crossing','cage','exit'].includes(query.get('ledge')))role.value=query.get('ledge');
    const brief=()=>{
      $('roof-label').textContent=lantern?'Starting side':role.value==='exit'?'Guarded roof':'Starting roof';
      $('ledge-brief').textContent=lantern?'Find marker 1 on the radar. Steer inward and use your air jump to reach the hanging basket. Jump again to reach the bridge.':ledge?window.DogPack.ledgePracticeRoles[role.value].brief:
      role.value==='rescue'?'Brisket has your partner. Run in during his pummel and hit him before he can throw.':
      'Grab the dog beside you. Tap Attack for a pummel, then choose a direction to throw. The far pair starts with you.';
    };
    $('ledge-role').onchange=brief;brief();$('ledge-start').onclick=startDrill;
  }
  if(intercept){
    $('mode').textContent='Training · Lantern Viaduct';$('heading').textContent='Noodle’s rope range';$('switch-mode').hidden=true;
    $('home').href='./index.html#training/practice';$('home').textContent='‹ Find a drill';
    $('ledge-roof').parentElement.hidden=true;
    const role=$('ledge-role');
    if(reel){
      role.replaceChildren(new Option('Guided combo','guide'),new Option('Full-speed combo','speed'),new Option('Defend the landing','defend'));
      role.value=query.get('intercept');
      role.onchange=()=>{
        choose(role.value==='defend'?'pip':'noodle');
        $('heading').textContent=role.value==='defend'?'Play as Pip':'Play as Noodle';
        $('ledge-brief').textContent=role.value==='defend'?'Noodle casts early. Let the rope hit, then hold Shield before Loop Lift lands.':
          'Short-hop forward air pulls Pip toward you. Land and catch him with up tilt before he can shield.'+
          (role.value==='guide'?' The fight waits at both attack inputs.':'');
      };
      role.onchange();$('ledge-start').onclick=startDrill;
    }else{
      role.replaceChildren(new Option('Stop Pip at the knot','tip'),new Option('Jab inside the rope','inside'));
      const brief=()=>$('ledge-brief').textContent=role.value==='tip'?
        'Pip will walk toward you. From a standstill, tap Right + Attack to catch him with the knot.':
        'Pip starts closer. Center your direction and tap Attack to interrupt him with Ankle Tap.';
      role.onchange=brief;brief();$('ledge-start').onclick=startDrill;
    }
  }
  if(rush){
    $('mode').textContent='Training · Lantern Viaduct';$('heading').textContent='Running attacks';
    $('home').href='./index.html#training/practice';$('home').textContent='‹ Find a drill';$('switch-mode').hidden=true;
    $('ledge-roof').parentElement.hidden=true;
    const role=$('ledge-role');
    role.replaceChildren(new Option('Fern · Hurdle Kick','fern'),new Option('Otis · Heel Brake','otis'));
    role.value=dog;
    role.onchange=()=>{
      choose(role.value);
      $('ledge-brief').textContent=dog==='fern'?'Run at Brisket and tap Attack. Jump as the kick lands, then aim forward and tap Attack in the air.':
        'Run at Pip with Clover behind you. Tap Attack to shoulder Pip and let the stamp catch Clover.';
    };
    role.onchange();$('ledge-start').onclick=startDrill;
  }
  function startBell(){
    if(buzzer){
      const defend=$('ledge-role').value==='guard',rival=defend?'pip':'brisket';
      start([{...person(),source:'solo'},{dog:rival,name:roster[rival].name,source:'cpu',cpuLevel:'rival'}],'nightmail',581,0,false,0,'time');
      window.DogPack.setPointFinish(world,defend);return;
    }
    const opponents=['brisket','clover','noodle','pip'].filter(id=>id!==dog).slice(0,3);
    const cast=[person(),...opponents.map(id=>({dog:id,name:roster[id].name}))];
    start(cast,'viaduct',581,0,false);
    window.DogPack.setBellFinish(world,$('ledge-role').value==='hold');
  }
  function startDrill(){
    const others=Object.keys(roster).filter(id=>id!==dog);
    const rescue=grabs && $('ledge-role').value==='rescue';
    if(lasso){
      const mode=$('ledge-role').value,right=$('ledge-roof').value==='1',guard=mode==='guard';
      const rival=guard?'noodle':'pip';
      start([person(),{dog:rival,name:roster[rival].name,source:'cpu',cpuLevel:'rival'}],'nightmail',581,0,false,0,guard?3:1);
      if(guard){
        exercise=null;$('ledge-cue').hidden=true;window.DogPack.placeLassoReturn(world,1,right);
        $('retry-drill').textContent='Restart opening';
        $('stage-title').textContent='Guard the return · Night Mail';return;
      }
      exercise=new window.DogPack.LassoReturn(world,mode==='guide',right);
    }else if(bench){
      const rival=dog==='brisket'?'pip':'brisket';
      start([person(),{dog:rival,name:roster[rival].name}],'picnic',581,0,false);
      exercise=new window.DogPack.BenchCrossing(world,$('ledge-role').value==='guide',$('ledge-roof').value==='1');
    }else if(lantern){
      start([person(),...others.slice(0,3).map(id=>({dog:id,name:roster[id].name}))],'viaduct',93,0,false);
      exercise=new window.DogPack.LanternReturn(world,$('ledge-roof').value==='1');
    }else if(rim){
      const mode=$('ledge-role').value,rival=mode==='attack'?'fern':'clover';
      start([person(),{dog:rival,name:roster[rival].name}],'viaduct',581,0,false);
      exercise=new window.DogPack.RimRattleDrill(world,mode);
    }else if(crossfire){
      start([person(),{dog:'brisket',name:'Brisket'},{dog:'pip',name:'Pip'}],'viaduct',581,0,false);
      exercise=new window.DogPack.CrossfireDrill(world);
    }else if(rush){
      const rivals=dog==='fern'?[{dog:'brisket',name:'Brisket'}]:[{dog:'pip',name:'Pip'},{dog:'clover',name:'Clover'}];
      start([person(),...rivals],'viaduct',581,0,false);exercise=new window.DogPack.RunningAttackDrill(world);
    }else if(reel){
      const mode=$('ledge-role').value,rival=mode==='defend'?'noodle':'pip';
      start([person(),{dog:rival,name:roster[rival].name}],'viaduct',581,0,false);
      exercise=new window.DogPack.SlipLeadDrill(world,mode);
    }else if(intercept){
      start([person(),{dog:'pip',name:'CPU'}],'viaduct',581,0,false);
      exercise=new window.DogPack.RopeIntercept(world,$('ledge-role').value==='inside');
    }else if(rescue){
      start([person(),{dog:'brisket',name:'Grabber'},{dog:'noodle',name:'Partner'}],'viaduct',581,0,false);
      exercise=new window.DogPack.ViaductRescue(world);
    }else if(grabs){
      start([person(),{dog:others[0],name:'Your rival'},{dog:others[1],name:'Partner'},{dog:others[2],name:'Their rival'}],'viaduct',581,0,false);
      exercise=new window.DogPack.ViaductGrabs(world);
    }else if($('ledge-role').value==='exit'){
      start([person(),{dog:'brisket',name:'Brisket'}],'foundry',581,0,false);
      exercise=new window.DogPack.FoundryExit(world,Number($('ledge-roof').value));
    }else if($('ledge-role').value==='cage'){
      start([person(),{dog:'brisket',name:'Brisket'}],'foundry',581,0,false);
      exercise=new window.DogPack.FoundryCage(world,Number($('ledge-roof').value));
    }else if($('ledge-role').value==='crossing'){
      start([person(),{dog:'pip',name:'Runner'}],'foundry',581,0,false);
      exercise=new window.DogPack.FoundryCrossing(world,Number($('ledge-roof').value));
    }else{
      start([person(),{dog:others[0],name:'At the ledge'},{dog:others[1],name:'Roof guard'}],'foundry',581,0,false);
      exercise=new window.DogPack.FoundryPractice(world,$('ledge-role').value,Number($('ledge-roof').value));
    }
    $('ledge-cue').textContent=exercise.cue;$('ledge-cue').hidden=false;
    $('stage-title').textContent=lasso?'Last-rope return':bench?'Cross the benches':lantern?'Lantern return':rim?'Rim Rattle':crossfire?'Cover both sides':rush?(dog==='fern'?'Hurdle Kick':'Heel Brake'):reel?(exercise.defend?'Defend the landing':'Slip Lead into Loop Lift'):intercept?'Meet the rush':rescue?'Viaduct rescue':grabs?'Viaduct double grab':window.DogPack.ledgePracticeRoles[exercise.role].title;
  }
  function endDrill(outcome){
    ended=true;
    $('result-stage').textContent=$('stage-title').textContent;
    if(typeof exercise.feedback==='function'){
      const [title,note]=exercise.feedback(outcome);
      $('winner').textContent=title;$('outcome').textContent=note;
    }else if(exercise instanceof window.DogPack.ViaductRescue){
      $('winner').textContent=outcome==='clear'?'Partner freed':outcome==='thrown'?'Throw got through':'Grip broken';
      $('outcome').textContent=outcome==='clear'?'You interrupted Brisket in '+(exercise.frames/60).toFixed(2)+' seconds.':
        'Close in from behind Brisket and tap Attack as you reach him.';
    }else if(exercise.role==='crossing'){
      $('winner').textContent=outcome==='clear'?'Crossing stopped':outcome==='landed'?'Pip landed':'Try the crossing again';
      $('outcome').textContent=outcome==='clear'?'Intercepted in '+(exercise.frames/60).toFixed(2)+' seconds.':
        'Wait for Pip to jump. Meet him with an aerial, or aim up as he comes down.';
    }else if(grabs){
      $('winner').textContent=outcome==='clear'?'Two clean throws':outcome==='escaped'?'Rival escaped':'Try the catch again';
      $('outcome').textContent=outcome==='clear'?'You landed a pummel and a '+exercise.throwSide+' throw.':outcome==='early'?
        'Tap Attack while holding your rival, then choose your throw.':outcome==='escaped'?'Choose your throw before your rival breaks free.':'Grab from beside your rival to start both pairs.';
    }else{
      $('winner').textContent=outcome==='clear'?'Back onstage':outcome==='fall'?'Missed the roof':'Time up';
      $('outcome').textContent=outcome==='clear'?'Landed in '+(exercise.frames/60).toFixed(2)+' seconds.':exercise.role==='escape'?
        'After the bump, use your air jump to cross the gap.':exercise.caught?'Try a ledge jump or roll past the guard.':'Steer toward the marked lip as you fall.';
    }
    $('again').disabled=false;$('again').textContent='Change drill';$('rematch').hidden=false;$('rematch').textContent='Try again';
    if(lasso && outcome==='clear'){
      $('ledge-role').value=exercise.guided?'speed':'guard';$('ledge-role').onchange();
      $('rematch').textContent=exercise.guided?'Try at full speed':'Guard the return';
    }
    if(bench && outcome==='clear'){
      if(exercise.guided){$('ledge-role').value='speed';$('ledge-role').onchange();$('rematch').textContent='Try at full speed';}
      else{$('ledge-roof').value=exercise.dir===1?'1':'0';$('rematch').textContent='Cross the other way';}
    }
    if(lantern && outcome==='basket'){
      $('ledge-roof').value=exercise.right?'0':'1';$('rematch').textContent='Try the other side';
    }
    if(exercise.role==='exit' && outcome==='clear'){
      $('ledge-roof').value=String(1-exercise.guarded);
      $('rematch').textContent='Swap roofs';
    }
    if(rim && (exercise.mode==='attack' && outcome==='finish' || exercise.mode==='guide' && outcome==='escaped')){
      $('ledge-role').value=exercise.defend?'speed':'guide';$('ledge-role').onchange();
      $('rematch').textContent=exercise.defend?'Try at full speed':'Play as Fern';
    }else if(reel && exercise.mode==='guide' && outcome==='clear'){
      $('ledge-role').value='speed';$('ledge-role').onchange();$('rematch').textContent='Try at full speed';
    }else if(intercept && !reel && outcome==='clear'){
      $('ledge-role').value=exercise.inside?'tip':'inside';$('ledge-role').onchange();
      $('rematch').textContent=exercise.inside?'Try full reach':'Try close range';
    }
    if(rim && exercise.mode==='speed')$('again').textContent='Fight Clover · 3 stocks';
    if(reel && exercise.defend && outcome==='defended')$('again').textContent='Fight Noodle · 3 stocks';
    presentResult($('rematch'));
  }
  if(couch){
    document.body.classList.add('couch-game');
    document.querySelector('.tag').hidden=true;$('switch-mode').href='./index.html#local';$('switch-mode').textContent='Two-player duel rules';
    couchPanel=window.DogPack.mountCouch({table,thumb,select:kind=>{
      choose(kind);stagePreview();
      $('couch-spar').textContent=table.edgeDuel?'Edge duel · 120%':haymakerLineup()?'Face Haymaker':'Spar at 80%';
      const enterEdge=edgeEntry && table.edgeDuel, edgePairs=pairedEdges && table.lineup().length===4;
      $('mode').textContent=enterEdge?'Local versus · Edge duel':edgePairs?'Four-player edgeguards':'Local versus · 2–4 fighters';
      $('couch-start').textContent=enterEdge?'Start edge duel':'Choose stage';
      $('couch-start').setAttribute('aria-haspopup',enterEdge?'false':'dialog');
      if(enterEdge)$('couch-spar').hidden=true;
      if(haymakerLineup() && table.current.source==='cpu')$('couch-hint').textContent='Pip starts at 130% by the edge. After a KO, pause to review the stock and try again.';
      const lost=table.missing(table.lineup(),readPads());
      $('status').textContent=lost?'Reconnect the controller for '+lost.name+', or change its seat.':
        edgePairs?'Both outside dogs start at 60%. Grab, then aim toward the edge to throw.':'';
      if(lost && ballotDialog.open)ballotDialog.close();
    },readPads,bindings:layout.keyboard,layouts,saveLayout:(i,key)=>write(padKey(i),key),saveName:(i,n)=>write('dog-fight-3.tag.'+i,n),launch:()=>edgeEntry && table.edgeDuel?startCouchSpar():openStages(),spar:startCouchSpar});
  }else if(!solo){$('switch-mode').href='./index.html#solo';}
  function haymakerLineup(){
    const list=table.lineup();
    return finishOpening && list.length===2 && list[0].source!=='cpu' && list[0].dog==='pip' &&
      list[1].source==='cpu' && list[1].dog==='brisket' && list[1].cpuLevel==='rookie';
  }
  function startCouchSpar(){
    if(!(table.canSpar || table.edgeDuel) || !table.canStart(readPads())){
      if(ended){$('rematch-state').hidden=false;$('rematch-state').textContent='Reconnect the controller to spar again.';}
      return;
    }
    edgeEntry=false;
    couchSpar=true;couchSeries=null;
    const compare=haymakerLineup();
    if(compare)couchSpar='haymaker';
    else if(table.edgeDuel)couchSpar='edgeDuel';
    start(table.lineup(),'nightmail',compare?42:3,0,false);
    if(compare){
      const [p,r]=world.dogs,floor=world.terrain[0],x=floor.x2-44;
      Object.assign(p,{x,y:floor.y,ground:0,face:-1,damage:130});
      Object.assign(r,{x:x-65,y:floor.y,ground:0,face:1});
      $('stage-title').textContent='Face Haymaker · Night Mail';
    }else if(couchSpar==='edgeDuel'){
      world.openEdgeDuel(edgeOpening.attacker,edgeOpening.damage,edgeOpening.tip);
      $('stage-title').textContent=world.dogs[edgeOpening.attacker].kit.smashes.side==='noodleLeadSnap'?
        (edgeOpening.tip?'Rope tip':'Close range')+' · Night Mail':'Edge duel · Night Mail';
    }else world.openSmashSpar();
  }
  $('couch-spar').onclick=startCouchSpar;
  function launchCouch(choice){
    const list=table.lineup(),pool=window.DogPack.stageIdsForPlayers(list.length);
    if(!table.canStart(readPads())){
      if(ended && couchSeries){
        const lost=table.missing(list,readPads());
        const note=ballotDialog.open?$('ballot-rule'):$('rematch-state');
        note.hidden=false;note.textContent='Reconnect '+(lost?.name || 'the missing controller')+' to continue the set.';
        return;
      }
      if(ballotDialog.open)ballotDialog.close();
      showSelect();return;
    }
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    const stage=choice==='random'?window.DogPack.resolveStage(list.map(s=>({...s,vote:'random'})),
      window.DogFight.seededRandom(seed),ended?roundStage:undefined):choice;
    if(!pool.includes(stage))return;
    if(!ended || couchSpar || couchSeries?.champion!=null){
      couchSeries=firstToTwo?new window.DogPack.CouchSet(stage,list,table.teamPartner):null;
    }else if(couchSeries && world.end>=0){
      const i=couchSeries.fighterPicker;
      if(!couchSeries.advance(stage,stageCatalog,nextDog))return;
      if(i!==null && nextDog!=null){
        list[i].dog=nextDog;table.choose(nextDog,table.seats[list[i].slot]);
      }
    }else if(couchSeries && stage!==roundStage)return;
    couchSpar=false;
    if(!ended && checkNext){
      buttonCheck=new window.DogPack.ButtonCheck(list,stage,seed,table.teamPartner,impact);
      checkNext=false;
    }
    start(list,stage,seed,0,false);
  }
  $('hide-names').onchange=()=>{
    write(hiddenKey,$('hide-names').checked?'1':'0');
    if($('status').textContent.endsWith(' returned to fighter select.'))$('status').textContent='A player returned to fighter select.';
    showSelect();
  };
  $('neutral').onclick=()=>{$('tag').value='';$('tag').onchange();$('tag').focus();};
  $('tag').oninput=()=>{$('neutral').hidden=!cleanName($('tag').value);};
  $('tag').onchange=()=>{$('neutral').hidden=!cleanName($('tag').value);$('tag').value=cleanName($('tag').value);write(nameKey,$('tag').value);room.pick(person());};
  $('create').onclick=()=>room.open('create');$('quick').onclick=()=>room.open('quick');
  $('join-form').onsubmit=e=>{e.preventDefault();
    const invite=window.DogOnline.invitation($('code').value,'group'),code=invite?.code || '';
    if(invite?.kind==='duel'){location.href='./index.html#room/'+code;return;}
    $('duel').textContent='1v1 rules & sets';$('duel').href='./index.html#online/duel';room.open('join',code);};
  $('cancel').onclick=$('leave').onclick=()=>{
    room.leave();$('status').textContent='';showSelect();$('quick').focus();
    const back=new URL(location.href);
    if(back.searchParams.has('room')){
      back.searchParams.delete('room');history.replaceState(history.state,'',back);
    }
  };
  $('copy').onclick=async()=>{
    if(room.phase!=='lobby'||room.invitesPaused)return;
    const peer=room.peer,u=new URL('pack.html',location.href);u.searchParams.set('room',room.code);
    let note='Invite copied.';
    try{await navigator.clipboard.writeText(u.href);}catch{note=u.href;}
    if(room.peer===peer && room.phase==='lobby' && !room.invitesPaused && !room.deadline)$('status').textContent=note;
  };
  $('solo-stage').onchange=stagePreview;
  $('ready').onclick=()=>room.ready();
  function startWarmup(){
    if(room.phase!=='lobby' || !room.host || room.seats.length!==1)return;
    const pick=room.seats[0].vote,stage=Object.hasOwn(stageCatalog,pick)?pick:room.stage;
    const rival=dog==='brisket'?'pip':'brisket';
    warmingUp=true;
    start([person(),{dog:rival,name:'CPU',cpuLevel:'rookie'}],stage,fightSeed(stage),0,false);
    $('stage-title').textContent='Warm-up · '+stageCatalog[stage].name;
    $('exit').textContent='Back to room';
    refreshInvite();
    $('ledge-cue').hidden=false;
  }
  $('warmup').onclick=startWarmup;
  function fightSeed(stage){
    return stage==='wharf' && boatOpening.value!=='standard'?39:crypto.getRandomValues(new Uint32Array(1))[0];
  }
  function exhibition(){
    const stage=$('solo-stage').value;
    start([person(),{dog:$('rival').value,name:'CPU'}],stage,fightSeed(stage),0,false);
    applyBoatOpening();
  }
  $('spar').onclick=exhibition;
  let filmTime=0,endingFilm=false,captionHeight=0;
  new ResizeObserver(()=>{captionHeight=$('film-caption').offsetHeight;}).observe($('film-caption'));
  $('story-act').onchange=()=>{chapter=Number($('story-act').value);boatOpening.value='standard';showSelect();};
  function openStoryFilm(ending){
    endingFilm=ending;
    const script=ending?currentAct().ending:currentAct();
    filmTime=performance.now();$('speaker').textContent=script.speaker;$('line').textContent=script.quote;
    $('roll').textContent=ending?'Continue':'Fight';$('film').showModal();$('roll').focus();
    captionHeight=$('film-caption').offsetHeight;padMask=readPads()[0]?.buttons[0]?.pressed?1:0;
  }
  $('take-call').onclick=()=>openStoryFilm(false);
  function storyRound(){
    const act=currentAct(),crew=act.partner?[act.partner,...act.rivals]:act.rivals;
    const cast=[{...person(),dog:act.dog},...crew.map(id=>({dog:id,name:roster[id].name,
      source:'cpu',cpuLevel:id===act.partner?'arcade':act.level}))];
    start(cast,act.stage,fightSeed(act.stage),0,false,act.partner?1:0);
    if(!boatPractice() && chapter===progressCount(shiftSlot) && read(save)===shiftSlot){
      if(shiftSlot===null && write(save,0))shiftSlot='0';
      if(shiftSlot!==null)write(save+'.time',Date.now());
    }
    if(applyBoatOpening())return;
    act.opening?.forEach(([ground,across,face],i)=>{
      const deck=world.terrain[ground];
      Object.assign(world.dogs[i],{ground,face,x:deck.x1+(deck.x2-deck.x1)*across,y:deck.y});
    });
  }
  $('roll').onclick=()=>{$('film').close();if(endingFilm)presentResult($('again'));else storyRound();};
  $('film').oncancel=e=>{
    e.preventDefault();$('film').close();
    if(endingFilm)presentResult($('again'));else $('take-call').focus();
  };
  let openingReturn=null;
  function applyBoatOpening(){
    if(roundStage!=='wharf' || boatOpening.value==='standard')return false;
    const role=boatOpening.value;
    openingReturn=role==='guard'?(world.teamPartner?2:1):0;
    world.placeWharfReturn(openingReturn,role==='catch'?1:0);
    $('stage-title').textContent=role==='catch'?'Air jump, then ease off above the scow':
      role==='special'?'Aim up and use Special to reach a boat':'Cover the returning fighter';
    $('retry-drill').hidden=false;$('retry-drill').textContent='Replay opening';
    return true;
  }
  function start(list,stage,seed,slot,network,storyPartner=0,stocks=practice||bell?1:3){
    if(roomPrompt.open)roomPrompt.close();
    stockReview?.dismiss();openingReturn=null;nextDog=null;
    stockTape=(couch && !buttonCheck || network || buzzer)?new window.DogPack.StockReview(network?slot:null):null;
    $('result-photo').hidden=true;
    $('review-pause').hidden=$('review-result').hidden=true;
    if(ballotDialog.open)ballotDialog.close();
    if($('result').open)$('result').close();
    $('next-stage').hidden=true;$('rematch-state').hidden=true;$('rematch').disabled=false;$('rematch').removeAttribute('aria-pressed');$('rematch').removeAttribute('aria-busy');
    seats=list.map((s,i)=>network?publicSeat(s,i,slot):{...s});mine=slot;roundStage=stage;
    localSeats=couch?seats.reduce((mask,s,i)=>s.source==='cpu'?mask:mask|(1<<i),0):1<<mine;
    net=network?new PackRollback(seats,stage,seed,mine,(n,v)=>room.frame(n,v),openingFrames,room.crowdHits,room.teamPartner,room.canClock?room.minutes:0,room.fighterTilts,room.combatRevision,room.stocks,room.fighterAerials,room.fighterSmashes,room.shoulderContact,room.fighterFootwork,room.rimSetup,room.edgeHops,room.fighterLedges,room.chargedOpeners,room.groundCombat,room.grappleKits,room.defenseKits):null;
    if(net){
      net.slowRoom=!!room.slow;
      net.review=stockTape;
      net.checkScore=room.checkScore;
      if(room.canCheck)net.onCheck=(frame,stamp)=>room.reportState(frame,stamp);
    }
    world=buttonCheck || (net?net.world:new PackBattle(seats,stage,seed,couch?stockValue($('couch-stocks').value):stocks,couch?table.teamPartner:storyPartner,couch?Number($('couch-clock').value):bell?3:0));intro=network || buttonCheck?0:openingFrames;ended=false;debt=0;last=performance.now();
    music?.restart();
    track=window.StageMusic?.home(stage)?window.StageMusic.library(disk).pick(stage):stage;
    if(!window.YardScore?.scores[track])track=null;
    pairedEdgeSeed=null;
    if(pairOpening && !buttonCheck && !couchSpar && world.openPairFights(pairedEdges) && pairedEdges)pairedEdgeSeed=seed;
    const numbers=seats.map((s,i)=>(s.slot??i)+1);
    const labels=seats.map((s,i)=>{
      const number='P'+numbers[i],name=s.name && s.name!==number?fighterLabel(s,i):roster[s.dog].name;
      return (network && i===mine?'You, ':'')+number+' '+name;
    });
    const colors=world.dogs.map((f,i)=>teamColors[world.team(f)] || tints[numbers[i]-1]);
    radarView={radar:$('group-radar'),group:{numbers,labels,colors,mine:network?mine:null,drawMarkers:window.DogPack.radarMarkers,
      key:'Numbers mark the player seats.'+(network?' The bright outline marks you.':'')}};
    radarView.radar.hidden=true;
    $('stock-report').hidden=true;reportUntil=0;$('standings').hidden=true;
    flashes.length=0;if(!buttonCheck)(net?net.known:world).emit=impact;
    closeFightMenu();resetInputs(true);$('select').hidden=true;$('arena').hidden=false;
    menuHeld=new Set(readPads().filter(p=>p.buttons[9]?.pressed).map(p=>p.index));
    menuButton.textContent=network?'Menu':'Pause';menuButton.classList.toggle('online',network);
    menuButton.title=(network?'Fight menu':'Pause fight')+(couch?' (Esc / P / Start)':' (Esc / Start)');
    $('exit').textContent=network?'Leave room':practice||bell?'Change drill':story?wharfDispatch?'Change opening':'Back to dispatch':'Fighter select';
    $('retry-drill').hidden=!practice&&!bell&&!couchSpar && pairedEdgeSeed===null;$('retry-drill').textContent=(pairedEdgeSeed!==null || couchSpar==='haymaker' || couchSpar==='edgeDuel')?'Restart opening':couchSpar?'Restart at 80%':'Retry drill';
    $('touch').hidden=(couch&&!seats.some(s=>s.source==='keys0'))||!matchMedia('(pointer:coarse)').matches;
    $('stage-title').textContent=(couchSeries?'Game '+couchSeries.games.length+' · ':'')+(pairedEdgeSeed!==null?'Edgeguards · ':'')+stageCatalog[stage].name;$('call').textContent=buttonCheck?'':'3';$('hud').replaceChildren();
    if(couch){
      $('ledge-cue').hidden=!buttonCheck;
      if(buttonCheck){
        $('stage-title').textContent='Button check · '+stageCatalog[stage].name;
        $('ledge-cue').textContent='Tap or hold Jump to compare. Hold Shield + Special at each station to start.';
      }
    }
    for(const [i,s] of seats.entries()){const tile=document.createElement('div'),name=document.createElement('b'),score=document.createElement('strong');
      const damage=document.createElement('span'),stock=document.createElement('span');
      stock.className='stock-count';score.append(damage,stock);
      const cue=document.createElement('small');cue.className='return-cue';cue.hidden=true;
      if(buttonCheck){cue.dataset.readyHint=readyHint(s);cue.classList.add('check-input');}
      if(!buttonCheck && (localSeats&(1<<i)))cue.setAttribute('aria-live','polite');
      const team=world.team(world.dogs[i]),coat=world.coatFor(i),number='P'+numbers[i],yours=network && i===mine;
      const mug=document.createElement('span'),face=document.createElement('img'),seatNumber=document.createElement('span');
      mug.className='fighter-mug';face.alt='';face.src=window.DogArt.portrait(s.dog,coat);
      seatNumber.textContent=number;mug.append(face,seatNumber);mug.setAttribute('aria-hidden','true');
      tile.dataset.yours=String(yours);
      const identity=labels[i]+(team?', '+team+' team':'')+', '+window.DogArt.coatNames[s.dog][coat];
      tile.setAttribute('role','group');tile.setAttribute('aria-label',identity);tile.title=identity;
      name.textContent=(team?team[0]+' · ':'')+fighterLabel(s,i);if(team)name.title=team+' team · '+fighterLabel(s,i);tile.style.setProperty('--tint',team?teamColors[team]:tints[s.slot??i]);tile.append(mug,name,cue,score);$('hud').append(tile);}
    $('ring').focus({preventScroll:true});
  }
  function showStandings(battle){
    const table=$('standings'),body=table.tBodies[0],rows=battle.standings();
    $('set-wins').hidden=!couchSeries;$('time-points').hidden=!battle.timePoints;
    body.replaceChildren();
    for(const {seat,place,kos,selfKOs} of rows){
      const row=body.insertRow(),s=seats[seat],tied=rows.some(r=>r.seat!==seat && r.place===place);
      const rank=row.insertCell(),team=battle.team(battle.dogs[seat]);
      rank.textContent=team?team:(tied?'T':'')+place;if(team)rank.dataset.team=team;
      rank.setAttribute('aria-label',team?team+' team, '+(battle.end<0?'draw':'place '+place):(tied?'Tied for place ':'Place ')+place);
      const fighter=row.insertCell(),portrait=document.createElement('canvas'),label=document.createElement('span');
      portrait.width=50;portrait.height=40;portrait.setAttribute('aria-hidden','true');thumb(portrait,s.dog,.48,battle.coatFor(seat));
      label.textContent=tagFor(s,seat);
      const dog=roster[s.dog].name,yours=net && seat===mine;
      if(dog!==tagFor(s,seat) || yours){
        const name=document.createElement('small');
        name.textContent=dog===tagFor(s,seat)?'You':(yours?'You · ':'')+dog;label.append(name);
      }
      const entry=document.createElement('div');entry.append(portrait,label);fighter.append(entry);
      row.insertCell().textContent=kos;row.insertCell().textContent=selfKOs;row.dataset.first=String(place===1);
      if(couchSeries)row.insertCell().textContent=couchSeries.score[couchSeries.side(seat)];
      if(battle.timePoints)row.insertCell().textContent=battle.timePoints[seat];
    }
    table.tHead.rows[0].cells[0].textContent=battle.teamPartner?'Team':'Place';
    table.hidden=false;
  }
  function drawResultPhoto(battle,winner){
    const canvas=$('result-photo'),ctx=canvas.getContext('2d');
    window.DogPack.stageTicket(canvas,stageCatalog[roundStage],battle.time);
    ctx.fillStyle='#25233756';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#74614f';ctx.fillRect(0,canvas.height-5,canvas.width,5);
    ctx.fillStyle='#dfbd82';ctx.fillRect(0,canvas.height-6,canvas.width,2);
    const team=battle.teamPartner && battle.team(winner);
    const dogs=team?battle.dogs.filter(f=>battle.team(f)===team):[winner];
    dogs.forEach((f,i)=>window.DogArt.draw(ctx,seats[f.index].dog,canvas.width*(i+1)/(dogs.length+1),canvas.height-5,
      {pose:'win',time:1,scale:dogs.length===1?.69:.55,coat:battle.coatFor(f.index),face:i?-1:1}));
    canvas.hidden=false;
  }
  function finish(end,storyLoss=false){
    ended=true;
    const finalBattle=net?net.known:world;
    track=end>=0 && !storyLoss?'win-'+seats[end].dog:null;
    if(!window.YardScore?.scores[track])track=null;
    if(end>=0 && !storyLoss)drawResultPhoto(finalBattle,finalBattle.dogs[end]);
    const win=end>=0 && (end===mine || finalBattle.teamPartner && finalBattle.team(finalBattle.dogs[end])===finalBattle.team(finalBattle.dogs[mine]));
    $('result-stage').textContent=stageCatalog[roundStage].name+(net && room.game>1?' · Game '+room.game:'');
    $('winner').textContent=storyLoss?'Out of stocks':end<0?'Draw':tagFor(seats[end],end)+' wins';
    const stocks=end>=0?finalBattle.dogs[end].stocks:0;
    $('outcome').textContent=storyLoss?currentAct().title:end<0?'The last stocks fell together.':roster[seats[end].dog].name+' · '+stocks+(stocks===1?' stock left':' stocks left');
    if(finalBattle.teamPartner && end>=0){
      const team=finalBattle.team(finalBattle.dogs[end]),allies=finalBattle.dogs.filter(f=>finalBattle.team(f)===team);
      const left=allies.reduce((sum,f)=>sum+f.stocks,0);
      $('winner').textContent=team+' team wins';
      $('outcome').textContent=allies.map(f=>tagFor(seats[f.index],f.index)).join(' & ')+' · '+left+(left===1?' stock left':' stocks left');
    }
    if(finalBattle.endReason==='time'){
      const winningTeam=finalBattle.team(finalBattle.dogs[end]);
      const winners=finalBattle.dogs.filter(f=>winningTeam?finalBattle.team(f)===winningTeam:f.index===end);
      const rivals=finalBattle.dogs.filter(f=>!winners.includes(f)),sum=(total,f)=>total+finalBattle.scoreFor(f);
      const won=winners.reduce(sum,0),next=winningTeam?rivals.reduce(sum,0):Math.max(...rivals.map(f=>finalBattle.scoreFor(f)));
      const names=winningTeam?winners.map(f=>tagFor(seats[f.index],f.index)).join(' & '):roster[seats[end].dog].name;
      $('outcome').textContent=names+' · Time expired · '+won+(finalBattle.timePoints?(won===1?' point':' points'):(won===1?' stock':' stocks'))+' to '+next;
    }
    if(finalBattle.endReason==='sudden')$('outcome').textContent=finalBattle.timePoints?
      'Won the tiebreak at 300%':'Sudden Death · '+$('outcome').textContent;
    if(couchSeries)couchSeries.record(finalBattle);
    $('record-warning').textContent='Couldn’t save this fight on this device.';
    $('record-warning').hidden=true;
    if(!practice && !bell && !story && !couchSpar && openingReturn===null && !pairOpening &&
      (net || couch || boatOpening.value==='standard' || roundStage!=='wharf')){
      const record=window.DogPack.groupResult(finalBattle,seats,net?'online':couch?'local':'solo',mine,
        net?room.game:couchSeries?.games.length || 1);
      if(record && window.FightRecords.validGroup(record)){
        const id=historyBook.add(record);
        $('record-warning').hidden=!historyBook.transient.has(id);
      }
    }
    if((!practice || lasso && !exercise) && !story)showStandings(finalBattle);
    $('stock-report').hidden=true;reportUntil=0;
    if(story && win){
      $('outcome').textContent=boatPractice()?'Practice complete. Story progress unchanged.':currentAct().clear;
      nextChapter=null;
      if(!boatPractice() && read(save)!==shiftSlot){
        $('record-warning').textContent='Lantern Shift changed in another tab. That save was kept.';
        $('record-warning').hidden=false;
      }else if(!boatPractice() && chapter===cleared){
        cleared++;
        if(!write(save,cleared)){
          $('record-warning').textContent='Mission cleared for this tab only. Progress couldn’t be saved.';
          $('record-warning').hidden=false;
        }
        else{shiftSlot=String(cleared);write(save+'.time',Date.now());}
        nextChapter=Math.min(cleared,calls.length-1);
      }
    }
    $('again').textContent=story?wharfDispatch?'Change opening':'Back to dispatch':bell||lasso?'Change setup':'Fighter select';
    $('rematch').hidden=!net&&!couch&&!bell&&!lasso&&!(story&&!win);$('rematch').textContent=story?'Retry mission':bell?'Try again':'Rematch';
    $('again').disabled=false;
    $('next-stage').hidden=!(couch || (net && room.canVoteNext));$('next-stage').disabled=false;$('next-stage').textContent=net?'Vote for stage':'Change stage';
    if(couchSpar){
      $('rematch').textContent=couchSpar==='edgeDuel'?'Replay edge duel':couchSpar==='haymaker'?'Face Haymaker again':'Spar again at 80%';
      $('next-stage').hidden=couchSpar!=='edgeDuel';
      if(couchSpar==='edgeDuel')$('next-stage').textContent='Even match · Choose stage';
    }
    if(couchSeries){
      const game=couchSeries.games.length;
      $('result-stage').textContent='Game '+game+' · '+stageCatalog[roundStage].name;
      $('next-stage').hidden=true;
      if(couchSeries.champion!==null){
        $('winner').textContent+=' the set';
        $('rematch').textContent='New set';
      }else if(end<0){
        $('rematch').textContent='Replay game '+game;
      }else{
        const humans=couchSeries.humans;
        $('rematch').textContent=humans.length?'Choose next stage':'Next · '+stageCatalog[couchSeries.cpuStage()].name;
        $('rematch-state').hidden=false;
        $('rematch-state').textContent='Stage pick · '+pickerNames(humans.length?humans:couchSeries.pickers);
      }
    }
    if(net)updateRematch();
    const highlight=stockTape?.resultClip();
    $('review-result').hidden=!highlight;
    $('review-result').textContent=window.DogPack.reviewLabel(highlight,!!net);
    if(story && win && currentAct().ending){openStoryFilm(true);return;}
    presentResult(net?$('winner'):$('rematch').hidden?$('again'):$('rematch'));
  }
  function presentResult(focus){
    closeFightMenu();
    $('group-radar').hidden=true;
    scorePads.clear();
    for(const pad of readPads())scorePads.set(pad.index,menuState(pad));
    $('result').showModal();focus.focus();
  }
  function updateRematch(){
    if(!ended || !net)return;
    const voting=room.phase==='results' && !room.holding,button=$('rematch'),note=$('rematch-state');
    const mine=!!(room.rematchMask & (1<<room.id)),chosen=room.pendingRematch ?? mine;
    const voters=room.nextBallotSeats(),{pool,counts,leaders}=ballot(voters,room.stagePool());
    button.disabled=!voting || room.sendingVote;button.setAttribute('aria-busy',String(room.pendingRematch!==null || room.sendingVote));
    button.textContent=leaders.length?(chosen?'Cancel ready':'Ready'):(chosen?'Cancel rematch':'Rematch');button.setAttribute('aria-pressed',String(chosen));
    const waiting=seats.filter(s=>!(room.rematchMask & (1<<s.id)));
    note.hidden=false;
    const stageButton=$('next-stage');stageButton.disabled=!voting||room.sendingVote||room.pendingRematch!==null;
    stageButton.textContent=chosen?'View stage votes':'Vote for stage';
    if(ballotDialog.open)renderStageCards(pool,room.nextVotes[room.id],counts,chosen || stageButton.disabled,voters);
    const next=leaders.length?(leaders.length>1?'Tied · ':'Next · ')+leaders.map(stageName).join(' / ')+' — ':'';
    const status=!voting?'Confirming the finish…':waiting.length===1?'Waiting for '+tagFor(waiting[0],seats.indexOf(waiting[0]))+'…':
      (seats.length-waiting.length)+' of '+seats.length+' ready to play again';
    $('again').textContent=room.holding?'Leave room':'Fighter select';
    note.textContent=room.holding?room.connectionNote():room.sendingVote?'Sending stage vote…':next+status;
    if(stockReview?.dialog.open)$('review-room').textContent=note.textContent;
    if(voting && !ballotDialog.open && !button.disabled && document.activeElement===$('winner'))button.focus();
  }
  $('rematch').onclick=()=>{if(net){room.toggleRematch();return;}
    if(couchSpar)return startCouchSpar();
    if(couchSeries){
      if(couchSeries.champion!==null || world.end>=0 && couchSeries.humans.length)return openStages();
      return launchCouch(world.end<0?roundStage:couchSeries.cpuStage());
    }
    $('result').close();if(practice)startDrill();else if(bell)startBell();else if(story)storyRound();else if(couch)launchCouch(roundStage);};
  function edgeSettings(){
    const seat=seats[nextEdgeOpening.attacker];
    $('edge-attacker').textContent='P'+(seat.slot+1)+' attacks';
    $('edge-attacker').setAttribute('aria-label',$('edge-attacker').textContent+' as '+roster[seat.dog].name+'. Swap roles');
    const range=$('edge-range');
    range.hidden=seat.dog!=='noodle';
    range.textContent=nextEdgeOpening.tip?'Range · Rope tip':'Range · Close';
    range.setAttribute('aria-pressed',String(nextEdgeOpening.tip));
    range.setAttribute('aria-label','Start Noodle at rope tip distance');
    $('edge-damage').textContent='Start at '+nextEdgeOpening.damage+'%';
    $('edge-damage').setAttribute('aria-label',$('edge-damage').textContent+' defender damage. Change damage');
  }
  $('edge-attacker').onclick=()=>{nextEdgeOpening.attacker=1-nextEdgeOpening.attacker;edgeSettings();};
  $('edge-range').onclick=()=>{nextEdgeOpening.tip=!nextEdgeOpening.tip;edgeSettings();};
  $('edge-damage').onclick=()=>{nextEdgeOpening.damage=(nextEdgeOpening.damage+60)%180;edgeSettings();};
  function setMenuNotice(lost){
    if(buttonCheck){
      for(const station of buttonCheck.stations)if(station)station.held=0;
      if(lost)buttonCheck.stations[seats.indexOf(lost)].ready=false;
    }
    missingSeat=lost || null;
    $('edge-opening').hidden=$('even-match').hidden=couchSpar!=='edgeDuel';
    if(couchSpar==='edgeDuel'){
      edgeSettings();
      $('edge-attacker').disabled=$('edge-damage').disabled=$('edge-range').disabled=$('even-match').disabled=!!lost;
    }
    $('break-title').textContent=lost?'Controller disconnected':net?'Fight menu':'Paused';
    $('break-note').textContent=lost?'Reconnect the controller for '+lost.name+', or change seats in fighter select.':net?(room.connectionNote() || (room.slow?'Slow connection. The fight continues online.':'The fight continues online.')):couchSpar==='edgeDuel'?'Restart opening to try these roles and damage at the ledge.':couchSpar==='haymaker'?'Try shielding Brisket’s Haymaker at the edge.':couchSpar?'Both dogs open at 80%. Try a side smash, then restart and try Shield.':'';
    $('resume').disabled=!!lost;$('retry-drill').disabled=!!lost;
  }
  function openFightMenu(lost){
    if(!world || ended || fightMenu.open)return;
    const recent=stockTape?.pauseClip();
    $('review-pause').hidden=!!net || !recent;
    $('review-pause').textContent=recent?.exchange?'Review smash exchange':world.timePoints?'Review last KO':'Review last stock';
    nextEdgeOpening={...edgeOpening};
    syncCameraButton();setMenuNotice(lost);
    if(!net){debt=0;redrawPause=true;}
    resetInputs();scorePads.clear();
    for(const p of readPads())scorePads.set(p.index,menuState(p));
    menuButton.setAttribute('aria-expanded','true');fightMenu.showModal();
    (lost?$('break-title'):$('resume')).focus();
  }
  function closeFightMenu(){
    if(fightMenu.open)fightMenu.close();
    menuButton.setAttribute('aria-expanded','false');missingSeat=null;
  }
  function resume(){
    if(!fightMenu.open || table?.missing(seats,readPads()))return;
    closeFightMenu();resetInputs(true);
    if(!net){debt=0;last=performance.now();}
    $('ring').focus({preventScroll:true});
  }
  function moveMenuFocus(dir,dialog=fightMenu){
    const buttons=[...dialog.querySelectorAll('button:enabled')].filter(b=>b.getClientRects().length);
    const i=buttons.indexOf(document.activeElement);
    buttons[i<0?(dir>0?0:buttons.length-1):(i+dir+buttons.length)%buttons.length]?.focus();
  }
  menuButton.onclick=()=>openFightMenu(table?.missing(seats,readPads()));
  $('resume').onclick=resume;
  $('even-match').onclick=()=>{if(couchSpar==='edgeDuel')launchCouch(roundStage);};
  $('retry-drill').onclick=()=>{
    if(pairedEdgeSeed!==null)return start(seats,roundStage,pairedEdgeSeed,0,false);
    if(couchSpar==='edgeDuel')edgeOpening={...nextEdgeOpening};
    if(couchSpar)startCouchSpar();
    else if(bell)startBell();
    else if(practice)startDrill();
    else if(story)storyRound();
    else exhibition();
  };
  fightMenu.oncancel=e=>{e.preventDefault();resume();};
  function backFromResults(){
    // Changing setup online affects the other players. Require confirmation
    // there and on drills whose second button starts a new challenge.
    if(net || rim || reel)$('again').focus();
    else $('again').click();
  }
  $('result').oncancel=e=>{e.preventDefault();backFromResults();};
  $('again').onclick=()=>{if(net){if(room.holding){room.leave();showSelect();}else room.fighterSelect();return;}
    if(rim && exercise?.mode==='speed'){location.href='./index.html#solo/slip-the-rim';return;}
    if(reel && exercise?.defend && exercise.outcome==='defended'){
      location.href='./index.html#solo/read-noodle';return;
    }
    if(story && nextChapter!==null){chapter=nextChapter;nextChapter=null;}
    showSelect();if(story)$('take-call').focus();
    else if(couch)$('couch-slots').children[table.edit].focus();
    else selectStart().focus();
  };
  $('exit').onclick=()=>{
    if(net){room.leave();$('status').textContent='You left the room.';}
    const disconnected=missingSeat,backToRoom=warmingUp;
    if(couch && disconnected)table.edit=disconnected.slot;
    showSelect();
    const pad=readPads()[0];
    if(pad){const state=menuState(pad);padMask=state.bits;stick=state.dir;}
    if(couch)table.syncPads(readPads());
    if(backToRoom)$('warmup').focus();
    else if(couch && !disconnected)$('couch-slots').children[table.edit].focus();
    else $(couch?'couch-source':practice||bell?'ledge-start':story?'take-call':solo?'spar':'quick').focus();
  };
  const byKey=row=>Object.fromEntries(Object.entries(row).map(([a,k])=>[k,a]));
  const keyMaps=layout.keyboard.map(byKey);

  // One player per browser online. Switch a whole layout locally without
  // changing either shared keyboard or exposing a profile name to the room.
  const roomPrompt=$('room-prompt'),profile=$('room-profile');
  const roomLayouts=layout.keyboard.map((keyboard,i)=>({name:'P'+(i+1)+' layout',keyboard,pad:layout.pad[i],prefs:preferences[i],style:styles?.[i]}));
  let activeLayout=0;
  function applyRoomLayout(i){
    const pick=roomLayouts[i];
    layout.keyboard[0]=pick.keyboard;layout.pad[0]=pick.pad;preferences[0]=pick.prefs;
    keyMaps[0]=byKey(pick.keyboard);activeLayout=i;resetInputs(true);
  }
  function previewRoomLayout(){
    const pick=roomLayouts[profile.selectedIndex],controls=window.FightControls;
    const legend=controls.padLegend(readPads()[0],pick.style);
    const rows=$('room-buttons');rows.replaceChildren();
    for(const action of ['jump','hop','attack','special','smash','shield','grab','left','right','up','down','walk','shieldAlt','aimLeft','aimRight','aimUp','aimDown']){
      const row=rows.insertRow();
      row.insertCell().textContent=controls.names[action];
      row.insertCell().textContent=pick.keyboard[action]?controls.keyName(pick.keyboard[action]):'—';
      row.insertCell().textContent=legend[pick.pad[action]]||({left:'Stick left',right:'Stick right',up:'Stick up',down:'Stick down',walk:'Tilt stick',
        aimLeft:'Right stick ←',aimRight:'Right stick →',aimUp:'Right stick ↑',aimDown:'Right stick ↓'})[action];
    }
    const {quickAttack,flickJump,tiltStick,tapDash}=pick.prefs;
    $('room-style').textContent=[
      tapDash?'Double-tap to dash':'Tap to dash',
      flickJump?'Up also jumps':'Up aims',
      tiltStick?'Right stick tilts':'Right stick smashes',
      quickAttack?'Quick Attack':'Hold Attack to charge'
    ].join(' · ');
    $('room-moves').scrollTop=0;
  }
  profile.onchange=previewRoomLayout;
  $('room-stay').onclick=()=>roomPrompt.close();
  function roomQuestion(action,url){
    const controls=action==='layout',host=room.host,connect=room.phase==='connecting';
    if(roomPrompt.open || world || room.phase==='idle')return;
    $('room-prompt-title').textContent=controls?'Controls':connect?'Stop connecting?':host?'Close room?':'Leave room?';
    $('room-prompt-note').textContent=controls?'Use a layout for this room. Your saved controls stay the same.':
      connect?'This will cancel your search.':host?'Everyone will return to matchmaking.':'You’ll give up your seat.';
    $('room-pad').hidden=!controls;
    const back=$('room-stay'),go=$('room-confirm');
    back.textContent=controls?'Cancel':'Stay';
    go.textContent=controls?'Use layout':connect?'Stop':host?'Close room':'Leave room';
    go.classList.toggle('gold',controls);back.classList.toggle('gold',!controls);
    if(controls){
      if(roomLayouts.length===2){
        let saved=[];
        try{saved=window.PlayerProfiles.library(localStorage);}catch{}
        for(const p of saved)roomLayouts.push({...p,prefs:window.DogPack.packPreferences(null,[p.prefs])[0]});
      }
      profile.replaceChildren(...roomLayouts.map((p,i)=>new Option(p.name,String(i))));
      profile.selectedIndex=activeLayout;previewRoomLayout();
    }
    go.onclick=()=>{
      if(!roomPrompt.open || world)return;
      roomPrompt.close();
      if(controls){if(room.phase==='lobby')applyRoomLayout(profile.selectedIndex);return;}
      $('leave').click();
      // Let the peer send the room-closed notice before unloading this page.
      if(url){$('select').inert=true;setTimeout(()=>location.assign(url),200);}
    };
    $('room-timer').textContent='';
    roomPrompt.dataset.phase=room.phase;roomPrompt.showModal();
    if(controls)profile.focus();
    countdown();
  }
  $('seat-controls').onclick=()=>roomQuestion('layout');
  for(const id of ['home','switch-mode'])$(id).addEventListener('click',e=>{
    if(room.phase==='idle' || e.button || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey)return;
    e.preventDefault();roomQuestion('exit',e.currentTarget.href);
  });
  const menuActions={left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',attack:'choose',special:'back'};
  if(couch)addEventListener('keydown',e=>{
    if(stockReview?.dialog.open || e.ctrlKey && !e.code.startsWith('Control') || e.metaKey || e.altKey || e.target.closest?.('input,select,textarea,[contenteditable=true]'))return;
    const seat=table.seats.find(s=>s.source.startsWith('keys') && menuActions[keyMaps[Number(s.source.slice(-1))][e.code]]);
    if(!seat || world && !ended && !fightMenu.open)return;
    const action=menuActions[keyMaps[Number(seat.source.slice(-1))][e.code]];
    e.preventDefault();e.stopPropagation();
    if(e.repeat)return;
    if(ballotDialog.open){
      if(!isCounterpick() || couchSeries.canPick(seat.source))couchStageInput(action);
      return;
    }
    if(!world)return couchPanel.key(seat,action);
    if(action==='choose'){
      if(document.activeElement===$('exit') || document.activeElement===$('again'))table.edit=seat.slot;
      document.activeElement?.click();
    }else if(action==='back'){
      if(ended){table.edit=seat.slot;$('again').click();}else resume();
    }else moveMenuFocus(action==='ArrowUp' || action==='ArrowLeft'?-1:1,ended?$('result'):fightMenu);
  },true);
  function selectStart(){
    if(couch)return $('couch-slots').children[table.edit];
    if(solo)return $(story?'take-call':practice||bell?'ledge-start':'spar');
    return $('roster').querySelector('[aria-pressed=true]') || $('quick');
  }
  function backFromSelect(){
    if(room.phase==='idle')$('home').click();
    else roomQuestion('exit');
  }
  addEventListener('keydown',e=>{
    if(e.defaultPrevented || stockReview?.dialog.open)return;
    if(!world){
      if(e.code==='Escape' && !isFull() && !document.querySelector('dialog[open]') && !$('select').inert){
        e.preventDefault();
        if(!e.repeat){
          if(e.target.closest?.('input,textarea,select'))selectStart().focus();
          else backFromSelect();
        }
      }
      return;
    }
    if(ended || $('film').open)return;
    if(e.code==='Escape' || e.code==='KeyP'){
      e.preventDefault();if(!e.repeat){if(fightMenu.open)resume();else openFightMenu(table?.missing(seats,readPads()));}return;
    }
    if(fightMenu.open){
      if(e.code==='ArrowDown'||e.code==='ArrowUp'){e.preventDefault();moveMenuFocus(e.code==='ArrowDown'?1:-1);}
      return;
    }
    if(document.activeElement===menuButton && (e.code==='Enter' || e.code==='Space'))return;
    for(const [i,map] of keyMaps.entries()){
      if(!map[e.code] || (couch?!seats.some(s=>s.source==='keys'+i):i!==0))continue;
      e.preventDefault();if(!e.repeat)keyboards[i].press(map[e.code]);
    }
  });
  addEventListener('keyup',e=>{keyMaps.forEach((map,i)=>keyboards[i].held.delete(map[e.code]));});
  let unfocused=false;
  function loseFocus(){
    unfocused=true;music?.stop();resetInputs(true);stockReview?.clearKeys();
    if(world && !ended && !stockReview?.dialog.open && !$('film').open){
      if(!net)openFightMenu(table?.missing(seats,readPads()));
      else if(!fightMenu.open)openFightMenu();
    }
  }
  addEventListener('blur',loseFocus);
  addEventListener('focus',()=>{unfocused=false;resetInputs(true);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus();else if(document.hasFocus())unfocused=false;});
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);(stockReview?.dialog.open?stockReview.keys:keyboards[0])?.press(b.dataset.key,true);};
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>(stockReview?.dialog.open?stockReview.keys:keyboards[0])?.touch.delete(b.dataset.key);
  }
  function readyHint(seat){
    if(seat.source==='cpu')return '';
    const keyboard=seat.source.startsWith('keys');
    const index=window.DogPack.seatBindings(seat);
    if(keyboard && index===0 && !$('touch').hidden)return 'Hold Shield + Special';
    const legend=keyboard?null:window.FightControls.padLegend(readPads().find(p=>seat.source==='pad'+p.index),layouts[index].style);
    const name=action=>keyboard?window.FightControls.keyName(layout.keyboard[index][action]):legend[layout.pad[index][action]];
    return 'Hold '+name('shield')+' + '+name('special');
  }
  function input(pad,index=0,keyboard=true,slot=mine){
    const current=inputsBySeat[slot].read(world.dogs[slot],pad,keyboard?keyboards[index]:null,layout.pad[index],preferences[index]);
    if(net)return current;
    if(intro){
      const opening=openingBySeat[slot]??=new window.FightControls.OpeningInput();
      opening.sample(current,intro<=5);
    }else if(openingBySeat[slot]){
      const opening=openingBySeat[slot];openingBySeat[slot]=null;return opening.take(current);
    }
    return current;
  }
  function couchInput(s,i,pads){
    if(s.source==='cpu')return intro?window.DogFight.idleInput:world.cpuSeat(i);
    const keyboard=s.source.startsWith('keys'),index=window.DogPack.seatBindings(s);
    const pad=keyboard?null:pads.find(p=>'pad'+p.index===s.source);
    if(buttonCheck && pad)buttonCheck.sampleSticks(i,pad);
    return input(pad,index,keyboard,i);
  }
  let padMask=0,stick=0;
  const scorePads=new Map();
  function menuState(p){
    const bits=(p.buttons[0]?.pressed?1:0)|(p.buttons[1]?.pressed?2:0),dx=p.axes[0]||0,dy=p.axes[1]||0;
    const dir=p.buttons[15]?.pressed||dx>.6?1:p.buttons[14]?.pressed||dx<-.6?-1:p.buttons[13]?.pressed||dy>.6?1:p.buttons[12]?.pressed||dy<-.6?-1:0;
    return {bits,dir,horizontal:p.buttons[15]?.pressed||p.buttons[14]?.pressed||Math.abs(dx)>.6};
  }
  if(couch || !solo || buzzer){
    stockReview=window.DogPack.mountStockReview({layout,preferences,menuState,
      fixedCamera:()=>wideCamera || motion.matches,
      notifySound:(type,e)=>{if(audible.has(type) && soundOn && volume && effects && mix && audio.state==='running')window.FightAudio.cue(tone,type,e);},
      onClose:restoreFocus=>{
        if(!restoreFocus)return;
        resetInputs(true);debt=0;last=performance.now();redrawPause=true;
        const pads=readPads();menuHeld=new Set(pads.filter(p=>p.buttons[9]?.pressed).map(p=>p.index));
        scorePads.clear();for(const pad of pads)scorePads.set(pad.index,menuState(pad));
        $(ended?'review-result':'review-pause').focus({preventScroll:true});
      }
    });
    $('review-pause').onclick=$('review-result').onclick=()=>{if(!net || ended)stockReview.open(stockTape,ended);};
  }
  function menuPad(p){
    const state=menuState(p),{bits,dir,horizontal}=state;
    const modal=ended || fightMenu.open;
    const previous=modal?(scorePads.get(p.index)||state):{bits:padMask,dir:stick};
    if(modal)scorePads.set(p.index,state);else{padMask=bits;stick=dir;}
    if(ballotDialog.open && isCounterpick() && !couchSeries.canPick('pad'+p.index))return;
    if(couch && ballotDialog.open){
      if(dir && dir!==previous.dir)couchStageInput(horizontal?(dir>0?'ArrowRight':'ArrowLeft'):(dir>0?'ArrowDown':'ArrowUp'));
      if((bits&2)&&!(previous.bits&2))couchStageInput('back');
      else if((bits&1)&&!(previous.bits&1))couchStageInput('choose');
      return;
    }
    if(fightMenu.open){
      if(dir && dir!==previous.dir)moveMenuFocus(dir);
      if((bits&2)&&!(previous.bits&2))resume();
      else if((bits&1)&&!(previous.bits&1))document.activeElement?.click();
      return;
    }
    const moves=$('room-moves');
    if(roomPrompt.open && document.activeElement===moves && !horizontal && dir && dir!==previous.dir){
      const top=moves.scrollTop;
      moves.scrollTop+=dir*Math.max(32,moves.clientHeight-62);
      if(top!==moves.scrollTop)return;
    }
    const buttons=[...(roomPrompt.open?roomPrompt:ballotDialog.open?ballotDialog:ended?$('result'):$('select')).querySelectorAll('a,button,input,select,#room-moves')].filter(b=>!b.disabled&&b.getClientRects().length);
    if(ballotDialog.open && dir && dir!==previous.dir){
      moveStageFocus(horizontal?(dir>0?'ArrowRight':'ArrowLeft'):(dir>0?'ArrowDown':'ArrowUp'));
    }else if(dir && dir!==previous.dir && horizontal && document.activeElement?.tagName==='SELECT'){
      const field=document.activeElement;
      field.selectedIndex=(field.selectedIndex+dir+field.options.length)%field.options.length;
      field.dispatchEvent(new Event('change',{bubbles:true}));
    }else if(dir && dir!==previous.dir && buttons.length)buttons[(buttons.indexOf(document.activeElement)+dir+buttons.length)%buttons.length].focus();
    if(roomPrompt.open){
      if((bits&2)&&!(previous.bits&2))roomPrompt.close();
      else if((bits&1)&&!(previous.bits&1)){
        if(document.activeElement===profile || document.activeElement===moves)$('room-confirm').focus();
        else document.activeElement?.click();
      }
      return;
    }
    if((bits&1)&&!(previous.bits&1))document.activeElement?.click();
    if((bits&2)&&!(previous.bits&2)){
      if(ballotDialog.open)ballotDialog.close();
      else if(ended)backFromResults();
      else if(!world)backFromSelect();
    }
  }
  let nextReturnUpdate=0;
  function loop(now){
    updateScore();
    if(net && room.holding && now>=nextReturnUpdate){
      nextReturnUpdate=now+250;
      const note=room.connectionNote();
      const line=ended?$('rematch-state'):$('ledge-cue');
      if(line.textContent!==note)line.textContent=note;
      if(fightMenu.open && $('break-note').textContent!==note)$('break-note').textContent=note;
      if(stockReview?.dialog.open && $('review-room').textContent!==note)$('review-room').textContent=note;
    }
    if(unfocused && !net){debt=0;last=now;requestAnimationFrame(loop);return;}
    const pads=unfocused?[]:readPads(),pad=pads[0];
    if(stockReview?.dialog.open){stockReview.update(now,pads);last=now;debt=0;requestAnimationFrame(loop);return;}
    const playingPads=couch && world?pads.filter(p=>seats.some(s=>s.source==='pad'+p.index)):pads;
    if(world && !ended){
      const startDown=new Set(playingPads.filter(p=>p.buttons[9]?.pressed).map(p=>p.index));
      const press=[...startDown].some(i=>!menuHeld.has(i));menuHeld=startDown;
      const lost=table?.missing(seats,pads) || null;
      if(lost && !fightMenu.open)openFightMenu(lost);
      else if(fightMenu.open && lost!==missingSeat){
        setMenuNotice(lost);
        (lost?$('break-title'):$('resume')).focus();
      }else if(press){if(fightMenu.open)resume();else openFightMenu();}
      if(fightMenu.open){
        for(const p of playingPads){if(!fightMenu.open)break;menuPad(p);}
        if(!world){last=now;requestAnimationFrame(loop);return;}
        if(fightMenu.open && !net){
          last=now;debt=0;
          if(!redrawPause){requestAnimationFrame(loop);return;}
          redrawPause=false;
        }
      }
    }
    if($('film').open){
      const c=$('reel'),z=Math.min(1,1000/innerWidth);
      if(c.width!==Math.round(innerWidth*z)||c.height!==Math.round(innerHeight*z)){c.width=Math.round(innerWidth*z);c.height=Math.round(innerHeight*z);}
      window.DogPack.lanternFilm(c,chapter,motion.matches?(endingFilm?5:3):(now-filmTime)/1000,endingFilm,captionHeight*z);
      const down=pad?.buttons[0]?.pressed;if(down&&!padMask)$('roll').click();padMask=down?1:0;
      last=now;requestAnimationFrame(loop);return;
    }
    if(!world || ended){
      if(couch && !world)couchPanel.poll(pads,ballotDialog.open?couchStageInput:null);
      else if(couch && ended){
        for(const p of playingPads){if(!ended)break;menuPad(p);}
      }else if(pad)menuPad(pad);
      if(!world)countdown();
      if(!motion.matches && Math.floor(now/160)!==Math.floor(last/160)){
        if(ballotDialog.open){
          for(const canvas of ballotDialog.querySelectorAll('.stage-grid:not([hidden]) [data-motion-preview]'))
            window.DogPack.stageTicket(canvas,stageCatalog[canvas.dataset.motionPreview],now/1000);
        }else if(!world)thumb($('hero'),dog,2.05,heroCoat,now/1000);
      }
      last=now;requestAnimationFrame(loop);return;
    }
    debt=Math.min(.09,debt+Math.max(0,now-last)/1000);last=now;
    if(net && room.holding)debt=0;
    const beforeTick=net?.confirmed;
    while(debt>=1/60 && world && !ended){debt-=1/60;
      if(intro>0){
        if(couch)seats.forEach((s,i)=>couchInput(s,i,pads));else input(pad);
        for(const keyboard of keyboards)keyboard.consume();
        intro--;
        if(!intro)impact('go',{});
        const label=intro?String(Math.ceil(intro/24)):couch?'Go!':'';
        if($('call').textContent!==label)$('call').textContent=label;continue;}
      if(net){
        const local=unfocused || fightMenu.open?window.DogFight.idleInput:input(pad);
        const opening=net.confirmed<net.openingFrames;
        if(net.waiting)net.confirm();
        if(!net){debt=0;break;}
        stallInput??=new window.FightControls.OpeningInput();
        if(net.head<net.openingFrames){
          stallInput.sample(local,net.head>=net.openingFrames-5);net.tick(window.DogFight.idleInput);
        }else if(net.waiting)stallInput.sample(local,true);
        else{
          const next=stallInput.take(local);
          stallInput.sample(local,false);
          net.tick(next);
        }
        // Sending this frame can close a channel and synchronously reset the room's inputs.
        if(!net || room.holding){debt=0;break;}
        if(opening && net.confirmed>=net.openingFrames)impact('go',{});
        const remaining=net.openingFrames-net.head;
        const label=remaining>0?String(Math.ceil(remaining/24)):net.confirmed<net.openingFrames?'1':remaining>=-18?'Go!':'';
        if(!net.known.suddenDeath && $('call').textContent!==label)$('call').textContent=label;
        keyboards[0].consume();
      }
      else if(exercise){
        const result=exercise.step(world,input(pad));keyboards[0].consume();
        if($('ledge-cue').textContent!==exercise.cue)$('ledge-cue').textContent=exercise.cue;
        if(result){endDrill(result);break;}
      }else if(couch){
        stockTape?.before(world);
        const row=seats.map((s,i)=>couchInput(s,i,pads));
        world.frame(row);stockTape?.after(world,row);
        if(buttonCheck?.allReady){
          const seed=buttonCheck.seed;buttonCheck=null;
          start(seats,roundStage,seed,0,false);break;
        }
        if(!world.suddenDeath && world.matchFrames>=18 && $('call').textContent)$('call').textContent='';
        for(const keyboard of keyboards)keyboard.consume();
      }else{
        stockTape?.before(world);
        const row=[input(pad),...seats.slice(1).map((_,i)=>world.cpuSeat(i+1))];
        world.frame(row);stockTape?.after(world,row);keyboards[0].consume();
      }
      if(openingReturn!==null){
        const swimmer=world.dogs[openingReturn];
        if(swimmer.ground>=0 || swimmer.ledge || swimmer.stocks<3 || world.matchFrames>=240){
          openingReturn=null;$('stage-title').textContent=stageCatalog[roundStage].name;
        }
      }
      const end=net?net.known.end:world.end;
      if(net && end!==null){
        $('call').textContent='Confirming finish…';debt=0;
        room.reportFinish(end,window.DogPack.confirmedStamp(net.known,room.checkScore));break;
      }
      if(warmingUp && end!==null){startWarmup();break;}
      if(end!==null)finish(end);else if(story&&!world.teamPartner&&world.dogs[0].absent)finish(-1,true);
    }
    if(!world){requestAnimationFrame(loop);return;}
    if(net && !room.holding){
      // A busy link can refill the prediction window every frame and still
      // keep pace. Only warn if the confirmed fight has actually stopped.
      waitingSince=net.waiting && !ended && net.confirmed===beforeTick?(waitingSince || now):0;
      const stalled=!!waitingSince && now-waitingSince>750;
      if(stalled!==waitNotice){
        waitNotice=stalled;const cue=$('ledge-cue');
        cue.textContent=stalled?'Waiting for room inputs…':'';cue.hidden=!stalled;
      }
    }
    const confirmed=net?net.known:world,clock=$('match-clock');
    const seconds=Math.ceil((confirmed.clockFrames || 0)/60),sudden=confirmed.suddenDeath;
    const clockText=sudden?(sudden.intro?'':'Sudden Death'):confirmed.clockFrames===null?'':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    if(clock.textContent!==clockText){clock.textContent=clockText;clock.hidden=!clockText;clock.classList.toggle('last-seconds',!!sudden || seconds<=5);}
    if(sudden && !ended){
      const call=sudden.intro?'Sudden Death':sudden.frames<18?'Go!':'';
      if($('call').textContent!==call)$('call').textContent=call;
    }
    if(reportUntil && now>reportUntil){$('stock-report').hidden=true;reportUntil=0;}
    const canvas=$('ring'),ratio=Math.min(1,1440/Math.max(1,innerWidth)),w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    for(let i=flashes.length-1;i>=0;i--)
      if(now-flashes[i].at>(flashes[i].type==='ko'?360:145))flashes.splice(i,1);
    const displayed=net?net.displayWorld:world;
    scene(ctx,w,h,displayed,displayed.time,seats,flashes,now,exercise?.edge,localSeats,arenaBottom*ratio,net?mine:null,wideCamera || motion.matches,arenaTop*ratio,
      seats.length>2 && !practice && (intro>0 || !!net && net.confirmed<net.openingFrames),ended?null:radarView,net || world,confirmed);
    displayed.dogs.forEach((f,i)=>{
      const tile=$('hud').children[i],el=tile.lastChild;
      const damage=f.absent?'OUT':Math.round(f.damage)+'%',points=confirmed.timePoints && !confirmed.suddenDeath,
        value=points?confirmed.timePoints[i]:f.stocks,
        stock=f.absent || buttonCheck?'':points?value+(Math.abs(value)===1?' pt':' pts'):value+'♥';
      if(el.firstChild.textContent!==damage)el.firstChild.textContent=damage;
      if(el.lastChild.textContent!==stock){
        el.lastChild.textContent=stock;el.lastChild.setAttribute('aria-label',points?value+(Math.abs(value)===1?' point':' points'):value===1?'1 stock':value+' stocks');
      }
      const cue=el.previousElementSibling;
      const station=buttonCheck?.stations[i];
      const status=station?buttonCheck.stationCue(i,cue.dataset.readyHint):f.absent?(displayed.donor(f) && (localSeats&(1<<i))?'Attack + Special':''):(localSeats&(1<<i)) && window.DogFightView.confirmedFinisher(f,confirmed)?'Steer launch':f.stockLift?f.stockLift.ready?(localSeats&(1<<i)?'Move / jump':'On lift'):'Returning':f.stockGuard>0?'Protected':'';
      if(cue.textContent!==status){cue.textContent=status;cue.hidden=!status;cue.classList.toggle('borrow-cue',f.absent && !!status);}
      if(status){
        const frames=f.stockLift?window.DogFight.liftReserve(f.stockLift.time):f.stockGuard*60;
        const pips=String(station?0:Math.ceil(frames/24-1e-8));
        if(cue.dataset.pips!==pips)cue.dataset.pips=pips;
      }
    });
    requestAnimationFrame(loop);
  }
  addEventListener('pagehide',()=>room.leave());
  // Keep the draft in this history entry only. Never carry nicknames,
  // active connections or readiness across an edit to controls.
  const link=$('control-link');
  link.href='./index.html?from=select#controls';
  link.addEventListener('click',e=>{
    if(e.button || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey)return;
    const draft=couch?{
      players:table.seats.map(({dog,source,cpuLevel,untouched})=>({dog,source,cpuLevel,untouched})),
      slot:table.edit,partner:table.teamPartner,firstToTwo,checkNext,
      stocks:$('couch-stocks').value,clock:$('couch-clock').value
    }:{stage:$('solo-stage').value,rival:$('rival').value,chapter};
    const back=new URL(location.href);back.searchParams.delete('room');
    history.replaceState({...history.state,setup:draft},'',back);
  });
  addEventListener('pageshow',e=>{
    // A page-cache restore still has the old key map and controller bindings.
    if(e.persisted && (history.state?.setup || $('select').inert))location.reload();
    else if(e.persisted)refreshMix();
  });
  const setup=history.state?.setup;
  if(setup){
    history.replaceState({...history.state,setup:null},'');
    if(couch && setup.players?.length===4){
      for(const [i,s] of setup.players.entries()){
        table.setSource(i,s.source);table.choose(s.dog,table.seats[i]);
        table.edit=i;table.setLevel(s.cpuLevel);
      }
      table.setTeams(setup.partner);
      table.seats.forEach((s,i)=>s.untouched=!!setup.players[i].untouched);
      table.edit=setup.slot;firstToTwo=setup.firstToTwo;checkNext=setup.checkNext;
      seriesToggle.setAttribute('aria-pressed',String(firstToTwo));
      $('couch-stocks').value=setup.stocks;$('couch-clock').value=setup.clock;
      syncClock('couch',setup.stocks==='time');couchPanel.refresh();dog=table.current.dog;
    }else if(story && setup.chapter<=cleared && calls[setup.chapter]){
      chapter=setup.chapter;dog=currentAct().dog;
    }else if(solo && !practice && !bell && !story){
      if(Object.hasOwn(stages,setup.stage))$('solo-stage').value=setup.stage;
      if(Object.hasOwn(roster,setup.rival))$('rival').value=setup.rival;
    }
  }
  choose(dog);showSelect();
  if(matchMedia('(pointer:coarse)').matches)import('./pack-touch.js?v='+document.documentElement.dataset.build).catch(()=>{});
  window.packOpening?.finish($(couch?'couch-start':story?'take-call':practice||bell?'ledge-start':solo?'spar':'quick'),couch);
  if(setup&&!link.hidden)link.focus();
  else if(document.activeElement===document.body && !query.has('room') && !matchMedia('(pointer:coarse)').matches)
    selectStart().focus({preventScroll:true});
  if(!solo&&query.has('room')){
    const code=String(query.get('room')).trim().toUpperCase();$('code').value=code;
    if(window.DogOnline.validCode(code)){window.DogOnline.timeGroupInvite?.();room.open('join',code);}
    else{$('status').textContent='This invite needs a six-character room code.';$('code').focus();}
  }
  requestAnimationFrame(loop);
})();
