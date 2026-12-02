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
    poll(pads,onChange,onStart,onStage){
      for(const pad of pads){
        const old=this.previous.get(pad.index)||{},state=this.samplePad(pad);
        const {held,x,y}=state;
        this.previous.set(pad.index,state);
        const press=i=>held[i]&&!old.held?.[i];
        const dx=press(15)?1:press(14)?-1:x!==old.x?x:0;
        const dy=press(13)?1:press(12)?-1:y!==old.y?y:0;
        let seat=this.seats.find(s=>s.source==='pad'+pad.index);
        if(onStage){
          if(!seat)continue;
          const action=press(1)?'back':press(0)?'choose':dx>0?'ArrowRight':dx<0?'ArrowLeft':dy>0?'ArrowDown':dy<0?'ArrowUp':'';
          if(action)onStage(action);
          continue;
        }
        if(!seat && (press(9)||press(0))){
          seat=this.seats.find(s=>s.untouched&&s.source.startsWith('keys'))||this.seats.find(s=>s.source==='off')||this.seats.find(s=>s.source==='cpu');
          if(seat){this.setSource(seat.slot,'pad'+pad.index);this.edit=seat.slot;onChange();}
          continue;
        }
        if(!seat)continue;
        if(press(9)&&this.canStart(pads)){onStart();return;}
        if(press(1)){seat.ready=false;this.edit=seat.slot;onChange();continue;}
        if(press(0)){seat.ready=true;this.edit=seat.slot;onChange();continue;}
        if(seat.ready)continue;
        if(dx||dy){this.choose(kinds[(kinds.indexOf(seat.dog)+(dx||dy*3)+kinds.length)%kinds.length],seat);this.edit=seat.slot;onChange();}
      }
      for(const i of this.previous.keys())if(!pads.some(p=>p.index===i))this.previous.delete(i);
    }
  }
  function mount({table,thumb,select,launch,readPads,saveName}){
    const el=id=>document.getElementById(id), panel=el('couch-slots');
    let connected='';
    const names={keys0:'Keyboard 1',keys1:'Keyboard 2',cpu:'CPU',off:'Open'};
    const label=source=>names[source]||'Pad '+(Number(source.slice(3))+1);
    const buttons=table.seats.map(seat=>{
      const b=document.createElement('button'),p=document.createElement('small'),c=document.createElement('canvas'),name=document.createElement('strong'),role=document.createElement('span');
      b.type='button';b.dataset.slot=seat.slot;c.width=88;c.height=62;p.textContent='P'+(seat.slot+1);
      b.append(p,c,name,role);panel.append(b);
      b.onclick=()=>{table.edit=seat.slot;refresh();};
      return {b,p,c,name,role};
    });
    function refresh(){
      const active=table.current,pads=readPads();
      for(const s of table.seats){
        const {b,p,c,name,role}=buttons[s.slot],open=s.source==='off',team=teamFor(table.teamPartner,s.slot);
        p.textContent='P'+(s.slot+1)+(team?' · '+team:'');
        if(team)b.style.setProperty('--seat',teamColors[team]);else b.style.removeProperty('--seat');
        b.setAttribute('aria-pressed',String(s===active));b.dataset.open=String(open);
        name.textContent=open?'Join':roster[s.dog].name;
        role.textContent=open?'Open seat':s.ready?'Ready':label(s.source);
        c.style.visibility=open?'hidden':'visible';if(!open)thumb(c,s.dog,.77,seatCoat(table.seats,s.slot));
      }
      const source=el('couch-source');source.replaceChildren();
      const choices=['keys0','keys1',...pads.map(p=>'pad'+p.index),'cpu','off'];
      if(!choices.includes(active.source))choices.push(active.source);
      for(const id of choices)source.add(new Option(label(id),id));
      source.value=active.source;
      el('couch-format').value=String(table.teamPartner);
      el('couch-edit').textContent='P'+(active.slot+1);
      el('couch-tag').value=active.name;el('couch-tag').placeholder='P'+(active.slot+1);
      el('couch-tag').disabled=['cpu','off'].includes(active.source);
      el('couch-start').disabled=!table.canStart(pads);
      select(active.dog);connected=pads.map(p=>p.index).join(',');
    }
    el('couch-format').onchange=e=>{table.setTeams(Number(e.target.value));refresh();};
    el('couch-source').onchange=e=>{table.setSource(table.edit,e.target.value);refresh();};
    el('couch-tag').onchange=e=>{table.current.name=cleanName(e.target.value);saveName(table.edit,table.current.name);refresh();};
    el('couch-start').onclick=()=>{if(table.canStart(readPads()))launch();};
    return {refresh,poll(pads,onStage){if(connected!==pads.map(p=>p.index).join(','))refresh();table.poll(pads,refresh,launch,onStage);}};
  }
  Object.assign(window.DogPack,{CouchTable,mountCouch:mount});
})();
