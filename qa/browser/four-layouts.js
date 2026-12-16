'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  const p=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];p.setDefaultTimeout(9500);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  const click=s=>p.locator(s).click(),seat=i=>click('#couch-slots [data-slot="'+i+'"]');
  const select=(s,v)=>p.locator(s).selectOption(String(v));
  try{
    await p.addInitScript(()=>{
      window.pads=['Standard 0','Standard 1','Wireless Controller','Switch Pro Controller'].map((id,index)=>({
        index,id,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))
      }));
      Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
    });
    await p.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await p.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await p.goto('http://127.0.0.1:8080/pack.html?local&check');
    await p.locator('#couch-start').waitFor();
    for(const width of [320,390,640]){
      await p.setViewportSize({width,height:800});
      const results=[];
      for(const id of ['pip','noodle','fern','otis','brisket','clover']){
        await click('[data-dog='+id+']');await p.clock.runFor(70);
        results.push(await p.evaluate(id=>{
          const c=document.querySelector('#hero'),r=c.getBoundingClientRect(),frame=c.parentElement.getBoundingClientRect();
          const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          const scale=Math.min(r.width/c.width,r.height/c.height),x0=r.left+(r.width-c.width*scale)/2;
          const y0=r.top+(r.height-c.height*scale)/2;
          const text=['breed','dog-name','tip'].flatMap(key=>{
            const range=new Range();range.selectNodeContents(document.getElementById(key));
            return [...range.getClientRects()];
          });
          let pixelsCovered=0,clipped=0,visible=0;
          for(let i=3;i<pixels.length;i+=4)if(pixels[i]>128){
            const x=x0+((i>>2)%c.width)*scale,y=y0+Math.floor((i>>2)/c.width)*scale;
            visible++;
            if(text.some(t=>x>=t.left && x<t.right && y>=t.top && y<t.bottom))pixelsCovered++;
            if(x<frame.left || x>frame.right || y<frame.top || y>frame.bottom)clipped++;
          }
          return {id,visible,pixelsCovered,clipped,textFits:text.every(t=>t.top>=frame.top && t.bottom<=frame.bottom)};
        },id));
      }
      await p.locator('.hero').screenshot({path:'access-select-'+width+'.png'});
      console.log('Fighter select',width,JSON.stringify(results));
      assert(results.every(r=>r.visible && !r.pixelsCovered && !r.clipped && r.textFits),JSON.stringify(results));
    }
    await p.setViewportSize({width:1280,height:720});
    const layouts=await p.evaluate(()=>{
      const base=FightControls.load();
      return pads.map((_,i)=>{
        const name='Layout '+(i+1);
        const profile=PlayerProfiles.capture(base,0,[true,false,false,true],name);
        const buttons=['attack','jump','special','shield'];
        buttons.forEach((key,j)=>profile.pad[key]=base.pad[0][buttons[(i+j)%4]]);
        if(!PlayerProfiles.valid(profile)||!PlayerProfiles.write(localStorage,name,profile))throw Error('invalid fixture');
        return profile.pad;
      });
    });
    for(let attempt=0;attempt<2;attempt++){
      await p.reload();await p.clock.runFor(120);
      for(let i=0;i<4;i++){
        await seat(i);await select('#couch-source','pad'+i);
        if(!attempt)await select('#couch-profile',i+2);
        assert.equal(await p.locator('#couch-profile').inputValue(),String(i+2));
        await click('[data-dog=otis]');await p.locator('#couch-tag').fill('ABCDEFGHIJKLMNOP');await p.locator('#couch-tag').blur();
      }
    }
    await seat(0);await select('#couch-source','pad3');
    const order=[3,1,2,0];
    for(let i=0;i<4;i++){
      await seat(i);
      assert.equal(await p.locator('#couch-source').inputValue(),'pad'+order[i]);
      assert.equal(await p.locator('#couch-profile').inputValue(),String(i+2));
    }
    await select('#couch-format',2);
    await p.evaluate(()=>{
      const frame=DogPack.PackBattle.prototype.frame;
      DogPack.PackBattle.prototype.frame=function(inputs){
        window.bout=this;window.buttons=inputs.map(v=>[v.jump,v.attack,v.shield,v.special].map(Boolean));
        return frame.call(this,inputs);
      };
    });
    await click('#couch-start');await click('[data-vote=viaduct]');await p.clock.runFor(150);
    const set=async actions=>p.evaluate(({actions,order,layouts})=>{
      for(const [i,j] of order.entries())for(const [n,b] of pads[j].buttons.entries()){
        b.pressed=actions[i].some(key=>layouts[i][key]===n);b.value=+b.pressed;
      }
    },{actions,order,layouts});
    const expected=await p.evaluate(({order,layouts})=>order.map((n,i)=>{
      const labels=FightControls.padLegend(pads[n],'auto');
      return 'Hold '+labels[layouts[i].shield]+' + '+labels[layouts[i].special];
    }),{order,layouts});
    const cards=p.locator('#hud .return-cue');
    assert.deepEqual(await cards.allTextContents(),expected);
    const tags=await p.locator('#hud [role=group]').evaluateAll(tiles=>tiles.map(t=>[t.title,t.querySelector('.fighter-mug span').textContent,t.querySelector('img').src]));
    assert.equal(new Set(tags.map(t=>t[2])).size,4);
    for(const [i,[label,id]] of tags.entries()){
      assert.equal(id,'P'+(i+1));
      assert(label.includes('ABCDEFGHIJKLMNOP')&&label.includes(i%2?'Blue team':'Red team'),label);
    }
    for(const [width,height] of [[1280,720],[844,390],[320,568],[390,844]]){
      await p.setViewportSize({width,height});await p.clock.runFor(200);
      const fitted=await p.locator('#hud [role=group]').evaluateAll(tiles=>tiles.every(tile=>{
        const at=s=>tile.querySelector(s).getBoundingClientRect(),box=tile.getBoundingClientRect();
        const portrait=at('.fighter-mug img'),number=at('.fighter-mug span'),name=at('b');
        return portrait.width>0&&portrait.height>0&&(portrait.right<=number.left+1||portrait.bottom<=number.top+1)&&
          name.left>=box.left&&name.right<=box.right+1&&number.right<=box.right&&box.bottom<=innerHeight+1;
      }));
      assert(fitted,'Portrait and seat label must fit separately at '+width);
    }
    await p.screenshot({path:'access-pads.png'});
    await p.setViewportSize({width:1280,height:720});
    // The seat assignments above swap P1 and P4. Small stick offsets
    // should follow the assigned station and never become movement inputs.
    await p.evaluate(order=>{
      pads[order[0]].axes[0]=.13;pads[order[3]].axes[3]=-.11;
    },order);
    await p.clock.runFor(160);
    assert.deepEqual(await cards.allTextContents(),expected);
    await p.clock.runFor(520);
    assert.deepEqual(await cards.allTextContents(),['L stick → 13%',expected[1],expected[2],'R stick ↑ 11%']);
    assert(await p.evaluate(()=>bout.dogs.every(f=>!f.vx&&!f.attack)));
    await p.evaluate(()=>pads.forEach(pad=>pad.axes.fill(0)));
    await p.clock.runFor(80);
    assert.deepEqual(await cards.allTextContents(),expected);
    const actions=['jump','attack','shield','special'];
    await set(actions.map(x=>[x]));await p.clock.runFor(40);
    assert.deepEqual(await p.evaluate(()=>buttons),actions.map(x=>actions.map(y=>x===y)));
    await set(actions.map(()=>[]));await p.clock.runFor(500);
    await set(actions.map(()=>['special','shield']));await p.clock.runFor(580);
    assert.doesNotMatch(await p.locator('#stage-title').textContent(),/Button check/);
    await set(actions.map(()=>[]));await p.clock.runFor(4600);
    assert(await p.evaluate(()=>bout.dogs.length===4&&bout.dogs.every(f=>!f.damage&&f.stocks===3&&!f.attack&&!f.shield)));
    assert.deepEqual(errors,[]);
    console.log('::notice::Four emulated pads kept four distinct layouts across reload, device swap, team mirrors, button check and a fresh fight.');
  }catch(error){
    await p.screenshot({path:'access-failure.png'});throw error;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
