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
  window.DogPack.RopeIntercept=RopeIntercept;
})();
