'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const file of ['engine','roster','online','pack-battle','pack-review'])require('../docs/'+file+'.js');
const {PackBattle,PackRollback,StockReview}=DogPack,{idleInput}=DogFight;
const seats=['pip','brisket'].map((dog,i)=>({dog,source:'keys'+i,name:['Pip test','Brisket test'][i]}));
const chargeAt=103;
test('result shortcut names only the recorded, recent strike and always respects a lead change',()=>{
  const clip={base:{},loss:{frame:999,contact:{frame:909,move:'pipBoltKick',percent:127.9}}};
  assert.equal(DogPack.reviewLabel(clip,false),'Review Bolt Kick at 128%');
  assert.equal(DogPack.reviewLabel({...clip,leadChange:{}},true),'Watch lead change');
  assert.equal(DogPack.reviewLabel({...clip,exchange:{}},true),'Review smash exchange');
  clip.loss.contact.frame--;
  assert.equal(DogPack.reviewLabel(clip,false),'Review last stock');
  assert.equal(DogPack.reviewLabel(clip,true),'Review finish');
  clip.loss.contact=null;
  assert.equal(DogPack.reviewLabel(clip,true),'Review finish');
  assert.equal(DogPack.reviewLabel(null,true),'Review finish');
});
function row(n,charge,jab,side,attacker=0,answer='jab'){
  const offset=n-chargeAt;
  const heavy={...idleInput,smash:offset>=0 && offset<charge,smashY:side==='up'?-1:0};
  const light={...idleInput,quickAttack:true,attack:answer==='jab' && offset===jab,shield:answer==='shield'};
  return attacker?[light,heavy]:[heavy,light];
}
function sample(w){return [w.matchFrames,w.random.state,w.dogs.map(f=>[f.x,f.y,f.vx,f.vy,f.damage,f.stocks,f.attack?.moveId])];}
function run(charge,jab,side,attacker=0,damage=0){
  const roster=attacker?[seats[1],seats[0]]:seats;
  const w=new PackBattle(roster,'nightmail',3),t=new StockReview(),frames=[];
  w.openEdgeDuel(attacker,damage);
  w.emit=(n,e)=>t.recordContact(n,e);
  for(let n=0;n<220;n++){
    const inputs=row(n,charge,jab,side,attacker);
    t.before(w);w.frame(inputs);t.after(w,inputs);frames[w.matchFrames]=sample(w);
  }
  return {t,w,frames};
}
test('both seats can watch a real charge interruption, early jab, even clash and breakthrough before any KO',()=>{
  for(const attacker of [0,1])for(const [charge,jab,side,result] of
    [[46,36,'up','charge'],[46,43,'up','windup'],[8,7,'up','recoil'],[46,45,'up','won'],[8,9,'side','won']]){
    const {t,w,frames}=run(charge,jab,side,attacker),clip=t.exchange,end=sample(w);
    assert.equal(t.latest,null);assert.equal(t.pauseClip(),clip);assert.equal(clip.exchange.result,result);
    if(result==='windup')assert(clip.exchange.startupLeft>=1 && clip.exchange.startupLeft<=4);
    if(result==='won' || result==='recoil')assert.equal(clip.exchange.charge,Math.round((charge-1)/60*100));
    assert.equal(clip.exchange.attacker,attacker);assert.equal(clip.exchange.reply,'brisketCheck');
    const watch=t.playback(false,clip),begin=watch.world.matchFrames;
    assert(begin<=chargeAt && begin>0,'rewind before the original input');
    while(watch.step()){}
    assert.deepEqual(sample(watch.world),frames[watch.world.matchFrames]);
    assert.equal(watch.world.matchFrames,clip.at+30);
    const play=t.playback('together',clip);
    while(play.step(row(play.world.matchFrames,8,7,'side',attacker,'shield'))){}
    assert.equal(play.answer.result,'block');assert.equal(play.world.dogs[1-attacker].damage,0);
    assert.deepEqual(sample(w),end);
  }
});
test('a later knockout keeps its stock replay and the earlier clash remains separately playable',()=>{
  const {t}=run(46,47,'side',0,120);
  assert(t.latest && t.exchange);assert.equal(t.pauseClip(),t.latest);
  const play=t.playback('together',t.exchange);
  while(play.step(row(play.world.matchFrames,46,36,'side'))){}
  assert.equal(play.answer.result,'charge');
});
test('a late remote jab replaces the prediction and both stations can retry their confirmed exchange',()=>{
  for(const mine of [0,1]){
    const net=new PackRollback(seats,'nightmail',3,mine,()=>{}),t=net.review=new StockReview(mine);
    for(const world of [net.known,net.world])world.openEdgeDuel(0,0);
    net.known.emit=(type,e)=>t.recordContact(type,e);
    const packets=[];
    for(let n=0;n<210;n++){
      const inputs=row(n,46,43,'up');
      packets.push(DogOnline.pack(inputs[1-mine],true));
      if(n>=5)assert(net.receive(1-mine,n-5,packets[n-5]));
      assert(net.tick(inputs[mine]));
    }
    for(let n=205;n<210;n++)assert(net.receive(1-mine,n,packets[n]));
    net.confirm();const before=sample(net.known),clip=t.exchange;
    assert.equal(clip.exchange.result,'windup');assert.equal(clip.pilot,mine);
    assert.equal(t.playback('together',clip),null);
    const play=t.playback(true,clip);
    while(play.step(row(play.world.matchFrames,46,45,'up',0,mine?'shield':'jab')[mine])){}
    assert.equal(play.answer.result,mine?'block':'windup');
    assert.deepEqual(sample(net.known),before);assert.deepEqual(sample(net.world),before);
  }
});
