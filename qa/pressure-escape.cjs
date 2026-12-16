'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
global.window=globalThis;
for(const mod of ['engine','roster','online','pack-battle','pack-grab','pack-ledge'])require('../docs/'+mod+'.js');
const {Battle,kits,idleInput:idle,seededRandom}=DogFight;
const dogs=Object.keys(kits);
// Real contacts only. Compare a passive target against eleven defensive
// choices, first on frame 1 and then on frame 6, repeated every four frames.
// A dodge into a second jab is not an escape. Require twelve clear frames.
function pressure(mode,p1,p2,guard,plan,delay=0){
  const team=mode==='pin',disc=mode==='disc',group=team||mode==='group';
  const seats=(team?[p1,p2,'brisket','otis']:[p1,p2]).map(dog=>({dog}));
  const w=group?new DogPack.PackBattle(seats,'viaduct',17,3,team?2:0):
    new Battle({p1,p2,stage:'nightmail',mode:'local',grappleKits:true},()=>{},seededRandom(17));
  const [a,b]=w.dogs;
  for(const [i,f] of w.dogs.entries())Object.assign(f,{ground:0,x:[disc?384:548,600,652,1110][i],y:w.terrain[0].y,face:i?-1:1,invuln:0});
  if(team)assert.deepEqual(w.opponents(b),[a,w.dogs[2]]);
  let first,action,contacts=0,t,from,clean=false;
  w.emit=(type,e)=>{
    if(e.f!==b)return;
    if(type==='block'||type==='hit'){
      if(action&&type==='hit')action=null;
      first??=t;from??=type;contacts++;
    }
    if(first!==undefined&&['jump','dodge','hitstunCancel','tumbleEscape','tech','impactTech','parry'].includes(type))action??={at:t-first,type,plan,delay};
  };
  function press(f,start){
    const dx=b.x-f.x;
    const aim=Math.abs(dx)>(disc?218:66)||Math.sign(dx)!==f.face?Math.sign(dx):0;
    const tap=t>=start&&(t-start)%7===0;
    return {...idle,x:aim,...(disc?{special:tap}:{quickAttack:true,attack:tap})};
  }
  for(t=0;t<190&&!clean&&b.stocks===3;t++){
    const n=t-first;
    let answer={...idle,shield:guard};
    if(n>delay&&plan){
      const tap=(n-delay)%4===1;
      if(plan.startsWith('jump'))answer={...idle,x:plan==='jumpL'?-1:plan==='jumpR'?1:0,jump:tap,shield:guard&&b.ground>=0};
      if(plan.startsWith('roll'))answer={...idle,x:plan==='rollL'?-1:1,shield:tap};
      if(plan==='spot')answer={...idle,y:1,shield:tap};
      if(plan.startsWith('flick'))answer={...idle,x:(n-delay)%4<2?(plan==='flickL'?-1:1):0,jump:tap};
      if(plan.startsWith('diagonal'))answer={...idle,x:plan==='diagonalL'?-1:1,y:-1,shield:tap};
      if(plan==='guardJump')answer={...idle,shield:(n-delay)%8<5,jump:tap};
    }
    if(group)w.frame([press(a,0),answer,...team?[press(w.dogs[2],8),idle]:[]]);
    else w.step(1/60,press(a,0),answer);
    if(action&&t-first>=action.at+12)clean=true;
  }
  return {first,from,action:clean?action:null,contacts,stocks:b.stocks};
}
for(const mode of ['duel','group','pin','disc'])for(const guard of [true,false])test(mode+(guard?' block':' low damage')+' pressure allows active defense',()=>{
  const cases=[];
  for(const p1 of (mode==='disc'?['clover']:dogs))for(const p2 of dogs){
    const dummy=pressure(mode,p1,p2,guard,null);
    assert.equal(dummy.from,guard?'block':'hit');
    const results=[0,5].flatMap(delay=>['jump','jumpL','jumpR','rollL','rollR','spot','flickL','flickR','diagonalL','diagonalR','guardJump'].map(plan=>pressure(mode,p1,p2,guard,plan,delay))).filter(r=>r.action&&r.stocks===3);
    const best=results.sort((a,b)=>a.action.at-b.action.at)[0];
    assert.ok(best,mode+' '+p1+' vs '+p2+' '+guard);
    cases.push({p1,p2,...best.action,contacts:dummy.contacts});
    if(process.env.DF3_LOG_ESCAPES)console.log('escape',JSON.stringify({mode,from:dummy.from,percent:0,...cases.at(-1)}));
  }
  cases.sort((a,b)=>a.at-b.at);
  console.log(mode,guard,cases.length,cases[0].at,JSON.stringify(cases.at(-1)));
  assert.equal(cases.length,mode==='disc'?6:36);
  assert.ok(cases.at(-1).at <= (mode==='pin'?125:mode==='disc'?18:80),JSON.stringify(cases.at(-1)));
});
