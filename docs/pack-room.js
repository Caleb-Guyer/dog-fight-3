(() => {
  'use strict';
  const {roster,onlineStageIds,cleanName}=window.DogPack;
  const {validCode,roomAlphabet,validInput}=window.DogOnline;
  const prefix='dogfight3-pack-1-', quickCodes=['QUCKAA','QUCKAB','QUCKAC','QUCKAD'];
  const rulesVersion=7;
  function ballot(seats){
    const pool=onlineStageIds(seats.length),counts=new Map();
    for(const {vote} of seats)if(vote==='random'||pool.includes(vote))counts.set(vote,(counts.get(vote)||0)+1);
    const highest=Math.max(0,...counts.values());
    const leaders=[...counts.keys()].filter(id=>counts.get(id)===highest);
    return {pool,counts,leaders};
  }
  function resolveStage(seats,random){
    const {pool,leaders}=ballot(seats);
    const pick=list=>list[Math.floor(random()*list.length)];
    const winner=leaders.length?pick(leaders):'random';
    return winner==='random'?pick(pool):winner;
  }
  const randomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>roomAlphabet[n%32]).join('');
  function identity(p){
    return p && Object.hasOwn(roster,p.dog) && typeof p.name==='string' ? {dog:p.dog,name:cleanName(p.name)} : null;
  }
  class PackRoom {
    constructor(events,person,makePeer=id=>new window.Peer(id,{secure:true})){
      this.events=events;this.person=identity(person);this.makePeer=makePeer;
      this.ticket=crypto.randomUUID();
      this.peers=new Map();this.seats=[];this.stage='viaduct';this.phase='idle';this.id=0;
    }
    status(s){this.events.status(s);}
    send(c,msg){if(c?.open){try{c.send(msg);}catch{c.close();}}}
    broadcast(msg){for(const c of this.peers.values())this.send(c,msg);}
    clearWait(){clearTimeout(this.wait);clearTimeout(this.retryTimer);}
    close(){
      this.phase='idle';this.clearWait();clearTimeout(this.clock);clearTimeout(this.signal);
      clearInterval(this.monitor);
      const peer=this.peer;this.peer=null;peer?.destroy();
      this.peers.clear();this.seats=[];this.deadline=0;this.code='';this.id=0;this.round=null;
    }
    open(mode,code='',pool=0,attempt=0,quick=mode==='quick'){
      this.close();
      if(mode==='join'&&!validCode(code)){this.status('Enter the six letters or digits from the invite.');return;}
      const hosting=mode!=='join';
      this.host=hosting;this.phase='connecting';this.pool=pool;this.quick=quick;
      this.code=mode==='quick'?quickCodes[pool]:code||randomCode();
      this.status(hosting?'Opening the room…':'Joining '+this.code+'…');
      let peer;
      try{peer=this.peer=this.makePeer(prefix+(hosting?this.code:'guest-'+crypto.randomUUID()));}
      catch{this.fail('Could not open the room connection. Try again.');return;}
      const current=()=>this.peer===peer;
      const retry=()=>{if(!current())return;
        if(quick&&!hosting && attempt<2){this.open('quick','',pool,attempt+1,true);}
        else if(attempt<2){this.open(mode,this.code,pool,attempt+1,quick);}
        else{const missing=this.code;this.fail('Could not reach the host. Check that their room is still open, then join again.');
          if(!hosting&&!quickCodes.includes(missing))this.events.unavailable?.(missing);}};
      this.wait=setTimeout(retry,12500);
      peer.on('open',()=>{
        if(!current() || this.phase!=='connecting')return;
        if(hosting){this.clearWait();this.phase='lobby';this.seats=[{...this.person,id:0,ready:false}];this.publish();}
        else this.dial(peer,retry);
        this.monitor=setInterval(()=>{
          const links=hosting?[...this.peers.values()]:[this.link];
          for(const link of links){if(!link?.open)continue;
            if(Date.now()-(link.heard||Date.now())>30000){link.close();continue;}
            this.send(link,['pulse']);}
        },4000);
      });
      peer.on('connection',c=>{
        if(!current()||!hosting){c.close();return;}
        const ttl=setTimeout(()=>{if(![...this.peers.values()].includes(c))c.close();},8500);
        c.on('data',m=>{
          if(!current()||!Array.isArray(m))return;
          let id=[...this.peers].find(([,link])=>link===c)?.[0];
          c.heard=Date.now();
          if(m[0]==='pulse')return;
          if(id===undefined){
            if(m[0]!=='hello')return;
            const p=identity(m[1]);
            if(m[3]!==rulesVersion){this.send(c,['busy','Game versions differ. Reload the game on both devices']);return;}
            if(typeof m[2]!=='string'||!/^[a-f\d-]{36}$/i.test(m[2]))return;
            // A retry from the same tab can replace its own half-open seat.
            const stale=[...this.peers].find(([,link])=>link!==c && link.ticket===m[2]);
            if(stale && this.phase==='lobby'){this.peers.delete(stale[0]);this.seats=this.seats.filter(s=>s.id!==stale[0]);stale[1].close();}
            if(!p || this.phase!=='lobby'||this.seats.length>=4){
              this.send(c,['busy',this.phase==='fight'?'Match in progress':'Room full']);return;
            }
            clearTimeout(ttl);id=[1,2,3].find(i=>!this.seats.some(s=>s.id===i));this.peers.set(id,c);
            c.ticket=m[2];
            this.resetReady();this.seats.push({...p,id,ready:false});this.seats.sort((a,b)=>a.id-b.id);
            this.send(c,['welcome',id,rulesVersion]);this.publish();return;
          }
          this.message(id,m);
        });
        const gone=()=>{clearTimeout(ttl);if(!current())return;
          const id=[...this.peers].find(([,link])=>link===c)?.[0];if(id===undefined)return;
          this.peers.delete(id);this.seats=this.seats.filter(s=>s.id!==id);
          if(this.phase==='fight')this.back('A player left the fight. The room is still open.');
          else{this.resetReady();this.publish();}
        };
        c.on('close',gone);c.on('error',gone);
      });
      peer.on('error',e=>{
        if(!current())return;
        if(e.type==='unavailable-id' && mode==='quick'){this.open('join',this.code,pool,attempt,true);return;}
        if(e.type==='unavailable-id' && mode==='create' && attempt<3){this.open('create','',pool,attempt+1);return;}
        if(e.type==='peer-unavailable' && !hosting && this.phase==='connecting'){
          this.clearWait();this.retryTimer=setTimeout(retry,700);return;
        }
        if(this.phase==='connecting')this.fail('The room service could not connect. Try again.');
        else if(e.type==='network'||e.type==='socket-error')this.reconnect(peer);
      });
      peer.on('disconnected',()=>{if(current())this.reconnect(peer);});
      peer.on('close',()=>{if(current())this.fail('The connection closed. Open or join a room again.');});
    }
    reconnect(peer){
      clearTimeout(this.signal);
      this.signal=setTimeout(()=>{
        if(this.peer!==peer||peer.destroyed||!peer.disconnected)return;
        try{peer.reconnect();}catch{}
        this.reconnect(peer);
      },1000);
    }
    fail(message){this.close();this.status(message);this.events.lobby(this);}
    dial(peer,retry){
      const c=peer.connect(prefix+this.code,{reliable:true,serialization:'json'});
      this.link=c;
      c.on('open',()=>{if(this.peer===peer){c.heard=Date.now();this.send(c,['hello',this.person,this.ticket,rulesVersion]);}});
      c.on('data',m=>{
        if(this.peer!==peer||!Array.isArray(m))return;
        c.heard=Date.now();
        switch(m[0]){
          case 'busy':
            if(this.quick && this.pool<quickCodes.length-1)this.open('quick','',this.pool+1);
            else this.fail(m[1]+'. Try another room.');
            break;
          case 'welcome':
            if(m[2]!==rulesVersion){
              if(this.quick&&this.pool<quickCodes.length-1)this.open('quick','',this.pool+1);
              else this.fail('Game versions differ. Reload the game on both devices, then rejoin.');
              break;
            }
            this.clearWait();this.id=m[1];this.phase='lobby';break;
          case 'lobby':
            if(!this.validSeats(m[1])||!onlineStageIds(m[1].length).includes(m[2]))return;
            this.phase='lobby';this.seats=m[1];this.stage=m[2];this.deadline=m[3]?Date.now()+Math.max(0,Math.min(10000,m[3])):0;
            this.events.lobby(this,m[4]);break;
          case 'start':if(this.phase==='lobby' && this.validSeats(m[1]) && m[1].length>=2 &&
            onlineStageIds(m[1].length).includes(m[2]) && Number.isSafeInteger(m[3]))this.begin(m[1],m[2],m[3]);break;
          case 'frame':if(this.phase==='fight' && m[1]===this.round)this.events.input(m[2],m[3],m[4]);break;
        }
      });
      const lost=()=>{if(this.peer!==peer)return;if(this.phase==='connecting'){this.clearWait();this.retryTimer=setTimeout(retry,600);}
        else if(this.phase==='lobby'){
          const code=this.code;this.open('join',code,this.pool,0,false);
        }else this.fail('Lost contact with the host. Rejoin using the same code.');};
      c.on('close',lost);c.on('error',lost);
    }
    validSeats(list){return Array.isArray(list)&&list.length>=1&&list.length<=4&&list.every(s=>identity(s)&&Number.isInteger(s.id)&&s.id>=0&&s.id<4)&&new Set(list.map(s=>s.id)).size===list.length;}
    message(id,m){
      const seat=this.seats.find(s=>s.id===id);
      if(!seat)return;
      if(this.phase==='fight'){
        if(m[0]!=='frame'||m[1]!==this.round||!Number.isSafeInteger(m[2])||!validInput(m[3],true))return;
        const index=this.seats.indexOf(seat);
        if(!this.events.input(index,m[2],m[3]))return;
        for(const [other,c] of this.peers)if(other!==id)this.send(c,['frame',this.round,index,m[2],m[3]]);
        return;
      }
      if(this.phase!=='lobby')return;
      if(m[0]==='vote'){
        const id=m[1];
        if(seat.ready || seat.vote===id || !(id==='random'||onlineStageIds(this.seats.length).includes(id)))return;
        seat.vote=id;this.publish();
      }else if(m[0]==='pick' && identity(m[1])){
        const next=identity(m[1]);
        if(next.dog===seat.dog&&next.name===seat.name)return;
        Object.assign(seat,next);this.resetReady();this.publish();
      }else if(m[0]==='ready' && this.seats.length>=2 && typeof m[1]==='boolean'){
        if(seat.ready===m[1])return;
        seat.ready=m[1];
        if(!seat.ready){clearTimeout(this.clock);this.deadline=0;if(id!==0)this.seats[0].ready=false;}
        if(this.seats.every(s=>s.ready)){this.start();return;}
        if(id===0 && seat.ready && !this.deadline){
          this.deadline=Date.now()+10000;this.clock=setTimeout(()=>this.start(),10000);
        }
        this.publish();
      }
    }
    resetReady(){clearTimeout(this.clock);this.deadline=0;for(const s of this.seats)s.ready=false;}
    publish(note=''){
      const pool=onlineStageIds(this.seats.length);
      for(const s of this.seats)if(s.vote!=='random'&&!pool.includes(s.vote))s.vote=null;
      if(!pool.includes(this.stage))this.stage=pool[0];
      this.broadcast(['lobby',this.seats,this.stage,this.deadline?Math.max(1,this.deadline-Date.now()):0,note]);
      this.events.lobby(this,note);
    }
    pick(p){this.person=identity(p)||this.person;
      if(this.phase==='lobby'){if(this.host)this.message(0,['pick',this.person]);else this.send(this.link,['pick',this.person]);}}
    voteStage(id){
      if(this.phase!=='lobby')return;
      if(this.host)this.message(0,['vote',id]);else this.send(this.link,['vote',id]);
    }
    ready(){const seat=this.seats.find(s=>s.id===this.id);if(!seat)return;
      if(this.host)this.message(0,['ready',!seat.ready]);else this.send(this.link,['ready',!seat.ready]);}
    start(){if(!this.host||this.phase!=='lobby'||this.seats.length<2||!this.seats[0].ready)return;
      const seed=crypto.getRandomValues(new Uint32Array(1))[0];
      this.stage=resolveStage(this.seats,window.DogFight.seededRandom(seed));
      this.broadcast(['start',this.seats,this.stage,seed]);this.begin(this.seats,this.stage,seed);}
    begin(seats,stage,seed){
      clearTimeout(this.clock);this.deadline=0;this.phase='fight';this.round=seed;
      this.events.start(seats,stage,seed,seats.findIndex(s=>s.id===this.id));
    }
    frame(n,v){if(this.phase!=='fight')return;
      if(this.host)this.broadcast(['frame',this.round,0,n,v]);else this.send(this.link,['frame',this.round,n,v]);}
    back(note=''){if(!this.host)return;this.phase='lobby';this.round=null;for(const s of this.seats)s.vote=null;this.resetReady();this.publish(note);}
  }
  Object.assign(window.DogPack,{PackRoom,ballot,resolveStage});
})();
