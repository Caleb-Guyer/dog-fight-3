const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Run browser input on hosted Linux.');
const {chromium}=require('playwright-core');
const root='http://127.0.0.1:8080/';

async function play(browser,device){
  const touch=device==='touch',pad=device==='controller',errors=[];
  const page=await browser.newPage({hasTouch:touch,isMobile:touch,viewport:touch?{width:390,height:844}:{width:1280,height:720}});
  page.on('pageerror',e=>errors.push(e.message));
  try{
    if(pad)await page.addInitScript(()=>{
      const make=index=>({id:'Hosted pad '+index,index,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))});
      window.pads=[make(0),null,null,make(3)];
      Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
      window.button=(i,on,slot=3)=>Object.assign(pads[slot].buttons[i],{value:Number(on),pressed:on});
      button(2,true,0); // A lower-index spare is active when the owner confirms fighter select.
    });
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    async function choose(selector){
      const b=page.locator(selector);
      await b.waitFor();
      if(touch)return b.tap();
      await b.focus();
      if(!pad)return page.keyboard.press('Enter');
      const index=selector==='#pause'?9:0;
      await page.evaluate(i=>button(i,true),index);await page.clock.runFor(48);
      await page.evaluate(i=>button(i,false),index);await page.clock.runFor(48);
    }
    const action=id=>'[data-do="'+id+'"]';
    const stored=()=>page.evaluate(()=>localStorage.getItem('dog-fight-3.cup.pip'));
    const observe=()=>page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(...args){window.liveCup=this;window.cupInput=args[1];return step.apply(this,args);};
    });
    async function rings(slot,count){
      // Advance the scoreboard through the engine's stock transitions, then let the normal UI handle the result.
      await page.evaluate(([i,n])=>{for(let k=0;k<n;k++)liveCup.knockouts([liveCup.dogs[i]]);},[slot,count]);
      await page.clock.runFor(1500);
    }
    await page.goto(root+'#arcade/brisket');
    const cards=page.locator('#cup-select[data-view=roster]');
    await cards.waitFor();await observe();
    const posters=await cards.locator('.cup-poster canvas:first-child').elementHandles();
    const pip=cards.locator('[data-cup-dog=pip]');
    async function padPress(index){
      await page.evaluate(i=>button(i,true),index);await page.clock.runFor(48);
      await page.evaluate(i=>button(i,false),index);await page.clock.runFor(48);
    }
    if(touch)await pip.tap();
    else if(pad)await padPress(14);
    else await page.keyboard.press('ArrowLeft');
    assert.equal(await pip.getAttribute('aria-pressed'),'true');
    assert.equal(await cards.locator('.cup-opponent small').textContent(),'Your opponent · Round 1');
    assert.equal(await cards.locator('.cup-opponent strong').textContent(),'Noodle');
    assert.equal(await cards.locator('[data-do=cup-start]').textContent(),'Your opponent · Round 1 Noodle Start run');
    assert(await Promise.all(posters.map(c=>c.evaluate(node=>node.isConnected))).then(states=>states.every(Boolean)));
    assert.equal(await pip.locator('canvas + canvas').evaluate(c=>getComputedStyle(c).animationName),'cup-idle');
    const moving=await cards.locator('.cup-poster').evaluateAll(dogs=>dogs.map(dog=>{
      const [a,b]=dog.querySelectorAll('canvas');
      const base=a.getContext('2d').getImageData(0,0,a.width,a.height).data;
      const alt=b.getContext('2d').getImageData(0,0,b.width,b.height).data;
      return [base.some((value,i)=>value!==alt[i]),getComputedStyle(b).animationName!=='none'];
    }));
    assert.deepEqual(moving,[[true,true],[true,false],[true,false],[true,false],[true,false],[true,false]]);
    assert.equal(await stored(),null);
    if(touch){await pip.tap();assert(await cards.isVisible());await choose(action('cup-start'));}
    else if(pad)await padPress(0);
    else await page.keyboard.press('Enter');
    await page.clock.runFor(3500);
    assert.deepEqual(await page.evaluate(()=>liveCup.dogs.map(dog=>dog.kind)),['pip','noodle']);
    if(pad){
      await page.evaluate(()=>pads[3].axes[0]=.8);await page.clock.runFor(64);
      assert(await page.evaluate(()=>cupInput.x>.7 && !cupInput.attack));
      await page.evaluate(()=>pads[3].axes[0]=0);
    }
    await rings(1,1);
    await choose('#pause');
    assert.deepEqual(await page.locator('#dialog-body button:visible, #dialog-body summary:visible').allTextContents(),
      ['Resume','Cup schedule',...(touch?['Touch controls']:[]),'Controls & replays','Save & quit']);
    const score=()=>page.evaluate(()=>[liveCup.matchFrames,liveCup.random.state,liveCup.matchCard.losses.length,
      ...liveCup.dogs.map(d=>[d.x,d.y,d.stocks,d.damage])]);
    const paused=await score(),beforePeek=await stored();
    await page.evaluate(()=>{window.pausedCup=liveCup;});
    if(pad){
      await page.evaluate(()=>button(0,true,0));await page.clock.runFor(96);
      assert(await page.locator('[data-do=resume]').isVisible());
    }
    await choose(action('cup-sheet'));
    const schedule=page.locator('.cup-route-board');
    assert.match(await schedule.locator('[aria-current]').innerText(),/Noodle[\s\S]*Fighting now/);
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.do),'cup-resume');
    await page.clock.runFor(2000);assert.deepEqual(await score(),paused);
    if(pad)await padPress(1);
    else if(touch)await choose('#dialog-close');
    else await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.do),'cup-sheet');
    await choose(action('cup-sheet'));await choose(action('cup-resume'));await page.clock.runFor(250);
    assert(await page.evaluate(()=>liveCup===pausedCup));
    assert((await score())[0]>paused[0]);assert.equal(await stored(),beforePeek);
    assert.equal(await page.evaluate(()=>liveCup.dogs[1].stocks),2);
    if(pad){await page.evaluate(()=>button(0,true));await page.clock.runFor(64);}
    if(device==='keyboard'){await page.keyboard.down('Space');await page.keyboard.down('ArrowDown');}
    await rings(1,2);
    if(device==='keyboard'){
      await page.keyboard.down('ArrowDown');await page.keyboard.up('ArrowDown');
      await page.keyboard.down('Space');await page.keyboard.up('Space');
    }
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.do),'cup-next');
    if(pad){await page.evaluate(()=>button(0,false));await page.clock.runFor(64);}
    assert.deepEqual(await page.locator('.cup-result button:visible').allTextContents(),['Next opponent · Round 2 Fight Clover','Cup scorecard']);
    await choose(action('cup-sheet'));
    await schedule.waitFor();
    assert.equal(await schedule.locator('li').count(),4);
    assert.match(await schedule.locator('[aria-current]').innerText(),/Clover[\s\S]*Up next/);
    await choose(action('cup-return'));await page.locator('.cup-result').waitFor();
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.do),'cup-sheet');
    assert(!(await page.locator('[data-do=match-card]').isVisible()));
    await choose(action('cup-sheet'));
    assert.doesNotMatch(await schedule.innerText(),/relay|detour|stamp|exhibition/i);
    assert.equal(await page.locator('#cup-bonus, [data-do=cup-relay], [data-do=cup-exhibition]').count(),0);
    const saved=JSON.parse(await stored());
    saved.active={...saved.active,started:true,relayLead:'brisket',coat:2};
    await page.evaluate(value=>localStorage.setItem('dog-fight-3.cup.pip',value),JSON.stringify(saved));
    await page.goto(root+'?legacy#arcade/pip/relay/2');
    const roster=page.locator('#cup-select[data-view=roster]');
    await roster.waitFor();await observe();
    assert.equal(await roster.locator('[aria-pressed=true]').getAttribute('data-cup-dog'),'pip');
    assert.equal(await roster.locator(action('cup-start')).textContent(),'Your opponent · Round 2 Clover Continue');
    await choose(action('cup-start'));await page.clock.runFor(3500);
    assert.deepEqual(await page.evaluate(()=>[liveCup.dogs[0].kind,liveCup.coatFor(0),liveCup.dogs[1].kind,
      liveCup.dogs.map(dog=>dog.stocks),!!liveCup.relayTeams]),['pip',2,'clover',[3,3],false]);
    assert.equal(JSON.parse(await stored()).active.retries,saved.active.retries);
    await rings(1,3);
    assert.deepEqual(await page.locator('.cup-result button:visible').allTextContents(),['Next opponent · Round 3 Fight Brisket','Cup scorecard']);
    assert.doesNotMatch(await page.locator('.cup-result').innerText(),/relay|detour|stamp|exhibition/i);
    await choose(action('cup-sheet'));await schedule.waitFor();
    const after=JSON.parse(await stored());
    assert.equal(after.active.id,saved.active.id);
    assert.equal(after.active.wins.length,2);
    assert.deepEqual(after.active.wins[0],saved.active.wins[0]);
    assert.equal(after.active.wins[1].relayLead,undefined);
    assert.doesNotMatch(await schedule.innerText(),/relay|detour|stamp|exhibition/i);
    if(pad){
      await choose(action('cup-return'));await page.locator('.cup-result').waitFor();
      await page.locator('[data-do=cup-next]').focus();
      await page.evaluate(()=>{button(0,true,0);pads[3]=null;});await page.clock.runFor(80);
      assert(await page.locator('.cup-result').isVisible());
      await page.evaluate(()=>{button(0,false,0);button(2,false,0);});await page.clock.runFor(64);
      await page.evaluate(()=>button(0,true,0));await page.clock.runFor(120);
      await page.evaluate(()=>{button(0,false,0);pads[0].axes[0]=.8;});await page.clock.runFor(3200);
      assert(await page.evaluate(()=>liveCup.dogs[1].kind==='brisket' && cupInput.x>.7));
      await page.evaluate(()=>{
        const hero=liveCup.dogs[0];
        liveCup.knockouts([hero]);liveCup.knockouts([hero]);
        liveCup.matchFrames=Math.max(120,liveCup.matchFrames);
        liveCup.matchCard.players[0].lastHit={id:'brisketHaymaker',frame:liveCup.matchFrames-91};
        hero.x=liveCup.stageWidth/2;hero.y=liveCup.blastBounds().bottom+1;hero.damage=47;hero.jumps=0;
      });
      await rings(0,1);
      assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Your opponent · Round 3 Rematch Brisket');
      assert.equal(await page.locator('.cup-result .winner p').innerText(),'Fell below the stage at 47%');
      await page.evaluate(()=>button(0,true,0));await page.clock.runFor(120);
      await page.evaluate(()=>button(0,false,0));await page.clock.runFor(3200);
      assert(await page.evaluate(()=>liveCup.end===null && liveCup.dogs[0].stocks===3 && cupInput.x>.7));
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
async function lastStockPractice(browser,device='keyboard',entry=root+'#arcade/last-stock'){
  const touch=device==='touch',pad=device==='controller';
  const portrait={width:390,height:844},landscape={width:844,height:390};
  const offline=entry.startsWith('file:');
  const page=await browser.newPage({offline,isMobile:touch,hasTouch:touch,viewport:touch?portrait:{width:1280,height:720}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  if(offline)page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Offline practice requested '+r.url());});
  const ledgers=()=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>
    k.startsWith('dog-fight-3.cup.') || k.startsWith(FightRecords.prefix)).map(k=>[k,localStorage.getItem(k)])));
  const action=name=>page.locator('[data-do="'+name+'"]');
  try{
    if(pad)await page.addInitScript(()=>{
      const gamepad={index:0,id:'Hosted standard controller',connected:true,mapping:'standard',axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[gamepad]});
      window.cupButton=(index,on)=>Object.assign(gamepad.buttons[index],{value:Number(on),pressed:on});
      window.cupStick=x=>{gamepad.axes[0]=x;};
    });
    const client=touch && await page.context().newCDPSession(page);
    async function press(index){
      await page.evaluate(i=>cupButton(i,true),index);await page.clock.runFor(48);
      await page.evaluate(i=>cupButton(i,false),index);await page.clock.runFor(48);
    }
    async function confirm(target){
      if(pad){
        assert(await target.evaluate(el=>el===document.activeElement),'Expected controller focus on '+await target.textContent());
        await press(0);
      }else if(touch)await target.tap();
      else await target.click();
    }
    async function hold(move,duration){
      const advance=async()=>{
        if(typeof duration==='number')return page.clock.runFor(duration);
        for(let tick=0;tick<360;tick++){
          await page.clock.runFor(17);
          if(await page.evaluate(duration))return;
        }
        assert.fail('Missed the practice opening while holding '+move);
      };
      if(touch){
        const point=await page.locator('[data-touch='+move+']').evaluate(el=>{
          const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
          if(!el.contains(document.elementFromPoint(x,y)))throw Error(el.dataset.touch+' is covered or offscreen');
          return {x,y,id:1};
        });
        await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
        await advance();
        await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else if(pad){
        await page.evaluate(m=>m==='smash'?cupButton(7,true):cupStick(m==='right'?1:-1),move);
        await advance();
        await page.evaluate(()=>{cupStick(0);cupButton(7,false);});
        await page.clock.runFor(48);
      }else{
        const key={left:'a',right:'d',smash:'i'}[move];
        await page.keyboard.down(key);await advance();await page.keyboard.up(key);
      }
    }
    async function checkResult(label){
      const targets=page.locator('.cup-result button:visible');
      assert.deepEqual(await targets.allTextContents(),[label,'Cup scorecard']);
      assert(await action('cup-next').evaluate(el=>el===document.activeElement),'Primary result lost focus');
      for(const target of await targets.all()){
        const fits=await target.evaluate(el=>{
          const r=el.getBoundingClientRect();
          return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth &&
            r.height>=44 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        });
        assert(fits,device+' result action '+await target.textContent());
      }
    }
    await page.addInitScript(()=>{
      localStorage.setItem('dog-fight-3.cup.clover',JSON.stringify({playedAt:100,active:{id:'real-cup',
        retries:1,started:false,coat:2,wins:[{stocks:2,frames:900},{stocks:1,frames:1500}]}}));
    });
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await page.goto(entry);await action('cup-start').waitFor();
    if(offline)assert.equal(page.url(),new URL('docs/index.html#arcade/last-stock',entry).href);
    const before=await ledgers();
    assert.equal(Object.keys(before).length,1);
    assert.match(await page.locator('.cup-select-head span').textContent(),/Last-stock practice/);
    if(pad){for(let i=0;i<3;i++)await press(15);}
    else await confirm(page.locator('[data-cup-dog=clover]'));
    assert.equal(await action('cup-start').textContent(),'Your opponent · Round 1 Pip Start run');
    if(pad){for(let i=0;i<3;i++)await press(14);}
    else await confirm(page.locator('[data-cup-dog=pip]'));
    let releaseReplayStyles;
    if(device==='keyboard' && !offline){
      await page.route('**/fighter-entrances.js*',r=>r.abort());
      const resultChecked=new Promise(resolve=>{releaseReplayStyles=resolve;});
      await page.route('**/replays.css*',async route=>{
        await resultChecked;
        await route.continue();
      },{times:1});
    }
    await page.evaluate(()=>{
      const view=DogFightView.FightView.prototype,draw=view.draw;
      const print=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...rest){
        if(this.canvas.id==='game' && window.cupLabels){
          const bounds=this.canvas.getBoundingClientRect(),m=this.getTransform();
          const left=bounds.left+(m.a*x+m.e)*bounds.width/this.canvas.width;
          const top=bounds.top+(m.d*y+m.f)*bounds.height/this.canvas.height;
          cupLabels.push({text,x:left,y:top});
        }
        return print.call(this,text,x,y,...rest);
      };
      view.draw=function(canvas,w,...args){
        window.cupGame=w;window.cupLabels=[];
        return draw.call(this,canvas,w,...args);
      };
    });
    async function checkWalkIn(rival,round){
      await page.clock.runFor(160);
      assert.match(await page.locator('#announce').textContent(),new RegExp('round '+round+'. You are Pip. Your opponent is '+rival));
      const labels=await page.evaluate(()=>window.cupLabels);
      const one=text=>{const hits=labels.filter(t=>t.text===text);assert.equal(hits.length,1,text);return hits[0];};
      const hero=one('PIP'),opponent=one(rival.toUpperCase());
      for(const [role,name] of [[one('YOU'),hero],[one('OPPONENT'),opponent]]){
        assert(role.x===name.x && name.y>role.y && role.y>0 && name.y<page.viewportSize().height);
      }
      assert(hero.x>0 && hero.x<opponent.x && opponent.x<page.viewportSize().width);
      assert.equal(await page.evaluate(()=>cupGame.matchFrames),0);
    }
    const stocks=()=>page.evaluate(()=>cupGame.dogs.map(f=>[f.kind,f.stocks,f.damage]));
    await confirm(pad?page.locator('[data-cup-dog=pip]'):action('cup-start'));await page.locator('#pause').waitFor();
    await checkWalkIn('Noodle',1);
    if(!offline && !pad)await page.screenshot({path:'cup-walk-in-'+device+'.png'});
    assert.deepEqual(await stocks(),[['pip',1,125],['noodle',1,125]]);
    await hold('left',6500);
    await page.getByRole('heading',{name:'Round 1 lost'}).waitFor();
    await checkResult('Your opponent · Round 1 Rematch Noodle');
    releaseReplayStyles?.();
    assert.equal(await page.locator('.cup-result .winner p').innerText(),'Fell at 125% with an air jump left.');
    if(touch){await page.setViewportSize(landscape);await page.clock.runFor(64);await checkResult('Your opponent · Round 1 Rematch Noodle');}
    if(pad)await press(15);
    await confirm(action('cup-sheet'));
    if(pad)await action('cup-recovery').focus();
    await confirm(action('cup-recovery'));
    await page.locator('#recovery-back').waitFor();
    for(let i=0;i<30 && !await page.locator('#recovery-play').isVisible();i++)await page.clock.runFor(80);
    assert.match(await page.locator('#recovery-route').textContent(),/air jump/);
    await confirm(page.locator('#recovery-play'));await page.clock.runFor(1300);
    if(touch){
      const points=await Promise.all(['right','jump'].map((move,i)=>page.locator('[data-touch='+move+']').evaluate((el,id)=>{
        const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        if(!el.contains(document.elementFromPoint(x,y)))throw Error(el.dataset.touch+' is covered');
        return {x,y,id};
      },i+1)));
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
    }else if(pad)await page.evaluate(()=>{cupStick(1);cupButton(0,true);});
    else {await page.keyboard.down('d');await page.keyboard.down('Space');}
    await page.clock.runFor(1550);
    if(touch)await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else if(pad){await page.evaluate(()=>{cupStick(0);cupButton(0,false);});await page.clock.runFor(48);}
    else {await page.keyboard.up('d');await page.keyboard.up('Space');}
    assert.equal(await page.locator('#dialog-title').textContent(),'Stock saved!',device+' recovered the recorded Cup stock');
    await confirm(action('trial-results'));await page.getByRole('heading',{name:'Cup scorecard'}).waitFor();
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.do),'cup-recovery');
    if(pad)await press(1);else await confirm(action('cup-return'));
    if(pad)await press(14);
    assert.deepEqual(await ledgers(),before);
    await confirm(action('cup-next'));await page.locator('#dialog').waitFor({state:'hidden'});
    await page.clock.runFor(11000);
    await checkResult('Your opponent · Round 1 Rematch Noodle');
    releaseReplayStyles?.();
    assert.equal(await page.locator('.cup-result .winner p').innerText(),'Fell below the stage at 132% after Knot Poke.');
    if(pad)await press(15);
    await confirm(action('cup-sheet'));
    // The analysis module arrives over real HTTP even when the match clock is paused.
    // Wait for that dependency before advancing the animation frames used to search for a reply.
    if(!await page.evaluate(()=>!!window.FinishTools))
      await page.locator('script[src*="finish-tools.js"]').waitFor({state:'attached'});
    await page.evaluate(()=>{
      if(window.FinishTools)return;
      const script=document.querySelector('script[src*="finish-tools.js"]');
      return new Promise((resolve,reject)=>{
        script.addEventListener('load',()=>window.FinishTools?resolve():reject(Error('FinishTools did not initialize')),{once:true});
        script.addEventListener('error',()=>reject(Error('FinishTools failed to load')),{once:true});
      });
    });
    const defense=page.getByRole('button',{name:'Defend against Knot Poke'});
    for(let i=0;i<45 && !await defense.isVisible();i++)await page.clock.runFor(80);
    assert(await defense.isVisible(),'Expected a playable defense on the scorecard');
    assert.equal(await action('cup-recovery').count(),0);
    if(pad)await defense.focus();
    await confirm(defense);
    await page.locator('#chance-guide').waitFor();
    assert.match(await page.locator('#chance-reply').textContent(),/Blocked Knot Poke/);
    assert.equal(await page.locator('#chance-back').textContent(),'Back to Cup scorecard');
    await confirm(page.locator('#chance-guide'));await page.clock.runFor(2000);
    assert.match(await page.locator('#countdown').textContent(),/^Hold /);
    if(pad){
      await page.evaluate(()=>cupButton(4,true));await page.clock.runFor(200);await page.evaluate(()=>cupButton(4,false));
    }else if(touch)await hold('shield',200);
    else {await page.keyboard.down('l');await page.clock.runFor(200);await page.keyboard.up('l');}
    await page.clock.runFor(1800);
    assert.equal(await page.locator('#dialog-title').textContent(),'Stock saved',await page.locator('#dialog-body').innerText());
    assert.equal(await action('trial-results').textContent(),'Back to Cup scorecard');
    if(pad)await action('trial-results').focus();
    await confirm(action('trial-results'));
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.do),'cup-defense');
    if(pad)await press(1);else await confirm(action('cup-return'));
    if(pad)await press(14);
    assert.deepEqual(await ledgers(),before);
    await confirm(action('cup-next'));await page.locator('#dialog').waitFor({state:'hidden'});
    // Move into range and release into Noodle's approach. A launch from spawn can be air-dodged.
    await hold('right',()=>cupGame.end===null && cupGame.matchFrames>0 && cupGame.matchFrames<80 && cupGame.dogs[0].x>=473);
    await hold('smash',()=>cupGame.dogs[0].charge>=1 && cupGame.dogs[1].x-cupGame.dogs[0].x<=139);
    await page.clock.runFor(5200);
    assert.equal(await page.locator('#dialog-title').textContent(),'Round 1 clear',
      JSON.stringify(await page.evaluate(()=>[cupGame.end,cupGame.matchFrames,cupGame.dogs.map(f=>[f.kind,f.damage,f.lastMove])])));
    await checkResult('Next opponent · Round 2 Fight Clover');
    if(touch){await page.setViewportSize(portrait);await page.clock.runFor(64);await checkResult('Next opponent · Round 2 Fight Clover');}
    if(pad){
      await press(13);await confirm(action('cup-sheet'));
      assert(await action('match-card').isVisible());
      await press(1);assert(!(await action('match-card').isVisible()));await press(12);
    }else{
      await confirm(action('cup-sheet'));await confirm(action('match-card'));await confirm(action('card-back'));await confirm(action('cup-return'));
    }
    await confirm(action('cup-next'));await page.locator('#dialog').waitFor({state:'hidden'});
    await checkWalkIn('Clover',2);
    assert.deepEqual(await stocks(),[['pip',3,0],['clover',3,0]]);
    await page.clock.runFor(2370);
    const live=await page.evaluate(()=>({frame:cupGame.matchFrames,text:cupLabels.map(l=>l.text)}));
    assert(live.frame>0 && live.text.includes('YOU') && live.text.includes('CPU'));
    assert(!live.text.includes('OPPONENT') && !live.text.includes('CLOVER'));
    if(pad)await press(9);else await confirm(page.locator('#pause'));
    assert.equal(await action('cup-save').count(),0);
    const end=page.getByRole('button',{name:'End practice'});
    if(pad){await press(15);await press(13);}
    await confirm(end);await page.locator('#home-continue[data-save=clover]').waitFor();
    assert.deepEqual(await ledgers(),before);
    if(device!=='keyboard'){assert.deepEqual(errors,[]);return;}
    await page.locator('#home-cup').click();await action('cup-start').waitFor();
    assert.equal(await page.locator('[data-cup-dog][aria-pressed=true]').getAttribute('data-cup-dog'),'clover');
    assert.equal(await action('cup-start').textContent(),'Your opponent · Round 3 Noodle Continue');
    await page.locator('[data-cup-dog=pip]').click();await action('cup-start').click();await page.locator('#pause').waitFor();
    assert.deepEqual(await stocks(),[['pip',3,0],['noodle',3,0]]);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
if(require.main===module)(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{for(const device of ['keyboard','touch','controller']){
    try{await lastStockPractice(browser,device);await play(browser,device);}catch(e){throw Error(device+' Cup singles progression: '+e.stack);}
  }}finally{await browser.close();}
})().catch(e=>{console.error(e);console.log('::error::'+e.stack.replaceAll('\n','%0A'));process.exitCode=1;});
module.exports={lastStockPractice};
