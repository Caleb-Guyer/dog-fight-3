'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle'])require('../docs/'+name+'.js');
const {PackBattle,stages,stageCatalog,roster,idleInput}=DogPack;
const dogs=Object.keys(roster);
function make(stage,dog){
  return new PackBattle([dog,'pip',...(stages[stage]?['brisket','fern']:[])].map(dog=>({dog})),stage,42);
}
function attempt(stage,dog,dir,route){
  const b=make(stage,dog),f=b.dogs[0],floors=b.terrain.filter(p=>!p.thin);
  const roof=dir>0?floors[0]:floors.at(-1),lip=dir>0?roof.x1:roof.x2;
  const high=route==='high',miss=route==='wait';
  Object.assign(f,{x:lip-dir*(high?110:63),y:roof.y+(high?-108:90),ground:-1,coyote:0,jumps:high?1:0,
    vx:0,vy:75,face:route==='backwards'?-dir:dir});
  const moves=new Set();
  for(let i=0;i<180;i++){
    const up=!high&&(i===0||i===27&&f.hopWindow>0);
    b.frame(b.dogs.map((other,j)=>j||miss?idleInput:{...idleInput,x:f.ledge?(f.ledge.left?1:-1):(f.x-lip)*dir<95?dir:0,jump:high&&i<18,y:up?-1:0,special:!!up}));
    if(f.attack)moves.add(f.attack.moveId);
    if(f.stocks<3 || f.ground>=0)return {stocks:f.stocks,ground:f.ground,moves:[...moves]};
  }
  return {stocks:f.stocks,ground:f.ground,moves:[...moves]};
}

for(const stage in stageCatalog)test(stage+' gives every dog an active return or a lost stock at both ends',()=>{
  for(const dog of dogs)for(const dir of [-1,1])for(const route of ['low','high','backwards','wait']){
    const result=attempt(stage,dog,dir,route);
    const context=[stage,dog,dir,route,JSON.stringify(result)].join(' ');
    assert.equal(result.stocks,route==='wait'?2:3,context);
    if(route!=='wait')assert(result.ground>=0,context);
    if(route==='low'||route==='backwards')assert(result.moves.length>0,context);
  }
});
function climb(stage,dog,from,to,offset){
  const b=make(stage,dog),f=b.dogs[0];
  const p=b.terrain[from],q=b.terrain[to];
  Object.assign(f,{x:offset??(p.x1+p.x2)/2,y:p.y,ground:from,face:q.x1>p.x1?1:-1});

  for(let i=0;i<150;i++){
    const floor=b.terrain[to];
    const x=Math.sign((floor.x1+floor.x2)/2-f.x);
    b.frame(b.dogs.map((other,j)=>j?idleInput:{...idleInput,x,jump:i<16||i>=25&&i<41}));
    if(f.ground===to)return true;

  }
  return false;
}
const paths=[['foundry',4,0],['foundry',4,1],['viaduct',1,0],['viaduct',2,0],
  ['garden',1,0,606],['garden',2,1,1140],['signal',0,1,515],['signal',0,2,1060]];

for(const [stage,from,to,x] of paths)test(stage+' allows a jump from deck '+from+' to '+to,()=>{
  for(const dog of dogs)assert(climb(stage,dog,from,to,x),dog);
});
