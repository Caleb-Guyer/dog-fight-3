'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
const site='http://127.0.0.1:8080/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
 try{
   for(const [group,width] of [[false,1000],[true,1000],[true,640]]){
     const p=await browser.newPage({viewport:{width,height:480},reducedMotion:'reduce'});
     const errors=[];p.on('pageerror',e=>errors.push(e.message));
     await p.goto(site+(group?'pack.html?local':'#solo'));
     if(!group){
       await p.locator('#lobby-more').press('Enter');await p.locator('#ball-info').press('Enter');
       assert.match(await p.locator('#fetch-keys').textContent({timeout:4000}),/Grab \(U\).*Attack \(J\)/i);
       await p.keyboard.press('Escape');
     }
     const sample=await p.evaluate(async({group,width})=>{
       await document.fonts.ready;
       const {Battle,idleInput:idle,seededRandom}=DogFight;
       const seats=['pip','brisket','noodle','otis'].map((dog,slot)=>({dog,name:'P'+(slot+1),slot}));
       const w=group?new DogPack.PackBattle(seats,'viaduct',29):new Battle({p1:'pip',p2:'brisket',stage:'nightmail',mode:'local',fetch:false},()=>{},seededRandom(29));
       const slab=w.terrain[0],x=(slab.x1+slab.x2)/2;
       for(const [i,f] of w.dogs.entries())Object.assign(f,{x:x+(i?55:0),face:i?-1:1,ground:0,y:slab.y});
       for(let t=0;t<9;t++){
         const input=t===0?{...idle,x:1,special:true}:idle;
         if(group)w.frame([input,idle,idle,idle]);else w.step(1/60,input,idle);
       }
       if(group)for(const i of [2,3])Object.assign(w.dogs[i],{x:w.dogs[0].x+(i===2?-67:72),y:slab.y-30*i,ground:-1});
       const canvas=document.createElement('canvas');
       canvas.width=width;canvas.height=480;canvas.style.cssText='position:fixed;top:0;left:0;width:'+width+'px;height:480px';document.body.append(canvas);
       const ctx=canvas.getContext('2d');
       const bars=[],real=ctx.fillRect;
       ctx.fillRect=function(x,y,width,height){
         if(this.fillStyle==='#f4c76a' && (width===8||width===9) && height===4)bars.push([x,y]);
         return real.apply(this,arguments);
       };
       if(group)DogPack.scene(ctx,width,480,w,w.time,seats,[],performance.now(),null,[0],0,0,true);
       else new DogFightView.FightView().draw(canvas,w,0,w.time);
       return {available:w.dogs[0].followPounce,bars,img:canvas.toDataURL().split(',')[1]};
     },{group,width});
     fs.writeFileSync('pounce-'+(group?'four':'two')+'-'+width+'.png',Buffer.from(sample.img,'base64'));
     console.log({group,width,available:sample.available,bars:sample.bars});
     assert(sample.available>0);assert(sample.bars.length>=2);assert.deepEqual(errors,[]);
     await p.close();
   }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
