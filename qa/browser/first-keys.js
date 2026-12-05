const assert=require('node:assert/strict');

async function firstKeys(browser,site,capture=false){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner.');
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const click=id=>page.locator('#'+id).click();
  const tick=ms=>page.clock.runFor(ms);
  async function checkCue(text){
    for(const viewport of [{width:844,height:390},{width:390,height:844},{width:1280,height:720}]){
      await page.setViewportSize(viewport);
      await tick(130);
      const visible=await page.evaluate(text=>{
        const cue=window.arenaCues.get(text);
        if(!cue)return false;
        const canvas=document.querySelector('#game'), rect=canvas.getBoundingClientRect();
        const coach=document.querySelector('#school-coach').getBoundingClientRect();
        const left=rect.left+cue.left*rect.width/canvas.width, right=rect.left+cue.right*rect.width/canvas.width;
        const top=rect.top+cue.top*rect.height/canvas.height, bottom=rect.top+cue.bottom*rect.height/canvas.height;
        return left>=rect.left && right<=rect.right && top>=rect.top && bottom<=rect.bottom &&
          (right<=coach.left || left>=coach.right || bottom<=coach.top || top>=coach.bottom);
      },text);
      assert(visible,text+' must be fully visible at '+viewport.width+'×'+viewport.height);
    }
  }
  try{
    await page.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.fillText;
      window.arenaCues=new Map();
      CanvasRenderingContext2D.prototype.fillText=function(text,...args){
        if(this.canvas.id==='game' && /^(Jump|Attack) · /.test(text)){
          const [x,y]=args, matrix=this.getTransform(), half=this.measureText(text).width/2+8;
          const start=matrix.transformPoint({x:x-half,y:y-13}), end=matrix.transformPoint({x:x+half,y:y+13});
          window.arenaCues.set(text,{left:start.x,right:end.x,top:start.y,bottom:end.y});
        }
        return draw.call(this,text,...args);
      };
    });
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await page.goto(site);
    await click('welcome-keys');
    const attack=page.getByRole('button',{name:/Change Attack key/});
    assert.equal(await attack.textContent(),'J');
    await attack.click();await page.keyboard.press('b');await click('layout-back');
    assert(await page.locator('#welcome-play').isVisible());
    await click('welcome-play');await tick(60);
    assert.match(await page.locator('#fight-keys').innerText(),/B Attack.*Space Jump.*Tap to hop/);
    await page.keyboard.down('d');await tick(1000);await page.keyboard.up('d');await click('school-next');
    await tick(65);assert.match(await page.locator('#school-task').textContent(),/Jump \(Space\)/);
    await page.keyboard.press('w');await tick(80);
    assert(await page.locator('#use-up-jump').isVisible());
    await checkCue('Jump · Space');
    if(capture)await page.screenshot({path:'first-keys-jump.png'});
    await page.keyboard.down('Space');await tick(48);await page.keyboard.up('Space');await tick(750);
    assert.match(await page.locator('#school-task').textContent(),/short hop reached the chalk/);
    await click('use-up-jump');await tick(64);
    assert.match(await page.locator('#school-task').textContent(),/Space \/ W/);
    await page.keyboard.down('w');await tick(165);await page.keyboard.up('w');await tick(80);
    await page.keyboard.down('w');await tick(1200);await page.keyboard.up('w');await click('school-next');
    await tick(64);assert.match(await page.locator('#school-task').textContent(),/Attack \(B\)/);
    await checkCue('Attack · B');
    if(capture)await page.screenshot({path:'first-keys-attack.png'});
    await click('fight-keys');assert.equal(await attack.textContent(),'B');
    await click('layout-back');await tick(64);
    await page.keyboard.press('j');await tick(210);assert(await page.locator('#school-next').isHidden());
    await page.keyboard.press('b');await tick(210);assert(await page.locator('#school-next').isVisible());
    await page.reload();await page.goto(site+'?bindings#controls');
    assert.equal(await attack.textContent(),'B');
    assert.equal(await page.getByRole('button',{name:'Jump with W · On'}).getAttribute('aria-pressed'),'true');
    await page.goto(site+'?quick-finish#tutorial/guided/stock');
    await tick(240);await page.getByText('Aim right and tap Smash for a quick kick, or hold Smash to charge.',{exact:true}).waitFor();
    await page.keyboard.down('d');await page.keyboard.down('i');await tick(18);
    await page.keyboard.up('i');await page.keyboard.up('d');await tick(1600);
    assert.equal(await page.locator('#school-coach').getAttribute('data-state'),'passed');
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={firstKeys};
