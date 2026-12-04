'use strict';
const assert=require('node:assert/strict');
async function crossBenches(browser,site,touch){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Run on hosted Linux.');
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.clock.install({time:new Date('2031-03-02T00:00:00Z')});
    await page.clock.pauseAt(new Date('2031-03-02T00:00:03Z'));
    await page.goto(site+'#training/practice');
    await page.locator('#practice-query').fill('cross the benches');
    await page.getByRole('button',{name:'Cross the benches',exact:true}).click();
    await page.locator('#ledge-role').waitFor();
    await page.locator('[data-dog=pip]').click();
    if(touch)await page.locator('#ledge-roof').selectOption('1');
    await page.evaluate(()=>{
      const step=DogPack.BenchCrossing.prototype.step;
      DogPack.BenchCrossing.prototype.step=function(world,input){
        window.crossing=this;window.runner=world.dogs[0];
        return step.call(this,world,input);
      };
    });
    await page.locator('#ledge-start').click();await page.clock.runFor(1600);
    const keys=await page.evaluate(()=>FightControls.defaults('keyboard')[0]);
    const side=touch?'left':'right',cdp=touch?await page.context().newCDPSession(page):null;
    let held=[];
    async function press(buttons){
      if(touch){
        if(held.length)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        if(buttons.length){
          const points=await Promise.all(buttons.map(async(name,id)=>{
            const b=await page.locator('[data-key='+name+']').boundingBox();assert(b,name);
            return {x:b.x+b.width/2,y:b.y+b.height/2,id:id+1};
          }));
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
        }
      }else{
        for(const name of held)if(!buttons.includes(name))await page.keyboard.up(keys[name]);
        for(const name of buttons)if(!held.includes(name))await page.keyboard.down(keys[name]);
      }
      held=buttons;
    }
    await press([side]);await page.clock.runFor(800);
    assert(await page.evaluate(()=>crossing.waiting && runner.ground<0));
    await press([side,'jump','attack']);await page.clock.runFor(40);await press([side]);
    assert(await page.evaluate(()=>runner.attack?.shortHop && runner.jumps===1));
    for(let i=0;i<60 && await page.evaluate(()=>!!runner.attack);i++)await page.clock.runFor(16);
    await press([side,'jump']);await page.clock.runFor(1250);await press([]);
    assert.equal(await page.locator('#winner').innerText(),'Across both benches');
    await page.getByRole('button',{name:'Try at full speed'}).click();
    await page.clock.runFor(1500);assert.equal(await page.evaluate(()=>crossing.guided),false);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={crossBenches};
