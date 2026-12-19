(() => {
  'use strict';
  const {Battle, fighters, specials, moves, smashes, newFighter, seededRandom, idleInput, clamp, perchDropInput} = window.DogFight;
  const roster=Object.fromEntries(Object.entries(fighters).map(([id,d])=>[id,{
    base:d.base||id,name:d.name,breed:d.breed,style:d.style,tip:d.tip,color:d.color
  }]));
  function platform(x1,x2,y,thin=true){return {x1,x2,y,thin};}
  function arena(id,name,description,length,terrain,marks,sky,far,steel,trim){
    const walls=terrain.flatMap((p,index)=>p.thin?[]:[
      {index,x:p.x1,left:true,top:p.y,bottom:p.y+56},{index,x:p.x2,left:false,top:p.y,bottom:p.y+56}
    ]);
    const spawns=marks.map(x=>({x,ground:terrain.findIndex(p=>!p.thin && x>=p.x1 && x<=p.x2)}));
    return {id,name,description,length,terrain,spawns,returnToSpawn:true,walls,sky,far,steel,trim};
  }
  const stages={
    viaduct:arena('viaduct','Lantern Viaduct','Race the length of the stone bridge. Two lantern baskets hang below its outer edges.',1610,
      [platform(160,1450,490,false),platform(72,148,551),platform(1462,1538,551)],
      [615,995,350,1260],'#253951','#3d5365','#365257','#f8ba64'),
    foundry:arena('foundry','Lowbell Foundry','Cross the hot grate between two roofs, or drop to the inspection cage inside the furnace shaft.',1610,
      [platform(165,734,492,false),platform(876,1445,472,false),platform(702,917,378),platform(245,448,366),platform(746,816,568)],
      [612,1000,345,1265],'#372d47','#5c4052','#754c48','#ffad68'),
    signal:arena('signal','Signal Crossing','Ride the opposing lifts and contest the narrow signal tower above the short rail deck.',1650,
      [platform(325,1325,496,false),platform(410,686,375),platform(964,1240,375),platform(690,960,258)],
      [660,990,425,1225],'#36475d','#536d74','#454d5b','#efbb66'),
    wharf:arena('wharf','Saltwind Wharf','Cross the open channel aboard the high mail boat or the low cargo scow. The boats pass in the middle.',1680,
      [platform(155,585,480,false),platform(1095,1525,480,false),platform(580,780,430),platform(912,1088,533)],
      [490,1190,280,1400],'#b9d1b7','#649992','#805948','#ffe2a4'),
    garden:arena('garden','Thistle Steps','Fight uphill through three walled gardens. The potting benches give you a second way over each gap.',1620,
      [platform(135,502,370,false),platform(584,1030,449,false),platform(1112,1485,528,false),
        platform(461,613,322),platform(990,1144,401)],
      [683,932,326,1302],'#b9cbd3','#9199a2','#775c66','#ffe1a1')
  };
  const signalTravel=89;
  stages.signal.returnCeilings=stages.signal.terrain.map((p,i)=>i===1 || i===2?p.y-signalTravel:null);
  const duels=Object.fromEntries(Object.entries(window.DogFight.arenas).map(([id,stage])=>[id,{...stage,id}]));
  const stageCatalog={...stages,...duels};
  function stageIdsForPlayers(count,wharf=true,garden=true){
    return Object.keys(count>2?stages:stageCatalog).filter(id=>(wharf || id!=='wharf') && (garden || id!=='garden'));
  }
  function signalTerrain(time){
    const shift=signalTravel*Math.sin(time*Math.PI/3.6);
    return stages.signal.terrain.map((p,i)=>i===1 || i===2?{...p,y:p.y+(i===1?shift:-shift)}:p);
  }
  const boatTravel=time=>160*(1-Math.cos(time*Math.PI/3.6));
  function wharfTerrain(time){
    const travel=boatTravel(time);
    return stages.wharf.terrain.map((p,i)=>{
      if(i<2)return p;
      const dx=i===2?travel:-travel;
      return {...p,x1:p.x1+dx,x2:p.x2+dx};
    });
  }
  const movingTerrain={signal:signalTerrain,wharf:wharfTerrain};
  const teamColors={Red:'#ffa78b',Blue:'#95dbea'};
  const stockCounts=[1,2,3,5];
  const stockMinutes=[0,3,5,7];
  const validMinutes=value=>stockMinutes.includes(value);
  const validPartner=n=>Number.isInteger(n) && n>=0 && n<=3;
  const teamFor=(partner,index)=>partner?(index===0 || index===partner?'Red':'Blue'):null;
  const cleanName = value => typeof value==='string' ? value.normalize('NFKC').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().replace(/\s+/g,' ').slice(0,16) : '';
  function seatTag(seats,i){
    const s=seats[i],number='P'+((s.slot??i)+1),name=s.name;
    if(!name || name===number)return number;
    // Keep the seat visible when several people share a nickname or a name looks like another seat.
    return /^p[1-4]$/i.test(name) || seats.some((other,j)=>j!==i && other.name?.toLowerCase()===name.toLowerCase())
      ? number+' · '+name : name;
  }
  function seatCoat(seats,index,dog=seats[index]?.dog){
    let coat=0;
    for(let i=0;i<index;i++)if(seats[i].source!=='off' && seats[i].dog===dog)coat++;
    return coat;
  }
  function smashExchange(type,e){
    if(type==='hit' && e.interruptedSmash)
      return {attacker:e.f.index,rival:e.owner.index,move:e.interruptedSmash,reply:e.moveId,startupLeft:e.startupLeft,result:e.chargingSmash?'charge':'windup'};
    if(type!=='attackClash' || e.projectile)return null;
    const a=e.f,b=e.target,heavy=a.attack?.smashSide?a:b,light=heavy===a?b:a;
    if(!heavy.attack?.smashSide || light.attack?.moveId!==light.kit.ground[0])return null;
    return {attacker:heavy.index,rival:light.index,move:heavy.attack.moveId,reply:light.attack.moveId,charge:Math.round((heavy.attack.power || 0)*100),
      result:e.winner===null?'recoil':e.winner===heavy.index?'won':'lost'};
  }
  class PackBattle extends Battle {
    constructor(seats,stage,seed,stocks=3,partner=0,minutes=0,fighterTilts=true,combatRevision=2,fighterAerials=true,fighterSmashes=true,shoulderContact=true,fighterFootwork=true,rimSetup=true,edgeHops=true,fighterLedges=true,chargedOpeners=true,groundCombat=true,grappleKits=true,defenseKits=true){
      if(!stageIdsForPlayers(seats.length).includes(stage))throw new RangeError('Stage unavailable for this player count');
      const layout=movingTerrain[stage]?{...stages[stage],terrain:movingTerrain[stage](0)}:stages[stage];
      super({p1:seats[0].dog,p2:seats[1].dog,mode:'local',stage:layout?'nightmail':stage,layout,
        minutes:0,lesson:0,fetch:false,itemDrops:false,fighterTilts,combatRevision,fighterAerials,fighterSmashes,shoulderContact,fighterFootwork,rimSetup,edgeHops,fighterLedges,chargedOpeners,groundCombat,grappleKits,defenseKits},()=>{},seededRandom(seed));
      this.seats=seats.map(s=>({...s}));
      this.packCoats=this.seats.map((_,i)=>seatCoat(this.seats,i));
      this.teamPartner=seats.length===4 && validPartner(partner)?partner:0;
      this.crowdHits=seats.length>=3;
      this.heldSeats=0;
      this.matchCard=null;
      this.stockLosses=[];
      this.timePoints=stocks==='time'?seats.map(()=>0):null;
      this.minutes=validMinutes(minutes) && minutes?minutes:this.timePoints?3:0;
      this.clockFrames=this.minutes?this.minutes*3600:null;
      this.timePlaces=null;
      // AI, movement and drills read kind. Keep the selected dog's identity
      // here and let the renderer choose the shared body when needed.
      this.dogs=seats.map((s,i)=>newFighter(s.dog,i));
      this.dogs.forEach(f=>{f.stocks=this.timePoints?3:stocks;this.spawn(f,false);});
      if(this.teamPartner)this.lineUp(this.dogs);
      // Older stock recordings reconstruct their original CPU inputs.
      if(this.seats.some(s=>s.source==='cpu' && s.cpuLevel==='rival')){
        this.rivalLaunchControl=true;
        if(groundCombat && this.seats.some(s=>s.source==='cpu' && s.cpuLevel==='rival' && ['fern','otis'].includes(s.dog)))
          this.bot.jabReads=true;
        if(this.seats.some(s=>s.source==='cpu' && s.cpuLevel==='rival' && s.dog==='noodle'))this.bot.ropePunish=true;
        this.bot.perchTech=true;
      }
      this.bot.checkFooting=true;this.bot.checkRunway=true;this.bot.discWatch=true;this.bot.deckRoutes=true;this.bot.castApproach=true;
      this.brains=this.seats.map(seat=>this.seatBrain(seat));
    }
    copyFightFrom(source){
      super.copyFightFrom(source);
      if(!source.rivalLaunchControl)delete this.rivalLaunchControl;
    }
    startTumble(f,pending){
      super.startTumble(f,pending);
      const seat=this.seats?.[f.index];
      if(this.rivalLaunchControl && seat?.source==='cpu' && seat.cpuLevel==='rival')
        f.tumble.willTech=this.random()<.72;
    }
    seatBrain(seat){
      const brain=structuredClone(this.bot);
      if(seat.source!=='cpu' || seat.cpuLevel!=='rival' || !['fern','otis'].includes(seat.dog))delete brain.jabReads;
      if(seat.source!=='cpu' || seat.cpuLevel!=='rival' || seat.dog!=='noodle')delete brain.ropePunish;
      if(brain.checkRunway && (seat.dog==='fern'||seat.dog==='otis'))brain.wideReturns=true;
      if(seat.source!=='cpu')return brain;
      if(seat.dog==='otis' || ['noodle','brisket'].includes(seat.dog) && seat.cpuLevel!=='rookie')brain.readApproach=true;
      if(seat.cpuLevel==='rookie')brain.rookieWindup=true;
      if(seat.cpuLevel==='rival')Object.assign(brain,{lipRoutes:true,dashBackEnabled:true,cornerRolls:true,readDashAttacks:true,readLasso:true,wideReturns:true,readPlatforms:true});
      if(seat.cpuLevel==='rival' && brain.perchTech)brain.landingHabit={choice:0,count:0};
      return brain;
    }
    observeLanding(target,type,dir){
      for(const [i,brain] of (this.brains || []).entries()){
        if(brain.landingHabit && brain.opponent===target.index)this.readLanding(target,type,dir,this.dogs[i],brain);
      }
    }
    openPairFights(atLedges=false){
      if(!this.layout || this.dogs.length!==4)return false;
      const human=f=>this.seats[f.index].source!=='cpu';
      const first=this.dogs.find(human);
      if(!first)return false;
      const splitStations=!atLedges || this.dogs.filter(human).length>1;
      for(const rival of this.dogs){
        if(first===rival || this.teamPartner && this.team(first)===this.team(rival))continue;
        const others=this.dogs.filter(f=>f!==first && f!==rival);
        if(splitStations && !others.some(human))continue;
        const floors=this.terrain.filter(p=>!p.thin);
        const sides=[[first,rival],[...others].sort((a,b)=>Number(human(b))-Number(human(a)))];
        sides.forEach(([a,b],i)=>{
          const floor=i?floors[floors.length-1]:floors[0],ground=this.terrain.indexOf(floor);
          if(atLedges){
            const outward=i?1:-1,lip=i?floor.x2:floor.x1;
            const x=lip-outward*(b.stats.width+5);
            Object.assign(b,{x,y:floor.y,ground,face:-outward,damage:60});
            Object.assign(a,{x:x-outward*(a.stats.width+b.stats.width+3),y:floor.y,ground,face:outward});
            return;
          }
          const middle=i?floor.x2-120:floor.x1+120,face=i?-1:1;
          Object.assign(a,{x:middle-43*face,y:floor.y,ground,face});
          Object.assign(b,{x:middle+43*face,y:floor.y,ground,face:-face});
        });
        return true;
      }
      return false;
    }
    openEdgeDuel(attackingSeat=0,damage=120,tip=false){
      if(this.seats.length!==2 || this.seats.some(s=>s.source==='cpu'))return;
      const attacker=this.dogs[attackingSeat],defender=this.dogs[1-attackingSeat],floor=this.terrain[0];
      const face=attackingSeat===0?1:-1;
      const swing=smashes[attacker.kit.smashes.side],reach=swing.box[0]+swing.box[2]+defender.stats.width;
      const gap=tip && attacker.kit.smashes.side==='noodleLeadSnap'?swing.sweetSpot.box[0]:
        Math.max(attacker.stats.width+defender.stats.width+6,Math.min(65,reach-8));
      Object.assign(defender,{x:face>0?floor.x2-24:floor.x1+24,y:floor.y,ground:0,face:-face,damage});
      Object.assign(attacker,{x:defender.x-face*gap,y:floor.y,ground:0,face});
    }
    openSmashSpar(){
      const cpu=this.seats.findIndex(seat=>seat.source==='cpu');
      if(this.seats.length!==2 || cpu<0 || this.seats[1-cpu].source==='cpu')return;
      const human=this.dogs[1-cpu],rival=this.dogs[cpu],dir=cpu===1?1:-1;
      const floor=this.terrain[0],move=smashes[human.kit.smashes.side];
      const gap=Math.max(human.stats.width+rival.stats.width+8,move.box[0]+move.box[2]+rival.stats.width-18);
      const middle=(floor.x1+floor.x2)/2;
      for(const f of [human,rival]){
        const face=f===human?dir:-dir;
        Object.assign(f,{ground:0,x:middle-face*gap/2,y:floor.y,face,damage:80});
      }
    }
    lineUp(contenders){
      if(!this.layout)return;
      const all=[...this.layout.spawns].sort((a,b)=>a.x-b.x);
      const marks=contenders.length===2?all.slice(1,3):contenders.length===3?[all[0],all[1],all[3]]:all;
      const bySide=[...contenders].sort((a,b)=>Number(this.team(a)==='Blue')-Number(this.team(b)==='Blue'));
      bySide.forEach((f,i)=>{
        const mark=marks[i];f.x=mark.x;f.ground=mark.ground;f.y=this.terrain[f.ground].y;
        f.face=this.teamPartner?(this.team(f)==='Red'?1:-1):(f.x<this.stageWidth/2?1:-1);
      });
    }
    spawn(f,ko,lane=f.index){
      super.spawn(f,ko,undefined,lane);
      f.contactTime=0;f.lastContact=null;
      const seat=this.seats?.[f.index];
      if(!seat)return;
      if(ko && this.brains && seat.source==='cpu' && (seat.cpuLevel==='rival' || seat.cpuLevel==='rookie'))
        this.brains[f.index]=this.seatBrain(seat);
      f.skin=seat.dog;
      // Older stock snapshots may still carry a base kind and a separate skin.
      if(f.skin!==f.kind && fighters[f.skin].base){f.stats=fighters[f.skin];f.kit=this.kitForRules(f.skin);}
      f.face=f.x < this.stageWidth/2 ? 1 : -1;
    }
    coatFor(i){return this.packCoats?.[i] || 0;}
    team(f){return teamFor(this.teamPartner,f.index);}
    opponents(f){return f.absent?[]:this.dogs.filter(r=>r!==f && !r.absent && (!this.teamPartner || this.team(r)!==this.team(f)));}
    donor(f){
      if(!this.teamPartner || !f.absent || this.end!==null)return null;
      return this.dogs.find(r=>!r.absent && r.stocks>1 && this.team(r)===this.team(f)) || null;
    }
    shareStocks(inputs){
      for(const f of this.dogs){
        if(!f.absent)continue;
        const input=inputs[f.index] || idleInput,attack=input.attack || input.tapped?.attack,special=input.special || input.tapped?.special;
        if(!attack && !special)f.shareArmed=true;
        if(!f.shareArmed || !attack || !special)continue;
        const donor=this.donor(f);if(!donor)continue;
        const lane=this.returnLanes([f],[f])[f.index];
        donor.stocks--;f.stocks=1;f.absent=false;f.shareArmed=false;
        this.spawn(f,true,lane??f.index);
        this.emit('shareStock',{f,donor});
      }
    }
    resolveLedgeClaims(){
      if(this.dogs.length===2 || this.ledgeClaims.length===1)return super.resolveLedgeClaims();
      const contests=new Map(),seen=new Set();
      for(const {f,edge} of this.ledgeClaims){
        if(seen.has(f))continue;
        seen.add(f);
        const key=edge.index*2+Number(edge.left);
        if(!contests.has(key))contests.set(key,{edge,dogs:[]});
        contests.get(key).dogs.push(f);
      }
      this.ledgeClaims.length=0;
      for(const {edge,dogs} of contests.values()){
        const winner=dogs.length===1?dogs[0]:dogs[Math.floor(this.random()*dogs.length)];
        this.hangLedge(winner,edge);
        for(const other of dogs){
          if(other===winner)continue;
          // Only a real catch restores jumps and air dodges. A missed tether lets go of its anchor.
          other.ledgeLock=Math.max(other.ledgeLock,10/60);
          if(other.attack?.lip || other.attack?.anchor)other.attack=null;
        }
      }
    }
    contactPause(frames,target,source){
      // With two survivors the original duel timing also runs the last-stock finish.
      if(this.dogs.filter(f=>!f.absent).length<=2){
        for(const f of this.dogs){
          this.hitStop=Math.max(this.hitStop,f.contactTime||0);f.contactTime=0;
        }
        return super.contactPause(frames,target,source);
      }
      target.contactTime=Math.max(target.contactTime||0,frames/60);
      if(source)source.contactTime=Math.max(source.contactTime||0,frames/60);
    }
    advancingFighters(dt,inputs,old){
      this.heldSeats=0;
      for(const f of this.dogs){
        if(!f.contactTime || f.absent)continue;
        this.heldSeats |= 1<<f.index;
        const input=inputs[f.index];
        if(f.ground>=0){
          const deck=this.terrain[f.ground],prior=old[f.ground],dx=deck.x1-prior.x1,dy=deck.y-prior.y;
          f.x+=dx;f.y+=dy;
          if(f.grip?.owner===f.index){
            const captive=this.dogs[f.grip.target];
            captive.x+=dx;captive.y+=dy;f.grip.anchor.x+=dx;f.grip.anchor.y+=dy;
          }
        }
        this.captureInput(f,input);
        if(f.hitShift)this.shiftDuringHit(f,input);
        f.contactTime=f.contactTime<=dt+1e-8?0:f.contactTime-dt;
        if(!f.contactTime && f.tumble?.pending)this.releaseLaunch(f,input);
      }
      return this.heldSeats?this.dogs.filter(f=>!(this.heldSeats & (1<<f.index))):this.dogs;
    }
    activeSwing(f){
      return this.heldSeats & (1<<f.index)?null:super.activeSwing(f);
    }
    advanceGrapple(dt){
      for(const f of this.dogs)if(f.grip?.owner===f.index && !(this.heldSeats & ((1<<f.index)|(1<<f.grip.target))))
        super.advanceGrapple(dt,f.grip);
    }
    clearGrapple(grip=this.grapple){
      const pair=super.clearGrapple(grip);
      this.grapple=this.dogs.find(f=>f.grip)?.grip || null;
      return pair;
    }
    resolveGrabs(ready){
      if(this.dogs.length===2 || ready.length<2)return super.resolveGrabs(ready);
      // A clash requires two fighters reaching for each other.
      for(const entry of ready){
        const reverse=ready.find(other=>other.f===entry.rival && other.rival===entry.f);
        if(reverse && entry.f.index<entry.rival.index)super.resolveGrabs([entry,reverse]);
      }
      let pending=ready.filter(({f,rival,attack})=>f.attack===attack && !rival.regrabLock);
      while(pending.length){
        const distance=({f,rival})=>Math.hypot(f.x-rival.x,f.y-rival.y);
        const closest=Math.min(...pending.map(distance));
        const tied=pending.filter(entry=>distance(entry)===closest);
        const {f,rival,attack}=tied.length===1?tied[0]:tied[Math.floor(this.random()*tied.length)];
        this.catchRival(f,rival,attack);
        pending=pending.filter(entry=>!entry.f.grip && !entry.rival.grip);
      }
    }
    separateGroundedFighters(){
      for(let i=0;i<this.dogs.length;i++)for(let j=i+1;j<this.dogs.length;j++){
        if(!(this.heldSeats & ((1<<i)|(1<<j))) && !this.dogs[i].absent && !this.dogs[j].absent)super.separateGroundedFighters(this.dogs[i],this.dogs[j]);
      }
    }
    returnLanes(out,returning=out.filter(f=>f.stocks>1).sort((a,b)=>a.index-b.index)){
      const marks=this.layout?.spawns;
      if(this.dogs.length<3 || !marks || !returning.length)return [];
      const remaining=this.dogs.filter(f=>!f.absent && !out.includes(f));
      const available=[];
      for(const [lane,mark] of marks.entries()){
        if(remaining.some(f=>f.stockLift?.x===mark.x))continue;
        const floor=this.terrain[mark.ground];
        const clearance=remaining.reduce((space,f)=>Math.min(space,Math.hypot(f.x-mark.x,(f.y-floor.y)*.7)),150);
        available.push({lane,danger:150-Math.round(clearance)});
      }
      // At most four lifts. Assign simultaneous returns together so an earlier seat cannot take a sibling's clear lane.
      const lanes=[];let best=[],bestDanger=Infinity,bestMoves=Infinity,bestTravel=Infinity;
      function assign(i,used,danger,moves,travel){
        if(i===returning.length){
          if(danger<bestDanger || (danger===bestDanger && (moves<bestMoves || (moves===bestMoves && travel<bestTravel)))){
            best=lanes.slice();bestDanger=danger;bestMoves=moves;bestTravel=travel;
          }
          return;
        }
        const seat=returning[i].index;
        for(const option of available){
          const lane=option.lane,bit=1<<lane;
          if(used&bit)continue;
          lanes[seat]=lane;
          assign(i+1,used|bit,danger+option.danger,moves+Number(lane!==seat),travel+Math.abs(marks[seat].x-marks[lane].x));
        }
      }
      assign(0,0,0,0,0);
      return best;
    }
    creditContact(target,owner,move){
      if(owner && owner!==target && this.dogs[owner.index]===owner && (!this.teamPartner || this.team(owner)!==this.team(target)))
        target.lastContact={by:owner.index,frame:this.matchFrames,move,percent:target.damage};
    }
    standings(){
      const rows=this.dogs.map(f=>({seat:f.index,place:1,kos:0,selfKOs:0,stocks:f.stocks}));
      for(const loss of this.stockLosses){
        if(loss.by===null)rows[loss.seat].selfKOs++;
        else rows[loss.by].kos++;
        if(loss.place)rows[loss.seat].place=loss.place;
      }
      for(const row of rows)if(this.timePlaces?.[row.seat]>1)row.place=this.timePlaces[row.seat];
      if(this.teamPartner && this.end!==null){
        const winner=this.end>=0?this.team(this.dogs[this.end]):null;
        for(const row of rows)row.place=!winner || this.team(this.dogs[row.seat])===winner?1:2;
      }
      return rows.sort((a,b)=>a.place-b.place || a.seat-b.seat);
    }
    pointStanding(){
      const scores=this.teamPartner?[0,0]:this.timePoints.slice();
      if(this.teamPartner)for(const f of this.dogs)scores[this.team(f)==='Red'?0:1]+=this.timePoints[f.index];
      const high=Math.max(...scores),leaders=scores.reduce((mask,n,i)=>n===high?mask|(1<<i):mask,0);
      return {scores,leaders,high};
    }
    scoreFor(f){return this.timePoints?.[f.index] ?? f.stocks;}
    teamStockLead(f){
      const side=this.team(f);
      return this.dogs.reduce((sum,dog)=>sum+(this.team(dog)===side?this.scoreFor(dog):-this.scoreFor(dog)),0);
    }
    finishOnTime(){
      const live=this.dogs.filter(f=>!f.absent);
      let leaders;
      if(this.teamPartner){
        const redLead=this.teamStockLead(this.dogs[0]);
        if(redLead){
          const winning=redLead>0?'Red':'Blue';
          this.finishMatch(live.find(f=>this.team(f)===winning).index,'time');return;
        }
        leaders=live;
      }else{
        this.timePlaces=this.dogs.map(f=>f.absent?null:1+live.filter(other=>this.scoreFor(other)>this.scoreFor(f)).length);
        leaders=live.filter(f=>this.timePlaces[f.index]===1);
      }
      if(leaders.length===1)this.finishMatch(leaders[0].index,'time');
      else this.tiebreak(leaders,'time');
    }
    tiebreak(contenders,cause){
      super.startSuddenDeath(cause);
      this.suddenDeath.contenders=contenders.reduce((mask,f)=>mask | (1<<f.index),0);
      for(const f of this.dogs){
        f.absent=!contenders.includes(f);
        if(f.absent)Object.assign(f,{stocks:0,x:-4096,y:0,ground:-1,respawning:Infinity,invuln:Infinity});
        f.shareArmed=false;
      }
      this.suddenDeath.ceiling=Math.min(...this.terrain.map(p=>p.y))-128;
      this.suddenDeath.floor=Math.max(...this.terrain.filter(p=>!p.thin).map(p=>p.y))+94;
      this.lineUp(contenders);this.brains=this.seats.map(seat=>this.seatBrain(seat));
      this.emit('tiebreak',{});
    }
    knockouts(out){
      const scoring=this.timePoints && !this.suddenDeath;
      const before=scoring && this.pointStanding();
      const lanes=this.returnLanes(out),losses=[];
      const stillIn=this.dogs.filter(f=>!f.absent && !(out.includes(f) && f.stocks===1)).length;
      for(const f of out){
        const hit=f.lastContact,by=hit && this.matchFrames-hit.frame<=600?hit.by:null;
        if(scoring){
          this.timePoints[f.index]--;
          if(by!==null)this.timePoints[by]++;
        }
        this.loseStock(f,!scoring);
        losses.push({seat:f.index,by,contact:by!==null?hit:null,frame:this.matchFrames,place:f.stocks===0?stillIn+1:null});
        if(f.stocks>0)this.spawn(f,true,lanes[f.index]??f.index);
        else{
          if(f.grip)this.breakGrapple(false,f.grip);
          if(this.teamPartner){f.shareArmed=false;f.outFrame=this.matchFrames;}
          Object.assign(f,{absent:true,contactTime:0,x:-4096,y:0,ground:-1,attack:null,respawning:Infinity,invuln:Infinity});
        }
      }
      this.stockLosses.push(...losses);
      let leadChange;
      if(scoring && losses.length){
        const after=this.pointStanding();
        if(after.leaders!==before.leaders){
          leadChange={...after,remaining:Math.max(0,this.clockFrames-1),lossCount:this.stockLosses.length,multiple:losses.length>1};
          this.lastLeadChange=leadChange;
        }
      }
      if(losses.length)this.emit('stockReport',{losses,leadChange});
      const left=this.dogs.filter(f=>!f.absent);
      if(left.length===1 || this.teamPartner && left.length && left.every(f=>this.team(f)===this.team(left[0])))this.finishMatch(left[0].index,this.suddenDeath?'sudden':'ko');
      if(!left.length){
        if(this.minutes)this.tiebreak(out,'doubleKO');
        else{this.end=-1;this.endReason='draw';}
      }
    }
    gardenCrossing(f,foe){
      const brain=this.bot,from=this.terrain[f.ground],destination=this.terrain[foe.ground];
      if(f.stockLift || f.ledge || f.grip || f.stun || f.tumble || f.dodge || f.attack){
        brain.gardenLanding=null;return null;
      }
      const steer=goal=>clamp((goal-f.x-f.vx*.07)/31,-1,1);
      const route=brain.gardenLanding;
      if(route && (!from || f.jumpSquat) && this.time<route.until){
        const landing=this.terrain[route.to],x=steer(route.x);
        const boost=!from && f.vy>=0 && f.y>landing.y-14 && f.jumps>0 && !route.boost;
        if(boost)route.boost=true;
        return {...idleInput,x,jump:!!f.jumpSquat || f.vy<0 || boost,tapped:boost?{jump:true}:{}};
      }
      brain.gardenLanding=null;
      if(!from || !destination || from===destination || f.jumpSquat || f.landingLag ||
        (Math.abs(foe.x-f.x)<100 && Math.abs(foe.y-f.y)<75))return null;
      const order=[0,3,1,4,2],here=order.indexOf(f.ground),dir=Math.sign(order.indexOf(foe.ground)-here);
      // The solid terraces are one jump apart. A bench can catch a crossing or serve as its destination.
      let next=here+dir;
      if(!from.thin && order[next]!==foe.ground)next+=dir;
      const to=order[next],landing=this.terrain[to];
      const end=dir>0?from.x2:from.x1,mark=end-dir*20;
      if(Math.abs(f.x-mark)>22 || f.prev.jump)return {...idleInput,x:steer(mark)};
      const x=clamp(end+dir*58,landing.x1+62,landing.x2-62);
      brain.gardenLanding={to,x,until:this.time+1.8,boost:false};
      return {...idleInput,x:dir,jump:true,tapped:{jump:true}};
    }
    placeWharfReturn(slot,jumps=1){
      if(this.layout?.id!=='wharf' || !this.dogs[slot])return;
      // Both boats are moving through mid-channel. Let the match run normally from this first stock.
      this.time=1.8;
      this.terrain=this.layout.terrain=wharfTerrain(this.time);
      const [west,east,mail,scow]=this.terrain, swimmerX=scow.x1+(scow.x2-scow.x1)*.75;
      const carry=(wharfTerrain(this.time+1/60)[3].x1-scow.x1)*60;
      const guard=slot===0?(this.teamPartner?2:1):0;
      for(const f of this.dogs){
        if(f.index===slot){
          Object.assign(f,{x:swimmerX,y:scow.y+16,ground:-1,vx:carry,vy:170,jumps,face:-1});
        }else{
          const ground=f.index===guard?2:this.team(f)===this.team(this.dogs[0])?0:1;
          const x=ground===2?(slot===0?mail.x2-36:mail.x1+36):ground===0?west.x2-90:east.x1+90;
          Object.assign(f,{x,y:this.terrain[ground].y,ground,face:x<swimmerX?1:-1});
        }
      }
    }
    wharfRecovery(f,rival){
      const [west,east,mail,scow]=this.terrain,brain=this.bot;
      const returning=brain.boatReturn, up=f.attack?.specialSide==='up';
      // Leave nearby pier ledges, deliberate crossings and close aerial fights to the normal CPU.
      if(f.ground>=0 || f.ledge || f.grip || f.stun || f.dodge || f.airDodge || (f.attack && !(up && returning)) || f.stockLift ||
          f.wallAction || f.impactLag || f.x<west.x2+55 || f.x>east.x1-55 ||
          !returning && ((!f.usedUp && (f.y<mail.y-12 || f.vy<0)) ||
            f.y<scow.y && Math.abs(f.x-rival.x)<70 && Math.abs(f.y-rival.y)<55)){
        brain.boatReturn=0;return null;
      }
      if(up && returning){
        const deck=wharfTerrain(this.time+.22)[returning],aim=(deck.x1+deck.x2)/2;
        // Release the cannon after a short charge. Fold the sail above the approaching deck.
        const hold=f.attack.charging?f.attack.chargeTime<.22:f.attack.moveId==='cloverSail' && f.y>deck.y-36;
        return {...idleInput,x:clamp((aim-f.x-f.vx*.1)/40,-1,1),special:hold};
      }
      const gravity=1540*f.kit.gravity,drift=f.kit.airDrift;
      for(let jump=0;jump<=(f.jumps>0?1:0);jump++){
        // Intersect the descending arc with each deck, then look up its horizontal position at touchdown.
        const vy=jump ? -f.stats.jump*(f.jumps===2?1:.91) : f.vy;
        let best=null;
        // After spending recovery, a dog carried past its boat can coast onto the pier.
        for(let boat=f.usedUp && !jump?0:2;boat<=3;boat++){
          const deck=stages.wharf.terrain[boat],height=deck.y-f.y;
          if(!jump && height<0 && vy>=0)continue;
          const squared=vy*vy+2*gravity*height;
          if(squared<=0)continue;
          const flight=(Math.sqrt(squared)-vy)/gravity;
          if(flight<=0 || flight>1.4)continue;
          const shift=boat<2?0:(boat===2?1:-1)*boatTravel(this.time+flight);
          const left=deck.x1+shift+20,right=deck.x2+shift-20;
          const still=f.x+f.vx*Math.min(.12,flight), aim=clamp(still,left,right);
          const distance=Math.abs(aim-still);
          const direction=Math.sign(aim-still), speed=Math.min(drift.speed,Math.max(0,f.vx*direction));
          const ramp=Math.min(flight,(drift.speed-speed)/f.kit.airAccel);
          const reach=speed*ramp+.5*f.kit.airAccel*ramp*ramp+drift.speed*(flight-ramp);
          // Aim a paw-length inside; an existing approach can still touch down at the rim.
          const rim=boat<2?20+f.stats.width:boat===returning?20:5;
          if(distance>reach+rim)continue;
          const cost=distance+flight*25-(boat>=2 && boat===returning?15:0);
          if(!best || cost<best.cost)best={boat,aim,cost};
        }
        if(best){
          brain.boatReturn=best.boat<2?0:best.boat;
          return {...idleInput,x:clamp((best.aim-f.x-f.vx*.12)/22,-1,1),jump:!!jump || f.vy<0 && f.prev.jump,
            ...(jump?{tapped:{jump:true}}:{})};
        }
      }
      if(!f.jumps && !f.usedUp && f.vy>=0){
        // Use a lift underneath a passing hull. Let a reachable pier take the lasso first.
        const future=wharfTerrain(this.time+.45);
        // An unanchored lasso hop carries Noodle sideways toward the retreating edge.
        const lasso=f.kit.specials.up==='noodleLasso', margin=24+(lasso?f.kit.airDrift.speed*.22:0);
        let nearest;
        for(const boat of [3,2]){
          const deck=future[boat],rise=f.y-deck.y;
          if(rise<0 || rise>68 || f.x<deck.x1-margin || f.x>deck.x2+margin)continue;
          nearest=boat;break;
        }
        if(nearest && !(lasso && this.lassoAnchor(f))){
          brain.boatReturn=nearest;
          const deck=future[nearest],offset=(deck.x1+deck.x2)/2-f.x;
          return {...idleInput,x:Math.abs(offset)<25?0:Math.sign(offset),y:-1,special:true,tapped:{special:true}};
        }
      }
      brain.boatReturn=0;
      return null;
    }
    wharfCrossing(f,foe){
      const brain=this.brains[f.index],source=f.ground,target=foe.ground;
      if(f.stockLift || f.ledge || f.grip || f.stun || f.tumble || f.dodge || f.shieldBreak || f.attack){
        brain.wharfLanding=null;return null;
      }
      if(f.jumpSquat && brain.wharfLanding){
        return {...idleInput,x:brain.wharfLanding.dir,jump:true};
      }
      if(source>=0)brain.wharfLanding=null;
      const middle=p=>(p.x1+p.x2)/2;
      const steer=x=>clamp((x-f.x-f.vx*.09)/38,-1,1);
      if(source<0){
        const route=brain.wharfLanding;
        if(!route || this.time>route.until)return null;
        const p=this.terrain[route.to],goal=clamp(f.x,p.x1+35,p.x2-35);
        if(f.y>p.y+45 && f.vy>0){brain.wharfLanding=null;return null;}
        return {...idleInput,x:steer(goal),jump:f.vy<0};
      }
      if(target<0 || target===source || (Math.abs(foe.x-f.x)<100 && Math.abs(foe.y-f.y)<75))return null;
      let to=target;
      const from=this.terrain[source],boats=this.terrain.slice(2);
      if(source<2 && target<2){
        const lip=source===0?from.x2:from.x1;
        to=Math.abs(middle(boats[0])-lip)<=Math.abs(middle(boats[1])-lip)?2:3;
      }
      const landing=this.terrain[to],dir=Math.sign(middle(landing)-middle(from)) || 1;
      // A boat can leave jump range before a heavy fighter comes down on it.
      const arrival=source<2 && to>=2?wharfTerrain(this.time+.65)[to]:landing;
      const gap=Math.max(0,landing.x1-from.x2,from.x1-landing.x2,arrival.x1-from.x2,from.x1-arrival.x2);
      // Two riders can't occupy the same takeoff point. Approach on
      // separate halves of the deck so both can cross as the boats meet.
      let takeoff=source<2?(source===0?from.x2-28:from.x1+28):to<2?(to===0?from.x1+30:from.x2-30):middle(from);
      if(brain.deckRoutes && this.dogs.some(o=>o!==f && !o.absent && o.ground===source)){
        // The front rider may already be closer to a pier lip than the usual mark.
        if(source>=2 && to>=2)takeoff+=clamp(f.x-takeoff,-36,36);
        else if((f.x-takeoff)*dir>0)takeoff=f.x;
      }
      // A boat rider jumps first. Guard the pier for a beat instead of trading places.
      if(source<2 && target>=2 && gap<=65 && Math.abs(f.x-takeoff)<=35){
        if(brain.pierWatch?.boat!==target)brain.pierWatch={boat:target,until:this.time+.55};
        if(this.time<brain.pierWatch.until)return {...idleInput,x:steer(takeoff)};
      }else brain.pierWatch=null;
      if(gap>65 || Math.abs(f.x-takeoff)>19 || f.landingLag || f.prev.jump){
        return {...idleInput,x:steer(takeoff)};
      }
      if(source===2 && to===3 && f.x>landing.x1+24 && f.x<landing.x2-24){
        brain.wharfLanding={to,until:this.time+1.3};return perchDropInput(f);
      }
      // Keep aiming toward the landing through jump squat and takeoff.
      brain.wharfLanding={to,dir,until:this.time+1.65};
      return {...idleInput,x:dir,jump:true,tapped:{jump:true}};
    }
    signalClimb(f,foe){
      const brain=this.brains[f.index],[track,west,east,bridge]=this.terrain;
      if(foe.ground!==3 || f.ground===3 || f.x<track.x1 || f.x>track.x2 || f.y>track.y+6 ||
        f.stun || f.tumble || f.ledge || f.grip || f.attack || f.dodge || f.stockLift || f.stockGuard){
        brain.signalLanding=null;return null;
      }
      // Board the low lift on this side, then wait for it to rise into jumping distance.
      if(f.ground===0)brain.signalLanding=f.x<(bridge.x1+bridge.x2)/2?1:2;
      else if(f.ground===1 || f.ground===2)brain.signalLanding=3;
      if(!brain.signalLanding)return null;
      const lift=brain.signalLanding===3?(f.x<(bridge.x1+bridge.x2)/2?west:east):this.terrain[brain.signalLanding];
      const dir=lift===west?1:-1,edge=dir===1?lift.x2:lift.x1;
      const toBridge=brain.signalLanding===3,air=f.ground<0;
      const goal=toBridge && air?Math.max(bridge.x1+40,Math.min(foe.x,bridge.x2-40)):edge-dir*30;
      const delta=goal-f.x,steer=Math.max(-1,Math.min(1,(delta-f.vx*.10)/50));
      const ready=toBridge?lift.y-bridge.y<36:track.y-lift.y<82;
      const jump=air?f.vy<0:Math.abs(delta)<16 && ready && !f.prev.jump;
      return {...idleInput,x:steer,jump,tapped:jump && !air?{jump:true}:{}};
    }
    crossGrate(f,foe){
      const brain=this.bot,side=f.ground;
      if(f.grip || f.ledge || f.tumble || f.stun || f.attack || f.wallAction || f.floorAction ||
          f.stockLift || f.shieldBreak || f.airDodge || f.dodge || f.smashCharge || f.shield || f.command){
        brain.grate=null;return null;
      }
      const [left,right,grate]=this.terrain;
      if(brain.grate && (this.time>brain.grate.until || side>=0 && side!==brain.grate.from))brain.grate=null;
      if(!brain.grate){
        if((side!==0 && side!==1) || f.jumpSquat || f.landingLag || foe.stockLift ||
          foe.ground===4 || Math.abs(f.x-foe.x)<106 || f.prev.jump)return null;
        const dir=side===0?1:-1,lip=side===0?left.x2:right.x1;
        // Keep a clear runway to a distant target for a direct roof crossing.
        if(brain.roofLanding || (foe.x-(side===0?right.x1:left.x2))*dir>94)return null;
        if((foe.x-lip)*dir<24 || Math.abs(f.x-lip)>84 || foe.y>left.y+10)return null;
        brain.grate={from:side,until:this.time+1};
      }
      const goal=clamp(foe.x,grate.x1+42,grate.x2-42);
      return {...idleInput,x:clamp((goal-f.x-f.vx*.1)/44,-1,1),jump:side>=0 || f.vy<0,
        tapped:side>=0&&!f.jumpSquat?{jump:true}:{}};
    }
    cageExitInput(f,foe,rivals){
      const brain=this.brains[f.index];
      let route=brain.cageExit;
      if(f.ledge || f.grip || f.stun || f.tumble || f.stockLift || f.attack || f.dodge || f.airDodge ||
          f.wallAction || f.floorAction || f.shield || (f.ground>=0 && f.ground!==4) ||
          (route && this.time>route.until)){
        if(route)brain.cageExit=null;
        return null;
      }
      if(!route){
        if(f.ground!==4 || f.landingLag || f.jumpSquat || (foe.ground!==0 && foe.ground!==1))return null;
        const [left,right]=this.terrain;
        // Measure opposing cover at the two inside lips when the dog is free to jump.
        const cover=(lip,y)=>rivals.reduce((score,r)=>score+
          (Math.abs(r.y-y)<80 && r.ground!==4?Math.max(0,120-Math.abs(r.x-lip)):0),0);
        const leftCover=cover(left.x2,left.y),rightCover=cover(right.x1,right.y);
        let roof=foe.ground;
        if(leftCover!==rightCover)roof=rightCover<leftCover?1:0;
        route=brain.cageExit={roof,until:this.time+1.5};
        brain.roofLanding=brain.lowerLanding=null;
      }
      const dir=route.roof===0?-1:1;
      const floor=this.terrain[route.roof],lip=dir<0?floor.x2:floor.x1;
      const jump=f.ground===4 || f.vy<0;
      const retry=f.ground<0 && (f.x-lip)*dir<0 && f.y>floor.y+22 && f.vy>30 && f.jumps>0;
      return {...idleInput,x:dir,jump:jump||retry,tapped:retry || f.ground===4 && !f.jumpSquat?{jump:true}:{}};
    }
    lowerLandingInput(f,foe){
      const brain=this.bot;
      let route=brain.lowerLanding;
      const source=this.terrain[f.ground],destination=this.terrain[foe.ground];
      if(f.grip || f.ledge || f.tumble || f.stun || f.dodge || f.airDodge || f.floorAction ||
          f.stockLift || f.stockGuard || f.shieldBreak || f.command || f.jumpSquat || f.smashCharge ||
          f.shield || f.charge>=0 || (route && (f.y>this.terrain[route.to].y+12 || this.time>route.until))){
        brain.lowerLanding=null;return null;
      }
      if(source && route && (f.ground!==route.from || foe.ground!==route.to || route.target!==foe.index)){
        brain.lowerLanding=null;route=null;
      }
      if(!route){
        if(!source || !destination || f.attack || f.landingLag || foe.stockLift || foe.stockGuard ||
            destination.y-source.y<38 || destination.y-source.y>290)return null;
        const overlap=Math.min(source.x2,destination.x2)-Math.max(source.x1,destination.x1);
        const drop=source.thin && overlap>=44;
        // Only walk off solid ground for a nearby, lower shelf that can actually catch this dog.
        if(!drop && (source.thin || !destination.thin || overlap>0 || overlap< -65))return null;
        route=brain.lowerLanding={from:f.ground,to:foe.ground,target:foe.index,drop,until:this.time+3};
      }
      const landing=this.terrain[route.to],from=this.terrain[route.from];
      const rivalThere=foe.index===route.target && foe.ground===route.to;
      const aim=rivalThere?foe.x:(landing.x1+landing.x2)/2;
      const margin=Math.min(30,(landing.x2-landing.x1)/3);
      const goal=clamp(aim,landing.x1+margin,landing.x2-margin);
      if(source && route.drop){
        const lane=clamp(goal,from.x1+15,from.x2-15);
        if(Math.abs(f.x-lane)<22 && Math.abs(f.vx)<100){
          return perchDropInput(f);
        }
        return {...idleInput,x:clamp((lane-f.x-f.vx*.10)/35,-1,1)};
      }
      const steer=clamp((goal-f.x-f.vx*(source ? .035 : .095))/35,-1,1);
      // Tilt down enough to release the roof lip, then land on the shelf below it.
      const y=!source && !route.drop ? .64 : 0;
      if(!source && rivalThere){
        const attack=this.cpuDownAir(f,foe,landing,true);
        if(attack)return {...attack,x:steer,y};
      }
      return {...idleInput,x:steer,y};
    }
    ropeApproach(f,r,input){
      if(f.ground<0 || f.ground!==r.ground || f.attack || f.stun || f.grip || f.shield || f.command ||
        f.smashCharge || f.jumpSquat || f.floorAction || f.landingLag || f.dodge || f.stockLift ||
        r.shield || r.dodge || r.invuln || r.stockGuard || r.attack || input.shield || input.jump || input.grab)return input;
      const dir=Math.sign(r.x-f.x),gap=Math.abs(r.x-f.x),closing=(f.vx-r.vx)*dir;
      if(closing<55)return input;
      const poke=moves[f.kit.tilts.forward],tip=poke.sweetSpot.box;
      const reach=poke.box[0]+poke.box[2]+r.stats.width;
      // Estimate the rival's shoulder at the first active frame using visible movement.
      const atContact=gap-closing*poke.start;
      if(gap>=reach-10 && atContact>=tip[0]-tip[2] && atContact<=reach)
        return {...idleInput,aimStick:true,tiltMode:true,smashX:dir,tapped:{aimStick:true}};
      const jab=moves[f.kit.ground[0]].box;
      if(dir===f.face && gap<jab[0]+jab[2] && !f.run && !r.stun)
        return {...idleInput,attack:true,quickAttack:true,tapped:{attack:true}};
      return input;
    }
    cpuSeat(index){
      const f=this.dogs[index];
      if(f.absent){
        if(f.shareArmed && this.matchFrames-f.outFrame>=60 && this.donor(f))return {...idleInput,attack:true,special:true};
        return idleInput;
      }
      const rivals=this.opponents(f);
      const active=rivals.filter(r=>!r.stockLift && !r.respawning);
      const distance=r=>Math.abs(r.x-f.x)+Math.abs(r.y-f.y)*.5;
      const nearest=(best,r)=>!best || distance(r)<distance(best)?r:best;
      let pick=(active.length?active:rivals).reduce(nearest,null);
      if(!pick)return idleInput;
      let lead=0;
      if(this.clockFrames>0 && this.clockFrames<=600 && !this.suddenDeath && this.end===null &&
        f.ground>=0 && !f.stockLift && !f.stockGuard && !f.grip && !f.tumble && !f.dodge && !f.shieldBreak){
        const highest=Math.max(...rivals.map(r=>this.scoreFor(r)));
        lead=this.teamPartner?this.teamStockLead(f):this.scoreFor(f)-highest;
        // Answer a nearby fighter first, even when the stock leader is across the stage.
        const threats=active.filter(r=>Math.abs(r.y-f.y)<100 &&
          Math.abs(r.x-f.x)<=Math.max(125,85+r.stats.width+Math.abs(r.vx)*.2));
        if(threats.length){pick=threats.reduce(nearest,null);lead=0;}
        else if(lead<0){
          const contenders=active.filter(r=>(this.teamPartner || this.scoreFor(r)===highest) && !r.invuln && !r.stockGuard);
          // A battered opponent is worth a short detour when either KO would tie the score.
          const approach=r=>distance(r)-Math.min(160,r.damage);
          if(contenders.length)pick=contenders.reduce((best,r)=>approach(r)<approach(best)?r:best);
          else lead=0;
        }
      }
      const seat=this.seats[index],previous=this.bot,previousLevel=this.cpuLevel;
      const level=seat.source==='cpu' && Object.hasOwn(window.DogFight.cpuLevels,seat.cpuLevel)?seat.cpuLevel:'arcade';
      let brain=this.brains[index];
      if(level!=='arcade'){
        // The opponent who missed a swing owns that read, even when a teammate wears the same coat.
        if(brain.opponent!==undefined && brain.opponent!==pick.index)brain=this.brains[index]=this.seatBrain(seat);
        brain.opponent=pick.index;
      }
      this.bot=brain;this.cpuLevel=level;
      try{
        if(this.rivalLaunchControl && level==='rival' && f.tumble?.pending && (this.hitStop || f.contactTime)){
          // Keep the launch choice through the freeze, even if another dog becomes the nearest opponent.
          const fall=f.tumble;
          if(!fall.defensiveAim)fall.defensiveAim=this.cpuLaunchAim(f);
          const releasing=(this.hitStop || f.contactTime)<=1/60+1e-8 && this.finalHitHold<=0;
          if(releasing && fall.willTech && !f.techLock && !f.prev.shield && this.impactSurface(f,{x:0,y:1})>=0)
            return {...idleInput,y:1,shield:true,tapped:{shield:true}};
          return {...idleInput,...fall.defensiveAim};
        }
        if(lead){
          const position=this.clockPositionInput(f,pick,this.terrain[f.ground],lead);
          if(position)return position;
        }
        if(brain.coverTech){
          const cover=this.coverLanding(f,pick,brain.coverTech);
          if(cover)return cover;
        }
        if(this.layout?.id==='foundry' && (f.ground===4 || this.bot.cageExit)){
          const exit=this.cageExitInput(f,pick,active);if(exit)return exit;
        }
        if(brain.deckRoutes && this.layout?.id==='foundry'){
          const crossing=this.crossGrate(f,pick);if(crossing)return crossing;
        }
        if(this.layout?.id==='garden'){
          const crossing=this.gardenCrossing(f,pick);if(crossing)return crossing;
        }
        if(this.layout?.id==='wharf'){
          const crossing=this.wharfCrossing(f,pick);
          if(crossing){this.bot.boatReturn=0;return crossing;}
          const rescue=this.wharfRecovery(f,pick);if(rescue)return rescue;
        }
        if(this.layout?.id==='signal'){
          const climb=this.signalClimb(f,pick);if(climb)return climb;
        }
        if(this.layout){
          const lower=this.lowerLandingInput(f,pick);
          if(lower)return lower;
        }
        const input=this.cpu(1/60,f,pick);
        // Finish a spent recovery on the pier before chasing a rival back over the channel.
        if(brain.checkFooting && this.layout?.id==='wharf' && f.usedUp && f.ground<0 && !f.jumps &&
            input.attack && input.y>0 && moves[f.kit.air.down].plunge &&
            !f.tumble && !f.stun && !f.ledge && !f.dodge && !f.wallAction && !f.attack && !f.grip && f.vy>=0){
          const [west,east]=this.terrain;
          const dir=f.x<(west.x2+east.x1)/2?1:-1;
          const lip=dir>0?west.x2:east.x1;
          if(f.y<west.y && Math.abs(f.x-lip)<35 && input.x*dir>0 && pick.x>west.x2 && pick.x<east.x1 &&
              (f.vx*dir>0 || f.y>west.y-100))return {...idleInput,x:-dir};
        }
        return f.kind==='noodle' && level!=='rookie'?this.ropeApproach(f,pick,input):input;
      }finally{this.bot=previous;this.cpuLevel=previousLevel;}
    }
    step(dt,...inputs){
      const move=movingTerrain[this.layout?.id];
      if(move)this.layout.terrain=move(this.time+dt);
      super.step(dt,...inputs);
      this.heldSeats=0;
      if(move)this.layout.terrain=this.terrain;
    }
    frame(inputs){
      if(this.teamPartner && this.end===null)this.shareStocks(inputs);
      this.step(1/60,inputs[0],inputs.slice(1));
    }
  }
  const {pack,unpack,validInput,heldInput}=window.DogOnline;
  // Every peer advances its own fighter immediately. The second world advances only
  // when every seat's real input for that frame has arrived over the reliable channel.
  function groupResult(world,seats,mode,side,round=1){
    if(world.end===null)return null;
    // Save seat numbers and fighters, never room addresses, nicknames or controller IDs.
    return {group:1,mode,side,round,time:Date.now(),stage:world.layout?.id || world.stage,
      frames:world.matchFrames,winner:world.end,reason:world.endReason || 'ko',timed:!!world.timePoints,
      players:world.standings().map(row=>{
        const seat=seats[row.seat];
        return {seat:row.seat,slot:seat.slot ?? row.seat,kind:seat.dog,cpu:seat.source==='cpu',
          coat:world.coatFor(row.seat),team:world.team(world.dogs[row.seat]) || '',
          place:row.place,kos:row.kos,falls:row.selfKOs,score:world.timePoints?.[row.seat] ?? row.stocks};
      })};
  }
  // Hash confirmed simulation values only. Presentation, names and predicted frames differ locally.
  function confirmedStamp(world,checkScore=false){
    let hash=2166136261;
    const add=n=>{hash=Math.imul(hash^(n|0),16777619);};
    add(world.matchFrames);add(world.clockFrames);add(world.end??-2);
    add(world.suddenDeath?.round);add(world.suddenDeath?.contenders);
    for(const f of world.dogs){
      add(f.index);add(f.stocks);add(world.timePoints?.[f.index]);add(f.absent);
      add(f.ground);add(f.face);add(f.jumps);add(f.grip?.target??-1);
      for(const n of [f.x,f.y,f.vx,f.vy,f.damage,f.stun,f.shieldHP])add(Math.round(n*256));
      for(const c of f.attack?.moveId || '')add(c.charCodeAt(0));
    }
    if(checkScore){
      // Old clients only compare movement. New rooms also agree on
      // KO credits, tied places and scores before publishing a result.
      add(world.teamPartner);add(world.stockLosses.length);
      for(const loss of world.stockLosses){
        add(loss.frame);add(loss.seat);add(loss.by??-1);add(loss.place);
      }
      for(const place of world.timePlaces||[])add(place);
      for(const c of world.endReason||'')add(c.charCodeAt(0));
      for(const f of world.dogs){
        add(f.lastContact?.by??-1);add(f.lastContact?.frame??-1);
      }
    }
    return hash>>>0;
  }
  class PackRollback {
    constructor(seats,stage,seed,mine,send,openingFrames=0,crowdHits=true,partner=0,minutes=0,fighterTilts=true,combatRevision=2,stocks=3,fighterAerials=true,fighterSmashes=true,shoulderContact=true,fighterFootwork=true,rimSetup=true,edgeHops=true,fighterLedges=true,chargedOpeners=true,groundCombat=true,grappleKits=true,defenseKits=true){
      this.world=new PackBattle(seats,stage,seed,stocks,partner,minutes,fighterTilts,combatRevision,fighterAerials,fighterSmashes,shoulderContact,fighterFootwork,rimSetup,edgeHops,fighterLedges,chargedOpeners,groundCombat,grappleKits,defenseKits);
      this.known=new PackBattle(seats,stage,seed,stocks,partner,minutes,fighterTilts,combatRevision,fighterAerials,fighterSmashes,shoulderContact,fighterFootwork,rimSetup,edgeHops,fighterLedges,chargedOpeners,groundCombat,grappleKits,defenseKits);
      this.world.crowdHits=this.known.crowdHits=seats.length>=3 && crowdHits;
      this.mine=mine;this.send=send;this.count=seats.length;this.slowRoom=false;
      this.openingFrames=openingFrames;this.head=0;this.confirmed=0;this.rows=new Map();this.predicted=new Map();
      this.held=seats.map(()=>pack({}));
    }
    receive(seat,frame,value){
      if(!Number.isInteger(seat)||seat<0||seat>=this.count||!Number.isSafeInteger(frame)||frame<this.confirmed||
        frame>this.confirmed+48||!validInput(value,true))return false;
      const row=this.rows.get(frame)||Array(this.count).fill(null);
      if(row[seat])return false;
      row[seat]=frame<this.openingFrames?pack(idleInput):value.slice();this.rows.set(frame,row);return true;
    }
    get displayWorld(){
      const ahead=this.world.suddenDeath,confirmed=this.known.suddenDeath;
      if((this.world.end!==null && this.known.end===null) ||
          ahead?.round!==confirmed?.round || ahead?.contenders!==confirmed?.contenders)return this.known;
      return this.world;
    }
    get waiting(){
      // Two guest links can exhaust eight frames. Extend only on a slow
      // group route. A brief loss on a fast link should not pull dogs farther
      // out of position. Scores and the countdown still require confirmation.
      const opening=this.confirmed<this.openingFrames;
      const limit=this.count>2 && this.slowRoom && !opening?12:8;
      return this.head-this.confirmed>=limit || (opening && this.head===this.openingFrames);
    }
    run(world,row,n,review){
      if(n<this.openingFrames || world.end!==null)return;
      review?.before(world);
      world.frame(row.map(unpack));
      review?.after(world,row);
    }
    predictions(n,last){
      return this.held.map((_,i)=>this.rows.get(n)?.[i] || heldInput(last[i]));
    }
    confirm(){
      let correct=false;
      while(this.confirmed<this.head){
        const row=this.rows.get(this.confirmed);
        if(!row?.every(Boolean))break;
        const guess=this.predicted.get(this.confirmed);
        if(!correct)correct=row.some((v,i)=>v.some((x,j)=>guess[i][j]!==x));
        this.run(this.known,row,this.confirmed,this.review);this.held=row.map(heldInput);
        this.rows.delete(this.confirmed);this.predicted.delete(this.confirmed++);
        if(this.onCheck && this.confirmed%120===0 && this.known.end===null)this.onCheck(this.confirmed,confirmedStamp(this.known,this.checkScore));
      }
      if(correct){
        this.world.copyFightFrom(this.known);
        let last=this.held;
        for(let n=this.confirmed;n<this.head;n++){
          last=this.predictions(n,last);this.predicted.set(n,last);this.run(this.world,last,n);
        }
      }
    }
    tick(input){
      this.confirm();
      if(this.waiting || this.known.end!==null)return false;
      const n=this.head, value=pack(n<this.openingFrames?idleInput:input,true);
      this.receive(this.mine,n,value);this.send(n,value);
      const row=this.predictions(n,this.predicted.get(n-1)||this.held);
      this.predicted.set(n,row);this.run(this.world,row,n);this.head++;this.confirm();return true;
    }
  }
  window.DogPack={roster,seatTag,seatCoat,stockCounts,stockMinutes,validMinutes,teamFor,teamColors,validPartner,stages,stageCatalog,signalTerrain,wharfTerrain,stageIdsForPlayers,onlineStageIds:stageIdsForPlayers,cleanName,smashExchange,PackBattle,PackRollback,groupResult,confirmedStamp,idleInput};
})();
