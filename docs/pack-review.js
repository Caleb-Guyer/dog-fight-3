(() => {
  'use strict';
  const {PackBattle}=window.DogPack;
  const {FinishTape,seededRandom,moves,specials,smashes,throws,pummels}=window.DogFight;
  function contactName(hit){
    const id=hit?.move;
    if(!id)return '';
    return (moves[id] || specials[id] || smashes[id] || throws[id] || pummels[id])?.label ||
      ({footstool:'Footstool',trump:'Ledge trump',return:'Returning disc',drive:'Line Drive'})[id] || '';
  }
  function copyBattle(source){
    const copy=Object.create(PackBattle.prototype);
    copy.emit=()=>{};copy.random=seededRandom(0);
    // Callbacks belong to the live match. Copy fighters, their references and the RNG together.
    const state=Object.fromEntries(Object.entries(source).filter(([,v])=>typeof v!=='function'));
    copy.copyFightFrom({...state,random:source.random});
    return copy;
  }
  function advance(world,row,pilot=-1,live){
    const inputs=world.seats.map((s,i)=>i===pilot?live:s.source==='cpu'?world.cpuSeat(i):row[i]);
    world.frame(inputs);
  }
  class StockReview {
    constructor(){
      this.blocks=[];this.count=0;this.latest=null;
    }
    before(world){
      if(this.count%90===0){
        this.blocks.push({start:this.count,world:copyBattle(world),rows:[],frames:[]});
        if(this.blocks.length>3)this.blocks.shift();
      }
      this.previousLosses=world.stockLosses.length;
    }
    after(world,inputs){
      const block=this.blocks.at(-1);
      block.rows.push(inputs.map((v,i)=>world.seats[i].source==='cpu'?null:FinishTape.prototype.input(v)));
      block.frames.push(world.matchFrames);this.count++;
      if(world.stockLosses.length<=this.previousLosses)return;
      const losses=world.stockLosses.slice(this.previousLosses),human=i=>i!=null && world.seats[i].source!=='cpu';
      const loss=losses.find(l=>human(l.seat)) || losses.find(l=>human(l.by));
      if(!loss)return;
      const pilot=human(loss.seat)?loss.seat:loss.by;
      const frames=this.blocks.flatMap(b=>b.frames),first=this.blocks[0].start;
      const hit=loss.contact;
      let start=Math.max(first,this.count-90);
      if(hit && hit.frame>=frames[0]){
        const at=frames.findIndex(f=>f>=hit.frame);
        if(at>=0)start=Math.max(first,this.count-180,first+at-30);
      }
      // Don't rewind into the previous stock if the same fighter falls twice in quick succession.
      const previous=world.stockLosses.slice(0,this.previousLosses).findLast(l=>l.seat===loss.seat);
      if(previous && previous.frame>=frames[0]){
        const after=frames.findIndex(f=>f>previous.frame);
        if(after>=0)start=Math.max(start,Math.min(first+after,this.count-1));
      }
      const base=this.blocks.findLast(b=>b.start<=start);
      const rows=this.blocks.filter(b=>b.start>=base.start).flatMap(b=>b.rows);
      this.latest={base:base.world,rows,skip:start-base.start,pilot,loss};
    }
    playback(live=false){
      const clip=this.latest;if(!clip)return null;
      const world=copyBattle(clip.base);
      for(let i=0;i<clip.skip;i++)advance(world,clip.rows[i]);
      const initial=world.stockLosses.length,length=clip.rows.length-clip.skip;
      return {world,clip,length,frame:0,live,
        step(input){
          if(this.frame>=length || world.end!==null)return false;
          advance(world,clip.rows[clip.skip+this.frame],live?clip.pilot:-1,input);
          this.frame++;return true;
        },
        lost(){return world.stockLosses.slice(initial).some(l=>l.seat===clip.loss.seat);}
      };
    }
  }
  function mountStockReview({layout,preferences,menuState,notifySound,fixedCamera,onClose}){
    const $=id=>document.getElementById(id),dialog=$('stock-review'),canvas=$('review-ring'),ctx=canvas.getContext('2d');
    const touch=$('touch'),home=touch.parentElement,nextToTouch=touch.nextElementSibling,keys=new window.DogPack.PackKeys(),buttons=[$('review-try'),$('review-watch'),$('review-close')];
    const padsBefore=new Map(),flashes=[];
    let tape,play,reader,opening,pilot,seat,source,actions,remaining=0,last=0,debt=0,done=true,wasHidden,touchControl=false;
    const tag=(w,i)=>w.seats[i].name || 'P'+((w.seats[i].slot??i)+1);
    function start(live){
      const pads=window.FightControls.readPads();
      play=tape.playback(live);pilot=play.clip.pilot;seat=play.world.seats[pilot];source=seat.source;
      const index=source.startsWith('keys')?Number(source.slice(-1)):Number(seat.slot===1);
      actions=new Map(Object.entries(layout.keyboard[index]).map(([action,code])=>[code,action]));
      reader=new window.DogPack.PackInput();reader.suppressHeld(pads.find(p=>source==='pad'+p.index));
      keys.clear();opening=new window.FightControls.OpeningInput();flashes.length=0;
      remaining=live?60:0;last=performance.now();debt=0;done=false;
      touchControl=live && matchMedia('(pointer:coarse)').matches;
      touch.hidden=!touchControl;
      padsBefore.clear();for(const pad of pads)padsBefore.set(pad.index,{...menuState(pad),start:!!pad.buttons[9]?.pressed});
      const {world,clip}=play,loss=clip.loss,label=contactName(loss.contact);
      $('review-contact').textContent=label?tag(world,loss.by)+' · '+label+' at '+Math.round(loss.contact.percent)+'%':
        tag(world,loss.seat)+(loss.by===null?' fell':' lost a stock');
      $('review-title').textContent=live?'Your turn · '+tag(world,pilot):'Stock replay';
      $('review-state').textContent=live?'Use your fight controls when the countdown ends.':tag(world,loss.seat)+' lost this stock · Half speed';
      $('review-count').textContent=live?'Ready':'';
      $('review-try').textContent=(live?'Retry as ':'Play as ')+tag(world,pilot);
      play.world.emit=(type,e)=>{
        if(type==='ko')flashes.push({type,x:e.x,y:e.y,zone:e.zone,seat:e.f.index,at:performance.now()});
        if((type==='hit' || type==='block') && e.point)flashes.push({...e.point,at:performance.now(),heavy:!!e.emphatic,face:e.face,block:type==='block'?e.face:0});
        notifySound(type,e);
      };
      (live?canvas:$('review-try')).focus({preventScroll:true});
    }
    function open(record){
      if(!record?.latest || dialog.open)return;
      tape=record;wasHidden=touch.hidden;
      canvas.parentElement.append(touch);
      dialog.showModal();start(false);
    }
    function close(){
      if(!dialog.open)return;
      home.insertBefore(touch,nextToTouch);touch.hidden=wasHidden;keys.clear();done=true;
      play=tape=null;dialog.close();onClose();
    }
    function finish(){
      done=true;touch.hidden=true;$('review-count').textContent='';
      const lost=play.lost(),name=tag(play.world,play.clip.loss.seat);
      $('review-state').textContent=play.live?(lost?name+' lost the stock again.':name+' kept the stock through this exchange.'):'End of the recorded stock.';
      if(play.live)$('review-try').focus({preventScroll:true});
    }
    function nextButton(dir){
      const at=buttons.indexOf(document.activeElement);buttons[(Math.max(0,at)+dir+buttons.length)%buttons.length].focus();
    }
    function navigate(pads){
      for(const pad of pads){
        if(!play.world.seats.some(s=>s.source==='pad'+pad.index))continue;
        const state={...menuState(pad),start:!!pad.buttons[9]?.pressed},old=padsBefore.get(pad.index) || state;padsBefore.set(pad.index,state);
        if(state.start && !old.start){close();return;}
        if(play.live && !done)continue;
        if(state.dir && state.dir!==old.dir)nextButton(state.dir);
        if(state.bits&2 && !(old.bits&2)){close();return;}
        if(state.bits&1 && !(old.bits&1)){(buttons.includes(document.activeElement)?document.activeElement:buttons[0]).click();return;}
      }
    }
    function update(now,pads){
      navigate(pads);if(!dialog.open)return;
      const pad=pads.find(p=>source==='pad'+p.index);
      const disconnected=play.live && !done && source.startsWith('pad') && !pad && !touchControl;
      if(disconnected)$('review-count').textContent='Reconnect pad';
      else if(!done){
        if($('review-count').textContent==='Reconnect pad')$('review-count').textContent='';
        debt+=Math.min(.09,Math.max(0,(now-last)/1000))*(play.live?1:.5);
        while(debt>=1/60 && !done){
          debt-=1/60;
          let input;
          if(play.live){
            const index=source.startsWith('keys')?Number(source.slice(-1)):Number(seat.slot===1);
            input=reader.read(play.world.dogs[pilot],pad,keys,layout.pad[index],preferences[index]);
            keys.consume();
            if(remaining){opening.sample(input,remaining<=5);remaining--;
              $('review-count').textContent=remaining>30?'Ready':remaining?'Set':'Go!';continue;}
            if(opening){input=opening.take(input);opening=null;$('review-state').textContent='Playing as '+tag(play.world,pilot);}
            if(play.frame===15)$('review-count').textContent='';
          }
          if(!play.step(input) || play.frame===play.length || play.world.end!==null)finish();
        }
      }
      last=now;
      const ratio=Math.min(1,1200/Math.max(canvas.clientWidth,1)),w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));
      const resized=canvas.width!==w || canvas.height!==h;
      if(resized){canvas.width=w;canvas.height=h;}
      if(done && play.finalDrawn && !resized)return;
      for(let i=flashes.length-1;i>=0;i--)if(now-flashes[i].at>(flashes[i].type==='ko'?360:145))flashes.splice(i,1);
      window.DogPack.scene(ctx,w,h,play.world,play.world.time,play.world.seats,flashes,now,null,1<<pilot,touch.hidden?0:touch.offsetHeight*ratio,pilot,fixedCamera());
      if(done)play.finalDrawn=true;
    }
    dialog.addEventListener('keydown',e=>{
      if(e.ctrlKey || e.altKey || e.metaKey)return;
      if(e.code==='Escape'){e.preventDefault();close();return;}
      const action=actions.get(e.code);
      if(play.live && !done){
        if(action && source.startsWith('keys')){e.preventDefault();if(!e.repeat)keys.press(action);}
      }else{
        if(action==='attack' || action==='special'){e.preventDefault();if(!e.repeat){if(action==='special')close();else (buttons.includes(document.activeElement)?document.activeElement:buttons[0]).click();}}
        else if(['left','up','right','down'].includes(action) || e.key.startsWith('Arrow')){
          e.preventDefault();nextButton(['left','up'].includes(action)||['ArrowLeft','ArrowUp'].includes(e.key)?-1:1);
        }
      }
    });
    dialog.addEventListener('keyup',e=>keys.held.delete(actions?.get(e.code)));
    dialog.oncancel=e=>{e.preventDefault();close();};
    $('review-try').onclick=()=>start(true);$('review-watch').onclick=()=>start(false);$('review-close').onclick=close;
    return {dialog,keys,open,update};
  }
  Object.assign(window.DogPack,{StockReview,contactName,mountStockReview});
})();
