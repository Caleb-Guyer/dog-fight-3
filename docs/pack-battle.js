(() => {
  'use strict';
  const {Battle, fighters, kits, specials, moves, newFighter, seededRandom, idleInput} = window.DogFight;
  const original = Object.fromEntries(Object.entries(fighters).map(([id,d]) => [id,{
    base:id, name:d.name, breed:d.breed, style:d.style, tip:d.strength, color:d.color
  }]));
  const roster = {...original,
    fern:{base:'pip', name:'Fern', breed:'Whippet', style:'Whiff punisher', color:'#a9dc94',
      tip:'Slip backward with Neutral Special, then spring into the gap with Side Special.'},
    otis:{base:'brisket', name:'Otis', breed:'Old English sheepdog', style:'Crowd control', color:'#e6b1ba',
      tip:'Plant your feet with Down Special. The late shockwave covers both sides.'}
  };
  function platform(x1,x2,y,thin=true){return {x1,x2,y,thin};}
  function arena(name,length,terrain,marks,sky,far,steel,trim){
    const walls=terrain.filter(p=>!p.thin).flatMap(p=>[{x:p.x1,left:true,top:p.y,bottom:p.y+56},{x:p.x2,left:false,top:p.y,bottom:p.y+56}]);
    return {name,length,terrain,spawns:marks.map(x=>({x,ground:0})),walls,sky,far,steel,trim};
  }
  const stages={
    viaduct:arena('Lantern Viaduct',1690,[platform(160,1530,490,false),platform(300,560,386),platform(710,980,318),platform(1130,1390,386)],
      [510,1180,340,1350],'#253951','#3d5365','#365257','#f8ba64'),
    foundry:arena('Lowbell Foundry',1810,[platform(185,1625,492,false),platform(376,681,338),platform(790,1018,407),platform(1130,1435,338)],
      [640,1170,370,1440],'#372d47','#5c4052','#634b59','#95d7bd')
  };
  // New attacks use the same frame-based hit and shield resolution as the original cast.
  const newKits={fern:structuredClone(kits.pip),otis:structuredClone(kits.brisket)};
  function strike(id,label,frames,box,dmg,base,growth,angle,extra={}){
    const [startup,active,recovery]=frames;
    return {label,frames,box,dmg,base,growth,angle,start:startup/60,active:active/60,end:(startup+active+recovery)/60,...extra};
  }
  function signature(skin,side,...args){
    const id=skin+side;
    specials[id]=strike(id,...args);
    newKits[skin].specials[side]=id;
  }
  signature('fern','neutral','False Start',[7,4,10],[32,-36,26,19],6,96,2.8,30);
  signature('fern','side','Needle Run',[5,9,13],[45,-38,29,19],9,158,4.2,25);
  signature('fern','up','Switchback',[3,8,16],[14,-53,21,32],6,142,3.3,68);
  signature('fern','down','Heel Scythe',[7,5,12],[30,-15,39,17],8,140,3.5,62);
  signature('otis','neutral','Dinner Gong',[9,8,18],[12,-42,57,36],11,180,4.6,55,{around:true});
  signature('otis','side','Wool Bale',[10,12,16],[43,-35,44,30],13,198,4.5,38);
  signature('otis','up','Boiler Lift',[6,10,17],[0,-60,44,37],9,165,4.2,84,{around:true});
  signature('otis','down','Floor Shaker',[15,6,22],[0,-15,87,20],15,232,4.8,72,{around:true});
  for(const [skin,id,label,frames,box,damage,angle] of [
    ['fern','fernLance','Whistle Lance',[4,3,7],[47,-34,26,14],6,28],
    ['otis','otisRake','Wool Rake',[8,6,12],[30,-28,45,24],10,52]
  ]){
    moves[id]=strike(id,label,frames,box,damage,150,3.9,angle);
    newKits[skin].tilts.forward=id;
  }
  const stats={fern:{...fighters.pip,speed:422,jump:702,weight:.80},
    otis:{...fighters.brisket,speed:255,jump:619,weight:1.32}};
  const cleanName = value => typeof value==='string' ? value.normalize('NFKC').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().replace(/\s+/g,' ').slice(0,16) : '';
  class PackBattle extends Battle {
    constructor(seats,stage,seed){
      super({p1:roster[seats[0].dog].base,p2:roster[seats[1].dog].base,mode:'local',stage:'nightmail',layout:stages[stage],
        minutes:0,lesson:0,fetch:false,itemDrops:false},()=>{},seededRandom(seed));
      this.seats=seats.map(s=>({...s}));
      this.matchCard=null;
      this.clockFrames=null;
      this.dogs=seats.map((s,i)=>newFighter(roster[s.dog].base,i));
      this.dogs.forEach(f=>this.spawn(f,false));
    }
    spawn(f,ko){
      super.spawn(f,ko);
      const seat=this.seats?.[f.index];
      if(!seat)return;
      f.skin=seat.dog;
      if(newKits[f.skin]){f.stats=stats[f.skin];f.kit=newKits[f.skin];}
      f.face=this.layout.spawns[f.index].x < this.stageWidth/2 ? 1 : -1;
      if(f.stockLift)f.x=f.stockLift.x=this.layout.spawns[f.index].x;
    }
    coatFor(i){return this.seats?.slice(0,i).filter(s=>s.dog===this.seats[i].dog).length || 0;}
    opponents(f){return this.dogs.filter(r=>r!==f && !r.absent);}
    separateGroundedFighters(){
      for(let i=0;i<this.dogs.length;i++)for(let j=i+1;j<this.dogs.length;j++){
        if(!this.dogs[i].absent && !this.dogs[j].absent)super.separateGroundedFighters(this.dogs[i],this.dogs[j]);
      }
    }
    knockouts(out){
      for(const f of out){
        this.loseStock(f);
        if(f.stocks>0)this.spawn(f,true);
        else{
          if(f.grip)this.breakGrapple(false);
          Object.assign(f,{absent:true,x:-4096,y:0,ground:-1,attack:null,respawning:Infinity,invuln:Infinity});
        }
      }
      const left=this.dogs.filter(f=>!f.absent);
      if(left.length===1)this.finishMatch(left[0].index,'ko');
      if(!left.length){this.end=-1;this.endReason='draw';}
    }
    special(f,command){
      const previous=f.attack;
      super.special(f,command);
      const a=f.attack;
      if(!a || previous===a || !newKits[f.skin])return;
      const side=a.specialSide;
      if(side==='up' || side==='side' || (side==='neutral' && f.skin==='fern')){
        const velocity=f.skin==='fern' ? {up:[320,-780],side:[590,-82],neutral:[-345,-96]} :
          {up:[80,-880],side:[390,-155]};
        const [x,y]=velocity[side];f.ground=-1;f.vx=x*(side==='up' ? command.face || f.face : f.face);f.vy=y;
        a.motionLocked=true;f.cutJump=false;
      }else if(side==='down'){f.vx=0;if(f.ground<0)f.vy=f.skin==='otis'?790:590;}
    }
    frame(inputs){this.step(1/60,inputs[0],inputs.slice(1));}
  }
  const {pack,unpack,validInput,heldInput}=window.DogOnline;
  // Every peer advances its own fighter immediately. The second world advances only
  // when every seat's real input for that frame has arrived over the reliable channel.
  class PackRollback {
    constructor(seats,stage,seed,mine,send){
      this.world=new PackBattle(seats,stage,seed);
      this.known=new PackBattle(seats,stage,seed);
      this.mine=mine;this.send=send;this.count=seats.length;
      this.head=0;this.confirmed=0;this.rows=new Map();this.predicted=new Map();
      this.held=seats.map(()=>pack({}));
    }
    receive(seat,frame,value){
      if(!Number.isInteger(seat)||seat<0||seat>=this.count||!Number.isSafeInteger(frame)||frame<this.confirmed||
        frame>this.confirmed+48||!validInput(value,true))return false;
      const row=this.rows.get(frame)||Array(this.count).fill(null);
      if(row[seat])return false;
      row[seat]=value.slice();this.rows.set(frame,row);return true;
    }
    run(world,row){world.frame(row.map(unpack));}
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
        this.run(this.known,row);this.held=row.map(heldInput);
        this.rows.delete(this.confirmed);this.predicted.delete(this.confirmed++);
      }
      if(correct){
        this.world.copyFightFrom(this.known);
        let last=this.held;
        for(let n=this.confirmed;n<this.head;n++){
          last=this.predictions(n,last);this.predicted.set(n,last);this.run(this.world,last);
        }
      }
    }
    tick(input){
      this.confirm();
      if(this.head-this.confirmed>=8 || this.known.end!==null)return false;
      const n=this.head, value=pack(input,true);
      this.receive(this.mine,n,value);this.send(n,value);
      const row=this.predictions(n,this.predicted.get(n-1)||this.held);
      this.predicted.set(n,row);this.run(this.world,row);this.head++;this.confirm();return true;
    }
  }
  window.DogPack={roster,stages,cleanName,PackBattle,PackRollback,idleInput};
})();
