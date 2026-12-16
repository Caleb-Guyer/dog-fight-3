'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const file of ['engine','roster','fighter-lessons','move-guide'])require('../docs/'+file+'.js');
const {kits,moves,throws,pummels,grabs,specials,smashes}=DogFight;
const data={keyFor:(i,id)=>'Key'+i+'_'+id,padFor:(i,id)=>'Pad'+i+'_'+id,strikeKeys:i=>'Aim'+i,
  specialInputs:{neutral:'Special alone',side:'Side + Special',up:'Up + Special',down:'Down + Special'}};
const sections={air:'attack',smashes:'smash',specials:'special',throws:'grab',defense:'shield'};
for(const [kind,kit] of Object.entries(kits))test(kind+' guide and its demonstrations follow the active kit and both bindings',()=>{
  for(const [section,button] of Object.entries(sections)){
    const page=MoveGuide.sheet(kind,section,{...data,settings:{quickAttack1:false,tiltStick:true}});
    assert(!/undefined|NaN|\bnull\b|<span><\/span>/.test(page),kind+' '+section);
    assert.equal(page.match(/<details/g)?.length,page.match(/<\/details/g)?.length);
    for(const input of ['Key0','Key1','Pad0','Pad1'])assert(page.includes(input+'_'+button));
    const row=(dir,id,category,list,watch)=>{
      const key='data-direction="'+dir+'" data-category="'+category+'"';
      const at=page.indexOf(key);
      assert(at>=0,kind+' '+id+' missing');
      const block=page.slice(at,page.indexOf('</li>',at));
      const move=list[id];
      assert(block.includes('<strong>'+move.label+'</strong>'),block);
      if(watch){
        assert(block.includes('data-watch-move="'+watch+'"'),watch);
        assert.equal(FighterSchool.study(kind,watch).id,id,kind+' '+watch);
      }
      if(category==='air'&&move.late)
        assert(block.includes('Clean '+move.dmg+'%. Late '+move.late.dmg+'% from frame '+Math.round(move.late.start*60)));
      if(move.landingWindow){
        const [first,next]=move.landingWindow;
        assert(block.includes('frames '+first+'–'+(next-1)+' takes '+move.land+' frames'));
        assert(block.includes('cuts it to '+Math.ceil(move.land/2)+'.'));
      }
      if(move.meteor)assert(block.includes('flight frame '+(move.meteor+1)));
      if(dir==='floorAttack')assert(block.includes(move.hint));
    };
    if(section==='air'){
      assert(page.includes('Holding Attack starts a smash')&&page.includes('Flick the aim stick to tilt'));
      assert(page.includes(kit.ground.map(id=>moves[id].label).join(' / ')));
      for(const [dir,id] of Object.entries(kit.tilts))row(dir,id,'tilts',moves,'tilt-'+dir);
      row('dash',kit.dashAttack,'dash',moves);
      for(const [dir,id] of Object.entries(kit.air))row(dir,id,'air',moves,'land-'+dir);
      assert.equal(FighterSchool.study(kind,'down-air').id,kit.air.down);
    }else if(section==='specials'){
      for(const [dir,id] of Object.entries(kit.specials))row(dir,id,'specials',specials,dir);
      assert(page.includes(kit.recovery));
      row('ledge',kit.ledgeAttack,'ledge',moves,'ledge-attack');
    }else if(section==='smashes'){
      for(const [dir,id] of Object.entries(kit.smashes))row(dir,id,'smashes',smashes,'smash-'+dir);
    }else if(section==='throws'){
      for(const grip of ['grab','dashGrab','pivotGrab'])row(grip,kit[grip],'throws',grabs);
      row('pummel',kit.pummel,'throws',pummels);
      for(const [dir,id] of Object.entries(kit.throws))row(dir,id,'throws',throws);
    }else{
      row('floorAttack',kit.floorAttack,'defense',moves);
      const {spot,roll}=kit.defense,{neutral,directional}=kit.airDodge;
      assert(page.includes('on frames '+neutral[1]+'–'+neutral[2]));
      assert(page.includes('on frames '+spot[1]+'–'+spot[2]+' and finishes on frame '+spot[0]));
      assert(page.includes('gives you '+directional[3]+' frames of landing lag'));
      assert(page.includes('forward roll in '+roll[0]+' frames'));
      assert(page.includes('<strong>'+kit.ledgeRoll.label+'</strong>'));
      for(const id of ['directionalAirDodge','ledgeRoll','floorAttack']){
        const line=page.split('data-direction="'+id+'"')[1].split('</li>')[0];
        if(kind==='fern')assert(!/\bPip\b/.test(line));
        if(kind==='otis')assert(!/\bBrisket\b/.test(line));
      }
    }
  }
});
