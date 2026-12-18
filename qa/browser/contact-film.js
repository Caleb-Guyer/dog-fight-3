'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const assert=require('node:assert/strict'),fs=require('node:fs');
const rounds=[['light','hit'],['charge','hit'],['clash','attackClash'],['parry','parry'],['break','break'],['tip','sweetSpot'],['ko','ko']];
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  const meta=[];let count=0;
  fs.mkdirSync('footage',{recursive:true});
  try{
    for(const [i,[label,required]] of rounds.entries()){
      const p=await browser.newPage({viewport:{width:1152,height:648}});
      const errors=[];p.on('pageerror',e=>errors.push(e.stack));
      await p.clock.install({time:new Date('2030-01-01T00:00:00Z')});
      await p.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
      await p.goto('http://127.0.0.1:8080/pack.html?local&duel=edge');
      await p.locator('[data-dog='+(label==='tip'?'noodle':'pip')+']').click();
      await p.locator('#couch-slots [data-slot="1"]').click();await p.locator('[data-dog=brisket]').click();
      await p.evaluate(({i,label})=>{
        const id=document.createElement('div');
        id.textContent='0'+(i+1)+' / 07';
        id.style.cssText='position:fixed;left:18px;top:64px;background:#252337;color:#f6c765;padding:7px 12px;font:22px Cabinet,monospace;z-index:40';
        document.body.append(id);
        const frame=DogPack.PackBattle.prototype.frame;
        window.sim=0;window.sequence=[];window.notes=[];window.active=[];
        DogPack.PackBattle.prototype.frame=function(row){
          if(!sim){
            this.openEdgeDuel(0,label==='ko'?150:0,label==='tip');
            if(label==='tip')for(const f of this.dogs)f.x-=385;
            if(label==='break')this.dogs[1].shieldHP=.09;
            if(label==='ko')this.dogs[1].stocks=1;
            const emit=this.emit;
            this.emit=(type,d)=>{
              if(sim>=70){
                sequence.push([sim,type,d?.moveId,d?.interruptedSmash,d?.winner,d?.damage]);
                FightAudio.cue((...n)=>notes.push([sim,...n]),type,d);
              }
              return emit.call(this,type,d);
            };
          }
          const n=sim-103,base=DogFight.idleInput;
          row[0]=['light','parry'].includes(label)?{...base,quickAttack:true,attack:n===0}:
            {...base,smash:n>=0 && n<(label==='clash'?8:46),smashY:['clash','charge'].includes(label)?-1:0};
          row[1]={...base,quickAttack:true,attack:(label==='charge'&&n===36)||(label==='clash'&&n===7),
            shield:label==='break'?n>=-2:label==='parry'?n>=-14&&n<0:false};
          frame.call(this,row);
          active.push(this.dogs.map(f=>[f.attack?.moveId,Math.round(60*f.stun),f.clashRecoil?.time,!!f.shieldBreak,!!f.tumble]));
          window.sim++;
        };
      },{i,label});
      await p.locator('#couch-start').click();
      await p.waitForFunction(()=>document.fonts.status==='loaded');
      for(let j=0;j<350 && await p.evaluate(()=>sim)<70;j++)await p.clock.runFor(16);
      assert.equal(await p.evaluate(()=>sim),70);
      let snap=false;
      for(let n=0;n<75;n++){
        await p.clock.runFor(n%3===2?34:33);
        const png=await p.screenshot();
        fs.writeFileSync('footage/'+String(count++).padStart(4,'0')+'.png',png);
        if(!snap && await p.evaluate(name=>sequence.some(([t,k])=>k===name&&sim>=t+(name==='ko'?1:3)),required)){
          fs.writeFileSync('moment-'+(i+1)+'-'+label+'.png',png);snap=true;
        }
      }
      const info=await p.evaluate(()=>({sim,sequence,notes,active}));
      console.log(label,info.sim,JSON.stringify(info.sequence),errors.slice(0,1));
      assert.deepEqual(errors,[]);assert(snap,label);
      if(label==='charge')assert(info.sequence.some(e=>e[3]==='pipScissors'));
      if(label==='ko')assert(info.sequence.some(e=>e[1]==='win'));
      else assert(!info.sequence.some(e=>e[1]==='ko'));
      if(label==='clash')assert(!info.sequence.some(e=>e[1]==='hit'));
      meta.push({label,...info});
      const pcm=await p.evaluate(async()=>{
        const audio=new OfflineAudioContext(1,120000,48000);
        for(const [t,a,b,len,delay=0,kind,level] of notes)
          FightAudio.voice(audio,audio.destination,.85,a,b,len,(t-70)/60+delay,kind,level);
        const float=(await audio.startRendering()).getChannelData(0);
        const data=Int16Array.from(float,x=>Math.max(-32767,Math.min(32767,Math.round(x*32767))));
        return Array.from(data);
      });
      fs.appendFileSync('effects.pcm',Buffer.from(Int16Array.from(pcm).buffer));
      await p.close();
    }
    fs.writeFileSync('moments.json',JSON.stringify(meta));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
