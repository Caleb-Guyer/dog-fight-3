(() => {
  'use strict';
  const {idleInput}=window.DogFight;
  const roles={
    crossing:{title:'Guard the crossing',brief:'Pip is coming from the opposite roof. Hit him after takeoff and before he lands on yours.'},
    take:{title:'Take the ledge',brief:'Drift to the occupied inside edge, then climb onto that roof.'},
    escape:{title:'Recover after a bump',brief:'Another dog takes your ledge. Jump or use your recovery to land on either roof.'}
  };
  class FoundryPractice {
    constructor(world,role,roof){
      this.role=role;this.roof=roof;
      const [player,other,guard]=world.dogs,p=world.terrain[roof],inward=roof===0?-1:1;
      this.edge={index:roof,left:roof===1,x:roof===0?p.x2:p.x1,y:p.y};
      this.inward=inward;this.frames=0;this.caught=false;this.cover=0;
      const holder=role==='escape'?player:other,returner=role==='escape'?other:player;
      world.hangLedge(holder,this.edge);
      Object.assign(returner,{x:this.edge.x-inward*(role==='escape'?17:46),y:p.y+(role==='escape'?19:-17),
        ground:-1,face:inward,vx:0,vy:70,jumps:1,coyote:0});
      Object.assign(guard,{x:this.edge.x+inward*80,y:p.y,ground:roof,face:-inward});
    }
    get cue(){
      if(this.onCage)return this.role==='escape'?'Jump from the cage to either roof':'Jump from the cage toward the marked ledge';
      if(this.role==='escape')return 'Land on either roof';
      return this.caught?'Get up past the guard':'Drift to the marked ledge';
    }
    step(world,input){
      const [player,other]=world.dogs;
      // The guard covers one get-up with a tilt. Waiting, jumping or rolling are real alternatives.
      if(this.caught || this.role==='escape')this.cover++;
      const guard=this.cover===24?{...idleInput,x:-this.inward*.45,attack:true}:idleInput;
      const openingBump=this.role==='escape' && this.frames===0;
      world.frame([openingBump?idleInput:input,openingBump||other.ledge?idleInput:{...idleInput,x:-this.inward},guard]);
      this.frames++;
      if(player.ledge?.index===this.roof && player.ledge.left===this.edge.left)this.caught=true;
      if(player.stocks<1 || player.absent)return 'fall';
      this.onCage=player.ground===4;
      const landed=world.terrain[player.ground];
      if(landed && !landed.thin && !player.floorAction && !player.stun && !player.tumble &&
          (this.role==='escape' || (this.caught && player.ground===this.roof)))return 'clear';
      if(this.frames>=480)return 'timeout';
      return '';
    }
  }
  class FoundryCrossing {
    constructor(world,roof){
      this.role='crossing';this.roof=roof;this.frames=0;this.airborne=false;this.intercepted=false;this.landed=false;
      const towardGap=roof===0?1:-1;
      const home=world.terrain[roof],away=world.terrain[1-roof];
      const lip=roof===0?home.x2:home.x1,farLip=roof===0?away.x1:away.x2;
      this.edge={x:lip,y:home.y,left:roof===1};
      const [player,runner]=world.dogs;
      Object.assign(player,{x:lip-towardGap*30,y:home.y,ground:roof,face:towardGap});
      Object.assign(runner,{x:farLip+towardGap*125,y:away.y,ground:1-roof,face:-towardGap});
      const emit=world.emit;
      world.emit=(type,event)=>{
        if(type==='land' && event.f===runner && runner.ground===roof)this.landed=true;
        if(type==='hit' && this.airborne && !this.landed && event.owner===player && event.f===runner)this.intercepted=true;
        emit(type,event);
      };
    }
    get cue(){return this.airborne?'Catch Pip before he lands':'Watch the far lip';}
    step(world,input){
      const [player,runner]=world.dogs;
      world.frame([input,world.cpuSeat(1)]);this.frames++;
      if(this.intercepted)return 'clear';
      if(player.absent || runner.absent)return 'fall';
      if(this.landed || runner.ground===this.roof)return 'landed';
      if(runner.ground<0)this.airborne=true;
      return this.frames>=360?'timeout':'';
    }
  }
  Object.assign(window.DogPack,{FoundryPractice,FoundryCrossing,ledgePracticeRoles:roles});
})();
