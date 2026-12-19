(() => {
  'use strict';
  const {roster,stageIdsForPlayers,cleanName,validPartner,validMinutes,stockCounts}=window.DogPack;
  const {validCode,roomCode,validInput}=window.DogOnline;
  const prefix='dogfight3-pack-1-', quickCodes=Array.from('ABCDEFGH',id=>'QUCKA'+id);
  const stateRule='state-1',grappleRule='grapple-kits-1',scoreRule='score-1',defenseRule='defense-kits-1';
  const rulesVersion=11,scorecardStages='scorecard-stages-1',crowdRules='crowd-hits-1',teamRules='team-stock-1',clockRules='stock-clock-1',wharfStage='saltwind-wharf-1',tiltRules='fighter-tilts-1',gardenStage='thistle-steps-1',combatRules='combat-revision-2',stockRules='starting-stocks-1',aerialRules='fighter-aerials-1',smashRules='fighter-smashes-1',shoulderRules='shoulder-contact-1',footworkRules='fighter-footwork-1',rimRules='rim-setup-1',edgeHopRules='edge-hops-1';
  const timeRules='ko-score-1',ledgeRules='fighter-ledges-1',chargedOpenerRules='charged-openers-1',groundCombatRules='ground-combat-1';
  const returnFeature='seat-return-1',returnWindow=20000,historySize=64;
  const quickTimeout='No Quickplay connection. Create a room or try again.';
  const duelDraw='random-duel';
  const duelIds=Object.keys(window.DogFight.arenas);
  function validVote(id,pool){
    return id==='random' || pool.includes(id) || (id===duelDraw && pool.includes(duelIds[0]));
  }
  function ballot(seats,pool=stageIdsForPlayers(seats.length)){
    const counts=new Map();
    for(const {vote} of seats)if(validVote(vote,pool))counts.set(vote,(counts.get(vote)||0)+1);
    const highest=Math.max(0,...counts.values());
    const leaders=[...counts.keys()].filter(id=>counts.get(id)===highest);
    return {pool,counts,leaders};
  }
  function resolveStage(seats,random,previous,pool=stageIdsForPlayers(seats.length)){
    const {leaders}=ballot(seats,pool);
    const pick=list=>list[Math.floor(random()*list.length)];
    const winner=leaders.length?pick(leaders):previous||'random';
    if(winner!=='random' && winner!==duelDraw)return winner;
    return pick((winner===duelDraw?duelIds:pool).filter(id=>id!==previous));
  }
  const randomCode=()=>roomCode('group');
  function identity(p){
    return p && Object.hasOwn(roster,p.dog) && typeof p.name==='string' ? {dog:p.dog,name:cleanName(p.name)} : null;
  }
  class PackRoom {
    constructor(events,person,makePeer=(id,options)=>new window.Peer(id,options)){
      this.events=events;this.person=identity(person);this.makePeer=makePeer;
      this.removed=new Set();this.ticket=crypto.randomUUID();this.reservations=new Map();this.resetReturn();this.resetResult();this.game=0;this.canVoteNext=true;this.crowdHits=false;this.fighterTilts=false;this.fighterAerials=this.fighterSmashes=this.shoulderContact=this.fighterFootwork=this.rimSetup=this.edgeHops=this.fighterLedges=this.chargedOpeners=this.defenseKits=this.grappleKits=this.groundCombat=false;this.combatRevision=1;this.canTeams=false;this.canWharf=false;this.canGarden=false;this.teamPartner=0;this.teamRevision=0;this.canClock=false;this.minutes=7;this.canStocks=false;this.canTimeBattle=false;this.stocks=3;
      this.peers=new Map();this.seats=[];this.stage='viaduct';this.phase='idle';this.id=0;
    }
    status(s){this.events.status(s);}
    send(c,msg){if(c?.open){try{c.send(msg);}catch{c.close();}}}
    broadcast(msg){for(const c of this.peers.values())this.send(c,msg);}
    // Consecutive trips. Ordered retries started slowing 150 ms duels and
    // two 80 ms legs in hosted tests. Use a lower clear point to avoid flicker.
    updateDelay(){
      const ms=[...this.peers.values()].map(c=>c.rtt||0).sort((a,b)=>b-a);
      const slow=(ms[0]||0)+(ms[1]||0)>(this.slow?125:145);
      if(slow===!!this.slow)return;
      this.setDelay(slow);
      this.broadcast(['delay',slow]);
    }
    setDelay(slow){
      this.slow=slow;this.events.delay?.(slow);
    }
    probe(link,now=performance.now()){
      link.pulse=(link.pulse||0)+1;link.sentAt=now;
      this.send(link,['pulse',link.pulse]);
    }
    measure(link,id,now=performance.now()){
      if(id!==link.pulse || link.sentAt==null || this.phase!=='lobby')return;
      const ms=now-link.sentAt;link.sentAt=null;
      if(ms<0 || ms>4000)return;
      link.rtt=Math.min(ms,link.previous??0);link.previous=ms;
      this.updateDelay();
    }
    clearWait(){clearTimeout(this.wait);clearTimeout(this.retryTimer);}
    resetResult(){
      this.stateReports=new Map();this.progressAt=Date.now();this.lastFrame=0;this.finishAt=null;
      this.finishes=new Map();this.localFinish=null;this.returnSeat=null;
      this.rematchMask=0;this.pendingRematch=null;
      this.nextVotes=[null,null,null,null];this.voteRevision=0;this.sendingVote=false;
    }
    resetReturn(){
      clearTimeout(this.redial);clearTimeout(this.returnLimit);
      for(const timer of this.reservations.values())clearTimeout(timer);
      this.reservations.clear();this.returnDeadlines=new Map();this.returnUntil=0;this.waitingMask=0;this.rejoining=false;this.recent=null;
    }
    get holding(){return !!this.waitingMask || this.rejoining;}
    connectionNote(now=Date.now()){
      if(!this.holding)return '';
      const remaining=Math.max(0,Math.min(20,Math.ceil((this.returnUntil-now)/1000)));
      const time=' · '+remaining+'s';
      if(this.rejoining)return 'Reconnecting to room '+this.code+time;
      const names=this.seats.filter(s=>this.waitingMask & (1<<s.id)).map(s=>this.events.label?.(s,this.seats.indexOf(s)) || s.name || roster[s.dog].name);
      return 'Waiting for '+names.join(' and ')+' to reconnect'+time;
    }
    notifyReturn(){
      this.reading?.waiting(this.holding);
      this.progressAt=Date.now();
      if(this.finishAt!==null)this.finishAt=this.progressAt;
      this.events.connection?.(this.connectionNote());
    }
    shareWait(){
      this.returnUntil=this.waitingMask?Math.min(...this.returnDeadlines.values()):0;
      // Relative time keeps guests independent of the host's wall clock.
      this.broadcast(['link-wait',this.round,this.waitingMask,Math.max(0,this.returnUntil-Date.now())]);this.notifyReturn();
    }
    reserve(id){
      if(this.reservations.has(id))return;
      this.waitingMask|=1<<id;this.returnDeadlines.set(id,Date.now()+returnWindow);
      const round=this.round;
      this.reservations.set(id,setTimeout(()=>{
        if(this.round===round && this.reservations.has(id))this.dropSeats('The connection timed out. Ready up for another fight.');
      },returnWindow));
      this.shareWait();
    }
    dropSeats(note,id){
      // When a round closes, release disconnected seats and keep every connected player in the room.
      const removed=new Set(this.reservations.keys());
      if(id!==undefined)removed.add(id);
      for(const seat of removed){
        const link=this.peers.get(seat);this.peers.delete(seat);link?.close();
      }
      this.seats=this.seats.filter(s=>!removed.has(s.id));this.back(note);
    }
    remember(index,frame,value){
      if(this.recent)this.recent[index][frame%historySize]=[frame,value];
    }
    replayTo(link,guest){
      if(!this.recent)return;
      const own=this.seats.findIndex(s=>s.id===this.id);
      for(const [i,lane] of this.recent.entries()){
        if(this.host?this.seats[i].id===guest:i!==own)continue;
        for(const [n,v] of lane.filter(Boolean).sort((a,b)=>a[0]-b[0]))
          this.send(link,this.host?['frame',this.round,i,n,v]:['frame',this.round,n,v]);
      }
    }
    returnToHost(peer){
      if(this.rejoining)return;
      this.returnUntil=Date.now()+returnWindow;this.rejoining=true;this.notifyReturn();
      const round=this.round,code=this.code;
      this.returnLimit=setTimeout(()=>{
        if(this.peer===peer && this.round===round && this.rejoining)this.fail('Could not reconnect to '+code+'. Join the room again.');
      },returnWindow);
      const attempt=()=>{
        if(this.peer!==peer || !this.rejoining || this.round!==round)return;
        const previous=this.link;this.link=null;previous?.close();
        if(!peer.disconnected && !peer.destroyed){try{this.dial(peer,null,true);}catch{}}
        if(this.rejoining)this.redial=setTimeout(attempt,3200);
      };
      this.redial=setTimeout(attempt,250);
    }
    leave(){
      // A deliberate closure is final. Silent data-channel loss still retries.
      const closingLobby=this.host && this.phase==='lobby' && this.peers.size;
      if(closingLobby || this.canReturn && this.round!=null){
        if(this.host)this.broadcast(['room-closed',this.round]);
        else this.send(this.link,['depart',this.round]);
        const peer=this.peer;
        this.peer=null;peer?.disconnect?.();
        // Leave menus immediately. Let a reliable channel drain a final turn
        // of queued frames and the departure before destroying it. A false
        // disconnect would reserve this seat for another twenty seconds.
        if(peer)setTimeout(()=>peer.destroy(),2000);
      }
      this.close();
    }
    close(){
      window.DogOnline.cancelPeerSetup?.(this);
      this.phase='idle';this.resetReturn();this.canReturn=false;this.clearWait();clearTimeout(this.clock);clearTimeout(this.signal);
      clearTimeout(this.inviteLimit);this.inviteLimit=null;this.invitesPaused=false;
      clearTimeout(this.searchLimit);this.roomId=null;this.signalDelay=1000;
      clearInterval(this.monitor);if(this.slow)this.setDelay(false);
      const peer=this.peer;this.peer=this.link=null;peer?.destroy();
      this.removed.clear();this.canCheck=this.checkScore=false;this.peers.clear();this.resetResult();this.game=0;this.canVoteNext=true;this.crowdHits=false;this.fighterTilts=false;this.fighterAerials=this.fighterSmashes=this.shoulderContact=this.fighterFootwork=this.rimSetup=this.edgeHops=this.fighterLedges=this.chargedOpeners=this.defenseKits=this.grappleKits=this.groundCombat=false;this.combatRevision=1;this.canTeams=false;this.canWharf=false;this.canGarden=false;this.teamPartner=0;this.teamRevision=0;this.canClock=false;this.minutes=7;this.canStocks=false;this.canTimeBattle=false;this.stocks=3;this.seats=[];this.deadline=0;this.code='';this.id=0;this.round=null;
    }
    open(mode,code='',pool=0,attempt=0,quick=mode==='quick',returnId=null){
      this.close();
      if(!attempt)this.hostAnswered=false;
      if(mode==='join'&&!validCode(code)){this.status('Enter the six letters or digits from the invite.');return;}
      const hosting=mode!=='join';
      this.host=hosting;this.phase='connecting';this.pool=pool;this.quick=quick;
      // A Quickplay slot is a reusable address. This ID lasts for one room.
      this.roomId=hosting?crypto.randomUUID():returnId;
      if(quick){
        if((mode==='quick' && !pool && !attempt) || !this.searchUntil)this.searchUntil=Date.now()+15000;
        const left=this.searchUntil-Date.now();
        if(left<=0)return this.fail(quickTimeout);
        this.searchLimit=setTimeout(()=>this.fail(quickTimeout),left);
      }
      this.code=mode==='quick'?quickCodes[pool]:code||randomCode();
      this.status(quick?'Quickplay · Checking room '+(pool+1)+' of '+quickCodes.length+'…':
        (hosting?'Opening the room…':'Joining '+this.code+'…')+(attempt?' Attempt '+(attempt+1)+' of 3.':''));
      const connect=options=>this.openPeer(mode,pool,attempt,quick,hosting,options);
      if(window.DogOnline.preparePeer)window.DogOnline.preparePeer(this,connect);
      else connect({secure:true});
    }
    openPeer(mode,pool,attempt,quick,hosting,options){
      let peer;
      try{peer=this.peer=this.makePeer(prefix+(hosting?this.code:'guest-'+crypto.randomUUID()),options);}
      catch{this.fail('Could not open the room connection. Try again.');return;}
      const current=()=>this.peer===peer;
      const retry=()=>{if(!current())return;
        if(quick&&!hosting){
          // A busy or unreachable host must not monopolize the search.
          if(pool+1<quickCodes.length)this.open('quick','',pool+1);
          else this.fail(quickTimeout);
        }
        else if(attempt<2){this.open(mode,this.code,pool,attempt+1,quick,this.roomId);}
        else if(this.roomId && !hosting)this.fail('Could not return to the original room. Ask the host for a fresh invite.');
        else if(this.hostAnswered)this.fail(window.DogOnline.pathFailed);
        else{const missing=this.code;this.fail('Could not reach the host. Check that their room is still open, then join again.');
          if(!hosting&&!quickCodes.includes(missing))this.events.unavailable?.(missing);}};
      this.wait=setTimeout(retry,quick?5500:7200);
      peer.on('open',()=>{
        if(!current())return;
        clearTimeout(this.signal);this.signalDelay=1000;
        if(hosting)this.setInvitesPaused(false);
        if(this.phase!=='connecting')return;
        if(hosting){this.clearWait();clearTimeout(this.searchLimit);this.phase='lobby';this.seats=[{...this.person,id:0,ready:false}];this.publish();}
        else try{this.dial(peer,retry);}catch{retry();return;}
        this.monitor=setInterval(()=>{
          if(!current())return;
          this.checkProgress();
          const links=hosting?[...this.peers.values()]:[this.link];
          for(const link of links){if(!link?.open)continue;
            if(Date.now()-(link.heard||Date.now())>(this.canReturn && this.round!=null?10000:30000)){link.close();continue;}
            if(hosting && this.phase==='lobby')this.probe(link);else this.send(link,['pulse']);}
        },4000);
      });
      peer.on('connection',c=>{
        if(!current()||!hosting){c.close();return;}
        c=window.DogOnline.acceptRoom(peer,c);
        const ttl=setTimeout(()=>{if(![...this.peers.values()].includes(c))c.close();},8500);
        c.on('data',m=>{
          if(!current()||!Array.isArray(m))return;
          let id=[...this.peers].find(([,link])=>link===c)?.[0];
          c.heard=Date.now();
          if(m[0]==='pulse')return;
          if(id===undefined){
            if(m[0]==='check-room'){this.send(c,['room-id',this.roomId]);return;}
            if(m[0]!=='hello')return;
            const p=identity(m[1]);
            if(m[3]!==rulesVersion){this.send(c,['busy','Game versions differ. Reload the game on both devices']);return;}
            if(typeof m[2]!=='string'||!/^[a-f\d-]{36}$/i.test(m[2]))return;
            if(this.removed.has(m[2])){this.send(c,['removed']);return;}
            // A retry from the same tab can replace its own half-open seat.
            const stale=[...this.peers].find(([,link])=>link!==c && link.ticket===m[2]);
            const restoring=stale && this.canReturn && this.round!=null && m[19]===returnFeature && m[20]===this.round && (this.stocks!=='time' || m[21]===timeRules) && (!this.fighterLedges || m[22]===ledgeRules) && (!this.chargedOpeners || m[23]===chargedOpenerRules) && (!this.groundCombat || m[24]===groundCombatRules) && (!this.canCheck || m[25]===stateRule) && (!this.grappleKits || m[26]===grappleRule) && (!this.checkScore || m[27]===scoreRule) && (!this.defenseKits || m[28]===defenseRule);
            // Older guests can attempt a return without checking the room.
            // Never turn an expired round into a new admission.
            if(m[19]===returnFeature && m[20]!=null && !restoring){
              this.send(c,['busy','Round closed']);return;
            }
            if(stale && this.phase==='lobby'){this.peers.delete(stale[0]);this.seats=this.seats.filter(s=>s.id!==stale[0]);stale[1].close();}
            if(!p || !restoring && (this.phase!=='lobby' || this.seats.length>=4)){
              this.send(c,['busy',this.phase==='fight'?'Match in progress':this.phase==='results'?'Players are choosing a rematch':'Room full']);return;
            }
            clearTimeout(ttl);id=restoring?stale[0]:[1,2,3].find(i=>!this.seats.some(s=>s.id===i));this.peers.set(id,c);
            c.ticket=m[2];c.scorecardStages=m[4]===scorecardStages;c.crowdHits=m[5]===crowdRules;c.teamStock=m[6]===teamRules;c.stockClock=m[7]===clockRules;c.wharf=m[8]===wharfStage;c.fighterTilts=m[9]===tiltRules;c.garden=m[10]===gardenStage;c.modernCombat=m[11]===combatRules;c.stockChoice=m[12]===stockRules;c.fighterAerials=m[13]===aerialRules;c.fighterSmashes=m[14]===smashRules;c.shoulderContact=m[15]===shoulderRules;c.fighterFootwork=m[16]===footworkRules;c.rimSetup=m[17]===rimRules;c.edgeHops=m[18]===edgeHopRules;c.canReturn=m[19]===returnFeature;c.timeBattle=m[21]===timeRules;c.fighterLedges=m[22]===ledgeRules;
            c.canCheck=m[25]===stateRule;c.grappleKits=m[26]===grappleRule;c.checkScore=m[27]===scoreRule;c.defenseKits=m[28]===defenseRule;
            c.chargedOpeners=m[23]===chargedOpenerRules;c.groundCombat=m[24]===groundCombatRules;
            if(restoring){
              stale[1].close();this.reserve(id);
              this.replayTo(c,id);this.send(c,['resume-ok',this.round,!!this.invitesPaused]);return;
            }
            this.resetReady();this.seats.push({...p,id,ready:false});this.seats.sort((a,b)=>a.id-b.id);
            this.send(c,['welcome',id,rulesVersion,this.roomId]);this.publish();
            for(const delay of [80,700])setTimeout(()=>{
              if(current() && this.phase==='lobby' && this.peers.get(id)===c && c.open)this.probe(c);
            },delay);
            return;
          }
          if(m[0]==='echo'){this.measure(c,m[1]);return;}
          this.message(id,m);
        });
        const gone=()=>{clearTimeout(ttl);if(!current())return;
          const id=[...this.peers].find(([,link])=>link===c)?.[0];if(id===undefined)return;
          if(this.canReturn && this.round!=null){
            if(!this.reservations.has(id)){this.reserve(id);if(c.open)c.close();}
            return;
          }
          this.peers.delete(id);this.seats=this.seats.filter(s=>s.id!==id);
          if(this.phase==='fight' || this.phase==='results')this.back('A player left. The room is still open.');
          else{this.resetReady();this.publish();}
        };
        c.on('close',gone);c.on('error',gone);
      });
      peer.on('error',e=>{
        if(!current())return;
        // Losing the directory slot cannot turn the current host into a
        // guest of a different room. PeerJS disconnects and retries below.
        if(e.type==='unavailable-id' && this.phase!=='connecting')return;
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
    setInvitesPaused(paused){
      if(this.invitesPaused===paused)return;
      this.invitesPaused=paused;
      if(this.host){
        this.checkVacancy();
        this.broadcast(['invites',paused]);
      }
      this.events.invites?.(paused);
    }
    checkVacancy(){
      // Established links can keep playing without the directory. Only an
      // empty room needs a deadline, even if the host keeps changing rules.
      if(!this.host || !this.invitesPaused || this.phase!=='lobby' || this.peers.size){
        clearTimeout(this.inviteLimit);this.inviteLimit=null;return;
      }
      if(this.inviteLimit!=null)return;
      const peer=this.peer;
      this.inviteLimit=setTimeout(()=>{
        this.inviteLimit=null;
        if(this.peer===peer && this.invitesPaused && this.phase==='lobby' && !this.peers.size)
          this.fail('Matchmaking is offline. Check your connection and open a new room.');
      },returnWindow);
    }
    reconnect(peer){
      if(this.host && this.phase!=='connecting' && (peer.disconnected || peer.open===false))this.setInvitesPaused(true);
      clearTimeout(this.signal);
      this.signal=setTimeout(()=>{
        if(this.peer!==peer||peer.destroyed||!peer.disconnected)return;
        this.signalDelay=Math.min(4000,this.signalDelay*2);
        try{peer.reconnect();}catch{}
        if(this.peer===peer && peer.disconnected)this.reconnect(peer);
      },this.signalDelay);
    }
    fail(message){this.close();this.status(message);this.events.lobby(this);}
    dial(peer,retry,restoring=false){
      const c=window.DogOnline.dialRoom(peer,prefix+this.code,{reliable:true,serialization:'json'},restoring);
      this.link=c;
      if(!restoring)c.on('relay-attempt',()=>{
        if(this.peer===peer && this.link===c && this.phase==='connecting')this.status('Room found. Trying the relay…');
      });
      if(!restoring&&!this.quick)window.DogOnline.watchAnswer(c,()=>{
        if(this.peer!==peer || this.link!==c || this.phase!=='connecting')return;
        this.hostAnswered=true;
        this.status('Room found. Connecting to the host…');
      });
      // On automatic returns, check the room before sending a player name,
      // seat ticket or previous round to whoever now owns the code.
      let checking=!!this.roomId;
      const hello=()=>{this.send(c,['hello',this.person,this.ticket,rulesVersion,scorecardStages,crowdRules,teamRules,clockRules,wharfStage,tiltRules,gardenStage,combatRules,stockRules,aerialRules,smashRules,shoulderRules,footworkRules,rimRules,edgeHopRules,returnFeature,restoring?this.round:null,timeRules,ledgeRules,chargedOpenerRules,groundCombatRules,stateRule,grappleRule,scoreRule,defenseRule]);};
      c.on('open',()=>{
        if(this.peer!==peer || this.link!==c)return;
        c.heard=Date.now();
        if(checking)this.send(c,['check-room']);else hello();
      });
      c.on('data',m=>{
        if(this.peer!==peer||this.link!==c||!Array.isArray(m))return;
        c.heard=Date.now();
        if(checking){
          if(m[0]!=='room-id')return;
          if(m[1]!==this.roomId){c.close();return;}
          checking=false;hello();return;
        }
        switch(m[0]){
          case 'pulse':
            if(this.phase==='lobby' && Number.isSafeInteger(m[1]))this.send(c,['echo',m[1]]);
            break;
          case 'invites':
            if(typeof m[1]==='boolean')this.setInvitesPaused(m[1]);
            break;
          case 'delay':
            if(this.phase==='lobby' && typeof m[1]==='boolean')this.setDelay(m[1]);
            break;
          case 'link-wait':
            if(this.canReturn && this.round!=null && m[1]===this.round && Number.isInteger(m[2]) && m[2]>=0 && !(m[2]&~this.playerMask())){
              // The host ignores new votes while a seat is held. A request may have
              // crossed this notice in transit. Keep confirmed choices but free the
              // local buttons so the player can vote after the scorecard resumes.
              if(m[2]){this.sendingVote=false;this.pendingRematch=null;}
              const remaining=Number.isFinite(m[3])?Math.max(0,Math.min(returnWindow,m[3])):returnWindow;
              this.returnUntil=m[2]?Date.now()+remaining:0;
              this.waitingMask=m[2];this.notifyReturn();
            }
            break;
          case 'resume-ok':
            if(restoring && this.rejoining && this.round!=null && m[1]===this.round){
              this.setInvitesPaused(m[2]===true);
              clearTimeout(this.redial);clearTimeout(this.returnLimit);this.rejoining=false;
              this.waitingMask|=1<<this.id;
              this.replayTo(c);this.send(c,['link-ready',this.round]);
              if(this.localFinish!==null)this.send(c,this.finishMessage());
              this.sendingVote=false;this.pendingRematch=null;this.notifyReturn();
            }
            break;
          case 'removed':this.fail('The host removed your seat. Choose another room.');break;
          case 'room-closed':
            if((this.phase==='lobby' && m[1]===null) ||
               (this.canReturn && this.round!=null && m[1]===this.round))this.fail('The host closed the room.');
            break;
          case 'busy':
            if(restoring){this.fail('This fight is no longer open. Join '+this.code+' again.');break;}
            if(this.quick && this.pool<quickCodes.length-1)this.open('quick','',this.pool+1);
            else if(this.quick)this.fail('All '+quickCodes.length+' Quickplay rooms are busy. Create a room to play by invite.');
            else if(typeof m[1]==='string' && m[1].startsWith('Game versions differ'))
              this.fail('Game versions differ. Reload the game on both devices, then rejoin.');
            else if(['Room full','Match in progress','Players are choosing a rematch'].includes(m[1]))this.fail(m[1]+'. Try another room.');
            else this.fail('Room unavailable. Try another room.');
            break;
          case 'welcome':
            if(restoring || this.phase!=='connecting')return;
            if(m[2]!==rulesVersion){
              if(this.quick&&this.pool<quickCodes.length-1)this.open('quick','',this.pool+1);
              else this.fail('Game versions differ. Reload the game on both devices, then rejoin.');
              break;
            }
            this.roomId=typeof m[3]==='string' && /^[a-f\d-]{36}$/i.test(m[3])?m[3]:null;
            this.clearWait();clearTimeout(this.searchLimit);this.id=m[1];this.phase='lobby';break;
          case 'lobby':
            if(!this.validSeats(m[1])||!stageIdsForPlayers(m[1].length,m[9]===wharfStage,m[10]===gardenStage).includes(m[2]))return;
            this.resetReturn();this.resetResult();this.round=null;this.phase='lobby';this.seats=m[1];this.stage=m[2];this.deadline=m[3]?Date.now()+Math.max(0,Math.min(10000,m[3])):0;
            this.canWharf=m[9]===wharfStage;this.canGarden=m[10]===gardenStage;this.canVoteNext=m[5]===scorecardStages;
            this.canTeams=this.seats.length===4 && validPartner(m[6]) && Number.isSafeInteger(m[7]) && m[7]>=0;
            this.canClock=validMinutes(m[8]) && Number.isSafeInteger(m[7]) && m[7]>=0;
            this.minutes=this.canClock?m[8]:0;
            this.canTimeBattle=this.canClock && m[12]===timeRules;
            this.canStocks=(stockCounts.includes(m[11]) || this.canTimeBattle && this.minutes>0 && m[11]==='time') && Number.isSafeInteger(m[7]) && m[7]>=0;
            this.stocks=this.canStocks?m[11]:3;
            this.teamPartner=this.canTeams?m[6]:0;this.teamRevision=this.canTeams || this.canClock || this.canStocks?m[7]:0;
            this.setInvitesPaused(m[14]===true);this.setDelay(m[13]===true);this.events.lobby(this,m[4]);break;
          case 'start':if(this.phase==='lobby' && this.validSeats(m[1]) && m[1].length>=2 &&
            stageIdsForPlayers(m[1].length,this.canWharf,this.canGarden).includes(m[2]) && Number.isSafeInteger(m[3])){
              if(this.canStocks && m[10]!==this.stocks)return;
              if(m[10]==='time' && (!this.canTimeBattle || this.stocks!=='time' || !m[7] || m[7]!==this.minutes))return;
              this.minutes=this.canClock && validMinutes(m[7])?m[7]:0;
              this.teamPartner=this.canTeams && m[1].length===4 && validPartner(m[6])?m[6]:0;
              this.canCheck=m[21]===stateRule;this.grappleKits=m[22]===grappleRule;this.checkScore=this.canCheck && m[23]===scoreRule;this.defenseKits=m[24]===defenseRule;
              this.fighterAerials=m[11]===aerialRules;this.fighterSmashes=m[12]===smashRules;this.shoulderContact=m[13]===shoulderRules;this.fighterFootwork=m[14]===footworkRules;this.rimSetup=m[15]===rimRules;this.edgeHops=m[16]===edgeHopRules;this.fighterLedges=m[18]===ledgeRules;this.chargedOpeners=m[19]===chargedOpenerRules;this.groundCombat=m[20]===groundCombatRules;this.canReturn=m[17]===returnFeature;this.combatRevision=m[9]===combatRules?2:1;this.fighterTilts=m[8]===tiltRules;this.crowdHits=m[5]===crowdRules;this.canVoteNext=m[4]===scorecardStages;this.begin(m[1],m[2],m[3]);
            }break;
          case 'results':{
            const mask=m[2];
            if((this.phase!=='fight' && this.phase!=='results') || this.localFinish===null || m[1]!==this.round ||
              !Number.isInteger(mask) || mask<0 || mask>15 || (mask & ~this.playerMask()))break;
            const votes=this.canVoteNext?m[3]:this.nextVotes,revision=this.canVoteNext?m[4]:0,pool=this.stagePool();
            if(!Array.isArray(votes) || votes.length!==4 || !votes.every((v,i)=>v===null || ((this.playerMask() & (1<<i)) && validVote(v,pool))) ||
              !Number.isSafeInteger(revision) || revision<this.voteRevision)return;
            if(revision!==this.voteRevision)this.pendingRematch=null;
            if(m[5]===this.id)this.sendingVote=false;
            this.nextVotes=votes;this.voteRevision=revision;
            this.reading?.agreed();
            this.phase='results';this.rematchMask=mask;
            if(this.pendingRematch===!!(mask & (1<<this.id)))this.pendingRematch=null;
            this.events.results?.();break;
          }
          case 'runback':{
            const stage=this.canVoteNext?m[3]:this.stage;
            if(this.phase==='results' && m[1]===this.round && Number.isInteger(m[2]) &&
              m[2]>=0 && m[2]<=0xffffffff && m[2]!==this.round && this.stagePool().includes(stage))this.begin(this.seats,stage,m[2]);
            break;
          }
          case 'frame':if(this.phase==='fight' && m[1]===this.round)this.events.input(m[2],m[3],m[4]);break;
        }
      });
      const lost=()=>{if(this.peer!==peer || this.link!==c)return;
        if(this.canReturn && this.round!=null){this.returnToHost(peer);return;}
        if(this.phase==='connecting'){this.clearWait();this.retryTimer=setTimeout(retry,600);}
        else if(this.phase==='lobby'){
          this.open('join',this.code,this.pool,0,false,this.roomId);
        }else this.fail('Lost contact with the host. Rejoin using the same code.');};
      c.on('close',lost);c.on('error',lost);
    }
    validSeats(list){return Array.isArray(list)&&list.length>=1&&list.length<=4&&list.every(s=>identity(s)&&Number.isInteger(s.id)&&s.id>=0&&s.id<4)&&new Set(list.map(s=>s.id)).size===list.length;}
    message(id,m){
      const seat=this.seats.find(s=>s.id===id);
      if(!seat)return;
      if(m[1]===this.round && (this.phase==='fight' || this.phase==='results')){
        if(this.canReturn && m[0]==='depart'){this.dropSeats('A player left. The room is still open.',id);return;}
        if(this.canReturn && m[0]==='link-ready' && this.reservations.has(id)){
          clearTimeout(this.reservations.get(id));this.reservations.delete(id);this.returnDeadlines.delete(id);this.waitingMask&=~(1<<id);
          this.shareWait();
          if(this.phase==='results')this.publishResult();else this.checkFinish();
          return;
        }
        if(this.holding && ['select','next-vote','rematch'].includes(m[0]))return;
        if(this.phase==='fight' && m[0]==='state' && this.canCheck){
          const [, ,frame,stamp]=m;
          if(!Number.isSafeInteger(frame) || frame<=0 || frame%120 || !Number.isInteger(stamp) || stamp<0 || stamp>0xffffffff)return;
          const row=this.stateReports.get(frame) || new Map();
          row.set(id,stamp);this.stateReports.set(frame,row);
          if(new Set(row.values()).size>1){this.back('The fight went out of sync. No result saved. Ready up to retry.');return;}
          if(row.size===this.seats.length)this.stateReports.delete(frame);
          if(this.stateReports.size>4)this.stateReports.delete(this.stateReports.keys().next().value);
          return;
        }
        if(m[0]==='finish' && this.phase==='fight'){
          if(!this.finishes.has(id) && Number.isInteger(m[2]) && m[2]>=-1 && m[2]<this.seats.length){
            this.finishAt??=Date.now();
            if(this.canCheck && (!Number.isInteger(m[3]) || m[3]<0 || m[3]>0xffffffff))return;
            this.finishes.set(id,this.canCheck?m[2]+'/'+m[3]:m[2]);this.checkFinish();
          }
          return;
        }
        if(m[0]==='select' && this.finishes.has(id)){
          this.returnSeat=id;this.checkFinish();return;
        }
        if(m[0]==='next-vote' && this.phase==='results' && this.canVoteNext){
          if(!validVote(m[2],this.stagePool()) || (this.rematchMask & (1<<id)))return;
          const before=this.nextLeaders();
          this.nextVotes[id]=m[2];
          const after=this.nextLeaders();
          if(after.length!==before.length || after.some(stage=>!before.includes(stage))){
            this.voteRevision++;this.rematchMask=0;
          }
          this.publishResult(id);return;
        }
        if(m[0]==='rematch' && this.phase==='results' && typeof m[2]==='boolean' && (!this.canVoteNext || m[3]===this.voteRevision)){
          const bit=1<<id,mask=m[2]?this.rematchMask|bit:this.rematchMask&~bit;
          if(mask===this.rematchMask)return;
          this.rematchMask=mask;
          if(mask===this.playerMask()){
            const draw=crypto.getRandomValues(new Uint32Array(1))[0],seed=draw===this.round?(draw+1)>>>0:draw;
            const stage=resolveStage(this.nextBallotSeats(),window.DogFight.seededRandom(seed),this.stage,this.stagePool());
            this.broadcast(['runback',this.round,seed,stage]);this.begin(this.seats,stage,seed);
          }else this.publishResult();
          return;
        }
      }
      if(this.phase==='fight'){
        if(m[0]!=='frame'||m[1]!==this.round||!Number.isSafeInteger(m[2])||!validInput(m[3],true))return;
        const index=this.seats.indexOf(seat);
        if(!this.events.input(index,m[2],m[3]))return;
        this.remember(index,m[2],m[3]);
        for(const [other,c] of this.peers)if(other!==id)this.send(c,['frame',this.round,index,m[2],m[3]]);
        return;
      }
      if(this.phase!=='lobby')return;
      if(m[0]==='vote'){
        const id=m[1];
        if(seat.ready || seat.vote===id || !validVote(id,this.stagePool()))return;
        seat.vote=id;this.publish();
      }else if(m[0]==='pick' && identity(m[1])){
        const next=identity(m[1]);
        if(next.dog===seat.dog&&next.name===seat.name)return;
        Object.assign(seat,next);this.resetReady();this.publish();
      }else if(m[0]==='ready' && this.seats.length>=2 && typeof m[1]==='boolean'){
        if(m[1] && (this.canTeams || this.canClock || this.canStocks || m.length>2) && m[2]!==this.teamRevision)return;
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
    stagePool(){return stageIdsForPlayers(this.seats.length,this.canWharf,this.canGarden);}
    playerMask(){return this.seats.reduce((mask,s)=>mask|(1<<s.id),0);}
    removeGuest(id){
      if(!this.host || this.phase!=='lobby' || id===0 || !this.peers.has(id))return;
      const link=this.peers.get(id);
      if(link.ticket)this.removed.add(link.ticket);
      this.peers.delete(id);this.seats=this.seats.filter(s=>s.id!==id);
      this.send(link,['removed']);setTimeout(()=>link.close(),2000);
      this.resetReady();this.publish('Seat opened. Ready up to play.');
    }
    checkProgress(){
      if(this.phase!=='fight' || this.holding || !this.events.confirmed)return;
      const now=Date.now(),frame=this.events.confirmed();
      if(frame!==this.lastFrame){this.lastFrame=frame;this.progressAt=now;}
      if(!this.host){
        if(now-this.progressAt>=24000)this.fail('The host stopped responding. Rejoin by code or choose a new room.');
        return;
      }
      if(this.finishAt!==null && now-this.finishAt>=16000)this.back('Could not confirm the finish. No result saved. Ready up to retry.');
      else if(now-this.progressAt>=16000)this.back('Fight inputs stopped. No result saved. Ready up to retry.');
    }
    reportState(frame,stamp){
      if(this.phase!=='fight'||!this.canCheck)return;
      const msg=['state',this.round,frame,stamp];
      if(this.host)this.message(this.id,msg);else this.send(this.link,msg);
    }
    finishMessage(){
      const msg=['finish',this.round,this.localFinish];
      if(this.canCheck)msg.push(this.finishStamp);
      return msg;
    }
    reportFinish(end,stamp){
      if(this.phase!=='fight' || this.localFinish!==null)return;
      this.localFinish=end;this.finishStamp=stamp;
      const msg=this.finishMessage();
      if(this.host)this.message(this.id,msg);else this.send(this.link,msg);
    }
    checkFinish(){
      // A guest can reach the confirmed KO before the host receives its last input packet.
      if(this.holding || !this.finishes.has(0))return;
      if(this.returnSeat!==null){
        const index=this.seats.findIndex(s=>s.id===this.returnSeat);
        this.back((this.seats[index].name || 'P'+(index+1))+' returned to fighter select.');return;
      }
      if(this.finishes.size!==this.seats.length)return;
      if(new Set(this.finishes.values()).size!==1){this.back('The round results differed. Choose fighters for a fresh match.');return;}
      this.reading?.agreed();
      this.phase='results';this.publishResult();
    }
    nextBallotSeats(){return this.seats.map(s=>({...s,vote:this.nextVotes[s.id]}));}
    nextLeaders(){
      const {leaders}=ballot(this.nextBallotSeats(),this.stagePool());return leaders.length?leaders:[this.stage];
    }
    voteNext(id){
      if(this.holding || !this.canVoteNext || this.phase!=='results' || this.sendingVote || this.pendingRematch!==null ||
        (this.rematchMask & (1<<this.id)) || !validVote(id,this.stagePool()))return;
      const msg=['next-vote',this.round,id];
      if(this.host)this.message(this.id,msg);
      else{this.sendingVote=true;this.send(this.link,msg);this.events.results?.();}
    }
    publishResult(ack=null){
      this.broadcast(['results',this.round,this.rematchMask,[...this.nextVotes],this.voteRevision,ack]);
      this.events.results?.();
    }
    toggleRematch(){
      if(this.holding || this.phase!=='results' || this.pendingRematch!==null || this.sendingVote)return;
      const choice=!(this.rematchMask & (1<<this.id)),msg=['rematch',this.round,choice];
      if(this.canVoteNext)msg.push(this.voteRevision);
      if(this.host)this.message(this.id,msg);
      else{this.pendingRematch=choice;this.send(this.link,msg);this.events.results?.();}
    }
    fighterSelect(){
      if(this.holding || this.localFinish===null || (this.phase!=='fight' && this.phase!=='results'))return;
      const msg=['select',this.round];
      if(this.host)this.message(this.id,msg);else this.send(this.link,msg);
    }
    resetReady(){clearTimeout(this.clock);this.deadline=0;for(const s of this.seats)s.ready=false;}
    publish(note=''){
      this.checkVacancy();
      this.updateDelay();
      this.canWharf=[...this.peers.values()].every(c=>c.wharf);
      this.canGarden=[...this.peers.values()].every(c=>c.garden);
      const pool=this.stagePool();
      for(const s of this.seats)if(!validVote(s.vote,pool))s.vote=null;
      if(!pool.includes(this.stage))this.stage=pool[0];
      const canTeams=this.seats.length===4 && this.peers.size===3 && [...this.peers.values()].every(c=>c.teamStock);
      const canClock=this.peers.size===this.seats.length-1 && [...this.peers.values()].every(c=>c.stockClock);
      const canStocks=this.peers.size===this.seats.length-1 && [...this.peers.values()].every(c=>c.stockChoice);
      const canTimeBattle=canClock && canStocks && [...this.peers.values()].every(c=>c.timeBattle);
      if(this.stocks==='time' && !canTimeBattle){this.stocks=3;this.teamRevision++;this.resetReady();note='Stock match · Ready up to start.';}
      this.canTimeBattle=canTimeBattle;
      if(this.canTeams && !canTeams || this.canClock && !canClock || this.canStocks && !canStocks)this.teamRevision++;
      this.canStocks=canStocks;
      if(!canStocks)this.stocks=3;
      this.canClock=canClock;
      this.canTeams=canTeams;
      if(!canTeams)this.teamPartner=0;
      this.canVoteNext=[...this.peers.values()].every(c=>c.scorecardStages);
      this.broadcast(['lobby',this.seats,this.stage,this.deadline?Math.max(1,this.deadline-Date.now()):0,note,
        this.canVoteNext?scorecardStages:null,this.canTeams?this.teamPartner:null,this.teamRevision,this.canClock?this.minutes:null,this.canWharf?wharfStage:null,this.canGarden?gardenStage:null,this.canStocks?this.stocks:null,this.canTimeBattle?timeRules:null,!!this.slow,!!this.invitesPaused]);
      this.events.lobby(this,note);
    }
    setTeams(partner){
      if(!this.host || this.phase!=='lobby' || !this.canTeams || !validPartner(partner) || partner===this.teamPartner)return;
      this.teamPartner=partner;this.changeRules('Format changed. Ready up to start.');
    }
    setStocks(stocks){
      if(!this.host || this.phase!=='lobby' || !this.canStocks || !(stockCounts.includes(stocks) || stocks==='time' && this.canTimeBattle) || stocks===this.stocks)return;
      this.stocks=stocks;
      if(stocks==='time' && !this.minutes)this.minutes=3;
      this.changeRules(stocks==='time'?'Time Battle · Ready up to start.':'Stocks changed. Ready up to start.');
    }
    setMinutes(minutes){
      if(!this.host || this.phase!=='lobby' || !this.canClock || !validMinutes(minutes) || !minutes && this.stocks==='time' || minutes===this.minutes)return;
      this.minutes=minutes;this.changeRules('Time limit changed. Ready up to start.');
    }
    changeRules(note){
      this.teamRevision++;this.resetReady();this.publish(note);
    }
    pick(p){this.person=identity(p)||this.person;
      if(this.phase==='lobby'){if(this.host)this.message(0,['pick',this.person]);else this.send(this.link,['pick',this.person]);}}
    voteStage(id){
      if(this.phase!=='lobby')return;
      if(this.host)this.message(0,['vote',id]);else this.send(this.link,['vote',id]);
    }
    ready(){const seat=this.seats.find(s=>s.id===this.id);if(!seat)return;
      const msg=['ready',!seat.ready];if(this.canTeams || this.canClock || this.canStocks)msg.push(this.teamRevision);
      if(this.host)this.message(0,msg);else this.send(this.link,msg);}
    start(){if(!this.host||this.phase!=='lobby'||this.seats.length<2||!this.seats[0].ready)return;
      const seed=crypto.getRandomValues(new Uint32Array(1))[0];
      this.stage=resolveStage(this.seats,window.DogFight.seededRandom(seed),undefined,this.stagePool());
      this.crowdHits=[...this.peers.values()].every(c=>c.crowdHits);
      this.fighterTilts=[...this.peers.values()].every(c=>c.fighterTilts);
      this.fighterAerials=[...this.peers.values()].every(c=>c.fighterAerials);
      this.fighterSmashes=[...this.peers.values()].every(c=>c.fighterSmashes);
      this.rimSetup=[...this.peers.values()].every(c=>c.rimSetup);
      this.edgeHops=[...this.peers.values()].every(c=>c.edgeHops);
      this.fighterLedges=[...this.peers.values()].every(c=>c.fighterLedges);
      this.chargedOpeners=[...this.peers.values()].every(c=>c.chargedOpeners);
      this.groundCombat=[...this.peers.values()].every(c=>c.groundCombat);
      this.grappleKits=[...this.peers.values()].every(c=>c.grappleKits);
      this.defenseKits=[...this.peers.values()].every(c=>c.defenseKits);
      this.canCheck=this.peers.size>0 && [...this.peers.values()].every(c=>c.canCheck);
      this.checkScore=this.canCheck && [...this.peers.values()].every(c=>c.checkScore);
      this.canReturn=[...this.peers.values()].every(c=>c.canReturn);
      this.fighterFootwork=[...this.peers.values()].every(c=>c.fighterFootwork);
      this.shoulderContact=[...this.peers.values()].every(c=>c.shoulderContact);
      this.combatRevision=[...this.peers.values()].every(c=>c.modernCombat)?2:1;
      this.broadcast(['start',this.seats,this.stage,seed,this.canVoteNext?scorecardStages:null,this.crowdHits?crowdRules:null,this.teamPartner,this.canClock?this.minutes:null,this.fighterTilts?tiltRules:null,this.combatRevision===2?combatRules:null,this.canStocks?this.stocks:null,this.fighterAerials?aerialRules:null,this.fighterSmashes?smashRules:null,this.shoulderContact?shoulderRules:null,this.fighterFootwork?footworkRules:null,this.rimSetup?rimRules:null,this.edgeHops?edgeHopRules:null,this.canReturn?returnFeature:null,this.fighterLedges?ledgeRules:null,this.chargedOpeners?chargedOpenerRules:null,this.groundCombat?groundCombatRules:null,this.canCheck?stateRule:null,this.grappleKits?grappleRule:null,this.checkScore?scoreRule:null,this.defenseKits?defenseRule:null]);this.begin(this.seats,this.stage,seed);}
    begin(seats,stage,seed){
      clearTimeout(this.clock);this.deadline=0;this.game=this.phase==='results'?this.game+1:1;
      this.resetReturn();if(this.canReturn)this.recent=seats.map(()=>[]);
      this.resetResult();this.seats=seats;this.stage=stage;this.phase='fight';this.round=seed;
      this.reading=window.df3TrackRound?.(seats.length,this.host,this.game>1);
      this.events.start(seats,stage,seed,seats.findIndex(s=>s.id===this.id));
    }
    frame(n,v){if(this.phase!=='fight')return;
      if(this.recent)this.remember(this.seats.findIndex(s=>s.id===this.id),n,v);
      if(this.host)this.broadcast(['frame',this.round,0,n,v]);else this.send(this.link,['frame',this.round,n,v]);}
    back(note=''){if(!this.host)return;this.resetReturn();this.resetResult();this.phase='lobby';this.round=null;for(const s of this.seats)s.vote=null;this.resetReady();this.publish(note);}
  }
  Object.assign(window.DogPack,{PackRoom,ballot,resolveStage,duelDraw});
})();
