'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
global.window=globalThis;
for(const mod of ['engine','roster','online','pack-battle','pack-grab','pack-ledge'])require('../docs/'+mod+'.js');
const {Battle,kits,idleInput:idle,seededRandom}=DogFight;
const {PackBattle}=DogPack;
const kinds=Object.keys(kits);
const directions=[['forward',1,0],['back',-1,0],['up',0,-1],['down',0,1]];
function check(pack,p1,p2,[name,x,y],percent,plan,press){
  const w=pack?new PackBattle([p1,p2].map(dog=>({dog})),'nightmail',41):
    new Battle({p1,p2,stage:'nightmail',mode:'local',grappleKits:true},undefined,seededRandom(41));
  // Hold the initial grab until a directional throw, then pursue the
  // landing. A successful tech, dodge or jump has to begin before a
  // passive defender would be grabbed again. Count actual events.
  const [a,b]=w.dogs;
  for(const [i,f] of w.dogs.entries())Object.assign(f,{ground:0,x:564+i*45,y:w.terrain[0].y,face:i?-1:1,invuln:0});
  b.damage=percent;
  let release,escape,caught,t;
  w.emit=(type,e)=>{
    if(type==='throwRelease')release??=t;
    if(release===undefined)return;
    if(type==='grabCatch'&&e.f===a)caught??=t-release;
    if(e.f===b&&['dodge','jump','tumbleEscape','impactTech','tech','hitstunCancel'].includes(type))escape??=t-release;
  };
  for(t=0;t<138;t++){
    const n=t-release,dir=Math.sign(b.x-a.x),distance=Math.abs(b.x-a.x);
    const tryAgain=distance<77&&dir===a.face;
    const holder={...idle,grab:t===0,...(t===20?{x,y,grabX:x}:{}),
      ...(n>=1?{x:tryAgain?0:dir,grab:tryAgain&&n%2===1}:{})};
    const reply=n>=1 && plan?{...idle,x:dir,...(plan==='tech'?{shield:n===15}:{[plan]:press?n===press:n%3===1})}:idle;
    if(pack)w.frame([holder,reply]);else w.step(1/60,holder,reply);
    if(escape!==undefined || caught!==undefined)break;
  }
  assert(release>20,p1+' '+p2+' '+name);
  return {escape,caught};
}
for(const pack of [false,true])test((pack?'group':'duel')+' throws allow an escape from an immediate repeat grab',()=>{
  const summary=[];
  for(const p1 of kinds){
    const row={p1,tries:0,catches:0,late:[],missed:0,earliest:999,latest:0};
    for(const p2 of kinds)for(const d of directions)for(const pct of [0,30]){
      const passive=check(pack,p1,p2,d,pct,null);
      const jump=check(pack,p1,p2,d,pct,'jump'),dodge=check(pack,p1,p2,d,pct,'shield');
      const tech=check(pack,p1,p2,d,pct,'tech');
      const frame=Math.min(jump.escape??Infinity,dodge.escape??Infinity,tech.escape??Infinity);
      if(process.env.DF3_LOG_ESCAPES){
        const plan=frame===jump.escape?'jump':frame===dodge.escape?'shield':'tech';
        let buffer;
        if(passive.caught!==undefined){
          // Probe one press at a time. A one-frame gap between actions can have a wider input window.
          for(const option of ['jump','shield']){
            let run=0;
            for(let t=1;t<passive.caught && t<=50;t++){
              const sample=check(pack,p1,p2,d,pct,option,t);
              run=sample.escape<passive.caught?run+1:0;
              if(run>(buffer?.window||0))buffer={single:option,earliest:t-run+1,latest:t,window:run};
            }
          }
          assert(buffer?.window>=5,JSON.stringify({pack,p1,p2,d,pct,buffer}));
        }
        console.log('escape',JSON.stringify({mode:pack?'group':'duel',p1,p2,from:d[0],percent:pct,plan,at:frame,passiveGrab:passive.caught,...buffer}));
      }
      if(passive.caught!==undefined){
        row.catches++;
        if(!(frame<passive.caught))row.late.push([p2,d[0],pct,passive.caught,frame,jump.caught,dodge.caught]);
      }
      if(!Number.isFinite(frame)){row.missed++;console.log('none',p1,p2,d[0],pct);}
      else{row.earliest=Math.min(frame,row.earliest);row.latest=Math.max(frame,row.latest);}
      row.tries++;
    }
    assert.equal(row.tries,48);assert.equal(row.missed,0,p1);assert.deepEqual(row.late,[],p1);
    summary.push(row);
  }
  assert.equal(summary.length,6);
  console.log(JSON.stringify(summary));
});