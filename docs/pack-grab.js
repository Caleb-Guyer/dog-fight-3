(() => {
  'use strict';
  const {idleInput}=window.DogFight;
  class ViaductGrabs {
    constructor(world){
      this.frames=0;this.started=false;this.paired=false;this.pummelled=false;
      this.released=false;this.otherReleased=false;this.throwSide='';
      const halfGap=25;
      for(const [i,f] of world.dogs.entries()){
        const center=i<2?575:1035;
        Object.assign(f,{x:center+(i%2?halfGap:-halfGap),face:i%2?-1:1,invuln:0});
        if(i%2)f.damage=80;
      }
      const emit=world.emit;
      world.emit=(event,e)=>{
        if(event==='pummelHit' && e.f.index===0)this.pummelled=true;
        if(event==='throwRelease'){
          if(e.f.index===0){this.released=true;this.throwSide=e.direction;}
          if(e.f.index===2)this.otherReleased=true;
        }
        emit(event,e);
      };
    }
    get cue(){
      if(!this.paired)return 'Grab the dog beside you';
      if(!this.pummelled)return 'Tap Attack to pummel';
      return this.released?'Watch the second throw':'Choose a direction to throw';
    }
    step(world,input){
      const [player,,partner]=world.dogs;
      let partnerInput=idleInput;
      if(!this.started && (input.grab||input.tapped?.grab)){
        this.started=true;this.startFrame=this.frames;partnerInput={...idleInput,grab:true};
      }else if(partner.grip?.phase==='hold'){
        if(!partner.grip.pummelCount)partnerInput={...idleInput,attack:true};
        else if(this.released || partner.grip.remaining<.35)partnerInput={...idleInput,x:1};
      }
      world.frame([input,idleInput,partnerInput,idleInput]);this.frames++;
      if(player.grip?.owner===0 && partner.grip?.owner===2)this.paired=true;
      if(this.released && !this.pummelled)return 'early';
      if(this.released && this.otherReleased && this.paired)return 'clear';
      if(this.paired && !player.grip && !this.released)return 'escaped';
      if(this.started && this.frames-this.startFrame>180)return 'miss';
      return '';
    }
  }
  window.DogPack.ViaductGrabs=ViaductGrabs;
})();
