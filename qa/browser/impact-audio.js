'use strict';
const assert=require('node:assert/strict');
async function impactAudio(browser,site){
  const p=await browser.newPage({viewport:{width:1000,height:640},reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  async function render(){
    return p.evaluate(async()=>{
      const samples={};
      for(const [id,event,detail] of [
        ['go','go',{}],['postmark','postmark',{}],['target','ringBell',{count:5}],
        ['jab','hit',{name:'jab',owner:{kind:'pip'}}],['smash','hit',{emphatic:true,owner:{kind:'pip'}}],
        ['cut','hit',{chargingSmash:true,owner:{kind:'brisket'}}],
        ['clash','attackClash',{winner:null}],['breakthrough','attackClash',{winner:0}],
        ['sideKO','ko',{zone:'right'}],['topKO','ko',{zone:'top'}]]){
        const ctx=new OfflineAudioContext(1,24000,48000);
        FightAudio.cue((...notes)=>FightAudio.voice(ctx,ctx.destination,1,...notes),event,detail);
        const data=(await ctx.startRendering()).getChannelData(0);
        let last=0,peak=0,energy=0;
        for(let i=0;i<data.length;i++){
          const amplitude=Math.abs(data[i]);if(amplitude>.001)last=i;
          peak=Math.max(peak,amplitude);energy+=data[i]*data[i];
        }
        samples[id]=[Math.round(last/48),Math.round(peak*10000),Math.round(energy*1000)];
      }
      return samples;
    });
  }
  try{
    await p.goto(site);await p.waitForFunction(()=>window.FightAudio);
    const duel=await render();
    assert(duel.jab[0]<75 && duel.smash[0]>duel.jab[0]+55 && duel.sideKO[0]>duel.smash[0]+160);
    assert(duel.cut[0]>duel.jab[0]+35 && duel.cut[2]!==duel.clash[2]);
    assert(duel.breakthrough[2]>duel.clash[2] && duel.clash[2]>0);
    assert.notDeepEqual(duel.sideKO,duel.topKO);
    assert(duel.go[0]>duel.postmark[0] && duel.postmark[0]>duel.target[0] && duel.target[0]>100);
    assert(duel.go[1]<3000 && duel.postmark[1]<3000);
    await p.evaluate(()=>localStorage.setItem('dog-fight-3.config',JSON.stringify({sound:false,volume:30})));
    await p.clock.install({time:new Date('2031-02-01T00:00:00Z')});
    await p.clock.pauseAt(new Date('2031-02-01T00:00:04Z'));
    await p.goto(site+'pack.html?local');await p.locator('#couch-start').waitFor();
    assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'false');
    assert.deepEqual(await render(),duel);
    await p.evaluate(()=>{
      const frame=DogPack.PackBattle.prototype.frame;
      DogPack.PackBattle.prototype.frame=function(...args){window.bout=this;return frame.apply(this,args);};
      const voice=FightAudio.voice;window.levels=[];
      FightAudio.voice=(context,out,level,...notes)=>{levels.push(level);return voice(context,out,level,...notes);};
      const rect=CanvasRenderingContext2D.prototype.fillRect;
      CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){
        if(this.canvas.id==='ring' && x===-11 && w===15 && h===2 && this.fillStyle==='#fff3cc')window.sawBurst=true;
        return rect.call(this,x,y,w,h);
      };
    });
    await p.locator('#couch-start').click();await p.locator('[data-vote=laundry]').click();
    await p.clock.runFor(1700);
    const contact=()=>p.evaluate(()=>bout.emit('hit',{owner:bout.dogs[0],name:'jab',point:{x:500,y:350},face:1}));
    await contact();assert.deepEqual(await p.evaluate(()=>levels),[]);
    await p.keyboard.press('Escape');await p.locator('#sound').click();
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>document.querySelector('#sound').getAttribute('aria-pressed')==='true');
    await contact();assert.deepEqual(await p.evaluate(()=>levels),[.4,.4]);
    await p.keyboard.press('Escape');await p.locator('#sound').click();await p.keyboard.press('Escape');
    await p.evaluate(()=>{const f=bout.dogs[1];f.x=bout.blastBounds().right+15;bout.knockouts([f]);});
    await p.clock.runFor(45);
    assert.equal(await p.evaluate(()=>DogFightView.FightView.quietHits && !window.sawBurst),true);
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.clock.runFor(45);
    assert(await p.evaluate(()=>!DogFightView.FightView.quietHits && window.sawBurst));
    assert.deepEqual(await p.evaluate(()=>levels),[.4,.4]);
    await p.screenshot({path:'pack-stock-burst.png'});
    assert.deepEqual(errors,[]);
    console.log('Impact waveform [duration above threshold in ms, peak x10000, energy x1000]',JSON.stringify(duel));
  }finally{await p.close();}
}
module.exports={impactAudio};
