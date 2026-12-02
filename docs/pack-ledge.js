(() => {
  'use strict';
  const {idleInput}=window.DogFight;
  const roles={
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
      const landed=world.terrain[player.ground];
      if(landed && !landed.thin && !player.floorAction && !player.stun && !player.tumble &&
          (this.role==='escape' || (this.caught && player.ground===this.roof)))return 'clear';
      if(this.frames>=480)return 'timeout';
      return '';
    }
  }
  Object.assign(window.DogPack,{FoundryPractice,ledgePracticeRoles:roles});
})();
