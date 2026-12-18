'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {writeFileSync}=require('node:fs');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:8080/pack.html?local&pairs');
    await page.locator('#couch-start').waitFor();
    await page.exposeFunction('saveFrame',(name,data)=>{
      assert.match(name,/^[a-z0-9-]+$/);
      writeFileSync('access-'+name+'.png',Buffer.from(data.split(',')[1],'base64'));
    });
    const stats=await page.evaluate(async()=>{
      function sheet(w,h){
        const c=document.createElement('canvas');c.width=w;c.height=h;
        const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;return ctx;
      }
      const labels=['P1','P2','P3','P4'],numbers=[1,2,3,4];
      const seats=['fern','otis','noodle','clover'].map((dog,slot)=>({dog,slot,name:'Railway Champion',source:'pad'+slot}));
      const cast=Object.keys(DogPack.roster);
      const {PackBattle,scene,teamColors,radarMarkers}=DogPack;
      const ctx=sheet(1280,720),w=ctx.canvas.width,h=ctx.canvas.height;
      const draw=DogFightView.drawFighter,plates=[],points=[];
      DogFightView.drawFighter=function(c,f,world,time){
        if(c===ctx){
          const m=c.getTransform();
          points[f.index]={x:m.a*f.x+m.e,y:m.d*f.y+m.f,z:m.a,head:m.d*(f.y-f.stats.height)+m.f,tx:m.e};
        }
        return draw.call(this,c,f,world,time);
      };
      const print=ctx.fillText.bind(ctx);ctx.fillText=function(label,...args){
        if(/(?:R|B) · P[1-4]/.test(label))plates.push(label);
        return print(label,...args);
      };
      const scenes=sheet(3*448,5*252),duels=sheet(2*512,3*288),stats=[];
      const blind=sheet(w,h);
      // Inspect luminance alone and approximate red/green confusion separately.
      function comparisons(row){
        const x=448,y=row*252;
        scenes.drawImage(ctx.canvas,0,y,x,252);
        scenes.filter='grayscale(1)';scenes.drawImage(ctx.canvas,x,y,x,252);scenes.filter='none';
        const frame=ctx.getImageData(0,0,w,h),d=frame.data;
        for(let i=0;i<d.length;i+=4){
          const r=d[i],g=d[i+1],b=d[i+2];
          d[i]=.625*r+.375*g;d[i+1]=.7*r+.3*g;d[i+2]=.3*g+.7*b;
        }
        blind.putImageData(frame,0,0);scenes.drawImage(blind.canvas,x*2,y,x,252);
      }
      for(const [row,id] of Object.keys(DogPack.stages).entries()){
        const world=new PackBattle(seats,id,42,3,2);
        world.matchFrames=91;
        world.openPairFights();plates.length=0;
        scene(ctx,w,h,world,1,seats,[],0,null,1,90,0,false,55);
        comparisons(row);
        if(new Set(plates).size!==4)throw Error(id+' team labels '+plates.join(','));
        if(!row)await saveFrame('teams',ctx.canvas.toDataURL());
        for(const view of ['shared','paired','wide','online']){
          const local=view==='online',fixed=view==='wide',mine=local?0:null;
          const mask=local?1:view==='shared'?0:15,key={};
          const match=new PackBattle(seats,id,42,3,2);match.openPairFights();
          const colors=match.dogs.map(f=>teamColors[match.team(f)]);
          const radar=sheet(160,88).canvas;radar.hidden=true;
          const display={radar,group:{numbers,labels,colors,mine,drawMarkers:radarMarkers,key:'Seats'}};
          const [,b,c,d]=match.dogs,from=c.x,ground=c.y,floor=d.ground,ledge=match.terrain[floor].x2,hold=d.x;
          const film=sheet(4*384,2*216),capture=[0,65,84,94,105,120,146,179];
          let split=false,changes=0,radarFrames=0,missing=0,min=Infinity,returnFrame=-1,step=0,prev=[];
          // Staged positions are controlled so the camera sees the same flight and low return in every mode.
          for(let n=0;n<180;n++){
            const t=Math.min(1,Math.max(0,(n-68)/80)),arc=t===1?0:Math.sin(t*Math.PI);
            Object.assign(c,{x:from+(b.x+72-from)*t,y:ground+(b.y-ground)*t-355*arc,
              ground:t>0&&t<1?-1:t===1?b.ground:c.ground,vx:arc?-(from-b.x-72)*.75:0,vy:-836*Math.cos(t*Math.PI)});
            Object.assign(d,{x:hold+(ledge+72-hold)*arc,y:ground+197*arc,ground:arc>0?-1:floor,vy:464*Math.cos(t*Math.PI)});
            match.matchFrames=120+n;
            scene(ctx,w,h,match,n/60,seats,[],n*1000/60,null,mask,90,mine,fixed,55,false,display,key);
            if(!radar.hidden){
              radarFrames++;
              const {x,y,width}=display.placement,height=radar.height;
              ctx.drawImage(radar,x,y,width,height);
            }
            // Screen translations can coincide mid-merge when the two panes have different scales.
            const divided=Math.abs(points[0].tx-points[2].tx)>.01 || Math.abs(points[0].z-points[2].z)>.0001;
            for(const [i,p] of points.entries()){
              if(prev[i])step=Math.max(step,Math.abs(p.z/prev[i]-1));
              prev[i]=p.z;
            }
            if(divided!==split){changes++;split=divided;}
            const visible=p=>p.x>0&&p.x<w&&p.head>=54&&p.y<=631;
            if(!visible(points[0])||!visible(points[1]))missing++;
            if(n>95 && returnFrame<0 && visible(points[2]))returnFrame=n;
            min=Math.min(min,...points.slice(0,2).map(p=>p.y-p.head));
            const k=capture.indexOf(n);
            if(k>=0)film.drawImage(ctx.canvas,k%4*384,Math.floor(k/4)*216,384,216);
          }
          stats.push({id,view,changes,missing,radarFrames,returnFrame,min:Math.round(min),step:+step.toFixed(4)});
          if(id==='garden'||id==='wharf')await saveFrame(id+'-'+view,film.canvas.toDataURL());
        }
      }
      await saveFrame('crowd',scenes.canvas.toDataURL());
      for(const [i,id] of DogPack.onlineStageIds(2).filter(id=>!DogPack.stages[id]).entries()){
        const pair=[0,1].map(k=>({...seats[k],dog:cast[(i+k)%cast.length]}));
        const world=new PackBattle(pair,id,721);world.matchFrames=125;
        scene(ctx,w,h,world,1,pair,[],0,null,3,90,null,false,55);
        duels.drawImage(ctx.canvas,i%2*512,Math.floor(i/2)*288,512,288);
      }
      await saveFrame('duels',duels.canvas.toDataURL());
      const roles=sheet(10*144,cast.length*120);
      for(const [i,dog] of cast.entries()){
        roles.fillStyle=i%2?'#30354e':'#f1e5c9';roles.fillRect(0,i*120,1440,120);
        const beats=[['idle',0],['idle',.4],['hurt',0],['hurt',.26],['hurt',.55],['hurt',.9],
          ['win',0],['win',.18],['win',.35],['win',.53]];
        for(const [j,[pose,t]] of beats.entries())
          DogArt.draw(roles,dog,j*144+72,i*120+103,{pose,time:t,phase:t,face:1});
      }
      await saveFrame('cast',roles.canvas.toDataURL());
      const poses=['idle','run','skid','launch','tumble','ledge','win','downed'];
      for(const dog of cast){
        const art=sheet(8*148,poses.length*130);
        for(const [i,pose] of poses.entries())for(let k=0;k<8;k++){
          const x=k*148,y=i*130;
          art.fillStyle=i%2?'#30354e':'#f1e5c9';art.fillRect(x,y,148,130);
          art.fillStyle=i%2?'#646982':'#baa986';art.fillRect(x,y+104,148,1);
          DogArt.draw(art,dog,x+74,y+(pose==='ledge'?46:104),{pose,phase:k/7,face:1,time:k/(pose==='tumble'?14:10)});
        }
        await saveFrame('poses-'+dog,art.canvas.toDataURL());
      }
      // Each row runs through the fighter's own animation timings.
      for(const dog of ['pip','fern','brisket','otis']){
        const actions=['spotDodge','shieldRoll','neutralAirDodge','directionalAirDodge','floorAttack','ledgeClimb','ledgeRoll','wallTechJump','fall'];
        const art=sheet(8*144,actions.length*116);
        for(const [row,pose] of actions.entries())for(let col=0;col<8;col++){
          const x=144*col,y=116*row;
          art.fillStyle=row%2?'#30354e':'#f1e5c9';art.fillRect(x,y,144,116);
          art.fillStyle=row%2?'#646982':'#baa986';art.fillRect(x,y+94,144,1);
          DogArt.draw(art,dog,x+72,y+(pose.startsWith('ledge')?61:94),
            {pose,phase:col/7,face:1,time:col/10,dodgeX:1});
        }
        await saveFrame('defense-'+dog,art.canvas.toDataURL());
      }
      return stats;
    });
    console.table(stats);
    assert.equal(stats.length,20);
    for(const row of stats){
      assert(row.min>=42 && !row.missing,JSON.stringify(row));
      if(row.view==='paired')assert(row.step<.08,JSON.stringify(row));
      assert(row.changes===(row.view==='paired'?2:0),JSON.stringify(row));
      assert(row.returnFrame>=0&&row.returnFrame<144,JSON.stringify(row));
      if(row.view==='online')assert(row.radarFrames>0);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
