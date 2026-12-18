'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
    p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
    const key='dog-fight-3.lantern-shift.v1',saved=()=>p.evaluate(k=>localStorage.getItem(k),key);
    await p.goto('http://127.0.0.1:8080/pack.html?story');await p.locator('#take-call').waitFor();
    assert.equal(await saved(),null);
    const acts=[['Fern','viaduct',2],['Fern','foundry',2],['Noodle','signal',2],['Pip','wharf',8]];
    for(const [i,[dog,stage,seed]] of acts.entries()){
      assert.equal(await p.locator('#dog-name').textContent(),dog);
      assert.equal(await p.locator('#room-title').textContent(),'Call '+(i+1)+' of 4');
      await p.locator('#take-call').click();await p.locator('#film[open]').waitFor();
      // Fixed seed and a CPU pilot in seat one. Simulate all 60 Hz ticks in batches.
      // No stage skips, forced knockouts, save writes or changes to fighters or opponents.
      async function play(seed,start){
        await p.evaluate(seed=>{
          const random=crypto.getRandomValues.bind(crypto);
          crypto.getRandomValues=data=>{
            if(data instanceof Uint32Array&&data.length===1){
              crypto.getRandomValues=random;data[0]=seed;return data;
            }
            return random(data);
          };
          window.run=null;
          const frame=window.stepOne??=DogPack.PackBattle.prototype.frame;
          DogPack.PackBattle.prototype.frame=function(row){
            if(!window.run)window.run={stage:this.layout.id,initial:this.dogs.map(f=>f.stocks)};
            for(let n=0;n<60 && this.end===null && (this.teamPartner||!this.dogs[0].absent);n++){
              if(n)row=this.dogs.map((_,seat)=>seat?this.cpuSeat(seat):null);
              row[0]=this.cpuSeat(0);frame.call(this,row);
            }
            Object.assign(run,{ticks:this.matchFrames,losses:this.stockLosses.length,winner:this.end});
          };
        },seed);
        await p.locator(start).click();
        await p.waitForFunction(()=>window.run?.ticks>0);
        await p.waitForFunction(()=>document.querySelector('#result').open||document.querySelector('#film').open);
        return p.evaluate(()=>window.run);
      }
      let run=await play(seed,'#roll');
      if(i===1){
        // The CPU now keeps Floor Shaker on the platform. Otis wins the old opening.
        assert.equal(run.winner,1);assert.equal(run.stage,'foundry');
        assert.deepEqual(run.initial,[3,3]);assert.equal(run.losses,5);assert.equal(await saved(),'1');
        assert.equal(await p.locator('#rematch').textContent(),'Retry mission');
        console.log('Foundry loss',JSON.stringify(run));
        run=await play(6,'#rematch');
      }
      if(i===2){
        // Keep the loss at seed 2 as a permanent check on the retry path.
        assert.equal(run.winner,2);assert.equal(run.stage,'signal');
        assert.deepEqual(run.initial,[3,3,3,3]);assert.equal(await saved(),'2');
        assert.equal(await p.locator('#rematch').textContent(),'Retry mission');
        console.log('Signal loss',JSON.stringify(run));
        run=await play(11,'#rematch');
      }
      console.log('Lantern Shift',i+1,JSON.stringify(run));
      assert.equal(run.stage,stage);assert.deepEqual(run.initial,Array(i<2?2:4).fill(3));
      assert(run.losses>=(i<2?3:i===2?9:6)&&run.ticks>500);
      assert(run.winner===0||i===3&&run.winner===1);
      if(i===3){
        assert.equal(await p.locator('#speaker').textContent(),'Otis');
        await p.locator('#roll').click();
      }
      await p.locator('#result[open]').waitFor();
      assert.equal(await saved(),String(i+1));
      await p.locator('#again').click();await p.locator('#take-call').waitFor();
      await p.reload();await p.locator('#take-call').waitFor();
      assert.equal(await saved(),String(i+1));
    }
    assert.equal(await p.locator('#room-title').textContent(),'Shift complete');
    assert.equal(await p.locator('#story-act option').count(),4);
    assert.equal(await p.locator('#take-call').textContent(),'Replay mission');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
