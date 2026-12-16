(() => {
  'use strict';
  const {roster,seatCoat,cleanName,teamFor,teamColors,validPartner}=window.DogPack;
  const kinds=Object.keys(roster);
  class CouchTable {
    constructor(names=[]){
      this.seats=['keys0','keys1','off','off'].map((source,i)=>({
        source,dog:['pip','brisket','fern','otis'][i],slot:i,name:cleanName(names[i]),ready:false,untouched:true
      }));
      this.teamPartner=0;this.edit=0;this.previous=new Map();
    }
    get current(){return this.seats[this.edit];}
    setLevel(level){
      if(this.current.source==='cpu' && Object.hasOwn(window.DogFight.cpuLevels,level))this.current.cpuLevel=level;
    }
    get edgeDuel(){
      const active=this.lineup();
      return active.length===2 && active.every(s=>s.source!=='cpu');
    }
    get canSpar(){
      const active=this.lineup();
      return active.length===2 && active.filter(s=>s.source==='cpu').length===1;
    }
    setSource(slot,source){
      if(!['off','cpu','keys0','keys1'].includes(source)&&!/^pad\d+$/.test(source))return;
      if(source==='off')this.teamPartner=0;
      const seat=this.seats[slot];
      const other=this.seats.find(s=>s!==seat&&s.source===source&&!['off','cpu'].includes(source));
      if(other){other.source=seat.source;other.ready=false;other.untouched=false;}
      Object.assign(seat,{source,ready:false,untouched:false});
    }
    setTeams(partner){
      if(!validPartner(partner))return;
      this.teamPartner=partner;
      for(const s of this.seats){
        if(partner && s.source==='off')s.source='cpu';
        s.ready=false;
      }
    }
    choose(dog,seat=this.current){if(Object.hasOwn(roster,dog)){seat.dog=dog;seat.ready=false;seat.untouched=false;}}
    lineup(){
      return this.seats.filter(s=>s.source!=='off').map(s=>({...s,name:s.source==='cpu'?'CPU '+(s.slot+1):s.name||'P'+(s.slot+1)}));
    }
    canStart(pads){const active=this.lineup();return active.length>=2&&active.some(s=>s.source!=='cpu')&&!this.missing(active,pads);}
    missing(active,pads){return active.find(s=>s.source.startsWith('pad')&&!pads.some(p=>'pad'+p.index===s.source));}
    samplePad(pad){
      const held=pad.buttons.map(b=>!!b?.pressed);
      const x=Math.abs(pad.axes[0]||0)>.65?Math.sign(pad.axes[0]):0;
      const y=Math.abs(pad.axes[1]||0)>.65?Math.sign(pad.axes[1]):0;
      return {held,x,y};
    }
    syncPads(pads){
      this.previous.clear();
      for(const pad of pads)this.previous.set(pad.index,this.samplePad(pad));
    }
    everyoneReady(pads){
      return this.canStart(pads) && this.seats.every(s=>s.source==='off' || s.source==='cpu' || s.ready);
    }
    rosterAction(seat,action,columns){
      if(action==='choose' || action==='back'){
        seat.ready=action==='choose';seat.untouched=false;
      }else{
        if(seat.ready)return false;
        const stride={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[action];
        if(!stride)return false;
        const next=(kinds.indexOf(seat.dog)+stride+kinds.length)%kinds.length;
        if(kinds[next]===seat.dog)return false;
        this.choose(kinds[next],seat);
      }
      this.edit=seat.slot;
      return true;
    }
    poll(pads,onChange,onStart,onStage,columns=()=>3,onCpu,onProfile,onBack){
      for(const pad of pads){
        const old=this.previous.get(pad.index)||{},state=this.samplePad(pad);
        const {held,x,y}=state;
        this.previous.set(pad.index,state);
        const press=i=>held[i]&&!old.held?.[i];
        const dx=press(15)?1:press(14)?-1:x!==old.x?x:0;
        const dy=press(13)?1:press(12)?-1:y!==old.y?y:0;
        let seat=this.seats.find(s=>s.source==='pad'+pad.index);
        const action=press(1)?'back':press(0)?'choose':dx>0?'ArrowRight':dx<0?'ArrowLeft':dy>0?'ArrowDown':dy<0?'ArrowUp':'';
        if(onStage){
          if(!seat)continue;
          if(action)onStage(action);
          continue;
        }
        // Back unlocks a ready dog first. Only the lead controller may
        // leave the setup so a second player cannot discard the lineup.
        if(action==='back' && onBack && !seat?.ready &&
            pad===pads[0] && (!seat || seat.slot===0 || !this.seats[0].source.startsWith('pad'))){
          onBack();return;
        }
        if(!seat && (press(9)||press(0))){
          seat=this.seats.find(s=>s.untouched&&s.source.startsWith('keys'))||this.seats.find(s=>s.source==='off')||this.seats.find(s=>s.source==='cpu');
          if(seat){this.setSource(seat.slot,'pad'+pad.index);this.edit=seat.slot;onChange();}
          continue;
        }
        if(!seat)continue;
        if(press(8) && onProfile){this.edit=seat.slot;onProfile();continue;}
        const cpuKey=onCpu && [2,3,4,5].find(press);
        if(cpuKey && onCpu(cpuKey))return;
        if(press(9)&&this.canStart(pads)){onStart();return;}
        if(action && this.rosterAction(seat,action,dx || dy?columns():0)){
          onChange();
          if(action==='choose' && this.everyoneReady(pads)){onStart();return;}
        }
      }
      for(const i of this.previous.keys())if(!pads.some(p=>p.index===i))this.previous.delete(i);
    }
  }
  const checkActions=['jump','attack','special','smash','shield','grab'];
  const clashCalls={
    charge:['Charge interrupted','Jab caught charge'],
    windup:['Startup interrupted','Jab caught startup'],
    recoil:['Even clash','Even clash'],
    won:['Smash beat jab','Jab lost clash'],
    lost:['Smash lost clash','Jab beat smash']
  };
  class ButtonCheck extends window.DogPack.PackBattle {
    constructor(seats,stage,seed,partner,onEvent=()=>{}){
      super(seats,stage,seed,3,partner,0);
      this.seed=seed;
      this.stations=seats.map(s=>s.source==='cpu'?null:{ready:false,held:0,label:'',lastInput:-Infinity,buttons:0,x:0,y:0,jump:null,outcome:'',until:0});
      this.emit=(type,event)=>{
        if(type==='jump'){
          const f=event.f,s=this.stations[f.index];
          if(s){
            // Wait for the engine to finish the tap window before calling a full jump.
            s.jump=f.ground>=0 || f.coyote>0?'pending':null;
            if(s.jump===null && f.jumps===0 && f.cutJump)this.call(s,'Air jump');
          }
        }else if(type==='attackClash' || type==='hit' && event.interruptedSmash){
          const exchange=window.DogPack.smashExchange(type,event);
          if(exchange){
            const [heavy,light]=clashCalls[exchange.result];
            this.call(this.stations[exchange.attacker],heavy);
            this.call(this.stations[exchange.rival],light);
          }
        }
        onEvent(type,event);
      };
    }
    call(station,text){
      if(!station)return;
      station.outcome=text;station.until=this.matchFrames+90;
    }
    jumpCall(s,f){
      if(s.jump===null)return;
      if(f.ground>=0 || f.vy>=0 || f.stun || f.tumble || f.grip || f.airDodge || f.ledge || f.stockLift){
        s.jump=null;return;
      }
      if(!f.shortHopFlight && f.tapHopFloor!==undefined)return;
      const jump=f.shortHopFlight?'Short hop':'Full jump';
      const label=f.attack?.airSide?jump+' · '+f.attack.label:jump;
      if(s.jump!==label){s.jump=label;this.call(s,label);}
    }
    sampleSticks(index,pad){
      const s=this.stations[index],axes=pad?.axes;
      if(!s || !axes)return;
      // Measure the calibrated signal before the gameplay dead zone. Brief
      // sweeps through center shouldn't replace the last move or ready hint.
      let peak=0,axis=0;
      for(let i=0;i<Math.min(4,axes.length);i++){
        if(Math.abs(axes[i])>Math.abs(peak)){peak=axes[i];axis=i;}
      }
      if(Math.abs(peak)<.07 || Math.abs(peak)>.46){
        s.rest=null;s.offset='';return;
      }
      if(!s.rest || s.rest.axis!==axis || Math.abs(peak-s.rest.value)>.035){
        s.rest={axis,value:peak,at:this.matchFrames};s.offset='';return;
      }
      if(this.matchFrames-s.rest.at<29)return;
      const arrow=axis%2?(peak>0?'↓':'↑'):(peak>0?'→':'←');
      const amount=Math.round(100*Math.abs(s.rest.value));
      s.offset=(axis<2?'L':'R')+' stick '+arrow+' '+amount+'%';
    }
    stationCue(i,hint){
      const s=this.stations[i];
      if(s.ready)return '✓ Ready';
      if(s.held>0)return 'Hold to ready';
      if(s.outcome && this.matchFrames<s.until)return s.outcome;
      const recent=this.matchFrames-s.lastInput<90;
      if(!s.buttons && s.offset && (this.matchFrames-s.rest.at-29)%240<120)return s.offset;
      return recent?s.label:hint;
    }
    get allReady(){return this.stations.every(s=>!s || s.ready);}
    knockouts(out){
      super.knockouts(out);
      for(const f of out)f.stocks=3;
      this.stockLosses.length=0;
    }
    frame(inputs){
      for(const [i,s] of this.stations.entries()){
        if(!s)continue;
        const input=inputs[i];
        if(input.shield && input.special){
          if(++s.held===30)s.ready=!s.ready;
        }else s.held=0;
        const x=Math.abs(input.x)>.23?Math.sign(input.x):0,y=Math.abs(input.y)>.23?Math.sign(input.y):0;
        let buttons=0;
        for(let j=0;j<checkActions.length;j++)if(input[checkActions[j]])buttons|=1<<j;
        if(x || y || buttons){
          s.lastInput=this.matchFrames;
          if(s.buttons!==buttons || s.x!==x || s.y!==y){
            const direction=(x<0?'←':x>0?'→':'')+(y<0?'↑':y>0?'↓':'');
            const names=checkActions.filter((_,j)=>buttons&(1<<j)).map(k=>k[0].toUpperCase()+k.slice(1));
            s.label=[direction,...names].filter(Boolean).join(' + ');
            if((buttons & ~s.buttons) || !buttons && this.dogs[i].ground>=0 && (x!==s.x || y!==s.y))s.outcome='';
          }
        }
        Object.assign(s,{buttons,x,y});
      }
      super.frame(inputs);
      for(const [i,s] of this.stations.entries()){
        const f=this.dogs[i];
        if(!s)continue;
        this.jumpCall(s,f);
        if(s.buttons || s.y || !inputs[i].x || f.ground<0 || f.attack || f.shield || f.grip || f.stun)continue;
        const arrow=inputs[i].x<0?'←':'→';
        s.label=f.teeter?'At ledge '+arrow:f.run?'Dash '+arrow:f.vx?'Walk '+arrow:arrow;
      }
    }
  }
  class CouchSet extends window.DogFight.StockSet {
    constructor(stage,seats,partner){
      super(stage,partner?2:seats.length);
      this.seats=seats;
      this.partner=partner;
      this.pickers=[];
    }
    side(index){return this.partner?Number(teamFor(this.partner,index)==='Blue'):index;}
    record(battle){
      if(battle.end===null || battle.end<0 || !this.finish(this.side(battle.end)))return;
      const rows=battle.standings(), last=Math.max(...rows.map(r=>r.place));
      this.pickers=rows.filter(r=>r.place===last && this.side(r.seat)!==this.current.winner).map(r=>r.seat);
    }
    get humans(){return this.pickers.filter(i=>this.seats[i].source!=='cpu');}
    canPick(source){return this.humans.some(i=>this.seats[i].source===source);}
    get fighterPicker(){
      const i=this.picker;
      return this.seats.length===2 && i!==null && this.seats[i].source!=='cpu'?i:null;
    }
    advance(stage,catalog,dog){
      const i=this.fighterPicker;
      if(dog!=null && (i===null || !Object.hasOwn(roster,dog)))return false;
      if(!super.advance(stage,catalog))return false;
      if(dog!=null)this.seats=this.seats.map((seat,n)=>n===i?{...seat,dog}:seat);
      return true;
    }
    cpuStage(){
      const i=this.pickers[0],pool=window.DogPack.stageIdsForPlayers(this.seats.length);
      const favorite=this.cpuPick(this.seats[i].dog);
      if(pool.includes(favorite) && favorite!==this.current.stage)return favorite;
      const fresh=pool.filter(id=>!this.games.some(game=>game.stage===id));
      const choices=fresh.length?fresh:pool.filter(id=>id!==this.current.stage);
      return choices[(i+this.games.length-1)%choices.length];
    }
  }
  function mount({table,thumb,select,launch,spar,readPads,saveName,bindings,layouts,saveLayout}){
    const el=id=>document.getElementById(id), panel=el('couch-slots');
    let connected='',nameSlot=null;
    const tag=el('couch-tag'),columns=()=>getComputedStyle(el('roster')).gridTemplateColumns.split(' ').length;
    const names={keys0:'Keyboard 1',keys1:'Keyboard 2',cpu:'CPU',off:'Open'};
    const label=source=>names[source]||'Pad '+(Number(source.slice(3))+1);
    const profileField=el('couch-profile');
    layouts.forEach(({name},i)=>profileField.add(new Option(name,String(i))));
    function pickProfile(index){
      const seat=table.current;
      if(!seat.source.startsWith('pad') || !layouts[index])return;
      seat.padLayout=index;seat.ready=false;
      saveLayout(seat.slot,layouts[index].key);refresh();
    }
    profileField.onchange=()=>pickProfile(Number(profileField.value));
    const levels=window.DogFight.cpuLevels,levelField=el('couch-level');
    for(const [id,level] of Object.entries(levels))levelField.add(new Option(level.name,id));
    const cards=new Map(Array.from(el('roster').children,card=>{
      const markers=document.createElement('span');markers.className='roster-seats';markers.setAttribute('aria-hidden','true');
      card.append(markers);return [card.dataset.dog,markers];
    }));
    const buttons=table.seats.map(seat=>{
      const b=document.createElement('button'),p=document.createElement('small'),c=document.createElement('canvas'),name=document.createElement('strong'),role=document.createElement('span');
      b.type='button';b.dataset.slot=seat.slot;c.width=88;c.height=62;p.textContent='P'+(seat.slot+1);
      b.append(p,c,name,role);panel.append(b);
      b.onclick=()=>{table.edit=seat.slot;refresh();};
      const marker=document.createElement('i');marker.dataset.slot=seat.slot;marker.textContent='P'+(seat.slot+1);
      return {b,p,c,name,role,marker};
    });
    function refresh(){
      if(nameSlot!==null)table.edit=nameSlot;
      const active=table.current,pads=readPads();
      for(const s of table.seats){
        const {b,p,c,name,role,marker}=buttons[s.slot],open=s.source==='off',team=teamFor(table.teamPartner,s.slot);
        p.textContent='P'+(s.slot+1)+(team?' · '+team:'');
        if(team)b.style.setProperty('--seat',teamColors[team]);else b.style.removeProperty('--seat');
        b.setAttribute('aria-pressed',String(s===active));b.dataset.open=String(open);
        name.textContent=open?'Join':roster[s.dog].name;
        if(open || s.source==='cpu')marker.remove();
        else if(marker.parentNode!==cards.get(s.dog))cards.get(s.dog).append(marker);
        const keySeat=s.source.startsWith('keys');
        b.dataset.ready=String(s.ready);
        role.textContent=open?'Open seat':s.ready?'✓ Ready':keySeat?window.FightControls.keyName(bindings[Number(s.source.slice(-1))].attack)+' to lock':label(s.source);
        const level=s.source==='cpu' && s.cpuLevel && s.cpuLevel!=='arcade'?levels[s.cpuLevel]?.name:'';
        if(level)role.textContent+=' · '+level;
        b.setAttribute('aria-label','P'+(s.slot+1)+' · '+(open?'Open seat':roster[s.dog].name+' · '+label(s.source)+(level?' · '+level:'')+(s.ready?' · Ready':'')));
        c.style.visibility=open?'hidden':'visible';if(!open)thumb(c,s.dog,.77,seatCoat(table.seats,s.slot));
      }
      const pad=pads.find(p=>'pad'+p.index===active.source),keys=bindings[Number(active.source.slice(-1))];
      const padLabels=window.FightControls.padLegend(pad,layouts[active.padLayout]?.style);
      el('couch-profile-row').hidden=!active.source.startsWith('pad');
      profileField.value=String(active.padLayout);
      const hint=active.source.startsWith('keys')?
        [window.FightControls.keyName(keys.left)+' / '+window.FightControls.keyName(keys.right),window.FightControls.keyName(keys.attack),window.FightControls.keyName(keys.special)]:
        pad?['D-pad',padLabels[0],padLabels[1]]:null;
      el('couch-hint').textContent=(hint?'P'+(active.slot+1)+' · '+hint[0]+' pick · '+hint[1]+' ready · '+hint[2]+' change. ':'')+(pad?padLabels[8]+' changes layout.':'Start on a controller to join.');
      const cpu=active.source==='cpu';
      levelField.value=active.cpuLevel || 'arcade';
      el('couch-level-row').hidden=!cpu;el('couch-name-row').hidden=cpu;
      el('couch-spar').hidden=!table.edgeDuel && (!cpu || !table.canSpar);el('couch-spar').disabled=!table.canStart(pads);
      if(cpu)el('couch-hint').textContent=levelField.value==='rival'?'Can dash out of a smash and punish the miss.':levels[levelField.value].tip;
      const editorPad=pads.find(p=>table.seats.some(s=>s.source==='pad'+p.index));
      if(editorPad && (cpu || pad) && table.seats.some(s=>s.source==='cpu')){
        const labels=window.FightControls.padLegend(editorPad);
        el('couch-hint').textContent+=' '+labels[2]+' select CPU'+(cpu?' · '+labels[4]+' / '+labels[5]+' level'+(table.canSpar?' · '+labels[3]+' spar':''):'');
      }
      const source=el('couch-source');source.replaceChildren();
      const choices=['keys0','keys1',...pads.map(p=>'pad'+p.index),'cpu','off'];
      if(!choices.includes(active.source))choices.push(active.source);
      for(const id of choices)source.add(new Option(label(id),id));
      source.value=active.source;
      el('couch-format').value=String(table.teamPartner);
      el('couch-edit').textContent='P'+(active.slot+1);
      if(nameSlot===null)tag.value=active.name;
      tag.placeholder='P'+(active.slot+1);
      el('couch-tag').disabled=['cpu','off'].includes(active.source);
      el('couch-start').disabled=!table.canStart(pads);
      select(active.dog);connected=pads.map(p=>p.index).join(',');
    }
    levelField.onchange=()=>{table.setLevel(levelField.value);refresh();};
    el('couch-format').onchange=e=>{table.setTeams(Number(e.target.value));refresh();};
    el('couch-source').onchange=e=>{table.setSource(table.edit,e.target.value);refresh();};
    tag.onfocus=()=>{nameSlot=table.edit;};
    tag.onchange=()=>{
      const slot=nameSlot ?? table.edit;
      const name=cleanName(tag.value);table.seats[slot].name=name;saveName(slot,name);tag.value=name;
    };
    tag.onblur=()=>{nameSlot=null;};
    function cpuButton(button){
      if(nameSlot!==null)return false;
      const cpus=table.seats.filter(s=>s.source==='cpu');
      if(button===3 && table.edgeDuel && table.canStart(readPads())){spar();return true;}
      if(!cpus.length)return false;
      const index=cpus.indexOf(table.current);
      if(button===3){if(!table.canSpar || !table.canStart(readPads()))return false;spar();return true;}
      table.edit=cpus[button===2?(index+1)%cpus.length:Math.max(0,index)].slot;
      if(button!==2){
        const ids=Object.keys(levels),at=ids.indexOf(table.current.cpuLevel || 'arcade');
        table.setLevel(ids[(at+(button===4?-1:1)+ids.length)%ids.length]);
      }
      refresh();return true;
    }
    el('couch-start').onclick=()=>{if(table.canStart(readPads()))launch();};
    return {
      refresh,
      key(seat,action){
        if(table.rosterAction(seat,action,action.startsWith('Arrow')?columns():0)){
          refresh();
          if(action==='choose' && table.everyoneReady(readPads()))launch();
        }
      },
      poll(pads,onStage){
        if(connected!==pads.map(p=>p.index).join(','))refresh();
        table.poll(pads,refresh,launch,onStage,columns,cpuButton,()=>pickProfile((table.current.padLayout+1)%layouts.length),()=>el('home').click());
      }
    };
  }
  Object.assign(window.DogPack,{CouchTable,CouchSet,ButtonCheck,mountCouch:mount});
})();
