(() => {
  'use strict';

  const prefix = 'dogfight3-cg-versus-v71-';
  const channel = 'dogfight3-v71';
  const counterpickFeature = 'fighter-counterpick';
  const timeFeature = 'time-score-1';
  const roomFeature='room-rules-1';
  const rematchFeature='rematch-fighters-1';
  const dropFeature='air-item-drop-1';
  const heightFeature='closing-height-1';
  const driveFeature='aimed-drive-1';
  const pogoFeature='shield-pogo-1';
  const spaceFeature='ground-space-1';
  const springFeature='wall-spring-1', catchFeature='rising-catch-1';
  const lightFeature='light-shield-1', impactFeature='impact-tech-1', dashSmashFeature='dash-smash-1';
  const resumeFeature='resume-inputs-1';
  const aerialFeature='held-aerial-1', dropAerialFeature='drop-aerial-1';
  const liftFeature='lift-chords-1', tiltedGrabFeature='tilted-grabs-1', ropeTipFeature='rope-tips-1', tugKnotFeature='tug-knot-1';
  const resumeChannel=channel+'-resume';
  const signatureDashFeature='signature-dashes-1',tiltFeature='fighter-tilts-1',combatFeature='combat-revision-2',fighterAirFeature='fighter-aerials-1',smashFeature='fighter-smashes-1',shoulderFeature='shoulder-contact-1',footworkFeature='fighter-footwork-1',rimFeature='rim-setup-1',edgeHopFeature='edge-hops-1',ledgeFeature='fighter-ledges-1';
  const chargedOpenerFeature='charged-openers-1',groundCombatFeature='ground-combat-1',defenseFeature='defense-kits-1',grappleFeature='grapple-kits-1',fetchFeature='fetch-reset-1';
  const readyFeature='ready-seats-1';
  const tagOf=v=>typeof v==='string'?v.normalize('NFKC').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,16):'';
  const resumeTime=18000;
  function readRoomRules(msg){
    if(msg.length!==13 || msg[8]!==roomFeature || !['stock','time'].includes(msg[9]) ||
      !window.DogFight.validStockCount(msg[10]) || !window.DogFight.stockMinutes.includes(msg[11]) ||
      (msg[9]==='time' && !msg[11]) || typeof msg[12]!=='boolean')return null;
    return {timed:msg[9]==='time',lives:msg[10],minutes:msg[11],fetch:msg[12],bestOfThree:msg[6]===2,stageForm:msg[7]};
  }
  const validTime = minutes => [1,3,7].includes(minutes);
  const quickId = prefix + 'quickplay', quickSlots=8;
  const quickReturnFeature='quick-return-1';
  const quickUnavailable='No open Quickplay match. Create a room or try again.';
  const roomAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buttons = ['jump', 'attack', 'smash', 'special', 'shield', 'grab', 'aimStick', 'tiltMode', 'shortHop', 'quickAttack'];
  const axes = ['x', 'y', 'grabX', 'smashX', 'smashY', 'airDodgeX', 'airDodgeY'];
  const predictionLimit = 8;
  const historySize=predictionLimit*2+2;
  const fighter = (kind) => typeof kind === 'string' && Object.hasOwn(window.DogFight.fighters, kind);
  const validCode = (value) => typeof value === 'string' && /^[A-HJ-NP-Z2-9]{6}$/.test(value);
  const randomInt = () => crypto.getRandomValues(new Uint32Array(1))[0];
  const roomCode = (kind='duel') => (kind==='group'?'G':'D')+
    Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>roomAlphabet[n%32]).join('');
  // Pasted legacy URLs always win over the new code prefixes.
  function invitation(value,fallback){
    let code=String(value??'').trim(),kind;
    try{
      const url=new URL(code,'https://invite.invalid/');
      if(url.searchParams.has('room')){kind='group';code=url.searchParams.get('room');}
      else if(/^#room\//i.test(url.hash)){kind='duel';code=url.hash.slice(6);}
    }catch{}
    code=code.toUpperCase();
    if(!validCode(code))return null;
    return {code,kind:kind || (code.startsWith('D')?'duel':code.startsWith('G') || code.startsWith('QUCKA')?'group':fallback)};
  }

  // Mobile keyboards can insert an entire URL without firing a paste event.
  // Preserve the route of old invites even if their code starts with D or G.
  function joinCode($,action){
    const field=$('online-code'),invite=readCode(field);
    const code=invite?.code || '';
    if(action==='join' && invite?.kind==='group'){
      location.href='./pack.html?room='+code;return;
    }
    if (action === 'join' && !window.DogOnline.validCode(code)) {
      $('online-status').textContent = 'Enter a six-character room code. Use letters or the digits 2–9.';
      $('online-code').focus();
      return;
    }
    return code;
  }
  function bindLobby($,{setRoomFormat,updateRoomSetup,openRulebook,online,seekOpponent,startWarmup,showCodePad}){
    $('online-format').onclick=()=>{setRoomFormat($('online-format').getAttribute('aria-pressed')!=='true');updateRoomSetup();};
    $('online-rules').onchange=updateRoomSetup;
    $('online-rulebook').onclick=()=>openRulebook();
    $('room-ready').onclick=()=>online.acceptRules();
    $('online-quick').onclick = () => seekOpponent('quick');
    $('online-warmup').onclick=()=>startWarmup();
    $('open-code-pad').onclick=showCodePad;
    $('online-create').onclick = () => seekOpponent('create');
    $('online-join-form').onsubmit = (e) => { e.preventDefault(); seekOpponent('join'); };
  }
  function codeField(field,initial){
    function set(code,kind){
      field.value=code;
      field.dataset.routeCode=code;
      field.dataset.routeKind=kind;
    }
    set(initial,'duel');
    field.oninput=()=>{
      const v=field.value;
      const parsed=v.length>6 && invitation(v,'duel');
      if(parsed)set(parsed.code,parsed.kind);
      else{
        field.dataset.routeCode='';
        if(v.length<=6)field.value=v.toUpperCase();
      }
    };
    field.onpaste=e=>{
      const parsed=invitation(e.clipboardData?.getData('text'),'duel');
      if(!parsed)return;
      e.preventDefault();
      set(parsed.code,parsed.kind);
    };
  }
  function readCode(field){
    const parsed=invitation(field.value,'duel');
    if(parsed && field.dataset.routeCode===parsed.code)parsed.kind=field.dataset.routeKind;
    return parsed;
  }
  function pack(input,lightGuard) {
    const values = axes.map((key) => Math.round(Math.max(-1, Math.min(1, input[key] || 0)) * 127) || 0);
    for (const state of [input, input.tapped || {}])
      values.push(buttons.reduce((bits, key, i) => bits | (state[key] ? 1 << i : 0), 0));
    if(lightGuard && input.shield && input.lightShield)values[7]|=1<<buttons.length;
    return values;
  }
  function validInput(values,lightGuard) {
    return Array.isArray(values) && values.length === 9 && Array.from(values).every((v, i) =>
      Number.isInteger(v) && (i < 7 ? Math.abs(v) <= 127 : v >= 0 && v < (1 << (buttons.length+(i===7 && lightGuard?1:0)))));
  }
  function unpack(values) {
    const input = { tapped: {} };
    axes.forEach((key, i) => { input[key] = values[i] / 127; });
    buttons.forEach((key, i) => {
      input[key] = !!(values[7] & (1 << i));
      input.tapped[key] = !!(values[8] & (1 << i));
    });
    if(input.shield && (values[7] & (1<<buttons.length)))input.lightShield=true;
    return input;
  }
  const { seededRandom, shieldDirection } = window.DogFight;

  function heldInput(values) {
    if (!values[8]) return values;
    const held = values.slice();
    held[8] = 0;
    return held;
  }

  const silent = () => {};
  const dodgeCues = new Set(['dodge', 'shieldRoll', 'spotDodge', 'ledgeRoll']);

  // The second Battle is a rolling checkpoint. Only it advances on two known inputs.
  class RollbackMatch {
    constructor(side, round, send, config, seed, keepInputs,lightGuard) {
      this.lightGuard=lightGuard;
      this.side = side;
      this.round = round;
      this.send = send;
      this.confirmedWorld = new window.DogFight.Battle(config, silent, seededRandom(seed));
      this.pending = [];
      this.sent=keepInputs?new Array(historySize):null;
      this.remote = [];
      this.frame = this.confirmed = this.received = 0;
      this.prediction = pack({});
      this.lastHeld = 0;
      this.lastShieldAxis = '';
      this.cues = {};
      this.lastStep = performance.now();
    }
    receive(number, values) {
      if (number !== this.received || this.remote.length >= predictionLimit * 2 + 2 || !validInput(values,this.lightGuard)) return false;
      this.remote.push(values);
      this.received++;
      return true;
    }
    inputsFrom(first){
      if(!this.sent || !Number.isSafeInteger(first) || first<Math.max(0,this.frame-historySize) || first>this.frame)return null;
      return Array.from({length:this.frame-first},(_,i)=>this.sent[(first+i)%historySize]);
    }
    step(world, mine, other, emit) {
      const previous = world.emit;
      world.emit = emit;
      try {
        const first = this.side === 0 ? mine : other;
        const second = this.side === 0 ? other : mine;
        const a=unpack(first), b=unpack(second);
        if (world===this.confirmedWorld) this.onConfirmedInput?.(world,a,b);
        world.step(1 / 60, a, b);
      } finally {
        world.emit = previous;
      }
    }
    events(record, present, confirmed) {
      return (name, detail) => {
        if (detail.f?.index === this.side) {
          // An unreceived footstool can turn this air jump into a bounce or this dodge into a floor tech.
          // Movement stays predicted. Play the contact-dependent sound and particles once the reply arrives.
          if (!confirmed && record.nearHead && (name === 'jump' || dodgeCues.has(name))) return;
          let cue;
          if (name === 'jump') cue = record.cues.jump;
          else if (name === 'shieldRoll' || name === 'spotDodge') cue = record.cues.groundDodge;
          else if (dodgeCues.has(name)) cue = record.cues.shield;
          else if (name === 'special' || (name === 'recover' && detail.moveId && detail.moveId !== 'brisketCannon'))
            cue = record.cues.special;
          if (cue) {
            if (cue.played) return;
            cue.played = true;
            return present(name, detail);
          }
        }
        if (confirmed) present(name, detail);
      };
    }
    confirm(world) {
      let correction = false;
      while (this.pending.length && this.remote.length && this.confirmedWorld.end === null) {
        const record = this.pending.shift();
        const actual = this.remote.shift();
        if (actual.some((v, i) => v !== record.other[i])) correction = true;
        this.step(this.confirmedWorld, record.mine, actual, this.events(record, world.emit, true));
        this.prediction = heldInput(actual);
        this.confirmed++;
      }
      if (this.confirmedWorld.end !== null) {
        world.copyFightFrom(this.confirmedWorld);
        this.pending.length = this.remote.length = 0;
      } else if (correction) {
        world.copyFightFrom(this.confirmedWorld);
        for (const record of this.pending) {
          record.other = this.prediction;
          this.step(world, record.mine, record.other, silent);
        }
      }
    }
    advance(mine, world) {
      const pressed = (mine[7] & ~this.lastHeld) | mine[8];
      this.lastHeld = mine[7];
      const shieldBit = 1 << buttons.indexOf('shield');
      const axis = shieldDirection((mine[0] || mine[2])/127, mine[1]/127, this.lastShieldAxis);
      const shieldFlick = !!(mine[7] & shieldBit) && axis && axis !== this.lastShieldAxis;
      this.lastShieldAxis = axis;
      // Buffered actions can shift frames after a correction. Attach feedback to the physical press.
      if (pressed || shieldFlick) {
        this.cues = { ...this.cues };
        for (const key of ['jump', 'shield', 'special']) {
          if (pressed & (1 << buttons.indexOf(key))) this.cues[key] = { played: false };
        }
        if (pressed & shieldBit) this.cues.groundDodge = this.cues.shield;
        else if (shieldFlick) this.cues.groundDodge = { played:false };
      }
      const [a, b] = world.dogs;
      const nearHead = (a.ground < 0 || b.ground < 0) && Math.abs(a.x - b.x) <= a.stats.width + b.stats.width + 68 &&
        Math.abs(a.y - b.y) <= Math.max(a.stats.height, b.stats.height) + 95;
      const record = { mine, other: this.remote[0] || this.prediction, cues: this.cues, nearHead };
      this.pending.push(record);
      if(this.sent)this.sent[this.frame%historySize]=mine;
      this.send(['input', this.round, this.frame++, mine]);
      this.step(world, mine, record.other, this.events(record, world.emit, false));
      if (this.remote.length) this.confirm(world);
    }
    tick(readInput, world) {
      if (this.confirmedWorld.end !== null) return;
      if (this.remote.length && this.pending.length) this.confirm(world);
      if (this.confirmedWorld.end !== null || this.pending.length >= predictionLimit) return;
      const mine = pack(readInput(),this.lightGuard);
      // Close a clock gap after a stalled tab without consuming a second physical press.
      const catchUp = this.remote.length > 2;
      this.advance(mine, world);
      if (catchUp && this.confirmedWorld.end === null) this.advance(heldInput(mine), world);
      this.lastStep = performance.now();
    }
  }

  // An answer confirms the code worked, even when ICE cannot carry data.
  // A failed STUN or TURN lookup alone can still lead to a direct connection.
  const pathFailed='The host answered, but the connection failed. Try a different network or switch hosts.';
  // Join immediately even if the optional timing module is still in flight.
  // Only keep an attempt until its outcome is handed to the tab's recorder.
  function installJoinClock(){
    const $=id=>document.getElementById(id);
    const group=!!$('arena'),form=$(group?'join-form':'online-join-form');
    if(!form)return;
    const lobby=$(group?'room':'online-review'),entry=$(group?'entry':'online-actions');
    let active=false,current=null,frame;
    function finish(ok){
      if(!current)return;
      cancelAnimationFrame(frame);
      const {tag,start,conn}=current;
      current=null;
      const result={tag,ms:Math.round(performance.now()-start),ok,answered:!!conn?.hostAnswered,
        relayed:ok && !!conn?.relayed,rtc:ok && !conn?.relayed?conn?.peerConnection:null};
      if(window.df3AcceptJoin)window.df3AcceptJoin(result);
      else{
        const pending=window.df3EarlyJoins??=[];
        pending.push(result);
        if(pending.length>30)pending.shift();
      }
    }
    function check(){
      if(!current)return;
      if(!lobby.hidden && (group?!$('select').hidden:!$('online-wait').hidden))return finish(true);
      if(!entry.hidden && (current.started || performance.now()-current.start>1500))return finish(false);
      if(entry.hidden)current.started=true;
      frame=requestAnimationFrame(check);
    }
    function start(tag){
      if(!active)return;
      finish(false);
      current={tag,start:tag===2?0:performance.now()};
      frame=requestAnimationFrame(check);
    }
    function enable(){
      if(active)return;
      try{active=sessionStorage.df3Meter==='1';}catch{}
      if(!active)return;
      window.df3TimeJoin=conn=>{if(current)current.conn=conn;};
      window.df3FinishJoin=finish;
    }
    form.addEventListener('submit',()=>{
      if(!active)return;
      const field=$(group?'code':'online-code');
      const parsed=group?invitation(field.value,'group'):readCode(field);
      // A transfer is counted only by the receiving page.
      if(parsed?.kind!==(group?'group':'duel'))return;
      const invite=!group && /^#room\//i.test(location.hash) &&
        location.hash.slice(6).toUpperCase()===parsed.code;
      start(group?1:invite?3:0);
    },true);
    addEventListener('pagehide',()=>{
      finish(false);
      active=false;
      delete window.df3EarlyJoins;
      delete window.df3TimeJoin;
      delete window.df3FinishJoin;
    });
    addEventListener('pageshow',enable);
    enable();
    return ()=>start(2);
  }
  const timeGroupInvite=typeof document!=='undefined' && typeof addEventListener==='function'
    ?installJoinClock():null;

  // Darkwire's public Bluewing WebSocket server. Each browser shares one socket
  // across its pending/active seats. Each link has its own unlisted channel.
  // https://dark-wire.com/relay/help/Servers.html
  let bluewing=null,relayPauseUntil=0;
  const relayLinks=new WeakMap();
  function relayCapable(peer){
    return peer.options?.host==='0.peerjs.com' && typeof WebSocket==='function' &&
      typeof crypto!=='undefined' && !!crypto.subtle && Date.now()>=relayPauseUntil;
  }
  function randomLetters(){
    return Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>'abcdefghjkmnpqrstuvwxyz23456789'[n%31]).join('');
  }
  function openRelay(){
    const socket=new WebSocket('wss://server1.dark-wire.com/','bluewing');
    socket.binaryType='arraybuffer';
    const links=new Map(),channels=new Map(),encode=new TextEncoder(),decode=new TextDecoder();
    const word=(b,i)=>b[i]+256*b[i+1];
    let named=false,stopped=false;
    function stop(warning=false){
      if(stopped)return;
      stopped=true;
      if(warning)relayPauseUntil=Date.now()+15*60*1000;
      if(bluewing===hub)bluewing=null;
      socket.close();
      for(const link of [...links.values()])link.lost();
      links.clear();channels.clear();
    }
    function write(bytes){
      if(stopped)return;
      if(socket.readyState!==1 || socket.bufferedAmount>65536)return stop();
      try{socket.send(bytes);}catch{stop();}
    }
    const command=(...bytes)=>write(Uint8Array.from(bytes));
    const join=name=>command(0,2,1,...encode.encode(name));
    const leave=id=>command(0,3,id&255,id>>8);
    const hub={
      add(link){
        if(stopped || links.has(link.name) || links.size>=4)return false;
        links.set(link.name,link);
        if(named)join(link.name);
        return true;
      },
      drop(link){
        if(!links.delete(link.name) || stopped)return;
        if(!links.size)return stop();
        if(channels.delete(link.id))leave(link.id);
      },
      send(link,data){
        if(stopped || channels.get(link.id)!==link)return;
        const packet=new Uint8Array(4+data.length);
        packet.set([0x22,3,link.id&255,link.id>>8]);packet.set(data,4);
        write(packet);
      }
    };
    socket.onopen=()=>command(0,0,...encode.encode('revision 3'));
    socket.onclose=socket.onerror=()=>stop();
    socket.onmessage=event=>{
      if(stopped)return;
      const b=new Uint8Array(event.data);
      if(!b.length || b.length>32768)return stop();
      if(b[0]===0xb0)return command(0x90);
      if(b[0]===0xc0)return command(0xa0,...encode.encode('Dog Fight 3 Web client'));
      // Server notices on either administrative subchannel take priority.
      if(b[0]===0x10 && b[1]<=1)return stop(true);
      if(b[0]===0){
        if(b[2]!==1)return stop();
        if(b[1]===0){
          const welcome=decode.decode(b.subarray(5));
          if(!welcome.includes('Bluewing Server') || /unavailable|maintenance|private server/i.test(welcome))return stop();
          return command(0,1,...encode.encode('DF3'+randomLetters().slice(0,12)));
        }
        if(b[1]===1 && !named){
          named=true;
          for(const name of links.keys())join(name);
        }
        if(b[1]===2){
          const end=5+b[4],name=decode.decode(b.subarray(5,end)),id=word(b,end);
          if(!Number.isInteger(id))return stop();
          const link=links.get(name);
          if(!link)return leave(id); // Direct play won while joining.
          link.id=id;channels.set(id,link);
          if(b.length>end+2)link.paired();
        }
        if(b[1]===3)channels.get(word(b,3))?.lost();
        return;
      }
      if(b[0]===0x90){
        const link=channels.get(word(b,1));
        if(link){if(b.length===5)link.lost();else link.paired();}
      }
      if(b[0]===0x22 && b[1]===3)channels.get(word(b,2))?.receive(b.subarray(6));
    };
    return hub;
  }

  // Batch ordered frames. One shared round number, then one slot byte, four
  // frame bytes, seven axes and two button masks per frame. Keep lobby and
  // recovery messages in the same ordered stream as the normal JSON channel.
  function relayBytes(messages){
    const round=messages[0]?.[1];
    if(!Number.isInteger(round) || round<0 || round>0xffffffff ||
      !messages.every(m=>Array.isArray(m) && (m[0]==='input'||m[0]==='frame') && m[1]===round &&
        (m.length===4 || (m.length===5 && m[0]==='frame' && Number.isInteger(m[2]) && m[2]>=0 && m[2]<4)) &&
        Number.isInteger(m.at(-2)) && m.at(-2)>=0 && m.at(-2)<=0xffffffff && validInput(m.at(-1),true))){
      return new TextEncoder().encode(JSON.stringify(messages));
    }
    const b=new Uint8Array(5+16*messages.length),view=new DataView(b.buffer);
    b[0]=1;view.setUint32(1,round);
    let i=5;
    for(const m of messages){
      const v=m.at(-1);
      b[i]=m.length===5?m[2]:m[0]==='input'?4:5;
      view.setUint32(i+1,m.at(-2));
      for(let j=0;j<7;j++)b[i+5+j]=v[j];
      view.setUint16(i+12,v[7]);view.setUint16(i+14,v[8]);i+=16;
    }
    return b;
  }
  function relayMessages(bytes){
    const view=new DataView(bytes);
    if(view.getUint8(0)!==1)return JSON.parse(new TextDecoder().decode(bytes));
    if(bytes.byteLength%16!==5)throw Error('Incomplete relay frame');
    const round=view.getUint32(1),messages=[];
    for(let i=5;i<bytes.byteLength;i+=16){
      const slot=view.getUint8(i),n=view.getUint32(i+1);
      const v=Array.from({length:7},(_,j)=>view.getInt8(i+5+j));
      v.push(view.getUint16(i+12),view.getUint16(i+14));
      if(slot>5 || !validInput(v,true))throw Error('Invalid relay frame');
      messages.push(slot<4?['frame',round,slot,n,v]:[slot===4?'input':'frame',round,n,v]);
    }
    return messages;
  }

  // PeerJS carries a one-use offer over its existing TLS signaling path.
  // Never use a room code, player name or seat ticket as a channel or key.
  function dialRoom(peer,id,options,restoring=false){
    if(!relayCapable(peer))return peer.connect(id,options);
    const offer={name:'df3'+randomLetters(),key:Array.from(crypto.getRandomValues(new Uint8Array(32))),restoring};
    const raw=peer.connect(id,{...options,metadata:{df3Bridge1:offer}});
    return raw && routeRoom(peer,raw,offer,false);
  }
  function acceptRoom(peer,raw){
    const offer=raw.metadata?.df3Bridge1;
    if(!relayCapable(peer) || !offer || typeof offer.name!=='string' || !/^df3[a-z2-9]{24}$/.test(offer.name) ||
      !Array.isArray(offer.key) || offer.key.length!==32 || !offer.key.every(x=>Number.isInteger(x)&&x>=0&&x<256))return raw;
    return routeRoom(peer,raw,offer,true);
  }
  function routeRoom(peer,raw,offer,host){
    const events=new Map(),queue=[];
    let hub=null,route='',closed=false,paired=false,flushTimer,attempt,deadline,key,lastSent=0;
    let sent=0,seen=0,reading=Promise.resolve(),writing=Promise.resolve(),inFlight=0;
    const emit=(event,data)=>{for(const fn of events.get(event)||[])fn(data);};
    const conn={
      label:raw.label,peer:raw.peer,peerConnection:raw.peerConnection,
      get open(){return !!route&&!closed;},
      get relayed(){return route==='relay';},
      on(event,fn){
        if(!events.has(event))events.set(event,[]);
        events.get(event).push(fn);return conn;
      },
      send(data){
        if(!conn.open)return;
        if(route==='direct')return raw.send(data);
        if(queue.length>=256)return close();
        const frame=data[0]==='frame'||data[0]==='input';
        queue.push(frame?data:structuredClone(data));
        if(!flushTimer)flushTimer=setTimeout(flush,Math.max(0,lastSent+110-performance.now()));
      },
      close
    };
    let active=relayLinks.get(peer);
    if(!active){
      active=new Set();relayLinks.set(peer,active);
      peer.on('close',()=>{for(const link of [...active])link.close();});
    }
    active.add(conn);
    function release(){
      clearTimeout(attempt);clearTimeout(deadline);
      hub?.drop(link);hub=null;
    }
    function close(){
      if(closed)return;
      closed=true;active.delete(conn);
      clearTimeout(flushTimer);
      if(route==='relay' && hub){
        if(queue.length)flush();
        writing.finally(release);
      }else release();
      raw.close();
      emit('close');events.clear();
    }
    // The sequence and sender are authenticated. Ordered WSS delivery lets
    // us reject a duplicate or missing packet instead of simulating past it.
    function auth(iv,role,sequence){
      const data=new Uint8Array(5);
      data[0]=role?1:0;new DataView(data.buffer).setUint32(1,sequence);
      return {name:'AES-GCM',iv,additionalData:data};
    }
    function flush(){
      flushTimer=null;
      if(!hub)return;
      lastSent=performance.now();
      const bytes=relayBytes(queue.splice(0));
      if(bytes.length>24576 || sent>=0xffffffff || ++inFlight>16)return close();
      writing=writing.then(async()=>{
        if(!hub)return;
        const iv=crypto.getRandomValues(new Uint8Array(12));
        const cipher=await crypto.subtle.encrypt(auth(iv,host,sent++),await key,bytes);
        const packet=new Uint8Array(12+cipher.byteLength);
        packet.set(iv);packet.set(new Uint8Array(cipher),12);
        hub?.send(link,packet);
      }).catch(close).finally(()=>inFlight--);
    }
    function chooseRelay(){
      route='relay';clearTimeout(deadline);
      raw.close();
      emit('open');
    }
    const link={
      name:offer.name,
      lost(){
        if(closed)return;
        if(route==='relay')close();else release();
      },
      paired(){
        if(!host || paired || closed)return;
        paired=true;flush(); // An authenticated empty batch invites the guest.
      },
      receive(packet){
        if(closed || !hub)return;
        if(packet.length<29 || ++inFlight>32)return close();
        reading=reading.then(async()=>{
          if(closed || !hub)return;
          const plain=await crypto.subtle.decrypt(auth(packet.subarray(0,12),!host,seen++),await key,packet.subarray(12));
          if(closed || !hub)return;
          const messages=relayMessages(plain);
          if(!Array.isArray(messages) || messages.length>256 || !messages.every(Array.isArray))return close();
          if(!route){
            if(!host){
              if(messages.length)return close();
              flush(); // Guest commits to this path before either side sends game data.
            }
            chooseRelay();
          }
          for(const message of messages)if(!closed)emit('data',message);
        }).catch(close).finally(()=>inFlight--);
      }
    };
    function tryRelay(){
      if(closed || route || peer.destroyed || !relayCapable(peer))return;
      if(!host && !conn.hostAnswered && conn.peerConnection?.remoteDescription?.type!=='answer')return;
      try{
        hub=bluewing??=openRelay();
        if(!hub.add(link)){hub=null;return;}
        key=crypto.subtle.importKey('raw',Uint8Array.from(offer.key),'AES-GCM',false,['encrypt','decrypt']);
        key.catch(link.lost);
        deadline=setTimeout(link.lost,6500);
      }catch{release();}
    }
    // Only the guest chooses. A legacy host ignores the non-array marker.
    // The host waits for this marker before sending even a return ticket.
    function direct(){
      route='direct';release();emit('open');
    }
    raw.on('open',()=>{
      if(host || route || closed)return;
      raw.send('df3-direct');direct();
    });
    raw.on('data',data=>{
      if(closed || route==='relay')return;
      if(!route)direct();
      if(data!=='df3-direct')emit('data',data);
    });
    const ended=()=>{if(route==='direct')close();};
    raw.on('error',ended);raw.on('close',ended);
    const delay=offer.restoring===true?350:1350;
    if(host)attempt=setTimeout(tryRelay,delay);
    else{
      const rtc=conn.peerConnection;
      const answered=()=>{
        if(rtc?.remoteDescription?.type!=='answer')return;
        rtc.removeEventListener?.('signalingstatechange',answered);
        if(!route && !closed)attempt=setTimeout(tryRelay,delay);
      };
      rtc?.addEventListener?.('signalingstatechange',answered);answered();
    }
    return conn;
  }

  function watchAnswer(conn,notify) {
    const rtc=conn.peerConnection;
    if(!rtc)return;
    window.df3TimeJoin?.(conn);
    function changed(){
      const answered=rtc.remoteDescription?.type==='answer';
      if(!answered && rtc.signalingState!=='closed')return;
      rtc.removeEventListener?.('signalingstatechange',changed);
      if(answered){conn.hostAnswered=true;notify();}
    }
    rtc.addEventListener?.('signalingstatechange',changed);
    changed();
  }
  // Optional deployment setting. This is a public HTTPS endpoint, never a key or a room parameter.
  // Leave it empty to use the normal PeerJS transport without another request.
  const relayIssuer = '';
  let peerLibrary=null;
  function loadPeer() {
    if (window.Peer) return Promise.resolve();
    if (!peerLibrary) peerLibrary = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = './vendor/peerjs-1.5.5.min.js';
      script.onload = resolve;
      script.onerror = () => { peerLibrary = null; script.remove(); reject(); };
      document.head.append(script);
    });
    return peerLibrary;
  }
  const preparing=new WeakMap();
  let cachedIce=null,refreshIceAt=0;
  function cancelPeerSetup(room){
    const pending=preparing.get(room);
    if(!pending)return;
    preparing.delete(room);
    clearTimeout(pending.timer);
    pending.abort?.abort();
    window.removeEventListener?.('pageshow',pending.wake);
    window.removeEventListener?.('focus',pending.wake);
  }
  function parseIce(data){
    if(!Number.isInteger(data?.ttl) || data.ttl<120 || data.ttl>86400 || !Array.isArray(data.iceServers) ||
       !data.iceServers.length || data.iceServers.length>6)return;
    const iceServers=[];
    let relay=false;
    for(const item of data.iceServers){
      const urls=[].concat(item?.urls);
      if(!urls.length || urls.length>8 || urls.some(url=>typeof url!=='string' || url.length>300 ||
        !/^(?:stun|turn|turns):(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::\d{1,5})?(?:\?transport=(?:tcp|udp))?$/i.test(url)))return;
      const server={urls};
      if(urls.some(url=>/^turns?:/i.test(url))){
        for(const key of ['username','credential']){
          if(typeof item[key]!=='string' || !item[key].trim() || item[key].length>1024)return;
          server[key]=item[key];
        }
        relay=true;
      }
      iceServers.push(server);
    }
    if(!relay)return;
    // Reject unsupported ICE lists before they can break direct play.
    const check=new RTCPeerConnection({iceServers});
    check.close();
    return {iceServers};
  }
  function preparePeer(room,open){
    cancelPeerSetup(room);
    const defaults={secure:true};
    if(!relayIssuer)return open(defaults);
    try{
      const url=new URL(relayIssuer);
      if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)return open(defaults);
    }catch{return open(defaults);}
    const pending={};
    preparing.set(room,pending);
    let peer;
    const current=()=>preparing.get(room)===pending;
    // PeerJS reads options.config for each new RTC connection. Keep the room
    // code and existing links intact when a later guest needs fresh credentials.
    function apply(){
      if(!current())return;
      const now=Date.now();
      if(cachedIce && now>=cachedIce.expires)cachedIce=null;
      if(!peer){
        open(cachedIce?{...defaults,config:cachedIce.config}:defaults);
        if(!current())return;
        peer=room.peer;
      }else if(peer===room.peer && peer.options){
        peer.options.config=cachedIce?.config || window.peerjs?.util?.defaultConfig || {iceServers:[]};
      }
      if(!peer || peer.destroyed || peer!==room.peer)return cancelPeerSetup(room);
      const at=cachedIce && cachedIce.renew>now ? cachedIce.renew :
        Math.min(cachedIce?.expires ?? Infinity,Math.max(now+15000,refreshIceAt));
      pending.due=at;
      pending.timer=setTimeout(request,Math.max(0,at-now));
    }
    function request(){
      if(!current() || pending.abort)return;
      clearTimeout(pending.timer);
      if(peer && (peer.destroyed || peer!==room.peer))return cancelPeerSetup(room);
      if(Date.now()<refreshIceAt)return apply();
      const abort=pending.abort=new AbortController();
      function finish(config,ttl){
        if(!current() || pending.abort!==abort)return;
        clearTimeout(pending.timer);
        pending.abort=null;
        abort.abort();
        const now=Date.now();
        if(config)cachedIce={config,renew:now+ttl*750,expires:now+ttl*1000-3000};
        refreshIceAt=now+(config?60000:15000);
        apply();
      }
      pending.timer=setTimeout(()=>finish(),1600);
      fetch(relayIssuer,{signal:abort.signal,cache:'no-store',credentials:'omit',
        referrerPolicy:'no-referrer',redirect:'error'})
        .then(response=>response.ok?response.json():null)
        .then(data=>{if(current() && pending.abort===abort)finish(parseIce(data),data?.ttl);})
        .catch(()=>finish());
    }
    pending.wake=()=>{if(Date.now()>=pending.due)request();};
    window.addEventListener?.('pageshow',pending.wake);
    window.addEventListener?.('focus',pending.wake);
    request();
  }
  class OnlineSession {
    constructor(events) {
      this.events = events;
      this.peer = this.link = this.match = null;
      this.pending = new Set();
      this.phase = 'idle';
      this.timer = this.watch = 0;
    }
    status(phase, text) {
      this.phase = phase;
      this.events.status(phase, text, this.code);
    }
    later(ms, fn) {
      clearTimeout(this.timer);
      this.timer = setTimeout(fn, ms);
    }
    disposePeer(notify = false) {
      cancelPeerSetup(this);
      const peer = this.peer;
      this.peer = null;
      if (notify && this.link?.open) {
        try { this.link.send(['leave']); } catch {}
      }
      for (const c of this.pending) c.close();
      this.pending.clear();
      if (peer && !peer.destroyed) peer.destroy();
    }
    close(message = '') {
      clearTimeout(this.startTimer);this.dualReady=this.guestReady=this.hostStarting=this.wasWarming=false;this.remoteName='';
      clearTimeout(this.timer);
      clearInterval(this.watch);
      this.stopRecovery();
      this.roomTicket=this.quickReturnId=null;
      clearTimeout(this.searchLimit);
      this.phase = 'idle';
      this.disposePeer(true);
      this.link = this.match = this.series = null;
      this.offer=null;this.accepted=false;
      if (message) this.events.closed(message);
    }
    start(action, kind, code = '', openingStage = '', bestOfThree = false, form = 'original', coat = 0, timeMinutes = 0, rules = null) {
      this.close();
      if (!fighter(kind) || !['create', 'join', 'quick'].includes(action)) return;
      if (action === 'join' && !validCode(code)) return this.events.closed('Enter the six-character room code.');
      if (!window.Peer || !window.RTCPeerConnection || navigator.onLine === false)
        return this.events.closed('Online play needs an internet connection and a browser with WebRTC.');
      this.action = action;
      this.roomSet = action === 'create' && bestOfThree;
      this.timeMinutes = action === 'create' && validTime(timeMinutes) ? timeMinutes : 0;
      this.roomForm = action === 'create' && Object.hasOwn(window.DogFight.stageForms,form) ? form : 'original';
      this.roomRules=action==='create' && rules?window.DogFight.versusRules(rules):null;
      this.customRound=false;
      if(this.roomRules){
        this.roomForm=this.roomRules.stageForm;this.roomSet=this.roomRules.bestOfThree;
        this.timeMinutes=this.roomRules.timed?this.roomRules.minutes:0;
      }
      this.openingStage = action === 'create' && Object.hasOwn(window.DogFight.arenas, openingStage) ? openingStage : '';
      this.kind = kind;
      this.coat = window.DogFight.validCoat(coat) ? coat : 0;
      this.remoteCoat = 0;
      this.fighterPicks = false;
      this.rematchPicks = false;
      this.itemDrops=false;
      this.closingHeight=false;
      this.shieldPogo=false;
      this.aimedDrive=false;
      this.groundSpace=this.wallSpring=this.risingCatch=this.lightGuard=this.impactTech=this.dashSmash=this.heldAerials=this.dropAerials=this.liftChords=this.tiltedGrabs=this.ropeTips=this.tugKnot=this.signatureDashes=this.fighterTilts=this.fighterAerials=this.fighterSmashes=this.shoulderContact=this.fighterFootwork=this.rimSetup=this.edgeHops=this.fighterLedges=this.fetchReset=this.defenseKits=this.grappleKits=this.groundCombat=this.chargedOpeners=this.modernCombat=false;
      this.code = action === 'create' ? roomCode() : code;
      this.attempts = 0;
      this.quickSlot=0;
      if(action==='quick')this.searchLimit=setTimeout(()=>this.close(quickUnavailable),15000);
      this.round = 0;
      this.register(action !== 'join');
    }
    retryQuick() {
      this.disposePeer();
      // A playing pair keeps its address for recovery. Let the next pair
      // meet in another slot without closing the first match.
      if(++this.quickSlot>=quickSlots)return this.close(quickUnavailable);
      this.status('search', 'Checking match '+(this.quickSlot+1)+' of '+quickSlots+'…');
      this.later(100 + randomInt() % 160, () => this.register(true));
    }
    register(host) {
      this.disposePeer();
      this.side = host ? 0 : 1;
      const quick = this.action === 'quick';
      const address = quick ? quickId+(this.quickSlot?'-'+this.quickSlot:'') : prefix + 'room-' + this.code;
      this.status(quick ? 'search' : 'connecting', quick ? 'Looking for another player…' :
        host ? 'Opening your room…' : 'Joining room ' + this.code + '…');
      preparePeer(this,options=>this.registerPeer(host,quick,address,options));
    }
    registerPeer(host,quick,address,options){
      let peer;
      try {
        peer = new window.Peer(host ? address : prefix + 'guest-' + crypto.randomUUID(), options);
      } catch {
        return this.close('Your browser could not open an online connection.');
      }
      this.peer = peer;
      this.later(14000, () => this.close('The matchmaking service did not respond. Try again.'));
      // PeerJS emits open again after reconnecting to matchmaking. The
      // recovery loop owns that handoff, including the existing round.
      let registered = false;
      peer.on('open', () => {
        if (this.peer !== peer || registered) return;
        registered = true;
        clearTimeout(this.timer);
        if (host) {
          clearTimeout(this.searchLimit);
          this.status(quick ? 'search' : 'room', quick ? 'Looking for another player…' : 'Waiting for your opponent to join.');
        } else {
          const conn = dialRoom(peer,address, { label: channel, serialization: 'json', reliable: true });
          if (!conn) return this.close('Could not open a connection. Try again.');
          this.useConnection(peer, conn, false);
          if(!quick)watchAnswer(conn,()=>{
            if(this.peer===peer && this.pending.has(conn))this.status('connecting','Room found. Connecting to the host…');
          });
          this.later(quick?5500:15000, () => {
            if (quick) this.retryQuick();
            else this.close(conn.hostAnswered?pathFailed:'Could not reach the other player. Try another room or network.');
          });
        }
      });
      peer.on('connection', (conn) => {
        if (this.peer !== peer || !host || this.pending.size >= 8) return conn.close();
        conn=acceptRoom(peer,conn);
        if(conn.label===resumeChannel && this.roomTicket && conn.peer===this.opponentId)return this.useConnection(peer,conn,true,true);
        if(conn.label!==channel)return conn.close();
        this.useConnection(peer, conn, true);
      });
      // Once paired, the data channel carries ready checks and the fight.
      // A signaling outage alone is no reason to drop a working channel.
      const paired = () => this.match || this.link?.open;
      peer.on('error', (error) => {
        if (this.peer !== peer || paired()) return;
        if (error.type === 'unavailable-id' && host) {
          if (quick) return this.register(false);
          if (++this.attempts < 5) { this.code = roomCode(); return this.register(true); }
        }
        if (error.type === 'peer-unavailable') {
          if (host) return;
          if (quick) return this.retryQuick();
          return this.close('No open room has that code. Check it with your friend.');
        }
        this.close('Could not connect to matchmaking. Try again.');
      });
      peer.on('disconnected', () => {
        if (this.peer === peer && !paired()) this.close('Lost contact with matchmaking. Try again.');
      });
    }
    useConnection(peer, conn, host, restoring=false, attempt=0) {
      if (!host && !restoring) this.itemDrops=this.closingHeight=this.shieldPogo=this.aimedDrive=this.groundSpace=this.wallSpring=this.risingCatch=this.lightGuard=this.impactTech=this.dashSmash=this.heldAerials=this.dropAerials=this.liftChords=this.tiltedGrabs=this.ropeTips=this.tugKnot=this.signatureDashes=this.fighterTilts=this.fighterAerials=this.fighterSmashes=this.shoulderContact=this.fighterFootwork=this.rimSetup=this.edgeHops=this.fighterLedges=this.fetchReset=this.defenseKits=this.grappleKits=this.groundCombat=this.chargedOpeners=this.modernCombat=false;
      this.pending.add(conn);
      const timeout = setTimeout(() => {
        if (this.pending.delete(conn)) conn.close();
      }, 18000);
      const current = () => this.peer === peer;
      const reject = (reason) => {
        conn.send([reason]);
        setTimeout(() => conn.close(), 200);
      };
      // Only the original Quickplay host should receive a return ticket.
      let checking=!!(!host && restoring && this.quickReturnId);
      const resume=()=>conn.send(['resume',this.roomTicket,this.round,attempt,this.match.received]);
      conn.on('open', () => {
        if (!current()) return conn.close();
        if(host && restoring && this.quickReturnId)return conn.send(['return-host',this.quickReturnId]);
        if(!host && restoring){
          if(this.recovery?.dial!==conn)return conn.close();
          if(!checking)resume();
          return;
        }
        if (!host){
          const msg=this.action === 'join' ? ['join',this.kind,this.coat,counterpickFeature,timeFeature,roomFeature,rematchFeature,dropFeature,heightFeature,pogoFeature,driveFeature,spaceFeature,resumeFeature,springFeature,catchFeature,lightFeature,impactFeature,dashSmashFeature,aerialFeature,dropAerialFeature,liftFeature,tiltedGrabFeature,ropeTipFeature,tugKnotFeature,signatureDashFeature,tiltFeature,combatFeature,fighterAirFeature,smashFeature,shoulderFeature,footworkFeature,rimFeature,edgeHopFeature,ledgeFeature,chargedOpenerFeature,groundCombatFeature,grappleFeature,fetchFeature,defenseFeature] :
            ['join',this.kind,this.coat,rematchFeature,dropFeature,heightFeature,pogoFeature,driveFeature,spaceFeature,springFeature,catchFeature,lightFeature,impactFeature,dashSmashFeature,aerialFeature,dropAerialFeature,liftFeature,tiltedGrabFeature,ropeTipFeature,tugKnotFeature,signatureDashFeature,tiltFeature,combatFeature,fighterAirFeature,smashFeature,shoulderFeature,footworkFeature,rimFeature,edgeHopFeature,ledgeFeature,chargedOpenerFeature,groundCombatFeature,grappleFeature,fetchFeature,defenseFeature];
          if(this.action==='quick' && this.events.playerTag)msg.push(quickReturnFeature);
          if(this.events.playerTag)msg.push(readyFeature,{tag:tagOf(this.events.playerTag())});
          conn.send(msg);
        }
      });
      conn.on('data', (data) => {
        if (!current() || !Array.isArray(data)) return;
        if (conn === this.link) return this.receive(data);
        if(!this.pending.has(conn))return;
        if(checking){
          if(this.recovery?.dial!==conn || data[0]!=='return-host' || data[1]!==this.quickReturnId)return conn.close();
          checking=false;resume();return;
        }
        if(restoring){
          const [type,ticket,round,sequence,first]=data;
          if(data.length!==5 || type!==(host?'resume':'resumed') || ticket!==this.roomTicket ||
              !this.canRecover() || round!==this.round || conn.peer!==this.opponentId ||
              this.recovery && Date.now()>=this.recovery.until || !Number.isSafeInteger(sequence) ||
              (host ? sequence<=this.resumeAttempt : sequence!==attempt || this.recovery?.dial!==conn))return conn.close();
          const missing=this.match.inputsFrom(first);
          if(!missing)return conn.close();
          const previous=this.link;
          this.stopRecovery();
          this.attach(conn,sequence);
          if(previous && previous!==conn)previous.close();
          if(host)this.send(['resumed',ticket,round,sequence,this.match.received]);
          missing.forEach((input,i)=>this.send(['input',round,first+i,input]));
          if(this.finished)this.send(['result',round,this.myResult]);
          if(this.link===conn && this.match){
            this.match.lastStep=performance.now();
            this.events.recovery?.(false);
          }
          return;
        }
        if (host && data[0] === 'join' && fighter(data[1])) {
          if (this.link || this.recovery) return reject('full');
          this.dualReady=!!this.events.playerTag && data.includes(readyFeature);
          if(this.events.playerTag && !this.dualReady){
            if(this.action==='create')this.status('room','Ask your opponent to reload the game, then join again.');
            return reject('rules-version');
          }
          if(this.dualReady)this.remoteName=tagOf(data[data.indexOf(readyFeature)+1]?.tag);
          const rules=this.roomRules;
          this.customRound=!!rules && data[5]===roomFeature;
          if(rules && !this.customRound && (!rules.fetch || !rules.timed && (rules.lives!==3 || rules.minutes!==7))){
            this.status('room','Ask your opponent to reload the game to play these room rules.');return reject('rules-version');
          }
          if (this.timeMinutes && data[4] !== timeFeature) {
            this.status('room','Ask your opponent to reload the game to join this Time Battle.');
            return reject('rules-version');
          }
          this.remoteKind = data[1];
          this.remoteCoat = window.DogFight.validCoat(data[2]) ? data[2] : 0;
          this.fighterPicks = this.roomSet && data[3] === counterpickFeature && window.DogFight.validCoat(data[2]);
          this.rematchPicks = data[this.action === 'quick' ? 3 : 6] === rematchFeature && window.DogFight.validCoat(data[2]);
          this.itemDrops=data.includes(dropFeature) && window.DogFight.validCoat(data[2]);
          this.closingHeight=data.includes(heightFeature) && window.DogFight.validCoat(data[2]);
          this.aimedDrive=data.includes(driveFeature) && window.DogFight.validCoat(data[2]);
          this.groundSpace=data.includes(spaceFeature) && window.DogFight.validCoat(data[2]);
          this.wallSpring=data.includes(springFeature) && window.DogFight.validCoat(data[2]);
          this.risingCatch=data.includes(catchFeature) && window.DogFight.validCoat(data[2]);
          this.lightGuard=data.includes(lightFeature) && window.DogFight.validCoat(data[2]);
          this.dashSmash=data.includes(dashSmashFeature) && window.DogFight.validCoat(data[2]);
          this.heldAerials=data.includes(aerialFeature) && window.DogFight.validCoat(data[2]);
          this.dropAerials=data.includes(dropAerialFeature) && window.DogFight.validCoat(data[2]);
          this.liftChords=data.includes(liftFeature) && window.DogFight.validCoat(data[2]);
          this.tiltedGrabs=data.includes(tiltedGrabFeature) && window.DogFight.validCoat(data[2]);
          this.tugKnot=data.includes(tugKnotFeature);
          this.signatureDashes=data.includes(signatureDashFeature);
          this.fighterTilts=data.includes(tiltFeature);
          this.fighterAerials=data.includes(fighterAirFeature);
          this.fighterSmashes=data.includes(smashFeature);
          this.shoulderContact=data.includes(shoulderFeature);
          this.fighterFootwork=data.includes(footworkFeature);this.rimSetup=data.includes(rimFeature);this.edgeHops=data.includes(edgeHopFeature);this.fighterLedges=data.includes(ledgeFeature);
          this.chargedOpeners=data.includes(chargedOpenerFeature);
          this.groundCombat=data.includes(groundCombatFeature);
          this.grappleKits=data.includes(grappleFeature);
          this.defenseKits=data.includes(defenseFeature);
          this.fetchReset=data.includes(fetchFeature);
          this.modernCombat=data.includes(combatFeature);
          this.ropeTips=data.includes(ropeTipFeature) && window.DogFight.validCoat(data[2]);
          this.impactTech=data.includes(impactFeature) && window.DogFight.validCoat(data[2]);
          this.shieldPogo=data.includes(pogoFeature) && window.DogFight.validCoat(data[2]);
          // Ordered delivery puts both players' colors in the opening match configuration.
          if (window.DogFight.validCoat(data[2])) {
            const reply=['coat',this.coat];
            if(this.dualReady)reply.push(readyFeature,{tag:tagOf(this.events.playerTag())});
            if (this.fighterPicks) reply.push(counterpickFeature);
            if (this.itemDrops) reply.push(dropFeature);
            if (this.closingHeight) reply.push(heightFeature);
            if (this.shieldPogo) reply.push(pogoFeature);
            if (this.aimedDrive) reply.push(driveFeature);
            if (this.groundSpace) reply.push(spaceFeature);
            if (this.wallSpring) reply.push(springFeature);
            if (this.risingCatch) reply.push(catchFeature);
            if (this.lightGuard) reply.push(lightFeature);
            if (this.impactTech) reply.push(impactFeature);
            if (this.dashSmash) reply.push(dashSmashFeature);
            if (this.heldAerials) reply.push(aerialFeature);
            if (this.dropAerials) reply.push(dropAerialFeature);
            if (this.liftChords) reply.push(liftFeature);
            if (this.tiltedGrabs) reply.push(tiltedGrabFeature);
            if (this.ropeTips) reply.push(ropeTipFeature);
            if (this.tugKnot) reply.push(tugKnotFeature);
            if(this.signatureDashes)reply.push(signatureDashFeature);
            if(this.fighterTilts)reply.push(tiltFeature);
            if(this.fighterAerials)reply.push(fighterAirFeature);
            if(this.fighterSmashes)reply.push(smashFeature);
            if(this.shoulderContact)reply.push(shoulderFeature);
            if(this.fighterFootwork)reply.push(footworkFeature);
            if(this.rimSetup)reply.push(rimFeature);
            if(this.edgeHops)reply.push(edgeHopFeature);
            if(this.fighterLedges)reply.push(ledgeFeature);
            if(this.chargedOpeners)reply.push(chargedOpenerFeature);
            if(this.groundCombat)reply.push(groundCombatFeature);
            if(this.grappleKits)reply.push(grappleFeature);
            if(this.defenseKits)reply.push(defenseFeature);
            if(this.fetchReset)reply.push(fetchFeature);
            if(this.modernCombat)reply.push(combatFeature);
            if(this.action==='quick' && this.dualReady && data.includes(quickReturnFeature)){
              this.quickReturnId=crypto.randomUUID();
              reply.push(quickReturnFeature,this.quickReturnId);
            }
            if(this.quickReturnId || this.action==='create' && data.includes(resumeFeature)){
              this.roomTicket=crypto.randomUUID();
              reply.push(resumeFeature,this.roomTicket);
            }
            if (this.rematchPicks) reply.push(rematchFeature);
            conn.send(reply);
          }
          this.attach(conn);
          this.hostRound(this.customRound || this.dualReady);
          if (this.action === 'quick' && !this.dualReady) peer.disconnect();
        } else if (!host && !this.round && data[0] === 'coat' && window.DogFight.validCoat(data[1])) {
          this.remoteCoat = data[1];
          this.dualReady=!!this.events.playerTag && data.includes(readyFeature);
          if(this.dualReady)this.remoteName=tagOf(data[data.indexOf(readyFeature)+1]?.tag);
          this.fighterPicks = this.action === 'join' && data.includes(counterpickFeature);
          this.rematchPicks = data.at(-1) === rematchFeature;
          this.itemDrops=data.includes(dropFeature);
          this.closingHeight=data.includes(heightFeature);
          this.aimedDrive=data.includes(driveFeature);
          this.groundSpace=data.includes(spaceFeature);
          this.wallSpring=data.includes(springFeature);
          this.risingCatch=data.includes(catchFeature);
          this.lightGuard=data.includes(lightFeature);
          this.impactTech=data.includes(impactFeature);
          this.dashSmash=data.includes(dashSmashFeature);
          this.heldAerials=data.includes(aerialFeature);
          this.dropAerials=data.includes(dropAerialFeature);
          this.liftChords=data.includes(liftFeature);
          this.tiltedGrabs=data.includes(tiltedGrabFeature);
          this.tugKnot=data.includes(tugKnotFeature);
          this.signatureDashes=data.includes(signatureDashFeature);
          this.fighterTilts=data.includes(tiltFeature);
          this.fighterAerials=data.includes(fighterAirFeature);
          this.fighterSmashes=data.includes(smashFeature);
          this.shoulderContact=data.includes(shoulderFeature);
          this.fighterFootwork=data.includes(footworkFeature);this.rimSetup=data.includes(rimFeature);this.edgeHops=data.includes(edgeHopFeature);this.fighterLedges=data.includes(ledgeFeature);
          this.chargedOpeners=data.includes(chargedOpenerFeature);
          this.groundCombat=data.includes(groundCombatFeature);
          this.grappleKits=data.includes(grappleFeature);
          this.defenseKits=data.includes(defenseFeature);
          this.fetchReset=data.includes(fetchFeature);
          this.modernCombat=data.includes(combatFeature);
          this.ropeTips=data.includes(ropeTipFeature);
          this.shieldPogo=data.includes(pogoFeature);
          const key=data.indexOf(resumeFeature),ticket=data[key+1];
          const slot=data.indexOf(quickReturnFeature),id=data[slot+1];
          if(this.action==='quick' && this.dualReady && slot>=0 && typeof id==='string' && /^[0-9a-f-]{36}$/i.test(id))this.quickReturnId=id;
          if((this.action==='join'||this.quickReturnId) && key>=0 && typeof ticket==='string' && /^[0-9a-f-]{36}$/i.test(ticket))this.roomTicket=ticket;
        } else if (!host && !this.round && data[0]==='room-offer' && (this.dualReady || this.action==='join' && readRoomRules(data)) && this.validStart(data)){
          this.remoteKind=data[2];this.offer=['start',...data.slice(1)];this.attach(conn);
          this.status('review','Review the host’s rules before starting.');
        } else if (!host && data[0] === 'start' && data[8]!==roomFeature && this.validStart(data)) {
          if(this.events.playerTag)return this.close('Ask the host to reload the game for ready checks.');
          this.remoteKind = data[2];
          this.attach(conn);
          this.beginRound(data);
        } else if (!host && data[0] === 'rules-version') {
          this.close('Reload the game to join this room with its selected rules.');
        } else if (!host && data[0] === 'full') {
          if (this.action === 'quick') this.retryQuick();
          else this.close('That room already has two players.');
        }
      });
      const lost = () => {
        clearTimeout(timeout);
        const wasPending=this.pending.delete(conn);
        if (!current()) return;
        if(this.link===conn){
          if(this.canRecover())this.startRecovery();else this.opponentLeft('Your opponent disconnected.');
        }else if(restoring){
          if(this.recovery?.dial===conn)this.recovery.dial=null;
        }else if (wasPending && !host && !this.link && !this.recovery) {
          if (this.action === 'quick') this.retryQuick();
          else this.close(conn.hostAnswered?pathFailed:'The room closed before the match started.');
        }
      };
      conn.on('close', lost);
      conn.on('error', lost);
    }
    attach(conn,sequence=0) {
      clearTimeout(this.searchLimit);
      clearTimeout(this.timer);
      clearInterval(this.watch);
      this.pending.delete(conn);
      this.link = conn;
      this.resumeAttempt=sequence;
      this.opponentId=conn.peer;
      this.lastTraffic = Date.now();
      this.watch = setInterval(() => {
        if(this.canRecover() && Date.now()-this.lastTraffic>6500)return this.startRecovery();
        if (Date.now() - this.lastTraffic > 22000) return this.opponentLeft('Connection timed out.');
        this.send(['ping']);
      }, 3000);
    }
    canRecover(){
      return !!(this.roomTicket && this.match?.sent && this.peer && !this.peer.destroyed && (!this.finished || this.theirResult===null && !this.myVote));
    }
    stopRecovery(){
      if(this.recovery)clearInterval(this.recovery.timer);
      this.recovery=null;
    }
    startRecovery(){
      if(this.recovery)return;
      const recovery={until:Date.now()+resumeTime,dial:null,attemptAt:0};
      this.recovery=recovery;
      clearInterval(this.watch);
      const previous=this.link;
      this.link=null;
      previous?.close();
      this.events.recovery?.(true);
      const retry=()=>{
        if(this.recovery!==recovery)return;
        const now=Date.now(),peer=this.peer;
        if(now>=recovery.until || !peer || peer.destroyed)return this.opponentLeft('Could not reconnect to your opponent.');
        if(peer.disconnected){try{peer.reconnect();}catch{}return;}
        if(this.side!==1 || !peer.open || now-recovery.attemptAt<3500)return;
        recovery.attemptAt=now;
        recovery.dial?.close();
        try{
          const conn=dialRoom(peer,this.opponentId,{label:resumeChannel,serialization:'json',reliable:true},true);
          recovery.dial=conn;
          if(conn)this.useConnection(peer,conn,false,true,++this.resumeAttempt);
        }catch{
          recovery.dial=null;
        }
      };
      recovery.timer=setInterval(retry,500);
      retry();
    }
    send(data) {
      if (this.link?.open) this.link.send(data);
    }
    opponentLeft(message) {
      clearTimeout(this.startTimer);this.guestReady=this.hostStarting=this.wasWarming=false;
      if (this.action !== 'create' || !this.peer?.open) return this.close(message);
      this.stopRecovery();
      this.roomTicket=null;
      const conn = this.link;
      this.link = this.match = this.series = null;
      this.offer=null;this.accepted=this.customRound=false;
      this.round = 0;
      clearInterval(this.watch);
      if (conn) conn.close();
      this.status('room', message + ' Your room is open.');
    }
    get canRepick() {
      return !!this.rematchPicks && this.finished && (!this.series || this.series.champion !== null);
    }
    nextLineup() {
      if (!this.round || !this.roster) return null;
      if (this.canRepick) return this.roster.map((dog,i)=>this.readyPicks[i] || dog);
      if (!this.nextPick) return this.roster;
      return this.roster.map((dog,i)=>i===this.series?.picker ? this.nextPick : dog);
    }
    validStart(msg) {
      const form = msg[7] ?? 'original';
      const timed = msg.length === 10;
      const rules=readRoomRules(msg);
      if (timed && (this.action !== 'join' || msg[8] !== timeFeature || !validTime(msg[9]))) return false;
      if(rules && this.action!=='join')return false;
      if(this.round && (!!rules!==!!this.customRound ||
        (rules?Object.keys(rules).some(k=>rules[k]!==this.roomRules[k]):(timed?msg[9]:0)!==(this.timeMinutes||0))))return false;
      if (msg.length === 8 || timed || rules) {
        if (this.action === 'quick' || ![1,2].includes(msg[6]) ||
            typeof msg[7] !== 'string' || !Object.hasOwn(window.DogFight.stageForms,form)) return false;
      } else if (msg.length !== 6 && !(msg.length === 7 && msg[6] === 2)) return false;
      const series = msg[6] === 2;
      if (this.round && this.rematchPicks && (!this.finished || !this.myVote || !this.theirVote)) return false;
      if ((this.action === 'quick' && series) || (this.round && (series !== !!this.series || form !== this.roomForm))) return false;
      if (this.series && (!this.finished || !this.theirVote ||
          (this.series.champion === null && msg[4] !== this.nextStage))) return false;
      const lineup=this.nextLineup();
      const agreed=lineup ? msg[2]===lineup[0].kind && msg[3]===lineup[1].kind : fighter(msg[2]) && msg[3]===this.kind;
      return msg[1] === this.round + 1 && agreed &&
        typeof msg[4] === 'string' && Object.hasOwn(window.DogFight.arenas, msg[4]) &&
        Number.isInteger(msg[5]) && msg[5] >= 0 && msg[5] <= 0xffffffff;
    }
    hostRound(preview=false) {
      const seed = randomInt();
      const stages = Object.keys(window.DogFight.arenas);
      const opener = this.openingStage || stages[seed % stages.length];
      const stage = this.series ? (this.series.champion === null ? this.nextStage : opener) :
        this.round ? stages[(stages.indexOf(this.stage) + 1) % stages.length] : opener;
      const dogs=this.nextLineup()?.map(d=>d.kind) || [this.kind,this.remoteKind];
      const data = ['start', this.round + 1, ...dogs, stage, seed];
      if(this.customRound){
        const rules=this.roomRules;
        data.push(this.roomSet?2:1,this.roomForm,roomFeature,rules.timed?'time':'stock',rules.lives,rules.minutes,rules.fetch);
      }else if (this.timeMinutes) data.push(this.roomSet ? 2 : 1, this.roomForm || 'original', timeFeature, this.timeMinutes);
      else if (this.roomForm && this.roomForm !== 'original') data.push(this.roomSet ? 2 : 1, this.roomForm);
      else if (this.roomSet) data.push(2);
      if(preview){
        this.offer=data;this.send(['room-offer',...data.slice(1)]);
        this.status(this.dualReady?'review':'room','Your opponent is reviewing the match.');return;
      }
      this.send(data);
      this.beginRound(data);
    }
    acceptRules(){
      if(this.dualReady && this.side===0 && this.phase==='review' && this.offer){
        this.accepted=true;
        if(this.guestReady)return this.startOffer();
        this.send(['countdown',this.offer[5]]);
        this.status('ready','Starting in 10 seconds.');this.startTimer=setTimeout(()=>this.startOffer(),10000);return;
      }
      if(this.phase!=='review' || this.side!==1 || !this.offer || this.accepted)return;
      this.accepted=true;this.send(['room-ready',this.offer[5]]);
      if(this.offer)this.status('ready','Ready. Starting the fight…');
    }
    get preview(){
      if(!this.offer)return null;
      return {p1:this.offer[2],p2:this.offer[3],stage:this.offer[4],rules:readRoomRules(this.offer)||{
        timed:this.offer[8]===timeFeature,lives:3,minutes:this.offer[9]||7,fetch:true,bestOfThree:this.offer[6]===2,stageForm:this.offer[7]||'original'}};
    }
    startOffer(){
      if(!this.offer||!this.link?.open)return;
      const start=this.offer;this.send(start);this.beginRound(start);
    }
    beginRound(data) {
      if(this.startTimer){clearTimeout(this.startTimer);this.startTimer=0;}
      const [, round, p1, p2, stage, seed, firstTo, form = 'original', feature, minutes]=data;
      const rules=readRoomRules(data);
      const coats = this.nextLineup()?.map(d=>d.coat) || (this.side === 1 ? [this.remoteCoat,this.coat] : [this.coat,this.remoteCoat]);
      if (firstTo === 2) {
        if (!this.series || this.series.champion !== null) this.series = new window.DogFight.StockSet(stage);
        else if (!this.series.advance(stage)) return;
      }
      this.round = round;
      this.roster=[p1,p2].map((kind,i)=>({kind,coat:window.DogFight.coatFor(i,p1,p2,coats)}));
      this.stage = stage;
      this.roomForm = form;
      this.offer=null;this.accepted=false;this.customRound=!!rules;
      if(rules)this.roomRules=rules;
      this.timeMinutes = rules ? (rules.timed?rules.minutes:0) : feature === timeFeature && validTime(minutes) ? minutes : 0;
      this.myVote = this.theirVote = this.finished = false;
      this.readyPicks = [null,null];
      this.myResult = this.theirResult = null;
      this.nextStage = this.nextPick = this.earlyVote = undefined;
      this.phase = 'playing';
      const config = { mode: 'local', p1, p2, stage, form, coats, fetch: true };
      if (this.itemDrops===false) config.itemDrops=false;
      if (this.closingHeight===false) config.closingHeight=false;
      if (this.shieldPogo===false) config.shieldPogo=false;
      if (this.aimedDrive===false) config.aimedDrive=false;
      if (this.groundSpace===false) config.groundSpace=false;
      if (this.wallSpring===false) config.wallSpring=false;
      if (this.risingCatch===false) config.risingCatch=false;
      if (this.impactTech===false) config.impactTech=false;
      if (this.dashSmash===false) config.dashSmash=false;
      if (this.heldAerials===false) config.heldAerials=false;
      if (this.dropAerials===false) config.dropAerials=false;
      if (this.liftChords===false) config.liftChords=false;
      if (this.tiltedGrabs===false) config.tiltedGrabs=false;
      if (this.ropeTips===false) config.ropeTips=false;
      if (this.tugKnot===false) config.tugKnot=false;
      if(this.signatureDashes===false)config.signatureDashes=false;
      if(this.fighterTilts===false)config.fighterTilts=false;
      if(this.fighterAerials===false)config.fighterAerials=false;
      if(this.fighterSmashes===false)config.fighterSmashes=false;
      if(this.shoulderContact===false)config.shoulderContact=false;
      if(this.fighterFootwork===false)config.fighterFootwork=false;
      if(this.rimSetup===false)config.rimSetup=false;
      if(this.edgeHops===false)config.edgeHops=false;
      if(this.fighterLedges===false)config.fighterLedges=false;
      if(this.chargedOpeners===false)config.chargedOpeners=false;
      if(this.groundCombat===false)config.groundCombat=false;
      if(this.grappleKits===false)config.grappleKits=false;
      if(this.defenseKits===false)config.defenseKits=false;
      if(this.fetchReset===false)config.fetchReset=false;
      if(this.modernCombat===false)config.combatRevision=1;
      if(rules)Object.assign(config,{stockCount:rules.lives,minutes:rules.minutes,fetch:rules.fetch});
      if (this.timeMinutes) Object.assign(config, {timeBattle:true,minutes:this.timeMinutes});
      this.match = new RollbackMatch(this.side, round, (message) => this.send(message), config, seed,!!this.roomTicket,this.lightGuard);
      this.events.start(config, seededRandom(seed));
    }
    receive(msg) {
      this.lastTraffic = Date.now();
      if (msg[0] === 'leave') return this.opponentLeft('Your opponent left.');
      if (msg[0] === 'ping') return this.send(['pong']);
      if (msg[0] === 'pong') return;
      if(!this.round && this.offer){
        if(this.dualReady && this.side===1 && msg[0]==='countdown' && msg[1]===this.offer[5]){
          this.hostStarting=true;this.status(this.accepted?'ready':'review','Host ready. Starting in 10 seconds.');return;
        }
        if(this.side===0 && msg.length===2 && msg[0]==='room-ready' && msg[1]===this.offer[5]){
          if(this.dualReady && !this.accepted){this.guestReady=true;this.status('review','Opponent ready. Ready up to start.');return;}
          const start=this.offer;this.send(start);this.beginRound(start);
        }else if(this.side===1 && (this.accepted||this.dualReady && this.hostStarting) && msg.length===this.offer.length && msg.every((v,i)=>v===this.offer[i]))this.beginRound(msg);
        return;
      }
      if (msg[0] === 'start' && this.side === 1 && this.myVote && this.validStart(msg))
        return this.beginRound(msg);
      if (!this.match || msg[1] !== this.round) return;
      if (msg[0] === 'input' && !this.finished && !this.match.receive(msg[2], msg[3]))
        return this.close('The match lost synchronization. Find another match.');
      if (msg[0] === 'result') {
        this.theirResult = msg[2];
        if (this.finished && this.theirResult !== this.myResult)
          return this.close('The match results did not agree. Find another match.');
      }
      if (msg[0] === 'rematch') {
        if (this.theirVote || ![2,3,4,5].includes(msg.length)) return;
        if ((this.series || this.rematchPicks) && !this.finished) {
          // Ordered peers can reach the same confirmed finish on different render frames.
          if (this.theirResult === 0 || this.theirResult === 1) this.earlyVote = msg;
          return;
        }
        if ((this.series || this.rematchPicks) && this.theirResult !== this.myResult) return;
        const repick = msg.length === 4;
        if (repick && !this.canRepick) return;
        const stage = repick ? undefined : msg[2], kind = repick ? msg[2] : msg[3], coat = repick ? msg[3] : msg[4];
        if (!this.validVote(1-this.side,stage,kind,coat)) return;
        this.keepPick(1-this.side,stage,kind,coat);
        this.theirVote = true;
        this.events.votes();
        if (!this.side && this.myVote) this.hostRound();
      }
    }
    finish(winner) {
      if (this.finished) return;
      this.finished = true;
      this.myResult = winner;
      if (this.theirResult !== null && this.theirResult !== winner)
        return this.close('The match results did not agree. Find another match.');
      this.series?.finish(winner, null, this.match?.confirmedWorld.matchCard);
      this.send(['result', this.round, winner]);
      if (this.earlyVote) {
        const msg = this.earlyVote;
        this.earlyVote = undefined;
        this.receive(msg);
      }
    }
    validVote(side, stage, kind, coat) {
      if (this.canRepick) return stage===undefined && ((kind===undefined && coat===undefined) ||
        (fighter(kind) && window.DogFight.validCoat(coat)));
      if(this.series?.picker!==side)return stage===undefined && kind===undefined && coat===undefined;
      if(typeof stage!=='string' || !Object.hasOwn(window.DogFight.arenas,stage))return false;
      if(kind===undefined && coat===undefined)return true;
      const winner=this.roster[1-side];
      return this.fighterPicks && fighter(kind) && window.DogFight.validCoat(coat) && (kind!==winner.kind || coat!==winner.coat);
    }
    keepPick(side,stage,kind,coat) {
      if (this.canRepick) {
        if (kind!==undefined) this.readyPicks[side]={kind,coat};
        return;
      }
      if (stage !== undefined) this.nextStage = stage;
      if (kind !== undefined) this.nextPick = {kind,coat};
    }
    rematch(stage,kind,coat) {
      if (!this.match || !this.finished || this.myVote || !this.validVote(this.side,stage,kind,coat)) return;
      this.keepPick(this.side,stage,kind,coat);
      this.myVote = true;
      const vote=['rematch',this.round];
      if(stage!==undefined)vote.push(stage);
      if(kind!==undefined)vote.push(kind,coat);
      this.send(vote);
      this.events.votes();
      if (!this.side && this.theirVote) this.hostRound();
    }
  }
  function paintPreview($,online,preview,{portrait,fighters,stageName,roomRuleLabel}){
    if(!$('online-review').hidden){
      const {p1,p2,stage,rules}=preview, host=online.side===0;
      const coats=host?[online.coat,online.remoteCoat]:[online.remoteCoat,online.coat];
      $('room-p1').src=portrait(p1,window.DogFight.coatFor(0,p1,p2,coats));
      $('room-p2').src=portrait(p2,window.DogFight.coatFor(1,p1,p2,coats));
      $('room-pair').textContent=fighters[p1].name+' vs. '+fighters[p2].name;
      $('room-arena').textContent=stageName(stage,rules.stageForm);
      $('room-terms').textContent=roomRuleLabel(rules);
      $('room-ready').hidden=host&&!online.dualReady;$('room-ready').disabled=online.phase==='ready';
    }
  }
  function paintLobby($,{room,reviewing,phase,code,busy,onlineDog,coatNames,savedCoat,portrait,online,message,stageName,roomRuleLabel}){
    $('online-actions').hidden = busy;
    $('online-wait').hidden = !busy;
    $('online-warmup').hidden=!(room || phase==='search');
    $('online-status').textContent = (room && online.roomSet ? 'Best of three · ' : '') + message;
    const preview=online.preview;
    $('online-rules-summary').textContent = preview && (room || reviewing)?'Room '+code+' · You are P'+(online.side+1):
      room && online.roomRules?roomRuleLabel(online.roomRules):
      room ? (online.timeMinutes?'Time Battle · '+online.timeMinutes+' min':'Room · 3 stocks · 7 min') : 'Quickplay · 3 stocks · 7 min';
    $('online-review').hidden=!(preview && (room || reviewing));
    paintPreview($,online,preview,{portrait,fighters:window.DogFight.fighters,stageName,roomRuleLabel});
    $('online-connect-title').textContent = reviewing ? 'Match preview' : room ? 'Friend room' : phase === 'search' ? 'Quickplay' : 'Matchmaking';
    $('online-cancel').textContent = room ? 'Close room' : phase === 'search' ? 'Cancel search' : 'Cancel';
    $('online-invite').hidden = !room;
    $('online-invite-url').hidden = true;
    $('online-room-code').textContent = room ? code : '';
    $('online-copy').textContent = 'Copy invite link';
    $('online-coat').disabled = busy;
    $('online-coat').textContent = 'Coat · ' + coatNames[onlineDog][savedCoat(0,onlineDog)];
    for (const button of $('online-roster').children) {
      const kind = button.dataset.dog, coat = savedCoat(0,kind);
      if (button.dataset.color !== String(coat)) {
        button.querySelector('img').src = portrait(kind,coat);
        button.dataset.color = String(coat);
      }
      button.disabled = busy;
      button.setAttribute('aria-pressed', String(button.dataset.dog === onlineDog));
    }
  }
  function warmupMenu(world,online){
    const buttons=Object.entries(window.DogFight.warmupPartners).map(([id,partner])=>'<button class="utility" type="button" data-warmup-partner="'+id+
      '" aria-pressed="'+(world.warmupPartner===id)+'">'+partner.title+'</button>').join('');
    return '<p id="warmup-status"></p><p>'+(online.roomRules?'Your match starts when your opponent is ready.':'Your match starts as soon as an opponent connects.')+'</p>'+
      '<h3>Practice partner · '+world.dogs[1].stats.name+'</h3><div class="dialog-actions">'+buttons+'</div>'+
      '<div class="dialog-actions"><button class="primary" data-do="resume">Resume warm-up</button>'+
      '<button class="utility" id="warmup-reset">Reset positions</button></div>'+
      '<div class="dialog-actions"><button class="utility" id="warmup-lobby">Waiting room</button>'+
      '<button class="utility" id="warmup-cancel">'+(online.phase==='room'?'Close room':'Cancel search')+'</button></div>';
  }
  function fillRoster($){
    const {arenas,stageForms,fighters}=window.DogFight;
    const roster = $('online-roster');
    if (!roster.childElementCount) {
      for (const [id, arena] of Object.entries(arenas)) $('online-stage').add(new Option(arena.name, id));
      for (const [id, form] of Object.entries(stageForms)) $('online-form').add(new Option(form.name,id));
      for (const [kind, dog] of Object.entries(fighters)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'net-dog';
        button.dataset.dog = kind;
        button.innerHTML = '<img alt=""><strong>' + dog.name + '</strong><small>' + dog.style + '</small>';
        roster.append(button);
      }
    }
  }
  function updateVotes($,online) {
    const {arenas,fighters}=window.DogFight,{coatNames}=window.DogArt;
    const ready=$('net-pick-ready');
    if(ready)ready.textContent=online.theirVote?'Your opponent is ready.':'';
    const button = document.querySelector('[data-do=online-rematch], [data-set-next]');
    if (!button) return;
    button.disabled = online.myVote;
    const change=document.querySelector('[data-do=rematch-fighters]');
    if(change)change.disabled=online.myVote;
    const arena = online.nextStage && arenas[online.nextStage].name;
    const pick=online.canRepick ? online.readyPicks[online.side] : online.nextPick;
    const fighter=pick ? coatNames[pick.kind][pick.coat]+' '+fighters[pick.kind].name+' · ' : '';
    $('net-rematch-status').textContent = fighter + (arena ? arena + ' selected. ' : '') + (online.myVote ? 'Waiting for your opponent…' :
      online.theirVote ? (online.series ? 'Your opponent is ready.' : 'Your opponent wants a rematch.') : '');
  }
  async function copyInvite($,online) {
    const code = online.code;
    const url = location.protocol === 'file:' ? new URL('https://caleb-guyer.github.io/dog-fight-3/') : new URL(location.href);
    url.search = "";
    url.hash = 'room/' + code;
    try {
      await navigator.clipboard.writeText(url.href);
      if (online.phase === 'room' && online.code === code) $('online-copy').textContent = 'Link copied';
    } catch {
      if (online.phase !== 'room' || online.code !== code) return;
      const field = $('online-invite-url');
      field.value = url.href;
      field.hidden = false;
      field.select();
    }
  }
  window.DogOnline = { dialRoom, acceptRoom, timeGroupInvite, bindLobby, joinCode, codeField, readCode, loadPeer, preparePeer, cancelPeerSetup, watchAnswer, pathFailed, updateVotes, copyInvite, paintPreview, paintLobby, warmupMenu, fillRoster, OnlineSession, validCode, roomAlphabet, roomCode, invitation, pack, unpack, validInput, heldInput };
})();
