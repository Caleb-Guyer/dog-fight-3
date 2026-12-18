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
    if(bridge){
      r(stage.sky,0,0,480,230);r('#40516a',0,88,480,30);r('#69747c',0,118,480,65);
      for(let i=0;i<65;i++)r('#c5b4a0',(i*89+17)%480,(i*i*23+11)%91,1,1);
      r('#eed6a6',347,22,17,17);r('#eed6a6',344,25,23,11);r(stage.sky,341,19,17,16);
      for(let i=0;i<21;i++){
        const x=i*24-7,top=110+((i*19)%25);
        r(stage.far,x,top,21,65);r(stage.far,x+3,top-3,13,3);
        for(let j=0;j<4;j++)r((i+j)%3?'#9c8c81':'#dfba86',x+4+j%2*9,top+6+Math.floor(j/2)*7,2,3);
      }
      r('#263c50',0,166,480,64);
      for(let i=-1;i<7;i++){
        const x=i*83+12;
        r('#384b57',x,137,83,7);r('#9c927b',x,137,83,2);r('#384b57',x+1,143,11,38);
        for(let j=0;j<4;j++){r('#384b57',x+12+j*5,144,5,16-j*4);r('#384b57',x+79-j*5,144,5,16-j*4);}
        r('#a98b61',x+5,181,3,7);r('#647479',x+15,193+(i%3)*4,17,1);
        r('#242b3b',x+6,126,2,11);r('#ffd386',x+5,123,4,4);
      }
    }else if(stage.id==='garden'){
      r('#c2ced1',0,0,480,230);r('#e5d8be',0,52,480,67);r('#f4dcaf',0,101,480,35);
      for(const [x,y,n] of [[22,31,39],[147,45,32],[337,23,49],[403,61,29]]){
        r('#f5e5cc',x,y,n,3);r('#f5e5cc',x+7,y-3,n-17,3);r('#f0dfc8',x-7,y+3,n+28,2);
      }
      for(let layer=0;layer<2;layer++)for(let x=0;x<480;x+=4){
        const y=111+layer*27+Math.round(9*Math.sin(x/53+layer)+6*Math.sin(x/22));
        r(layer?'#92a595':'#abb5ac',x,y,4,187-y);
      }
      // Cast-iron glasshouse behind the herb beds, with a taller central lantern.
      for(const [x,y,n,bays] of [[102,116,15,5],[176,105,21,3],[239,116,15,5]]){
        for(let i=0;i<bays;i++){
          const left=x+i*n;
          for(let j=0;j<n;j+=2){
            const roof=y+Math.round(Math.abs(j-n/2)*.8);
            r('#627e7a',left+j,roof,2,143-roof);
            r('#c5d2b8',left+j,roof+2,2,7);
            r('#94b4a6',left+j,roof+10,2,132-roof);
          }
          r('#697f79',left, y+8,2,32);r('#778f84',left,y+16,n,2);
        }
        r('#708479',x-2,140,n*bays+3,4);
      }
      for(let i=0;i<23;i++){
        const x=(i*63+17)%480,y=149+(i*17)%33;
        r('#758d7e',x,y,3,18);r('#85978a',x-3,y+3,9,7);r('#ad9aa0',x-2,y,6,4);
      }
      r('#7f987c',0,174,480,56);
      for(let i=0;i<12;i++){
        const x=i*44-10,y=170+(i%3)*4;
        r('#9dae86',x,y,47,16);r('#a9b78c',x+6,y-3,32,3);
        for(let k=0;k<7;k++)r(k%2?'#ded6a4':'#bfaaa1',x+3+k*6,y+2+(k*5+i)%8,2,2);
      }
      for(let k=0;k<4;k++){r('#a8ad87',0,198+9*k,480,2);r('#8a9d7c',0,201+9*k,480,2);}
    }else if(stage.id==='wharf'){
      r('#c6d5bd',0,0,480,230);r('#e2dbb5',0,44,480,30);r('#f1d9ad',0,74,480,34);
      for(const [x,y] of [[52,23],[173,37],[316,17],[422,43]]){
        r('#f7e8c7',x,y,43,3);r('#f7e8c7',x+8,y-3,23,3);r('#e9d5b2',x-7,y+3,66,2);
      }
      r('#71a3a1',0,108,480,122);r('#559396',0,136,480,94);r('#417f88',0,180,480,50);
      // A striped harbor light and stepped headland stay legible through the portrait crop.
      for(let x=0;x<480;x+=4){
        const coast=99+Math.round(8*Math.sin(x/44)+5*Math.sin(x/17));
        r('#93aaa0',x,coast,4,117-coast);
      }
      for(let i=0;i<11;i++){
        r('#647f79',254+i*7,108+i,59-i*3,8);
        r('#849487',252+i*7,107+i,43-i*2,2);
      }
      r('#627a76',244,84,25,27);r('#a65f4e',241,82,31,4);r('#bf785d',246,78,18,4);
      r('#ede2bd',257,49,9,49);r('#e5d5ae',255,75,13,25);
      r('#b66b54',257,58,9,8);r('#ac6652',255,80,13,8);r('#566e6a',254,46,15,4);
      r('#425f62',256,38,11,9);r('#ffd898',258,39,7,6);r('#566666',261,39,1,6);
      r('#905946',254,36,15,3);r('#b7684d',257,33,9,3);r('#556965',261,30,1,4);
      for(const [x,y,n] of [[44,113,12],[175,123,9],[344,116,14],[226,137,8]]){
        r('#587e80',x,y,n+4,2);r('#a3866b',x+n-2,y-n-2,1,n+2);
        for(let j=0;j<n;j+=2)r('#e2d4aa',x+n-j-2,y-n+j,Math.max(1,j),2);
      }
      for(let i=0;i<89;i++)r(i%4?'#78a6a1':'#acc4ae',(i*79)%477,124+(i*i*7+i*19)%105,3+i%17,1);
      for(const [x,y] of [[212,44],[225,50],[300,47],[74,70]]){
        r('#738780',x,y,3,1);r('#738780',x+3,y+1,2,1);r('#738780',x+5,y,3,1);
      }
    }else if(signal){
      // Dawn over the marsh. The railway is the only hard horizontal line in the foreground.
      r('#546e83',0,0,480,230);r('#859392',0,63,480,32);r('#c9ab86',0,95,480,31);
      r('#f9d595',319,72,26,25);r('#ffde9d',315,78,34,13);
      for(let layer=0;layer<2;layer++)for(let x=0;x<480;x+=4){
        const crest=116+layer*24+Math.round(9*Math.sin(x/57+layer*2)+6*Math.sin(x/24));
        r(layer?'#54716e':'#788983',x,crest,4,170-crest);
      }
      r('#74918a',0,161,480,69);
      for(let i=0;i<42;i++)r(i%3?'#92a298':'#b4ae90',(i*73)%477,165+(i*17)%61,4+i%14,1);
      for(const x of [38,135,380,461]){
        r('#526665',x,120,3,44);r('#526665',x-5,119,14,2);
        r('#43565a',x+8,109,2,52);r('#43565a',x+3,113,14,2);
      }
    }else{
      // Inside the brick furnace hall, recessed fire doors light the tops of the flues.
      r('#322b3b',0,0,480,230);r('#453440',0,74,480,105);
      for(let x=-24;x<480;x+=92){
        r('#54404a',x,19,88,4);r('#282837',x+3,0,6,177);r('#63494b',x+9,18,3,158);
        for(let s=0;s<8;s++)r('#40313f',x+12+s*9,22+s*5,10,5);
        r('#302938',x+25,72,37,95);r('#302938',x+30,65,27,8);
        r('#926057',x+28,90,31,58);r('#bb7055',x+31,103,25,43);r('#ed9c66',x+34,121,19,25);
        for(let bar=0;bar<3;bar++)r('#4e3941',x+30+10*bar,86,3,66);
      }
      r('#272737',0,163,480,67);r('#8c5b51',0,165,480,3);
      for(let x=-7;x<480;x+=28){r('#493a43',x,150,4,15);r('#62464a',x,150,28,2);}
    }
    scenes.set(stage.name,c);return c;
  }
  function cover(ctx,bg,w,h){
    const z=Math.max(w/bg.width,h/bg.height);
    ctx.drawImage(bg,(w-bg.width*z)/2,(h-bg.height*z)/2,bg.width*z,bg.height*z);
  }
  function wharfDeck(ctx,p,index,time){
    const x=p.x1,y=p.y,w=p.x2-x;
    const r=(color,dx,dy,width,height)=>{ctx.fillStyle=color;ctx.fillRect(x+dx,y+dy,width,height);};
    if(index<2){
      for(let dx=16;dx<w-16;dx+=83){
        r('#3c494c',dx,14,13,192);r('#826f5a',dx+3,22,6,167);
        for(let j=0;j<8;j++)r('#5b5750',dx+10+j*7,21+j*6,11,8);
        r('#445453',dx-3,64,19,5);
      }
      r('#473f44',0,0,w,24);r('#ffe2a4',0,0,w,5);r('#aa7857',0,6,w,9);
      for(let dx=14;dx<w-5;dx+=36){r('#97674f',dx,2,2,11);r('#ddaa78',dx-5,17,4,3);}
      for(const dx of [15,w-25]){r('#324b4e',dx,-13,10,13);r('#68776b',dx-3,-16,16,5);}
      return;
    }
    const mail=index===2,water=mail?57:42;
    const wake=Math.sin(time*Math.PI/3.6)*(mail?1:-1),stern=wake>0?7:w-7;
    r('#467378',18,water+2,w-36,3);r('#96b6a9',22,water+5,w-44,2);
    for(let i=0;i<3;i++){
      const offset=Math.round((9+i*9)*wake);
      r('#bed0b9',stern-offset-5,water+1+i*3,10+i*3,2);
    }
    r('#374a4b',1,0,w-2,14);r('#ffdd96',0,0,w,4);
    if(mail){
      r('#d8bd94',9,8,w-18,27);r('#f5e0ad',14,10,w-28,8);
      for(let dx=22;dx<w-22;dx+=25){
        r('#746a5f',dx,16,16,12);r('#496c6e',dx+2,17,12,9);r('#a8cbc1',dx+4,18,4,5);
      }
      // Raised bows and stepped sides give the ferry a waterline below the walkable roof.
      for(let i=0;i<5;i++){
        const inset=i*3;r('#704b45',inset,28+i*5,w-inset*2,6);
        r('#ac624b',inset+3,29+i*5,w-inset*2-6,3);
      }
      r('#efba7d',3,29,w-6,3);r('#51474a',20,53,w-40,4);
      r('#735950',w-38,-16,9,16);r('#9d614f',w-40,-16,13,4);r('#edc8a0',w-38,-9,9,3);
      r('#676258',10,-14,2,14);r('#cf7855',12,-14,13,4);r('#d99064',12,-10,8,3);
      // A turning paddle wheel sits below the cream passenger windows.
      const mx=Math.floor(w*.58);
      r('#423f43',mx-18,31,36,22);r('#874f45',mx-14,27,28,30);r('#d78a5e',mx-11,32,22,20);
      for(let i=0;i<6;i++){
        const a=time*2+i*Math.PI/3;
        r('#70483f',mx+Math.round(Math.cos(a)*10)-2,40+Math.round(Math.sin(a)*9),4,5);
      }
      r('#ead095',mx-3,39,6,6);
    }else{
      for(let i=0;i<4;i++){
        r('#3e5b59',i*4,10+i*8,w-i*8,8);
        r(i<2?'#64877e':'#466865',i*4+3,12+i*8,w-i*8-6,4);
      }
      for(let dx=36;dx<w-34;dx+=26){
        r('#625349',dx,6,24,17);r('#a8825b',dx+2,7,20,13);
        r('#cbab79',dx+3,8,18,2);r('#745e4f',dx+7,7,2,13);r('#745e4f',dx+16,7,2,13);
      }
      r('#dbad7d',10,28,w-20,3);r('#344e54',16,39,w-32,3);
      for(const dx of [16,w-30]){r('#354246',dx,15,14,13);r('#789087',dx+4,18,6,6);}
    }
  }
  function gardenDeck(ctx,p,index){
    const w=p.x2-p.x1;
    const r=(color,x,y,width,height)=>{ctx.fillStyle=color;ctx.fillRect(p.x1+x,p.y+y,width,height);};
    if(p.thin){
      r('#4a5048',0,0,w,13);r('#dba773',0,1,w,4);r('#89664f',4,7,w-8,4);
      for(const x of [11,w-15]){
        r('#554f49',x,13,5,28);
        for(let j=0;j<4;j++)r('#947658',x+(x===11?j:-j)*4,22-j*3,6,4);
      }
      return;
    }
    r('#514852',0,0,w,110);r('#927879',5,17,w-10,84);
    for(let row=0;row<5;row++){
      for(let x=5-row%2*24;x<w-5;x+=49){
        const start=Math.max(5,x),end=Math.min(w-5,x+46);
        if(end<=start)continue;
        r((row*7+x+index)%3?'#a48a82':'#b09784',start,19+row*16,end-start,13);
        r('#baa18a',start+1,19+row*16,Math.max(1,end-start-2),2);
      }
    }
    r('#605a54',0,100,w,13);
    for(let x=9;x<w-14;x+=59){
      const n=12+(x+index*13)%21;
      r('#566b54',x,12,6,n);r('#74835f',x+4,20,7,5);r('#778b64',x-4,22,6,5);
    }
    r('#495b4b',0,2,w,12);r('#8fa063',1,1,w-2,7);r('#f5dba1',0,0,w,3);
    // Flower spikes grow at the back of each terrace. The front rim is the landing line.
    for(let x=13;x<w-13;x+=49){
      const high=8+(x*5+index*7)%15;
      r('#617a57',x,-high,2,high);r('#7a8b61',x-3,-6,4,3);
      r('#866984',x-2,-high,5,6);r('#c493ae',x,-high-3,3,6);
    }
  }
  function stageTicket(canvas,stage,time){
    if(time===undefined && canvas.dataset.stage===stage.name)return;
    canvas.dataset.stage=stage.name;
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    ctx.imageSmoothingEnabled=false;
    if(!stage.length){
      const z=Math.min(w/1120,h/550),left=600-w/z/2,top=285-h/z/2;
      ctx.save();ctx.scale(z,z);ctx.translate(-left,-top);
      window.ArenaArt.draw(ctx,stage.id,time??0,{left,top,right:left+w/z,bottom:top+h/z},'original',window.DogFight.platforms(stage.id,time??0));
      ctx.restore();return;
    }
    cover(ctx,backdrop(stage),w,h);
    const z=w/stage.length;
    if(stage.id==='garden'){
      ctx.save();ctx.translate(0,h*.73-449*z);ctx.scale(z,z);
      stage.terrain.forEach((p,i)=>gardenDeck(ctx,p,i));ctx.restore();return;
    }
    if(stage.id==='wharf'){
      const terrain=window.DogPack.wharfTerrain(time??1.1);
      ctx.save();ctx.translate(0,h*.72-480*z);ctx.scale(z,z);
      terrain.forEach((p,i)=>wharfDeck(ctx,p,i,time??1.1));ctx.restore();return;
    }
    const terrain=stage.id==='signal'?window.DogPack.signalTerrain(time??1.8):stage.terrain;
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
      }else if(stage.id==='viaduct' || stage.id==='foundry' && platform===terrain[4]){
        ctx.fillStyle=stage.id==='viaduct'?'#c09b6c':'#97796a';
        const anchor=stage.id==='viaduct'?deck-5:deck-Math.round((496-terrain[2].y)*rise);
        for(const chain of [x+1,x+width-2])ctx.fillRect(chain,anchor,1,y-anchor);
      }else if(stage.id==='signal' && platform!==terrain[3]){
        ctx.fillStyle=ink;ctx.fillRect(x+width/2-2,y,4,deck-y);
      }
      ctx.fillStyle=ink;ctx.fillRect(x-1,y-1,width+2,platform.thin?thick:thick*2);
      ctx.fillStyle=stage.trim;ctx.fillRect(x,y,width,Math.max(2,Math.round(h*.016)));
      ctx.fillStyle=stage.steel;ctx.fillRect(x,y+2,width,platform.thin?2:thick);
    }
  }
  function lowerShelf(f,terrain){
    if(f.ground>=0 || f.ledge)return null;
    let deck=null,nearest=Infinity;
    for(const p of terrain){
      if(p.thin)continue;
      const dx=Math.max(p.x1-f.x,f.x-p.x2,0);
      if(!dx)return null;
      if(dx<nearest){deck=p;nearest=dx;}
    }
    return deck && terrain.find(p=>p.thin && p.y>deck.y+8 && f.y>=p.y-170 && f.y<=p.y+100 &&
      Math.max(p.x1-f.x,f.x-p.x2,0)<=Math.min(145,nearest)) || null;
  }
  const cameras=new WeakMap();
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  function contestsLedge(world, guard, returning) {
    const floor = world.terrain[guard.ground];
    if (!floor || floor.thin || returning.ground >= 0) return false;
    const left = returning.x < floor.x1;
    const lip = left ? floor.x1 : floor.x2;
    const outside = (returning.x - lip) * (left ? -1 : 1);
    const depth = returning.y - floor.y;
    return outside >= 0 && outside <= 250 && Math.abs(guard.x - lip) <= 140 && depth >= -150 && depth <= 205;
  }
  function pairedRivals(world, a, b, relaxed) {
    if (world.teamPartner && world.team(a) === world.team(b)) return false;
    return Math.abs(a.x-b.x) < (relaxed ? 300 : 215) && Math.abs(a.y-b.y) < (relaxed ? 215 : 155) ||
      contestsLedge(world,a,b) || contestsLedge(world,b,a);
  }
  function leftPair(world,action,relaxed){
    if(action.length!==4 || world.suddenDeath)return 0;
    const [a,b,d,e]=action.slice().sort((f,r)=>f.x-r.x);
    return d.x-b.x>(relaxed?370:520) && pairedRivals(world,a,b,relaxed) && pairedRivals(world,d,e,relaxed)?
      (1<<a.index)|(1<<b.index):0;
  }
  function approachGap(f,left,right){
    // A fighter running toward the exchange comes into view before their paws arrive.
    return Math.max(left-f.x-Math.max(0,f.vx)*.22,f.x+Math.min(0,f.vx)*.22-right,0);
  }
  // A single station can keep following its fight through a knockout or a broken pair across the stage.
  function pairShot(world,action,localSeats,c,now){
    if(world.dogs.length<3 || !localSeats || (localSeats & (localSeats-1)) || world.suddenDeath || !c)return null;
    const local=action.find(f=>localSeats===(1<<f.index));
    if(!local){c.pairWeight=0;c.candidatePair=c.focusPair=0;return null;}
    let included=0;
    if(action.length>=3){
      for(const rival of action){
        if(rival===local)continue;
        const mask=localSeats | (1<<rival.index),holding=mask===c.focusPair && c.pairWeight>.05;
        if(!pairedRivals(world,local,rival,holding))continue;
        const gap=holding?370:520,left=Math.min(local.x,rival.x),right=Math.max(local.x,rival.x);
        if(action.some(f=>f!==local && f!==rival && approachGap(f,left,right)>gap)){
          included=mask;
          if(holding)break;
        }
      }
    }
    if(c.candidatePair!==included){c.candidatePair=included;c.pairSince=now;}
    const lock=included && (included===c.focusPair && c.pairWeight>.05 || now-c.pairSince>=420);
    if(lock)c.focusPair=included;
    const dt=clamp((now-c.now)/1000,0,.1);
    const rival=action.find(f=>f!==local && (c.focusPair & (1<<f.index)));
    const rate=lock?3.8:rival?6.5:3.6;
    const weight=(c.pairWeight||0)+((lock?1:0)-(c.pairWeight||0))*(1-Math.exp(-dt*rate));
    c.pairWeight=weight<.001?0:weight;
    if(!c.pairWeight)c.focusPair=0;
    if(!c.pairWeight)return null;
    const left=Math.min(local.x,rival?.x??local.x),right=Math.max(local.x,rival?.x??local.x);
    const weights=[];
    for(const f of action){
      const distance=clamp((approachGap(f,left,right)-270)/290,0,1);
      // Follow a third fighter entering either side without pulling in the fourth across the stage.
      weights[f.index]=c.focusPair & (1<<f.index)?0:c.pairWeight*distance*distance*(3-2*distance);
    }
    return {local,weights};
  }
  function cameraFrame(world,w,h,now,localSeats=0,bottomInset=0,fixed=false,topInset=0,opening=false,cameraKey=world,trackMask=0){
    const above=Math.min(h*.30,Math.max(Math.min(52,h*.13),topInset)),below=Math.min(h*.38,Math.max(Math.min(85,h*.17),bottomInset)),usableH=h-above-below;
    if(fixed || opening){
      // Frame the complete stage and leave space below both ledges for a recovery.
      const top=20,bottom=650,z=Math.min(w/world.stageWidth,usableH/(bottom-top));
      const shot={x:world.stageWidth/2,y:(top+bottom)/2+(below-above)/(2*z),z,now,w,h,holdUntil:now};
      cameras.set(cameraKey,shot);
      return shot;
    }
    const live=world.dogs.filter(f=>!f.absent && (!trackMask || trackMask&(1<<f.index))),playing=live.filter(f=>!f.stockLift && !f.respawning);
    let c=cameras.get(cameraKey);
    const lastLanding=c?.lastLanding || [];
    const ready=live.filter(f=>(localSeats&(1<<f.index)) && f.stockLift?.ready);
    if(!playing.length && !ready.length && c?.w===w && c.h===h){c.now=now;return c;}
    // Only give up the shot when an airborne fighter is still in hitstun and about to cross a blast line.
    // A fighter who can steer back, and the final two fighters, stay in frame.
    const bounds=world.blastBounds();
    let action=playing;
    if(playing.length>=3){
      const contest=playing.filter(f=>{
        if(f.ground>=0 || !f.tumble || f.tumble.pending || f.stun<=0)return true;
        const horizon=Math.min(.24,f.stun);
        return !(f.x<0 && f.vx<0 && f.x+f.vx*horizon<bounds.left ||
          f.x>world.stageWidth && f.vx>0 && f.x+f.vx*horizon>bounds.right ||
          f.y<20 && f.vy<0 && f.y+f.vy*horizon<bounds.top ||
          f.y>650 && f.vy>0 && f.y+f.vy*horizon>bounds.bottom);
      });
      if(contest.length>=2)action=contest;
    }
    const tracked=action.length?action:ready.length?ready:live;
    const floor=world.terrain.filter(p=>!p.thin),left=Math.min(...floor.map(p=>p.x1)),right=Math.max(...floor.map(p=>p.x2));
    const pair=pairShot(world,action,localSeats,c,now);
    // Ease the remote pair out of the framing bounds. Their position in the stage and radar stays exact.
    const compose=(f,value,axis)=>pair?value+(pair.local[axis]-value)*(pair.weights[f.index] || 0):value;
    const xs=tracked.map(f=>compose(f,clamp(f.x,bounds.left,bounds.right),'x'));
    const feet=tracked.map(f=>compose(f,clamp(f.y,bounds.top,bounds.bottom),'y'));
    const heads=tracked.map((f,i)=>feet[i]-f.stats.height-33);
    // An upper platform is a possible landing, not a fighter. Ease in its
    // headroom rather than snapping the zoom when a dog rises past it.
    const highest=Math.min(...heads);
    // Compose around the landing. A short hop stays within the shot already reserved above the deck.
    let lead=0;
    if(playing.length && floor.length){
      for(const f of action){
        let nearest=floor[0],distance=Infinity;
        for(const p of floor){
          const dx=Math.abs(f.x-clamp(f.x,p.x1,p.x2));
          if(dx<distance){nearest=p;distance=dx;}
        }
        // Keep a tower duel or a fight in the catch cage composed around its own landing.
        if(f.ground>=0)lastLanding[f.index]=f.ground;
        const lane=lastLanding[f.index],lastPlatform=world.terrain[lane];
        // A high jump over a lift or cabin still lands on it. Keep following the actual moving deck.
        const aboveLast=lastPlatform?.thin && !(f.drop>0 && f.dropPlatform===lane) &&
          f.y<=lastPlatform.y+2 && f.x>=lastPlatform.x1-6 && f.x<=lastPlatform.x2+6;
        const support=world.terrain[f.ground] || lowerShelf(f,world.terrain) ||
          world.terrain.find((p,i)=>p.thin && !(f.drop>0 && f.dropPlatform===i) &&
            f.x>=p.x1 && f.x<=p.x2 && p.y>=f.y && p.y-f.y<145) || (aboveLast && lastPlatform);
        if(support)nearest=support;
        xs.push(compose(f,clamp(f.x,nearest.x1+35,nearest.x2-35),'x'));
        const landing=compose(f,nearest.y,'y');
        feet.push(landing+20);heads.push(landing-220);
        lead+=clamp(f.vx*.16,-75,75)/action.length;
      }
    }
    const minX=xs.length?Math.min(...xs):left,maxX=xs.length?Math.max(...xs):right;
    const minY=heads.length?Math.min(...heads):270,maxY=feet.length?Math.max(...feet):500;
    let viewLeft=minX,viewRight=maxX,viewTop=minY,viewBottom=maxY;
    // Ease toward a local player's ready lift. The hard screen limits still protect the ongoing fight.
    for(const f of ready){
      viewLeft=Math.min(viewLeft,f.x);viewRight=Math.max(viewRight,f.x);
      viewTop=Math.min(viewTop,f.y-f.stats.height-33);viewBottom=Math.max(viewBottom,f.y+30);
    }
    const desired=Math.min(w/Math.max(trackMask?355:tracked.length>2?635:600,viewRight-viewLeft+(trackMask?135:230)),usableH/Math.max(300,viewBottom-viewTop+110));
    const aimX=(viewLeft+viewRight)/2+lead,aimY=(viewTop+viewBottom)/2+(below-above)/(2*desired);
    if(!c || c.w!==w || c.h!==h)c={x:aimX,y:aimY,z:desired,now,w,h,holdUntil:now};
    const dt=clamp((now-c.now)/1000,0,.1),smooth=rate=>1-Math.exp(-dt*rate);
    const chase=(pos,aim,slack)=>pos+(aim-pos-clamp(aim-pos,-slack,slack))*smooth(6);
    c.x=chase(c.x,aimX,22);c.y=chase(c.y,aimY,15);
    // Open the shot promptly. When a launch peaks or a dog turns back, let the shot settle before closing in.
    if(desired<c.z*.98){
      c.z+=(desired-c.z)*smooth(10);c.holdUntil=now+340;
    }else if(now>=c.holdUntil && desired>c.z*1.035)c.z+=(desired-c.z)*smooth(2.1);
    // Keep the action inside the frame during a sprint or launch, even while easing back in.
    const fit=Math.min(w/Math.max(maxX-minX+80,1),usableH/Math.max(maxY-highest+24,1));
    if(playing.length){
      c.z=Math.min(c.z,fit);
      const halfW=w/(2*c.z),halfH=h/(2*c.z);
      c.x=clamp(c.x,maxX+40-halfW,minX-40+halfW);
      c.y=clamp(c.y,maxY+below/c.z-halfH,highest-above/c.z+halfH);
    }
    c.now=now;c.lastLanding=lastLanding;cameras.set(cameraKey,c);return c;
  }
  const couchCameras=new WeakMap();
  function couchViews(world,shared,w,h,now,localSeats,bottomInset,topInset,enabled,key=world){
    if(!enabled || !world.layout || !(localSeats & (localSeats-1)) || world.dogs.length!==4 ||
      w<760 || w<h*1.35 || world.suddenDeath || world.end!==null){
      couchCameras.delete(key);return null;
    }
    let state=couchCameras.get(key);
    if(!state || state.w!==w || state.h!==h){
      state={w,h,now,mask:0,candidate:0,since:now,blend:0,keys:[{},{}]};
      couchCameras.set(key,state);
    }
    const dt=clamp(now-state.now,0,100);state.now=now;
    const live=world.dogs.filter(f=>!f.absent && f.stocks>0 && !f.stockLift && !f.respawning);
    let left=leftPair(world,live,state.blend>0);
    if(!(left & localSeats) || !((15 ^ left) & localSeats))left=0;
    if(left!==state.candidate){state.candidate=left;state.since=now;}
    if(!state.mask && left && now-state.since>=500){
      state.mask=left;state.keys=[{},{}];
    }
    if(!state.mask)return null;
    const half=Math.floor(w/2);
    const panes=[state.mask,15 ^ state.mask].map((mask,i)=>{
      const offset=i?half:0,width=i?w-half:half;
      const camera=cameraFrame(world,width,h,now,localSeats & mask,bottomInset,false,topInset,false,state.keys[i],mask);
      return {mask,offset,width,camera};
    });
    // Only divide the screen when both stations gain a visibly larger fighter.
    const useful=panes.every(p=>p.camera.z>shared.z*(state.blend?1.10:1.22));
    const hold=left===state.mask && useful;
    state.blend=clamp(state.blend+(hold?dt/440:-dt/240),0,1);
    if(!state.blend){state.mask=0;state.since=now;return null;}
    const t=state.blend*state.blend*(3-2*state.blend);
    for(const pane of panes){
      const a=pane.camera,origin=shared.x+(pane.offset+pane.width/2-w/2)/shared.z;
      // Interpolate projected positions so the first frame matches the undivided image.
      const z=shared.z+(a.z-shared.z)*t;
      pane.camera={x:(origin*shared.z*(1-t)+a.x*a.z*t)/z,
        y:(shared.y*shared.z*(1-t)+a.y*a.z*t)/z,z};
    }
    return {panes,weight:t};
  }
  const seatColors=['#ffd580','#9ce5ed','#c8eaa2','#f3aebb'];

  function groupInsets(world,c,w,h,top,bottom,onlineSeat,mask=0){
    const markers=[];
    if(world.end!==null || bottom<=top)return markers;
    const screenX=f=>w/2+(f.x-c.x)*c.z;
    const screenY=f=>h/2+(f.y-f.stats.height*.5-c.y)*c.z;
    const playing=f=>f.stocks>0 && !f.absent && !f.stockLift && !f.respawning;
    for(const f of world.dogs){
      if(!playing(f) || mask && !(mask&(1<<f.index)))continue;
      const x=screenX(f),y=screenY(f);
      if(x<0 || x>w || y<top || y>bottom)markers.push({f,x,y});
    }
    if(!markers.length)return markers;
    const inset=window.DogFightView.recoveryInset,gap=5;
    // Four cards can share a horizontal rail even on a narrow phone.
    const scale=Math.min(.88,(w-5*gap)/(inset.width*4),(bottom-top-2*gap)/inset.height);
    if(scale<=0)return [];
    const hw=inset.width*scale/2,hh=inset.height*scale/2;
    const left=hw+gap,right=w-hw-gap,upper=top+hh+gap,lower=bottom-hh-gap;
    const guards=[];
    for(const f of world.dogs){
      if(!playing(f) || markers.some(m=>m.f===f))continue;
      const x=screenX(f),feet=h/2+(f.y-c.y)*c.z,span=Math.max(22,f.stats.width*c.z);
      guards.push({left:x-span,right:x+span,top:feet-f.stats.height*c.z-22,bottom:feet+5});
    }
    // The online player's card gets first choice of its spot along the frame.
    markers.sort((a,b)=>Number(b.f.index===onlineSeat)-Number(a.f.index===onlineSeat));
    const occupied=[];
    let needsRow=false;
    for(const m of markers){
      const aimX=clamp(m.x,left,right),aimY=clamp(m.y,upper,lower);
      let best=Infinity;
      function trySpot(x,y){
        x=clamp(x,left,right);y=clamp(y,upper,lower);
        const covers=r=>x+hw>r.left && x-hw<r.right && y+hh>r.top && y-hh<r.bottom;
        const distance=(x-aimX)**2+(y-aimY)**2;
        const penalty=guards.filter(covers).length+8*occupied.filter(covers).length;
        const cost=distance+penalty*(w*w+h*h+1);
        if(cost<best){best=cost;m.px=x;m.py=y;}
      }
      trySpot(aimX,aimY);
      if(best>0){
        const xs=[aimX,left,right],ys=[aimY,upper,lower];
        for(const r of [...occupied,...guards]){
          xs.push(r.left-hw-gap,r.right+hw+gap);ys.push(r.top-hh-gap,r.bottom+hh+gap);
        }
        for(const x of xs){trySpot(x,upper);trySpot(x,lower);}
        for(const y of ys){trySpot(left,y);trySpot(right,y);}
      }
      if(best>=8*(w*w+h*h+1))needsRow=true;
      m.scale=scale;
      occupied.push({left:m.px-hw-gap/2,right:m.px+hw+gap/2,top:m.py-hh-gap/2,bottom:m.py+hh+gap/2});
    }
    if(needsRow){
      // In a shallow window both rails may overlap. Pack the cards left to right without losing their order.
      const stride=2*hw+gap,ordered=[...markers].sort((a,b)=>a.x-b.x || a.y-b.y || a.f.index-b.f.index);
      let next=left;
      for(const [i,m] of ordered.entries()){
        m.px=clamp(m.px,next,right-(ordered.length-1-i)*stride);next=m.px+stride;
      }
    }
    return markers;
  }

  const seatDigits=['010110010010111','110001010100111','110001010001110','101101111001001'];
  function radarMarkers(ctx,active,X,Y,bounds,group){
    const dots=[],unit=bounds.right-bounds.left>=54 && bounds.bottom-bounds.top>=34?2:1;
    const hw=unit+3,hh=2*unit+3,strideX=2*hw+2,strideY=2*hh+2;
    const offsets=[[0,0],[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,-1],[1,1],[-1,1],[2,0],[-2,0]];
    // Reserve the true location for the local online dog. Nudge nearby numbers apart
    // and connect them to their actual coordinates so a corner scramble still reads.
    const ordered=active.slice().sort((a,b)=>Number(b.index===group.mine)-Number(a.index===group.mine));
    for(const f of ordered){
      const x=X(f.x),y=Y(f.y)-2;
      const cx=clamp(x,bounds.left+hw+1,bounds.right-hw-1),cy=clamp(y,bounds.top+hh+1,bounds.bottom-hh-1);
      let dot;
      for(const [dx,dy] of offsets){
        const px=clamp(cx+dx*strideX,bounds.left+hw+1,bounds.right-hw-1);
        const py=clamp(cy+dy*strideY,bounds.top+hh+1,bounds.bottom-hh-1);
        if(dots.every(d=>Math.abs(d.px-px)>=strideX || Math.abs(d.py-py)>=strideY)){dot={px,py};break;}
      }
      dot??={px:cx,py:cy};
      dots.push({...dot,f,x,y});
      ctx.strokeStyle=group.colors[f.index];ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(X(f.x-f.vx*.085),Y(f.y-f.vy*.085)-2);ctx.lineTo(x,y);ctx.stroke();
      if(dot.px!==x || dot.py!==y){
        ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(dot.px,dot.py);ctx.stroke();
      }
    }
    for(const {px,py,f} of dots){
      ctx.fillStyle=f.index===group.mine?'#fff4cd':ink;ctx.fillRect(px-hw,py-hh,2*hw+1,2*hh+1);
      ctx.fillStyle=group.colors[f.index];ctx.fillRect(px-hw+1,py-hh+1,2*hw-1,2*hh-1);
      ctx.fillStyle=ink;
      const digit=seatDigits[group.numbers[f.index]-1];
      for(let i=0;i<15;i++)if(digit[i]==='1')ctx.fillRect(px-Math.floor(1.5*unit)+(i%3)*unit,py-Math.floor(2.5*unit)+Math.floor(i/3)*unit,unit,unit);
    }
  }
  const radarWidth=(w,room)=>Math.floor(Math.min(164,w*.38,(room-12)*.75));
  function radarSpot(world,c,w,h,top,bottom,markers,previous,panes){
    const gap=6,width=radarWidth(w,bottom-top);
    if(width<68)return null;
    const height=Math.round(width*88/160),left=gap,right=w-gap-width,middle=(w-width)/2,upper=top+gap,lower=bottom-gap-height;
    const obstacles=markers.map(m=>({x:m.px-45*m.scale,y:m.py-31*m.scale,w:90*m.scale,h:62*m.scale}));
    for(const f of world.dogs){
      if(f.absent || f.stocks<=0 || markers.some(m=>m.f===f))continue;
      const pane=panes?.find(p=>p.mask&(1<<f.index)),shot=pane?.camera || c;
      const x=(pane?pane.offset+pane.width/2:w/2)+(f.x-shot.x)*shot.z,y=h/2+(f.y-shot.y)*shot.z;
      const half=Math.max(26,f.stats.width*shot.z),height=f.stats.height*shot.z+24;
      obstacles.push({x:x-half,y:y-height,w:2*half,h:height+5});
    }
    const locations=[[right,upper],[left,upper],[right,lower],[left,lower],[middle,upper],[middle,lower]];
    const clear=([x,y])=>obstacles.every(r=>x+width+gap<=r.x || x>=r.x+r.w+gap || y+height+gap<=r.y || y>=r.y+r.h+gap);
    const slot=locations[previous] && clear(locations[previous])?previous:locations.findIndex(clear);
    if(slot<0)return null;
    return {x:locations[slot][0],y:locations[slot][1],width,height,slot};
  }
  function showGroupRadar(view,world,c,w,h,top,bottom,markers,panes){
    const left=c.x-w/(2*c.z),upper=c.y+(top-h/2)/c.z,width=radarWidth(w,bottom-top);
    if(width<68){view.radar.hidden=true;return;}
    if(view.radar.width!==width){
      view.radar.width=width;view.radar.height=Math.round(width*88/160);
    }
    if(!window.DogFightView.drawRadar(view,world,left,upper,w/c.z,(bottom-top)/c.z))return;
    const spot=radarSpot(world,c,w,h,top,bottom,markers,view.slot,panes);
    if(!spot){view.radar.hidden=true;return;}
    const last=view.placement;
    if(!last || last.x!==spot.x || last.y!==spot.y || last.width!==spot.width || last.w!==w || last.h!==h){
      const style=view.radar.style;
      style.left=(100*spot.x/w)+'%';style.top=(100*spot.y/h)+'%';style.width=(100*spot.width/w)+'%';
      view.placement={...spot,w,h};
    }
    view.slot=spot.slot;
  }
  const tagWidths=new Map();
  function tagWidth(ctx,label){
    if(!tagWidths.has(label)){
      if(tagWidths.size>=96)tagWidths.clear();
      tagWidths.set(label,Math.ceil(ctx.measureText(label).width)+10);
    }
    return tagWidths.get(label);
  }
  function fighterTags(ctx,world,seats,c,w,h,top,bottom,onlineSeat,mask=0){
    const scale=clamp(c.z,.8,1.12),plate=18*scale,gap=3;
    top=Math.max(2,top+2);bottom=Math.min(h-2,bottom-2);
    if(bottom-top<plate+gap)return [];
    const visible=[],bodies=[];
    for(const f of world.dogs){
      if(f.absent || mask && !(mask&(1<<f.index)))continue;
      const x=w/2+(f.x-c.x)*c.z,feet=h/2+(f.y-c.y)*c.z,head=feet-f.stats.height*c.z;
      const middle=(head+feet)/2;
      const shoulder=Math.max(6,f.stats.width*c.z);
      if(x+shoulder<0 || x-shoulder>w || feet<top || head>bottom)continue;
      const body={x:x-shoulder,y:head,width:2*shoulder,height:feet-head};
      bodies.push(body);
      if(x>=0 && x<=w && middle>=top && middle<=bottom)visible.push({f,x,head,feet,body});
    }
    // Reserve the closest tag position for the local player when several dogs cross.
    const me=visible.findIndex(d=>d.f.index===onlineSeat);
    if(me>0)visible.unshift(...visible.splice(me,1));
    const placed=[];
    ctx.font='bold 15px monospace';
    for(const dog of visible){
      const {f,x,head,feet}=dog,seat=seats[f.index],number=(seat.slot??f.index)+1,numberTag='P'+number;
      const badge=f.followPounce>0?6:0,height=plate+badge;
      if(bottom-top<height+gap)continue;
      const yours=f.index===onlineSeat,team=world.team(f);
      const identify=yours && (world.matchFrames<60 || f.stockLift || f.stockGuard>0);
      const custom=seat.name && seat.name!==numberTag;
      const crowded=visible.some(o=>o!==dog && Math.abs(o.x-x)<134*scale && Math.abs(o.head-head)<Math.max(44*scale,feet-head+height+gap));
      const name=identify && custom && !crowded?seat.name:numberTag+(!crowded && custom?' · '+seat.name:'');
      const label=(identify?'YOU · ':'')+(team?team[0]+' · ':'')+name;
      const width=Math.min(w-4,tagWidth(ctx,label)*scale),half=width/2;
      let below=head-9-height<top;
      const aboveTip=head-3-(f.grip?.target===f.index?18*c.z:0);
      let anchor=below?feet+2:aboveTip;
      const base=clamp(below?anchor+5:anchor-height-5,top,bottom-height);
      const left=pos=>clamp(Math.round(pos-half),2,w-width-2);
      const start=left(x);
      let pos=start,y=base;
      const clear=(p,left,row)=>left+width+gap<=p.x+.01 || left>=p.x+p.width+gap-.01 ||
        row+height+gap<=p.y+.01 || row>=p.y+p.height+gap-.01;
      // The next dog can be a platform lower than this one. Reserve space for
      // all visible bodies before positioning the first plate, even in split view.
      if(bodies.some(p=>!clear(p,start,base)) || placed.some(p=>!clear(p,start,base))){
        const obstacles=bodies.concat(placed);
        const rows=[base,clamp(aboveTip-height-5,top,bottom-height),clamp(feet+7,top,bottom-height)];
        const columns=[start,2,w-2-width];
        for(const p of obstacles){
          rows.push(p.y-height-gap,p.y+p.height+gap);
          columns.push(p.x-width-gap,p.x+p.width+gap);
        }
        let best=Infinity;
        for(const row of rows){
          if(row<top || row+height>bottom)continue;
          const lower=row+height/2>(head+feet)/2;
          const dy=lower?row-feet:head-row-height;
          const cost=dy*dy+(lower!==below?225:0);
          if(cost>=best)continue;
          for(const column of columns){
            if(column<2 || column+width>w-2)continue;
            const dx=column+half-x;
            let score=cost+dx*dx*1.4;
            if(score>=best || placed.some(p=>!clear(p,column,row)))continue;
            for(const p of bodies)if(!clear(p,column,row))score+=p===dog.body?2e6:1e6;
            if(score<best){best=score;pos=column;y=row;}
          }
        }
        below=y+height/2>(head+feet)/2;
        anchor=below?feet+2:aboveTip;
      }
      placed.push({seat:f.index,label,x:pos,y,width,height,scale,badge,yours,below,anchor,tip:x,
        tint:team?window.DogPack.teamColors[team]:seatColors[number-1]});
    }
    return placed;
  }
  function drawFighterTags(ctx,tags){
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const t of tags){
      const from=clamp(t.tip,t.x+4,t.x+t.width-4),edge=t.below?t.y:t.y+t.height;
      if(Math.abs(t.tip-from)>5 || Math.abs(t.anchor-edge)>9){
        ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(from,edge);ctx.lineTo(t.tip,t.anchor);ctx.stroke();
        ctx.strokeStyle=t.tint;ctx.lineWidth=1;ctx.stroke();
      }
    }
    for(const t of tags){
      const mid=t.x+t.width/2;
      ctx.fillStyle=t.yours?t.tint:ink;ctx.fillRect(t.x,t.y+t.badge,t.width,t.height-t.badge);
      if(t.badge){
        ctx.fillStyle=ink;ctx.fillRect(mid-12,t.y,24,6);
        ctx.fillStyle='#f4c76a';
        ctx.fillRect(mid-10,t.y+1,8,4);
        ctx.fillRect(mid+2,t.y+1,8,4);
        ctx.fillStyle=t.yours?t.tint:ink;
      }
      if(t.yours){
        const tip=clamp(t.tip,t.x+4,t.x+t.width-4),edge=t.below?t.y:t.y+t.height,dir=t.below?-1:1;
        ctx.fillRect(tip-4,edge,8,dir*2);ctx.fillRect(tip-2,edge+dir*2,4,dir*2);
      }
      ctx.save();ctx.translate(mid,t.y+(t.height+t.badge)/2);ctx.scale(t.scale,t.scale);
      ctx.fillStyle=t.yours?ink:t.tint;ctx.fillText(t.label,0,0,(t.width-4)/t.scale);ctx.restore();
    }
  }
  function scene(ctx,w,h,world,time,seats,flashes,now,markedEdge,localSeats,bottomInset,onlineSeat,fixed,topInset=0,opening=false,radarView,cameraKey=world,confirmed=world){
    const c=cameraFrame(world,w,h,now,localSeats,bottomInset,fixed,topInset,opening,cameraKey);
    const split=couchViews(world,c,w,h,now,localSeats,bottomInset,topInset,!fixed && !opening && onlineSeat==null,cameraKey);
    ctx.imageSmoothingEnabled=false;
    if(world.layout)cover(ctx,backdrop(world.layout),w,h);
    const bottom=h-Math.max(4,bottomInset||0);
    let markers;
    if(split){
      markers=[];
      for(const pane of split.panes){
        ctx.save();ctx.translate(pane.offset,0);
        ctx.beginPath();ctx.rect(0,0,pane.width,h);ctx.clip();
        const cards=drawFightView(ctx,pane.width,h,world,time,seats,flashes,now,markedEdge,onlineSeat,fixed,topInset,bottom,confirmed,pane.camera,pane.mask);
        for(const m of cards)markers.push({...m,px:m.px+pane.offset});
        ctx.restore();
      }
      ctx.save();ctx.globalAlpha=.8*split.weight;ctx.fillStyle=ink;
      ctx.fillRect(split.panes[1].offset-1,topInset,2,bottom-topInset);ctx.restore();
    }else markers=drawFightView(ctx,w,h,world,time,seats,flashes,now,markedEdge,onlineSeat,fixed,topInset,bottom,confirmed,c,0);
    if(radarView)showGroupRadar(radarView,world,c,w,h,topInset,bottom,markers,split?.panes);
    return c;
  }
  function drawFightView(ctx,w,h,world,time,seats,flashes,now,markedEdge,onlineSeat,fixed,topInset,bottom,confirmed,c,mask){
    const stage=world.layout,z=c.z,alive=world.dogs.filter(f=>!f.absent && (!mask || mask&(1<<f.index)));
    ctx.save();ctx.translate(w/2-c.x*z,h/2-c.y*z);ctx.scale(z,z);
    if(!stage){
      window.ArenaArt.draw(ctx,world.stage,time,{left:c.x-w/(2*z),right:c.x+w/(2*z),top:c.y-h/(2*z),bottom:c.y+h/(2*z)},'original',world.terrain);
    }else if(stage.id==='signal'){
      for(const p of world.terrain.slice(1,3)){
        const x=(p.x1+p.x2)/2;
        ctx.fillStyle=ink;ctx.fillRect(x-6,266,12,230);
        ctx.fillStyle='#9c9274';ctx.fillRect(x-2,273,3,217);
        ctx.fillStyle=stage.trim;ctx.fillRect(x-19,260,38,7);
        ctx.fillStyle='#344554';ctx.fillRect(x-12,p.y+10,24,17);
      }
    }
    if(stage?.id==='viaduct'){
      const deck=world.terrain[0];
      for(const [index,lamp] of world.terrain.slice(1).entries()){
        const side=index?1:-1,lip=side>0?deck.x2:deck.x1,outer=side>0?lamp.x2:lamp.x1;
        const armY=deck.y-49;
        ctx.fillStyle=ink;ctx.fillRect(lip-3,armY,6,48);ctx.fillRect(Math.min(lip,outer),armY,Math.abs(lip-outer),5);
        for(const x of [lamp.x1+4,lamp.x2-5]){
          ctx.fillStyle='#786b5d';ctx.fillRect(x,armY+5,2,lamp.y-armY-5);
        }
        const center=(lamp.x1+lamp.x2)/2;
        ctx.fillStyle=ink;ctx.fillRect(center-11,lamp.y+9,22,21);
        ctx.fillStyle='#ffbf61';ctx.fillRect(center-7,lamp.y+13,14,12);
        ctx.fillStyle='#ffecaa';ctx.fillRect(center-3,lamp.y+15,6,7);
      }
    }else if(stage?.id==='foundry'){
      const cage=world.terrain[4];
      for(const x of [cage.x1+4,cage.x2-5]){
        ctx.fillStyle='#7b615e';ctx.fillRect(x,world.terrain[2].y+14,3,cage.y-world.terrain[2].y-14);
      }
      ctx.fillStyle='#cc915d';ctx.fillRect(cage.x1,cage.y-24,24,3);ctx.fillRect(cage.x2-24,cage.y-24,24,3);
      for(const x of [cage.x1,cage.x1+20,cage.x2-24,cage.x2-4])ctx.fillRect(x,cage.y-21,4,21);
    }
    if(stage?.id==='signal'){
      const bridge=world.terrain[3];
      const cabin=(bridge.x1+bridge.x2)/2-32;
      ctx.fillStyle='#344752';ctx.fillRect(cabin,bridge.y-61,64,61);
      ctx.fillStyle='#263340';ctx.fillRect(cabin-6,bridge.y-66,76,7);
      ctx.fillStyle='#bfaa7a';ctx.fillRect(cabin+5,bridge.y-54,54,21);
      ctx.fillStyle='#445361';ctx.fillRect(cabin+30,bridge.y-54,4,21);
      for(const x of [bridge.x1+17,bridge.x2-23]){
        ctx.fillStyle='#384950';ctx.fillRect(x,bridge.y+12,8,world.terrain[0].y-bridge.y-12);
        ctx.fillStyle='#697578';ctx.fillRect(x+2,bridge.y+12,2,world.terrain[0].y-bridge.y-12);
      }
      ctx.fillStyle='#35484e';ctx.fillRect(bridge.x1,bridge.y-24,bridge.x2-bridge.x1,4);
      for(let x=bridge.x1;x<bridge.x2;x+=29)ctx.fillRect(x,bridge.y-24,3,24);
    }
    if(stage)for(const [i,p] of world.terrain.entries()){
      if(stage.id==='garden'){gardenDeck(ctx,p,i);continue;}
      if(stage.id==='wharf'){wharfDeck(ctx,p,i,time);continue;}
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
    if(world.suddenDeath){
      const halfW=w/(2*z),halfH=h/(2*z);
      window.DogFightView.drawBlastLines(ctx,world,c.x-halfW,c.y-halfH,halfW,halfH);
    }
    if(markedEdge){
      const {x,y,left}=markedEdge;
      ctx.fillStyle=ink;ctx.fillRect(x-6,y-8,12,21);
      ctx.fillStyle='#a8e6dc';ctx.fillRect(x-3,y-5,6,15);
      ctx.fillRect(left?x:x-17,y-5,17,4);
    }
    const {confirmedFinisher,finalHitArrow,finalHitBackdrop,FightView}=window.DogFightView;
    const focus=alive.find(f=>confirmedFinisher(f,confirmed));
    if(focus)finalHitBackdrop(ctx,c.x-w/(2*z),c.y-h/(2*z),w/z,h/z,focus,fixed,1);
    const holders=world.grapple?alive.filter(f=>f.grip?.owner===f.index):[];
    for(const f of alive)if(!holders.includes(f))window.DogFightView.drawFighter(ctx,f,world,time);
    for(const f of holders){
      window.DogFightView.drawFighter(ctx,f,world,time);
      window.DogFightView.gripLead(ctx,f,f.grip);
    }
    for(const d of world.projectiles)window.DogFightView.drawItem(ctx,d);
    for(const hit of flashes){
      if(hit.type==='ko')continue;
      const p=Math.max(0,(now-hit.at)/145),r=5+20*p;
      if(hit.type==='attackClash'||hit.type==='hardImpact'){
        window.DogFightView.drawEffect(ctx,{...hit,life:1-p,max:1});continue;
      }
      if(hit.ledge){
        ctx.fillStyle='#a8e6dc';
        for(let i=0;i<3;i++)ctx.fillRect(Math.round(hit.x-hit.ledge*(6+r+i*5)),Math.round(hit.y-10-i*(2+p*4)),4,4);
        continue;
      }
      if(hit.block){
        ctx.fillStyle='#a6dce9';
        for(const dir of [-1,1]){
          ctx.fillRect(hit.x-hit.block*r*.55,hit.y+dir*r*.72,5,3);
          ctx.fillRect(hit.x-hit.block*r*.85,hit.y+dir*(r*.72+3),3,3);
        }
        continue;
      }
      if(hit.heavy){
        window.DogFightView.drawEffect(ctx,{type:'impact',x:hit.x,y:hit.y,face:hit.face,life:1-p,max:1,
          size:62*(.65+.35*(hit.power ?? 1)),color:'#f4c76a'});
        if(!hit.sweet)continue;
      }
      if(hit.sweet){
        const x=Math.round(hit.x),y=Math.round(hit.y),arm=Math.round(9*(1-p))+2,reach=Math.round(r+4);
        ctx.fillStyle='#fff5b9';
        for(const dir of [-1,1]){
          ctx.fillRect(x+dir*reach-arm/2,y-2,arm,4);
          ctx.fillRect(x-2,y+dir*reach-arm/2,4,arm);
        }
        ctx.fillStyle='#ff9e58';ctx.fillRect(x-3,y-3,6,6);
        continue;
      }
      ctx.fillStyle=hit.parry?'#b3f8ef':'#ffd781';
      for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.fillRect(Math.round(hit.x+Math.cos(a)*r)-3,Math.round(hit.y+Math.sin(a)*r)-3,6,6);}
    }
    if(focus)for(const f of alive)if(confirmedFinisher(f,confirmed))finalHitArrow(ctx,f,f.tumble.finalAim || f.prev);
    ctx.restore();
    const markers=groupInsets(world,c,w,h,topInset,bottom,onlineSeat,mask);
    for(const hit of flashes)if(hit.type==='ko' && (!mask || mask&(1<<hit.seat))){
      const number=seats[hit.seat]?.slot??hit.seat;
      const unit=Math.max(2,Math.round(Math.min(w,bottom-topInset)/160)),inset=unit*6;
      const vertical=hit.zone==='top' || hit.zone==='bottom';
      const x=vertical?clamp(w/2+(hit.x-c.x)*z,inset,w-inset):hit.zone==='left'?inset:w-inset;
      const y=vertical?(hit.zone==='top'?topInset+inset:bottom-inset):clamp(h/2+(hit.y-c.y)*z,topInset+inset,bottom-inset);
      if(FightView.quietHits){
        ctx.fillStyle=seatColors[number];ctx.fillRect(x-unit*2,y-unit*2,unit*4,unit*4);continue;
      }
      // A short, seat-colored burst stays inside the playable area even when the blast line is off camera.
      ctx.save();ctx.translate(Math.round(x),Math.round(y));
      ctx.rotate(({left:Math.PI,top:-Math.PI/2,bottom:Math.PI/2})[hit.zone] || 0);
      ctx.scale(unit,unit);ctx.globalAlpha=clamp((360-(now-hit.at))/160,0,1);
      for(const [tint,width] of [[ink,3],[seatColors[number],2],['#fff3cc',1]]){
        ctx.fillStyle=tint;
        ctx.fillRect(-11,-width,15,width*2);
        for(const side of [-1,1])for(let i=0;i<3;i++)ctx.fillRect(-7+i*2,side*(4-i)-width,3,width*2);
      }
      ctx.restore();
    }
    ctx.save();
    drawFighterTags(ctx,fighterTags(ctx,world,seats,c,w,h,topInset,bottom,onlineSeat,mask));ctx.restore();
    for(const m of markers){
      const seat=seats[m.f.index],number=(seat.slot??m.f.index)+1;
      const team=world.team(m.f),color=team?window.DogPack.teamColors[team]:seatColors[number-1],label=m.f.index===onlineSeat?'YOU · P'+number:'P'+number+' '+window.DogPack.roster[seat.dog].name;
      const {recoveryInset,FightView}=window.DogFightView;
      ctx.save();ctx.translate(Math.round(m.px),Math.round(m.py));ctx.scale(m.scale,m.scale);
      recoveryInset.draw(FightView.prototype,ctx,world,{f:m.f,px:0,py:0,shelf:lowerShelf(m.f,world.terrain)},time,label,color,14);
      // Point back at the dog even when two portraits have to separate along one edge.
      const dx=m.x-m.px,dy=m.y-m.py;
      const rim=Math.min(recoveryInset.width/(2*Math.abs(dx)),recoveryInset.height/(2*Math.abs(dy)));
      ctx.translate(Math.round(dx*rim),Math.round(dy*rim));ctx.rotate(Math.atan2(dy,dx));
      ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(-2,-4);ctx.lineTo(-2,4);ctx.fill();
      ctx.restore();
    }
    return markers;
  }
  function wharfFilm(ctx,reach,time,ending){
    const ease=n=>{n=clamp(n,0,1);return n*n*(3-2*n);};
    const r=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);};
    const pier=(x1,x2)=>wharfDeck(ctx,{x1,x2,y:0},0,time);
    const cast=(id,x,y,face,pose='idle')=>animal(ctx,id,Math.round(x),Math.round(y),{pose,time,face,scale:1});
    const parcel=(x,y,opened)=>{
      if(opened){
        r('#d7a779',x-16,y-3,32,3);r('#ae765c',x-20,y-8,8,5);r('#efcc91',x+13,y-7,8,5);
      }else{
        r(ink,x-11,y-17,22,17);r('#d8ad78',x-9,y-15,18,13);r('#b9574a',x-2,y-15,4,14);
        r('#f0ce97',x-8,y-13,5,2);
      }
    };
    if(!ending){
      const push=ease((time-1.6)/2.5),boat=-90+push*56,hop=clamp((time-.6)/1,0,1);
      const pip=-169+ease(time/.6)*24+hop*92+push*56;
      const feet=-Math.sin(hop*Math.PI)*37+hop*8;
      pier(-reach,-115);pier(116,reach);wharfDeck(ctx,{x1:boat,x2:boat+140,y:8},2,time);
      cast('fern',boat+101,8,-1);cast('brisket',150,0,-1);cast('clover',224,0,-1);
      cast('pip',pip,feet,1,hop>0&&hop<1?'jump':time<.6?'run':'idle');parcel(pip+17,feet-20,false);
    }else{
      const arrival=ease(time/2),boat=-223+arrival*113,handoff=ease((time-2.1)/.85);
      pier(55,reach);wharfDeck(ctx,{x1:boat,x2:boat+157,y:7},2,time);
      cast('fern',boat+48,7,1);cast('pip',boat+129+handoff*44,7-7*handoff,1);
      cast('otis',138,0,-1,time>3.5?'win':'idle');
      if(time<3.2)parcel(boat+147+handoff*57, -18+handoff*6,false);
      else{
        parcel(96,0,true);
        const lift=ease((time-3.2)/.65),ring=Math.sin(Math.max(0,time-3.85)*7)*Math.exp(-Math.max(0,time-4)*.6);
        ctx.save();ctx.translate(111,-6-40*lift);ctx.rotate(ring*.4);
        r('#714d38',-2,-6,5,7);r('#ffdc81',-5,0,10,3);r('#df9e4d',-8,3,16,8);
        r('#ffe298',-11,10,22,4);r('#9e6a4c',-2,14,5,4);ctx.restore();
      }
    }
  }
  function lanternFilm(canvas,act,seconds,ending=false,captionInset=0){
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,bridge=act===0;
    const dawn=act===2,map=window.DogPack.stages[act===3?'wharf':bridge?'viaduct':dawn?'signal':'foundry'];
    const bg=backdrop(map),scale=Math.max(w/bg.width,h/bg.height);
    ctx.imageSmoothingEnabled=false;ctx.drawImage(bg,(w-bg.width*scale)/2,(h-bg.height*scale)/2,bg.width*scale,bg.height*scale);
    // Only the scenery extends on ultrawide. Both actors stand inside the same safe frame.
    const approach=ending?clamp(seconds/2,0,1):0;
    const safeH=Math.max(1,h-captionInset),z=Math.min(w/(540-180*approach),h/(340-35*approach),safeH/170);
    const floor=Math.min(h*.6,safeH*.66+z*17),center=w*.5-approach*38*z;
    ctx.save();ctx.translate(center,floor);ctx.scale(z,z);
    const r=(c,x,y,ww,hh)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),ww,hh);};
    const reach=Math.ceil(Math.max(w-center,center)/z);
    if(act===3){wharfFilm(ctx,reach,seconds,ending);ctx.restore();return;}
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
  Object.assign(window.DogPack,{scene,lanternFilm,stageTicket,cameraFrame,couchViews,fighterTags,groupInsets,radarMarkers,radarSpot});
})();
