const assert=require('node:assert/strict');

async function ropeSpacing(browser,site){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner.');
  for(const device of ['keyboard','touch','controller']){
    const touch=device==='touch',pad=device==='controller';
    const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch,isMobile:touch});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    try{
      if(pad)await page.addInitScript(()=>{
        window.ropePad={index:0,id:'Rope pad',connected:true,mapping:'standard',axes:[0,0,0,0],
          buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
        Object.defineProperty(navigator,'getGamepads',{value:()=>[ropePad]});
      });
      await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
      await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
      const cdp=touch && await page.context().newCDPSession(page);
      const press=async id=>touch?page.locator(id).tap():page.locator(id).click();
      for(const [side,tip,shaft] of [['knot-poke',7,5],['lead-snap',16,11]]){
        await page.goto(site+'?rope='+side+'#moves/noodle/'+side);
        await page.locator('#move-tip').waitFor();
        await page.clock.runFor(2300);
        assert.equal(await page.locator('#move-caption').textContent(),'Knot hit for '+tip+'%.');
        await press('#move-shaft');await page.clock.runFor(2300);
        assert.equal(await page.locator('#move-caption').textContent(),'Middle of the rope hit for '+shaft+'%.');
        const full=side==='knot-poke';
        if(full)await press('#move-tip');
        await press('#move-try');
        await page.locator('#school-coach[data-state=playing]').waitFor();
        await page.clock.runFor(100);
        if(touch){
          const points=[];
          for(const action of full?['right','attack']:['smash']){
            const box=await page.locator('[data-touch='+action+']').boundingBox();
            assert(box && box.y+box.height<=844);
            points.push({id:points.length+1,x:box.x+box.width/2,y:box.y+box.height/2});
            await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
          }
          await page.clock.runFor(35);
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        }else if(pad){
          await page.evaluate(tilt=>{
            ropePad.axes[0]=tilt?1:0;
            Object.assign(ropePad.buttons[tilt?2:7],{pressed:true,value:1});
          },full);
          await page.clock.runFor(35);
          await page.evaluate(()=>{ropePad.axes[0]=0;ropePad.buttons.forEach(b=>Object.assign(b,{pressed:false,value:0}));});
        }else{
          if(full)await page.keyboard.down('d');
          const key=full?'j':'i';
          await page.keyboard.down(key);await page.clock.runFor(35);await page.keyboard.up(key);
          if(full)await page.keyboard.up('d');
        }
        await page.clock.runFor(800);
        const outcome=await page.locator('#school-task').textContent();
        assert.equal(await page.locator('#school-coach').getAttribute('data-state'),'passed',device+' '+side+' '+outcome);
        assert.match(outcome,full?/Knot hit for 7%/:/Middle of the rope hit for 11(?:\.\d+)?%/);
        await press('#school-next');
        const row=page.locator('[data-watch-move="'+side+'"]');
        assert(await row.isVisible());assert(await row.evaluate(b=>document.activeElement===b));
      }
      assert.deepEqual(errors,[]);
      console.log('::notice title=Rope spacing::'+device+' compared both moves and played both ranges.');
    }finally{await page.close();}
  }
}
module.exports={ropeSpacing};
