/* The east line, the brake van and the clockbag, on the film's native pixel grid. */
(() => {
  'use strict';
  const {c, plate, dog, steam, train, stationClock, bell, envelope, lamp, ease} = window.DispatchFilmArt;
  function riverside(p, view, scroll, dawn) {
    const sky=dawn?'#797687':'#202b44', water=dawn?'#787e86':'#344660';
    p.rect(view.left,view.top,view.right-view.left,view.bottom-view.top,sky);
    const bank=plate('east-bank-'+dawn,320,158,q=>{
      for(let i=0;i<39;i++) q.rect((i*89)%319,(i*i*11)%72,1+i%2,1,dawn?'#baac9c':'#9894a4');
      q.oval(245,38,12,12,dawn?'#f0bd8d':'#d1ccb0');
      q.oval(240,34,10,10,sky);
      for(let i=0;i<17;i++){
        const x=i*20-5,h=(i*13)%21;
        q.poly([x,112,x,88-h,x+8,81-h,x+17,87-h,x+17,112],dawn?'#686b7d':'#384461');
        q.rect(x+3,91-h,2,3,i%4?sky:c.sand);
      }
      q.rect(0,109,320,49,water);
      for(let i=0;i<55;i++) q.rect(i*31%320,112+(i*17%44),2+i%7,1,dawn?'#9b9693':'#4a5d73');
      for(let x=0;x<320;x+=40){
        q.path([x,105,x+18,87,x+38,104],dawn?'#565a68':'#2e394e',2);
        q.rect(x,104,40,4,c.night); q.rect(x+18,107,4,13,c.night);
      }
    });
    const offset=Math.round(scroll)%320;
    for(let x=320*Math.floor((view.left+offset)/320)-offset;x<view.right;x+=320) p.image(bank,x,0);
    p.rect(view.left,156,view.right-view.left,Math.max(0,view.bottom-156),water);
  }
  function van(p,x,y) {
    const carriage=plate('east-mail-van',112,44,q=>{
      q.rect(1,6,110,30,c.ink);q.rect(4,8,104,24,c.green);
      q.poly([0,7,5,2,101,0,111,4,111,7],c.slate);
      q.path([4,4,98,2,105,4],c.steel,2);
      for(let i=8;i<100;i+=16){
        q.rect(i,10,11,9,c.ink);q.rect(i+1,11,9,5,c.navy);q.rect(i+2,11,2,3,c.steel);
      }
      q.rect(1,24,110,1,c.ochre);q.rect(2,32,108,3,c.night);
      for(const wheel of [17,30,83,96]){q.oval(wheel,36,6,6,c.ink);q.oval(wheel,36,3,3,c.slate);}
    });
    p.image(carriage, x,y);
  }
  function semaphore(p,x,y,red,lower) {
    p.rect(x-3,y-68,6,71,c.ink);p.rect(x-1,y-65,2,65,c.steel);
    const endY=y-73+Math.round(lower*17);
    p.line(x,y-55,x+24,endY,c.ink,5);p.line(x+3,y-55,x+23,endY+1,c.coral,3);
    p.rect(x-7,y-63,13,21,c.ink);p.oval(x,y-57,4,4,red?c.coral:c.brick);p.oval(x,y-47,4,4,red?c.green:c.mint);
  }
  function bankEdge(p,v,y) {
    p.rect(v.left,y,v.right-v.left,Math.max(0,v.bottom-y),c.night);
    p.rect(v.left,y,v.right-v.left,2,c.wheat);
    for(let x=Math.floor(v.left/24)*24;x<v.right;x+=24)p.path([x,y+3,x-3,y+9,x+14,y+9],c.slate);
  }
  window.DispatchFilms.nightmail=(p,part,t,v)=>{
    riverside(p,v,t*(part?9:2),false);
    if(!part){
      const x=197-135*ease(0,5.3,t);
      for(let i=-1;i<4;i++) van(p,x+i*113,112);
      p.image(train(),x+112,89,99,60);
      steam(p,x+182-t*2,90,42,11,'#576777','#8b9596');
      bankEdge(p,v,146);semaphore(p,44,146,false,0);
      dog(p,'clover',99,146,.8,1,'idle',.5,t);
    }else{
      bankEdge(p,v,160);
      for(let i=-1;i<4;i++)van(p,144+i*113,107);
      const f=ease(1.6,4.7,t),rise=Math.sin(f*Math.PI)*36;
      const x=83+93*f,y=158-50*f-rise;
      const disc=ease(.8,3.3,t);
      p.oval(87+124*disc,133-35*disc-32*Math.sin(disc*Math.PI),7,2,c.aqua);
      dog(p,'clover',x,y,.82,1,f===1?'land':f?'jump':'idle',f,t);
      semaphore(p,264,143,false,.15);
    }
  };
  function ring(p,x,y,age){
    if(age<0 || age>.62)return;
    for(const face of [-1,1]){
      const dx=face*(19+age*28);
      p.path([x+dx,y-7,x+dx+face*3,y-3,x+dx+face*3,y+4,x+dx,y+8],age<.35?c.white:c.sand,age<.25?2:1);
    }
  }
  function tower(p,v,t){
    const x=151;
    for(const post of [97,199]){
      p.rect(post,30,9,119,c.ink);p.rect(post+1,31,3,117,c.rust);
      p.line(post+4,63,x,34,c.ink,5);
      p.rect(post-2,139,13,9,c.navy);
    }
    p.rect(80,27,145,10,c.ink);p.rect(82,30,141,3,c.ochre);
    p.rect(90,36,125,2,c.rust);
    const strike=t<1.1?t-.4:t-1.1;
    const tug=Math.max(0,1-Math.abs(strike)*4);
    const swing=strike>=0?Math.sin(strike*12)*Math.exp(-3*strike)*8:0;
    p.image(bell(),x-20+swing,36);
    ring(p,x,56,t-.4);ring(p,x,56,t-1.1);
    p.line(x+swing,65,135,104+10*tug,c.brick,3);
    p.line(x+swing,65,135,104+10*tug,c.gold);
    p.oval(136,108+10*tug,4,4,c.ochre);
    dog(p,'pip',117,149,1,1,t<1.5?'pipCollarTagHold':'idle',tug,t);
    for(let i=0;i<4;i++){
      const u=(t*.13+i*.22)%1,px=v.left+u*(v.right-v.left);
      const y=94-40*u+5*Math.sin(i+t*3);
      p.path([px-4,y-2,px,y,px+4,y-2],c.night);
    }
  }
  function morning(p,v,t,cast){
    const day=cast?1:ease(0,4,t);
    p.rect(v.left,v.top,v.right-v.left,v.bottom-v.top,'#8a8499');
    for(const [i,tone] of ['#bc8e93','#e7a17f','#ffc47d','#ffe4a6'].entries())
      p.rect(v.left,21+i*22-day*15,v.right-v.left,106,tone);
    p.oval(225,105-47*day,28,28,c.cream);
    for(let i=Math.floor(v.left/24)-1;i<v.right/24+1;i++){
      const x=i*24,y=89+Math.abs(i*17%31);
      p.poly([x,y+7,x+10,y-4,x+24,y+6,x+24,143,x,143],c.violet);
      p.rect(x+10,y+14,3,5,day>.55?c.wheat:c.navy);
    }
    const trainX=cast?390:500*ease(3.6,8,t)-110;
    p.image(train(),trainX,88,91,54);
    for(let i=1;i<=4;i++)van(p,trainX-i*111,101);
    bankEdge(p,v,143);
    for(const [i,x] of [60,160,260].entries()){
      p.rect(x-3,63,6,80,c.night);p.rect(x-1,62,2,79,c.steel);
      const at=1.5+.9*i,drop=cast?1:ease(at-.72,at,t),y=19+43*drop;
      p.oval(x,62,17,17,c.ink);p.oval(x,62,14,14,c.slate);
      stationClock(p,x,y,13);
      // The old station clocks all stop at six when the first train arrives.
      p.oval(x,y,8,8,c.wheat);
      const a=(1-drop)*(i+1)*Math.PI*2;
      p.line(x,y,x+Math.sin(a)*8,y-Math.cos(a)*8,c.ink,2);
      p.line(x,y,x,y+5,c.ink,2);p.oval(x,y,1,1,c.rust);
      if(!cast)ring(p,x,y,t-at);
    }
    for(let x=320*Math.floor(v.left/320);x<v.right;x+=320){lamp(p,x+24,125);lamp(p,x+300,125);}
    if(!cast){
      const u=ease(.1,7.6,t);
      dog(p,'noodle',54+u*184,145,.73,1,'run',u,t);
      dog(p,'clover',86+u*182,145,.76,1,'run',u,t);
      p.image(envelope(),94+u*182,109+2*Math.sin(t*9),18,13);
      return;
    }
    ['fern','brisket','pip','clover','noodle','otis'].forEach((id,i)=>{
      const face=i<3?1:-1,beat=t-i*.5,run=ease(-.4,1.3,beat);
      const x=38+49*i-face*run*(1-run)*36;
      const hop=beat>0 && beat<.66?Math.sin(beat*Math.PI/.66)*16:0;
      dog(p,id,x,146-hop,(id==='otis'||id==='brisket') ? .59 : .69,face,
        hop?'jump':beat>.64?'win':'idle',ease(.6,1.6,beat),t+i*.3);
    });
    const mail=ease(2.6,4.5,t),x=131+39*mail,y=112-26*Math.sin(mail*Math.PI);
    p.image(envelope(),x,y,20,14);ring(p,160,62,t-5.6);ring(p,160,62,t-6.3);
  }
  window.DispatchFilms.firstlight=(p,part,t,v)=>{
    if(part>=3){morning(p,v,t,part===4);return;}
    riverside(p,v,0,true);
    if(part===1){bankEdge(p,v,148);tower(p,v,t);return;}
    bankEdge(p,v,148);
    if(!part){
      const brake=ease(0,4,t),x=25+70*brake;
      p.line(79,128,232,93,c.ink,2);
      steam(p,x+74-14*brake,83,28+10*brake,9,c.smoke,c.wheat);
      p.image(train(),x,86,102,62);
      van(p,x-111,107);semaphore(p,235,148,t>.9,ease(.7,1.5,t));
      dog(p,'clover',210,150,.76,1,'land',brake,t);
      dog(p,'noodle',80,151,.7,1,t<2?'run':'idle',brake,t);
    }else{
      dog(p,'clover',104,150,.85,1,'idle',.5,t);
      dog(p,'noodle',215,151,.78,-1,'idle',.5,t);
      const lift=ease(1.7,3.8,t);
      p.poly([135,153,132,142,140,127,145,125,142,119,158,118,156,125,166,130,174,148,171,153],c.brick);
      p.path([136,146,142,132,149,127,160,132,169,147],c.ochre,2);
      for(const [x,y,r] of [[143,134,5],[161,131,6],[151,127,8]]){
        const cy=y-lift*(151-x/2)*.16;
        stationClock(p,x,cy,r);
        p.line(x,cy,x+Math.sin(t*2)*r*.6,cy-Math.cos(t*2)*r*.6,c.ink);
      }
    }
  };
})();
