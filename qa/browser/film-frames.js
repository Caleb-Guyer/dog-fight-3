'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const p=await browser.newPage();
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    for(const file of ['engine','fighters-art','dispatch-actors'])await p.addScriptTag({path:'docs/'+file+'.js'});
    for(const dir of ['previous/docs','docs']){
      for(const file of ['dispatch-covers','film-opening','film-rescue','film-boss','film-ending','film-night-mail'])
        await p.addScriptTag({path:dir+'/'+file+'.js'});
      await p.evaluate(()=>{
        window.painters??=[];
        painters.push({pen:DispatchFilmArt.PixelPen,draw:DispatchFilms});
      });
    }
    for(const [w,h] of [[320,180],[832,256],[352,790]]){
      const report=await p.evaluate(([w,h])=>{
        const view={left:(320-w)/2,top:(180-h)/2,right:(320+w)/2,bottom:(180+h)/2};
        const pair=painters.map(({pen,draw})=>{
          const c=document.createElement('canvas');c.width=w;c.height=h;
          const g=c.getContext('2d',{willReadFrequently:true});
          const brush=new pen(c);g.translate(-view.left,-view.top);
          return (film,part,t)=>{
            g.save();g.clearRect(view.left,view.top,w,h);draw[film](brush,part,t,view);g.restore();
            return new Uint32Array(g.getImageData(0,0,w,h).data.buffer);
          };
        });
        const counts={};let failures=0,first;
        function compare(key,part,t){
          const [a,b]=pair.map(fn=>fn(key,part,t));
          counts[key]=(counts[key]||0)+1;
          for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
            failures++;first??={key,part,t,x:i%w,y:Math.floor(i/w),before:a[i],after:b[i]};break;
          }
        }
        if(h>500){compare('opening',0,1);compare('opening',1,4);compare('opening',0,7);}
        for(const [key,parts] of Object.entries({opening:2,rescue:2,boss:2,ending:2,nightmail:2,firstlight:5})){
          for(let part=0;part<parts;part++)
            for(let i=0;i<192;i+=key==='opening'?1:16)compare(key,part,i/24);
        }
        return {w,h,counts,failures,first};
      },[w,h]);
      console.log('::notice::'+JSON.stringify(report));
      assert.equal(report.failures,0);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
