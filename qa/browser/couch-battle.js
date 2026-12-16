'use strict';
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Run on hosted Linux.');
const {chromium}=require('playwright-core');
const root=process.argv.includes('--public')?'https://caleb-guyer.github.io/dog-fight-3/':'http://127.0.0.1:8080/';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    for(const device of ['keyboard','pad','touch'])await require('./stock-review.js').stockReview(browser,root,device);
    await require('./rim-rattle.js').rimRattle(browser,root);
    await require('./couch-cpu.js').couchCpu(browser,root);
    await require('./impact-audio.js').impactAudio(browser,root);
    await require('./couch-keys.js').arcadeKeys(browser,root,true);
    await require('./couch-keys.js').cabinetTouch(browser,root);
    await require('./couch-keys.js').counterpickPads(browser,root,true);
    for(const touch of [false,true])await require('./boat-boarding.js').boarding(browser,root,touch);
    const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'});
    const p=await context.newPage();
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});p.setDefaultTimeout(10000);
    await p.addInitScript(()=>{
      const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=callback=>raf(stamp=>{
        if(!window.mirrorTiming)return callback(stamp);
        const start=performance.now();callback(stamp);
        mirrorTiming.push({stamp,work:performance.now()-start});
      });
      window.pads=Array.from({length:2},(_,i)=>({index:i,id:'Pad '+i,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
      Object.defineProperty(navigator,'getGamepads',{value:()=>window.pads});
    });
    await p.goto(root);await p.locator('[data-enter-mode=solo]').click();
    assert.equal(await p.locator('#roster [data-kind]').count(),6);
    await p.locator('[data-kind=fern]').click();await p.locator('[data-kind=fern][aria-pressed=true]').waitFor();
    async function playDuel(button,kind){
      await p.evaluate(()=>{
        const step=DogFight.Battle.prototype.step;
        DogFight.Battle.prototype.step=function(...args){window.selectedDog=this.dogs[0].kind;return step.apply(this,args);};
      });
      await p.locator(button).click();await p.waitForFunction(k=>window.selectedDog===k,kind);
    }
    await playDuel('#start','fern');
    await p.goto(root+'?visit=training');await p.locator('[data-enter-mode=training]').click();await p.locator('#train-free').click();await p.locator('[data-kind=otis]').click();await playDuel('#start','otis');
    await p.goto(root+'?visit=cup#arcade/fern');await p.locator('[data-cup-dog=fern]').click();
    await playDuel('[data-do=cup-start]','fern');
    await p.goto(root);await p.locator('[data-enter-mode=local]').click();await p.locator('#couch-start').waitFor();
    assert.equal(await p.locator('#roster [data-dog]').count(),6);
    const gallery=await p.evaluateHandle(()=>{
      const board=document.createElement('div');
      board.style.cssText='position:fixed;inset:0 auto auto 0;z-index:200;background:#211e32;color:#fff0ca;font:15px monospace;padding:6px';
      for(const stage of Object.values(DogPack.stages)){
        const caption=document.createElement('div');caption.textContent=stage.name;board.append(caption);
        const canvas=document.createElement('canvas');canvas.width=650;canvas.height=185;canvas.style.display='block';board.append(canvas);
        const cast=['fern','otis','noodle','clover'].map(dog=>({dog,name:DogPack.roster[dog].name}));
        const w=new DogPack.PackBattle(cast,stage.id,42);
        if(stage.id==='foundry' || stage.id==='signal'){
          const f=w.dogs[3],slot=stage.id==='foundry'?4:3,deck=w.terrain[slot];
          Object.assign(f,{ground:slot,x:(deck.x1+deck.x2)/2,y:deck.y});
        }
        DogPack.scene(canvas.getContext('2d'),650,185,w,w.time,cast,[],0,null,0,0,null,true);
      }
      document.body.append(board);return board;
    });
    await gallery.asElement().screenshot({path:'pack-three-arenas.png'});await gallery.evaluate(el=>el.remove());
    const cards=p.locator('#stage-ballot [data-vote]');
    await p.locator('#couch-start').click();assert.equal(await cards.count(),11);
    assert.match(await p.locator('#ballot-rule').textContent(),/2 fighters · 3 stocks/);
    await p.keyboard.press('ArrowDown');assert.notEqual(await p.evaluate(()=>document.activeElement.dataset.vote),'random');
    await p.keyboard.press('Escape');assert(await p.locator('#couch-start').evaluate(b=>b===document.activeElement));
    await p.locator('#couch-start').click();await p.locator('[data-vote=laundry]').click();
    await p.waitForFunction(()=>!document.querySelector('#arena').hidden && document.querySelector('#stage-title').textContent==='Laundry Line');
    await p.keyboard.press('Escape');await p.locator('#resume:focus').waitFor();
    assert.equal(await p.locator('#break-title').innerText(),'Paused');
    assert(await p.locator('#fight-camera').isDisabled());
    await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');
    assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'false');
    await p.keyboard.press('Escape');await p.locator('#ring:focus').waitFor();
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
    await p.locator('#fight-menu').click();await p.locator('#fight-camera:enabled').click();
    assert.equal(await p.locator('#fight-camera').innerText(),'Camera · Wide');
    await p.locator('#resume').click();
    await p.evaluate(()=>{window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'));});
    await p.locator('#break[open] #resume:focus').waitFor();
    await p.locator('#exit').click();await p.locator('#couch-slots [aria-pressed=true]:focus').waitFor();
    assert.equal(await p.locator('#camera-mode').getAttribute('aria-pressed'),'true');
    await p.locator('#camera-mode').click();await p.emulateMedia({reducedMotion:'reduce'});
    const selectSlot=i=>p.locator('#couch-slots [data-slot="'+i+'"]').click();
    for(const [i,dog] of ['fern','otis','noodle','clover'].entries()){
      await selectSlot(i);
      if(i>=2)await p.locator('#couch-source').selectOption('pad'+(i-2));
      await p.locator('[data-dog='+dog+']').click();await p.locator('#couch-tag').fill('Player '+(i+1));await p.locator('#couch-tag').blur();
    }
    for(const width of [320,390,768,1280]){
      await p.setViewportSize({width,height:width<681?844:720});
      assert(await p.locator('#roster .card-copy strong').evaluateAll(names=>names.every(name=>{
        const text=document.createRange();text.selectNodeContents(name);
        return text.getBoundingClientRect().right<=name.closest('button').getBoundingClientRect().right-2;
      })),'Fighter names fit at '+width+' pixels');
    }
    await p.screenshot({path:'pack-couch-select.png'});
    await p.locator('#couch-stocks').selectOption('1');
    const padDown=(index,button,down)=>p.evaluate(([i,b,v])=>{pads[i].buttons[b]={pressed:v,value:Number(v)};},[index,button,down]);
    async function pulse(index,button){await padDown(index,button,true);await p.waitForTimeout(90);await padDown(index,button,false);await p.waitForTimeout(90);}
    assert.equal(await p.locator('#couch-profile').inputValue(),'0');
    await pulse(1,8);assert.equal(await p.locator('#couch-profile').inputValue(),'1');
    await selectSlot(2);assert.equal(await p.locator('#couch-profile').inputValue(),'0');
    await selectSlot(3);assert.equal(await p.locator('#couch-profile').inputValue(),'1');
    await p.locator('#couch-profile').selectOption('0');
    await pulse(1,9);await p.locator('#stage-ballot[open]').waitFor();
    assert.equal(await cards.count(),6);
    assert.match(await p.locator('#ballot-rule').textContent(),/4 fighters · 1 stock/);
    await pulse(1,13);assert.notEqual(await p.evaluate(()=>document.activeElement.dataset.vote),'random');
    assert(await p.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle==='solid'),'Pad navigation shows focus after using a mouse');
    await pulse(1,1);await p.locator('#stage-ballot').waitFor({state:'hidden'});
    assert.equal(await p.locator('#couch-slots [aria-pressed=true] strong').textContent(),'Clover');
    await p.evaluate(()=>{
      const proto=DogPack.PackBattle.prototype,frame=proto.frame;
      proto.frame=function(inputs){window.fight=this;window.lastInputs=inputs.map(v=>v.x);return frame.call(this,inputs);};
    });
    await pulse(1,9);await p.locator('[data-vote=random]:focus').waitFor();
    const eligible=await p.locator('#stage-ballot [data-vote]:not([data-vote=random]) strong').allTextContents();
    assert.deepEqual([...eligible].sort(),['Lantern Viaduct','Lowbell Foundry','Saltwind Wharf','Signal Crossing','Thistle Steps']);
    await p.screenshot({path:'pack-couch-stages.png'});
    await padDown(1,0,true);
    await p.waitForFunction(()=>window.fight?.dogs.length===4 && fight.matchFrames>=5);
    assert(await p.evaluate(()=>!fight.dogs[3].prev.attack && !fight.dogs[3].prev.jump));
    await padDown(1,0,false);
    await pulse(1,9);await p.locator('#resume:focus').waitFor();
    const pausedFrames=await p.evaluate(()=>fight.matchFrames);
    await pulse(1,13);await p.locator('#sound:focus').waitFor();
    await pulse(1,0);assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'true');
    assert.equal(await p.evaluate(()=>fight.matchFrames),pausedFrames);
    await pulse(1,1);await p.locator('#ring:focus').waitFor();
    await p.waitForFunction(n=>fight.matchFrames>n,pausedFrames);
    const drawn=await p.locator('#stage-title').innerText();
    assert(eligible.includes(drawn),'Random stage must come from the four-player ballot: '+drawn);
    assert.deepEqual(await p.evaluate(()=>fight.dogs.map(f=>[f.skin,f.stocks])),[['fern',1],['otis',1],['noodle',1],['clover',1]]);
    await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(()=>fight.matchFrames>=24 && !document.querySelector('#call').textContent);
    await p.evaluate(()=>{
      const world=fight,view=DogFightView.recoveryInset,draw=view.draw,frame=world.frame;
      const [fern,otis]=world.dogs;
      const saved=[fern,otis].map(f=>({x:f.x,y:f.y,ground:f.ground,face:f.face}));
      window.recoveryLabels=[];
      world.frame=()=>{};
      for(const [i,f] of [fern,otis].entries())Object.assign(f,{x:i?world.stageWidth+85:-85,y:525+i*8,ground:-1,face:i?-1:1});
      view.draw=function(renderer,ctx,match,marker,time,label,color,size){
        const m=ctx.getTransform(),y=m.f;
        recoveryLabels.push({label,skin:marker.f.skin,top:y-view.height*m.d/2,bottom:y+view.height*m.d/2});
        return draw.call(this,renderer,ctx,match,marker,time,label,color,size);
      };
      window.restoreRecoveryShot=()=>{
        [fern,otis].forEach((f,i)=>Object.assign(f,saved[i]));world.frame=frame;view.draw=draw;
      };
    });
    await p.waitForFunction(()=>recoveryLabels.some(m=>m.label==='P1 Fern') && recoveryLabels.some(m=>m.label==='P2 Otis'));
    assert(await p.evaluate(()=>recoveryLabels.every(m=>m.top>=document.querySelector('#fight-top').getBoundingClientRect().bottom &&
      m.bottom<=document.querySelector('#hud').getBoundingClientRect().top)));
    const radar=p.locator('#group-radar');
    assert(await radar.isVisible());assert.match(await radar.getAttribute('aria-label'),/P1 .* near the left boundary.*P2 .* near the right boundary/);
    assert(await radar.evaluate(el=>{
      const r=el.getBoundingClientRect();return r.width>=140 && Math.abs(r.width-el.width)<1 && r.top>=document.querySelector('#fight-top').getBoundingClientRect().bottom &&
        r.bottom<=document.querySelector('#hud').getBoundingClientRect().top && getComputedStyle(el).pointerEvents==='none';
    }));
    await p.screenshot({path:'pack-recovery-insets-phone.png'});
    await p.evaluate(()=>restoreRecoveryShot());await p.setViewportSize({width:1280,height:720});
    const layout=await p.evaluate(()=>FightControls.load(null).keyboard);
    await p.keyboard.down(layout[0].right);await p.keyboard.down(layout[1].left);
    await p.evaluate(()=>{pads[0].axes[0]=-.65;pads[1].axes[0]=.8;});
    await p.waitForFunction(()=>lastInputs[0]===1&&lastInputs[1]===-1&&lastInputs[2]<-.5&&lastInputs[3]>.7);
    await p.keyboard.up(layout[0].right);await p.keyboard.up(layout[1].left);
    await p.evaluate(()=>{window.unplugged=pads.pop();});await p.locator('#break[open]').waitFor();assert(await p.locator('#resume').isDisabled());
    await p.evaluate(()=>{pads.push(unplugged);});await p.locator('#resume:enabled').click();
    await p.evaluate(()=>fight.knockouts(fight.dogs.slice(0,3)));await p.locator('#result[open]').waitFor();
    assert.match(await p.locator('#winner').textContent(),/Player 4 wins/);
    const resultRows=p.locator('#standings tbody tr');
    assert.deepEqual(await resultRows.locator('td:first-child').allTextContents(),['1','T2','T2','T2']);
    assert.deepEqual(await resultRows.locator('td:last-child').allTextContents(),['0','1','1','1']);
    for(const [width,height] of [[320,640],[844,390],[1280,720]]){
      await p.setViewportSize({width,height});
      assert(await p.locator('#result').evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().width<=innerWidth));
      await p.screenshot({path:'pack-standings-'+width+'.png'});
    }
    await p.locator('#rematch').click();await p.waitForFunction(()=>fight.dogs.every(f=>f.stocks===1));
    assert(await p.locator('#standings').isHidden());assert.equal(await p.locator('#stage-title').innerText(),drawn);
    await p.waitForFunction(()=>fight.matchFrames>2);
    await p.keyboard.down(layout[0].down);
    try{
      await p.evaluate(()=>{
        window.previousFight=fight;window.firstSeats=structuredClone(fight.seats);
        fight.knockouts(fight.dogs.slice(1,3));
        const target=fight.dogs[0],owner=fight.dogs[3],edge=Math.max(...fight.terrain.map(floor=>floor.x2));
        Object.assign(owner,{x:edge-50,y:470,face:1,invuln:0});
        Object.assign(target,{x:edge-5,y:450,ground:-1,damage:210,invuln:0});
        const draw=DogFightView.finalHitArrow;
        DogFightView.finalHitArrow=function(ctx,f,aim){
          draw(ctx,f,aim);
          if(f===target && aim.y>0 && !window.steerShot)window.steerShot=ctx.canvas.toDataURL();
        };
        fight.hit(target,owner,19,260,5,0,'heavy',1,{x:target.x,y:target.y-26});
        if(!DogFightView.confirmedFinisher(target,fight))throw Error('Expected a real last-stock threat');
        if(DogFightView.confirmedFinisher(target,{end:null,dogs:[{tumble:null}]}))throw Error('Unconfirmed threat rendered');
      });
      await p.waitForFunction(()=>!!window.steerShot);
      require('node:fs').writeFileSync('pack-last-stock-aim.png',Buffer.from((await p.evaluate(()=>steerShot)).split(',')[1],'base64'));
      await p.evaluate(()=>{if(!fight.dogs[0].absent)fight.knockouts([fight.dogs[0]]);});
    }finally{await p.keyboard.up(layout[0].down);}
    await p.locator('#result[open]').waitFor();await p.evaluate(()=>pads.forEach(pad=>pad.axes.fill(0)));
    assert(await p.evaluate(()=>new FightRecords.Book(localStorage).list().some(({entry})=>entry.group===1 && entry.players.length===4)));
    await p.locator('#next-stage').click();await pulse(1,1);
    await p.locator('#stage-ballot').waitFor({state:'hidden'});assert(await p.locator('#next-stage').evaluate(el=>el===document.activeElement));
    await pulse(1,0);await p.locator('#stage-ballot[open]').waitFor();assert.equal(await p.locator('#ballot-title').innerText(),'Next stage');
    await p.locator('[data-vote=random]').click();await p.waitForFunction(()=>fight!==previousFight && fight.matchFrames>2);
    assert.notEqual(await p.locator('#stage-title').innerText(),drawn);
    assert.deepEqual(await p.evaluate(()=>fight.seats),await p.evaluate(()=>firstSeats));
    assert.deepEqual(await p.evaluate(()=>fight.dogs.map(f=>f.stocks)),[1,1,1,1]);

    await p.locator('#fight-menu').click();await p.locator('#exit').click();
    await p.locator('#couch-format').selectOption('2');await p.locator('#couch-stocks').selectOption('3');
    assert.equal(await p.locator('#couch-clock').inputValue(),'7');await p.locator('#couch-clock').selectOption('5');
    assert.match(await p.locator('#couch-slots [data-slot="2"]').innerText(),/P3 · Red/);
    for(const width of [320,390]){
      await p.setViewportSize({width,height:844});
      assert(await p.locator('#couch-format').evaluate(el=>{
        const ctx=document.createElement('canvas').getContext('2d'),s=getComputedStyle(el);
        ctx.font=s.font;
        return ctx.measureText(el.selectedOptions[0].textContent).width+parseFloat(s.paddingLeft)+parseFloat(s.paddingRight)+20<=el.clientWidth;
      }),'Show both partner numbers in the closed format picker at '+width);
      const boxes=await p.locator('#couch-slots button').evaluateAll(cards=>{
        const bounds=el=>el.getBoundingClientRect();
        const names=cards.map(c=>bounds(c.querySelector('strong')));
        return cards.map((c,i)=>{
          const r=bounds(c),label=bounds(c.querySelector('small')),name=names[i];
          return {left:r.left,right:r.right,nameLeft:name.left,nameRight:name.right,tagLeft:label.left,tagRight:label.right,top:name.top};
        });
      });
      await p.screenshot({path:'pack-team-select-'+width+'.png',fullPage:true});
      assert(boxes.every(b=>b.tagLeft>=b.left && b.tagRight<=b.right && b.nameLeft>=b.left && b.nameRight<=b.right &&
        Math.abs(b.top-boxes[0].top)<1),'Phone seat geometry at '+width+': '+JSON.stringify(boxes));
    }
    await p.screenshot({path:'pack-team-select-phone.png',fullPage:true});
    await p.locator('#couch-start').click();assert.match(await p.locator('#ballot-rule').textContent(),/borrow/);
    await p.locator('[data-vote=viaduct]').click();await p.waitForFunction(()=>fight.teamPartner===2 && fight.matchFrames>2);
    assert.equal(await p.locator('#match-clock').textContent(),'5:00');
    await p.evaluate(()=>{fight.dogs[0].stocks=1;fight.knockouts([fight.dogs[0]]);});
    await p.waitForFunction(()=>fight.dogs[0].shareArmed && document.querySelector('#hud .return-cue').textContent==='Attack + Special');
    await p.keyboard.down(layout[0].attack);await p.keyboard.down(layout[0].special);
    try{await p.waitForFunction(()=>fight.dogs[0].stockLift && fight.dogs[2].stocks===2 &&
      document.querySelector('#stock-report').textContent==='P3 gave P1 a stock');}finally{
      await p.keyboard.up(layout[0].special);await p.keyboard.up(layout[0].attack);
    }
    await p.evaluate(()=>{const rivals=[fight.dogs[1],fight.dogs[3]];rivals.forEach(f=>f.stocks=1);fight.knockouts(rivals);});
    await p.locator('#result[open]').waitFor();assert.equal(await p.locator('#winner').innerText(),'Red team wins');
    assert.equal(await p.locator('#standings th').first().textContent(),'Team');
    assert.deepEqual(await p.locator('#standings tbody td:first-child').allTextContents(),['Red','Red','Blue','Blue']);
    assert(await p.locator('#winner').evaluate(el=>el.offsetHeight<=parseFloat(getComputedStyle(el).lineHeight)+1));
    await p.screenshot({path:'pack-team-score.png'});await p.setViewportSize({width:1280,height:720});
    await p.locator('#next-stage').click();await p.locator('[data-vote=signal]').click();
    await p.waitForFunction(()=>fight.layout?.id==='signal' && fight.teamPartner===2 && fight.dogs.every(f=>f.stocks===3) && fight.matchFrames>2);
    await p.locator('#fight-menu').click();
    const pausedClock=await p.evaluate(()=>fight.clockFrames);await p.waitForTimeout(180);assert.equal(await p.evaluate(()=>fight.clockFrames),pausedClock);
    await p.locator('#resume').click();
    await p.evaluate(()=>{[1,3,1,1].forEach((s,i)=>fight.dogs[i].stocks=s);fight.clockFrames=2;});
    await p.locator('#result[open]').waitFor();assert.equal(await p.locator('#winner').textContent(),'Blue team wins');
    assert.match(await p.locator('#outcome').textContent(),/Time expired · 4 stocks to 2/);
    await p.locator('#again').click();await selectSlot(3);
    await p.locator('#couch-format').selectOption('0');
    await p.locator('#couch-source').selectOption('cpu');await p.locator('#couch-stocks').selectOption('3');await p.locator('#couch-start').click();await p.locator('[data-vote=foundry]').click();
    await p.waitForFunction(()=>fight.seats[3].source==='cpu'&&fight.matchFrames>10);
    await p.evaluate(()=>fight.knockouts(fight.dogs.slice(0,2)));
    await p.waitForFunction(()=>[...document.querySelectorAll('#hud .return-cue')].slice(0,2).every(el=>el.textContent==='Move / jump'));
    assert(await p.evaluate(()=>fight.dogs[0].stockLift.x!==fight.dogs[1].stockLift.x));
    await p.keyboard.press(layout[1].jump);await p.waitForFunction(()=>document.querySelectorAll('#hud .return-cue')[1].textContent==='Protected');
    assert(await p.evaluate(()=>!!fight.dogs[0].stockLift));
    await p.keyboard.press(layout[0].down);await p.waitForFunction(()=>document.querySelector('#hud .return-cue').textContent==='Protected');
    await p.evaluate(()=>{[1,3,1,3].forEach((s,i)=>fight.dogs[i].stocks=s);fight.clockFrames=2;});
    await p.waitForFunction(()=>document.querySelector('#call').textContent==='Sudden Death');
    assert(await p.locator('#match-clock').isHidden());
    assert.deepEqual(await p.evaluate(()=>fight.dogs.filter(f=>!f.absent).map(f=>[f.index,f.damage])),[[1,300],[3,300]]);
    await p.setViewportSize({width:390,height:844});await p.screenshot({path:'pack-clock-tiebreak.png'});
    await p.waitForFunction(()=>fight.suddenDeath.frames>24);
    await p.evaluate(()=>Object.assign(fight.dogs[3],{x:fight.blastBounds().right+100,ground:-1}));
    await p.locator('#result[open]').waitFor();assert.match(await p.locator('#outcome').textContent(),/Sudden Death/);
    assert.deepEqual(await p.locator('#standings tbody td:first-child').allTextContents(),['1','2','T3','T3']);
    await p.setViewportSize({width:1280,height:720});
    await p.locator('#again').click();
    for(let i=0;i<4;i++){
      await selectSlot(i);await p.locator('[data-dog=pip]').click();
    }
    // Compare pixels with independently rendered idle poses at the same scale.
    const sameCoat=(canvas,{coat,scale})=>{
      const expected=document.createElement('canvas');expected.width=canvas.width;expected.height=canvas.height;
      DogArt.draw(expected.getContext('2d'),'pip',canvas.width*.5,canvas.height*.93,{coat,scale,face:1,pose:'idle',time:0});
      return canvas.toDataURL()===expected.toDataURL();
    };
    for(let i=0;i<4;i++)assert(await p.locator('#couch-slots canvas').nth(i).evaluate(sameCoat,{coat:i,scale:.77}));
    assert.match(await p.locator('#breed').innerText(),/Bluebell/i);
    assert(await p.locator('#hero').evaluate(sameCoat,{coat:3,scale:2.05}));
    assert(await p.locator('[data-dog=pip] img').evaluate(img=>img.src===DogArt.portrait('pip',3)));
    await p.locator('#couch-stocks').selectOption('1');await p.locator('#couch-start').click();await p.locator('[data-vote=signal]').click();
    await p.waitForFunction(()=>fight.seats.every(s=>s.dog==='pip') && fight.matchFrames>5);
    for(const width of [320,390,844,1280]){
      await p.setViewportSize({width,height:width<500?844:width===844?390:720});
      assert(await p.locator('#hud>div').evaluateAll(tiles=>tiles.every((el,i)=>{
        const score=el.querySelector('strong'),img=el.querySelector('img'),box=el.getBoundingClientRect();
        return img.src===DogArt.portrait('pip',i) && el.querySelector('.fighter-mug span').textContent==='P'+(i+1)
          && score.scrollWidth<=score.clientWidth+1 && box.left>=0 && box.right<=innerWidth;
      })));
      if(width===390){
        const cdp=await p.context().newCDPSession(p);
        try{
          await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
          await p.evaluate(()=>{window.mirrorTiming=[];});
          await p.waitForFunction(()=>mirrorTiming.length>=108,null,{polling:100});
          const times=await p.evaluate(()=>{
            const rows=mirrorTiming.slice(12,108);window.mirrorTiming=null;
            const p95=a=>Number(a.sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1].toFixed(1));
            return {frames:rows.length,p95Work:p95(rows.map(r=>r.work)),p95Interval:p95(rows.slice(1).map((r,i)=>r.stamp-rows[i].stamp))};
          });
          console.log('::notice title=Four player mirror match::Hosted Linux Chrome, 390x844, 4x CPU, Wide camera on Signal Crossing. '+JSON.stringify(times));
        }finally{await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});await cdp.detach();}
        await p.screenshot({path:'pack-mirror-phone.png'});
      }
    }
    await p.evaluate(()=>fight.knockouts(fight.dogs.slice(0,3)));
    await p.locator('#result[open]').waitFor();
    const standingsCoats=[3,0,1,2];
    for(const [r,coat] of standingsCoats.entries())assert(await p.locator('#standings canvas').nth(r).evaluate(sameCoat,{coat,scale:.48}));
    await p.locator('#next-stage').click();await p.locator('[data-vote=wharf]').click();
    await p.waitForFunction(()=>fight.layout?.id==='wharf' && fight.matchFrames>5);
    assert.equal(await p.locator('#stage-title').innerText(),'Saltwind Wharf');
    await p.screenshot({path:'pack-wharf-fight.png'});
    await p.goto(root+'pack.html?solo&stage=wharf');assert.equal(await p.locator('#solo-stage').inputValue(),'wharf');
    await p.locator('#spar').click();assert.equal(await p.locator('#stage-title').innerText(),'Saltwind Wharf');
    await p.evaluate(()=>localStorage.setItem('dog-fight-3.lantern-shift.v1','2'));
    await p.goto(root+'pack.html?story');
    await p.locator('#take-call').waitFor();
    assert.equal(await p.locator('#act').textContent(),'The dawn bell');
    assert.equal(await p.locator('#dog-name').textContent(),'Noodle');
    await p.evaluate(()=>{
      const frame=DogPack.PackBattle.prototype.frame;
      DogPack.PackBattle.prototype.frame=function(v){window.storyFight=this;return frame.call(this,v);};
    });
    await p.locator('#take-call').click();await p.locator('#film[open]').waitFor();
    assert.equal(await p.locator('#speaker').textContent(),'Noodle');
    await p.screenshot({path:'pack-dawn-bell.png'});await p.locator('#roll').click();
    await p.waitForFunction(()=>window.storyFight?.matchFrames>1);
    assert.deepEqual(await p.evaluate(()=>storyFight.dogs.map(f=>[f.skin,f.stocks])),[['noodle',3],['fern',3],['clover',3],['otis',3]]);
    await p.evaluate(()=>{const f=storyFight.dogs[0];f.stocks=1;storyFight.knockouts([f]);});
    await p.locator('#result[open]').waitFor();assert.equal(await p.locator('#winner').textContent(),'Out of stocks');
    await p.locator('#rematch').click();await p.waitForFunction(()=>storyFight.dogs[0].stocks===3);
    await p.evaluate(()=>{const rivals=storyFight.dogs.slice(1);for(const f of rivals)f.stocks=1;storyFight.knockouts(rivals);});
    await p.locator('#result[open]').waitFor();await p.locator('#again').click();
    await p.reload();await p.locator('#story-act').waitFor();assert.equal(await p.locator('#act').textContent(),'First Boat Home');
    assert.equal(await p.locator('#story-act option').count(),4);
    assert.equal(await p.locator('#dog-name').textContent(),'Pip');
    await p.evaluate(()=>{
      const frame=DogPack.PackBattle.prototype.frame;
      DogPack.PackBattle.prototype.frame=function(...args){window.storyFight=this;return frame.apply(this,args);};
    });
    await p.setViewportSize({width:2560,height:1080});await p.emulateMedia({reducedMotion:'no-preference'});
    await p.locator('#take-call').click();await p.locator('#film[open]').waitFor();
    const first=await p.locator('#reel').evaluate(c=>c.toDataURL());
    await p.waitForFunction(old=>document.querySelector('#reel').toDataURL()!==old,first);
    await p.emulateMedia({reducedMotion:'reduce'});await p.screenshot({path:'pack-wharf-intro.png'});
    await p.keyboard.press('Escape');assert(await p.locator('#take-call').evaluate(b=>document.activeElement===b));
    await p.locator('#take-call').click();await p.locator('#roll').click();
    await p.waitForFunction(()=>window.storyFight?.matchFrames>1);
    assert.deepEqual(await p.evaluate(()=>storyFight.dogs.map(f=>[f.skin,f.stocks,storyFight.team(f)])),[
      ['pip',3,'Red'],['fern',3,'Red'],['brisket',3,'Blue'],['clover',3,'Blue']
    ]);
    const eliminate=indices=>p.evaluate(ids=>{
      const dogs=ids.map(i=>storyFight.dogs[i]);dogs.forEach(f=>f.stocks=1);storyFight.knockouts(dogs);
    },indices);
    const controls=await p.evaluate(()=>FightControls.load(null).keyboard[0]);
    await eliminate([0]);await p.waitForFunction(()=>storyFight.dogs[0].shareArmed);
    await p.keyboard.down(controls.attack);await p.keyboard.down(controls.special);
    try{await p.waitForFunction(()=>!storyFight.dogs[0].absent && storyFight.dogs[1].stocks===2);}
    finally{await p.keyboard.up(controls.special);await p.keyboard.up(controls.attack);}
    await eliminate([0,1]);await p.locator('#result[open]').waitFor();
    assert.equal(await p.evaluate(()=>localStorage.getItem('dog-fight-3.lantern-shift.v1')),'3');
    await p.locator('#rematch').click();await p.waitForFunction(()=>storyFight.dogs[0].stocks===3);
    await eliminate([0]);await p.waitForFunction(()=>storyFight.dogs[0].shareArmed);
    await eliminate([2,3]);await p.locator('#film[open]').waitFor();
    assert.equal(await p.locator('#speaker').innerText(),'Otis');assert(!(await p.locator('#result').isVisible()));
    assert.equal(await p.evaluate(()=>localStorage.getItem('dog-fight-3.lantern-shift.v1')),'4');
    await p.setViewportSize({width:390,height:844});await p.screenshot({path:'pack-wharf-ending.png'});
    await p.setViewportSize({width:844,height:390});await p.screenshot({path:'pack-wharf-ending-landscape.png'});
    await p.locator('#roll').click();await p.locator('#result[open]').waitFor();
    assert.match(await p.locator('#winner').innerText(),/red team wins/i);await p.locator('#again').click();
    assert.equal(await p.locator('#room-title').innerText(),'Shift complete');
    await p.locator('#story-act').selectOption('0');await p.locator('#take-call').click();await p.locator('#roll').click();
    await p.waitForFunction(()=>storyFight.layout?.id==='viaduct' && storyFight.matchFrames>1);
    await eliminate([1]);await p.locator('#result[open]').waitFor();
    assert.equal(await p.evaluate(()=>localStorage.getItem('dog-fight-3.lantern-shift.v1')),'4');
    // Clear a partial run in a second tab while the final call is underway.
    const second=await context.newPage();
    try{
      await second.goto(root+'help.html#saves');
      await second.evaluate(()=>localStorage.setItem('dog-fight-3.lantern-shift.v1','3'));
      await second.reload();
      await p.goto(root+'pack.html?story');
      await p.evaluate(()=>{
        const frame=DogPack.PackBattle.prototype.frame;
        DogPack.PackBattle.prototype.frame=function(...args){window.storyFight=this;return frame.apply(this,args);};
      });
      await p.locator('#take-call').click();await p.locator('#roll').click();
      await p.waitForFunction(()=>window.storyFight?.matchFrames>1);
      await second.getByRole('button',{name:'Clear Lantern Shift',exact:true}).click();
      await second.locator('#apply').click();
      await second.waitForFunction(()=>localStorage.getItem('dog-fight-3.lantern-shift.v1')===null);
      await eliminate([2,3]);await p.locator('#film[open]').waitFor();await p.locator('#roll').click();
      await p.locator('#record-warning').waitFor();
      assert.match(await p.locator('#record-warning').textContent(),/another tab/);
      assert.equal(await p.evaluate(()=>localStorage.getItem('dog-fight-3.lantern-shift.v1')),null);
      await p.locator('#again').click();await p.locator('#take-call').waitFor();
      assert.equal(await p.locator('#room-title').textContent(),'Call 1 of 4');
    }finally{await second.close();}
    for(const previous of ['3',null]){
      const key='dog-fight-3.lantern-shift.v1';
      const savedAt=await p.evaluate(({key,previous})=>{
        if(previous)localStorage.setItem(key,previous);else localStorage.removeItem(key);
        return localStorage.getItem(key+'.time');
      },{key,previous});
      await p.goto(root+'index.html#adventure');
      const shift=p.locator('.route-actions a[href*="pack.html"]');
      await shift.locator('span').waitFor();
      assert.equal(await shift.locator('span').textContent(),previous?'Optional · 3/4 · Pip':'Optional · 0/4 · Fern');
      await p.goto(root+'pack.html?story=wharf'+(previous?'&opening=catch':''));
      assert.equal(await p.locator('#home').getAttribute('href'),'./index.html#training/practice');
      await p.locator('#take-call').click();await p.locator('#roll').click();
      await p.evaluate(()=>{
        const frame=DogPack.PackBattle.prototype.frame;
        DogPack.PackBattle.prototype.frame=function(...args){window.storyFight=this;return frame.apply(this,args);};
      });
      await p.waitForFunction(()=>window.storyFight?.layout?.id==='wharf');await eliminate([2,3]);
      await p.locator('#film[open]').waitFor();await p.keyboard.press('Escape');await p.locator('#result[open]').waitFor();
      assert.match(await p.locator('#outcome').textContent(),/progress unchanged/);
      assert.deepEqual(await p.evaluate(key=>[localStorage.getItem(key),localStorage.getItem(key+'.time')],key),[previous,savedAt]);
    }
    await p.goto(root+'pack.html?story');assert.equal(await p.locator('#act').innerText(),'The missing lantern');
    await p.setViewportSize({width:1280,height:720});
    await p.goto(root+'index.html#training/practice');
    await p.locator('#practice-query').fill('Lantern return');await p.locator('[data-exercise=ledge-lantern]').click();
    await p.locator('[data-dog=pip]').click();await p.locator('#ledge-start').click();
    await p.locator('#group-radar').waitFor();assert.match(await p.locator('#group-radar').getAttribute('aria-label'),/P1 .* near the left boundary/);
    await p.screenshot({path:'pack-lantern-return.png'});
    await p.locator('#result[open]').waitFor();assert.equal(await p.locator('#winner').textContent(),'Missed the bridge');
    assert(await p.locator('#group-radar').isHidden());
    await p.locator('#again').click();await p.locator('#ledge-roof').selectOption('1');await p.locator('#ledge-start').click();
    await p.locator('#group-radar').waitFor();assert.match(await p.locator('#group-radar').getAttribute('aria-label'),/P1 .* near the right boundary/);
    await p.goto(root+'index.html#training/practice');
    await p.locator('#practice-query').fill('Beat the bell');await p.locator('[data-exercise=clock-bell]').click();
    await p.locator('[data-dog=pip]').click();await p.locator('#ledge-role').focus();
    const changeRole=async button=>{
      await p.evaluate(b=>Object.assign(window.pads[0].buttons[b],{value:1,pressed:true}),button);
      await p.waitForFunction(()=>document.querySelector('#ledge-role').value==='hold');
      await p.evaluate(b=>Object.assign(window.pads[0].buttons[b],{value:0,pressed:false}),button);
    };
    await changeRole(15);assert.match(await p.locator('#ledge-brief').innerText(),/You have two stocks/);
    await p.locator('#ledge-role').selectOption('chase');
    await p.locator('#ledge-start').click();
    await p.waitForFunction(()=>document.querySelector('#match-clock').textContent==='0:09');
    await p.keyboard.press('Escape');await p.locator('#retry-drill').waitFor();
    const frozenTime=await p.locator('#match-clock').innerText();
    await p.waitForTimeout(1100);assert.equal(await p.locator('#match-clock').innerText(),frozenTime);
    await p.locator('#retry-drill').click();await p.waitForFunction(()=>document.querySelector('#match-clock').textContent==='0:10');
    await p.keyboard.press('Escape');const countdown=await p.locator('#call').innerText();
    await p.waitForTimeout(500);assert.equal(await p.locator('#call').innerText(),countdown);
    await p.keyboard.press('Escape');
    assert.deepEqual(await p.locator('#hud .stock-count').allInnerTexts(),['1♥','2♥','1♥','1♥']);
    await p.locator('#result[open]').waitFor({timeout:22000});assert.match(await p.locator('#outcome').innerText(),/Time expired/);
    assert.equal(await p.locator('#standings tbody tr').count(),4);await p.locator('#rematch').click();
    await p.waitForFunction(()=>document.querySelector('#match-clock').textContent==='0:10');
    await p.locator('#fight-menu').click();await p.locator('#exit').click();await p.locator('#ledge-role').selectOption('hold');await p.locator('#ledge-start').click();
    await p.waitForFunction(()=>document.querySelector('#match-clock').textContent==='0:09');
    assert.deepEqual(await p.locator('#hud .stock-count').allInnerTexts(),['2♥','1♥','1♥','1♥']);
    await p.screenshot({path:'pack-beat-the-bell.png'});
    await p.goto(root+'index.html#training/practice');
    await p.locator('#practice-query').fill('Foundry');
    await p.locator('[data-exercise=trump-foundry]').click();
    await p.locator('#ledge-setup').waitFor();await p.locator('[data-dog=pip]').click();
    await p.locator('#ledge-start').click();
    const keys=await p.evaluate(()=>FightControls.load(null).keyboard[0]);
    await p.waitForFunction(()=>document.querySelector('#ledge-cue').textContent.includes('cage toward the marked ledge'));
    await p.keyboard.down(keys.down);
    try{await p.locator('#result[open]').waitFor();}finally{await p.keyboard.up(keys.down);}
    assert.equal(await p.locator('#winner').innerText(),'Missed the roof');
    await p.locator('#rematch').click();
    await p.keyboard.down(keys.left);
    try{
      await p.waitForFunction(()=>document.querySelector('#ledge-cue').textContent.includes('past the guard'));
      await p.keyboard.down(keys.jump);
      await p.locator('#result[open]').waitFor();
    }finally{await p.keyboard.up(keys.jump);await p.keyboard.up(keys.left);}
    assert.equal(await p.locator('#winner').innerText(),'Back onstage');
    assert.match(await p.locator('#outcome').innerText(),/Landed in/);
    await p.locator('#again').click();await p.locator('#ledge-role').selectOption('escape');await p.locator('#ledge-roof').selectOption('1');
    await p.locator('#ledge-start').click();await p.locator('#ledge-cue').waitFor();
    assert.equal(await p.locator('#stage-title').innerText(),'Recover after a bump');
    await p.screenshot({path:'pack-foundry-practice.png'});
    await p.locator('#fight-menu').click();await p.locator('#exit').click();assert(await p.locator('#ledge-start').isVisible());
    await p.locator('#home').click();await p.locator('#practice-query').fill('Hold the cage');
    await p.locator('[data-exercise=edge-cage]').click();assert.equal(await p.locator('#ledge-role').inputValue(),'cage');
    await p.locator('[data-dog=pip]').click();
    await p.evaluate(()=>{
      const proto=DogPack.FoundryCage.prototype,step=proto.step;
      proto.step=function(w,i){
        window.cageTrial=this;const result=step.call(this,w,i);
        if(this.blocked)this.testBlockFrame??=this.frames;
        window.cageRoofAttack=!!w.dogs[1].attack;return result;
      };
    });
    await p.locator('#ledge-start').click();await p.locator('#result[open]').waitFor();
    assert.equal(await p.locator('#winner').innerText(),'Brisket got through');
    assert.equal(await p.locator('#hud b').nth(1).innerText(),'Brisket');
    await p.locator('#rematch').click();await p.keyboard.down(keys.up);
    try{
      await p.waitForFunction(()=>cageTrial.frames>=28 && cageTrial.frames<40);
      await p.keyboard.press(keys.attack);
      await p.locator('#result[open]').waitFor();
    }finally{await p.keyboard.up(keys.up);}
    assert.equal(await p.locator('#winner').innerText(),'Drop intercepted');
    await p.locator('#again').click();await p.locator('#ledge-roof').selectOption('1');
    await p.locator('#ledge-start').click();
    await p.waitForFunction(()=>cageRoofAttack && !cageTrial.result);await p.keyboard.down(keys.shield);
    try{await p.waitForFunction(()=>cageTrial.blocked);}finally{await p.keyboard.up(keys.shield);}
    await p.waitForFunction(()=>cageTrial.frames>=cageTrial.testBlockFrame+14);await p.keyboard.press(keys.attack);
    await p.locator('#result[open]').waitFor();
    assert.equal(await p.locator('#winner').innerText(),'Shield counter');await p.screenshot({path:'pack-cage-counter.png'});
    await p.locator('#again').click();
    await p.locator('#home').click();await p.locator('#practice-query').fill('Find the open roof');
    await p.locator('[data-exercise=ledge-cageExit]').click();await p.locator('[data-dog=otis]').click();
    assert.equal(await p.locator('#roof-label').textContent(),'Guarded roof');
    await p.locator('#ledge-roof').selectOption('0');await p.locator('#ledge-start').click();
    for(const [i,key] of [keys.left,keys.right,keys.left].entries()){
      await p.waitForFunction(()=>document.querySelector('#ledge-cue').textContent==='Jump toward the open roof');
      if(i===1)await p.screenshot({path:'pack-foundry-open-roof.png'});
      await p.keyboard.down(key);await p.keyboard.down(keys.jump);
      try{await p.locator('#result[open]').waitFor();}finally{await p.keyboard.up(keys.jump);await p.keyboard.up(key);}
      assert.equal(await p.locator('#winner').textContent(),i===0?'Brisket covered that roof':'Back in the fight');
      if(i>0)assert.equal(await p.locator('#rematch').textContent(),'Swap roofs');
      if(i<2)await p.locator('#rematch').click();
    }
    await p.locator('#again').click();
    await p.locator('#home').click();await p.locator('#practice-query').fill('Cover both sides');
    await p.locator('[data-exercise=shield-crossfire]').click();await p.locator('[data-dog=noodle]').click();
    await p.locator('#ledge-start').click();await p.locator('#result[open]').waitFor();
    assert.equal(await p.locator('#winner').innerText(),'Caught between them');
    assert.match(await p.locator('#outcome').innerText(),/Air Ram controlled the launch/);
    await p.locator('#rematch').click();await p.keyboard.down(keys.shield);
    try{
      await p.waitForFunction(()=>document.querySelector('#ledge-cue').textContent==='Both blocked.');
      await p.screenshot({path:'pack-crossfire-guard.png'});
      await p.locator('#result[open]').waitFor();
    }finally{await p.keyboard.up(keys.shield);}
    assert.equal(await p.locator('#winner').innerText(),'Both sides covered');
    await p.evaluate(key=>{
      const prototype=DogPack.CrossfireDrill.prototype,step=prototype.step;
      prototype.step=function(w,input){
        const result=step.call(this,w,input);
        if(this.frames===48)document.dispatchEvent(new KeyboardEvent('keyup',{code:key,bubbles:true}));
        return result;
      };
    },keys.shield);
    await p.locator('#rematch').click();await p.keyboard.down(keys.shield);
    try{await p.locator('#result[open]').waitFor();}finally{await p.keyboard.up(keys.shield);}
    assert.equal(await p.locator('#winner').innerText(),'Double parry');await p.locator('#again').click();
    await p.locator('#home').click();await p.locator('#practice-query').fill('double grab');
    await p.locator('[data-exercise=combo-pairs]').click();await p.locator('[data-dog=pip]').click();
    await p.locator('#ledge-start').click();await p.waitForFunction(()=>document.querySelector('#call').textContent==='');
    await p.keyboard.press(keys.grab);
    await p.waitForFunction(()=>document.querySelector('#ledge-cue').textContent.includes('pummel'));
    await p.keyboard.press(keys.attack);
    await p.waitForFunction(()=>document.querySelector('#ledge-cue').textContent.includes('direction'));
    await p.keyboard.down(keys.up);try{await p.locator('#result[open]').waitFor();}finally{await p.keyboard.up(keys.up);}
    assert.equal(await p.locator('#winner').innerText(),'Two clean throws');
    assert.match(await p.locator('#outcome').innerText(),/up throw/);
    await p.locator('#rematch').click();assert(await p.locator('#result').isHidden());
    await p.locator('#fight-menu').click();await p.locator('#exit').click();await p.locator('#ledge-role').selectOption('rescue');
    await p.locator('#ledge-start').click();await p.locator('#result[open]').waitFor();
    assert.equal(await p.locator('#winner').innerText(),'Throw got through');
    await p.evaluate(()=>{
      const proto=DogPack.ViaductRescue.prototype,previous=proto.step;
      proto.step=function(world,input){window.rescueGap=world.dogs[1].x-world.dogs[0].x;return previous.call(this,world,input);};
    });
    await p.locator('#rematch').click();await p.keyboard.down(keys.right);
    try{await p.waitForFunction(()=>window.rescueGap<105);await p.keyboard.press(keys.attack);await p.locator('#result[open]').waitFor();}
    finally{await p.keyboard.up(keys.right);}
    assert.equal(await p.locator('#winner').innerText(),'Partner freed');
    await p.locator('#again').click();await p.locator('#home').click();
    await p.locator('#practice-query').fill('guard the crossing');
    await p.locator('[data-exercise=edge-crossing]').click();
    assert.equal(new URL(p.url()).searchParams.get('ledge'),'crossing');
    await p.clock.install({time:new Date('2030-01-01Z')});
    await p.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    assert.equal(await p.locator('#ledge-role').inputValue(),'crossing');
    await p.locator('[data-dog=pip]').click();await p.locator('#ledge-roof').selectOption('1');
    await p.locator('#ledge-start').click();await p.clock.runFor(2500);
    assert.equal(await p.locator('#winner').innerText(),'Pip landed');
    await p.locator('#rematch').click();await p.clock.runFor(1630);
    await p.keyboard.down(keys.jump);await p.clock.runFor(150);await p.keyboard.press(keys.attack);
    await p.clock.runFor(110);await p.keyboard.up(keys.jump);await p.clock.runFor(600);
    assert.equal(await p.locator('#winner').innerText(),'Crossing stopped');
    await p.locator('#again').click();await p.locator('#home').click();
    await p.locator('#practice-query').fill('noodle knot poke');
    await p.locator('[data-exercise=poke-intercept]').click();await p.locator('#ledge-start').waitFor();
    assert.equal(await p.locator('#dog-name').innerText(),'Noodle');
    await p.clock.install({time:new Date('2030-01-02Z')});
    await p.clock.pauseAt(new Date('2030-01-02T00:00:05Z'));
    await p.locator('#ledge-start').click();
    async function waitCue(text,interval=50){
      for(let i=0;i<100;i++){
        if((await p.locator('#ledge-cue').textContent()).includes(text))return;
        await p.clock.runFor(interval);
      }
      assert.fail('Expected play cue '+text);
    }
    await waitCue('Tap Right');await p.keyboard.down(keys.right);await p.keyboard.press(keys.attack);await p.keyboard.up(keys.right);
    await p.clock.runFor(700);assert.equal(await p.locator('#winner').innerText(),'At full reach');
    await p.locator('#rematch').click();await waitCue('Center your direction');await p.keyboard.press(keys.attack);
    await p.clock.runFor(700);assert.equal(await p.locator('#winner').innerText(),'Clean jab');
    await p.goto(root+'index.html#training/practice');await p.locator('#practice-query').fill('Slip Lead into Loop Lift');
    await p.locator('[data-exercise=combo-reel]').click();assert.equal(await p.locator('#dog-name').innerText(),'Noodle');
    await p.clock.install({time:new Date('2031-01-02Z')});await p.clock.pauseAt(new Date('2031-01-02T00:00:05Z'));
    await p.locator('#ledge-start').click();await p.clock.runFor(1400);await p.keyboard.press(keys.jump);
    await waitCue('Aim Right');await p.clock.runFor(450);
    await p.screenshot({path:'pack-slip-lead-guide.png'});
    await p.keyboard.down(keys.right);await p.keyboard.press(keys.attack);await p.keyboard.up(keys.right);
    await waitCue('Aim Up');await p.clock.runFor(450);
    await p.keyboard.down(keys.up);await p.keyboard.press(keys.attack);await p.keyboard.up(keys.up);
    await p.clock.runFor(900);
    assert.equal(await p.locator('#winner').innerText(),'Slip Lead into Loop Lift');
    assert.equal(await p.locator('#rematch').innerText(),'Try at full speed');
    await p.locator('#rematch').click();assert(await p.locator('#result').isHidden());
    await p.goto(root+'index.html#training/practice');await p.locator('#practice-query').fill('Defend the landing');
    await p.locator('[data-exercise=escape-reel]').click();assert.equal(await p.locator('#dog-name').innerText(),'Pip');
    await p.clock.install({time:new Date('2031-01-03Z')});await p.clock.pauseAt(new Date('2031-01-03T00:00:05Z'));
    await p.locator('#ledge-start').click();await waitCue('Hold Shield');
    const guardButton=await p.evaluate(()=>FightControls.load(null).pad[0].shield);
    await padDown(0,guardButton,true);await p.clock.runFor(900);await padDown(0,guardButton,false);
    assert.equal(await p.locator('#winner').innerText(),'Found the gap');
    await p.getByRole('button',{name:'Fight Noodle · 3 stocks'}).click();
    await p.locator('#match:visible').waitFor();
    await p.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(...args){
        if(!window.stockCast && this.mode==='solo'){
          window.stockCast={seats:this.dogs.map(f=>[f.kind,f.stocks]),moves:[]};
          const emit=this.emit;
          this.emit=(type,e)=>{if(type==='hit')stockCast.moves.push(e.moveId);emit(type,e);};
        }
        return step.apply(this,args);
      };
    });
    await p.clock.runFor(4300);
    const opening=await p.evaluate(()=>window.stockCast);
    assert.deepEqual(opening.seats,[['pip',3],['noodle',3]]);
    assert.deepEqual(opening.moves.slice(0,2),['noodleCast','noodleLoopLift']);
    // Enter both new drills from the directory and play the moves with normal keyboard bindings.
    for(const kind of ['fern','otis']){
      await p.goto(root+'index.html#training/practice');
      await p.locator('#practice-query').fill(kind==='fern'?'Hurdle Kick':'Heel Brake');
      await p.locator('[data-exercise=poke-'+kind+']').click();
      await p.clock.install({time:new Date('2031-01-01Z')});await p.clock.pauseAt(new Date('2031-01-01T00:00:05Z'));
      await p.locator('#ledge-start').click();await p.clock.runFor(1400);
      await p.keyboard.down(keys.right);await waitCue('Tap Attack now',16);await p.keyboard.press(keys.attack);
      if(kind==='fern'){
        await waitCue('Jump on contact',16);await p.keyboard.up(keys.right);await p.keyboard.down(keys.jump);
        await waitCue('Aim forward',16);await p.keyboard.up(keys.jump);await p.keyboard.down(keys.right);
        await p.keyboard.press(keys.attack);
      }
      await p.clock.runFor(1200);await p.keyboard.up(keys.right);
      assert.equal(await p.locator('#winner').innerText(),kind==='fern'?'Hurdle into Slipstream':'Both sides covered');
      await p.locator('#rematch').click();assert(await p.locator('#result').isHidden());
    }
    // Keep the actual in-game animation cels so their silhouettes can be reviewed at arcade scale.
    const strip=await p.evaluate(()=>{
      const canvas=document.createElement('canvas');canvas.width=720;canvas.height=336;
      const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle='#292838';ctx.fillRect(0,0,720,336);
      for(const [i,[dog,pose]] of [['fern','fernHurdle'],['otis','otisHeelBrake'],['otis','otisHeelStamp']].entries()){
        const samples=[];
        for(const [j,phase] of [0,.27,.54,.78].entries()){
          DogArt.draw(ctx,dog,j*180+90,i*112+105,{pose,phase,face:1,scale:1,time:0});
          samples.push(ctx.getImageData(j*180,i*112,180,112).data.join(','));
        }
        if(new Set(samples).size<3)throw Error('Missing animation poses for '+pose);
      }
      return canvas.toDataURL().split(',')[1];
    });
    require('node:fs').writeFileSync('pack-running-attack-cels.png',Buffer.from(strip,'base64'));
    // Run these through the public move guide and the normal controller/keyboard bindings.
    for(const [kind,side] of [['fern','up'],['fern','down'],['otis','up'],['otis','down']]){
      await p.goto(root+'?study='+kind+'-'+side+'#moves/'+kind+'/tilt-'+side);
      await p.clock.install({time:new Date('2030-01-03Z')});await p.clock.pauseAt(new Date('2030-01-03T00:00:05Z'));
      await p.locator('#move-play').click();await p.clock.runFor(3300);
      assert.match(await p.locator('#move-caption').innerText(),/\d+%/);
      await p.locator('#move-try').click();await p.locator('#school-coach[data-state=playing]').waitFor();
      if(kind==='fern'){
        await p.keyboard.down(side==='up'?'w':'s');await p.keyboard.down('j');await p.clock.runFor(35);
        await p.keyboard.up('j');await p.keyboard.up(side==='up'?'w':'s');
      }else{
        await p.evaluate(side=>{pads[0].axes[1]=side==='up'?-1:1;pads[0].buttons[2]={pressed:true,value:1};},side);
        await p.clock.runFor(35);await p.evaluate(()=>{pads[0].axes[1]=0;pads[0].buttons[2]={pressed:false,value:0};});
      }
      await p.clock.runFor(1200);
      assert.equal(await p.locator('#school-coach').getAttribute('data-state'),'passed',kind+' '+side+' '+await p.locator('#school-task').innerText());
      await p.locator('#school-next').click();assert(await p.locator('[data-watch-move="tilt-'+side+'"]').evaluate(b=>document.activeElement===b));
    }
    // Compare early and buffered inputs from two keyboards at the same opening bell.
    await p.goto(root+'pack.html?local');
    await p.clock.install({time:new Date('2030-01-03Z')});await p.clock.pauseAt(new Date('2030-01-03T00:00:05Z'));
    await p.evaluate(()=>{
      const frame=DogPack.PackBattle.prototype.frame;
      DogPack.PackBattle.prototype.frame=function(inputs){
        window.firstInputs??=structuredClone(inputs);
        return frame.call(this,inputs);
      };
    });
    await p.locator('#couch-start').click();await p.locator('[data-vote=picnic]').click();
    await p.clock.runFor(250);await p.keyboard.down(layout[0].attack);await p.clock.runFor(32);await p.keyboard.up(layout[0].attack);
    await p.clock.runFor(865);await p.keyboard.down(layout[1].jump);await p.clock.runFor(32);await p.keyboard.up(layout[1].jump);
    await p.clock.runFor(180);
    assert(await p.evaluate(()=>!firstInputs[0].attack && !firstInputs[0].tapped.attack && firstInputs[1].tapped.jump));
    const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    phone.on('pageerror',e=>errors.push(e.message));
    await phone.goto(root+'pack.html?local');
    await phone.locator('#couch-slots [data-slot="1"]').tap();await phone.locator('#couch-source').selectOption('cpu');
    await phone.locator('#couch-start').tap();
    const sheet=phone.locator('#stage-ballot');
    assert(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().width<=innerWidth));
    assert.equal(await sheet.locator('[data-vote]').count(),11);
    await phone.screenshot({path:'pack-couch-stages-phone.png'});
    await sheet.locator('[data-vote=canal]').tap();
    await phone.waitForFunction(()=>document.querySelector('#stage-title').textContent==='Canal Lock' && !document.querySelector('#touch').hidden);
    for(const size of [{width:320,height:700},{width:390,height:844},{width:844,height:390}]){
      await phone.setViewportSize(size);
      await phone.waitForFunction(()=>document.querySelector('#match-clock').textContent.length>0);
      const geometry=await phone.evaluate(()=>{
        const rect=id=>document.getElementById(id).getBoundingClientRect(),b=rect('fight-menu'),clock=rect('match-clock'),title=rect('stage-title');
        return {height:rect('fight-top').height,target:b.width>=44 && b.height>=44,
          clean:title.width>0 && title.right<=clock.left && clock.right<=b.left && b.right<=innerWidth,
          actions:document.querySelectorAll('#fight-top button').length};
      });
      assert(geometry.height<=52 && geometry.target && geometry.clean && geometry.actions===1,JSON.stringify(geometry));
      await phone.locator('#fight-menu').tap();await phone.locator('#resume:focus').waitFor();
      const pause=await phone.locator('#break').evaluate(el=>({width:el.clientWidth,height:el.clientHeight,contentWidth:el.scrollWidth,contentHeight:el.scrollHeight}));
      assert(pause.contentWidth<=pause.width && pause.contentHeight<=pause.height,JSON.stringify({size,pause}));
      if(size.width===390)await phone.screenshot({path:'pack-pause-phone.png'});
      await phone.locator('#resume').tap();await phone.locator('#ring:focus').waitFor();
    }
    await phone.locator('#fight-menu').tap();await phone.locator('#exit').tap();assert.equal(await phone.locator('#couch-slots [data-slot="1"] span').textContent(),'CPU');
    await phone.close();
    assert.deepEqual(errors,[]);
    console.log('Verified six regular fighters and four couch inputs, disconnect/resume, results, rematch and CPU substitution.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
