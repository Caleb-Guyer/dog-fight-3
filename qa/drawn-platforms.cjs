'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
global.window=globalThis;
require('../docs/engine.js');
require('../docs/arena-art.js');
// Only inspect draw destinations in memory. Pixel sampling runs on hosted browsers.
const brush=new Proxy({},{get:(t,k)=>t[k]||(()=>{})});
global.OffscreenCanvas=class {getContext(){return brush;}};
for(const stage of Object.keys(DogFight.arenas))test(stage+' matches all drawn platform positions in previews and fights',()=>{
  for(const form of ['original','flat','trio','counterweights']){
    for(const time of [0,.5,1.4,2.4,4.8,6.732,7.2,12])for(const preview of [true,false]){
      const floors=DogFight.platforms(DogFight.stageGeometry(stage,form),time);
      const ops=[];
      const ctx=new Proxy({drawImage(surface,x,y,w,h){
        // The suspended Canal ferry sprite starts 56 native pixels above its deck.
        if(stage==='canal' && form==='original' && w===192 && h===186)y+=168;
        ops.push([x,y,w]);
      }},{get:(t,k)=>t[k]||(()=>{})});
      ArenaArt.draw(ctx,stage,time,preview?undefined:{left:-10,right:1220,top:-5,bottom:750},form,preview?undefined:floors);
      for(const {x1,x2,y} of floors)assert(ops.some(([x,top,width])=>Math.abs(x1-x)<.001 &&
        Math.abs(y-top)<.001 && Math.abs(x2-(x+width))<.001),JSON.stringify({stage,form,time,preview,x1,x2,y}));
    }
  }
});
