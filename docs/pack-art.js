(() => {
  'use strict';
  const original=window.DogArt;
  const ink='#211e32';
  const animal=original.draw;
  const scenes=new Map();
  function backdrop(stage){
    if(scenes.has(stage.name))return scenes.get(stage.name);
    const c=document.createElement('canvas');c.width=480;c.height=230;
    const ctx=c.getContext('2d'),r=(col,x,y,w,h)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h);};
    const bridge=stage.name===window.DogPack.stages.viaduct.name,signal=stage.name===window.DogPack.stages.signal.name;
    r(stage.sky,0,0,480,230);r(bridge?'#40516a':'#574056',0,88,480,30);r(bridge?'#69747c':'#885c69',0,118,480,65);
    for(let i=0;i<65;i++)r('#c5b4a0',(i*89+17)%480,(i*i*23+11)%91,1,1);
    if(!signal){r('#eed6a6',347,22,17,17);r('#eed6a6',344,25,23,11);}
    if(bridge)r(stage.sky,341,19,17,16);
    for(let i=0;i<21;i++){
      const x=i*24-7,top=110+((i*19)%25);
      r(stage.far,x,top,21,65);r(stage.far,x+3,top-3,13,3);
      for(let j=0;j<4;j++)r((i+j)%3?'#9c8c81':'#dfba86',x+4+j%2*9,top+6+Math.floor(j/2)*7,2,3);
      if(!bridge&&i%4===1){r(stage.far,x+2,top-24,6,24);r('#926b73',x-3,top-27,9,3);}
    }
    r('#282c44',0,166,480,64);
    for(let i=0;i<11;i++){let x=i*50;r(stage.far,x,151,48,4);r(stage.far,x+4,155,5,42);
      if(bridge){r('#242b3b',x+16,141,2,10);r('#ffd386',x+15,138,4,4);}
      else{r('#3d3345',x,148,8,50);r('#3d3345',x+10,143,28,5);}}
    if(bridge){
      // An older stone viaduct crosses the water behind the playable bridge.
      r('#263c50',0,174,480,56);
      for(let i=-1;i<7;i++){
        const x=i*83+12;
        r('#384b57',x,137,83,7);r('#9c927b',x,137,83,2);
        r('#384b57',x+1,143,11,38);
        for(let j=0;j<4;j++){r('#384b57',x+12+j*5,144,5,16-j*4);r('#384b57',x+79-j*5,144,5,16-j*4);}
        r('#a98b61',x+5,181,3,7);r('#647479',x+15,193+(i%3)*4,17,1);
      }
    }else if(!signal){
      // Sloped charging towers and paired smokestacks break up the furnace skyline.
      for(const [x,top] of [[53,70],[311,58]]){
        r('#493a50',x,top,10,72);r('#48364b',x+17,top+12,7,63);
        r('#ae7969',x-1,top,12,4);r('#ae7969',x+16,top+12,9,3);
        r('#604352',x-15,top+55,58,32);
        for(let i=0;i<6;i++)r('#604352',x-21+i*7,top+60-i*4,7,11+i*4);
        for(let i=0;i<3;i++)r('#efa36d',x-8+12*i,top+66,5,10);
      }
    }
    if(signal){
      r('#f3c577',295,47,25,22);r('#f9d795',291,53,33,11);
      r('#374652',0,155,480,7);
      for(const x of [47,169,304,431]){
        r(ink,x,92,4,64);r('#e6ab69',x-10,96,21,4);r('#e6ab69',x+3,100,12,4);
        r(ink,x-6,107,12,24);r('#ecc073',x-3,110,6,5);r('#a7d5a0',x-3,120,6,6);
      }
      for(let x=0;x<480;x+=23){r('#8f7d6a',x,171,12,3);r('#71685f',x-8,177,19,4);}
      r('#c2ab89',0,168,480,2);r('#a1917c',0,176,480,2);
    }
    scenes.set(stage.name,c);return c;
  }
  function cover(ctx,bg,w,h){
    const z=Math.max(w/bg.width,h/bg.height);
    ctx.drawImage(bg,(w-bg.width*z)/2,(h-bg.height*z)/2,bg.width*z,bg.height*z);
  }
  function stageTicket(canvas,stage){
    if(canvas.dataset.stage===stage.name)return;
    canvas.dataset.stage=stage.name;
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    ctx.imageSmoothingEnabled=false;
    if(!stage.length){
      const z=Math.min(w/1120,h/550),left=600-w/z/2,top=285-h/z/2;
      ctx.save();ctx.scale(z,z);ctx.translate(-left,-top);
      window.ArenaArt.draw(ctx,stage.id,0,{left,top,right:left+w/z,bottom:top+h/z},'original',window.DogFight.platforms(stage.id,0));
      ctx.restore();return;
    }
    cover(ctx,backdrop(stage),w,h);
    const z=w/stage.length;
    const terrain=stage.id==='signal'?window.DogPack.signalTerrain(1.8):stage.terrain;
    const deck=Math.round(h*.74),rise=h/455;
    for(const platform of terrain){
      const x=Math.round(platform.x1*z),y=deck-Math.round((496-platform.y)*rise);
      const width=Math.round((platform.x2-platform.x1)*z),thick=Math.max(4,Math.round(h*.055));
      if(!platform.thin){
        ctx.fillStyle=ink;
        if(stage.id==='foundry'){
          ctx.fillRect(x,y,width,h-y);ctx.fillStyle='#e99662';
          for(let j=x+8;j<x+width-7;j+=15)ctx.fillRect(j,y+thick*2,7,thick);
        }else{
          for(let j=x+6;j<x+width-5;j+=Math.round(w*.1))ctx.fillRect(j,y,thick,h-y);
        }
      }else if(stage.id==='signal'){
        ctx.fillStyle=ink;ctx.fillRect(x+width/2-2,y,4,deck-y);
      }
      ctx.fillStyle=ink;ctx.fillRect(x-1,y-1,width+2,platform.thin?thick:thick*2);
      ctx.fillStyle=stage.trim;ctx.fillRect(x,y,width,Math.max(2,Math.round(h*.016)));
      ctx.fillStyle=stage.steel;ctx.fillRect(x,y+2,width,platform.thin?2:thick);
    }
  }
  const cameras=new WeakMap();
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  function cameraFrame(world,w,h,now,localSeats=0){
    const live=world.dogs.filter(f=>!f.absent),playing=live.filter(f=>!f.stockLift && !f.respawning);
    let c=cameras.get(world);
    const ready=live.filter(f=>(localSeats&(1<<f.index)) && f.stockLift?.ready);
    if(!playing.length && !ready.length && c?.w===w && c.h===h){c.now=now;return c;}
    const tracked=playing.length?playing:ready.length?ready:live;
    const floor=world.terrain.filter(p=>!p.thin),left=Math.min(...floor.map(p=>p.x1)),right=Math.max(...floor.map(p=>p.x2));
    const xs=tracked.map(f=>clamp(f.x,left-225,right+225));
    const heads=tracked.map(f=>clamp(f.y-f.stats.height-33,-150,635)),feet=tracked.map(f=>clamp(f.y,-95,740));
    // Keep a landing visible during a group juggle, including the two sides of a gap.
    if(playing.length && playing.every(f=>f.ground<0) && floor.length){
      for(const f of playing){
        let nearest=floor[0],distance=Infinity;
        for(const p of floor){
          const dx=Math.abs(f.x-clamp(f.x,p.x1,p.x2));
          if(dx<distance){nearest=p;distance=dx;}
        }
        xs.push(clamp(f.x,nearest.x1+35,nearest.x2-35));
        feet.push(nearest.y+20);heads.push(nearest.y-24);
      }
    }
    const minX=xs.length?Math.min(...xs):left,maxX=xs.length?Math.max(...xs):right;
    const minY=heads.length?Math.min(...heads):270,maxY=feet.length?Math.max(...feet):500;
    const above=Math.min(52,h*.13),below=Math.min(85,h*.17),usableH=h-above-below;
    let viewLeft=minX,viewRight=maxX,viewTop=minY,viewBottom=maxY;
    // Ease toward a local player's ready lift. The hard screen limits still protect the ongoing fight.
    for(const f of ready){
      viewLeft=Math.min(viewLeft,f.x);viewRight=Math.max(viewRight,f.x);
      viewTop=Math.min(viewTop,f.y-f.stats.height-33);viewBottom=Math.max(viewBottom,f.y+30);
    }
    const desired=Math.min(w/Math.max(tracked.length>2?765:600,viewRight-viewLeft+230),usableH/Math.max(300,viewBottom-viewTop+110));
    const aimX=(viewLeft+viewRight)/2,aimY=(viewTop+viewBottom)/2+(below-above)/(2*desired);
    if(!c || c.w!==w || c.h!==h)c={x:aimX,y:aimY,z:desired,now,w,h};
    const dt=clamp((now-c.now)/1000,0,.1),smooth=rate=>1-Math.exp(-dt*rate);
    const chase=(pos,aim,slack)=>pos+(aim-pos-clamp(aim-pos,-slack,slack))*smooth(6);
    c.x=chase(c.x,aimX,22);c.y=chase(c.y,aimY,15);
    c.z+=(desired-c.z)*smooth(desired<c.z?10:2.1);
    // Keep the action inside the frame during a sprint or launch, even while easing back in.
    const fit=Math.min(w/Math.max(maxX-minX+80,1),usableH/Math.max(maxY-minY+24,1));
    if(playing.length){
      c.z=Math.min(c.z,fit);
      const halfW=w/(2*c.z),halfH=h/(2*c.z);
      c.x=clamp(c.x,maxX+40-halfW,minX-40+halfW);
      c.y=clamp(c.y,maxY+below/c.z-halfH,minY-above/c.z+halfH);
    }
    c.now=now;cameras.set(world,c);return c;
  }
  function scene(ctx,w,h,world,time,seats,flashes,now,markedEdge,localSeats){
    const stage=world.layout,alive=world.dogs.filter(f=>!f.absent);
    const c=cameraFrame(world,w,h,now,localSeats),z=c.z;
    ctx.imageSmoothingEnabled=false;
    if(stage)cover(ctx,backdrop(stage),w,h);
    ctx.save();ctx.translate(w/2-c.x*z,h/2-c.y*z);ctx.scale(z,z);
    if(!stage){
      window.ArenaArt.draw(ctx,world.stage,time,{left:c.x-w/(2*z),right:c.x+w/(2*z),top:c.y-h/(2*z),bottom:c.y+h/(2*z)},'original',world.terrain);
    }else if(stage.id==='signal'){
      for(const p of world.terrain.slice(1)){
        const x=(p.x1+p.x2)/2;
        ctx.fillStyle=ink;ctx.fillRect(x-6,291,12,205);
        ctx.fillStyle='#9c9274';ctx.fillRect(x-2,300,3,190);
        ctx.fillStyle=stage.trim;ctx.fillRect(x-19,285,38,7);
        ctx.fillStyle='#344554';ctx.fillRect(x-12,p.y+10,24,17);
      }
    }
    if(stage)for(const [i,p] of world.terrain.entries()){
      const width=p.x2-p.x1,depth=p.thin?14:48;
      ctx.fillStyle=ink;ctx.fillRect(p.x1-3,p.y,width+6,depth+5);ctx.fillStyle=stage.steel;ctx.fillRect(p.x1,p.y+4,width,depth-5);
      ctx.fillStyle=stage.trim;ctx.fillRect(p.x1,p.y,width,4);
      for(let x=p.x1+10;x<p.x2-5;x+=32){ctx.fillStyle=i?'#81938a':'#272a39';ctx.fillRect(x,p.y+9,i?4:18,i?3:17);}
      if(!p.thin && stage.id==='foundry'){
        ctx.fillStyle='#482f3e';ctx.fillRect(p.x1+6,p.y+depth,width-12,148);
        for(let x=p.x1+35;x<p.x2-48;x+=102){
          ctx.fillStyle=ink;ctx.fillRect(x-4,p.y+65,54,41);
          ctx.fillStyle='#df7252';ctx.fillRect(x,p.y+75,46,27);
          ctx.fillStyle='#ffd27e';ctx.fillRect(x+3,p.y+91,40,10);
          for(let bar=x+8;bar<x+44;bar+=12){ctx.fillStyle=ink;ctx.fillRect(bar,p.y+72,4,32);}
        }
      }else if(!p.thin && stage.id==='viaduct'){
        for(let x=p.x1+45;x<p.x2-62;x+=160){
          ctx.fillStyle=ink;ctx.fillRect(x,p.y+depth,13,215);
          for(let j=0;j<4;j++){ctx.fillRect(x+13+j*12,p.y+depth,12,48-j*11);ctx.fillRect(x+148-j*12,p.y+depth,12,48-j*11);}
          ctx.fillStyle=stage.trim;ctx.fillRect(x+5,p.y+62,5,11);
        }
      }else if(!p.thin)for(let x=p.x1+48;x<p.x2;x+=185){
        ctx.fillStyle=ink;ctx.fillRect(x,p.y+depth,18,300);ctx.fillRect(x-10,p.y+depth,38,14);
      }
    }
    if(markedEdge){
      const {x,y,left}=markedEdge;
      ctx.fillStyle=ink;ctx.fillRect(x-6,y-8,12,21);
      ctx.fillStyle='#a8e6dc';ctx.fillRect(x-3,y-5,6,15);
      ctx.fillRect(left?x:x-17,y-5,17,4);
    }
    const holders=world.grapple?alive.filter(f=>f.grip?.owner===f.index):[];
    for(const f of alive)if(!holders.includes(f))window.DogFightView.drawFighter(ctx,f,world,time);
    for(const f of holders){
      window.DogFightView.drawFighter(ctx,f,world,time);
      window.DogFightView.gripLead(ctx,f,f.grip);
    }
    for(const f of alive){
      ctx.font='bold 15px monospace';ctx.textAlign='center';ctx.fillStyle=ink;
      const name=seats[f.index].name||'P'+(f.index+1),y=f.y-f.stats.height-21-(f.grip?.target===f.index?22:0);
      const width=Math.ceil(ctx.measureText(name).width)+12;ctx.fillRect(f.x-width/2,y-14,width,19);
      ctx.fillStyle=['#ffd580','#9ce5ed','#c8eaa2','#f3aebb'][seats[f.index].slot??f.index];ctx.fillText(name,f.x,y);
    }
    for(const d of world.projectiles)window.DogFightView.drawItem(ctx,d);
    for(const hit of flashes){
      const p=Math.max(0,(now-hit.at)/145),r=5+20*p;
      if(hit.ledge){
        ctx.fillStyle='#a8e6dc';
        for(let i=0;i<3;i++)ctx.fillRect(Math.round(hit.x-hit.ledge*(6+r+i*5)),Math.round(hit.y-10-i*(2+p*4)),4,4);
        continue;
      }
      ctx.fillStyle=hit.parry?'#b3f8ef':'#ffd781';
      for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.fillRect(Math.round(hit.x+Math.cos(a)*r)-3,Math.round(hit.y+Math.sin(a)*r)-3,6,6);}
    }
    ctx.restore();
    for(const f of alive){
      const px=w/2+(f.x-c.x)*z,py=h/2+(f.y-f.stats.height/2-c.y)*z;
      if(px>=0&&px<=w&&py>=0&&py<=h)continue;
      const x=clamp(px,26,w-26),y=clamp(py,55,h-58);
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(py-y,px-x));
      ctx.fillStyle=ink;ctx.fillRect(-10,-10,20,20);
      ctx.fillStyle=['#ffd580','#9ce5ed','#c8eaa2','#f3aebb'][seats[f.index].slot??f.index];
      ctx.beginPath();ctx.moveTo(17,0);ctx.lineTo(6,-7);ctx.lineTo(6,7);ctx.fill();ctx.rotate(-Math.atan2(py-y,px-x));
      ctx.font='bold 13px monospace';ctx.textAlign='center';ctx.fillText(''+((seats[f.index].slot??f.index)+1),0,4);ctx.restore();
    }
  }
  function lanternFilm(canvas,act,seconds){
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,bridge=act===0;
    const dawn=act===2,map=window.DogPack.stages[bridge?'viaduct':dawn?'signal':'foundry'];
    const bg=backdrop(map),scale=Math.max(w/bg.width,h/bg.height);
    ctx.imageSmoothingEnabled=false;ctx.drawImage(bg,(w-bg.width*scale)/2,(h-bg.height*scale)/2,bg.width*scale,bg.height*scale);
    // Only the scenery extends on ultrawide. Both actors stand inside the same safe frame.
    const z=Math.min(w/540,h/340),floor=h*.60,center=w*.5;
    ctx.save();ctx.translate(center,floor);ctx.scale(z,z);
    const r=(c,x,y,ww,hh)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),ww,hh);};
    const reach=Math.ceil(w/z/2);
    if(bridge||dawn){
      const x=-330+(seconds*32)%760;
      for(let j=0;j<3;j++){
        r('#262938',x-j*89,-41,80,25);r('#655360',x-j*89+3,-39,74,17);
        for(let k=0;k<4;k++)r('#e9ba7c',x-j*89+8+16*k,-36,9,6);
      }
      r('#302e3e',-reach,-14,reach*2,6);
    }else{
      r('#252536',60,-104,65,106);r('#66505a',64,-97,57,94);r('#352c3a',74,-75,35,44);
      for(let i=0;i<4;i++){const ht=10+Math.round(6*Math.sin(seconds*5+i*2));r(i%2?'#ffcd72':'#f28b64',76+8*i,-33-ht,7,ht);}
    }
    r(ink,-reach,0,reach*2,19);r(map.trim,-reach,1,reach*2,4);r(map.steel,-reach,8,reach*2,9);
    const advance=Math.min(1,seconds/2.6),x=-157+advance*77;
    animal(ctx,dawn?'noodle':'fern',x,0,{pose:advance<1?'run':'idle',time:seconds,scale:1.23,face:1});
    animal(ctx,bridge?'clover':'otis',90,0,{pose:'idle',time:seconds,scale:1.22,face:-1});
    if(dawn){
      animal(ctx,'clover',-171,0,{pose:'win',time:seconds,scale:1,face:1});
      animal(ctx,'fern',174,0,{pose:'idle',time:seconds,scale:1,face:-1});
      r(ink,-20,-130,8,130);r(map.trim,-16,-131,38,4);
      const swing=Math.round(Math.sin(seconds*3)*3);
      r('#8e6045',6+swing,-124,13,6);r('#f1b150',2+swing,-119,21,13);r('#ffe39a',swing,-107,25,4);
    }
    const lamp=bridge?64:-54;
    r(ink,lamp,-39,12,19);r('#fee497',lamp+2,-35,8,9);r('#fff3c4',lamp+4,-33,4,6);
    r('#a3aaba',lamp+3,-42,6,3);
    ctx.restore();
  }
  Object.assign(window.DogPack,{scene,lanternFilm,stageTicket,cameraFrame});
})();
