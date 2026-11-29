const assert=require('node:assert/strict');

async function recoveryInset(browser,site,width=390,height=844) {
  const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try {
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:04Z'));
    await page.goto(site+'#solo/guard-the-return/brisket');
    await page.waitForFunction(()=>!!window.FightCamera?.edgeInsets,null,{polling:50});
    await page.evaluate(()=>{
      const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
      const text=ctx.fillText,rect=ctx.fillRect,insets=FightCamera.edgeInsets;
      let sample;
      window.recoveryFrames=[];
      FightCamera.edgeInsets=function(view,target,w,markers,...rest){
        if(target!==ctx)return insets.call(this,view,target,w,markers,...rest);
        sample={labels:[],lips:[],tick:w.matchFrames};
        try{return insets.call(this,view,target,w,markers,...rest);}
        finally{recoveryFrames.push(sample);sample=null;}
      };
      ctx.fillText=function(label,x,y,...rest){
        if(sample){
          const p=new DOMPoint(x,y).matrixTransform(this.getTransform());
          sample.labels.push({label,x:p.x/canvas.width,y:p.y/canvas.height,
            px:11*this.getTransform().a*canvas.clientWidth/canvas.width});
        }
        return text.call(this,label,x,y,...rest);
      };
      ctx.fillRect=function(x,y,b,h){
        if(sample && this.fillStyle==='#9fe4d7' && b===3 && h===6)sample.lips.push([x,y]);
        return rect.call(this,x,y,b,h);
      };
    });
    let frame;
    for(let i=0;i<100 && !frame;i++){
      await page.clock.runFor(40);
      frame=await page.evaluate(()=>recoveryFrames.find(f=>f.labels.some(l=>l.label==='CPU Brisket') && f.lips.length));
    }
    assert(frame,'Brisket appears outside the left edge with the Night Mail landing in view');
    const tag=frame.labels[0];assert(tag.x>0 && tag.x<.25 && tag.y>0 && tag.y<1 && tag.px>=10.8,JSON.stringify(tag));
    const radar=page.locator('#blast-radar');
    assert(await radar.isVisible());
    assert(await radar.evaluate(el=>el.getBoundingClientRect().left>innerWidth/2));
    assert.match(await radar.getAttribute('aria-label'),/Brisket near the left boundary/);
    await page.screenshot({path:'fight-camera-return-'+width+'.png'});
    await page.clock.runFor(4500);
    assert(await page.locator('#match').isVisible());
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={recoveryInset};
