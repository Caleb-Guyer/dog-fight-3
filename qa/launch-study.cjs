'use strict';
const assert=require('node:assert/strict');
global.window=global;
for(const file of ['engine','roster','online','pack-battle'])require('../docs/'+file+'.js');
const {Battle,fighters,kits,idleInput}=DogFight;
const all=Object.keys(fighters);
function strike(attacker,target,{charge=0,range=62,edge=false,old=0,pct=120,center=600,group=false,dir=[0,0]}={}){
  let frame=0,hit=0,sweet=false,actionable=null,launch=false,freeze=0,damage=0,whiff=true,speed=0;
  const events=(type,e)=>{
    if(type==='sweetSpot')sweet=true;
    if(type==='hit'){hit=frame;speed=Math.round(e.speed||0);}
    if(type==='launchDI')launch=true;
  };
  const list=[attacker,target].map((dog,i)=>({dog,source:'keys'+i,name:dog}));
  const w=group?new DogPack.PackBattle(list,'nightmail',173):
    new Battle({p1:attacker,p2:target,stage:'nightmail',fetch:false,mode:'local'},events,()=>.4);
  if(group)w.emit=events;
  const [a,d]=w.dogs,p=w.terrain[0],x=edge?p.x2-46:center;
  const id=a.kit.smashes.side;
  assert(x-range>=p.x1 && x<=p.x2);
  Object.assign(a,{x:x-range,y:p.y,ground:0,face:1,moveHistory:Array.from({length:old},()=>({moveId:id,shieldOnly:false}))});
  Object.assign(d,{x,y:p.y,ground:0,face:-1,damage:pct});
  const heavy={...idleInput,smash:true,smashX:1},aim={...idleInput,x:dir[0],grabX:dir[0],y:dir[1]};
  let exit;
  const life=d.stocks,ko=w.knockouts;
  // The group ledger records the credited seat but omits the blast line.
  // Observe it at elimination, before respawn moves the fighter.
  w.knockouts=function(out){
    if(out.includes(d)){
      const b=this.blastBounds();
      exit=d.x<b.left?'left':d.x>b.right?'right':d.y<b.top?'top':d.y>b.bottom?'bottom':'unknown';
    }
    return ko.call(this,out);
  };
  for(;frame<180+charge;frame++){
    const first=frame<=charge?heavy:idleInput,second=d.tumble?.pending?aim:idleInput;
    if(group)w.frame([first,second]);else w.step(1/60,first,second);
    if(w.hitStop>0)freeze++;
    if(d.damage>pct){damage=Math.max(damage,+(d.damage-pct).toFixed(1));whiff=false;}
    if(frame>charge && actionable===null && !a.smashCharge && !a.attack && !w.hitStop)actionable=frame-charge;
    if(life!==d.stocks)break;
  }
  return {attacker,target,group,pct,charge,old,range,edge,dir,hit:hit?hit-charge:0,damage,speed,sweet,launch,ko:d.stocks<life,whiff,actionable,freeze,exit:group?exit:w.matchCard?.losses.at(-1)?.zone};
}
// Keep the defender at the center of Night Mail or 46 units inside its
// right edge. The only defensive input is active while launch is pending.
// This isolates directional influence, not a subsequent aerial recovery.
const aims=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
const critical={fern:94,noodle:154,otis:42},rows=[],mismatches=[];
for(const a of all){
  const miss=strike(a,'pip',{range:400});
  assert(miss.whiff && miss.actionable>20);
  for(const t of all)for(const edge of [true,false])for(const charge of [0,60])for(const old of [0,3]){
    for(const range of [62,critical[a]].filter(Boolean))for(const pct of [0,120]){
      if(!pct && (old || edge || range!==62))continue;
      let neutral,escape=null;
      for(const dir of pct?aims:[aims[0]]){
        const setup={edge,charge,old,range,pct,dir},r=strike(a,t,setup),g=strike(a,t,{...setup,group:true});
        if(!neutral)neutral=r;
        if(!r.ko && !escape)escape=dir;
        const keys=['ko','hit','sweet','speed','damage','exit','launch','whiff'];
        const diff=keys.filter(key=>g[key]!==r[key]);
        if(diff.length)mismatches.push({r,g,diff});
      }
      rows.push({...neutral,miss:miss.actionable,escape});
    }
  }
}
assert.equal(rows.length,504);
assert(!rows.some(r=>r.whiff || r.hit<1 || r.exit==='unknown'));
assert(!rows.some(r=>r.pct===0 && r.ko));
assert(rows.filter(r=>r.range!==62).every(r=>r.sweet));
console.log(JSON.stringify({rows,mismatches}));
assert.equal(mismatches.length,0,'Duel and group differed on a clean strike');
