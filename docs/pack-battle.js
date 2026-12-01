(() => {
  'use strict';
  const {Battle, fighters, kits, specials, moves, newFighter, seededRandom, idleInput} = window.DogFight;
  const roster=Object.fromEntries(Object.entries(fighters).map(([id,d])=>[id,{
    base:d.base||id,name:d.name,breed:d.breed,style:d.style,tip:d.tip,color:d.color
  }]));
  function platform(x1,x2,y,thin=true){return {x1,x2,y,thin};}
  function arena(name,length,terrain,marks,sky,far,steel,trim){
    const walls=terrain.filter(p=>!p.thin).flatMap(p=>[{x:p.x1,left:true,top:p.y,bottom:p.y+56},{x:p.x2,left:false,top:p.y,bottom:p.y+56}]);
    return {name,length,terrain,spawns:marks.map(x=>({x,ground:0})),returnToSpawn:true,walls,sky,far,steel,trim};
  }
  const stages={
    viaduct:arena('Lantern Viaduct',1690,[platform(160,1530,490,false),platform(300,560,386),platform(710,980,318),platform(1130,1390,386)],
      [510,1180,340,1350],'#253951','#3d5365','#365257','#f8ba64'),
    foundry:arena('Lowbell Foundry',1810,[platform(185,1625,492,false),platform(376,681,338),platform(790,1018,407),platform(1130,1435,338)],
      [640,1170,370,1440],'#372d47','#5c4052','#634b59','#95d7bd'),
    signal:arena('Signal Crossing',1980,[platform(150,1830,496,false),platform(340,605,389),platform(810,1170,343),platform(1375,1640,389)],
      [750,1230,415,1565],'#36475d','#536d74','#454d5b','#efbb66')
  };
  const cleanName = value => typeof value==='string' ? value.normalize('NFKC').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().replace(/\s+/g,' ').slice(0,16) : '';
  class PackBattle extends Battle {
    constructor(seats,stage,seed,stocks=3){
      super({p1:roster[seats[0].dog].base,p2:roster[seats[1].dog].base,mode:'local',stage:'nightmail',layout:stages[stage],
        minutes:0,lesson:0,fetch:false,itemDrops:false},()=>{},seededRandom(seed));
      this.seats=seats.map(s=>({...s}));
      this.matchCard=null;
      this.clockFrames=null;
      this.dogs=seats.map((s,i)=>newFighter(roster[s.dog].base,i));
      this.dogs.forEach(f=>{f.stocks=stocks;this.spawn(f,false);});
      this.brains=this.dogs.map(()=>structuredClone(this.bot));
    }
    spawn(f,ko){
      super.spawn(f,ko);
      const seat=this.seats?.[f.index];
      if(!seat)return;
      f.skin=seat.dog;
      if(fighters[f.skin].base){f.stats=fighters[f.skin];f.kit=kits[f.skin];}
      f.face=this.layout.spawns[f.index].x < this.stageWidth/2 ? 1 : -1;
    }
    coatFor(i){return this.seats?.slice(0,i).filter(s=>s.dog===this.seats[i].dog).length || 0;}
    opponents(f){return f.absent?[]:this.dogs.filter(r=>r!==f && !r.absent);}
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
    cpuSeat(index){
      const f=this.dogs[index];
      if(f.absent)return idleInput;
      const rivals=this.opponents(f);
      const pick=rivals.reduce((best,r)=>!best || Math.abs(r.x-f.x)+Math.abs(r.y-f.y)*.5 < Math.abs(best.x-f.x)+Math.abs(best.y-f.y)*.5 ? r : best,null);
      if(!pick)return idleInput;
      const previous=this.bot;
      this.bot=this.brains[index];
      try{return this.cpu(1/60,f,pick);}finally{this.bot=previous;}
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
