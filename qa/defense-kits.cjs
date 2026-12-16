'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','pack-grab','pack-ledge','pack-room','combo-lab'])require('../docs/'+name+'.js');
const {Battle,kits,idleInput}=DogFight,{PackBattle,PackRollback}=DogPack;
const lineup=dog=>[{dog},{dog:'pip'}];
const duel=(p1,defenseKits=true)=>new Battle({p1,p2:'pip',mode:'local',stage:'nightmail',defenseKits});
for(const [dog,base,contacts] of [['fern','pip',[[8,5],[13,7]]],['otis','brisket',[[12,8],[12,8]]]]){
  test(dog+' get-up has its own reach, launch and punish timing on both sides',()=>{
    for(const dir of [1,-1])for(const behind of [false,true]){
      const [frame,damage]=contacts[Number(behind)],sign=dir*(behind?-1:1);
      const launches=[];
      for(const w of [duel(dog),new PackBattle(lineup(dog),'nightmail',51)]){
        const [f,r]=w.dogs;
        for(const [i,d] of w.dogs.entries())Object.assign(d,{ground:0,x:580+i*sign*46,y:w.terrain[0].y,face:i?-sign:dir,invuln:0});
        const hits=[];
        w.emit=(type,e)=>{if(type==='hit')hits.push([e.moveId,Math.round(e.owner.attack.time*60),r.damage]);};
        w.beginFloorAction(f,'floorAttack',0);
        for(let n=0;n<55;n++){
          if(w.seats)w.frame([idleInput,idleInput]);else w.step(1/60,idleInput,idleInput);
          if(hits.length&&!launches[w.seats?1:0]){
            assert.equal(Math.sign(r.vx),sign);
            launches.push([r.vx,r.vy,r.stun]);
          }
        }
        assert.deepEqual(hits,[[kits[dog].floorAttack,frame,damage]]);
        assert(!f.floorAction);
        w.spawn(f,true);assert.equal(f.kit.floorAttack,kits[dog].floorAttack);
      }
      assert.deepEqual(launches[0],launches[1]);
    }
  });
  test(dog+' defense respects legacy rollback, a stock change and copying a prior recording',()=>{
    for(const use of [true,false]){
      const r=new PackRollback(lineup(dog),'nightmail',32,0,()=>{},0,true,0,0,true,2,3,true,true,true,true,true,true,true,true,true,true,use);
      const spec=kits[use?dog:base];
      const previous=duel(dog,use);
      const current=duel(dog);current.copyFightFrom(previous);
      for(const w of [previous,current,r.known,r.world]){
        for(const retry of [false,true]){
          const f=w.dogs[0];if(retry)w.spawn(f,true);
          assert.equal(f.kit.grab,kits[dog].grab);
          for(const key of ['floorAttack','ledgeRoll','wallKick','defense','airDodge'])assert.deepEqual(f.kit[key],spec[key]);
          w.beginGroundDodge(f,'right');
          assert.equal(f.floorAction.distance,spec.defense.rollDistance);
          assert.equal(Math.round(f.floorAction.duration*60),spec.defense.roll[0]);
        }
      }
    }
  });
  test(dog+' shared tapes select the recorded dodge rules including the preceding release',()=>{
    const w=new Battle({mode:'training',p1:dog,p2:'pip',stage:'nightmail'});
    const card=ComboLab.capture(w);card.takes=ComboLab.houseTape().takes;
    const data=JSON.parse(Buffer.from(ComboLab.encode(card),'base64url').toString());
    for(const version of [26,25]){
      const read=ComboLab.decode(Buffer.from(JSON.stringify(data)).toString('base64url'));
      assert(read);const rule=ComboLab.replayRules(read.config);
      assert.equal(rule.grappleKits,true);assert.equal(rule.defenseKits,version===26);
      assert.equal(new Battle({...rule,mode:'training'}).dogs[0].kit.floorAttack,kits[version===26?dog:base].floorAttack);
      assert.equal(data.shift(),version);
    }
  });
}
test('each dog offers a different roll, aerial burst, ledge exit and get-up',()=>{
  for(const pick of [k=>k.defense.rollDistance,k=>k.airDodge.distance,k=>k.ledgeRoll.distance,k=>k.floorAttack])
    assert.equal(new Set(Object.values(kits).map(pick)).size,6);
});
