(() => {
  'use strict';
  const original=window.DogArt;
  const ink='#211e32';
  const {tile,makeTable}=original;
  const palettes=(colors)=>['#a6ca70','#e4a4af','#86d2d4','#f3c665'].map(R=>makeTable({...colors,R,r:'#566343'}));
  const skins={
    fern:{id:'fern',base:'pip',tables:palettes({L:'#b79076',l:'#9a7163',H:'#d4b292',C:'#684d49',c:'#805e52',W:'#f3dcba',w:'#d6bb9e'}),
      poses:{fernneutral:'pipDewclaw',fernside:'pipPounce',fernup:'pipHopper',ferndown:'pipGrassSkid',fernLance:'pipStampKick'},
      parts:{headAt:[-9,-34],bodyAt:[-11,-22],
        head:tile(`......###### ....##llLHHH## ...#clLLHHHHWW## ..#cclLLLLHWWWWW# .#cclLLLLLWWWWWWW# .#cclllLLlLWWWWWWW# .#clllLLllLWWWWWWWW# ..#cllllLLWWWWWWWWWW## ..#llllLLWWWWWWWWWWWWw### ...#lLLLWWWWWWWWWWWWwwWWW## ....#llWWWWWWWWWWWWWwwWWWWW# .....#lWWWWWWWWWWWWwwwwwww# ......#wwWWWWWWWWwww###### .......##wwWWWwww### .........########`),
        ears:[[11,-6,tile('..### .#lLH# .#lLL# #ccll# #cCll# #ccl# .###')],[-5,-4,tile('..####### .#lLHLllC## #clLLlCC##. #ccClC##... .#Ccc#..... ..#Cl#..... ...#C#..... ....#......')]],
        face:[[23,8,tile('.### #nn## .###')],[11,10,tile('..c.c.........# .c........####. ....######.....')]],
        tailAt:[-25,-23],tail:tile('## #w# .#w# ..#w# ...#wl# ....#wl## .....#cll## .......#clll### .........#cllll## ...........#####')}},
    otis:{id:'otis',base:'brisket',tables:palettes({B:'#88939a',b:'#697781',I:'#d8d7c9',i:'#a6afb0',W:'#f4e5c8',w:'#d4c9b5'}),
      poses:{otisneutral:'brisketClinch',otisside:'brisketCharge',otisup:'brisketCannon',otisdown:'brisketQuake',otisRake:'brisketCharge'},
      parts:{ears:[[16,-2,tile('..###### .#bBiiIB## #bBiiIiiiB# .#BiiWWiiB# ..#biWiBB# ...#iBB# ....###')],[-4,0,tile('.....##### ...##iiIIB## ..#iiIWWWiIB# .#iBIWWiiIiB# #bBiWiiWiIB# #biIWiIBiB# .#biIIBbB# ..#biBBb# ...#bBb# ....#B# .....#')]],
        face:[[1,-3,tile('.....#####...#### .....#iIWW#####iI## ..###iIWWWWIIiIWWW## .#biIIWWWIIWWWWIIWWW# #biIWWIIWWWWIIiWWWiii# .#iIWiiWWiiWiIWiIWii# ..#iiWiWiIiWiiIWiWi# ...#iiBWiIBWiIB#iW# ....#B#iB#iiBB#.#i# .....#.#..#iB#...# ...........##')],[20,10,tile('..#### .#nnnn## #knnn### .##k### ...###')],[5,14,tile('.wWiiWWWwwwwWIw# wWWWiiWwwwwwWWWw# .wwWWWWWWWWWWww# ..#wwWWWWWWwwW# ...#wWwwWwww#W# ....#w##wWw#.## .....#..#w#...# .........#')]],
        tailAt:[-23,-20],tail:tile('...#### ..#iIIW# .#iWWIWi# #biWIWiB# #bIiiIIB# .#BiIIB## ..##BIB# ....###')}}
  };
  function animal(ctx,kind,x,y,options={}){
    const skin=skins[kind];
    if(!skin)return original.draw(ctx,kind,x,y,options);
    return original.draw(ctx,skin.base,x,y,{...options,skin,pose:skin.poses[options.pose]||options.pose});
  }
  window.DogArt={...original,draw:animal};
  const scenes=new Map();
  function backdrop(stage){
    if(scenes.has(stage.name))return scenes.get(stage.name);
    const c=document.createElement('canvas');c.width=480;c.height=230;
    const ctx=c.getContext('2d'),r=(col,x,y,w,h)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h);};
    const bridge=stage.name===window.DogPack.stages.viaduct.name;
    r(stage.sky,0,0,480,230);r(bridge?'#40516a':'#574056',0,88,480,30);r(bridge?'#69747c':'#885c69',0,118,480,65);
    for(let i=0;i<65;i++)r('#c5b4a0',(i*89+17)%480,(i*i*23+11)%91,1,1);
    r('#eed6a6',347,22,17,17);r('#eed6a6',344,25,23,11);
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
    scenes.set(stage.name,c);return c;
  }
  function scene(ctx,w,h,world,time,seats,flashes,now){
    const stage=world.layout;
    ctx.imageSmoothingEnabled=false;ctx.drawImage(backdrop(stage),0,0,w,h);
    const alive=world.dogs.filter(f=>!f.absent);
    if(!alive.length)return;
    const bounds=world.blastBounds(), minX=Math.max(bounds.left,Math.min(...alive.map(f=>f.x))-155),maxX=Math.min(bounds.right,Math.max(...alive.map(f=>f.x))+155);
    const top=Math.min(115,...alive.map(f=>f.y-150)),bottom=Math.max(550,...alive.map(f=>f.y+60));
    const z=Math.min(w/Math.max(730,maxX-minX),h/Math.max(430,bottom-top)),cx=(minX+maxX)/2;
    ctx.save();ctx.translate(w/2-(cx*z),h/2-((top+bottom)/2*z));ctx.scale(z,z);
    for(const [i,p] of stage.terrain.entries()){
      const width=p.x2-p.x1,depth=p.thin?14:48;
      ctx.fillStyle=ink;ctx.fillRect(p.x1-3,p.y,width+6,depth+5);ctx.fillStyle=stage.steel;ctx.fillRect(p.x1,p.y+4,width,depth-5);
      ctx.fillStyle=stage.trim;ctx.fillRect(p.x1,p.y,width,4);
      for(let x=p.x1+10;x<p.x2-5;x+=32){ctx.fillStyle=i?'#81938a':'#272a39';ctx.fillRect(x,p.y+9,i?4:18,i?3:17);}
      if(!p.thin)for(let x=p.x1+48;x<p.x2;x+=185){
        ctx.fillStyle=ink;ctx.fillRect(x,p.y+depth,18,300);ctx.fillRect(x-10,p.y+depth,38,14);
      }
    }
    for(const f of alive){
      window.DogFightView.drawFighter(ctx,f,world,time);
      ctx.font='bold 15px monospace';ctx.textAlign='center';ctx.fillStyle=ink;
      const name=seats[f.index].name||'P'+(f.index+1),y=f.y-f.stats.height-21;
      const width=Math.ceil(ctx.measureText(name).width)+12;ctx.fillRect(f.x-width/2,y-14,width,19);
      ctx.fillStyle=['#ffd580','#9ce5ed','#c8eaa2','#f3aebb'][f.index];ctx.fillText(name,f.x,y);
    }
    for(const d of world.projectiles)window.DogFightView.drawItem(ctx,d);
    for(const hit of flashes){
      const p=Math.max(0,(now-hit.at)/145),r=5+20*p;
      ctx.fillStyle=hit.parry?'#b3f8ef':'#ffd781';
      for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.fillRect(Math.round(hit.x+Math.cos(a)*r)-3,Math.round(hit.y+Math.sin(a)*r)-3,6,6);}
    }
    ctx.restore();
  }
  function lanternFilm(canvas,act,seconds){
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,bridge=act===0;
    const map=window.DogPack.stages[bridge?'viaduct':'foundry'];
    ctx.imageSmoothingEnabled=false;ctx.drawImage(backdrop(map),0,0,w,h);
    // Only the scenery extends on ultrawide. Both actors stand inside the same safe frame.
    const z=Math.min(w/540,h/340),floor=h*.60,center=w*.5;
    ctx.save();ctx.translate(center,floor);ctx.scale(z,z);
    const r=(c,x,y,ww,hh)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),ww,hh);};
    const reach=Math.ceil(w/z/2);
    if(bridge){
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
    animal(ctx,'fern',x,0,{pose:advance<1?'run':'idle',time:seconds,scale:1.23,face:1});
    animal(ctx,bridge?'clover':'otis',90,0,{pose:'idle',time:seconds,scale:1.22,face:-1});
    const lamp=bridge?64:-54;
    r(ink,lamp,-39,12,19);r('#fee497',lamp+2,-35,8,9);r('#fff3c4',lamp+4,-33,4,6);
    r('#a3aaba',lamp+3,-42,6,3);
    ctx.restore();
  }
  Object.assign(window.DogPack,{scene,lanternFilm});
})();
