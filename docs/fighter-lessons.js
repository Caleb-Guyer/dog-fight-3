(() => {
  'use strict';
  const {idleInput}=window.DogFight;
  const fighterStyles={
    pip:'Rush in, land two quick paws, then kick the rival out or jump after the second hit.',
    brisket:'Get close. A shoulder check sets up a heavy uppercut, and a belly drop punishes anyone underneath.',
    noodle:'Fight at rope length. Reel a rival in, then whip them away from the ledge.',
    clover:'Pop the rival up with the disc. Jump on contact to meet them with a volley.',
    fern:'Give ground with False Start. When a swing falls short, race back in with Needle Run.',
    otis:'Wait for a landing. Catch it with Floor Shaker, or meet a jump with Bell Swing.',
  };
  const courses={
    pip:{stage:'picnic',rival:'brisket',lessons:[
      {title:'Bounce twice',task:'Hit Brisket with Right + Special. When two gold marks appear above Pip, tap Side + Special again.',success:'Both pounces hit. The first hit earned the second leap.',keys:[['right','special'],['right','special']]},
      {title:'Aim the second hop',task:'Use Up + Special below the edge. Release Special, then aim up-right and tap it again to get back.',success:'Pip steered the second Fence Hopper back to the picnic table.',keys:[['up','special'],['up','right','special']]},
    ]},
    brisket:{stage:'nightmail',rival:'pip',lessons:[
      {title:'Counter the windup',task:'Pip will charge a side smash. Use Down + Special as the charge ends so Stand Firm catches the swing.',success:'Stand Firm caught the swing and Brisket landed the return hit.',keys:[['down','special']]},
      {title:'Charge the cannon',task:'Hold Up + Special. Charge the cannon at least halfway, then aim right as you launch. Get back onto the roof.',success:'A charged Kennel Cannon carried Brisket back from below the roof.',keys:[['up','special'],['right']]},
    ]},
    noodle:{stage:'laundry',rival:'brisket',lessons:[
      {title:'Pull into a jab',task:'Center your direction and tap Special to pull Brisket closer with Tug Rope. Tap Attack as the rope retracts.',success:'Noodle brought a distant rival into range and landed the opening jab.',keys:[['special'],['attack']]},
      {title:'Hook the rooftop',task:'Use Up + Special below the left roof. Let Ledge Lasso reel Noodle in, then climb onto the roof.',success:'Noodle attached the lasso, caught the ledge and climbed back onstage.',keys:[['up','special'],['right']]},
    ]},
    clover:{stage:'canal',rival:'pip',lessons:[
      {title:'Chase the disc',task:'Center your direction and tap Special to throw Round Trip. While the disc is ahead, tap Right + Special to chase and catch it.',success:'Clover caught her own disc with Disc Chase.',keys:[['special'],['right','special']]},
      {title:'Fold the sail',task:'Hold Up + Special to open Disc Sail. Steer right. Release Special once you are above the deck, then land.',success:'Clover crossed the gap and folded the sail over safe ground.',keys:[['up','special'],['right']]},
    ]},
  };
  if(window.DogFight.fighters.fern){
  courses.fern={stage:'picnic',rival:'brisket',lessons:[
    {title:'Needle Run',task:'Aim right and tap Special to lunge into Brisket.',success:'Needle Run caught Brisket.',keys:[['right','special']]},
    {title:'Switchback',task:'Aim up and toward the ledge, then tap Special and land on the table.',success:'Fern carried Switchback onto the table.',keys:[['up','right','special']]}]};
  courses.otis={stage:'nightmail',rival:'pip',lessons:[
    {title:'Floor Shaker',task:'Aim down and tap Special. Let the shockwave catch Pip.',success:'The shockwave caught Pip.',keys:[['down','special']]},
    {title:'Boiler Lift',task:'Aim up, tap Special, then steer right and climb onto the roof.',success:'Otis made it back to the roof.',keys:[['up','special'],['right']]}]};
  }
  class Trial {
    constructor(index,world,placeFighters=true){
      const [f,rival]=world.dogs, deck=world.terrain[0];
      this.course=f.kind;this.index=index;this.id=f.kind+'-'+index;
      this.info=courses[f.kind].lessons[index];
      this.ticks=0;this.note='';this.started=this.done=this.missed=false;
      if(!placeFighters)return;
      const gap={pip:62,brisket:56,noodle:110,clover:490,fern:82,otis:65}[f.kind];
      const x=deck.x1+(deck.x2-deck.x1)*.32;
      for(const [i,d] of world.dogs.entries())Object.assign(d,{x:i?Math.min(deck.x2-32,x+gap):x,y:deck.y,
        ground:0,face:i?-1:1,vx:0,vy:0,invuln:0,stockGuard:0});
      if(index===1){
        const [out,below]={pip:[95,64],brisket:[50,95],noodle:[128,84],clover:[152,24],fern:[50,28],otis:[41,24]}[f.kind];
        Object.assign(f,{x:deck.x1-out,y:deck.y+below,ground:-1,jumps:0,coyote:0});
        rival.x=deck.x2-45;
      }
    }
    canStep(input){
      if(this.done || this.missed)return false;
      if(this.index===1 && !this.started && !(input.special || input.tapped?.special))return false;
      this.started=true;this.ticks++;return true;
    }
    partner(){
      if(this.index===0 && this.course==='brisket'){
        const beat=this.ticks%132;
        return {...idleInput,smash:beat>=12 && beat<64,smashX:-1};
      }
      return idleInput;
    }
    contact(name,e){
      if(this.done || this.missed)return;
      if(name==='ko'){this.missed=true;return;}
      const f=e.f,move=e.moveId;
      if(this.index===0){
        if(name==='hit' && f?.index===1 && e.owner?.index===0){
          if(move==='pipPounce'){
            if(e.owner.attack?.secondPounce)this.done=true;
            else this.note='Bounce! Tap Side + Special again now.';
          }
          if(move==='fernside' || move==='otisdown')this.done=true;
          if(move==='brisketBrace')this.done=true;
          if(move==='noodleTug'){this.pulled=this.ticks;this.note='Rope connected. Release Special while Noodle reels Brisket in.';}
          if(this.pulled && this.ticks-this.pulled<60 && move===e.owner.kit.ground[0])this.done=true;
        }
        if(name==='disc' && move==='cloverRound' && f?.index===0)this.note='Disc out! Aim right and tap Special again.';
        if(name==='catch' && f?.index===0 && f.attack?.moveId==='cloverChase')this.done=true;
      } else if(f?.index===0){
        if(name==='recover'){
          if(move==='pipHopper'){
            this.technique=!!f.attack.secondHop;
            this.note=this.technique?'Steer onto the table.':'Release Special. Aim up-right and press Special again.';
          }
          if(move==='brisketCannon' && f.attack.power>=.5){this.technique=true;this.note='Steer right to finish the return.';}
          if(move==='fernup'||move==='otisup')this.technique=true;
          if(move==='noodleLasso' && f.attack.anchor)this.hooked=true;
        }
        if(name==='ledge' && this.hooked){this.technique=true;this.note='Hooked! Move right or jump to climb onto the roof.';}
      }
    }
    afterStep(world){
      if(this.done || this.missed)return;
      const f=world.dogs[0],a=f.attack;
      if(this.index===0){
        if(this.course==='brisket'){
          const beat=this.ticks%132;
          this.note=beat>=51 && beat<66?'Brace now! Use Down + Special.':beat>=12 && beat<51?'Pip is charging. Wait for the cue.':this.info.task;
        }else if(this.course==='pip' && !f.followPounce && !a?.secondPounce)this.note='';
        else if(this.course==='noodle' && this.pulled){
          const elapsed=this.ticks-this.pulled;
          if(elapsed>=60)this.note='The opening closed. Retry for the original spacing.';
          else if(elapsed>=21)this.note='Brisket is in reach. Tap Attack now.';
        }
        else if(this.course==='clover' && !world.projectiles.length)this.note='';
        return;
      }
      if(a?.moveId==='brisketCannon' && a.charging && a.power>=.5)this.note='Cannon charged. Aim right and release Special.';
      if(a?.moveId==='cloverSail'){
        const deck=world.terrain[0], over=f.x>=deck.x1 && f.x<=deck.x2 && f.y<deck.y;
        if(over && !a.folded)this.note='You are above the deck. Release Special to fold the sail.';
        if(a.folded && !this.folded){
          this.folded=true;
          this.technique=over;
          this.note=over?'Sail folded. Land on the deck.':'The sail folded outside the deck. Retry to hold it longer.';
        }
      }
      if(f.ground>=0 && !f.ledge && !f.floorAction){
        this.done=!!this.technique;
        this.missed=!this.done;
      }
    }
  }
  const sparTips={
    pip:['Aim toward the rival and press {special}. On the bounce, release and press it again.','Aim up and press {special}. Release, then aim toward the stage and use the second hop.'],
    brisket:['When the rival swings, aim down and tap {special} to counter.','Aim up and hold {special} for at least half a charge. Release toward the stage.'],
    noodle:['Tap {special} to reel the rival in, then tap {attack} for a jab.','Aim up and tap {special} within lasso range. Catch the ledge and climb.'],
    clover:['Tap {special} to throw the disc. Aim after it and tap {special} again to catch it.','Aim up and hold {special} to sail. Release over the stage and land.']
  };
  sparTips.fern=['Aim toward the rival and tap {special} to lunge.','Aim up and toward the stage and tap {special}.'];
  sparTips.otis=['Aim down and tap {special} to cover both sides.','Rise with Up + {special}, then steer toward the ledge.'];
  class Sparring {
    constructor(world){
      this.kind=world.dogs[0].kind;
      this.earned=[false,false];
      this.signature=new Trial(0,world,false);
      this.recovery=null;
      this.last=-1;this.until=0;
    }
    contact(name,event,world){
      if(name==='ko'){
        if(!this.earned[0])this.signature=new Trial(0,world,false);
        if(event.f.index===0)this.recovery=null;
        return;
      }
      if(!this.earned[0]){
        this.signature.ticks=world.matchFrames+1;
        this.signature.contact(name,event);
        if(this.signature.done)this.credit(0,world.matchFrames);
      }
      this.recovery?.contact(name,event);
    }
    credit(index,frame){
      this.earned[index]=true;this.last=index;this.until=frame+150;
    }
    step(world){
      if(this.earned[1])return;
      const f=world.dogs[0],deck=world.terrain[0];
      if(!f.stocks || f.stockLift || f.respawning){this.recovery=null;return;}
      if(!this.recovery && f.ground<0 && (f.x<deck.x1 || f.x>deck.x2))this.recovery=new Trial(1,world,false);
      if(!this.recovery)return;
      this.recovery.afterStep(world);
      if(this.recovery.done)this.credit(1,world.matchFrames);
      if(this.recovery.missed || this.recovery.done)this.recovery=null;
    }
    save(storage,winner){
      for(const [i,earned] of [...this.earned,winner===0].entries())if(earned)mark(storage,this.kind+'-spar-'+i);
    }
    goals(practice=false){
      return '<h3 class="card-stage">Sparring goals</h3>'+courses[this.kind].lessons.map((l,i)=>
        '<p>'+l.title+' · '+(this.earned[i]?'Landed in this fight':'Still to land')+'</p>').join('')+
        (practice?'<div class="dialog-actions">'+courses[this.kind].lessons.map((l,i)=>'<button class="utility" data-spar-lesson="'+i+'">Practice · '+l.title+'</button>').join('')+'</div>':'');
    }
    coach(frame,device,keyFor,padFor,tip,title,line){
      const landed=frame<this.until, index=landed?this.last:this.recovery?1:frame<300 && !this.earned[0]?0:-1;
      if(index<0){if(!tip.hidden)tip.hidden=true;return;}
      const key='spar/'+index+'/'+landed+'/'+device;
      if(tip.dataset.cue!==key){
        title.textContent=(landed?'Landed · ':'')+courses[this.kind].lessons[index].title;
        line.textContent=landed?'Counted toward this fighter’s sparring goals.':sparTips[this.kind][index].replace(/\{(\w+)\}/g,
          (_,action)=>hint({keys:[[action]]},device,keyFor,padFor));
        tip.dataset.cue=key;
      }
      if(tip.hidden)tip.hidden=false;
    }
  }
  const directions={pip:['side','up','neutral','down'],brisket:['down','up','neutral','side'],
    noodle:['neutral','up','side','down'],clover:['side','up','neutral','down']};
  // The signature and recovery studies share the course's original setups and saved clears.
  const extraStudies={
    pip:[
      [58,'Land both beats of Snap Bark on Brisket.','Both barks connected.',['special']],
      [115,'Start above the floor. Aim down and use Dirt Slide to dive, slide and hit Brisket.','The slide popped Brisket off the floor.',['down','special']]
    ],
    brisket:[
      [57,'Use Collar Toss while Pip is shielding beside you.','Collar Toss lifted Pip through his shield.',['special']],
      [150,'Aim right and use Shoulder Charge to cross the gap and hit Pip.','The shoulder connected from outside jab range.',['right','special']]
    ],
    noodle:[
      [139,'Aim right and hook Brisket with Slingshot. Let the rope pull Noodle forward.','Noodle reeled in toward the rival.',['right','special']],
      [170,'Plant Trip Line on the floor. Brisket will walk into the armed snare.','The grounded snare caught Brisket.',['down','special']]
    ],
    clover:[
      [144,'Throw Round Trip past Pip. Let the disc hit on its way out and again on its return.','The same disc hit on both passes.',['special']],
      [240,'Aim down and fire Skip Serve. Let the disc skip along the floor to reach Pip.','The skipping disc reached Pip.',['down','special']]
    ]
  };
  directions.fern=['side','up','neutral','down'];directions.otis=['down','up','neutral','side'];
  extraStudies.fern=[[35,'Tap Special beside the rival to tag them as you slip back.','False Start connected.',['special']],
    [52,'Aim down and tap Special to sweep the rival.','Heel Scythe connected.',['down','special']]];
  extraStudies.otis=[[49,'Tap Special at close range.','Dinner Gong connected.',['special']],
    [90,'Aim right and tap Special to barrel into the rival.','Wool Bale connected.',['right','special']]];
  const airSides=['neutral','forward','back','up','down'];
  const airDirections={neutral:'',forward:'right',back:'left',up:'up',down:'down'};
  const tiltSides=['forward','up','down'];
  const smashSides=['side','up','down'];
  const ropeStudies={
    'knot-poke':{index:10,id:'noodleKnotPoke',button:'attack'},
    'lead-snap':{index:11,id:'noodleLeadSnap',button:'smash'},
  };
  function study(kind,side){
    if(side==='jab-chain' || side==='jab-follow'){
      if(kind!=='fern' && kind!=='otis')throw new RangeError('Unknown jab study');
      const kit=window.DogFight.kits[kind],branch=side==='jab-follow';
      const id=branch?(kind==='fern'?kit.air.forward:kit.grab):kit.ground.at(-1);
      const title=branch?(kind==='fern'?'Toe Flick into Slipstream':'Collar Tug into a throw'):kit.ground.map(id=>window.DogFight.moves[id].label).join(' → ');
      return {index:branch?20:19,id,title,stage:'nightmail',rival:courses[kind].rival};
    }
    if(side==='ledge-attack'){
      const id=window.DogFight.kits[kind].ledgeAttack;
      return {index:18,id,stage:'nightmail',rival:courses[kind].rival,title:window.DogFight.moves[id].label};
    }
    if(side.startsWith('smash-')){
      const aim=side.slice(6),index=smashSides.indexOf(aim);
      if(index<0)throw new RangeError('Unknown smash direction');
      const id=window.DogFight.kits[kind].smashes[aim];
      return {index:15+index,id,stage:'nightmail',rival:courses[kind].rival,title:window.DogFight.smashes[id].label};
    }
    if(side.startsWith('tilt-')){
      const aim=side.slice(5),index=tiltSides.indexOf(aim);
      if(index<0)throw new RangeError('Unknown tilt direction');
      const id=window.DogFight.kits[kind].tilts[aim];
      return {index:12+index,id,stage:'nightmail',rival:courses[kind].rival,title:window.DogFight.moves[id].label};
    }
    if(kind==='noodle' && Object.hasOwn(ropeStudies,side)){
      const spec=ropeStudies[side], move=(spec.button==='smash'?window.DogFight.smashes:window.DogFight.moves)[spec.id];
      return {...spec,stage:'nightmail',rival:'brisket',title:move.label};
    }
    if(side.startsWith('land-')){
      const aim=side.slice(5),id=window.DogFight.kits[kind].air[aim];
      return {index:5+airSides.indexOf(aim),id,stage:'nightmail',rival:courses[kind].rival,
        title:window.DogFight.moves[id].label+' landing'};
    }
    if(side==='down-air'){
      const id=window.DogFight.kits[kind].air.down;
      return {index:4,id,stage:'nightmail',rival:courses[kind].rival,title:window.DogFight.moves[id].label};
    }
    const index=directions[kind].indexOf(side),id=window.DogFight.kits[kind].specials[side];
    return {index,id,stage:index<2?courses[kind].stage:'picnic',rival:courses[kind].rival,title:window.DogFight.specials[id].label};
  }
  const downAirTasks={
    fern:['Aim down and tap Attack to hook Brisket. Release Down and Attack, then tap Attack again as Fern lands.','Hooked Heel reeled Brisket into a jab before he could shield.'],
    otis:['Stamp down on Pip as he falls outside the edge. Strike early, then land back on the roof.','Drop Weight sent Pip down and Otis landed on the roof.'],
    pip:['Kick down onto Brisket’s shield. Steer right on the bounce and land behind him.','Pip crossed the shield and landed behind Brisket.'],
    brisket:['Use Belly Drop beside Pip. Catch his feet with the splash as you land.','The landing splash caught Pip outside the diving hitbox.'],
    noodle:['Swing Underhook from above Pip and pull him up from the roof.','Underhook lifted Pip off the roof.'],
    clover:['Spike Pip outside the right edge. Land back on the mail car.','Skip Shot sent Pip below the lip and Clover landed on the roof.']
  };
  class JabTrial {
    constructor(index,world){
      const [f,r]=world.dogs,deck=world.terrain[0];
      this.index=index;this.course=f.kind;this.id=f.kind+'-'+index;
      this.fern=f.kind==='fern';this.branch=index===20;this.guided=true;
      this.ground=f.kit.ground;this.air=f.kit.air.forward;this.throws=Object.values(f.kit.throws);
      this.ticks=0;this.hits=0;this.finishedAt=0;this.done=this.missed=false;
      this.shieldRead=!this.fern && this.branch;
      const title=study(f.kind,this.branch?'jab-follow':'jab-chain').title;
      this.info={title,task:'Stand still and tap Attack to land '+window.DogFight.moves[this.ground[0]].label+'.',
        keys:[['attack']],miss:'Start close and tap Attack with the stick centered.'};
      const x=(deck.x1+deck.x2-51)/2;
      Object.assign(f,{x,y:deck.y,ground:0,face:1,invuln:0});
      Object.assign(r,{x:x+51,y:deck.y,ground:0,face:-1,invuln:0});
    }
    prompt(delay,action,keys,caption){
      this.cue={at:this.ticks+delay,action};
      this.info.keys=[keys];this.note=caption;this.info.miss=caption;
    }
    canStep(input){
      if(this.done || this.missed)return false;
      const pressed=key=>input.tapped?.[key] || input[key] && !this.previous?.[key];
      const direction=Math.abs(input.x)>.45 || Math.abs(input.y)>.45;
      const action=this.cue?.action;
      const ready=action==='aerial' ? input.x>.45 && (input.jump || input.shortHop) && (input.attack || input.tapped?.attack) &&
        (pressed('attack') || pressed('jump') || pressed('shortHop') || this.previous?.x<=.45) : action==='throw'?direction:pressed(action || 'attack');
      this.previous=input;
      if(!this.ticks && !ready)return false;
      if(this.cue){
        if(ready)this.cue=null;
        else if(this.guided && !this.example && this.ticks>=this.cue.at)return false;
      }
      this.ticks++;return true;
    }
    partner(){return this.hits && (this.fern || this.shieldRead)?{...idleInput,shield:true}:idleInput;}
    contact(name,e){
      if(this.done || this.missed || this.finishedAt)return;
      if(name==='grabCatch' && e.f?.index===0 && e.target?.index===1 && this.shieldRead && this.hits===2){
        if(!e.shielded){this.fail('Give Pip time to raise his shield after Collar Tug, then grab it.');return;}
        this.caught=true;
        this.prompt(8,'throw',['right'],'Pip is caught. Choose a direction to throw him.');
        return;
      }
      if(e.owner?.index!==0 || e.f?.index!==1)return;
      if(name==='block'){
        this.fail(this.shieldRead?'Pip blocked the swing. Tap Grab after Collar Tug.':'The shield came up. Try the follow-up sooner.');
        return;
      }
      if(name!=='hit')return;
      const expected=this.fern && this.branch && this.hits===1?this.air:this.ground[this.hits];
      if(this.caught && this.throws.includes(e.moveId)){
        this.finish('Otis caught the shield and landed '+window.DogFight.throws[e.moveId].label+'.');return;
      }
      if(e.moveId!==expected || this.shieldRead && this.hits===2){
        this.fail(this.note || this.info.miss);return;
      }
      if(this.fern && this.branch && this.hits===1 && !e.owner.shortHopFlight){this.fail('Tap Jump for a short hop as Toe Flick connects.');return;}
      this.hits++;this.lastHit=this.ticks;
      if(this.hits===1 && this.fern && this.branch)
        this.prompt(5,'aerial',['right','jump','attack'],'Toe Flick connected. Tap Jump and Attack together while aiming right.');
      else if(this.hits===1 || this.hits===2 && !this.fern && !this.branch)
        this.prompt(this.hits===1?5:6,'attack',['attack'],'Tap Attack again for '+window.DogFight.moves[this.ground[this.hits]].label+'.');
      else if(this.shieldRead){
        this.cue=null;this.info.keys=[];this.note='Collar Tug pulled Pip in. Watch for his shield.';
        this.info.miss='Pip escaped. Grab as his shield comes up.';
      }
      else this.finish(this.fern && this.branch?'Slipstream caught Brisket before he could shield.':
        window.DogFight.moves[e.moveId].label+' finished the '+this.hits+'-hit string.');
    }
    finish(text){this.cue=null;this.finishedAt=this.ticks;this.info.success=text;}
    fail(text){this.cue=null;this.missed=true;this.info.miss=text;}
    afterStep(world){
      if(this.done || this.missed)return;
      if(this.shieldRead && this.hits===2 && !this.sawShield && world.dogs[1].shield){
        this.sawShield=true;
        this.prompt(0,'grab',['grab'],'Pip raised his shield. Tap Grab to catch him.');
      }
      if(this.finishedAt && this.ticks>=this.finishedAt+8){this.done=true;this.info.success+=' '+Number(world.dogs[1].damage.toFixed(1))+'%.';}
      else if(!this.finishedAt && (this.ticks>=110 || this.hits && !this.caught && this.ticks-this.lastHit>32))
        this.fail(this.info.miss);
    }
    exampleCues(){
      const start=[[1,'attack',this.info.task]];
      if(this.fern)return [...start,[7,'','Release Attack as Toe Flick connects.'],
        [1,this.branch?'right jump attack':'attack',this.branch?'Aim forward and short-hop into Slipstream.':'Tap Attack for Stride Kick.'],
        [65,'','Watch Brisket try to raise his shield.']];
      return [...start,[9,'','Release Attack as Paw Pat connects.'],[1,'attack','Tap Attack for Collar Tug.'],
        ...(this.branch?[[19,'','Wait for Pip to shield.'],[1,'grab','Catch his shield.'],[14,'','Let the grab settle.'],
          [1,'right','Aim right for Shunt.']]:[[10,'','Release Attack after the tug.'],[1,'attack','Tap Attack for Yard Gate.']]),
        [80,'','Watch the finish.']];
    }
  }
  class LedgeTrial {
    constructor(world,settings){
      const [f,r]=world.dogs;
      this.course=f.kind;this.index=18;this.id=f.kind+'-18';this.moveId=f.kit.ledgeAttack;
      this.shield=!!settings?.shield;this.ticks=0;this.done=this.missed=false;
      world.placeLedgeStrike(0,!!settings?.right,this.shield);
      this.info={title:window.DogFight.moves[this.moveId].label,keys:[['attack']],
        task:this.shield?'Tap Attack from the ledge while '+r.stats.name+' holds Shield.':
          this.moveId==='otisBellHoist'?'Tap Attack from the ledge as '+r.stats.name+' drops toward the roof.':'Tap Attack from the ledge to catch '+r.stats.name+' on the roof.'};
    }
    canStep(input){
      if(this.done || this.missed || !this.ticks && !(input.attack || input.tapped?.attack))return false;
      this.ticks++;return true;
    }
    partner(){return this.shield?{...idleInput,shield:true}:idleInput;}
    contact(name,e){
      if(e.moveId!==this.moveId || e.owner?.index!==0 || e.f?.index!==1)return;
      if(name==='block')this.outcome='blocked';
      if(name==='hit')this.outcome='hit';
    }
    afterStep(world){
      const [f,r]=world.dogs;
      if(this.outcome && f.ground>=0 && !f.attack){
        this.done=true;
        this.info.success=this.outcome==='blocked'?r.stats.name+' blocked the climb and took no damage.':
          this.info.title+' dealt '+Number(r.damage.toFixed(1))+'%. '+f.stats.name+' finished on the roof.';
      }else if(this.ticks>=100){this.missed=true;this.info.miss='Tap Attack while your paws are still on the ledge.';}
    }
  }
  class TiltTrial {
    constructor(index,world){
      const [f,r]=world.dogs,side=tiltSides[index-12],spec=study(f.kind,'tilt-'+side),move=window.DogFight.moves[spec.id];
      this.course=f.kind;this.index=index;this.id=f.kind+'-'+index;this.moveId=spec.id;
      this.ticks=0;this.done=this.missed=false;
      const aim=side==='forward'?'right':side,deck=world.terrain[0];
      const beat=spec.id==='otisBellSwing'?move.second:move;
      const tip=spec.id==='fernScissor'?move.sweetSpot.box:beat.box;
      const gap=side==='up'?tip[0]:side==='down' && spec.id==='fernHook'?tip[0]+tip[2]-3:beat.box[0]+6;
      const x=(deck.x1+deck.x2-gap)/2;
      Object.assign(f,{x,y:deck.y,ground:0,face:1,invuln:0});
      Object.assign(r,{x:x+gap,y:deck.y,ground:0,face:-1,invuln:0});
      if(side==='up'){
        r.ground=-1;
        r.y=deck.y+tip[1]+r.stats.height*.52-770*r.kit.gravity*beat.start**2;
      }
      const target=r.stats.name;
      this.info={title:spec.title,task:'Aim '+aim+' and tap Attack '+(side==='up'?'as '+target+' drops.':'from a standstill.'),
        keys:[[aim,'attack']],miss:'Release Attack and try the direction and tap together.'};
    }
    canStep(input){
      if(this.missed || this.done || (!this.ticks && !(input.attack || input.tapped?.attack || input.aimStick || input.tapped?.aimStick)))return false;
      this.ticks++;return true;
    }
    partner(){return idleInput;}
    contact(type,e){
      if(type==='sweetSpot' && e.f.index===0 && e.moveId===this.moveId)this.sweet=true;
      if(type==='hit' && e.owner?.index===0 && e.f?.index===1){
        if(e.moveId!==this.moveId){if(this.damage===undefined)this.missed=true;return;}
        this.damage=e.f.damage;
      }
    }
    afterStep(world){
      if(this.damage!==undefined && world.dogs[0].attack?.moveId!==this.moveId){
        this.done=true;
        const note=this.moveId==='fernHook'?'The heel reeled the rival inward.':this.moveId==='otisCinderSweep'?'The sweep sent the rival outward.':
          this.moveId==='otisBellSwing'?'The front swing caught the landing.':this.sweet?'The heel tip caught the jumper.':this.info.title+' connected.';
        this.info.success=note+' '+Number(this.damage.toFixed(1))+'%.';
      }else if(this.damage===undefined && this.ticks>=65)this.missed=true;
    }
  }
  // Distances are measured from the attacker's feet on the Night Mail roof.
  const smashPositions={
    fernPhotoFinish:['Inside','Heel tip',78],fernHeelFlip:['In front','Behind',-43],
    fernSplitStance:['In front','Back heel',-55],otisBufferStop:['At reach','At shoulder',28],
    otisCrossTies:['In front','Behind',-56]
  };
  class SmashTrial {
    constructor(index,world,settings){
      const [f,r]=world.dogs,side=smashSides[index-15],spec=study(f.kind,'smash-'+side);
      this.course=f.kind;this.index=index;this.id=f.kind+'-'+index;this.moveId=spec.id;
      this.full=settings?.full===true;
      this.startDamage=settings?.percent===120?120:0;
      this.ticks=0;this.damage=0;this.speed=0;this.done=this.missed=false;
      const position=smashPositions[spec.id],alternate=position && settings?.alternate===true;
      const deck=world.terrain[0],gap=alternate?position[2]:side==='up'?36:60,x=(deck.x1+deck.x2)/2;
      Object.assign(f,{x,y:deck.y,ground:0,face:1,invuln:0});
      Object.assign(r,{x:x+gap,y:deck.y,ground:0,face:gap<0?1:-1,invuln:0,damage:this.startDamage});
      const aim=side==='side'?'right':side;
      this.info={title:spec.title,keys:[[aim,'smash']],
        task:'Aim '+aim+' and tap or hold Smash. '+(gap<0?r.stats.name+' is behind you. ':'')+r.stats.name+' starts at '+this.startDamage+'% and won\u2019t recover.',
        miss:'Aim '+aim+' with Smash, then release within reach.'};
    }
    canStep(input){
      if(this.done || this.missed || (!this.ticks && !(input.smash || input.tapped?.smash || input.aimStick || input.tapped?.aimStick)))return false;
      this.ticks++;return true;
    }
    partner(){return idleInput;}
    contact(type,e){
      if(type==='sweetSpot' && e.f.index===0 && e.moveId===this.moveId)this.sweet=window.DogFight.smashes[this.moveId].sweetSpot?.label;
      if(type==='smashRelease' && e.f.index===0){
        if(this.released!==undefined){this.missed=true;this.info.miss='One swing per try. Release Smash and watch the launch.';return;}
        this.released=this.ticks;this.power=e.f.lastSmashPower;
        if(e.f.attack?.moveId!==this.moveId)this.missed=true;
      }
      if(type==='hit' && e.owner?.index===0 && e.f.index===1){
        if(e.moveId!==this.moveId){this.missed=true;this.info.miss='Try again using only '+this.info.title+'.';return;}
        this.lastHit=this.ticks;this.damage+=e.damage;this.speed=Math.max(this.speed,e.speed);
        this.note=Number(this.damage.toFixed(1))+'% damage \u00b7 '+Math.round(this.speed)+' px/s launch';
      }
      if(type==='ko' && e.f.index===1 && this.lastHit!==undefined)this.ko=true;
    }
    afterStep(world){
      if(this.missed)return;
      const [f,r]=world.dogs;
      // Wait for multihits to finish and for the rival to stop sliding on a real floor.
      const settled=r.ground>=0 && Math.abs(r.vx)<2 && !r.stun && !r.tumble && !f.attack;
      if(this.lastHit!==undefined && (this.ko || settled)){
        this.done=true;
        this.info.success=(this.sweet?this.sweet+' \u00b7 ':'')+this.note+' \u00b7 '+(this.ko?'KO':'Landed')+'.';
      }else if(this.lastHit===undefined && (this.ticks-this.released>65 || this.ticks>200))this.missed=true;
    }
  }
  class RopeTrial {
    constructor(index,world,close=false){
      const [f,rival]=world.dogs,side=index===10?'knot-poke':'lead-snap',spec=study('noodle',side);
      const move=(index===10?window.DogFight.moves:window.DogFight.smashes)[spec.id];
      const gap=close?move.box[0]:move.box[0]+move.box[2]+rival.stats.width-3;
      const floor=world.terrain[0],start=(floor.x1+floor.x2-gap)/2;
      for(const [slot,dog] of world.dogs.entries())Object.assign(dog,{
        x:start+slot*gap,y:floor.y,ground:0,face:slot?-1:1,vx:0,vy:0
      });
      this.course=f.kind;this.index=index;this.id=f.kind+'-'+index;this.moveId=spec.id;this.close=close;
      this.ticks=0;this.done=this.missed=this.swung=this.knot=false;
      const action=index===10?'Tap Right and Attack together':'Tap Smash';
      this.info={title:spec.title,task:action+' to catch Brisket with the '+(close?'middle of the rope.':'knot at full reach.'),
        keys:[index===10?['right','attack']:['smash']]};
    }
    canStep(){if(this.done || this.missed)return false;this.ticks++;return true;}
    partner(){return idleInput;}
    contact(name,e){
      if(name==='hit' && e.owner?.index===0 && e.f?.index===1 && e.moveId===this.moveId)this.damage=e.f.damage;
      if(name==='sweetSpot' && e.f.index===0 && e.moveId===this.moveId)this.knot=true;
      if(name==='ko')this.missed=true;
    }
    afterStep(world){
      if(this.done || this.missed)return;
      if(this.damage!==undefined){
        this.done=this.knot!==this.close;
        this.missed=!this.done;
        const result=(this.knot?'Knot':'Middle of the rope')+' hit for '+Number(this.damage.toFixed(1))+'%.';
        this.info.success=result;
        this.info.miss=result+(this.close?' Try it closer.':' Leave more space for the knot.');
      }else if(world.dogs[0].attack)this.swung=true;
      else if(this.swung){
        this.missed=true;
        this.info.miss='The '+this.info.title+' drill starts within reach. Retry and '+this.info.task.charAt(0).toLowerCase()+this.info.task.slice(1);
      }
    }
  }
  class DownAirTrial{
    constructor(world){
      const [f,r]=world.dogs,deck=world.terrain[0],kind=f.kind;
      this.course=kind;this.index=4;this.id=kind+'-4';this.ticks=0;this.done=this.missed=false;
      const [task,success]=downAirTasks[kind];
      this.info={title:study(kind,'down-air').title,task,success,keys:kind==='pip'?[['down','attack'],['right']]:kind==='fern'?[['down','attack'],['attack']]:[['down','attack']]};
      const edge=kind==='clover' || kind==='otis',x=edge?deck.x2-(kind==='otis'?5:18):520;
      const gap={pip:34,brisket:54+r.stats.width,noodle:47,clover:46,fern:55,otis:28}[kind];
      const height={pip:95,brisket:76,noodle:136,clover:120,fern:74,otis:220}[kind];
      Object.assign(f,{x,y:deck.y-height,ground:-1,face:1,jumps:1,vx:kind==='pip'?112:0,vy:28});
      Object.assign(r,{x:x+gap,y:deck.y-(edge?37:0),ground:edge?-1:0,face:-1,vx:0,vy:0,damage:edge?105:0,shield:kind==='pip'});
    }
    canStep(input){
      if(this.done || this.missed || !this.ticks && !(input.attack || input.tapped?.attack || input.aimStick || input.tapped?.aimStick))return false;
      this.ticks++;return true;
    }
    partner(){return this.course==='pip' || this.course==='fern' && this.connected?{...idleInput,shield:true}:idleInput;}
    contact(name,e){
      if(name==='ko' && e.f.index===0)this.missed=true;
      if(name==='pogoShield' && e.f.index===0){this.connected=true;this.note='Steer right over the shield.';}
      if(this.course==='fern' && this.connected){
        if(name==='block' && e.f.index===1)this.missed=true;
        if(name==='hit' && e.owner?.index===0 && e.f.index===1 && e.moveId===e.owner.kit.ground[0])this.done=true;
      }
      if(name!=='hit' || e.owner?.index!==0 || e.f?.index!==1 || e.moveId!==e.owner.kit.air.down)return;
      if(this.course==='brisket')this.done=!!e.owner.attack?.landed;
      if(this.course==='noodle')this.done=e.f.vy<0;
      if(this.course==='fern' && e.f.vx*(e.f.x-e.owner.x)<0){this.connected=true;this.note='Center your direction and tap Attack as Fern lands.';}
      if((this.course==='clover' || this.course==='otis') && e.meteor){
        this.connected=true;this.note='Let '+e.owner.stats.name+' land on the roof.';
      }
    }
    afterStep(world){
      if(this.done || this.missed)return;
      const [f,r]=world.dogs;
      if(this.course==='fern' && this.connected && f.ground>=0){
        if(r.shield || this.ticks>=90)this.missed=true;
        return;
      }
      if(f.ground>=0){
        if(this.connected && (this.course==='clover' || this.course==='otis' || this.course==='pip' && f.x>r.x))this.done=true;
        else if(!f.attack || this.course!=='brisket')this.missed=true;
      }
      if(this.ticks>=150 && !this.done)this.missed=true;
    }
  }
  class SpecialTrial {
    constructor(index,world){
      this.course=world.dogs[0].kind;this.index=index;this.id=this.course+'-'+index;
      const spec=study(this.course,directions[this.course][index]);
      const [gap,task,success,keys]=extraStudies[this.course][index-2];
      this.info={title:spec.title,task,success,keys:[keys]};this.move=spec.id;
      this.ticks=0;this.hits=0;this.done=false;this.missed=false;this.started=false;
      const floor=world.terrain[0],x=floor.x1+(floor.x2-floor.x1)*.33;
      for(const [i,d] of world.dogs.entries())Object.assign(d,{x:i?x+gap:x,y:floor.y,ground:0,face:i?-1:1,vx:0,vy:0,invuln:0,stockGuard:0});
      if(this.move==='pipSlide')Object.assign(world.dogs[0],{ground:-1,y:floor.y-60});
      if(this.move==='brisketClinch')world.dogs[1].shield=true;
    }
    canStep(input){
      if(this.done || this.missed || !this.started && !input.special && !input.tapped?.special)return false;
      this.started=true;this.ticks++;return true;
    }
    partner(){
      if(this.move==='noodleTripLine' && this.ticks>=32)return {...idleInput,x:-.58};
      if(this.move==='brisketClinch')return {...idleInput,shield:true};
      return idleInput;
    }
    contact(name,e){
      if(this.done || this.missed)return;
      if(name==='ko'){this.missed=true;return;}
      if(name==='special' && e.f?.index===0 && e.moveId===this.move)this.hits=0;
      if(name!=='hit' || e.owner?.index!==0 || e.f?.index!==1 || e.moveId!==this.move)return;
      this.hits++;
      if(this.move==='noodleSling'){this.hookX=e.owner.x;return;}
      const double=this.move==='pipBark' || this.move==='cloverRound';
      if(!double || this.hits>=2)this.done=true;
      else this.note=this.move==='pipBark'?'First bark landed. Let the second beat play.':'First pass landed. Watch the return.';
    }
    afterStep(world){
      if(this.hookX!==undefined && world.dogs[0].x>this.hookX+22)this.done=true;
      if(!this.done && this.ticks>=180)this.missed=true;
    }
  }
  const shuttleKey='dog-fight-3.shuttle.v1.', sessionRuns=new Map();
  const raceTime=frames=>(frames/60).toFixed(2)+' s';
  function bestRun(storage,kind){
    let best=sessionRuns.get(kind);
    try{
      const run=JSON.parse(storage.getItem(shuttleKey+kind));
      if(run && Number.isInteger(run.frames) && run.frames>0 && run.frames<=600 &&
        Array.isArray(run.track) && run.track.length===1+Math.ceil(run.frames/3) &&
        run.track.every(p=>Array.isArray(p) && p.length===2 && p.every(n=>Number.isInteger(n) && Math.abs(n)<4000)) &&
        (!best || run.frames<best.frames))best=run;
    }catch{}
    return best;
  }
  class Shuttle {
    constructor(world,storage){
      const [f,rival]=world.dogs, deck=world.terrain[0];
      this.course=f.kind;this.index=-1;this.id='shuttle';this.ticks=0;
      this.start=440;this.turn=680;this.floor=deck.y;
      Object.assign(f,{x:this.start,y:deck.y,ground:0,face:1,vx:0,vy:0});
      Object.assign(rival,{x:deck.x2-30,y:deck.y,ground:0,face:-1,vx:0,vy:0});
      this.track=[[this.start,deck.y]];
      for(const kind of Object.keys(courses)){
        const run=bestRun(storage,kind);
        if(run && (!this.pace || run.frames<this.pace.frames))this.pace={...run,kind};
      }
      this.info={title:'Rooftop shuttle',task:'Cross the gold post. Turn and cross the start line on the roof.',
        keys:[['right'],['left']]};
      this.done=this.missed=false;
    }
    canStep(input){
      if(this.done || this.missed)return false;
      if(!this.ticks && !(input.x || input.y || input.attack || input.special || input.jump || input.shield ||
        input.smash || input.grab || Object.values(input.tapped || {}).some(Boolean)))return false;
      this.ticks++;return true;
    }
    partner(){return idleInput;}
    contact(name,e){if(name==='ko' && e.f.index===0)this.missed=true;}
    afterStep(world){
      if(this.missed)return;
      const f=world.dogs[0];
      if(!this.split && f.x>=this.turn){this.split=this.ticks;this.note='Turn back. Cross the mint line on the roof.';}
      this.done=!!this.split && f.x<=this.start && f.ground===0;
      if(this.ticks%3===0 || this.done)this.track.push([Math.round(f.x),Math.round(f.y)]);
      if(this.done)this.info.success=raceTime(this.ticks)+' round trip · '+raceTime(this.split)+' to the turn.';
      else if(this.ticks>=600)this.missed=true;
    }
    saveTime(storage){
      if(!this.done || this.example || this.saved)return;
      this.saved=true;
      const previous=bestRun(storage,this.course);
      if(previous && previous.frames<=this.ticks)return;
      const run={frames:this.ticks,track:this.track};
      sessionRuns.set(this.course,run);
      try{storage.setItem(shuttleKey+this.course,JSON.stringify(run));}catch{}
    }
    drawCourse(ctx){
      const y=this.floor;
      ctx.save();
      for(const [x,color] of [[this.start,'#8de0cb'],[this.turn,'#ffd483']]){
        ctx.fillStyle='#252839';ctx.fillRect(x-4,y-57,8,63);
        ctx.fillStyle=color;ctx.fillRect(x-2,y-55,4,59);ctx.fillRect(x+2,y-54,16,12);
        ctx.fillStyle='#252839';ctx.fillRect(x+5,y-54,4,4);ctx.fillRect(x+9,y-50,4,4);
      }
      if(this.pace){
        const {frames,track,kind}=this.pace,t=Math.min(frames,this.ticks);
        const i=Math.floor(t/3),a=track[i],b=track[i+1] || a;
        const u=(t-i*3)/Math.max(1,Math.min(3,frames-i*3)),x=Math.round(a[0]+(b[0]-a[0])*u),h=Math.round(a[1]+(b[1]-a[1])*u)-7;
        ctx.fillStyle='#252839';ctx.fillRect(x-5,h-14,10,14);ctx.fillRect(x-21,h-29,42,16);
        ctx.fillStyle='#ffc76c';ctx.fillRect(x-2,h-14,4,14);
        ctx.font='bold 10px monospace';ctx.textAlign='center';ctx.fillText(kind.toUpperCase(),x,h-17);
      }
      ctx.font='bold 18px monospace';ctx.textAlign='center';
      ctx.fillStyle='#252839';ctx.fillRect((this.start+this.turn)/2-47,y+9,94,26);
      ctx.fillStyle='#f8e2ad';ctx.fillText(raceTime(this.ticks),(this.start+this.turn)/2,y+28);
      ctx.restore();
    }
  }
  const rangeKey='dog-fight-3.disc-range.v1';
  function rangeBest(storage){
    try{
      const best=JSON.parse(storage?.getItem(rangeKey));
      if(Number.isInteger(best?.throws) && best.throws>=3 && best.throws<=6 && Number.isSafeInteger(best.frames) && best.frames>0)return best;
    }catch{}
    return null;
  }
  class DiscRange {
    constructor(world){
      this.course='clover';this.index=-2;this.id='disc-range';
      this.ticks=0;this.throws=0;this.flights=[];this.breaks=[];this.done=this.missed=false;
      const bench=world.terrain[1];
      this.x=Math.round((bench.x1+bench.x2)/2);this.y=bench.y;
      Object.assign(world.dogs[0],{x:this.x,y:this.y,ground:1,face:1,vx:0,vy:0});
      world.dogs[1].x=world.terrain[0].x2-80;
      this.plates=[[180,0],[310,-97],[234,71]].map(([dx,dy])=>({x:this.x+dx,y:this.y-39+dy}));
      this.info={title:'Clover’s Disc Range',task:'Break three plates in six throws from the chalk on the bench. Hold Right + Smash. Add Up or Down while charging, then release Smash. The far high plate needs a longer charge.',keys:[['right','smash']]};
    }
    canStep(input){
      if(this.done || this.missed || (!this.ticks && !input.smash && !input.attack && !input.aimStick))return false;
      this.ticks++;return true;
    }
    partner(){return idleInput;}
    contact(name,e,world){
      if(name==='ko' && e.f.index===0)this.missed=true;
      if(name!=='disc' || e.moveId!=='cloverLineDrive' || e.f.index!==0 || this.throws>=6)return;
      const disc=world.projectiles.at(-1);
      const inBox=e.f.ground===1 && Math.abs(e.f.x-this.x)<=34;
      this.flights.push({disc,x:disc.x,y:disc.y,inBox});this.throws++;
      this.note=inBox?'Throw '+this.throws+' of 6.':'Outside the chalk. Return to the mint mark to score.';
    }
    afterStep(world){
      for(const shot of this.flights){
        const {disc}=shot,dx=disc.x-shot.x,dy=disc.y-shot.y;
        if(shot.inBox)for(const target of this.plates){
          if(target.broken)continue;
          const t=Math.max(0,Math.min(1,((target.x-shot.x)*dx+(target.y-shot.y)*dy)/(dx*dx+dy*dy || 1)));
          if(Math.hypot(shot.x+dx*t-target.x,shot.y+dy*t-target.y)>17)continue;
          target.broken=this.ticks;disc.caught=true;this.breaks.push(target);
          world.emit('plateBreak',{f:world.dogs[0],count:this.breaks.length,point:{x:target.x,y:target.y}});
          const next=this.plates.find(p=>!p.broken);
          this.note=this.breaks.length+' / 3 plates · '+(6-this.throws)+' throws left. '+(!next?'':next===this.plates[1]?
            'For the far plate, angle up and hold the charge longer.':next===this.plates[2]?'Angle down for the low plate.':'Aim level for the center plate.');break;
        }
        shot.x=disc.x;shot.y=disc.y;
      }
      this.flights=this.flights.filter(s=>!s.disc.caught && world.projectiles.includes(s.disc));
      this.done=this.breaks.length===3;
      if(this.done)this.info.success='All three plates · '+this.throws+' throws · '+raceTime(this.ticks);
      else if(this.throws===6 && !this.flights.length){
        this.missed=true;this.info.miss=this.breaks.length+' / 3 plates in six throws. Retry for a fresh rack.';
      }
    }
    saveTime(storage){
      if(!this.done || this.saved || this.example)return;
      this.saved=true;const best=rangeBest(storage);
      if(best && (best.throws<this.throws || best.throws===this.throws && best.frames<=this.ticks))return;
      try{storage.setItem(rangeKey,JSON.stringify({throws:this.throws,frames:this.ticks}));}catch{}
    }
    drawCourse(ctx){
      ctx.save();
      ctx.fillStyle='#172830';ctx.fillRect(this.x-36,this.y-4,72,7);
      ctx.fillStyle='#86e1b4';ctx.fillRect(this.x-34,this.y-3,68,3);
      for(const p of this.plates){
        if(p.broken){
          const n=this.ticks-p.broken;
          if(n<13){ctx.fillStyle='#ffc57c';for(const dir of [-1,1])ctx.fillRect(p.x+dir*(5+n),p.y-9+n*n/20,5,4);}
          continue;
        }
        ctx.fillStyle='#29253b';ctx.fillRect(p.x-12,p.y-8,24,16);ctx.fillRect(p.x-8,p.y-12,16,24);
        ctx.fillStyle='#f5c37e';ctx.fillRect(p.x-10,p.y-6,20,12);ctx.fillRect(p.x-6,p.y-10,12,20);
        ctx.fillStyle='#ae4e55';ctx.fillRect(p.x-6,p.y-5,12,10);ctx.fillRect(p.x-4,p.y-7,8,14);
        ctx.fillStyle='#fff0c3';ctx.fillRect(p.x-2,p.y-2,4,4);
      }
      ctx.restore();
    }
  }
  class LandingTrial{
    constructor(index,world){
      const [dog,rival]=world.dogs,deck=world.terrain[0],side=airSides[index-5];
      this.course=dog.kind;this.index=index;this.id=dog.kind+'-'+index;
      this.move=window.DogFight.moves[dog.kit.air[side]];
      this.moveId=dog.kit.air[side];
      this.keys=[airDirections[side],'attack'].filter(Boolean);
      this.info={title:this.move.label+' landing',keys:[this.keys,['shield']],
        task:'Start '+this.move.label+' as you fall. Tap Shield just before your paws reach the roof, then keep holding it.'};
      this.ticks=0;this.done=false;this.missed=false;
      // Start the fast-fall inside this move’s committed landing window. Belly Drop stalls before its dive.
      const height=this.move.plunge?50:(Math.min(15,this.move.landingWindow[1]-2)-.5)*dog.kit.fastFallSpeed/60;
      Object.assign(dog,{x:530,y:deck.y-height,ground:-1,face:1,vx:0,vy:dog.kit.fastFallSpeed,fastFall:true,jumps:1});
      Object.assign(rival,{x:850,y:deck.y,ground:0,face:-1,vx:0,vy:0});
    }
    canStep(input){
      if(this.done || this.missed)return false;
      if(!this.ticks && !(input.attack || input.tapped?.attack || input.aimStick || input.tapped?.aimStick))return false;
      this.ticks++;return true;
    }
    partner(){return idleInput;}
    contact(name,e){
      if(name==='landingCancel' && e.f.index===0 && e.moveId===this.moveId)this.canceled=true;
    }
    afterStep(world){
      const dog=world.dogs[0];
      if(dog.attack?.airSide && dog.attack.moveId!==this.moveId){
        this.info.miss='That was '+dog.attack.label+'. Retry and aim '+(airDirections[airSides[this.index-5]] || 'neutral')+' for '+this.move.label+'.';
        this.missed=true;return;
      }
      if(dog.ground<0){
        if(world.landingCancelAhead(dog)){this.inWindow=true;this.note='Shield now. Hold it through touchdown.';}
        return;
      }
      if(this.landedAt===undefined){
        this.landedAt=this.ticks;this.frames=Math.round(dog.landingLag*60);
        this.note=(this.canceled?'Canceled':'Landed')+' · '+this.frames+'f recovery. Hold Shield.';
      }
      const since=this.ticks-this.landedAt;
      if(dog.shield){
        this.shieldAt=since;
        this.note='Shield up '+since+' frames after touchdown.';
        this.done=!!this.canceled && since===this.frames;this.missed=!this.done;
        this.info.success=this.note+' '+this.move.label+' normally takes '+this.move.land+' frames.';
        this.info.miss=this.note+(this.canceled?' Your dog was ready after '+this.frames+' frames. Keep Shield held through the landing.':
          ' Retry and press Shield before landing to cut the recovery to '+Math.ceil(this.move.land/2)+' frames.');
      }else if(since>=this.frames+8){
        this.info.miss=this.frames+'f recovery. '+(this.canceled?'You got the cancel. Keep Shield held until the bubble appears.':'Press Shield in the last seven frames and keep holding it.');
        this.missed=true;
      }
    }
  }
  const makeTrial=(index,world,storage,closeRope=false,smashStudy,ledgeStudy)=>index===19 || index===20?new JabTrial(index,world):index===18?new LedgeTrial(world,ledgeStudy):index>=15 && index<18?new SmashTrial(index,world,smashStudy):index>=12 && index<15?new TiltTrial(index,world):index===10 || index===11?new RopeTrial(index,world,closeRope):index>=5 && index<10?new LandingTrial(index,world):index===-2?new DiscRange(world):index===-1?new Shuttle(world,storage):index===4?new DownAirTrial(world):index<2?new Trial(index,world):new SpecialTrial(index,world);
  // Durations are in fight frames. A short hold before each new input lets the
  // viewer read the cue without changing the timing between real inputs.
  const examples={
    'fern-0':[[1,'right special','Lunge toward Brisket.'],[110,'','Watch for the hit.']],
    'otis-0':[[1,'down special','Stamp beside Pip.'],[110,'','Let the shockwave reach him.']],
    'fern-1':[[1,'up right special','Aim Switchback toward the table.'],[150,'right','Steer over the edge.']],
    'otis-1':[[1,'up right special','Fire Boiler Lift from below the roof.'],[150,'right','Steer onto the roof.']],
    move:[[120,'right','Hold right until Pip reaches the middle of the roof.']],
    platform:[[2,'jump','Tap Jump for a short hop.'],[52,'','Watch where Pip’s paws peak below the bench.'],
      [20,'jump','Hold the same Jump button to clear the bench.'],[90,'','Let Pip land. He still has his air jump.']],
    jab:[[24,'attack','Leave the direction centered and tap Attack when Brisket is within reach.']],
    tilt:[[24,'down attack','Aim down and tap Attack with both paws planted.']],
    air:[[1,'jump attack','Press Jump and Attack together to start a short-hop aerial.'],[36,'','Let the aerial connect.']],
    guard:[[60,'shield','Hold Shield while Brisket swings at the bubble.']],
    throw:[[8,'grab','Reach through Brisket’s shield with Grab.'],[40,'right','Once Pip has hold of him, press right to throw.']],
    special:[[40,'right special','Aim toward Brisket and press Special to pounce.']],
    return:[[1,'up right special','Aim up and toward the roof, then press Special to launch.'],[120,'right','Keep steering toward the roof as Pip comes down.']],
    stock:[[32,'right smash','Hold right and Smash to charge near the edge.'],[2,'right','Release Smash while facing Brisket.'],
      [120,'','Watch where the charged kick sends him.']],
    'pip-0':[[1,'right special','Pounce toward Brisket.'],[12,'right','Release Special and watch for the bounce.'],
      [1,'right special','Press Special into Brisket again during the bounce.'],[80,'right','Follow the second pounce.']],
    'pip-1':[[1,'up right special','Launch the first Fence Hopper up toward the edge.'],[11,'right','Release Special so Pip can use the second hop.'],
      [1,'up right special','Aim up-right and press Special for the second hop.'],[100,'right','Carry the second hop onto the table.']],
    'brisket-0':[[57,'','Wait while Pip charges. Watch his front paw.'],[1,'down special','Brace just before Pip releases the smash.'],
      [80,'','Stand Firm catches the swing and strikes back.']],
    'brisket-1':[[20,'up right special','Hold Special to charge Kennel Cannon past halfway.'],[140,'right','Release Special and aim right as Brisket launches.']],
    'noodle-0':[[1,'special','Tap Special with the direction centered to cast Tug Rope.'],[24,'','Let go of Special while Noodle reels Brisket in.'],
      [32,'attack','Tap Attack as Brisket comes within jab range.']],
    'noodle-1':[[1,'up right special','Cast Ledge Lasso toward the lip.'],[23,'','Let the rope reel Noodle all the way to the edge.'],
      [90,'right','From the ledge, press toward the roof to climb.']],
    'clover-0':[[1,'special','Throw Round Trip with the direction centered.'],[22,'','Release Special while the disc flies ahead.'],
      [1,'right special','Aim after the disc and press Special to chase.'],[80,'','Watch Clover meet her disc.']],
    'clover-1':[[1,'up right special','Open Disc Sail with Up and Special.'],[39,'right special','Keep holding Special and steer right until the deck is underneath.'],
      [100,'right','Release Special over the deck to fold the sail and land.']],
  };
  class Example {
    constructor(id,lesson,afterLanding=false){
      const [kind,index]=id.split('-');
      const extra=extraStudies[kind]?.[Number(index)-2];
      if(id==='shuttle')this.shuttle=lesson;
      if(lesson instanceof LandingTrial){this.landing=lesson;this.afterLanding=afterLanding;}
      const sequence=lesson instanceof JabTrial?lesson.exampleCues():lesson instanceof SmashTrial?[
        [lesson.full?62:1,lesson.info.keys[0].join(' '),lesson.full?'Hold Smash to full charge.':'Tap Smash for an immediate swing.'],
        [160,'','Release Smash. Watch the rival\u2019s launch.']
      ]:(lesson instanceof TiltTrial || lesson instanceof LedgeTrial)?[[1,lesson.info.keys[0].join(' '),lesson.info.task],[95,'','Watch the windup, contact and recovery.']]:this.landing?[
        [1,lesson.keys.join(' '),'Start '+lesson.move.label+' above the roof.'],
        [180,'',afterLanding?'Wait until the paws touch down.':'Watch the paws approach the roof.'],
        [120,'shield',afterLanding?'Hold Shield from touchdown. Watch for the first frame with a bubble.':'Press Shield before touchdown and keep holding it.'],
      ]:lesson instanceof RopeTrial?[[1,lesson.index===10?'right attack':'smash',lesson.info.task],[75,'','Watch where the rope meets Brisket.']]:id==='disc-range'?[
        [8,'right smash','Start a level Line Drive.'],[55,'','Release Smash for the level plate.'],
        [3,'right smash','Start the next charge facing right.'],[44,'right up smash','Hold Up with Right to lift the throw.'],[65,'','Release for the far plate.'],
        [3,'right smash','Start a third Line Drive.'],[18,'right down smash','Add Down while charging.'],[90,'','Release for the low plate.']
      ]:id==='fern-4'?[[1,'down attack','Catch Brisket with Hooked Heel.'],[8,'','Release Down and Attack as Fern comes down.'],
        [1,'attack','Tap Attack for a landing jab.'],[65,'','Brisket tries to shield as soon as he can.']]:index==='4'?[[1,'down attack',downAirTasks[kind][0]],[150,kind==='pip'?'right':'',kind==='pip'?'Carry the bounce past Brisket.':'Watch where the attack connects.']]:
        this.shuttle?[[600,'right','Run to the gold post.'],[600,'left','Reverse and run across the start line.']]:
        extra?[[1,extra[3].join(' '),extra[1]],[180,'','Release the controls and watch the exchange.']]:examples[id];
      this.cues=sequence.map(([frames,chord,caption])=>{
        const keys=chord?chord.split(' '):[];
        const input={...idleInput,quickAttack:true};
        for(const key of keys){
          if(key==='right')input.x=1;
          else if(key==='left')input.x=-1;
          else if(key==='up')input.y=-1;
          else if(key==='down')input.y=1;
          else input[key]=true;
        }
        if(input.smash)input.smashX=input.x;
        return {frames,keys,caption,input};
      });
      this.index=0;
      this.frame=-18;
    }
    get cue(){return this.cues[this.index];}
    input(){
      if(this.landing && this.index===1 && (this.afterLanding?this.landing.landedAt!==undefined:this.landing.inWindow)){
        this.index++;this.frame=-18;
      }
      if(this.shuttle?.split && this.index===0){this.index=1;this.frame=-18;}
      if(this.frame===this.cue.frames && this.index+1<this.cues.length){
        this.index++;this.frame=-18;
      }
      return this.frame++<0?null:this.cue.input;
    }
  }
  function hint(info,device,keyFor,padFor){
    function label(action){
      if(device===0)return keyFor(0,action);
      if(device===2)return action[0].toUpperCase()+action.slice(1);
      return ['left','right','up','down'].includes(action)?'Stick '+action:padFor(0,action);
    }
    return info.keys.map(chord=>chord.map(label).join(' + ')).join(' → ');
  }
  const prefix='dog-fight-3.fighter-lesson.', temporary=new Set();
  function cleared(storage,id){
    if(temporary.has(id))return true;
    try{return storage.getItem(prefix+id)==='1';}catch{return false;}
  }
  function mark(storage,id){
    if(cleared(storage,id))return;
    try{storage.setItem(prefix+id,'1');}catch{temporary.add(id);}
  }
  function sheet(kind,{storage,fighters,portrait,savedCoat,showDialog,root,choose,start,spar,cup,back,backLabel}){
    const {lessons}=courses[kind], name=fighters[kind].name;
    const dogs=Object.keys(courses).map(id=>'<button class="cup-dog" data-class-dog="'+id+'" aria-pressed="'+(id===kind)+
      '"><img alt="" src="'+portrait(id,savedCoat(0,id))+'"><strong>'+fighters[id].name+'</strong></button>').join('');
    const buttons=lessons.map((info,i)=>'<button class="utility" data-fighter-lesson="'+i+'">'+
      (i===0?'Signature move':'Recovery')+' · '+info.title+(cleared(storage,kind+'-'+i)?' ✓':'')+'</button>').join('');
    showDialog('fighter-school','Fighter lessons','<div class="cup-dogs" role="group" aria-label="Choose a fighter">'+dogs+
      '</div><h3 class="card-stage">'+name+'</h3><div class="dialog-actions">'+buttons+'</div>'+
      (temporary.size?'<p>Lesson clears are saved for this tab while storage is unavailable.</p>':'')+
      '<h3 class="card-stage">Sparring match</h3><p>Three stocks against Rookie '+fighters[courses[kind].rival].name+'. Try both lessons in the fight.</p>'+
      '<p data-spar-record>'+['Signature','Recovery','Match win'].map((label,i)=>label+' '+(cleared(storage,kind+'-spar-'+i)?'✓':'—')).join(' · ')+'</p>'+
      '<div class="dialog-actions"><button class="primary" data-class-spar>Spar as '+name+'</button><button class="utility" data-class-cup>'+name+'’s Arcade Cup</button>'+
      '<button class="utility" data-class-back>'+backLabel+'</button><button class="utility" data-do="home">Main menu</button></div>');
    for(const b of root.querySelectorAll('[data-class-dog]'))b.onclick=()=>choose(b.dataset.classDog);
    for(const b of root.querySelectorAll('[data-fighter-lesson]'))b.onclick=()=>start(kind,Number(b.dataset.fighterLesson));
    root.querySelector('[data-class-cup]').onclick=()=>cup(kind);
    root.querySelector('[data-class-spar]').onclick=()=>spar(kind);
    root.querySelector('[data-class-back]').onclick=back;
    root.querySelector('[data-class-dog][aria-pressed=true]').focus({preventScroll:true});
  }
  function tryoutSheet(kind,{storage,slot,label,coat,portrait,root,showDialog,choose,start,pick,duel,back}){
    const best=kind==='clover' && rangeBest(storage);
    const {fighters,kits}=window.DogFight;
    const dogs=Object.keys(courses).map(id=>{
      const best=bestRun(storage,id);
      return '<button type="button" class="cup-dog" data-try-dog="'+id+'" aria-pressed="'+(id===kind)+'">'+
        '<img alt="" src="'+portrait(id,coat(slot,id))+'"><strong>'+fighters[id].name+'</strong>'+
        (best?'<small>'+raceTime(best.frames)+'</small>':'')+'</button>';
    }).join('');
    const moves=courses[kind].lessons.slice(0,2).map((m,i)=>'<button type="button" class="utility" data-try-run="'+i+'">'+
      (i?'Recovery':'Signature')+' · '+m.title+(cleared(storage,kind+'-'+i)?' ✓':'')+'</button>').join('');
    showDialog('fighter-tryout','Fighter tryouts','<div class="cup-dogs" role="group" aria-label="Dogs to try">'+dogs+'</div>'+
      '<h3 class="card-stage">'+fighters[kind].name+' · '+fighters[kind].style+'</h3><p>'+fighterStyles[kind]+'</p>'+
      '<div class="dialog-actions">'+moves+'<button class="utility" data-try-run="-1">Rooftop shuttle</button>'+
      (kind==='clover'?'<button class="utility" data-try-run="-2">Disc Range'+(best?' · '+best.throws+' throws · '+raceTime(best.frames):'')+'</button>':'')+'</div>'+
      '<p>Use P1 controls. Shuttle times are personal bests. The fastest dog sets the pace on the roof.</p>'+
      '<div class="dialog-actions"><button class="primary" data-try-pick>Pick '+fighters[kind].name+' for '+label+'</button>'+
      (duel?'<button class="utility" data-try-duel>First-hit duel</button>':'')+
      '<button class="utility" data-try-back>Back to fighter select</button></div>');
    for(const b of root.querySelectorAll('[data-try-dog]'))b.onclick=()=>choose(b.dataset.tryDog);
    for(const b of root.querySelectorAll('[data-try-run]'))b.onclick=()=>start(kind,Number(b.dataset.tryRun),true);
    root.querySelector('[data-try-pick]').onclick=()=>pick(kind);
    if(duel)root.querySelector('[data-try-duel]').onclick=duel;
    root.querySelector('[data-try-back]').onclick=back;
    root.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  class Demonstration{
    constructor(kind,side,coat,event,afterLanding=false,closeRope=false,smashStudy,ledgeStudy){
      const spec=study(kind,side);
      this.battle=new window.DogFight.Battle({mode:'local',stage:spec.stage,p1:kind,p2:spec.rival,fetch:false,
        form:'original',minutes:0,lesson:spec.index,coats:[coat,0]},(name,e)=>{this.trial?.contact(name,e);event?.(name,e);},window.DogFight.seededRandom(11));
      this.trial=makeTrial(spec.index,this.battle,undefined,closeRope,smashStudy,ledgeStudy);this.example=new Example(this.trial.id,this.trial,afterLanding);
      if(this.trial instanceof JabTrial)this.trial.guided=false;
      this.frame=0;this.tail=0;this.ended=false;
    }
    step(){
      if(this.ended)return;
      if(this.trial.done || this.trial.missed){
        this.battle.step(1/60,idleInput,idleInput);this.tail++;
      }else{
        let input=this.example.input();
        while(!input)input=this.example.input();
        if(this.trial.canStep(input)){
          this.battle.step(1/60,input,this.trial.partner(input));this.trial.afterStep(this.battle);
        }
      }
      this.frame++;
      this.ended=this.tail>=45 || this.frame>=(this.trial instanceof SmashTrial?600:300);
    }
  }
  function preview({kind,side,coat,root,shake,reduced,device,keyFor,padFor,showDialog,title,input,canPractice}){
    const name=window.DogFight.fighters[kind].name;
    const smash=side.startsWith('smash-'),smashStudy={full:false,percent:0,alternate:false};
    const jab=side==='jab-chain' || side==='jab-follow';
    const ledge=side==='ledge-attack',ledgeStudy={right:false,shield:false};
    const position=smash && smashPositions[study(kind,side).id];
    const landing=side.startsWith('land-'),rope=Object.hasOwn(ropeStudies,side);
    showDialog('special-preview',title,'<p class="clip-caption">'+name+' · '+input+'</p>'+
      '<canvas id="move-arena" width="720" height="405" role="img" aria-label="'+name+' demonstrates '+title+'"></canvas>'+
      '<div class="clip-status"><strong id="move-cue"></strong><output id="move-frame"></output></div><p id="move-caption"></p>'+
      (ledge?'<div class="dialog-actions"><button type="button" class="utility" id="move-edge">Ledge · Left</button><button type="button" class="utility" id="move-guard" aria-pressed="false">Hold Shield</button></div>':'')+
      (smash?'<p id="move-previous" hidden></p><div class="dialog-actions" role="group" aria-label="Compare smash launches"><button class="utility" id="move-charge">Charge \u00b7 Tap</button><button class="utility" id="move-percent">Rival \u00b7 0%</button>'+(position?'<button class="utility" id="move-position">'+position[0]+'</button>':'')+'</div>':'')+
      (rope?'<div class="dialog-actions" role="group" aria-label="Rope spacing"><button class="utility" id="move-tip" aria-pressed="true">At full reach</button><button class="utility" id="move-shaft" aria-pressed="false">Up close</button></div>':'')+
      (landing?'<div class="dialog-actions" role="group" aria-label="Shield timing"><button class="utility" id="move-before" aria-pressed="true">Shield before landing</button><button class="utility" id="move-after" aria-pressed="false">Shield after landing</button><button class="utility" id="move-touchdown">Go to touchdown</button></div>':'')+
      '<div class="dialog-actions"><button class="utility" id="move-play">Play</button><button class="utility" id="move-step">Step 1 frame</button>'+
      '<button class="utility" id="move-speed">Speed · ½×</button><button class="utility" id="move-restart">Restart</button></div>'+
      '<div class="dialog-actions">'+(canPractice?'<button class="primary" id="move-try">'+(landing?'Practice this landing':'Try this move')+'</button>':'')+
      (jab?'<button class="utility" id="move-branch">'+(side==='jab-follow'?'Watch ground string':kind==='fern'?'Watch aerial follow-up':'Watch shield grab')+'</button>':'')+
      (canPractice && ledge?'<button class="utility" id="move-guard-fight">Guard '+name+' in a stock match</button>':'')+
      (canPractice && (side==='smash-side' && ['fern','otis'].includes(kind) || side==='lead-snap')?'<button class="utility" id="move-rival">Face '+name+' as Brisket</button>':'')+
      '<button class="utility" id="move-back">Back to moves</button></div>');
    const el=id=>root.querySelector('#move-'+id);
    const canvas=el('arena'),toggle=el('play'),speed=el('speed'),output=el('frame'),cue=el('cue'),caption=el('caption');
    let demo,view,playing=!reduced,rate=.5,carry=0,afterLanding=false,closeRope=false;
    const write=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
    function paint(dt){
      view.draw(canvas,demo.battle,dt,demo.battle.time);
      const phase=demo.example.cue, finished=demo.trial.done;
      write(output,'Frame '+demo.frame+' · '+(landing?(demo.trial.landedAt===undefined?'Airborne':'Touchdown +'+(demo.frame-demo.trial.landedAt)+'f'):
        demo.battle.dogs[1].stats.name+' '+Math.round(demo.battle.dogs[1].damage)+'%'));
      write(cue,demo.tail?'Release':phase.keys.length?hint({keys:[phase.keys]},device(),keyFor,padFor):'Release');
      write(caption,finished?demo.trial.info.success:smash && demo.trial.note?demo.trial.note:landing && demo.trial.landedAt!==undefined?demo.trial.note:phase.caption);
      write(toggle,demo.ended?'Replay':playing?'Pause':'Play');
      el('step').disabled=demo.ended;
    }
    function restart(){
      carry=0;view=new window.DogFightView.FightView();view.shakeEnabled=shake && !reduced;
      demo=new Demonstration(kind,side,coat,(name,e)=>view.event(name,e),afterLanding,closeRope,smashStudy,ledgeStudy);paint(0);
    }
    if(ledge){
      el('edge').onclick=()=>{ledgeStudy.right=!ledgeStudy.right;write(el('edge'),'Ledge · '+(ledgeStudy.right?'Right':'Left'));playing=!reduced;restart();};
      el('guard').onclick=()=>{ledgeStudy.shield=!ledgeStudy.shield;el('guard').setAttribute('aria-pressed',String(ledgeStudy.shield));playing=!reduced;restart();};
    }
    if(smash){
      const remember=()=>{
        if(!demo.trial.done)return;
        const last=el('previous');
        write(last,'Previous '+(smashStudy.full?'full charge':'tap')+' at '+smashStudy.percent+'%'+(position?' ('+position[Number(smashStudy.alternate)]+')':'')+' \u00b7 '+demo.trial.info.success);
        last.hidden=false;
      };
      if(position)el('position').onclick=()=>{
        remember();smashStudy.alternate=!smashStudy.alternate;write(el('position'),position[Number(smashStudy.alternate)]);
        playing=!reduced;restart();
      };
      el('charge').onclick=()=>{
        remember();smashStudy.full=!smashStudy.full;
        write(el('charge'),'Charge \u00b7 '+(smashStudy.full?'Full':'Tap'));playing=!reduced;restart();
      };
      el('percent').onclick=()=>{
        remember();smashStudy.percent=smashStudy.percent?0:120;
        write(el('percent'),'Rival \u00b7 '+smashStudy.percent+'%');playing=!reduced;restart();
      };
    }
    if(rope){
      for(const [id,close] of [['tip',false],['shaft',true]])el(id).onclick=()=>{
        closeRope=close;el('tip').setAttribute('aria-pressed',String(!close));el('shaft').setAttribute('aria-pressed',String(close));
        playing=!reduced;restart();
      };
    }
    if(landing){
      for(const [id,late] of [['before',false],['after',true]])el(id).onclick=()=>{
        afterLanding=late;el('before').setAttribute('aria-pressed',String(!late));el('after').setAttribute('aria-pressed',String(late));
        playing=!reduced;restart();
      };
      el('touchdown').onclick=()=>{
        playing=false;restart();
        while(demo.trial.landedAt===undefined && !demo.ended)demo.step();
        paint(0);
      };
    }
    toggle.onclick=()=>{
      if(demo.ended){playing=true;restart();}else{playing=!playing;carry=0;paint(0);}
    };
    el('step').onclick=()=>{playing=false;carry=0;demo.step();paint(1/60);};
    el('restart').onclick=()=>{playing=!reduced;restart();};
    speed.onclick=()=>{rate=rate===1?.5:1;write(speed,rate===1?'Speed · 1×':'Speed · ½×');};
    restart();
    return {get ledgeStudy(){return ledge?{...ledgeStudy}:undefined;},get closeRope(){return closeRope;},get smashStudy(){return smash?{...smashStudy}:undefined;},tick(dt){
      if(!playing || demo.ended)return;
      carry+=dt*60*rate;
      const frames=Math.floor(carry);
      if(!frames)return;
      carry-=frames;
      for(let i=0;i<frames && !demo.ended;i++)demo.step();
      paint(frames/60);
    }};
  }
  const fieldSkills={
    move:'Cross center stage on foot',platform:'Jump and land on a bench',jab:'Land the first jab',
    tilt:'Connect with a down tilt',air:'Hit Brisket with an aerial',guard:'Block or parry a hit',
    throw:'Grab through a shield and throw',special:'Land Double Pounce',
    return:'Recover from offstage',stock:'Take a stock with a side smash'
  };
  class FieldCard {
    constructor(saved){this.marks={};Object.assign(this,saved);}
    mark(id,frame){
      if(Object.hasOwn(this.marks,id))return;
      this.marks[id]=frame;this.last=id;this.changed=true;
    }
    contact(name,e,w){
      const [pip]=w.dogs,frame=w.matchFrames;
      if(e.f===pip){
        if(name==='jump')this.jumped=true;
        if(name==='hit')this.jumped=false;
        if(name==='ledge' || name==='recover' && this.offstage)this.rescue=true;
        if(name==='block' || name==='parry')this.mark('guard',frame);
        if(name==='grabCatch')this.caughtShield=e.shielded;
        if(name==='throwRelease' && this.caughtShield)this.mark('throw',frame);
        if(name==='ko'){this.jumped=this.offstage=this.rescue=this.caughtShield=false;this.lastX=null;}
      }
      if(name==='grabCatch' && e.target===pip)this.jumped=false;
      if(name==='hit' && e.owner===pip && e.f===w.dogs[1]){
        const id=e.moveId,k=pip.kit;
        if(id===k.ground[0])this.mark('jab',frame);
        if(id===k.tilts.down)this.mark('tilt',frame);
        if(Object.values(k.air).includes(id))this.mark('air',frame);
        if(id===k.specials.side)this.mark('special',frame);
        this.smashAt=id===k.smashes.side?frame:null;
      }
      if(name==='ko' && e.f===w.dogs[1]){
        const last=w.matchCard.players[1].lastHit;
        if(this.smashAt!=null && last?.frame===this.smashAt && last.id===pip.kit.smashes.side && frame-this.smashAt<=600)this.mark('stock',frame);
        this.smashAt=null;
      }
    }
    step(w,input){
      const f=w.dogs[0], floor=w.terrain[0],center=(floor.x1+floor.x2)/2;
      if(f.stockLift || f.respawning || !f.stocks){this.lastX=null;return;}
      if(f.ground<0 && (f.x<floor.x1 || f.x>floor.x2)){
        this.offstage=true;
        if(f.attack?.specialSide==='up')this.rescue=true;
      }
      if(f.ground>=0 && !f.ledge && !f.floorAction && !f.grip && !f.stun && !f.tumble){
        if(this.jumped && w.terrain[f.ground].thin)this.mark('platform',w.matchFrames);
        if(this.offstage && this.rescue)this.mark('return',w.matchFrames);
        this.jumped=this.offstage=this.rescue=false;
      }
      if(f.ground!==0 || f.grip || f.stun || f.floorAction || f.tumble || f.attack || f.shield || f.impactLag || f.shieldStun || !input.x){this.lastX=null;return;}
      if(this.lastX!=null && this.lastX!==f.x && Math.sign(f.x-this.lastX)===Math.sign(input.x) &&
          (this.lastX-center)*(f.x-center)<=0)this.mark('move',w.matchFrames);
      this.lastX=f.x;
    }
    hud(el){
      const n=Object.keys(this.marks).length;
      el.hidden=false;el.textContent=n+' / 10 skills';el.setAttribute('aria-label',n+' of 10 Fight School skills demonstrated');
    }
    notice(frame){return this.last && frame-this.marks[this.last]<150?fieldSkills[this.last]:'';}
    panel(lessons,passed,showDialog,practice,back,over){
      const rows=lessons.map(({id},i)=>{
        const frame=this.marks[id],when=frame==null?'':Math.floor(frame/3600)+':'+String(Math.floor(frame/60)%60).padStart(2,'0');
        const result=when?'In this fight · '+when:passed.includes(id)?'Previously cleared':'Practice';
        return '<li><button class="utility" data-field-lesson="'+i+'"><strong>'+fieldSkills[id]+'</strong><small>'+result+'</small></button></li>';
      }).join('');
      showDialog('field-card','Skills from this fight','<p>'+Object.keys(this.marks).length+' of '+lessons.length+
        ' demonstrated against Brisket. Choose a skill to practice it with Pip.</p><ul class="field-skills">'+rows+
        '</ul><button class="primary" id="field-back">'+(over?'Match result':'Back to fight')+'</button>',false);
      const body=document.getElementById('dialog-body');
      for(const b of body.querySelectorAll('[data-field-lesson]'))b.onclick=()=>practice(Number(b.dataset.fieldLesson));
      const exit=document.getElementById('field-back');exit.onclick=back;exit.focus({preventScroll:true});
    }
  }
  function bindPreview(source,move,movePreview,{coat,canPractice,settings,storage,back,swap,guard,rival,practice,coatFor}){
    const {kind,side}=source,$=id=>document.getElementById(id);
    $('move-back').onclick=back;
    if($('move-branch'))$('move-branch').onclick=()=>{
      swap({...source,side:side==='jab-chain'?'jab-follow':'jab-chain'});
      $('move-branch').focus({preventScroll:true});
    };
    if($('move-guard-fight'))$('move-guard-fight').onclick=()=>guard({
      mode:'solo',p1:move.rival,p2:kind,stage:move.stage,cpuLevel:'rival',minutes:7,stockCount:3,
      coats:[coatFor(0,move.rival),coat],fetch:false,ledgeStrike:movePreview.ledgeStudy.right?'right':'left'
    });
    if($('move-rival'))$('move-rival').onclick=()=>rival(kind);
    if(canPractice){
      if(cleared(storage,kind+'-'+move.index))$('move-try').textContent='Practice again · ✓';
      $('move-try').onclick=()=>practice({...settings,mode:'local',stage:move.stage,form:'original',p1:kind,p2:move.rival,coats:[coat,0],fetch:false,
        minutes:0,lesson:move.index,fighterCourse:kind,specialStudy:source,closeRope:movePreview.closeRope,smashStudy:movePreview.smashStudy,ledgeStudy:movePreview.ledgeStudy});
    }
    $('move-play').focus({preventScroll:true});
  }
  window.FighterSchool={bindPreview,courses,Trial,Sparring,Example,hint,sheet,tryoutSheet,mark,cleared,study,makeTrial,Demonstration,preview,FieldCard};
})();
