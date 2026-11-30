const assert=require('node:assert/strict');

async function firstKeys(browser,site,capture=false){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner.');
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const click=id=>page.locator('#'+id).click();
  const tick=ms=>page.clock.runFor(ms);
  try{
    await page.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.fillText;
      window.arenaCues=new Set();
      CanvasRenderingContext2D.prototype.fillText=function(text,...args){
        if(this.canvas.id==='game' && /^(Jump|Attack) · /.test(text))window.arenaCues.add(text);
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
    assert.match(await page.locator('#fight-keys').innerText(),/B Attack.*Space Jump/);
    await page.keyboard.down('d');await tick(1000);await page.keyboard.up('d');await click('school-next');
    await tick(65);assert.match(await page.locator('#school-task').textContent(),/Jump \(Space\)/);
    await page.keyboard.press('w');await tick(80);
    assert(await page.locator('#use-up-jump').isVisible());
    assert(await page.evaluate(()=>arenaCues.has('Jump · Space')));
    if(capture)await page.screenshot({path:'first-keys-jump.png'});
    await click('use-up-jump');await tick(64);
    assert.match(await page.locator('#school-task').textContent(),/Space \/ W/);
    await page.keyboard.down('w');await tick(165);await page.keyboard.up('w');await tick(80);
    await page.keyboard.down('w');await tick(1200);await page.keyboard.up('w');await click('school-next');
    await tick(64);assert.match(await page.locator('#school-task').textContent(),/Attack \(B\)/);
    assert(await page.evaluate(()=>arenaCues.has('Attack · B')));
    if(capture)await page.screenshot({path:'first-keys-attack.png'});
    await click('fight-keys');assert.equal(await attack.textContent(),'B');
    await click('layout-back');await tick(64);
    await page.keyboard.press('j');await tick(210);assert(await page.locator('#school-next').isHidden());
    await page.keyboard.press('b');await tick(210);assert(await page.locator('#school-next').isVisible());
    await page.reload();await page.goto(site+'?bindings#controls');
    assert.equal(await attack.textContent(),'B');
    assert.equal(await page.getByRole('button',{name:'Jump with W · On'}).getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={firstKeys};
