(() => {
  'use strict';
  const {clamp,topBlastY}=window.DogFight;
  // Keep the landing in shot when two dogs contest a roof, including the gap between Laundry Line's decks.
  function duel(view,width,height,dt,world,snap){
    const [a,b]=world.dogs;
    if(!a.stocks || !b.stocks || a.absent || b.absent || a.stockLift || b.stockLift || world.end!==null)return false;
    const portrait=width<height*1.08;
    let lipX,lipY,inward,best=Infinity;
    for(const f of world.dogs){
      const other=f===a?b:a;
      for(const p of world.terrain){
        if(p.thin)continue;
        const left=f.x<(p.x1+p.x2)*.5,lip=left?p.x1:p.x2;
        const outside=(f.x-lip)*(left?-1:1),altitude=f.y-p.y;
        if(outside < -52 || outside>225 || altitude < -108 || altitude>204 || Math.abs(other.x-lip)>285)continue;
        const distance=Math.abs(outside)+Math.abs(altitude)*.55;
        if(distance<best){best=distance;lipX=lip;lipY=p.y;inward=left?1:-1;}
      }
    }
    if(lipX===undefined && !portrait)return false;
    // Beyond the playable exchange the wide camera and blast radar take over.
    if(Math.min(a.x,b.x)<-45 || Math.max(a.x,b.x)>world.stageWidth+45 ||
       Math.min(a.y,b.y)<-35 || Math.max(a.y,b.y)>705 || world.suddenDeath)return false;
    let left=Math.min(a.x-a.stats.width,b.x-b.stats.width)-24;
    let right=Math.max(a.x+a.stats.width,b.x+b.stats.width)+24;
    let top=Math.min(a.y-a.stats.height,b.y-b.stats.height)-47,bottom=Math.max(a.y,b.y)+18;
    if(lipX!==undefined){
      left=Math.min(left,lipX,lipX+inward*96);right=Math.max(right,lipX,lipX+inward*96);
      top=Math.min(top,lipY-38);bottom=Math.max(bottom,lipY+38);
    }
    const span=right-left,rise=bottom-top;
    const target=Math.min(portrait?2.12:1.62,width/Math.max(portrait?346:680,span+126),height/(rise+208));
    const blend=snap?1:1-Math.exp(-dt*(target<view.zoom?8:3.5));
    // Follow launch velocity just enough to leave space in front of the action.
    const aimX=(left+right)*.5+clamp((a.vx+b.vx)*.052,-48,48);
    const aimY=(top+bottom)*.5-15+clamp((a.vy+b.vy)*.036,-30,30);
    view.zoom=Math.min(view.zoom+(target-view.zoom)*blend,width/(span+38),height/(rise+82));
    const halfW=width/(2*view.zoom),halfH=height/(2*view.zoom);
    view.cx=clamp(view.cx+(aimX-view.cx)*blend,right-halfW+18,left+halfW-18);
    view.cy=clamp(view.cy+(aimY-view.cy)*blend,bottom-halfH+40,top+halfH-40);
    return true;
  }
  function frame(view,width,height,dt,world,resized,focus,steady,winner){
    const [a,b]=world.dogs,koTest=world.freshnessPractice?.koTest,survival=world.survivalPractice;
    if(winner && !view.fixed && !steady){
      // Let the exit read first, then settle on the surviving dog below the finish call.
      if(view.outroFrames<6 && !resized)return;
      const target=Math.min(2.2,width/420,height/310);
      const blend=resized?1:1-Math.exp(-dt*5);
      view.zoom+=(target-view.zoom)*blend;
      view.cx+=(winner.x-view.cx)*blend;
      view.cy+=(winner.y-winner.stats.height*.5-height*.10/target-view.cy)*blend;
      return;
    }
    if(!view.fixed && !focus && world.suddenDeath?.ceiling!==undefined && world.suddenDeath.frames>600){
      const box=world.blastBounds();
      const left=Math.min(box.left,a.x-a.stats.width,b.x-b.stats.width)-20;
      const right=Math.max(box.right,a.x+a.stats.width,b.x+b.stats.width)+20;
      const top=Math.min(box.top,a.y-a.stats.height,b.y-b.stats.height)-24;
      const bottom=Math.max(box.bottom,a.y,b.y)+20;
      const zoom=Math.min(1.85,width*.94/(right-left),height*.79/(bottom-top));
      const blend=resized?1:1-Math.exp(-dt*(zoom<view.zoom?5:3));
      view.zoom+=(zoom-view.zoom)*blend;
      view.cx+=((left+right)/2-view.cx)*blend;
      view.cy+=((top+bottom)/2-view.cy)*blend;
      return;
    }
    if(!view.fixed && !focus && !world.bells && !koTest && !survival && duel(view,width,height,dt,world,resized))return;
    const spread=Math.abs(a.x-b.x),vertical=Math.abs(a.y-b.y);
    const off=a.x<155 || a.x>1045 || a.y>490 || a.y<80 || b.x<155 || b.x>1045 || b.y>490 || b.y<80;
    const wideShot=Math.min(1,width/1200,height/675);
    let targetZoom = world.bells ? Math.min(width/1060,height/580,1.5) : off || view.fixed ? wideShot :
      clamp(Math.min(width / (spread + 505), height / (vertical + 345)), wideShot, 1.5);
    let launchCenterY, survivalX;
    if (koTest) {
      const floorY = world.terrain[0].y, scale = view.pixelRatio;
      // Keep the roof and blast line clear of the score and menu on small screens.
      const above = clamp(80 * scale, height * 0.11, height * 0.24);
      const below = clamp(78 * scale, height * 0.13, height * 0.22);
      targetZoom = Math.min(width / 575, (height - above - below) / (floorY - topBlastY));
      launchCenterY = (floorY + topBlastY) / 2 + (below - above) / (2 * targetZoom);
    }
    if (survival) {
      const edge = survival.dir > 0 ? world.stageWidth + 115 : -115, floor = world.terrain[survival.ground];
      const inner = survival.lip - survival.dir * 183, outer = edge + survival.dir * 54;
      const high = Math.min(floor.y - 245, a.y - a.stats.height - 78), low = Math.max(floor.y + 88, a.y + 52);
      targetZoom = Math.min(1.45, width / Math.abs(outer - inner), height / (low - high + 152));
      survivalX = (inner + outer) / 2;
      launchCenterY = (low + high) / 2 - 18;
    }
    let focusX,focusY;
    if (focus && !steady && !view.fixed) {
      const left = Math.min(a.x-a.stats.width,b.x-b.stats.width), right = Math.max(a.x+a.stats.width,b.x+b.stats.width);
      const top = Math.min(a.y-a.stats.height,b.y-b.stats.height), bottom = Math.max(a.y,b.y);
      focusX = (right+left)/2;
      focusY = (top+bottom)/2;
      targetZoom = Math.min(2.55,width/(right-left+248),height/(bottom-top+232));
    }
    const blend = resized ? 1 : view.finishReturn && !steady ? 1-Math.exp(-dt*(focus ? 18 : 12)) :
      koTest || survival || world.bells ? 1 : 1 - Math.exp(-dt * (targetZoom < view.zoom ? 7.5 : 4));
    view.zoom += (targetZoom - view.zoom) * blend;
    const halfW = width / (2 * view.zoom), halfH = height / (2 * view.zoom);
    const centerX = world.bells ? 600 : survival ? survivalX : koTest ? world.freshnessPractice.marks[0] + (a.kind === 'clover' ? 176 : 89) :
      halfW >= 600 ? 600 : clamp((a.x + b.x) / 2, halfW, 1200 - halfW);
    const centerY = world.bells ? 324 : koTest || survival ? launchCenterY : halfH >= 337.5 ? 337.5 : clamp((a.y + b.y) / 2 - 67, halfH, 675 - halfH);
    view.cx += ((focusX ?? centerX) - view.cx) * blend;
    view.cy += ((focusY ?? centerY) - view.cy) * blend;
    if (focus && !steady && !view.fixed) {
      view.cx = clamp(view.cx, Math.max(a.x+a.stats.width,b.x+b.stats.width)-halfW+34,
        Math.min(a.x-a.stats.width,b.x-b.stats.width)+halfW-34);
      view.cy = clamp(view.cy, Math.max(a.y,b.y)-halfH+32, Math.min(a.y-a.stats.height,b.y-b.stats.height)+halfH-48);
    }
  }
  function recoveryLip(f,terrain) {
    if (f.ground>=0 || f.ledge) return null;
    let nearest=null, best=Infinity;
    for (const floor of terrain) {
      if (floor.thin) continue;
      if (f.x>=floor.x1 && f.x<=floor.x2 && f.y<=floor.y+5) return null;
      const inward=f.x<(floor.x1+floor.x2)/2?1:-1;
      const x=inward===1?floor.x1:floor.x2;
      const distance=(x-f.x)**2+(floor.y-f.y)**2;
      if (distance<best) {
        best=distance;
        nearest={x,y:floor.y,inward};
      }
    }
    return nearest;
  }

  const cardWidth=90, cardHeight=62, footer=16;
  function drawInset(view,ctx,world,marker,time,label,color) {
    const f=marker.f, lip=recoveryLip(f,world.terrain);
    let feetX=cardWidth/2, feetY=39;
    ctx.save();
    ctx.translate(Math.round(marker.px-cardWidth/2),Math.round(marker.py-cardHeight/2));
    ctx.fillStyle='#252337';
    ctx.fillRect(0,0,cardWidth,cardHeight);
    ctx.fillStyle='#3a3b50';
    ctx.fillRect(2,2,cardWidth-4,cardHeight-footer-2);
    ctx.save();
    ctx.beginPath();ctx.rect(2,2,cardWidth-4,cardHeight-footer-2);ctx.clip();
    if (lip) {
      const dx=lip.x-f.x, dy=lip.y-f.y;
      // Keep room for ears above the paws and the platform face below its lip.
      const scale=Math.min(.52,50/Math.max(1,Math.abs(dx)),(dy>0?11:20)/Math.max(1,Math.abs(dy)));
      feetX=Math.round(feetX-dx*scale/2);
      feetY=Math.round(36-Math.max(0,dy*scale)*.75);
      const x=Math.round(feetX+dx*scale), y=Math.round(feetY+dy*scale);
      const left=lip.inward===1?x:0, right=lip.inward===1?cardWidth:x;
      ctx.fillStyle='#74605a';ctx.fillRect(left,y,right-left,9);
      ctx.fillStyle='#e4bd86';ctx.fillRect(left,y,right-left,3);
      ctx.fillStyle='#9fe4d7';ctx.fillRect(lip.inward===1?x:x-3,y,3,6);
    }
    ctx.translate(feetX,feetY);
    ctx.scale(.72,.72);
    view.drawEdgePortrait(ctx,f,0,-20,time,world);
    ctx.restore();
    ctx.fillStyle=color;
    ctx.fillRect(2,cardHeight-footer,cardWidth-4,footer-2);
    ctx.fillStyle='#252337';
    ctx.font='bold 11px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(label+' '+f.stats.name,cardWidth/2,cardHeight-footer/2-1,cardWidth-8);
    ctx.restore();
  }

  function edgeInsets(view,ctx,world,markers,width,height,time,labels,colors,zoom) {
    // Measure in display pixels even when the arena renders at a different resolution.
    const unit=Math.min(width/(view.displayWidth || width),width/(cardWidth*2+16),height/(cardHeight*2+16));
    const w=width/unit,h=height/unit;
    const padX=cardWidth/2+4;
    const padY=cardHeight/2+clamp(h*.12,4,(h-cardHeight*2-8)/2);
    for (const m of markers) {
      m.px=clamp(m.x/unit,padX,w-padX);
      m.py=clamp(m.y/unit,padY,h-padY);
    }
    const [a,b]=markers;
    if (!b && (a.x<10 || a.x>width-10)) {
      // Leave the dog guarding this edge and its nameplate visible inside the arena.
      const guard=world.dogs[1-a.f.index], scale=zoom/unit;
      const guardX=a.x/unit+(guard.x-a.f.x)*scale;
      const feet=a.y/unit+(guard.y-a.f.y+a.f.stats.height*.52)*scale;
      const above=feet-(guard.stats.height+34)*scale-cardHeight/2-4;
      const below=feet+cardHeight/2+4;
      if (!guard.absent && guard.stocks && !guard.stockLift && Math.abs(guardX-a.px)<cardWidth/2+guard.stats.width*scale &&
          a.py>above && a.py<below) {
        a.py=clamp(above>=padY?above:below,padY,h-padY);
      }
    }
    if (b && Math.abs(a.px-b.px)<cardWidth+4 && Math.abs(a.py-b.py)<cardHeight+4) {
      const side=a.x<10 && b.x<10 || a.x>width-10 && b.x>width-10;
      const axis=side?'py':'px', raw=side?'y':'x';
      const half=((side?cardHeight:cardWidth)+4)/2;
      const margin=(side?padY:padX)+half;
      const mid=clamp((a[axis]+b[axis])/2,margin,(side?h:w)-margin);
      const first=a[raw]<=b[raw]?a:b, second=first===a?b:a;
      first[axis]=mid-half;second[axis]=mid+half;
    }
    ctx.save();ctx.scale(unit,unit);
    for (const m of markers) drawInset(view,ctx,world,m,time,labels[m.f.index],colors[m.f.index]);
    ctx.restore();
  }
  window.FightCamera={frame,edgeInsets};
})();
