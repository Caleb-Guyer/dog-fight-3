(() => {
  'use strict';
  const {idleInput}=window.DogFight;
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
  Object.assign(window.DogPack,{RopeIntercept,RunningAttackDrill,CrossfireDrill,setBellFinish});
})();
