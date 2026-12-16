(() => {
  'use strict';
  const {idleInput}=window.DogFight;
  const roles={
    exit:{title:'Find the open roof',brief:'Land on the inspection cage. Look for Brisket, then jump and steer toward the other roof.'},
    cage:{title:'Hold the cage',brief:'Brisket will run off the roof toward you. Aim Up and tap Attack as he drops, or shield the hit and counter before he takes the cage.'},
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
      // The lesson is one roof-to-roof jump. Save the two-hop grate route for free fights.
      world.brains[runner.index].deckRoutes=false;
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
  class FoundryExit {
    constructor(world,guarded){
      this.role='exit';this.guarded=guarded;this.frames=0;this.onCage=false;this.hit=false;
      const [player,guard]=world.dogs,cage=world.terrain[4],roof=world.terrain[guarded],dir=guarded?1:-1;
      Object.assign(player,{ground:-1,x:(cage.x1+cage.x2)/2,y:cage.y-35,vy:120,jumps:0,coyote:0,face:dir});
      Object.assign(guard,{ground:guarded,x:(guarded?roof.x1:roof.x2)+dir*60,y:roof.y,face:-dir});
      const emit=world.emit;
      world.emit=(type,event)=>{
        if(type==='hit' && event.owner===guard && event.f===player)this.hit=true;
        emit(type,event);
      };
    }
    get cue(){return this.onCage?'Jump toward the open roof':'Land on the cage';}
    step(world,input){
      const [player,guard]=world.dogs,roof=world.terrain[this.guarded];
      const close=this.onCage && player.ground!==4 && Math.abs(player.x-guard.x)<100 && player.y<roof.y+55;
      const guardInput=close && !guard.attack?{...idleInput,y:1,attack:true,tapped:{attack:true}}:idleInput;
      world.frame([input,guardInput]);this.frames++;
      if(player.absent)return 'fall';
      if(this.hit)return 'caught';
      if(player.ground===4)this.onCage=true;
      if(player.ground===0 || player.ground===1){
        if(!this.onCage)return 'skipped';
        return player.ground===this.guarded?'covered':'clear';
      }
      return this.frames>=360?'timeout':'';
    }
    feedback(result){
      const open=this.guarded?'left':'right';
      if(result==='clear')return ['Back in the fight','You landed on the cage and took the open '+open+' roof.'];
      if(result==='caught' || result==='covered')return ['Brisket covered that roof','Jump from the cage toward the '+open+' roof.'];
      if(result==='skipped')return ['Missed the cage','Land on the small platform first to get your jumps back.'];
      return [result==='fall'?'Missed the landing':'Try the exit again',this.onCage?
        'Hold Jump and steer toward the '+open+' roof.':'Let your dog fall onto the inspection cage.'];
    }
  }
  class FoundryCage {
    constructor(world,roof){
      this.role='cage';this.frames=0;this.landedAt=null;this.blocked=false;this.result='';
      this.cue='Watch the '+(roof?'right':'left')+' roof';
      const [player,attacker]=world.dogs,cage=world.terrain[4],deck=world.terrain[roof],dir=roof?-1:1;
      Object.assign(player,{x:(cage.x1+cage.x2)/2,y:cage.y,ground:4,face:-dir});
      Object.assign(attacker,{x:(roof?deck.x1:deck.x2)-dir*140,y:deck.y,ground:roof,face:dir});
      const emit=world.emit;
      world.emit=(type,e)=>{
        emit(type,e);
        if(this.result)return;
        if(type==='land' && e.f===attacker && attacker.ground===4)this.landedAt??=this.frames;
        if(e.f===player && (type==='block' || type==='parry') && e.owner===attacker){
          this.blocked=true;this.cue='Counter before Brisket recovers';
        }
        if(type!=='hit')return;
        if(e.owner===attacker && e.f===player)this.result='hit';
        if(e.owner===player && e.f===attacker){
          if(this.blocked)this.result='counter';
          else if(attacker.ground<0 && this.landedAt===null)this.result='intercept';
          else this.result=attacker.ground===4?'landed':'early';
        }
      };
    }
    step(world,input){
      this.frames++;
      const [player,attacker]=world.dogs;
      world.frame([input,world.cpuSeat(1)]);
      if(this.result)return this.result;
      if(player.absent || player.y>world.terrain[4].y+45)return 'fell';
      if(!this.blocked && attacker.ground<0)this.cue='Brisket is dropping';
      if(attacker.ground===4)this.landedAt??=this.frames;
      if(this.landedAt!==null && !this.blocked)return 'landed';
      return (this.landedAt!==null && this.frames-this.landedAt>40) || this.frames>=300?'late':'';
    }
    feedback(result){
      if(result==='intercept')return ['Drop intercepted','You hit Brisket before he landed on the cage.'];
      if(result==='counter')return ['Shield counter','You blocked the drop and hit Brisket during his landing.'];
      if(result==='hit')return ['Brisket got through','Watch his feet leave the roof. Aim Up and tap Attack, or shield as he falls.'];
      if(result==='fell')return ['Missed the cage','Hold your position on the cage while Brisket approaches.'];
      if(result==='early')return ['Wait for the drop','Let Brisket step off the roof before your hit connects.'];
      return [this.blocked?'Counter missed':'Brisket landed',this.blocked?'Release Shield after contact and attack during his landing.':'Cover the air above the cage or shield just before contact.'];
    }
  }
  class LanternReturn {
    constructor(world,right){
      this.frames=0;this.right=right;this.basket=right?2:1;this.landed=false;
      const [player,rival]=world.dogs,deck=world.terrain[0];
      for(const [dog,fromRight] of [[player,right],[rival,!right]]){
        const dir=fromRight?-1:1;
        Object.assign(dog,{x:fromRight?world.stageWidth+45:-45,y:deck.y-8,ground:-1,
          vx:-dir*85,vy:100,face:dir,jumps:1});
      }
      world.dogs[2].x=world.stageWidth/2-66;world.dogs[3].x=world.stageWidth/2+66;
      this.cue='P1 · Drift '+(right?'left':'right')+' and use your air jump.';
    }
    step(world,input){
      this.frames++;
      const f=world.dogs[0];
      world.frame([input,...world.dogs.slice(1).map(r=>world.cpuSeat(r.index))]);
      if(f.absent)return 'fall';
      if(f.ground===this.basket){
        this.landed=true;this.cue='On the basket · Jump inward to the bridge.';
      }else if(f.ledge)this.cue='At the ledge · Climb onto the bridge.';
      else if(!this.landed && !f.jumps && f.ground<0 && !f.tumble){
        this.cue='Brake above the lantern to land on the basket.';
      }
      if(f.ground===0)return this.landed?'basket':'bridge';
      return this.frames>=480?'time':'';
    }
    feedback(outcome){
      if(outcome==='basket')return ['Lantern return','You landed on the basket and jumped back to the bridge.'];
      if(outcome==='bridge')return ['Back on the bridge','You took the direct route. For a lower return, ease off the stick above the lantern.'];
      if(this.landed)return ['Reached the basket','Jump toward the bridge. If you catch the ledge, climb or roll onto the deck.'];
      return [outcome==='fall'?'Missed the bridge':'Time up','Steer inward and use your air jump before you drop below the basket.'];
    }
  }
  Object.assign(window.DogPack,{LanternReturn,FoundryPractice,FoundryCrossing,FoundryCage,FoundryExit,ledgePracticeRoles:roles});
})();
