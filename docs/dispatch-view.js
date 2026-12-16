(() => {
  'use strict';
  const { FightView, drawFighter, drawItem, drawEffect, gripLead } = window.DogFightView;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const patterns = {
    stamp: {name:'Paw stamp', counter:'Shield when the front paw rises.', hint:'When the front paw rises, shield or back up. Step in and tap Attack as the lamp opens.'},
    charge: {name:'Rail charge', counter:'Jump over the charge.', hint:'Jump over the rush or block it. Follow the Hound and turn toward the open lamp before you attack.'},
    bell: {name:'Floor bell', counter:'Jump the bell wave.', hint:'The bell sends a brass wave along the floor. Jump the crest or block it, then close in and hit the open lamp.'},
  };
  function patternButton(move) {
    return '<button class="utility" data-boss-pattern="'+move+'">'+patterns[move].name+'</button>';
  }
  function postmark(ctx, x, y, time) {
    const rise = reduced.matches ? 0 : Math.round(Math.sin(time * 3) * 3);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y + rise));
    ctx.fillStyle = '#25243a';
    ctx.fillRect(-16, -19, 32, 38);
    ctx.fillStyle = '#f4ce76';
    ctx.fillRect(-13, -17, 26, 34);
    ctx.fillStyle = '#995b40';
    ctx.fillRect(-9, -13, 18, 26);
    for (let i = -11; i < 14; i += 7) {
      ctx.fillStyle = '#25243a';
      ctx.fillRect(-16, i, 5, 3);
      ctx.fillRect(11, i, 5, 3);
    }
    ctx.fillStyle = '#ffedbb';
    ctx.fillRect(-6, 0, 12, 6);
    ctx.fillRect(-8, -4, 4, 4);
    ctx.fillRect(-2, -7, 4, 5);
    ctx.fillRect(4, -4, 4, 4);
    ctx.restore();
  }
  function drawOpponent(ctx, e, world, time) {
    const { f, kind, phase } = e;
    if (f.absent) return;
    ctx.save();
    if (Object.hasOwn(window.DogFight.fighters, kind)) {
      if (phase === 'defeat') ctx.globalAlpha = Math.max(0, 1 - e.time / e.duration);
      drawFighter(ctx, f, world, time);
    } else {
      if (phase === 'windup' && e.move !== 'bell' && !f.stun && f.ground >= 0) {
        const width = e.move === 'charge' ? (kind === 'conductor' ? 285 : 178) : f.stats.reach;
        ctx.save();
        ctx.translate(Math.round(f.x), Math.round(f.y));
        ctx.scale(e.face, 1);
        ctx.fillStyle = '#302735';
        ctx.fillRect(8, -3, width, 5);
        ctx.fillStyle = '#efaf62';
        for (let i = 8; i < width + 8; i += 18) ctx.fillRect(i, -3, 8, 4);
        ctx.restore();
      }
      const pose = phase === 'defeat' ? phase : f.tumble || f.stun || e.hurt > 0 || f.grip ? 'hurt'
        : phase === 'approach' ? (Math.abs(f.vx) > 12 ? 'walk' : 'idle')
        : phase === 'strike' && e.move === 'charge' ? 'charge' : phase;
      const fraction = pose === 'hurt' && e.hurt ? 1 - e.hurt / 0.13
        : phase === 'approach' ? 0 : Math.min(1, e.time / e.duration);
      if (f.respawning > 0) {
        ctx.fillStyle = '#a6d5ce';
        ctx.fillRect(Math.round(f.x - 36), Math.round(f.y), 72, 4);
      }
      if (f.invuln > 0 && !reduced.matches && Math.floor(time * 12) % 2) ctx.globalAlpha = 0.55;
      if (f.tumble && !reduced.matches) {
        const cx = Math.round(f.x), cy = Math.round(f.y - f.stats.height / 2);
        ctx.translate(cx, cy);
        ctx.rotate((Math.sign(f.vx) || f.face) * Math.min(5.5, f.tumble.time * 9));
        ctx.translate(-cx, -cy);
      }
      window.DispatchActors.draw(ctx, kind, Math.round(f.x), Math.round(f.y), {
        face: f.face, pose, phase: fraction, time,
      });
      if (phase === 'windup' && e.move === 'bell') {
        // A lifting bell and a travelling clapper count down to the strike, even with sound off.
        const t = Math.min(1, e.time / e.duration), y = -f.stats.height - 7 - Math.round(t * 9);
        ctx.translate(Math.round(f.x), Math.round(f.y + y));
        ctx.fillStyle = '#302333';
        ctx.fillRect(-15, -9, 30, 13); ctx.fillRect(-10, -17, 20, 12);
        ctx.fillStyle = '#d98344';
        ctx.fillRect(-8, -15, 16, 11); ctx.fillRect(-13, -7, 26, 6);
        ctx.fillStyle = '#ffe69c';
        ctx.fillRect(-6, -14, 4, 8); ctx.fillRect(-13, -3, 26, 3);
        ctx.fillRect(reduced.matches ? -2 : Math.round(7 * Math.sin(t * 8)) - 2, 1, 5, 4);
        ctx.fillRect(-15, 10, Math.round(t * 30), 2);
      }
    }
    ctx.restore();
  }
  function drawBellWave(ctx, wave, floor) {
    for (const face of [-1, 1]) {
      const crest = Math.round(wave.x + face * wave.radius);
      if (crest < floor.x1 || crest > floor.x2) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(floor.x1, floor.y - 30, floor.x2 - floor.x1, 34); ctx.clip();
      ctx.translate(crest, floor.y); ctx.scale(face, 1);
      ctx.fillStyle = '#332337';
      ctx.fillRect(-21, -6, 31, 7); ctx.fillRect(-9, -15, 17, 11); ctx.fillRect(-5, -22, 10, 8);
      ctx.fillStyle = '#e48642';
      ctx.fillRect(-18, -5, 26, 5); ctx.fillRect(-7, -13, 13, 9); ctx.fillRect(-3, -20, 6, 9);
      ctx.fillStyle = '#fff0a1';
      ctx.fillRect(0, -19, 3, 7); ctx.fillRect(3, -12, 3, 9); ctx.fillRect(-26, -3, 6, 2);
      ctx.restore();
    }
  }
  function drawHordeDamage(ctx, foes) {
    ctx.save();
    ctx.font = '16px "Brawl Pixel", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tags = [];
    for (const { f } of foes) {
      if (!f.stocks || f.absent) continue;
      const x = Math.round(f.x), text = Math.floor(f.damage) + '%';
      const half = Math.ceil(ctx.measureText(text).width / 2) + 5;
      let y = Math.round(f.y - f.stats.height - 14);
      while (tags.some((tag) => Math.abs(tag.x - x) < tag.half + half && Math.abs(tag.y - y) < 19)) y -= 19;
      tags.push({ x, y, half });
      ctx.fillStyle = '#252337';
      ctx.fillRect(x - half, y - 9, half * 2, 18);
      ctx.fillStyle = f.damage >= 110 ? '#ff9c79' : f.damage >= 65 ? '#f4ca78' : '#fff1c7';
      ctx.fillText(text, x, y);
    }
    ctx.restore();
  }
  class DispatchView extends FightView {
    static enterScreen($){
      $('pause-label').textContent='Pause';
      const call=$('countdown');
      call.classList.remove('net-lag','sudden','fight-end','opponent-found');
      call.textContent='';
      $('cup-select').replaceChildren();
      for(const id of ['home','cup-select','online-lobby','match-set','dispatch-route','dispatch-story','lobby',
        'training-tools','match-clock','school-coach','corner-tip','recovery-tip','hud','grapple-prompt',
        'freshness-readout','wave-readout','combo-readout'])$(id).hidden=true;
      $('match').hidden=$('dispatch-hud').hidden=$('dispatch-orders').hidden=false;
      document.body.classList.remove('menu-screen','training-active','cinema-active','with-drill-readout');
      document.body.classList.add('playing','adventure-active');
    }
    beginCupOpening(retry,$){
      const remaining=retry ? 0.8 : 2.4;
      this.cupOpening={remaining,retry};
      $('countdown').textContent=retry?'1':'3';
      $('dispatch-orders').hidden=true;
      return remaining;
    }
    restoreCup(resume,world,$){
      const record=resume.checkpoint;
      Object.assign(world,record.state);
      world.random.state=record.seed;
      this.cupOpening=record.opening;
      $('countdown').textContent=record.call;
      $('dispatch-orders').hidden=record.countdown>0;
    }
    static missionReady(world,showDialog,stockLabel,tenth){
      showDialog('pause','Mission ready','<p>'+world.layout.name+' · '+stockLabel(world.dogs[0].stocks)+' · '+tenth(world.dogs[0].damage)+'%</p><div class="dialog-actions"><button class="primary" data-do="resume">Resume fight</button></div>');
      document.querySelector('#dialog-body .primary').focus();
    }
    advanceCupOpening(remaining,world,tone,$){
      const opening=this.cupOpening;
      if(!opening.retry && opening.remaining>1.12 && remaining<=1.12){
        tone(146,68,.12,0,'triangle',.08);
        tone(580,420,.16,.025,'sine',.045);
      }
      if(opening.remaining && !remaining)$('dispatch-orders').hidden=false;
      opening.remaining=remaining;
      if(!remaining && (world.time>=.36 || world.finished)){
        $('countdown').textContent='';
        this.cupOpening=null;
      }
    }
    drawCupArrival(ctx,enemy){
      const f=enemy.f,elapsed=2.4-this.cupOpening.remaining;
      let x=f.x,pose='idle',phase=0;
      const still=reduced.matches || this.cupOpening.retry;
      if(!still && elapsed<.78){
        const walk=elapsed/.78;
        x-=f.face*64*(1-walk)**2;
        pose='walk';
      }else if(!still && elapsed<1.28){pose='windup';phase=(elapsed-.78)/.5;}
      else if(!still && elapsed<1.64){pose='strike';phase=(elapsed-1.28)/.36;}
      window.DispatchActors.draw(ctx,enemy.kind,x,f.y,{face:f.face,pose,phase,time:still?0:elapsed});
      window.VersusRulebook.cupNameplate(ctx,this.displayWidth || ctx.canvas.width,x,f.y,'FINAL BOSS',f.stats.name);
      if(pose==='strike' && phase<.8){
        const stampX=f.x+f.face*88;
        ctx.fillStyle='#e5bc79';
        for(const spread of [-1,1]){
          const chip=Math.round(stampX+spread*(6+phase*32));
          ctx.fillRect(chip,Math.round(f.y-4-Math.sin(phase*Math.PI)*8),4,3);
        }
      }
    }
    missionCues({tone,sound,dispatchNotice,stockLabel,mission,sideRoute,cupRound,unlockLift,stored,rivalName}){
      return (name,e)=>{
        this.event(name,e);
        if (name === 'dispatchCheckpoint') {
          tone(485, 735, 0.12);
          tone(735, 980, 0.13, 0.12);
          dispatchNotice(stored() ? 'Checkpoint saved' : 'Checkpoint reached');
        } else if (name === 'dispatchStamp') {
          if (cupRound) return;
          tone(760, 1150, 0.09);
          dispatchNotice(unlockLift?'Postmark collected · Dead Letter Lift unlocked':'Postmark collected');
        } else if (name === 'dispatchSignal') {
          tone(330, 660, 0.19);
          dispatchNotice(e.name + ' raised');
        } else if (name === 'dispatchWave') {
          tone(420, 570, 0.12);
          if (sideRoute) dispatchNotice(mission.stops[e.wave-1]+' · '+rivalName());
          else if (mission.rules === 'horde') dispatchNotice('Wave ' + e.wave);
        } else if (name === 'ko') {
          sound(name, e);
          dispatchNotice(e.f.stats.name + (e.remaining ? ' · ' + stockLabel(e.remaining) + ' left' : ' out'));
        } else if (name === 'stockShare') {
          tone(392,494,0.09);tone(494,659,0.16,0.09);
          dispatchNotice('P'+(e.seat+1)+' is back · Stock from P'+(2-e.seat));
        } else if (name === 'rallyHit') dispatchNotice('P'+(e.seat+1)+' landed the comeback hit!');
        else if (name === 'stockTie') dispatchNotice('Tiebreak · One stock each');
        else if (name === 'hoist') dispatchNotice('Gantry catch · Armor damaged');
        else if (name === 'dispatchVictory') dispatchNotice(cupRound ? 'Copper Hound defeated' : 'Mission clear');
        else if (name === 'machineWindup') {
          if (e.move === 'bell') { tone(540, 485, 0.22); tone(810, 735, 0.23, 0.36); }
          else tone(e.move === 'charge' ? 240 : 160, e.move === 'charge' ? 390 : 210, 0.18, 0, 'triangle', 0.07);
        } else if (name === 'machineDown') {
          tone(215, 48, 0.18);
          tone(620, 435, 0.12, 0.1);
        } else if (name === 'machineSwing') tone(135, 55, 0.11);
        else sound(name, e);
      };
    }
    static pausePanel(world,showDialog,screenAction) {
      const restart=world.checkpoint && world.atCheckpoint?.stocks===1 ?
        '<button class="utility" data-do="dispatch-rematch">Restart mission</button>' : '';
      showDialog('pause','Adventure paused','<p>'+world.layout.name+' · '+world.objective+
        '</p><div class="dialog-actions"><button class="primary" data-do="resume">Resume</button><button class="utility" data-do="suspend-mission">Suspend &amp; quit</button><button class="utility" data-do="dispatch-retry">Retry</button>'+restart+'<button class="utility" data-do="controls">Controls</button><button class="utility" data-do="moves">Move list</button>'+screenAction+
        '</div><div class="dialog-actions"><button class="utility" data-do="route">Route map</button><button class="utility" data-do="home">Main menu</button></div>'+this.patternChoices(world));
      document.querySelector('[data-do=resume]').focus();
    }
    static fallPanel(world,fightStocks,showDialog,stockLabel){
      showDialog(
        'dispatch-fall',
        world.bridge ? 'Runner down' : 'Out of stocks',
        '<p>Restart at ' + (world.layout.checkpoints[world.checkpoint - 1]?.name || world.layout.name) +
          (world.bridge ? '.' : ' with ' + stockLabel(world.atCheckpoint?.stocks ?? fightStocks) + ' at ' +
          Math.floor(world.atCheckpoint?.damage || 0) + '%.') +
          '</p><div class="dialog-actions"><button class="primary" data-do="dispatch-retry">Retry</button>' +
          (!world.bridge && world.checkpoint ? '<button class="utility" data-do="dispatch-rematch">Restart mission</button>' : '') +
          '<button class="utility" data-do="route">Route map</button></div>'+this.patternChoices(world),
        false,
      );
      document.querySelector('[data-do=dispatch-retry]').focus();
    }
    static patternChoices(world) {
      if (world.layout.rules !== 'boss') return '';
      const last = world.lastBossHit;
      return '<h3>Practice a boss attack</h3>'+
        (last && patterns[last]?'<p>Last hit · '+patterns[last].name+'. '+patterns[last].hint+'</p>':'')+
        '<div class="dialog-actions">'+Object.keys(patterns).map(patternButton).join('')+'</div>';
    }
    static bossLoss(world) {
      const armor=Math.ceil(world.foes[0].hp);
      if(!armor)return 'The armor broke as your last stock fell.';
      const tip=world.lastBossHit==='charge' && world.dogs[0].kind==='brisket'?'Shield the charge.':
        patterns[world.lastBossHit]?.counter || 'Strike when the lamp opens.';
      return armor+' armor left. '+tip;
    }
    static lessonPanel(world, parked, showDialog) {
      const move = world.bossLesson.move, outcome = world.finished;
      const titles = {caught:'That one connected', missed:'The lamp closed', fell:'Pip went offstage', countered:'Clean counter'};
      const advice = outcome === 'countered' ? 'You avoided the hit and struck the open lamp.' : patterns[move].hint;
      const others = Object.keys(patterns).filter(id=>id!==move);
      showDialog(outcome?'boss-result':'pause', outcome?titles[outcome]:'Boss practice paused',
        '<p><strong>'+patterns[move].name+'</strong> · '+advice+'</p><div class="dialog-actions">'+
        (outcome?'':'<button class="primary" data-do="resume">Resume practice</button>')+
        '<button class="'+(outcome?'primary':'utility')+'" data-do="boss-return">'+(parked.finished?'Retry Bell Depot':'Resume Bell Depot')+'</button>'+
        '<button class="utility" data-boss-pattern="'+move+'">Try again</button>'+others.map(patternButton).join('')+'</div>', !outcome);
      document.querySelector(outcome?'[data-do=boss-return]':'[data-do=resume]').focus();
    }
    static duoSheet(names,showDialog,rally=false) {
      showDialog('depot-team','Bell Depot doubles',
        '<p>P1 '+names[0]+' and P2 '+names[1]+' take on the Copper Hound. You each have three stocks. Either dog can finish the fight.</p>'+
        '<p>Jump or shield the bell wave, then hit the open lamp together. Your attacks pass through your partner.</p>'+
        '<p>Out of stocks? Hold Jump for half a second to borrow a spare from your partner. For an immediate return, hold Shield and tap Jump.</p>'+
        '<details id="rally-options"'+(rally?' open':'')+'><summary>Practice a comeback · Last-stock rally</summary>'+
        '<p>One dog starts out. The other has two stocks at 60% damage. Borrow a stock, land a hit with the returning dog and defeat the Copper Hound from half armor.</p>'+
        '<div class="dialog-actions"><button class="utility" data-do="share-p1">P1 returns · '+names[0]+'</button>'+
        '<button class="utility" data-do="share-p2">P2 returns · '+names[1]+'</button></div></details>'+
        '<div class="dialog-actions"><button class="primary" data-do="depot-start">Fight together</button>'+
        '<button class="utility" data-do="lobby">Fighter select</button></div>');
      document.querySelector(rally?'[data-do=share-p1]':'[data-do=depot-start]').focus();
    }
    static duoPanel(world,showDialog) {
      const won=world.finished==='exit', done=!!world.finished;
      const team=world.team.map((f,i)=>'P'+(i+1)+' '+f.stats.name+' · '+f.stocks+(f.stocks===1?' stock':' stocks')).join(' / ');
      const left=Math.ceil(world.foes[0].hp);
      const rally=world.rally, seat=rally?.seat ?? 0, player='P'+(seat+1);
      const retry=rally?'share-p'+(seat+1):'depot-start';
      const shares=world.borrowed.reduce((a,b)=>a+b);
      const rallyReport=rally?(world.borrowed[seat]?player+(rally.countered?' returned and hit the Hound.':' returned. Land a hit after leaving the lift.') :
        player+' can borrow a stock while the other dog has two.'):'';
      showDialog(done?'boss-result':'pause',done?(won?(rally?.countered?'Comeback clear':'Copper Hound defeated'):'Team out of stocks'):
        (rally?'Last-stock rally paused':'Bell Depot doubles paused'),
        '<p>'+team+'</p><p>'+(won?'The depot bell is quiet.':left+' armor left · Strike when the lamp opens.')+'</p>'+
        (rallyReport?'<p>'+rallyReport+'</p>':shares?'<p>'+shares+(shares===1?' stock shared.':' stocks shared.')+'</p>':'')+
        '<div class="dialog-actions">'+(done?'<button class="primary" data-do="'+retry+'">'+(rally?'Repeat rally':'Rematch together')+'</button>':
          '<button class="primary" data-do="resume">Resume</button><button class="utility" data-do="controls">Controls</button><button class="utility" data-do="couch-pads">Assign controllers</button>')+
        (rally?'<button class="utility" data-do="share-p'+(2-seat)+'">Swap roles</button><button class="utility" data-do="depot-start">Full boss fight</button>':'')+
        '<button class="utility" data-do="lobby">Fighter select</button></div>',!done);
      document.querySelector(done?'[data-do='+retry+']':'[data-do=resume]').focus();
    }
    static sharePrompt(world,$,jump) {
      let call=$('stock-share');
      const seat=world.team?.findIndex(f=>f.absent) ?? -1;
      if (seat<0 || world.finished || world.clearDelay) { if(call)call.hidden=true; return; }
      if (!call) {
        call=document.createElement('div');call.id='stock-share';
        call.innerHTML='<small role="status"></small><progress max="30" aria-label="Hold Jump to borrow one stock"></progress>';
      }
      const parent=$(seat?'machine-name':'runner-name').parentElement;
      if(call.parentElement!==parent)parent.append(call);
      const offer=world.stockOffer,label=call.firstElementChild,bar=call.lastElementChild;
      const text=offer?(offer.release?'Release '+jump:'Hold '+jump+' · Borrow 1 stock'):'Out · Partner on last stock';
      if (text!==label.textContent) label.textContent=text;
      call.hidden=false;bar.hidden=!offer;bar.value=offer?.held || 0;
    }
    static sailOrder(world,recovery,helpers) {
      const f=world.dogs[0];
      if(world.chapter!==2 || f.kind!=='clover' || f.ledge || f.respawning || f.stocks<1 ||
          f.ground>=0 || world.finished || f.stockLift)return;
      const sailing=f.attack?.moveId==='cloverSail';
      if(sailing ? f.attack.folded || f.attack.released : !(recovery&2) || f.attack || f.dodge || f.airDodge)return;
      const device=helpers.device();
      const special=device===1?helpers.padFor(0,'special'):device===2?'Special':helpers.keyFor(0,'special');
      if(!sailing)return 'Disc Sail · Hold '+(device?'Up':helpers.keyFor(0,'up'))+' + '+special;
      if(recovery===null)return 'Release '+special+' to land';
      const deck=world.terrain[0];
      const side=f.x<deck.x1?'right':f.x>deck.x2?'left':'';
      if(!side)return;
      return 'Hold '+special+' and steer '+(device?side:side+' ('+helpers.keyFor(0,side)+')');
    }
    static refreshScore(world,adventureKey,cupAttempt,roomCount,helpers) {
      const {$,tenth,showPercent,recoveryStrip,stockLabel,stockPaws,offstageOptions,grapplePrompt,seatPad,padFor,keyFor,countMarks}=helpers;
      const hero = world.dogs[0], foes = world.foes;
      const recovery = world.bridge || hero.absent ? null : offstageOptions(hero, world.terrain);
      const grip = world.grapple;
      const order = !grip || grip.phase === 'throw' || world.team ? DispatchView.sailOrder(world,recovery,helpers) || world.objective : grapplePrompt(world,grip,0);
      const offer=world.stockOffer, jump=offer && (seatPad(offer.seat)?padFor(offer.seat,'jump'):
        !offer.seat && matchMedia('(pointer:coarse)').matches?'Jump':keyFor(offer.seat,'jump'));
      const key = [world.roomIndex, world.wave, hero.stocks, tenth(hero.damage), world.stamps, order, recovery,jump,offer?.held,offer?.release,
        world.team?.[1].stocks,world.team && tenth(world.team[1].damage),...foes.flatMap((e) => [e.f.stocks, tenth(e.f.damage), e.hp])].join('|');
      if (key === adventureKey) return key;
      const marks=world.bossLesson?'Practice · Avoid the hit, then counter':world.sideRoute?'Noodle / Brisket / Clover':cupAttempt ? '' :
        'Postmarks ' + countMarks(world.stamps) + ' / ' + roomCount;
      DispatchView.updateScoreboard(world,recovery,order,marks,{$,tenth,showPercent,showStocks,recoveryStrip,jump});
      return key;
      function showStocks(element, count, name) {
        const label = name + ' · ' + stockLabel(count);
        if (element.getAttribute('aria-label') === label) return;
        element.innerHTML = stockPaws(count);
        element.setAttribute('aria-label', label);
        element.title = label;
      }
    }
    static updateScoreboard(world,recovery,order,marks,{$,tenth,showPercent,showStocks,recoveryStrip,jump}) {
      const hero=world.dogs[0], foes=world.foes, lead=foes[0];
      const boss=world.layout.rules==='boss', horde=world.layout.rules==='horde';
      $('duo-armor').hidden=!world.team;
      $('runner-percent').hidden=!!hero.absent;
      DispatchView.sharePrompt(world,$,jump);
      $('runner-score').hidden = !!world.bridge;
      $('runner-recovery').hidden = recovery === null;
      if (recovery !== null) $('runner-recovery').innerHTML = recoveryStrip(recovery);
      if (!world.bridge) {
        showPercent($('runner-percent'), hero.damage);
        showStocks($('runner-lives'), hero.stocks, hero.stats.name);
      }
      $('machine-meter').hidden = !lead;
      if (lead) {
        $('machine-name').textContent = horde ? 'Sorting crew' : lead.f.stats.name;
        $('rival-score').hidden = boss;
        $('machine-health').hidden = !boss;
        if (boss) {
          $('machine-health').max = lead.maxHP;
          $('machine-health').value = lead.hp;
          if (world.team) {
            const partner=world.team[1];
            $('runner-name').textContent='P1 '+hero.stats.name;
            $('machine-name').textContent='P2 '+partner.stats.name;
            $('rival-score').hidden=false;
            $('rival-percent').hidden=!!partner.absent;
            $('rival-score').removeAttribute('aria-label');
            showPercent($('rival-percent'),partner.damage);
            showStocks($('rival-lives'),partner.stocks,'P2 '+partner.stats.name);
            marks='Copper Hound · '+Math.ceil(lead.hp)+' / '+lead.maxHP+' armor';
          }
        } else {
          $('rival-percent').hidden = horde;
          if (!horde) showPercent($('rival-percent'), lead.f.damage);
          const team = world.sideRoute?'Lift crew':horde ? 'Sorting crew' : world.layout.rules === 'relay' ? 'Cage guards' : lead.f.stats.name;
          showStocks($('rival-lives'), world.rivalStocks, team);
          if (horde) $('rival-score').setAttribute('aria-label', foes.filter((e) => e.f.stocks)
            .map((e) => e.f.stats.name + ' ' + tenth(e.f.damage) + '%').join(', '));
          else $('rival-score').removeAttribute('aria-label');
        }
      }
      $('dispatch-marks').textContent = marks;
      $('dispatch-marks').hidden = !marks;
      if ($('dispatch-objective').textContent !== order) $('dispatch-objective').textContent = order;
    }
    drawEdgePortrait(ctx, f, x, y, time, world) {
      const kind = f.encounter?.kind;
      if (!kind || Object.hasOwn(window.DogFight.fighters, kind)) return super.drawEdgePortrait(ctx, f, x, y, time, world);
      ctx.translate(x, y + 14);
      const scale = kind === 'conductor' ? 0.33 : 0.46;
      ctx.scale(scale, scale);
      window.DispatchActors.draw(ctx, kind, 0, 0, { face: f.face, time, pose: 'hurt' });
    }
    event(name, e) {
      super.event(name, e);
      if (name === 'machineSwing' && e.kind === 'conductor' && e.move === 'stamp')
        this.shake = Math.max(this.shake, 5);
    }
    draw(canvas, world, dt) {
      this.fitCanvas(canvas);
      const { width, height } = canvas;
      world.setCameraWidth(width);
      const ctx = canvas.getContext('2d'),
        t = world.time,
        l = world.layout;
      const shake =
        reduced.matches || this.shakeEnabled === false ? 0 : Math.sin(t * 86) * Math.min(5, this.shake);
      const travel = l.length - width;
      const x = Math.round(travel <= 0 ? travel / 2 : Math.max(0, Math.min(travel, world.cameraX + shake)));
      const lead = world.team?.find(f=>!f.absent) || world.dogs[0];
      const top = height >= 675 ? Math.round((675 - height) / 2) :
        Math.round(Math.max(0, Math.min(675 - height, lead.y - height * 0.65)));
      this.shake = Math.max(0, this.shake - 52 * dt);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(0, -top);
      if(l.id==='eastsignal'){
        const marker=3-world.foes[0].f.stocks;
        // The train advances only with the fight. A long defensive stock
        // cannot run down a second, invisible clock.
        if(this.signalRound!==world || reduced.matches)this.trainMarker=marker;
        else this.trainMarker=Math.min(marker,this.trainMarker+dt*(marker===3?1.6:.62));
        this.signalRound=world;
      }
      window.YardArt.draw(ctx, {
        trainMarker:this.trainMarker,
        cameraX: x,
        top, width, height,
        time: reduced.matches ? 0 : t,
        terrain: world.terrain,
        room: l.id,
        floor: world.wave,
        length: l.length,
        combat: !world.bridge,
        stockArena: !!l.rules,
        gateX: world.bridge?.nextSignal?.gate,
        gateClosed: !!world.bridge?.nextSignal,
        checkpoints: world.bridge ? l.checkpoints.map((cp, i) => ({ x: cp.x, lit: i < world.checkpoint })) : [],
        exitX: l.exit,
        exitOpen: !world.bridge?.nextSignal,
      });
      ctx.translate(-x, 0);
      if (world.bridge) {
        world.bridge.draw(ctx, world.terrain, x, width);
        if (!(world.stamps & (1 << world.roomIndex))) postmark(ctx, l.stamp.x, l.stamp.y, t);
      }
      for (const fx of this.effects) if (fx.behind) drawEffect(ctx, fx);
      const hero = world.dogs[0];
      if (world.foes[0]?.wavefront) drawBellWave(ctx, world.foes[0].wavefront, world.terrain[0]);
      for (const enemy of world.foes) {
        if(this.cupOpening?.remaining && enemy.kind==='conductor')this.drawCupArrival(ctx,enemy);
        else drawOpponent(ctx,enemy,world,t);
      }
      if (world.team) {
        for (const [seat,f] of world.team.entries()) {
          if (f.absent) continue;
          drawFighter(ctx,f,world,t);
          const px=Math.round(f.x), py=Math.round(f.y-f.stats.height-24-seat*12);
          ctx.fillStyle='#241f2d';ctx.fillRect(px-14,py-7,28,15);
          ctx.fillStyle=seat?'#8be6e1':'#ffd478';
          ctx.font='12px "Brawl Pixel", monospace';ctx.textAlign='center';
          ctx.fillText('P'+(seat+1),px,py+5);
        }
      } else {
        drawFighter(ctx,hero,world,t);
        if(this.cupOpening?.remaining)window.VersusRulebook.cupNameplate(ctx,this.displayWidth || ctx.canvas.width,hero.x,hero.y,'YOU',hero.stats.name);
      }
      if (world.grapple) gripLead(ctx, world.dogs[world.grapple.owner], world.grapple);
      if (l.rules === 'horde') drawHordeDamage(ctx, world.foes);
      for (const shot of world.projectiles) drawItem(ctx, shot);
      for (const fx of this.effects) {
        if (!fx.behind) drawEffect(ctx, fx);
        fx.life -= dt;
      }
      this.effects = this.effects.filter((fx) => fx.life > 0);
      ctx.restore();
      if (!world.bridge) this.drawOffscreen(ctx, world, x, top, width, height, 1, t);
    }
  }
  window.DispatchView = DispatchView;
})();
