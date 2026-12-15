(() => {
  'use strict';
  const {HorizontalInput,StrikeStick,movementAxis}=window.FightControls;
  const {applyFlickJump}=window.DogFight;
  class PackKeys {
    constructor(){this.held=new Set();this.touch=new Set();this.taps=new Set();this.clear();}
    down(action){return this.held.has(action) || this.touch.has(action);}
    horizontal(left,right,last){
      return this.down(left) && this.down(right)?last:Number(this.down(right))-Number(this.down(left));
    }
    press(action,touch=false){
      const held=touch?this.touch:this.held;
      const fresh=!this.down(action);held.add(action);
      if(!fresh)return;
      this.taps.add(action);
      if(action==='left' || action==='right')this.last=action==='left'?-1:1;
      if(action.startsWith('aim')){
        this.strike={x:this.horizontal('aimLeft','aimRight',action==='aimLeft'?-1:1),
          y:this.horizontal('aimUp','aimDown',action==='aimUp'?-1:1)};
      }
      if(['attack','smash','special','grab'].includes(action))
        this.aim[action]={x:this.horizontal('left','right',this.last),y:Number(this.down('down'))-Number(this.down('up'))};
    }
    consume(){this.taps.clear();this.aim={};this.strike=null;}
    clear(){this.held.clear();this.touch.clear();this.last=0;this.consume();}
  }
  class PackInput {
    constructor(confirmHeld=false){
      this.confirmHeld=confirmHeld;
      this.stick=new StrikeStick();this.horizontal=new HorizontalInput();this.flick={};this.guardAim=false;
    }
    suppressHeld(pad){
      if(!pad)return;
      this.blocked={id:pad.id,index:pad.index,
        buttons:new Set(pad.buttons.flatMap((b,i)=>b?.pressed || b?.value>=.18?[i]:[])),
        axes:new Set(pad.axes.flatMap((v,i)=>Math.abs(v)>.18?[i]:[]))};
    }
    releaseControls(pad){
      const held=this.blocked;
      if(!held)return pad;
      if(!pad || pad.id!==held.id || pad.index!==held.index){this.blocked=null;return pad;}
      for(const i of held.buttons)if(!pad.buttons[i]?.pressed && !(pad.buttons[i]?.value>=.18))held.buttons.delete(i);
      for(const i of held.axes)if(Math.abs(pad.axes[i] || 0)<=.18)held.axes.delete(i);
      if(!held.buttons.size && !held.axes.size){this.blocked=null;return pad;}
      return {id:pad.id,index:pad.index,buttons:pad.buttons.map((b,i)=>held.buttons.has(i)?null:b),
        axes:pad.axes.map((v,i)=>held.axes.has(i)?0:v)};
    }
    read(f,pad,keys,map,options){
      pad=this.releaseControls(pad);
      if(!pad?.buttons[0]?.pressed)this.confirmHeld=false;
      const mapped=a=>this.confirmHeld && map[a]===0?null:pad?.buttons[map[a]];
      const down=a=>!!keys?.down(a),tap=a=>!!keys?.taps.has(a),button=a=>!!mapped(a)?.pressed;
      // A complete press and release between ticks still supplies one directional sample.
      const sampled=a=>down(a) || tap(a);
      const left=sampled('left'),right=sampled('right'),up=sampled('up') || !!pad?.buttons[12]?.pressed;
      const below=sampled('down') || !!pad?.buttons[13]?.pressed;
      const padLeft=!!pad?.buttons[14]?.pressed,padRight=!!pad?.buttons[15]?.pressed;
      const padX=this.horizontal.samplePad(pad,padLeft,padRight);
      const digitalX=left || right || padLeft || padRight,digitalY=up || below;
      const keyX=left && right?keys.last:Number(right)-Number(left);
      const x=left || right?keyX:digitalX?padX:movementAxis(pad?.axes[0]);
      const y=digitalY?Number(below)-Number(up):movementAxis(pad?.axes[1]);
      const saved=keys?.aim,aim=saved?.attack || saved?.special || saved?.grab;
      const rawX=x || (!digitalX && aim?.x) || 0,rawY=y || (!digitalY && aim?.y) || 0;
      const walk=sampled('walk'),ground=f.ground>=0;
      const side=rawX*(walk && (digitalX || aim?.x)?64/127:1),vertical=rawY*(walk && (digitalY || aim?.y)?64/127:1);
      const squeeze=Math.max(mapped('shield')?.value || 0,mapped('shieldAlt')?.value || 0);
      const shield=down('shield') || tap('shield') || button('shield') || button('shieldAlt') || ground && squeeze>=.18;
      if(ground && button('shield') && button('shieldAlt'))this.guardAim=true;
      else if(!ground || !shield || Math.max(Math.abs(side),Math.abs(vertical))<.24)this.guardAim=false;

      const charging=f.smashCharge?.button==='aimStick';
      this.stick.sample(pad,charging);
      const strikeX=keys?.strike?.x ?? (Number(down('aimRight'))-Number(down('aimLeft')));
      const strikeY=keys?.strike?.y ?? (Number(down('aimDown'))-Number(down('aimUp')));
      const digitalStrike=!!(strikeX || strikeY),aimTap=this.stick.pressed || !!keys?.strike;
      const aimStick=this.stick.held || digitalStrike;
      const smash=down('smash') || tap('smash') || button('smash');
      const useStrike=aimStick && (aimTap || !f.prev?.aimStick || !smash || charging && !tap('smash') && f.prev?.smash);
      const useKeys=digitalStrike && (keys?.strike || !this.stick.pressed);
      const smashAim=saved?.smash && (saved.smash.x || saved.smash.y)?saved.smash:null;
      const hop=down('hop') || tap('hop') || button('hop');
      const state={
        x:this.guardAim?Math.max(-.5,Math.min(.5,side)):side,y:this.guardAim?Math.max(-.5,Math.min(.5,vertical)):vertical,
        grabX:rawX,airDodgeX:digitalX || digitalY?rawX:pad?.axes[0] || 0,
        airDodgeY:digitalX || digitalY?rawY:pad?.axes[1] || 0,
        jump:hop || down('jump') || tap('jump') || button('jump'),shortHop:hop,
        attack:down('attack') || tap('attack') || button('attack'),quickAttack:options.quickAttack,
        special:down('special') || tap('special') || button('special'),grab:down('grab') || tap('grab') || button('grab'),
        shield,smash,aimStick,tiltMode:options.tiltStick && aimStick,
        smashX:useStrike?(useKeys?strikeX:this.stick.x):(smashAim?.x ?? x),
        smashY:useStrike?(useKeys?strikeY:this.stick.y):(smashAim?.y ?? y),
        tapped:{jump:tap('jump') || tap('hop'),attack:tap('attack'),special:tap('special'),smash:tap('smash'),aimStick:aimTap,grab:tap('grab'),shield:tap('shield')}
      };
      if(ground && shield && (walk || pad?.buttons[10]?.pressed || !down('shield') && squeeze>=.18 && squeeze<.72))state.lightShield=true;
      if(options.flickJump){
        const device=pad?pad.index+':'+pad.id:'';
        if(this.flick.device!==device)this.flick={device};
        applyFlickJump(this.flick,state,y,walk || this.guardAim,tap('up'));
      }
      if(options.tapDash){
        const source=left || right?'keys':padLeft || padRight?'dpad':x?'axis':this.horizontal.paceDevice;
        this.horizontal.digitalPace(state,f,digitalX?x:0,x<0?tap('left'):x>0 && tap('right'),source);
      }
      return state;
    }
  }
  function packPreferences(config,saved){
    return [0,1].map(i=>({
      quickAttack:saved?.[i]?.[0] ?? config?.['quickAttack'+(i+1)]!==false,
      tiltStick:saved?.[i]?.[2] ?? (i && typeof config?.tiltStick2==='boolean'?config.tiltStick2:config?.tiltStick)===true,
      flickJump:saved?.[i]?.[1] ?? config?.['flickJump'+(i+1)]===true,
      tapDash:saved?.[i]?.[3]===true
    }));
  }
  // Device assignments can move. The pad layout stays with the player's seat.
  function seatBindings(seat){
    return seat.source.startsWith('keys')?Number(seat.source.slice(-1)):seat.padLayout ?? Number(seat.slot===1);
  }
  function couchLayouts(layout,preferences,profiles,styles=[]){
    const choices=['P1 layout','P2 layout'].map((name,i)=>({key:'p'+(i+1),name,style:styles[i]}));
    for(const profile of profiles){
      choices.push({key:'saved/'+profile.name,name:profile.name,style:'auto'});
      layout.pad.push({...profile.pad});
      preferences.push(packPreferences(null,[profile.prefs])[0]);
    }
    return choices;
  }
  Object.assign(window.DogPack,{PackKeys,PackInput,packPreferences,seatBindings,couchLayouts});
})();
