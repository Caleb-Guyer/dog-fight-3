const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
if (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_OS !== 'Linux') throw Error('Use hosted Linux for browser input.');
const {chromium} = require('playwright-core');

async function play(browser,device,publicSite) {
  const touch=device==='touch', pad=device==='controller';
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},isMobile:touch,hasTouch:touch});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  const choose=selector=>touch?page.locator(selector).tap():page.locator(selector).click();
  const keys={left:'a',right:'d',attack:'j',smash:'i',shield:'l',jump:'Space',hop:'e',down:'s',up:'w'};
  const fingers=new Map();
  try {
    if(pad) await page.addInitScript(()=>{
      const gamepad={index:0,id:'Hosted pad',mapping:'standard',connected:true,axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[gamepad]});
      window.padArrow=(side,on)=>Object.assign(gamepad.buttons[side==='left'?14:15],{pressed:on,value:Number(on)});
      window.padInput=(action,on)=>{
        if(action==='left'||action==='right') gamepad.axes[0]=on?(action==='left'?-1:1):0;
        else if(action==='down'||action==='up')gamepad.axes[1]=on?(action==='up'?-1:1):0;
        else Object.assign(gamepad.buttons[{attack:2,smash:7,shield:4,jump:0,hop:6}[action]],{pressed:on,value:Number(on)});
      };
    });
    const client=touch && await page.context().newCDPSession(page);
    async function hold(action,on) {
      if(pad) return page.evaluate(([a,v])=>padInput(a,v),[action,on]);
      if(!touch) return on?page.keyboard.down(keys[action]):page.keyboard.up(keys[action]);
      if(on) {
        const box=await page.locator('[data-touch='+action+']').boundingBox();
        assert(box && box.y>=0 && box.y+box.height<=844,action+' is on screen');
        fingers.set(action,{id:Object.keys(keys).indexOf(action)+1,x:box.x+box.width/2,y:box.y+box.height/2});
      }
      const point=fingers.get(action);
      assert(point,action+' has a touch contact');
      await client.send('Input.dispatchTouchEvent',{type:on?'touchStart':'touchEnd',touchPoints:[point]});
      if(!on)fingers.delete(action);
    }
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    async function testClash(site){
      await page.goto(site+'#training/smash-clash');
      const status=page.locator('#footwork-status'),role=page.locator('#clash-role');
      await role.waitFor();
      assert.equal(await role.inputValue(),'smash');
      async function pulse(action,ms){
        await hold(action,true);await page.clock.runFor(ms);await hold(action,false);
      }
      async function count(){
        await pulse('attack',95);await page.clock.runFor(3100);
      }
      await count();assert.equal(await status.textContent(),'Tap Smash now',device);
      await hold('smash',true);await page.clock.runFor(550);
      assert.equal(await status.textContent(),'Release Smash',device);
      await hold('smash',false);await page.clock.runFor(850);
      assert.equal(await status.textContent(),'Bolt Kick won the clash',device);
      assert(await page.locator('#clash-fight').isVisible());
      if(touch){
        const controls=['#clash-role','#clash-retry','#clash-fight','#footwork-pause','#footwork-slow','#footwork-side'];
        for(const id of controls){
          const r=await page.locator(id).boundingBox();
          assert(r && r.x>=0 && r.x+r.width<=391 && r.y+r.height<=845,device+' visible '+id+' '+JSON.stringify(r));
        }
        assert(await page.locator('#training-charge').isHidden());
        if(!publicSite)await page.screenshot({path:'smash-clash-phone.png'});
      }
      await choose('#clash-retry');assert(await page.locator('#clash-fight').isHidden());
      await role.selectOption('jab');await count();
      assert.equal(await status.textContent(),'Jab now',device);
      await pulse('attack',85);await page.clock.runFor(900);
      assert.equal(await status.textContent(),'Jab interrupted the windup',device);
      await page.evaluate(()=>{
        const step=DogFight.Battle.prototype.step;
        DogFight.Battle.prototype.step=function(...args){
          if(this.mode==='solo' && !window.clashMatch)window.clashMatch=[this.cpuLevel,this.clockFrames,
            this.dogs.map(f=>[f.kind,f.stocks,f.damage])];
          return step.apply(this,args);
        };
      });
      await choose('#clash-fight');await page.clock.runFor(4700);
      assert.deepEqual(await page.evaluate(()=>clashMatch),['rival',7*60*60,[['brisket',3,120],['pip',3,0]]]);
      assert(await page.locator('#training-tools').isHidden());
    }
    for(const dog of ['fern','otis']){
      const site=publicSite || 'http://127.0.0.1:8080/';
      await page.goto(site+'?turn-'+dog+'#training/turn/'+dog);
      await page.locator('#recovery-tip').filter({hasText:'Dash left or right'}).waitFor();
      await page.clock.runFor(350);
      await hold('left',true);await page.clock.runFor(100);
      await hold('left',false);await hold('right',true);await page.clock.runFor(300);await hold('right',false);
      assert.equal(await page.locator('#training-move').textContent(),dog==='fern'?'Dash reversal · 1 frame · 0 px':
        'Run turnaround · 12 frames · 23 px',device+' '+dog);
    }
    await testClash(publicSite || 'http://127.0.0.1:8080/');
    async function cornerFight(site,role){
      await page.goto(site+'?'+role+'#solo/dash-back/'+role);await page.locator('#match').waitFor();
      await page.evaluate(()=>{
        const step=DogFight.Battle.prototype.step;
        DogFight.Battle.prototype.step=function(...args){
          if(!window.cornerFight){
            window.cornerFight=this;window.cornerEvents=[];
            const emit=this.emit;
            this.emit=(name,e)=>{
              if(name==='shieldRoll' || name==='hit')cornerEvents.push([name,e.f.index,e.moveId || e.dir]);
              emit(name,e);
            };
          }
          return step.apply(this,args);
        };
      });
      const advance=async frame=>{
        for(let i=0;i<230 && !await page.evaluate(n=>window.cornerFight?.matchFrames>=n,frame);i++)await page.clock.runFor(16);
      };
      if(role==='corner'){
        await advance(1);
        if(touch){
          const points=[];
          for(const [i,action] of ['right','shield'].entries()){
            const box=await page.locator('[data-touch='+action+']').boundingBox();
            points.push({id:i+1,x:box.x+box.width/2,y:box.y+box.height/2});
          }
          await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
        }else {await hold('shield',true);await hold('right',true);}
        await advance(7);
        if(touch)await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        else {await hold('right',false);await hold('shield',false);}
        await advance(26);await hold('attack',true);await advance(28);await hold('attack',false);
      }
      await advance(34);
      const defender=role==='corner'?0:1,dir=role==='corner'?1:-1;
      assert.deepEqual(await page.evaluate(()=>cornerEvents.slice(0,2)),[['shieldRoll',defender,dir],['hit',1-defender,'pipJab']],device+' '+role);
      const dogs=await page.evaluate(()=>cornerFight.dogs.map(f=>({x:f.x,damage:f.damage,stocks:f.stocks})));
      assert((dogs[defender].x-dogs[1-defender].x)*dir>0);
      assert.equal(dogs[defender].damage,0);assert.deepEqual(dogs.map(d=>d.stocks),[3,3]);
    }
    for(const role of ['corner','corner-rival'])await cornerFight(publicSite || 'http://127.0.0.1:8080/',role);
    async function guardOrbit(site){
      await page.goto(site+'?two-beats#solo/platform-counter/guard');
      await page.locator('#match').waitFor();
      await page.evaluate(()=>{
        const step=DogFight.Battle.prototype.step;
        DogFight.Battle.prototype.step=function(...args){
          if(!window.orbitFight){
            window.orbitFight=this;window.beats=[];window.blocks=[];
            const emit=this.emit;
            this.emit=(name,e)=>{
              if(name==='block')beats.push(e.secondBeat?'second':'first');
              if(name==='platformDrop' && e.fromShield)beats.push('drop');
              if(name==='hit')beats.push(e.moveId);
              emit(name,e);
            };
          }
          return step.apply(this,args);
        };
        const add=DogFightView.FightView.prototype.add;
        DogFightView.FightView.prototype.add=function(type,x,y,color,duration,size,...rest){
          if(type==='block' && window.blocks)blocks.push(size);
          return add.call(this,type,x,y,color,duration,size,...rest);
        };
      });
      await hold('shield',true);await page.clock.runFor(1950);
      for(let i=0;i<100 && !await page.evaluate(()=>window.beats?.includes('second'));i++)await page.clock.runFor(16);
      assert.deepEqual(await page.evaluate(()=>beats),['first','second'],device+' blocked both beats');
      if(touch){
        const points=[fingers.get('shield')];
        for(const [i,action] of ['down-right','attack'].entries()){
          const r=await page.locator('[data-touch='+action+']').boundingBox();
          points.push({id:20+i,x:r.x+r.width/2,y:r.y+r.height/2});
        }
        await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
      }else{
        for(const key of ['right','down','attack'])await hold(key,true);
      }
      await page.clock.runFor(220);
      assert.deepEqual(await page.evaluate(()=>beats.slice(0,4)),['first','second','drop','pipPogo'],device+' timed the return');
      const sizes=await page.evaluate(()=>blocks);
      assert(sizes.length>=2 && sizes[1]>sizes[0],device+' finishing block has a larger spark');
      assert.deepEqual(await page.evaluate(()=>orbitFight.dogs.map(f=>[f.kind,f.stocks])),[['pip',3],['clover',3]]);
      if(touch){await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});fingers.clear();}
      else for(const key of ['right','down','attack','shield'])await hold(key,false);
    }
    await guardOrbit(publicSite || 'http://127.0.0.1:8080/');
    async function blockTheRush(site){
      await page.goto(site+'?catch#solo/block-the-rush/pip');
      await page.locator('#match').waitFor();
      await page.evaluate(()=>{
        const step=DogFight.Battle.prototype.step;
        DogFight.Battle.prototype.step=function(dt,a,b){
          if(!window.rushBattle){
            window.rushBattle=this;window.contacts=[];
            const emit=this.emit;
            this.emit=(name,e)=>{
              if(name==='block' || name==='grabCatch')contacts.push([name,e.moveId,this.dogs[0].shieldLeanY]);
              emit(name,e);
            };
          }
          return step.call(this,dt,a,b);
        };
      });
      const spot=async(name,id)=>{
        const b=await page.locator('[data-touch='+name+']').boundingBox();
        assert(b,name+' is visible');return {id,x:b.x+b.width/2,y:b.y+b.height/2};
      };
      let shieldPoint,aimPoint;
      if(touch){
        shieldPoint=await spot('shield',1);aimPoint=await spot('up',2);
        await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[shieldPoint,await spot('neutral',2)]});
        await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[shieldPoint,aimPoint]});
      }else if(pad){
        await hold('shield',true);await page.evaluate(()=>{
          const p=navigator.getGamepads()[0];p.buttons[5]={pressed:true,value:1};p.axes[1]=-1;
        });
      }else{
        await page.keyboard.down('ShiftLeft');await hold('shield',true);await hold('up',true);
      }
      await page.clock.runFor(2050);
      for(let i=0;i<70 && !await page.evaluate(()=>window.contacts?.length);i++)await page.clock.runFor(16);
      assert.deepEqual(await page.evaluate(()=>contacts[0]),['block','brisketYardBuster',-1],device+' guarded high');
      if(touch)await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[shieldPoint,aimPoint,await spot('attack',3)]});
      else await hold('attack',true);
      await page.clock.runFor(550);
      assert.deepEqual(await page.evaluate(()=>contacts.map(e=>e.slice(0,2))),[['block','brisketYardBuster'],['grabCatch','pipCollarTag']],device+' caught the dash');
      assert.deepEqual(await page.evaluate(()=>rushBattle.dogs.map(d=>d.stocks)),[3,3]);
    }
    if(publicSite){await blockTheRush(publicSite);assert.deepEqual(errors,[]);return;}
    await page.goto('http://127.0.0.1:8080/#solo/dash-back/watch');
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      const seen=new WeakSet();
      DogFight.Battle.prototype.step=function(...args){
        if(this.mode==='solo'){
          window.live=this;
          if(!seen.has(this)){
            seen.add(this);window.contacts=[];
            const emit=this.emit;this.emit=(name,e)=>{
              if(['hit','block','grabCatch'].includes(name))window.contacts.push([name,e.moveId]);
              emit(name,e);
            };
          }
        }
        return step.apply(this,args);
      };
    });
    const damage=()=>page.evaluate(()=>live.dogs.map(f=>f.damage));
    const frame=()=>page.evaluate(()=>window.live?.matchFrames??0);
    async function advanceTo(tick) {
      for(let i=0;i<155 && await frame()<tick;i++) await page.clock.runFor(16);
      assert(await frame()>=tick,'simulation reached tick '+tick);
    }
    async function opening(role) {
      await choose('#pause'); await choose('[data-do=lobby]'); await choose('#cpu-level');
      await choose('#rival-browse');await choose('[data-rival-topic=footwork]');
      await choose('[data-do=dash-back-'+role+']');
      await page.evaluate(()=>{window.live=null;});
      await page.clock.runFor(2050);
    }
    await page.clock.runFor(3000);
    assert.deepEqual(await damage(),[7,0]);
    await opening('bait');
    await hold('left',true); await advanceTo(5); await hold('left',false);
    await advanceTo(14); await hold('right',true); await advanceTo(21);
    await hold('attack',true); await advanceTo(24); await hold('attack',false); await hold('right',false);
    await advanceTo(36);
    assert.deepEqual(await damage(),[0,7],device+' running punish');
    assert.equal(await page.evaluate(()=>live.stockCount),3);
    await opening('corner-rival');await advanceTo(34);
    assert.deepEqual(await page.evaluate(()=>contacts[0]),['hit','pipJab']);
    await opening('delay');
    await hold('smash',true); await advanceTo(24); await hold('smash',false);
    await advanceTo(42);
    assert((await damage())[1]>20,device+' caught the step');
    await choose('#pause');await choose('[data-do=rematch]');await page.clock.runFor(3050);
    assert.deepEqual(await damage(),[7,0],device+' early release');
    async function openTopic(topic){
      await choose('#pause');await choose('[data-do=lobby]');await choose('#cpu-level');
      await choose('#rival-browse');await choose('[data-rival-topic='+topic+']');
    }
    await openTopic('platforms');await choose('[data-do=lift-fight]');
    await page.evaluate(()=>{window.live=null;});await page.clock.runFor(2050);await advanceTo(28);
    assert.deepEqual(await page.evaluate(()=>live.dogs.map(f=>f.stocks)),[3,2]);
    await hold('shield',true);await advanceTo(55);
    assert.deepEqual(await page.evaluate(()=>contacts[0]),await page.evaluate(()=>['block',live.dogs[1].kit.air.down]),device+' late shield');
    await hold('shield',false);await choose('#pause');await choose('[data-do=rematch]');
    await page.evaluate(()=>{window.live=null;});await page.clock.runFor(2050);await advanceTo(2);
    await hold('shield',true);await advanceTo(55);await hold('shield',false);
    assert.deepEqual(await page.evaluate(()=>contacts[0]),await page.evaluate(()=>['grabCatch',live.dogs[1].kit.grab]),device+' early shield');
    await openTopic('platforms');await choose('[data-do=return-perch]');
    await page.evaluate(()=>{window.live=null;});await page.clock.runFor(2050);await advanceTo(24);
    assert.deepEqual(await page.evaluate(()=>live.dogs.map(f=>f.stocks)),[2,3]);
    await hold('down',true);await advanceTo(26);await hold('down',false);await advanceTo(71);
    assert.deepEqual(await page.evaluate(()=>[live.dogs[0].ground,live.dogs[1].ground,live.bot.gavePerch]),[3,0,true],device+' took high ground');
    await choose('#pause');assert.match(await page.locator('#dialog-body').textContent(),/dropped through the platform/);
    await choose('[data-do=rematch]');await page.clock.runFor(5400);
    assert.equal(await page.evaluate(()=>live.bot.challengedReturn),true);
    assert((await damage())[0]>0);
    await choose('#pause');await choose('[data-do=rematch]');
    await page.evaluate(()=>{window.live=null;});await page.clock.runFor(2050);await advanceTo(17);
    await hold('hop',true);await advanceTo(19);await hold('hop',false);
    await hold('attack',true);await advanceTo(22);await hold('attack',false);await advanceTo(25);
    assert.deepEqual(await page.evaluate(()=>{
      const f=live.dogs[0];return [f.stockLift,f.attack?.moveId===f.kit.air.neutral,f.shortHopFlight,f.vy<0,f.jumps];
    }),[null,true,true,true,1],device+' short hop and aerial across separate return frames');
    await openTopic('platforms');await choose('[data-do=perch-fight]');
    for(const choice of ['late','early','jump']){
      if(choice!=='late'){await choose('#pause');await choose('[data-do=rematch]');}
      await page.evaluate(()=>{window.live=null;});await page.clock.runFor(2050);await advanceTo(2);
      if(choice!=='late')await hold('shield',true);
      for(let i=0;i<55 && await page.evaluate(()=>live.dogs[1].ground===1);i++)await page.clock.runFor(16);
      assert(await page.evaluate(()=>live.dogs[1].ground<0),'Rival dropped from bench');
      if(choice==='late')await hold('shield',true);
      if(choice==='jump')await hold('jump',true);
      await advanceTo(54);
      const first=await page.evaluate(()=>contacts[0]??null);
      const kit=await page.evaluate(()=>live.dogs[1].kit);
      assert.deepEqual(first,choice==='jump'?null:choice==='late'?['block',kit.air.down]:['grabCatch',kit.grab],device+' '+choice);
      if(choice==='jump')await hold('jump',false);
      await hold('shield',false);assert.deepEqual(await page.evaluate(()=>live.dogs.map(f=>f.stocks)),[3,3]);
    }
    await page.evaluate(()=>{window.live=null;location.hash='#solo/landing-read/through';});
    await page.waitForFunction(()=>document.getElementById('countdown').textContent!=='');
    await page.clock.runFor(2050);await advanceTo(4);
    await hold('shield',true);await advanceTo(12);await hold('shield',false);
    await advanceTo(30);await hold('attack',true);await advanceTo(33);await hold('attack',false);await advanceTo(38);
    assert.deepEqual(await page.evaluate(()=>contacts[0]),['hit','pipJab'],device+' planted and jabbed the missed read');
    assert.equal((await damage())[0],45);
    await choose('#pause');assert.match(await page.locator('#dialog-body').textContent(),/covered a tech roll through/);
    await choose('[data-do=lobby]');await choose('#cpu-level');await choose('#rival-browse');
    await choose('[data-rival-topic=landings]');await choose('[data-landing-read=stay]');
    await page.evaluate(()=>{window.live=null;});await page.clock.runFor(2050);await advanceTo(4);
    await hold('shield',true);await advanceTo(12);await hold('shield',false);await advanceTo(28);
    assert.deepEqual(await page.evaluate(()=>contacts[0]),await page.evaluate(()=>['hit',live.dogs[1].kit.tilts.down]),device+' repeated the read');
    await page.goto('http://127.0.0.1:8080/?perch#solo/platform-read/clover');
    assert.match(await page.locator('#match-mode').textContent(),/Rival/);
    await page.goto('http://127.0.0.1:8080/?return#solo/stock-return/noodle');
    assert.match(await page.locator('#match-mode').textContent(),/Rival/);
    await page.goto('http://127.0.0.1:8080/?closing#solo/sudden-death/perch');
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(...inputs){if(this.suddenDeath)window.live=this;return step.apply(this,inputs);};
    });
    async function reachGo(){
      await page.clock.runFor(1300);
      for(let i=0;i<65 && await page.evaluate(()=>!window.live || live.suddenDeath.intro>0);i++)await page.clock.runFor(16);
      assert.equal(await page.evaluate(()=>live.suddenDeath.intro),0);
      assert.equal(await page.locator('#countdown').textContent(),'GO!');
      assert.match(await page.locator('#match-clock').getAttribute('aria-label'),/final positions/);
    }
    await reachGo();
    await hold('hop',true);await page.clock.runFor(64);await hold('hop',false);
    assert(await page.evaluate(()=>live.dogs[0].ground<0 || live.dogs[0].jumpSquat));
    await page.clock.runFor(590);
    assert.deepEqual(await page.evaluate(()=>[live.end,live.dogs[0].ground]),[null,3]);
    await choose('#pause');await choose('[data-do=lobby]');await choose('#rules-label');
    await choose('[data-sudden-opening=gap]');await reachGo();
    assert.match(await page.locator('#blast-radar').getAttribute('aria-label'),/P1 .+ near the bottom boundary/);
    const pixel=await page.evaluate(()=>{
      const c=document.getElementById('blast-radar'),b=live.blastBounds(),g=DogFight;
      const scale=Math.min((c.width-12)/(live.stageWidth+2*g.blastSideMargin),(c.height-12)/(g.bottomBlastY-g.topBlastY));
      const y=Math.round(c.height/2+(b.top-(g.bottomBlastY+g.topBlastY)/2)*scale);
      return Array.from(c.getContext('2d').getImageData(Math.floor(c.width/2),y,1,1).data);
    });
    assert.deepEqual(pixel,[237,150,121,255],device+' radar draws the current ceiling');
    await hold('left',true);await hold('jump',true);await page.clock.runFor(260);
    await hold('left',false);await hold('jump',false);await page.clock.runFor(505);
    assert.deepEqual(await page.evaluate(()=>[live.end,live.dogs[0].ground]),[null,0],device+' saved the stock');
    await choose('#pause');await choose('[data-do=rematch]');await page.clock.runFor(3000);
    assert.equal(await page.locator('#dialog').getAttribute('data-view'),'result');
    assert.equal(await page.evaluate(()=>live.matchCard.losses[0].zone),'bottom');
    await page.goto('http://127.0.0.1:8080/?footwork#training/brace');
    const result=page.locator('#footwork-status');
    await result.waitFor();
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(dt,a,b){
        step.call(this,dt,a,b);
        if(this.footworkPractice?.pattern==='brace'){
          window.lastBrace={phase:this.footworkPractice.phase,worn:this.footworkPractice.worn,
            contact:this.footworkPractice.tell,held:a.shield,braced:this.dogs[0].shield,damage:this.dogs[0].damage,
            health:this.dogs[0].shieldHP,focus:document.activeElement?.id};
        }
      };
    });
    const rush=async(guard)=>{
      assert.equal(await result.getAttribute('data-result'),'ready',device+' reset the exercise');
      await hold('attack',true);await page.clock.runFor(90);await hold('attack',false);
      if(guard)await hold('shield',true);
      await page.clock.runFor(210);
      const sample=await page.evaluate(()=>window.lastBrace);
      assert.equal(sample.held,guard,device+' shield input '+JSON.stringify(sample));
      assert.equal(sample.braced,guard,device+' planted shield '+JSON.stringify(sample));
      await page.clock.runFor(2200);
      if(guard)await hold('shield',false);
      return result.textContent();
    };
    assert.match(await rush(false),/Pushed past the chalk · 48 px/);
    await choose('#footwork-brace');
    assert.match(await rush(true),/Held the chalk · 22 px/,device+' defended the chalk');
    await choose('#footwork-worn');assert.equal(await page.locator('#footwork-worn').getAttribute('aria-pressed'),'true');
    await choose('#footwork-side');
    const worn=(await rush(true)).match(/Pushed past the chalk · (\d+) px/);
    assert(worn && Number(worn[1])>22 && Number(worn[1])<48,device+' worn shield gave up more ground');
    await choose('#footwork-center');await hold('left',true);await page.clock.runFor(1600);await hold('left',false);
    assert.equal(await result.textContent(),'Took ground');
    await page.goto('http://127.0.0.1:8080/?boost#training/dash-up-smash');
    await page.locator('#footwork-boostSmash[aria-pressed=true]').waitFor();
    await page.clock.runFor(2800);
    for(const side of ['right','left']){
      if(side==='left')await choose('#footwork-side');
      await hold(side,true);await hold('attack',true);await page.clock.runFor(210);
      assert.equal(await result.getAttribute('data-result'),'cancelNow',device+' reaches the two-frame cue');
      await hold('attack',false);await hold(side,false);
      await hold('up',true);await hold('smash',true);await page.clock.runFor(80);
      await hold('smash',false);await hold('up',false);await page.clock.runFor(1200);
      assert.equal(await result.getAttribute('data-result'),'boostSmashCatch',device+' catches the hop '+side);
      assert.match(await result.textContent(),/Roof Raiser/);
    }
    await page.goto('http://127.0.0.1:8080/?heavy#training/free/brisket');
    await page.locator('#game').waitFor();
    assert.match(await page.locator('#hud .hud-name').first().textContent(),/Brisket/i);
    await page.goto('http://127.0.0.1:8080/?rollover#training/free/pip');
    await page.locator('#game').waitFor();
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(dt,a,b){
        const result=step.apply(this,arguments),f=this.dogs[0];
        window.turnSample={x:a.x,aim:a.grabX,smash:a.smashX,vx:f.vx,dog:f.kind,form:this.stage,face:f.face,move:f.attack?.moveId};
        return result;
      };
    });
    const arrow=(side,on)=>pad?page.evaluate(([s,v])=>padArrow(s,v),[side,on]):hold(side,on);
    const check=async(expected,travel=true)=>{
      const s=await page.evaluate(()=>turnSample);
      assert.deepEqual([s.dog,s.form,s.x,s.aim,s.smash],['pip','picnic',expected,expected,expected],device+' '+JSON.stringify(s));
      if(travel)assert.equal(Math.sign(s.vx),expected);
    };
    await arrow('right',true);await page.clock.runFor(34);await check(1);
    await arrow('left',true);await page.clock.runFor(34);await check(-1);
    // Keeping both down across samples must not revert to neutral.
    await page.clock.runFor(34);await check(-1);
    await arrow('left',false);await page.clock.runFor(34);await check(1);
    await arrow('right',false);await page.clock.runFor(34);await check(0,false);
    if(pad){
      await arrow('left',true);await arrow('right',true);await page.clock.runFor(80);await check(0,false);
      await arrow('right',false);await page.clock.runFor(34);await check(-1);await arrow('left',false);
    }
    await page.clock.runFor(250);
    await arrow('left',true);await page.clock.runFor(170);
    await arrow('right',true);await hold('attack',true);await page.clock.runFor(34);await hold('attack',false);
    await page.clock.runFor(50);
    const swing=await page.evaluate(()=>[turnSample.face,turnSample.move,DogFight.kits.pip.tilts.forward]);
    assert.deepEqual(swing.slice(0,2),[1,swing[2]],device+' strikes right during a leftward skid');
    await arrow('left',false);await arrow('right',false);
    await page.goto('http://127.0.0.1:8080/?buffer#training/landing-buffer');
    const frameStatus=page.locator('#frame-status');
    await frameStatus.waitFor();
    await page.clock.runFor(2700);
    await hold('down',true);await hold('jump',true);await hold('attack',true);
    await page.clock.runFor(90);
    await hold('attack',false);await hold('jump',false);await hold('down',false);
    await page.clock.runFor(650);
    assert.match(await frameStatus.textContent(),/Landing recovery 18f/,device+' Belly Drop touchdown');
    await hold('left',true);await hold('jump',true);await hold('attack',true);
    for(let tick=1;tick<=21;tick++){
      await page.keyboard.press('BracketRight');await page.clock.runFor(34);
      if(tick===1)await hold('left',false);
      if(tick===12)assert.match(await frameStatus.textContent(),/Landing recovery 6f · Jump \+ Attack held/);
      if(tick===18)assert.match(await frameStatus.textContent(),/Jump squat/);
    }
    assert.match(await frameStatus.textContent(),/Hip Check/,device+' kept the back aerial through all 18 landing frames');
    await hold('attack',false);await hold('jump',false);
    if(device==='keyboard'){
      await page.goto('http://127.0.0.1:8080/?seats#local/final-count');
      await page.evaluate(()=>{
        const step=DogFight.Battle.prototype.step;
        DogFight.Battle.prototype.step=function(dt,a,b){window.axes=[a.x,b.x];return step.apply(this,arguments);};
      });
      await page.clock.runFor(2800);
      await page.keyboard.down('d');await page.keyboard.down('ArrowLeft');await page.clock.runFor(34);
      await page.keyboard.down('a');await page.keyboard.down('ArrowRight');await page.clock.runFor(34);
      assert.deepEqual(await page.evaluate(()=>axes),[-1,1]);
      await page.keyboard.up('a');await page.keyboard.up('ArrowRight');await page.clock.runFor(34);
      assert.deepEqual(await page.evaluate(()=>axes),[1,-1]);
      await page.keyboard.up('d');await page.keyboard.up('ArrowLeft');
    }
    await page.goto('http://127.0.0.1:8080/?read-the-smash#solo/rookie-smash/brisket');
    await page.locator('#match').waitFor();
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(...args){
        if(this.mode==='solo' && window.live!==this){
          window.live=this;window.chargeAt=null;window.openingContacts=[];
          const emit=this.emit;
          this.emit=(name,e)=>{
            if(name==='smashCharge' && e.f.index===1)window.chargeAt??=this.matchFrames;
            if(name==='hit' || name==='block')openingContacts.push([name,e.owner.index,e.moveId]);
            emit(name,e);
          };
        }
        return step.apply(this,args);
      };
    });
    for(const answer of ['guard','retreat']){
      if(answer==='retreat'){await choose('#pause');await choose('[data-do=rematch]');}
      await page.clock.runFor(4200);
      for(let n=0;n<95 && await page.evaluate(()=>window.chargeAt==null);n++)await page.clock.runFor(16);
      const cue=await page.evaluate(()=>window.chargeAt);
      assert(Number.isInteger(cue) && await page.evaluate(()=>!!live.dogs[1].smashCharge),device+' saw the windup');
      if(answer==='guard'){
        await hold('shield',true);await advanceTo(cue+37);await hold('shield',false);
      }else{
        await hold('left',true);await advanceTo(cue+15);await hold('left',false);
        await hold('right',true);await advanceTo(cue+36);await hold('attack',true);
        await advanceTo(cue+39);await hold('attack',false);await hold('right',false);
        await advanceTo(cue+50);
      }
      assert.deepEqual(await page.evaluate(()=>openingContacts[0]),answer==='guard'?
        ['block',1,'brisketHaymaker']:['hit',0,'pipGrassSkid'],device+' '+answer);
    }
    await page.goto('http://127.0.0.1:8080/#solo/platform-counter');
    await page.locator('#match').waitFor();
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step,seen=new WeakSet();
      DogFight.Battle.prototype.step=function(...args){
        if(!seen.has(this)){
          seen.add(this);window.contacts=[];window.live=this;
          const emit=this.emit;
          this.emit=(name,e)=>{
            if(name==='hit' || name==='block')contacts.push([name,e.moveId]);
            emit(name,e);
          };
        }
        return step.apply(this,args);
      };
    });
    for(const [side,reply] of [['left','cloverFore'],['right','cloverSkip']]){
      if(side==='right'){await choose('#pause');await choose('[data-do=rematch]');}
      await hold(side,true);await page.clock.runFor(2900);await hold(side,false);
      assert.deepEqual(await page.evaluate(()=>contacts.slice(0,2)),[['block','pipFlip'],['hit',reply]],device+' '+side);
      assert.deepEqual(await page.evaluate(()=>[live.dogs[0].stocks,live.dogs[1].stocks,live.cpuLevel]),[3,3,'rival']);
    }
    await blockTheRush('http://127.0.0.1:8080/');
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}
if(require.main===module)(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try { for(const device of ['keyboard','touch','controller']) await play(browser,device);
    for(const touch of [false,true])await require('./bench-crossing.js').crossBenches(browser,'http://127.0.0.1:8080/',touch);
    await require('./pack-time.js').timedCabinet(browser,'http://127.0.0.1:8080/');
    for(const touch of [false,true])await require('./lasso-return.js').lassoReturn(browser,'http://127.0.0.1:8080/',touch);
    for(const [dog,device] of [['fern','keyboard'],['otis','touch'],['otis','controller']])await require('./ledge-strikes.js').ledgeStrike(browser,'http://127.0.0.1:8080/',dog,device);
    for(const kind of ['fern','otis'])await require('./wide-returns.js').wideReturn(browser,'http://127.0.0.1:8080/',kind,kind==='otis');
    for(const touch of [false,true])await require('./buzzer-finish.js').buzzerFinish(browser,'http://127.0.0.1:8080/',touch);
  }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);console.log('::error::'+e.stack.replaceAll('\n','%0A'));process.exitCode=1;});
module.exports={play};
