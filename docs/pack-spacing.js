(() => {
  'use strict';
  const {idleInput}=window.DogFight;
  function placeLassoReturn(world,slot,right){
    const noodle=world.dogs[slot],guard=world.dogs[1-slot],floor=world.terrain[0];
    const inward=right?-1:1,lip=right?floor.x2:floor.x1;
    Object.assign(noodle,{x:lip-inward*220,y:floor.y+50,vx:inward*160,vy:140,ground:-1,
      jumps:0,coyote:0,usedDodge:true,face:inward,invuln:0});
    Object.assign(guard,{x:lip+inward*52,y:floor.y,ground:0,face:-inward,invuln:0});
  }
  class LassoReturn {
    constructor(world,guided,right){
      placeLassoReturn(world,0,right);
      this.guided=guided;this.right=right;this.frames=0;this.started=false;
      this.cue='Drift '+(right?'left':'right')+' toward the roof.';
    }
    step(world,input){
      const f=world.dogs[0],anchor=world.lassoAnchor(f);
      if(this.guided && !this.started && !input.x && !input.special && !input.tapped?.special)return;
      this.started=true;
      if(anchor && !f.usedUp && !f.attack){
        this.cue='In reach. Aim up and tap Special.';
        if(this.guided && !(input.special || input.tapped?.special))return;
      }
      world.frame([input,idleInput]);this.frames++;
      if(f.attack?.moveId==='noodleLasso'){
        if(f.attack.anchor){
          this.hooked=true;this.cue='Hooked! Let the rope pull you in.';
        }else{
          this.missedAt??=this.frames;this.cue='The rope fell short.';
        }
      }
      if(this.missedAt && this.frames-this.missedAt>=18)return 'miss';
      if(this.hooked && f.ledge)return 'clear';
      if(world.end!==null || f.stocks===0 || this.frames>=180)return 'fall';
    }
    feedback(result){
      if(result==='clear')return ['Caught the ledge','Noodle made it back with his jump and air dodge spent.'];
      if(result==='miss')return ['The rope missed','Drift toward the roof a moment longer before casting.'];
      return ['Missed the return','Hold toward the ledge, then aim up and tap Special while the roof is in reach.'];
    }
  }
  class BenchCrossing {
    constructor(world,guided,right){
      this.guided=guided;this.dir=right?-1:1;this.start=right?2:1;this.target=right?1:2;
      const [f,r]=world.dogs,deck=world.terrain[this.start],floor=world.terrain[0];
      Object.assign(f,{x:(deck.x1+deck.x2)/2,y:deck.y,ground:this.start,face:this.dir});
      Object.assign(r,{x:f.x,y:floor.y,ground:0});
      this.cue='Run '+(right?'left':'right')+' off the bench.';
      this.jumps=0;this.airFrames=0;
      const emit=world.emit;
      world.emit=(type,e)=>{
        emit(type,e);
        if(type!=='jump' || e.f!==f || this.outcome)return;
        if(!this.jumps){
          if(!this.leftBench)this.outcome='early';
          else if(f.jumps!==1 || !f.coyote)this.outcome='late';
        }
        this.jumps++;
      };
    }
    step(world,input){
      const f=world.dogs[0];
      if(this.waiting){
        if(!(input.jump || input.shortHop || input.tapped?.jump || input.tapped?.shortHop))return null;
        this.waiting=false;
      }
      world.frame([input,idleInput]);
      if(!this.leftBench && f.teeter)this.cue='Dash toward the gap. Push the stick fully or double-tap the direction in double-tap dash mode.';
      if(!this.leftBench && f.ground<0 && !this.jumps){
        if((f.x-world.terrain[this.start][this.dir>0?'x2':'x1'])*this.dir<0)return 'outside';
        this.leftBench=true;this.waiting=this.guided;
        this.cue=f.kind==='otis'?'Aim Up and tap Jump + Attack for Bell Clapper. Keep moving across.':'Tap Jump + Attack. Keep moving toward the other bench.';
      }
      if(this.leftBench){
        this.airFrames++;
        if(f.attack?.shortHop && !this.swing){
          this.swing=true;this.cue='Keep moving. Jump again after the swing to reach the far bench.';
        }
        if(this.jumps===2)this.cue='Steer onto the far bench. Brake if you are about to pass it.';
        if(!this.outcome && (f.ground>=0 || this.airFrames>180 || world.end!==null))
          this.outcome=!this.swing?'miss':f.ground===this.target && this.jumps>=2?'clear':'landing';
      }
      return this.outcome;
    }
    feedback(result){
      if(result==='clear')return ['Across both benches','Your short-hop aerial kept an air jump for the crossing.'];
      if(result==='early')return ['Jumped from the bench','Keep running until all four paws have left the edge.'];
      if(result==='outside')return ['Other side of the bench','Run toward the gap between the benches.'];
      if(result==='late')return ['Used your air jump','Tap Jump + Attack just as your paws leave the bench.'];
      if(result==='landing')return ['Missed the far bench','Hold toward the far bench. Release Jump and press it again as the swing ends.'];
      return ['Try the takeoff again','Run off the inside edge and tap Jump + Attack together.'];
    }
  }
  class RopeIntercept {
    constructor(world,inside){
      this.inside=inside;this.frames=0;this.outcome=null;
      this.move=inside?'noodleTrip':'noodleKnotPoke';
      const [f,r]=world.dogs,deck=world.terrain[0],gap=inside?137:215;
      Object.assign(f,{x:750,y:deck.y,face:1,ground:0,invuln:0});
      Object.assign(r,{x:f.x+gap,y:deck.y,face:-1,ground:0,invuln:0});
      this.cue=inside?'Let Pip inside the rope.':'Stand your ground. Pip is coming from the right.';
      const emit=world.emit;
      world.emit=(type,e)=>{
        emit(type,e);
        if(type==='sweetSpot' && e.f===f && e.moveId===this.move)this.knot=true;
        if(type==='hit' && !this.outcome){
          if(e.f===f)this.hitByPip=true;
          if(e.f===r && e.owner===f)this.hit=e.moveId;
        }
      };
    }
    step(world,input){
      this.frames++;
      const [f,r]=world.dogs,delta=f.x-r.x,gap=Math.abs(delta);
      const advance=this.frames>=45,dir=Math.sign(delta) || r.face;
      const close=gap<=58,stepIn={...idleInput,x:dir*(close?0:.5),quickAttack:true,attack:close};
      if(!this.outcome && advance && gap<=(this.inside?99:151))
        this.cue=this.inside?'Center your direction and tap Attack.':'Tap Right + Attack together.';
      world.frame([input,advance && !this.outcome?stepIn:idleInput]);
      if(!this.outcome){
        if(this.hitByPip)this.outcome='caught';
        else if(this.hit)this.outcome=this.hit!==this.move?'other':this.inside || this.knot?'clear':'body';
        else if(this.frames>=405 || world.end!==null)this.outcome='miss';
        if(this.outcome)this.finishFrame=this.frames+20;
      }
      return this.frames>=this.finishFrame?this.outcome:null;
    }
    feedback(result){
      if(result==='clear')return this.inside?['Clean jab','Ankle Tap interrupted Pip before he could swing.']:['At full reach','The knot caught Pip for 7%.'];
      if(result==='body')return ['Too close','The middle of the rope connected. Start the poke a little earlier.'];
      if(result==='other')return ['Different move',this.inside?'Release the direction before tapping Attack for Ankle Tap.':'From a standstill, tap Right and Attack together for Knot Poke.'];
      return [result==='caught'?'Pip got through':'Try the approach again',this.inside?'Hold your ground and tap Attack as Pip reaches your paws.':'Let Pip approach. Aim toward him and tap Attack before he reaches you.'];
    }
  }
  class RimRattleDrill {
    constructor(world,mode){
      this.mode=mode;this.defend=mode!=='attack';this.frames=0;this.hits=0;this.shifted=false;
      const [clover,fern]=this.defend?[world.dogs[1],world.dogs[0]]:world.dogs;
      const floor=world.terrain[0],center=(floor.x1+floor.x2)/2;
      Object.assign(clover,{x:center-40,y:floor.y,face:1,ground:0,invuln:0});
      Object.assign(fern,{x:center+40,y:floor.y,face:-1,ground:0,invuln:0,damage:150});
      this.cue=this.defend?'Let the first tap hit. Flick right during the flash.':'Fern is at 150%. Aim down and tap Smash.';
      const emit=world.emit;
      world.emit=(type,e)=>{
        emit(type,e);
        if(this.outcome || e.f!==fern)return;
        if(type==='hitShift' && this.hits===1 && e.dx>0)this.shifted=true;
        if((type==='block' || type==='parry') && e.owner===clover)this.outcome='guard';
        if(type!=='hit' || e.owner!==clover)return;
        if(e.moveId!=='cloverRimRattle'){this.outcome='other';return;}
        const swing=clover.attack;
        if(swing && swing.time+1e-8>=swing.second.start){
          this.outcome=this.hits?'finish':'tip';this.hits++;
        }else{
          this.hits=1;
          this.cue=this.defend?'Flick right now to slip the rim.':'First hit landed.';
          if(this.mode==='guide')this.waitForShift=true;
        }
      };
    }
    step(world,input){
      if(this.waitForShift){
        if(input.x<=.55 && !input.attack)return null;
        this.waitForShift=false;
      }
      const n=this.frames++,caster=world.dogs[this.defend?1:0];
      const script=n>=38 && n<41?{...idleInput,smash:true,y:1,smashY:1}:idleInput;
      world.frame(this.defend?[input,script]:[input,idleInput]);
      if(caster.attack?.moveId==='cloverRimRattle')this.swung=true;
      if(!this.outcome && (this.swung && !caster.attack || n>=600 || world.end!==null))
        this.outcome=this.hits?(this.shifted?'escaped':'one'):'miss';
      if(this.outcome && this.doneAt===undefined)this.doneAt=n+20;
      return n>=this.doneAt?this.outcome:null;
    }
    feedback(result){
      if(result==='finish')return this.defend?['Caught by the second hit','Flick right when the first tap freezes Fern. A direction held before contact uses up the flick.']:['Both hits landed','The opening tap held Fern in reach. The second swing supplied the launch.'];
      if(result==='escaped')return ['Slipped the rim','Fern took the opening tap and shifted beyond the second swing.'];
      if(result==='tip')return ['Finisher only','The tip of the second swing reached farther than the opening hit.'];
      if(result==='guard')return ['Guarded the swing','Try taking the first tap, then flick right during impact.'];
      if(result==='one')return ['One hit landed','The second swing missed Fern.'];
      return [result==='other'?'Different move':'Out of reach',this.defend?'Start still and wait for the flash.':'From the starting spot, aim down and tap Smash.'];
    }
  }
  class SlipLeadDrill {
    constructor(world,mode){
      this.mode=mode;this.defend=mode==='defend';this.frames=0;this.airborne=false;
      this.released=false;this.swing=false;this.lift=false;this.first=false;
      const [f,r]=world.dogs,deck=world.terrain[0];
      Object.assign(f,{x:750,y:deck.y,ground:0,face:1,invuln:0});
      Object.assign(r,{x:849,y:deck.y,ground:0,face:-1,invuln:0});
      this.cue=this.defend?'Noodle will jump from your right. Let the rope catch you.':'Tap Jump for a short hop. Leave the direction centered.';
      const emit=world.emit;
      world.emit=(type,e)=>{
        emit(type,e);
        const target=world.dogs[this.defend?0:1],caster=world.dogs[this.defend?1:0];
        if(this.outcome || e.f!==target || e.owner!==caster)return;
        if(type==='hit'){
          if(e.moveId==='noodleCast')this.first=true;
          else this.outcome=this.first && e.moveId==='noodleLoopLift'?(this.defend?'caught':'clear'):'other';
        }else if(type==='block' || type==='parry'){
          this.outcome=this.first?(this.defend?'defended':'blocked'):'guarded';
        }
      };
    }
    step(world,input){
      const [player,rival]=world.dogs,n=this.frames++;
      const f=this.defend?rival:player;
      if(f.ground<0)this.airborne=true;
      const attack=input.tapped?.attack || input.attack,stick=input.aimStick;
      if(!attack && !stick)this.released=true;
      if(this.defend){
        let opponent=idleInput;
        if(n===55)opponent={...idleInput,jump:true,shortHop:true};
        if(n===77)opponent={...idleInput,aimStick:true,smashX:-1,tapped:{aimStick:true}};
        if(this.first && !this.lift && f.ground>=0 && f.landingLag<=3/60){
          this.lift=true;opponent={...idleInput,aimStick:true,tiltMode:true,smashY:-1,tapped:{aimStick:true}};
        }
        if(this.first)this.cue='Hold Shield through the landing.';
        world.frame([input,opponent]);
      }else{
        const guide=this.mode==='guide';
        if(!this.first && !this.swing && f.ground<0 && f.vy>0 && world.floorAhead(f,8/60)>=0){
          this.cue='Aim Right and tap Attack for Slip Lead.';
          if(guide && !(this.released && (attack || stick)))return null;
        }
        if(f.ground<0 && (attack || stick)){this.swing=true;this.released=false;}
        if(this.first && !this.lift){
          const ready=f.ground>=0 && f.landingLag<=3/60;
          this.cue=ready?'Aim Up and tap Attack for Loop Lift.':'Release Attack as the rope pulls Pip in.';
          if(ready && guide && !(this.released && (attack || stick)))return null;
          if(ready && (attack || stick))this.lift=true;
        }
        world.frame([input,this.first?{...idleInput,shield:true}:idleInput]);
        if(!this.first && this.airborne && f.ground>=0 && !this.outcome)this.outcome='miss';
      }
      if(!this.outcome && (world.end!==null || (!this.defend && this.first && !rival.stun &&
          !rival.contactTime && !world.hitStop && !f.attack && !f.command && !f.landingLag) ||
          n>(this.defend?180:900) && this.mode!=='guide'))this.outcome='late';
      if(this.outcome && this.finishFrame===undefined)this.finishFrame=n+18;
      return n>=this.finishFrame?this.outcome:null;
    }
    feedback(outcome){
      if(outcome==='clear')return ['Slip Lead into Loop Lift','Both hits landed before Pip could bring up his shield.'];
      if(outcome==='defended')return ['Found the gap','You took the rope hit and defended the lift on your first opening.'];
      if(outcome==='guarded')return ['First hit defended','Let Slip Lead connect, then hold Shield for the follow-up.'];
      if(this.defend && outcome==='late')return ['Try the shield gap','Stand in range. Once the rope catches Pip, hold Shield through the landing.'];
      if(outcome==='caught')return ['Caught by the lift','Hold Shield as soon as the rope pulls you in.'];
      if(outcome==='blocked' || outcome==='late' && this.first)return ['Pip could shield','Cast the rope lower in the hop, then tap Up + Attack as your paws land.'];
      return ['Try the falling cast','Tap Jump, release it, then aim toward Pip and tap Attack on the way down.'];
    }
  }
  class RunningAttackDrill {
    constructor(world){
      this.fern=world.seats[0].dog==='fern';
      this.frames=0;this.outcome=null;this.first=false;this.back=false;
      const [f,r,trailer]=world.dogs;
      Object.assign(f,{x:575,face:1});Object.assign(r,{x:795,face:-1});
      if(trailer)Object.assign(trailer,{x:510,face:1});
      this.cue=this.fern?'Run right toward Brisket.':'Run right toward Pip. Clover follows behind.';
      const emit=world.emit;
      world.emit=(type,e)=>{
        emit(type,e);
        if(type!=='hit' || this.outcome || e.owner!==f)return;
        if(this.fern){
          if(e.moveId==='fernHurdle' && e.f===r && !this.first)this.first=true;
          else if(this.first && e.moveId==='fernSlipstream' && e.f===r)this.outcome='clear';
          else this.outcome='other';
        }else if(e.moveId==='otisHeelBrake'){
          if(!this.strike)this.strike=f.attack;
          if(f.attack!==this.strike){this.outcome='again';return;}
          if(e.f===r && f.attack.hitBeat===0)this.first=true;
          if(f.attack.hitBeat===1){
            if(e.f===trailer && (e.f.x-f.x)*f.face<0)this.back=true;
          }
          if(this.first && this.back)this.outcome='clear';
        }else this.outcome='other';
      };
    }
    step(world,input){
      this.frames++;
      const [f,r,trailer]=world.dogs,inputs=[input,idleInput];
      if(trailer){
        const follow=!this.strike && trailer.x<f.x-45;
        inputs.push(follow?{...idleInput,x:1}:idleInput);
      }
      world.frame(inputs);
      if(!this.outcome){
        if(this.fern && this.first){
          this.cue=f.ground<0?'Aim forward and tap Attack.':'Jump on contact, then aim forward and tap Attack.';
          if(!r.stun && !r.contactTime && !world.hitStop)this.outcome='late';
        }else if(!this.fern && this.strike){
          this.cue='Plant and let the stamp reach behind you.';
          if(f.attack!==this.strike)this.outcome='again';
        }else if(f.run && r.x-f.x<=105)this.cue='Tap Attack now.';
        if(!this.outcome && (this.frames>=420 || world.end!==null))this.outcome='miss';
      }
      if(this.outcome && !this.finishFrame)this.finishFrame=this.frames+20;
      return this.frames>=this.finishFrame?this.outcome:null;
    }
    feedback(result){
      if(result==='clear')return this.fern?['Hurdle into Slipstream','The kick lifted Brisket into your forward air.']:['Both sides covered','The shoulder caught Pip and the stamp caught Clover behind you.'];
      if(this.fern && this.first)return ['Follow the kick','Jump as the kick lands, then aim toward Brisket and tap Attack while airborne.'];
      if(!this.fern && this.strike)return ['One side covered',this.first?'Start a little closer to Clover so the stamp reaches her.':'Move closer to Pip before tapping Attack so the shoulder lands first.'];
      return ['Find the run','Hold Right to build a run. Tap Attack as you reach the rival in front of you.'];
    }
  }
  class CrossfireDrill{
    constructor(world){
      this.frames=0;this.blocks=new Set();this.parries=new Set();this.strikes=[];this.cue='Watch Brisket on the left.';
      const x=world.stageWidth/2,deck=world.terrain[0];
      for(const [i,f] of world.dogs.entries())Object.assign(f,{
        x:x+[0,-85,48][i],y:deck.y,ground:0,face:i===2?-1:1,invuln:0
      });
      world.dogs[0].damage=55;
      const emit=world.emit;
      world.emit=(type,e)=>{
        emit(type,e);
        if(e.f!==world.dogs[0])return;
        if(type==='block')this.blocks.add(e.owner.index);
        if(type==='parry')this.parries.add(e.owner.index);
        if(type==='hit')this.strikes.push({move:e.moveId,supporting:e.supporting});
      };
    }
    step(world,input){
      const n=this.frames++;
      if(n===30)this.cue='Hold Shield through both hits.';
      const air=n===30?{...idleInput,jump:true}:n===42?{...idleInput,x:.8,attack:true}:idleInput;
      world.frame([input,air,n===47?{...idleInput,attack:true}:idleInput]);
      if(n===51 && this.blocks.size===2)this.cue='Both blocked.';
      if(n===51 && this.parries.size===2)this.cue='Double parry.';
      if(n<80 && world.end===null)return '';
      return this.parries.size===2?'parried':this.blocks.size===2?'clear':this.strikes.length?'hit':'miss';
    }
    feedback(outcome){
      if(outcome==='parried')return ['Double parry','One shield release caught both attacks on the same frame.'];
      if(outcome==='clear')return ['Both sides covered','Your shield caught Air Ram from the left and Quick Paw from the right.'];
      if(this.strikes.some(s=>s.supporting))return ['Caught between them','Both attacks landed together. Air Ram controlled the launch. Hold Shield as Brisket jumps.'];
      if(outcome==='hit')return ['A hit got through','Stand between the dogs and hold Shield until both attacks hit it.'];
      return ['Try the double block','Stay in the middle and hold Shield as Brisket jumps.'];
    }
  }
  function setPointFinish(world,defend){
    const [pip,brisket]=defend?[world.dogs[1],world.dogs[0]]:world.dogs,floor=world.terrain[0];
    Object.assign(pip,{x:floor.x2-72,y:floor.y,ground:0,face:1,invuln:0});
    Object.assign(brisket,{x:floor.x2-15,y:floor.y,ground:0,face:defend?-1:1,damage:142,invuln:0});
    // Start in the actual move animation, with the usual recovery and counterplay.
    const charge={...idleInput,smash:true,smashX:1},grab={...idleInput,grab:true};
    for(let n=0;n<(defend?5:9);n++)world.frame([idleInput,defend?charge:n===0?grab:idleInput]);
    world.timePoints[pip.index]=-1;world.clockFrames=180;
  }
  function setBellFinish(world,hold){
    world.clockFrames=600;
    const leader=world.dogs[hold?0:1];
    leader.stocks=2;leader.damage=135;
    if(!hold){
      // Start the chase near the right lantern, with the other pair closing from across the span.
      const [deck]=world.terrain,marks=[deck.x2-300,deck.x2-110,deck.x1+190,deck.x1+520];
      world.dogs.forEach((dog,i)=>{dog.x=marks[i];dog.face=i===1?-1:1;});
    }
  }
  Object.assign(window.DogPack,{placeLassoReturn,LassoReturn,BenchCrossing,RopeIntercept,RimRattleDrill,SlipLeadDrill,RunningAttackDrill,CrossfireDrill,setBellFinish,setPointFinish});
})();
