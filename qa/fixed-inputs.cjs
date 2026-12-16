'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
for(const name of ['controls','engine','roster','online','pack-battle','pack-input'])require('../docs/'+name+'.js');
const {idleInput,fighters,seededRandom,Battle}=DogFight;
const {PackBattle,PackInput,PackKeys}=DogPack;
const buttons=FightControls.defaults('pad')[0],prefs=DogPack.packPreferences()[0];
const cases={
  tap:'jump',
  hold:'jump:0:24',
  aerial:'jump attack',
  fall:'jump:0:24 down:29:33',
  reverse:'right:0:11 left:11:19',
  drop:'down:0:7',
  release:'shield:0:16',
  punish:'shield:0:16 grab:16',
  counter:'shield:0:18 jump:9 attack:9',
  buffer:'attack:0 attack:12',
  landing:'jump attack:17'
};
// Replay a fixed timeline of device samples. This measures simulation
// consistency across render cadences, not hardware polling or display latency.
function measure(kind,group,trial,hz){
  const stage=trial==='drop'?'picnic':'nightmail';
  const list=[kind,'brisket'].map((dog,i)=>({dog,source:'keys'+i,name:dog}));
  const w=group?new PackBattle(list,stage,196):
    new Battle({mode:'local',stage,p1:kind,p2:'brisket',fetch:false},undefined,seededRandom(196));
  const f=w.dogs[0],ground=trial==='drop'?1:0,platform=w.terrain[ground];
  Object.assign(f,{x:(platform.x1+platform.x2)/2,y:platform.y,ground,face:1});
  const map=new PackInput(),keys=new PackKeys(),rows=[],held=[];
  for(const token of cases[trial].split(' ')){
    const [key,start=0,end]=token.split(':');
    held.push([key,+start,end?+end:+start+1]);
  }
  let credit=0,renders=0;
  while(rows.length<96){
    renders++;credit+=60;
    while(credit>=hz && rows.length<96){
      credit-=hz;
      const t=rows.length;
      for(const [key,start,end] of held){
        if(t===start)keys.press(key);
        if(t===end)keys.held.delete(key);
      }
      const first=map.read(f,null,keys,buttons,prefs);
      if(group)w.frame([first,idleInput]);else w.step(1/60,first,idleInput);
      keys.consume();
      rows.push([f.x,f.y,f.vx,f.vy,f.ground,f.face,f.shortHopFlight,f.attack?.moveId,f.fastFall,f.drop,f.shield,f.shieldDrop,f.landingLag,f.attack?.time,f.jumpBuffer,f.lastMove]);
    }
  }
  assert.equal(renders,Math.ceil(96*hz/60));
  return rows;
}
for(const kind of Object.keys(fighters)){
  test(kind+' response at 30, 60, 120 and 144 display updates per second',()=>{
    const base={};
    for(const group of [false,true]){
      const runs={};
      for(const name of Object.keys(cases)){
        const ref=runs[name]=measure(kind,group,name,60);
        if(group)assert.deepEqual(ref,base[name],kind+' mode parity '+name);
        else base[name]=ref;
        for(const hz of [30,120,144])assert.deepEqual(measure(kind,group,name,hz),ref,kind+' '+group+' '+name+' '+hz);
      }
      const peak=name=>Math.min(...runs[name].map(r=>r[1]));
      assert(peak('hold')<peak('tap')-50);
      const kit=DogFight.kits[kind];
      for(const name of ['aerial','counter']){
        assert(runs[name].some(r=>r[6] && r[7]===kit.air.neutral));
      }
      assert(runs.punish.some(r=>r[7]===kit.grab));
      assert.equal(runs.reverse.findIndex(r=>r[5]===-1),11);
      assert.equal(runs.drop.findIndex(r=>r[4]<0),2);
      assert.equal(runs.release.findIndex(r=>r[11]>0),16);
      assert([29,30].includes(runs.fall.findIndex(r=>r[8])));
      assert(runs.buffer.some(r=>r[7]));
      assert.equal(runs.buffer.at(-1)[7],undefined);
      assert.equal(Math.round(60*Math.max(...runs.landing.map(r=>r[12]))),
        {pip:0,brisket:9,noodle:2,clover:7,fern:0,otis:9}[kind]);
      assert(!runs.landing.at(-1)[12] && runs.landing.at(-1)[4]===0);
    }
  });
}
