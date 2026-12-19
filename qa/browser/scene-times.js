'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=process.env.GITHUB_REF_NAME.startsWith('qa/scene-times/live-')
  ?'https://caleb-guyer.github.io/dog-fight-3/':'http://127.0.0.1:8080/';
const scene=process.argv[2],failures=[];
const log=data=>console.log('::notice::'+JSON.stringify(data));
function instrument(){
  const frame=requestAnimationFrame.bind(window);
  let active=null;
  window.requestAnimationFrame=fn=>frame(t=>{
    const start=performance.now();
    try{return fn(t);}finally{
      if(active)active.set(t,(active.get(t)||0)+performance.now()-start);
    }
  });
  // Record one row per display tick, including ticks with no game work.
  window.measure=(count=360)=>new Promise(resolve=>{
    active=new Map();
    frame(function next(t){
      if(!active.has(t))active.set(t,0);
      if(active.size<=count)return frame(next);
      const data=[...active.entries()];active=null;resolve(data);
    });
  });
}
async function sample(page,name){
  const data=await page.evaluate(()=>measure(915));
  const summary=values=>{
    values.sort((a,b)=>a-b);
    const at=q=>+values[Math.ceil(q*values.length)-1].toFixed(1);
    return [at(.95),at(.99),at(1)];
  };
  const dt=data.slice(1).map(([time],i)=>time-data[i][0]);
  let run=0,worst=0;
  for(const d of dt){run=d>20?run+1:0;worst=Math.max(run,worst);}
  const row={name,n:dt.length,interval:summary(dt),callbacks:summary(data.slice(0,-1).map(x=>x[1])),
    over34:dt.filter(v=>v>34).length,streakOver20:worst};
  if(name==='knockouts'){
    const event=await page.evaluate(()=>window.burst);
    const i=data.findLastIndex(([t])=>t<=event);
    assert(i>3&&i<dt.length-3);
    row.burstMax=summary(dt.slice(i-3,i+4))[2];
  }
  row.hitches=data.flatMap(([time,cost],n)=>cost>8?[[n,Math.round(cost)]]:[]);log(row);
}
async function replay(p){
  await p.goto(root+'#records/study');
  await p.locator('#film-defense [data-study]').waitFor();
  const seek=p.locator('#clip-seek'),stepped=Number(await seek.inputValue())+1;
  await p.locator('#film-step').tap();
  const rotations=[];
  for(const [width,height] of [[390,844],[844,390],[1280,720],[320,568],[844,390]]){
    await p.setViewportSize({width,height});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))));
    const state=await p.evaluate(()=>{
      const c=document.querySelector('#clip-arena'),d=document.querySelector('#dialog-body');
      return [innerWidth,innerHeight,Number(document.querySelector('#clip-seek').value),
        +(c.width/c.height/(c.clientWidth/c.clientHeight)).toFixed(3),d.scrollWidth-d.clientWidth];
    });
    rotations.push(state);
  }
  const clock=p.locator('#dialog .clip-status output'),clockText=await clock.textContent();
  const hidden=await p.locator('#dispatch-story #film-time').textContent();
  log({rotations,clockText,hidden});
  if(rotations.some(([, ,f,r,overflow])=>f!==stepped||Math.abs(r-1)>.02||overflow>1))failures.push('Paused replay dimensions or timeline');
  if(!clockText.endsWith('Frame '+stepped)||hidden)failures.push('Replay clock');
  await p.locator('#film-play').tap();
  await sample(p,'replay');
  await p.locator('#film-play').tap();
  const paused=Number(await seek.inputValue());
  assert(paused>280);
  await p.locator('#film-rewind').tap();
  assert.equal(+await seek.inputValue(),Math.max(0,paused-300));
  await p.locator('#film-forward').tap();
  assert.equal(+await seek.inputValue(),Math.max(300,paused));
  await seek.press('End');
  assert.equal(await seek.inputValue(),await seek.getAttribute('max'));
  assert.equal(await p.locator('#film-play').textContent(),'Watch again');
  if(!(await clock.textContent()).endsWith('Frame '+await seek.inputValue()))failures.push('Last frame');
}
async function story(p){
  await p.goto(root+'#adventure');
  await p.locator('#dispatch-start').tap();
  await p.waitForFunction(()=>!!window.DispatchFilms?.opening&&!document.querySelector('#film-pause').disabled);
  await p.evaluate(()=>{
    const proto=window.DispatchFilm.prototype;
    const slow=window.hitches=[];
    for(const method of ['paint','tick']){
      const orig=proto[method];
      proto[method]=function(...args){
        const now=performance.now();
        if(!this.score.logged){
          this.score.logged=true;
          const cue=this.score.cue;
          this.score.cue=function(...args){
            const a=performance.now();
            const result=cue.apply(this,args);
            if(performance.now()-a>4)slow.push([args[0],Math.round(performance.now()-a)]);
            return result;
          };
        }
        const result=orig.apply(this,args);
        const elapsed=performance.now()-now;
        if(elapsed>=8)slow.push([method,Math.round(this.time*1000),Math.round(elapsed)]);
        return result;
      };
    }
    for(const fn of ['createBuffer','createBufferSource','createOscillator','createGain']){
      const orig=AudioContext.prototype[fn];
      AudioContext.prototype[fn]=function(...args){
        const now=performance.now();
        const out=orig.apply(this,args);
        if(performance.now()-now>4)slow.push([fn,Math.round(performance.now()-now)]);
        return out;
      };
    }
  });
  const timer=p.locator('#dispatch-story #film-time'),start=await timer.textContent();
  await sample(p,'opening');
  const end=await timer.textContent();log({start,end,hitches:await p.evaluate(()=>window.hitches)});
  assert(end&&start!==end);
  return;
  await p.evaluate(require('./clean-adventure.js').player);
  await sample(p,'mission');
  const state=await p.evaluate(()=>routeState());
  log(state);assert.equal(state.hero,'pip');assert(state.tick>280);
}
async function knockouts(p){
  await p.goto(root+'pack.html?local');
  const tap=sel=>p.locator(sel).tap();
  await p.locator('#couch-start').waitFor();
  await p.evaluate(()=>{
    const proto=DogPack.PackBattle.prototype,sim=proto.frame;
    proto.frame=function(inputs){
      if(this.end==null&&this.seats.length===4){
        window.battle=this;
        if(window.trigger&&!--window.trigger){
          window.burst=performance.now();
          this.knockouts(this.dogs.slice());
        }
        if(inputs[0]?.attack)window.attacked=true;
      }
      return sim.call(this,inputs);
    };
  });
  for(let i=1;i<4;i++){
    await tap('#couch-slots [data-slot="'+i+'"]');
    await p.locator('#couch-source').selectOption('cpu');
    await tap('[data-dog='+['pip','fern','otis','clover'][i]+']');
  }
  await p.locator('#couch-stocks').selectOption('3');
  await tap('#couch-start');await tap('[data-vote=signal]');
  await p.waitForFunction(()=>window.battle?.matchFrames>10);
  await p.evaluate(()=>window.trigger=65);
  await sample(p,'knockouts');
  await p.keyboard.down('KeyJ');
  await p.waitForFunction(()=>window.attacked,null,{timeout:2500});
  await p.keyboard.up('KeyJ');
  const state=await p.evaluate(()=>({losses:battle.stockLosses.map(l=>l.frame),stocks:battle.dogs.map(f=>f.stocks),
    inPlay:battle.dogs.every(f=>!f.absent&&f.respawning<=0),frame:battle.matchFrames}));
  log(state);assert.equal(state.losses.length,4);assert.equal(new Set(state.losses).size,1);assert(state.inPlay);
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    log({root,scene,browser:browser.version(),cpu:4,units:'p95/p99/max ms'});
    for(let i=1;i<=3;i++){
      const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
      p.setDefaultTimeout(15000);
      p.on('pageerror',e=>{failures.push(e.message);console.error(e.stack);});
      const cdp=await p.context().newCDPSession(p);
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      await p.addInitScript(instrument);
      await ({story,replay,knockouts})[scene](p);
      await p.close();
    }
    assert.deepEqual(failures,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
