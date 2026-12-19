/* Practice and first-match readouts. */
(() => {
  'use strict';
  const {moves,specials,smashes,pummels,throws,grabs,rageScale,moveFreshness,isSweetPractice,isFootstoolPractice,isReversalPractice}=window.DogFight;
  const $=id=>document.getElementById(id);
  const tenth=n=>Number(n.toFixed(1));
  const reachStudies=new WeakMap();
  function armReach(world,enabled){
    if(enabled)reachStudies.set(world,{attack:null,closest:null});
    else reachStudies.delete(world);
  }
  function setReachOpening(world){
    const [player,rival]=world.dogs, floor=world.terrain[0];
    const jab=moves[player.kit.ground[0]], middle=(floor.x1+floor.x2)/2;
    const spacing=jab.box[0]+jab.box[2]+rival.stats.width+26;
    for(const [index,f] of world.dogs.entries()){
      Object.assign(f,{x:middle+(index?1:-1)*spacing/2,y:floor.y,ground:0,face:index?-1:1,vx:0,vy:0});
    }
  }
  // The midpoint along an overlapping axis gives a stable pair of points on the two contact boxes.
  function nearestAxis(a,ra,b,rb){
    if(a+ra<b-rb)return [a+ra,b-rb];
    if(b+rb<a-ra)return [a-ra,b+rb];
    const shared=(Math.max(a-ra,b-rb)+Math.min(a+ra,b+rb))/2;
    return [shared,shared];
  }
  function sampleReach(world,f,rival,attack,area,height){
    const study=reachStudies.get(world);
    if(!study || f.index!==world.trainingPlayerSlot || rival.absent || rival.respawning || rival.stockLift ||
        !['jab','jab2','finisher','tilt','dash','heavy','aerial'].includes(attack.name))return;
    if(study.attack!==attack){
      study.attack=attack;study.closest=null;
      if(study.coaching)study.start=Math.max(0,study.next+1-Math.round(attack.time*60)-15);
    }
    const body={x:rival.x,y:rival.y-height*.52,rx:rival.stats.width,ry:height*.4};
    const [x1,x2]=nearestAxis(area.x,area.rx,body.x,body.rx);
    const [y1,y2]=nearestAxis(area.y,area.ry,body.y,body.ry);
    const gap=Math.hypot(x2-x1,y2-y1);
    if(study.closest && gap>=study.closest.gap)return;
    const frame=Math.round(attack.time*60);
    study.closest={swing:{...area},body,x1,y1,x2,y2,gap,frame,label:f.lastMove,
      sameFloor:f.ground>=0 && f.ground===rival.ground};
  }
  function finishedMiss(world){
    const study=reachStudies.get(world), player=world.dogs[world.trainingPlayerSlot];
    if(!study?.attack || player.attack===study.attack)return null;
    const {attack,closest}=study;
    study.attack=study.closest=null;
    if(!closest?.gap || attack.hitBeat>=0 || attack.connected || attack.ballHit || player.stun || player.grip ||
        player.clashRecoil || player.stockLift || player.respawning)return null;
    const dx=closest.x2-closest.x1,dy=closest.y2-closest.y1;
    const hint=Math.abs(dx)>=Math.abs(dy)?'Step '+(dx>0?'right':'left')+' and try again.':
      dy>0?'Swing lower on the next try.':'Swing higher on the next try.';
    closest.caption=closest.label+' missed by '+Math.ceil(closest.gap)+' px on frame '+closest.frame+'. '+hint;
    return closest;
  }
  function drawMiss(ctx,miss){
    ctx.save();ctx.setLineDash([5,3]);
    for(const [box,tint] of [[miss.swing,'#ff8a78'],[miss.body,'#98dec8']]){
      const {x,y,rx,ry}=box;
      ctx.strokeStyle='#232333';ctx.lineWidth=4;ctx.strokeRect(x-rx,y-ry,rx*2,ry*2);
      ctx.strokeStyle=tint;ctx.lineWidth=2;ctx.strokeRect(x-rx,y-ry,rx*2,ry*2);
    }
    ctx.setLineDash([]);ctx.strokeStyle='#f7ce74';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(miss.x1,miss.y1);ctx.lineTo(miss.x2,miss.y2);ctx.stroke();
    ctx.fillStyle=ctx.strokeStyle;
    for(const [x,y] of [[miss.x1,miss.y1],[miss.x2,miss.y2]])ctx.fillRect(x-3,y-3,6,6);
    ctx.restore();
  }
  const firstReach={
    step(world,corner,tick,enabled){
      const card=world.matchCard;
      if(!enabled || corner.target || world.end!==null || world.suddenDeath || card.losses.length || card.players[0].hits){
        if(corner.spacing)delete corner.spacing;
        reachStudies.delete(world);
        return;
      }
      let study=reachStudies.get(world);
      if(!study){
        study={coaching:true,attack:null,closest:null};
        reachStudies.set(world,study);
      }
      study.next=tick;
      const miss=finishedMiss(world);
      if(miss?.sameFloor && miss.x1!==miss.x2 && miss.y1===miss.y2){
        corner.spacing={move:miss.label,gap:Math.ceil(miss.gap),start:study.start,at:world.matchFrames};
      }
    },
    available(world,corner,tape){
      return !!(corner?.spacing && tape && (tape.reel || corner.spacing.start>=tape.count-tape.length) &&
        (!corner.cue || corner.cue==='opening') && !world.dogs[0].stun && !world.grapple &&
        world.dogs[0].ground>=0 && world.dogs[0].ground===world.dogs[1].ground);
    },
    cue(world,corner){
      if(world.matchFrames-corner.spacing.at>180)return '';
      const [pip,rival]=world.dogs,dx=rival.x-pip.x,dir=dx<0?'left':'right';
      if(dx*pip.face<0)return 'turn/'+dir;
      const box=moves[pip.kit.ground[0]].box;
      return Math.abs(dx)>box[0]+box[2]+rival.stats.width?'close/'+dir:'jab/'+dir;
    },
    line(cue,miss,label){
      const [action,side]=cue.split('/'),key=label('attack');
      const text=action==='turn'?'Turn toward Brisket with '+label(side)+', then release and tap '+key+'.':
        action==='close'?'Move closer with '+label(side)+', then release and tap '+key+'.':
        'Brisket is in reach. Release the direction and tap '+key+'.';
      return [miss.move+' fell short',text];
    },
    opening(tape,miss){
      const oldest=tape.count-tape.length;
      if(miss.start>=oldest)return tape.playback(miss.start-oldest).battle;
      return new window.MatchReview.MatchFilm(tape.fullMatch()).playback(miss.start).battle;
    },
    brief(miss){
      $('corner-title').textContent=miss.move+' missed by '+miss.gap+' px';
      $('corner-line').textContent='Close the gap and land a hit before Brisket.';
      $('corner-tip').hidden=false;
    },
    report(world,visit,showDialog){
      const hits=world.matchCard.players.map((p,i)=>p.hits>visit.reachStart.matchCard.players[i].hits);
      if(!hits.some(Boolean))return false;
      const clean=hits[0] && !hits[1];
      const heading=clean?'You landed first':hits[0]?'Both swings landed':'Brisket landed first';
      const line=clean?'Your approach put Pip in range.':hits[0]?'You reached Brisket as he swung. Try a shorter approach.':
        'Let his swing pass, then step in and jab.';
      showDialog('reach-result',heading,'<p>'+line+'</p><div class="dialog-actions"><button class="'+(clean?'primary':'utility')+
        '" data-do="return-fight">Back to fight</button><button class="'+(clean?'utility':'primary')+
        '" data-do="rehearse">Retry approach</button></div>',false);
      document.querySelector('#dialog-body .primary').focus();
      return true;
    }
  };
  const moveLabel = id => (moves[id] || specials[id] || smashes[id] || pummels[id] || throws[id]).label;
  function freshnessResult(sample) {
    const parts = [];
    if (sample.hits) {
      parts.push(tenth(sample.damage) + '% damage');
      if (sample.launch) parts.push(Math.round(sample.launch) + ' px/s');
      if (Number.isFinite(sample.angle)) parts.push(sample.angle + '° at contact');
    }
    if (sample.blocks) parts.push(sample.shieldFrames + 'f shieldstun');
    if (sample.outcome) parts.push(sample.outcome);
    return parts.join(' · ');
  }
  function updateFreshnessReadout(world, player, lab) {
    const { last, previous } = lab;
    const id = last?.moveId || previous?.last.moveId;
    $('freshness-name').textContent = lab.drive ? (last ? moveLabel(last.moveId) : 'Launch height') + ' · ' +
      (lab.drive.edge ? 'Ledge' : 'Center') + ' · ' + world.dogs[1].stats.name + ' at ' + lab.baseline + '%' :
      lab.rageDamage != null ? player.stats.name + ' at ' + lab.rageDamage + '% · Rage +' +
      tenth((rageScale(lab.rageDamage) - 1) * 100) + '%' : last ? moveLabel(last.moveId) + ' · ' + tenth(last.power * 100) + '% power' :
      lab.koTest ? smashes[player.kit.smashes.up].label + ' KO test' : 'Move freshness';
    const result = last ? freshnessResult(last) : world.dogs[1].stats.name + ' at ' + lab.baseline + '%';
    if ($('freshness-contact').textContent !== result) $('freshness-contact').textContent = result;
    $('freshness-previous').hidden = !previous;
    if (previous) {
      const label = lab.drive ? moveLabel(previous.last.moveId) + ' at ' + previous.baseline + '% · ' + (previous.edge ? 'Ledge' : 'Center') :
        previous.rageDamage != null ? 'At ' + previous.rageDamage + '%' :
        last?.moveId === previous.last.moveId ? 'Previous' : 'Previous ' + moveLabel(previous.last.moveId);
      $('freshness-previous').textContent = label + ' · ' + freshnessResult(previous.last);
    }
    if (lab.drive) $('freshness-percent').textContent = 'Set rival to ' + (lab.baseline ? 0 : 60) + '%';
    $('freshness-summary').textContent = 'Recent moves ' + player.moveHistory.length + '/9' +
      (id ? ' · Next ' + tenth(moveFreshness(player, id) * 100) + '%' : '');
    $('freshness-list').replaceChildren(...player.moveHistory.map(entry => {
      const li = document.createElement('li');
      li.textContent = moveLabel(entry.moveId) + (entry.shieldOnly ? ' · shield' : '');
      return li;
    }));
  }
  function turnPanel(world) {
    world.turnPractice={};
    const [runner,partner]=world.dogs, floor=world.terrain[0];
    runner.x=(floor.x1+floor.x2)/2;
    partner.x=floor.x2-partner.stats.width;
    runner.lastMove='';
    return 'Dash left or right, then press the opposite direction. Try a quick flick, then a longer run.';
  }
  function measureTurn(world,{f,run,entering}) {
    const sample=world.turnPractice;
    if(entering || sample.run!==run){
      sample.run=run;sample.x=f.x;sample.time=world.time;
    }
    if(f.run!==run){
      const frames=1+Math.round((world.time-sample.time)*60), travel=Math.round(Math.abs(f.x-sample.x));
      f.lastMove=(run.turned?'Run turnaround':'Dash reversal')+' · '+frames+
        (frames===1?' frame':' frames')+' · '+travel+' px';
      delete sample.run;
    }
  }
  function event(world,name,e,practiceFight) {
    if(name==='practiceTurn' && world?.turnPractice)measureTurn(world,e);
    if (world?.launchPractice && e.f?.index === 0) launchFeedback(world, name, e);
    if (world?.meteorPractice && e.f?.index === 0) meteorFeedback(world, name, e);
    if (world?.survivalPractice && e.f?.index === 0) survivalFeedback(world, name, e);
    if (world?.stockPractice && e.f?.index === world.stockPractice.slot && name.startsWith('stock'))
      stockFeedback(world, name, e);
    if (name === 'chaseCue' || name === 'chaseResult') chaseFeedback(world, name, e);
    if (world?.wallPractice && e.f?.index === 0) wallFeedback(world, name, e);
    if (name === 'shieldCue' || name === 'shieldResult') shieldFeedback(world, name, e);
    if (world?.edgePractice && (name === 'edgeCue' || name === 'edgeLand' || name === 'edgeResult' ||
        (world.edgePractice.corner && (name === 'cornerCue' || (name === 'shieldSlip' && e.f.index === 0))) ||
        name === 'edgeOpen' || (world.edgePractice.timeCatch && name === 'ledge' && e.f.index === 1) ||
        ((name === 'teeter' || name === 'edgeCancel') && e.f.index === 0))) edgeFeedback(world, name, e);
    if (name === 'waveContact' || name === 'waveResult') waveFeedback(world);
    if (world?.spacingPractice && (name === 'spacingContact' || name === 'spacingLand' || name === 'spacingJab' ||
        name === 'spacingCancelStart' || name === 'spacingCancelCue' || name === 'footstoolCue' || name === 'apexCue' ||
        name === 'apexGuard' || name === 'apexParry' || name === 'airPowerCue' ||
        (name === 'fastFall' && e.f.index === 0 && world.spacingPractice.pattern === 'fastfall') ||
        (name === 'footstool' && isFootstoolPractice(world.spacingPractice)) ||
        name === 'spacingResult' || name === 'spacingRetry' || (name === 'specialTurn' && e.f.index === 0 && isReversalPractice(world.spacingPractice))))
      spacingFeedback(world, name, e);
    if (name === 'escapeCue' || name === 'escapeResult') escapeFeedback(world, e);
    if (world?.climbPractice && (name === 'climbCue' || name === 'climbResult' ||
        (name === 'ledgeClimbPlant' && world.climbPractice.role !== 'patience' && world.climbPractice.phase === 'active')))
      climbFeedback(world, name, e);
    if (name === 'platformResult' || name === 'platformClimb' || name === 'platformBlock' ||
        (name === 'platformDrop' && world?.platformPractice && e.f.index === 0) ||
        (name === 'airPlatformPass' && world?.platformPractice?.pattern === 'layers' && e.f.index === 0))
      platformFeedback(world, name, e);
    if (name === 'airStart' || name === 'airCue' || name === 'airResult') airFeedback(world, name, e);
    if (world?.rollPractice && e.f?.index === 0 && (name === 'ledgeRoll' || name === 'rollResult'))
      rollFeedback(world, name, e, practiceFight);
    if (world?.trumpPractice) trumpFeedback(world, name, e);
  }
  function reversalTip(world, d) {
    const back = d.dir > 0 ? 'left' : 'right', forward = d.dir > 0 ? 'right' : 'left';
    return d.pattern === 'reverse' ? 'Drifting ' + forward + ', rival behind. Tap Special with no direction, then flick ' + back +
      ' to reverse into them. On a retry, flick and release ' + back + ' before Special to hit while drifting away.' :
      'Rival ahead. Flick ' + back + ', release, tap Special, then immediately flick ' + forward +
      ' and release. ' + (d.guard && world.dogs[0].kind !== 'brisket' ? 'Land beyond the shield grab.' :
        d.guard ? 'Catch the shield with Collar Toss while sliding back.' : 'Hit the rival while sliding back past the chalk.');
  }
  function spacingFeedback(world, name, e) {
    const practice = world.spacingPractice, status = $('spacing-status');
    if (practice.pattern === 'airPower') {
      if (name === 'spacingRetry') {
        status.dataset.result = 'ready';
        status.textContent = 'Watch the chalk';
        $('recovery-tip').textContent = 'Tap Attack as your paws reach the chalk on the way down.';
        return;
      }
      if (name === 'airPowerCue') {
        status.dataset.result = 'swing';
        status.textContent = 'Tap Attack';
        return;
      }
      if (name !== 'spacingResult') return;
      const summarize = r => (r.short ? 'Short hop' : 'Full jump') + ' · ' + r.hits +
        (r.hits === 1 ? ' hit' : ' hits') + ' · ' + tenth(r.damage) + '% · ready on frame ' + r.frames;
      status.dataset.result = e.outcome;
      status.textContent = practice.result ? summarize(practice.result) : e.outcome === 'other' ? 'Different move' : 'Missed';
      $('recovery-tip').textContent = (practice.previous ? 'Last time you got ' + summarize(practice.previous) + '. ' : '') +
        (practice.result ? 'Press Hop or Jump again to compare.' :
          'Press Hop or Jump to retry. Keep the stick centered and tap Attack as your paws reach the chalk on the way down.');
      return;
    }
    if (practice.pattern === 'fastfall') {
      const tip = $('recovery-tip');
      if (name === 'apexCue') {
        status.dataset.result = 'apex';
        status.textContent = practice.pauseAtApex ? 'Apex · choose your descent' : 'Apex · flick Down';
        tip.textContent = 'Hold Shield alone to float. For a fast-fall, tap Down here and hold Shield through Pip’s reply.';
      } else if (name === 'fastFall') {
        status.dataset.result = 'drop';
        status.textContent = 'Fast-fall · hold Shield';
      } else if (name === 'apexGuard' || name === 'apexParry') {
        status.dataset.result = name;
        status.textContent = name === 'apexGuard' ? 'Guard up' : 'Parry · Up + Attack';
      } else if (e.outcome) {
        status.dataset.result = e.outcome;
        status.textContent = {blocked:'Blocked Scramble',clipped:'Hit by Scramble',miss:'Missed the shield',clear:'Cleared the counter',
          parried:'Parried Scramble',punish:'Parry into ' + (moves[practice.punish]?.label || 'punish')}[e.outcome];
        if (practice.attackerReady != null) status.textContent += ' · grounded and ready +' + practice.attackerReady + 'f';
        else if (e.outcome === 'clipped' && practice.landing === null) status.textContent += ' · still airborne';
        tip.textContent = (practice.defenderReady != null ? 'Pip could jump on frame +' + practice.defenderReady + ' after the block. ' : '') +
          (e.outcome === 'blocked' && world.dogs[0].kind !== 'clover' ?
            'Retry and release Shield at Guard up. Tap Up + Attack on the parry.' :
            'Choose Fast-fall pressure to retry. Turn off Pause at apex to practice the timing.');
      }
      return;
    }
    if (isSweetPractice(practice)) {
      if (!e.outcome) return;
      status.dataset.result = e.outcome;
      const show = r => r.label + ' · ' + r.damage + '% · ' + r.angle + '° · ' + r.speed + ' px/s';
      status.textContent = e.outcome === 'miss' ? 'Missed the rival' : e.outcome === 'other' ?
        'Different move · ' + (moves[practice.contact]?.label || 'hit') : show(practice.result);
      const tip = e.outcome === 'miss' || e.outcome === 'other' ? 'Choose Aerial sweet spots to retry the same spacing.' :
        'Choose Line up sweet spot to compare the same swing at the other spacing.';
      $('recovery-tip').textContent = (practice.previous ? 'Previous hit · ' + show(practice.previous) + '. ' : '') + tip;
      return;
    }
    if (isFootstoolPractice(practice)) {
      const rescue = practice.pattern === 'footstool';
      status.dataset.result = e.outcome || name;
      status.textContent = {
        footstoolCue:'Jump off their head', footstool:rescue ? 'Footstool · steer in' : 'Footstooled · tech the landing',
        saved:'Back onstage · footstool rescue', fell:'Missed the ledge', otherSave:'Recovered without a footstool',
        tech:'Teched in place', techRoll:'Tech roll', downed:'Missed tech', evaded:'Avoided the footstool', landed:'Landed',
      }[e.outcome || name];
      if (e.outcome) $('recovery-tip').textContent = rescue ?
        'Retry from the same height. Hold Jump through the bounce for more lift and steer toward the ledge.' :
        'Retry and tap Shield just before you land. Add left or right to roll through the landing.';
      return;
    }
    if (practice.pattern === 'cancel') {
      const tip = $('recovery-tip'), counter = moves[world.dogs[1].kit.tilts.down].label;
      status.dataset.result = e.outcome || name;
      if (name === 'spacingRetry') {
        status.textContent = 'Down + Attack';
        tip.textContent = 'Press Down + Attack to fall again. Start holding Shield when the chalk turns mint.';
      } else if (name === 'spacingCancelStart') {
        status.textContent = moves[world.dogs[0].kit.air.down].label;
        tip.textContent = practice.previousFrames === undefined ? 'Watch for ' + counter + ' as your paws touch down.' :
          'Watch the chalk beneath your paws. Press and hold Shield as it rises.';
      } else if (name === 'spacingCancelCue') {
        status.textContent = 'Hold Shield now';
        tip.textContent = 'Keep Shield held through ' + counter + ' to block it.';
      }
      else if (name === 'spacingLand' && practice.frames !== undefined) {
        status.textContent = (practice.canceled ? 'Canceled' : 'Landed') + ' · ' + practice.frames + ' frames';
      } else if (e.outcome) {
        const label = { blocked: 'Blocked ' + counter, parried: 'Parried ' + counter, caught: 'Caught by ' + counter,
          interrupt: (moves[practice.reply]?.label || 'Counter') + ' · ' + practice.damage + '%',
          other: 'Different aerial', miss: 'Left the mark' };
        status.textContent = label[e.outcome];
        const recovery = practice.frames === undefined ? '' : 'Landing recovery took ' + practice.frames + ' frames. ';
        const advice = e.outcome === 'caught' ? (practice.canceled ? 'Keep Shield held through the counter. ' :
          practice.lead > 7 ? 'Shield came ' + practice.lead + ' frames before touchdown. Wait for the mint chalk. ' :
          'Press Shield just before touchdown and keep it held. ') :
          practice.previousFrames !== undefined ? 'Your previous landing took ' + practice.previousFrames + '. ' : '';
        const counterTip = e.outcome === 'blocked' && world.dogs[0].kind === 'brisket'
          ? 'Try releasing Shield and tapping ' + (practice.dir > 0 ? 'Right' : 'Left') + ' + Attack on landing for Gate Check. ' : '';
        tip.textContent = recovery + advice + counterTip + 'Tap Attack to retry.';
      }
      return;
    }
    if (isReversalPractice(practice)) {
      const labels = { bReverse: 'B-reverse', turnaround: 'Turnaround', wavebounce: 'Wavebounce', straight: 'Straight cast',
        miss: 'Missed the rival', short: 'Landed near the mark', other: 'Different move', away: 'Left the setup',
        caught: 'Shield grab caught you', intercept: 'Grab interrupted', guarded: 'Rival held shield' };
      const tip = $('recovery-tip');
      status.dataset.result = e.outcome || name;
      if (name === 'spacingRetry') {
        status.textContent = practice.pattern === 'reverse' ? 'Rival behind' : 'Rival ahead';
        tip.textContent = reversalTip(world, practice);
      } else if (e.outcome) {
        const result = practice.blocked && practice.grabLive && e.outcome !== 'caught' ? ' · grab missed' :
          practice.damage ? ' · ' + practice.damage + '%' : '';
        status.textContent = labels[e.outcome] + result;
        const traveled = Math.round((practice.landingX - practice.originX) * practice.dir);
        const route = Number.isFinite(traveled) ? 'Landed ' + Math.abs(traveled) + ' px ' + (traveled < 0 ? 'back' : 'ahead') + ' of the chalk.' : '';
        const advice = e.outcome === 'caught' ? 'Try the same cast with a wavebounce to land outside the grab.' :
          e.outcome === 'other' ? 'Center the direction when you press Special.' :
          e.outcome === 'miss' ? 'Aim toward the rival as your move comes out.' : route;
        tip.textContent = advice + ' Tap Attack to retry.';
      } else if (name === 'specialTurn') status.textContent = labels[e.turn];
      else if (name === 'spacingContact') status.textContent = practice.blocked ? 'Shield contact' : specials[practice.contact].label + ' · ' + practice.damage + '%';
      return;
    }
    if (practice.pattern === 'landing') {
      const labels = { clean: 'Clean hit · ' + practice.damage + '%', string: 'True combo · ' + world.lastCombo.damage + '%',
        gap: 'Gap before the jab', guarded: (practice.timing === 'clean' ? 'Clean hit' : 'Late hit') + ' · jab shielded',
        escaped: 'Rival escaped', miss: 'Missed the aerial',
        jumpOnly: 'Jump measured', other: 'Different attack', away: 'Left the setup' };
      status.dataset.result = e.outcome || name;
      if (!e.outcome) {
        status.textContent = name === 'spacingJab' ? 'Tap Attack for jab' :
          name === 'spacingLand' ? 'Landed · center the stick' : (practice.timing === 'clean' ? 'Clean hit' : 'Late hit') + ' · ' + practice.damage + '%';
        return;
      }
      status.textContent = labels[e.outcome];
      const tips = { clean: 'The leading hit connected. To try the late hit, swing earlier at the gold fork.',
        string: moves[world.dogs[0].kit.air.forward].label + ' into ' + moves[world.dogs[0].kit.ground[0]].label +
          ' connected before the rival could act. Try the green stripe for the clean hit.',
        guarded: practice.timing === 'clean' ? 'The clean hit gave the rival time to shield your jab. Swing at the gold fork to try the follow-through.' :
          'The rival raised Shield before your jab. Tap Attack as the landing cue appears.',
        gap: 'Both hits landed. The rival had time to act between them.',
        escaped: 'The rival recovered. Release the direction on landing and tap Attack at the jab cue.',
        miss: 'Hold toward the rival for the whole short hop. Tap Attack over either floor mark.',
        jumpOnly: 'Try the other jump height, or hold toward the rival and swing at the gold fork.',
        other: 'Aim forward for the aerial, then center the direction for your jab.',
        away: 'Stay on this stretch of floor for the landing.' };
      $('recovery-tip').textContent = tips[e.outcome] + ' Choose Landing hits to retry.';
      return;
    }
    if (name === 'spacingContact') {
      status.dataset.result = 'contact';
      status.textContent = moves[e.moveId].label + ' hit shield';
    } else if (name === 'spacingLand') {
      status.dataset.result = 'landing';
      status.textContent = 'Landed · watch the grab';
    } else {
      const outcome = e.outcome;
      status.dataset.result = outcome;
      status.textContent = { crossed: 'Landed behind', spaced: 'Outside the grab', caught: 'Grabbed',
        miss: 'Shield untouched', other: 'Different aerial', close: 'Check your landing', away: 'Left the setup' }[outcome];
      const tip = { crossed: 'You tagged the shield and passed the waiting grab.', spaced: 'Your back air touched the shield as you drifted out of reach.',
        caught: 'The grab reached you. Keep moving through the landing.', miss: 'Swing toward the shield during takeoff.',
        other: 'Your back air strikes behind your facing.', close: practice.pattern === 'approach'
          ? 'Turn during the running jump, then carry your back air past the guard.' : 'Keep drifting away after your hit.',
        away: 'Use a short hop to keep the fight on this stretch of floor.' }[outcome];
      $('recovery-tip').textContent = tip + ' Choose ' + (practice.pattern === 'approach' ? 'Approach' : 'Retreat') + ' to retry.';
    }
  }
  function ledgeTrapCounterTip(f) {
    if (f.kind === 'brisket' || f.kind === 'noodle')
      return 'Stay below the fist until it extends, then tap Attack for ' + moves[f.kit.ledgeAttack].label + '.';
    return 'As the punch comes forward, tap Shield to roll. Aim inward and tap Attack as your paws land.';
  }
  function climbFeedback(world, name, e) {
    const drill = world.climbPractice, status = $('climb-status'), trap = drill.role === 'trap';
    if (drill.role === 'patience') {
      const outcome = e.outcome || e.phase;
      const [label, tip] = {
        start:['Brisket is charging', 'Stay on the ledge and watch his front paw.'],
        swing:['Haymaker released', ledgeTrapCounterTip(world.dogs[0])],
        opening:['Punch missed', world.dogs[0].ledge ? 'Tap Attack from the lip or roll in while Brisket recovers.' :
          'Brisket is recovering. Aim toward him and tap Attack.'],
        punched:['Caught by Haymaker', 'Hold the lip through the charge. An early climb gives Brisket a target.'],
        punished:['Whiff punished', 'Your hit caught Brisket before he recovered.'],
        grabbed:['Grab punish', 'Your grab caught Brisket after the swing.'],
        interrupted:['Beat the punch', 'You reached Brisket first. Try waiting for his swing.'],
        blockedPunch:['Haymaker blocked', 'Your shield took the blow. Try rolling through the swing.'],
        parriedPunch:['Haymaker parried', 'You released Shield just before the punch landed.'],
        guardedReply:['Brisket blocked', 'Roll a little earlier to leave more time for your counter.'],
        escaped:['Back onstage', 'You got past the punch with your stock intact.'],
        slipped:['Lost your grip', 'Leave before the last amber mark disappears.'],
        fell:['Missed the return', 'Try Shield while hanging to roll onto the stage.'],
      }[outcome];
      status.dataset.result = outcome;
      status.textContent = label;
      $('recovery-tip').textContent = tip + (e.outcome ? ' Choose Wait out Haymaker to retry.' : '');
      return;
    }
    if (drill.route) {
      const cover = drill.role === 'coverRise', inward = drill.route.dir > 0 ? 'right' : 'left';
      const outcome = e.outcome || e.phase;
      const label = {
        start:cover ? 'Watch the lip' : 'At the ledge', release:cover ? 'Paws released' : 'Jump back in',
        rise:cover ? 'Rival rising' : 'Aim ' + inward + ' + Attack',
        strike:(moves[e.moveId]?.label || 'Aerial') + ' connected',
        landedHit:(moves[drill.contact]?.label || 'Aerial') + ' · back onstage',
        landedClear:'Back onstage', regrab:'Caught the ledge again', fell:'Below the ledge',
        otherExit:'Used a get-up option', intercepted:cover ? 'Return intercepted' : 'Guard caught the return',
        blockedRise:'Rising aerial blocked', parriedRise:'Rising aerial parried', hitByRise:'Caught by the rising aerial',
      };
      status.dataset.result = outcome;
      status.textContent = label[outcome];
      const tip = $('recovery-tip');
      if (outcome === 'strike') tip.textContent = 'Keep drifting ' + inward + ' and land onstage.';
      else if (e.outcome) tip.textContent = cover ? 'Choose Cover the return to retry. Hold Shield through the swing, or release just before it hits.' :
        outcome === 'landedHit' ? 'Choose Cover the return to defend against the same route.' :
        'Choose Attack from below to retry. Tap Down + Jump, release Down, then hold ' + inward + ' and tap Attack.';
      return;
    }
    const labels = {
      start: trap ? 'Watch the ledge' : 'Climbing', plant: trap ? 'Paws down · jab' : 'Hold Shield',
      guarded: 'Jab blocked', caught: 'Caught standing', timed: 'Climb caught',
      late: 'Jab shielded', early: 'Swung early', missed: 'Swing missed', waited: 'Rival guarded', other: 'Different option',
    };
    const outcome = e.outcome || (name === 'ledgeClimbPlant' ? 'plant' : 'start');
    status.dataset.result = outcome;
    status.textContent = labels[outcome];
    if (name !== 'climbResult') return;
    const tips = {
      guarded: 'Your shield was up on the first free frame.', caught: 'Hold Shield once the climb starts. The jab arrives as you can first act.',
      timed: 'Your jab reached the rival in the opening before shield.', late: 'The rival was already shielding. Jab closer to the paw plant.',
      early: 'Your jab ended before the opening. Wait for the feet to come over the lip.',
      missed: 'The jab missed. Stay within reach of the spot where the rival stands.',
      waited: 'Jab as the paws touch down.', other: 'Try the short inward climb for this setup.',
    };
    $('recovery-tip').textContent = tips[outcome] + ' Choose ' + (trap ? 'Set the trap' : 'Get up') + ' to retry.';
  }
  function platformFeedback(world, name, e) {
    const label = moves[e.moveId]?.label;
    const below = world.platformPractice.pattern === 'below';
    const status = $('platform-status'), tip = $('recovery-tip');
    if (world.platformPractice.pattern === 'layers') {
      const drill = world.platformPractice, sweep=world.dogs[0].kind==='otis';
      if (name === 'platformDrop' || (drill.phase === 'done' && name !== 'platformResult')) return;
      const feedback = {
        apex:['At the apex','Tap Down and release to land on top. Hold it to pass through.'],
        belowTop:['Through the top','Release Down to land on the side perch. Hold it to go through both.'],
        touchdown:['On the deck','Hold Down and tap Attack now.'],
        sweep:['Cinder Sweep hit','Otis needs more room for an aerial. Sweep as his paws touch down.'],
        fall:['Through both perches',sweep?'Keep Down held and tap Attack on landing for Cinder Sweep.':world.dogs[0].kind === 'brisket' ? 'Keep Down held and tap Attack for Belly Drop.' : 'Release Down and tap Attack to catch the rival on the deck.'],
        top:['Top perch','Next time hold Down from the apex until your paws clear the top.'],
        wing:['Side perch','You passed the top and caught the next perch. Keep Down held longer to reach the deck.'],
        deck:['Landed on the deck',sweep?'Hold Down through both perches. Tap Attack as Otis lands.':'Try an aerial as soon as you clear the side perch.'],
        aerial:[label + ' hit the rival','You passed both perches and attacked on the way down.'],
        other:['Hit from another angle',sweep?'Keep Down held. Tap Attack as Otis lands for Cinder Sweep.':'Try a falling aerial after passing both perches.'],
        missed:['Left the perches','Jump straight up from the chalk to try all three landings.'],
      }[e.outcome || drill.phase];
      if (feedback) {
        status.dataset.result = e.outcome || drill.phase;
        status.textContent = feedback[0];
        tip.textContent = feedback[1] + (e.outcome ? ' Choose Pick your landing to retry.' : '');
      }
      return;
    }
    if (world.platformPractice.pattern === 'shield-drop') {
      if (name === 'platformBlock' && e.follow) {
        status.dataset.result='guarded';
        status.textContent='First kick blocked';
        tip.textContent='Hold Shield for the second kick.';
      } else if (name === 'platformBlock') {
        status.dataset.result = 'guarded';
        status.textContent = 'Blocked ' + label;
        tip.textContent = 'Keep Shield held. Flick a lower diagonal and tap Attack.';
      } else if (name === 'platformDrop') {
        if (world.platformPractice.phase !== 'done') status.textContent = 'Through the platform';
      } else {
        const feedback = {
          counter: [label + ' caught the rival', 'Your aerial reached them before they could shield.'],
          intercept: [label + ' interrupted the jump', 'You reached them first. For the shield-drop counter, let their up air touch your shield.'],
          parried: ['Parried the rising aerial', 'You timed the shield release. Try holding Shield through the hit and dropping at the spark.'],
          guardedReply: ['Rival blocked ' + label, 'They got their shield up on landing. Start your drop at the block spark.'],
          held: ['Held the platform', 'You blocked the hit. Try dropping through at the spark to catch their landing.'],
          early: ['Left before the counter', 'Raise Shield, wait for the block spark, then flick down-left or down-right.'],
          tagged: [label + ' hit you', 'Hold Shield for the rising swing.'],
          landed: ['Landed below', 'Tap Attack with the diagonal or swing on the way down.'],
          missed: ['Opening passed', 'Keep Shield held and watch the rival rise from below.'],
        }[e.outcome];
        status.dataset.result = e.outcome;
        status.textContent = feedback[0];
        tip.textContent = feedback[1] + ' Choose Shield drop to retry.';
      }
      return;
    }
    if (world.platformPractice.defend) {
      const ferry = world.platformPractice.pattern === 'ferry';
      if (name === 'platformDrop') return;
      if (name === 'platformClimb') {
        status.textContent = ferry ? 'Watch their takeoff' : world.platformPractice.phase === 'wing' ? 'Rival on the right wing' : 'Watch the right wing';
        status.dataset.result = 'approach';
        return;
      }
      const feedback = {
        intercept: [label + ' caught the jump', ferry ? 'You hit the challenger before they boarded.' : 'You kept the high platform.'],
        guarded: ['Blocked ' + label, 'You shielded the rising aerial. Try meeting the next jump with an attack.'],
        parried: ['Parried the approach', 'Your shield release caught the incoming aerial.'],
        tagged: [label + ' got through', 'Their up air reaches through the floor. Shield or strike as they rise.'],
        claimed: [ferry ? 'Rival boarded' : 'Rival took the top', ferry ? 'Meet the jump on the approaching side of the ferry.' : 'Cover the right edge before the challenger lands.'],
        vacated: [ferry ? 'Back on the gate' : 'Left the high platform', ferry ? 'Time your drop to meet the rising dog.' : 'Meet the last jump from above the right wing.'],
        low: ['Caught the first jump', 'Let the rival reach the wing, then catch the jump toward the top.'],
      }[e.outcome];
      status.dataset.result = e.outcome;
      status.textContent = feedback[0];
      tip.textContent = feedback[1] + (ferry ? ' Choose Defend the ferry to retry.' : ' Choose Hold the top to retry.');
      return;
    }
    if (name === 'platformDrop') {
      status.textContent = 'Through the platform';
      status.dataset.result = 'fall';
      if (below) tip.textContent = 'Aim down and tap Attack while the other dog is still below you.';
      return;
    }
    status.dataset.result = e.outcome;
    status.textContent = {
      aerial: label + ' hit', tilt: label + ' hit', landed: 'Landed', left: 'Left the platform',
      stayed: 'Swing missed', other: 'Different hit',
    }[e.outcome];
    const result = {
      aerial: 'You caught the rival before your paws touched down.',
      tilt: 'You landed your low tilt and kept the platform.',
      landed: 'You passed through cleanly. Start your aerial a little earlier.',
      left: below ? 'Flick Down from the platform to set up the falling attack.' : 'Press Down and Attack together to stay on top.',
      stayed: below ? 'Flick Down and release it. As you drop, tap Attack or flick the right stick toward the rival.' : 'Stay within paw’s reach and tap Down + Attack.',
      other: below ? 'Try catching the rival with an aerial on the way down.' : 'Use your down tilt while both dogs are on the platform.',
    }[e.outcome];
    tip.textContent = result + ' Choose ' + (below ? 'Rival below' : 'Rival on top') + ' to retry.';
  }
  function resetDamage(world,value) {
    const d=world.escapePractice;
    if (world.survivalPractice) {
      const s = world.survivalPractice;
      world.resetSurvivalPractice(s.dir, s.slow, Number(value));
      survivalFeedback(world, 'survivalReady', {});
      $('damage-output').textContent = world.survivalPractice.baseline + '%';
    } else if (world.meteorPractice) {
      const m = world.meteorPractice;
      world.resetMeteorPractice(m.pattern, m.dir, m.slow, Number(value));
      meteorFeedback(world, 'meteorReady', {});
      $('damage-output').textContent = world.meteorPractice.baseline + '%';
    } else if (d?.gripDrill) {
      if (d.spacing === 'gripThrow') world.setDummyDamage(value);
      world.resetEscapePractice(d.spacing, d.slow, Number(value));
      escapeFeedback(world, {phase:'ready'});
      $('damage-output').textContent = value + '%';
    } else if (d?.spacing === 'counter') {
      world.resetEscapePractice('counter', d.slow, Number(value));
      $('recovery-tip').textContent = crouchCounterPrompt(world);
      $('damage-output').textContent = world.escapePractice.baseline + '%';
    }
  }
  function crouchCounterPrompt(world) {
    const player = world.dogs[0];
    $('escape-status').dataset.result = 'ready';
    $('escape-status').textContent = 'Stamp Kick · ' + player.damage + '% start';
    return 'Tap Attack to cue Pip. Hold Down before the kick. Tap Attack at the spark for ' + moves[player.kit.tilts.down].label + '.';
  }
  function escapeFeedback(world, e) {
    const status = $('escape-status'), tip = $('recovery-tip');
    status.dataset.result = e.outcome || e.phase;
    const drill = world.escapePractice;
    if (drill.spacing === 'carry') {
      const release = (throws[drill.moveId]?.label || 'Throw') + ' · ' + (drill.distance || 0) + ' units carried';
      const feedback = {
        ready:['Pip at 85%','Tap Grab. Throw right from here, then try again with a shoulder carry.'],
        approach:['Bear Hug','When the grab connects, tap Special to lift Pip.'],
        gripped:['Lift or throw','Tap Right for an immediate throw. For a carry, tap Special and walk right to the gold stripe.'],
        carrying:['Pip on your shoulder','Hold Right. Tap Grab at the stripe to throw before Pip wriggles free.'],
        atMark:['At the stripe','Keep holding Right and tap Grab for Yard Heave.'],
        flight:[release,'Watch whether Pip can dodge back to the roof.'],
        returned:['Pip got back · ' + release,'Try carrying nearer the stripe before you throw.'],
        ringOut:['Ring-out · ' + release,'Retry with an immediate throw to compare Pip’s return.'],
        brokeFree:['Pip wriggled free','Watch the grip meter. Throw while there is still time.'],
        fell:['Lost your footing','Throw before you fall past the car.'],
        pummel:['Bear Squeeze','The hold timer keeps running. Tap Special to hoist or choose your throw.'],
        missedGrab:['Grab missed','Choose Shoulder carry and tap Grab from the starting mark.'],
        wrongGrip:['Pip got the grab','Choose Shoulder carry to reset.'],
      };
      [status.textContent,tip.textContent] = feedback[e.outcome || e.phase];
      return;
    }
    if (drill.gripDrill) {
      const holder = drill.spacing === 'gripThrow', captive = world.dogs[holder ? 1 : 0].stats.name;
      const throwName = throws[drill.moveId]?.label || 'Throw';
      const counts = (drill.pummels || 0) + ' pummel' + (drill.pummels === 1 ? '' : 's') + ' · ' +
        (drill.struggles || 0) + ' escape input' + (drill.struggles === 1 ? '' : 's');
      const feedback = {
        ready: holder ? ['Tap Grab', 'Catch the rival. Try throwing immediately, then retry and add pummels while they struggle.'] :
          ['Tap Attack to start', 'The rival will try two pummels and a throw. Once caught, rotate the stick, alternate directions, or tap buttons to escape.'],
        approach: [holder ? 'Reach for the rival' : 'Grab coming', holder ? 'Tap Attack to pummel once the grip closes.' : 'Wait for the paws to close, then start your escape inputs.'],
        gripped: [holder ? 'Pummel or throw' : 'Break the grip', holder ? 'Watch the hold meter. Tap a direction to throw before it empties.' :
          'Flick between directions or tap action buttons. Each fresh input takes a bite out of the hold meter.'],
        pummel: ['Pummel ' + e.count, holder ? 'Tap a direction now to throw, or tap Attack again and risk the escape.' :
          'You can keep struggling while the hit is frozen. Alternate directions or tap a button.'],
        brokeFree: [captive + ' broke free · ' + counts, holder ? 'Try committing to the throw one pummel earlier.' : 'Retry with the same inputs at a higher starting damage.'],
        throwLanded: [throwName + ' · ' + counts, holder ? 'Retry and see how many pummels you can add before the rival escapes.' :
          'Retry and start alternating directions as soon as the grab connects.'],
        missedGrab: ['Grab missed', 'Choose the drill again and stay within reach for the catch.'],
        wrongGrip: ['You caught the rival', 'Choose Escape a grab to take the defender’s side again.'],
      };
      [status.textContent,tip.textContent] = feedback[e.outcome || e.phase];
      return;
    }
    if (drill.spacing === 'counter' || drill.spacing === 'break') {
      const defend = drill.spacing === 'counter', low = moves[world.dogs[0].kit.tilts.down].label;
      const answer = moves[drill.answerMove] || specials[drill.answerMove] || smashes[drill.answerMove] || throws[drill.answerMove];
      const feedback = {
        windup: ['Watch Pip’s kick', 'Hold Down before Stamp Kick connects. Tap Attack at the paw spark to answer.'],
        plant: [defend ? 'Paws planted' : 'Rival held ground',
          defend ? 'Keep Down held and tap Attack for ' + low + '.' : 'Their low tilt is coming. Shield or move clear.'],
        stand: ['Kick launched you', 'Try crouching before the first hit connects.'],
        gripped: ['Crouch caught', 'Tap a direction to throw.'],
        punished: [(answer?.label || 'Counter') + ' punished the kick', 'Pip was still recovering when your counter hit.'],
        answered: ['You hit back', 'Your counter reached Pip after his kick recovered.'],
        first: ['You struck first', 'Let the kick reach your crouch, then answer at the spark.'],
        afterKick: ['Hit after the launch', 'Hold Down before contact to try answering with your paws planted.'],
        lifted: ['Crouch lifted', 'You softened the launch. At this percentage the kick can lift you off the floor.'],
        followHit: ['Pip landed the jab', 'Crouch before the kick and tap Attack at the first hit spark.'],
        held: ['Held your ground', 'Add a down tilt after the first impact to take your turn.'],
        away: ['Follow-up missed', 'Try holding Down before Stamp Kick reaches you.'],
        threw: ['Throw beat the crouch', 'The crouch gave the rival no protection against the throw.'],
        opened: ['Rival launched', 'Your hit took the rival off the floor.'],
        reversed: ['Rival hit back', 'Grab the crouch, use a stronger launcher, or strike from outside their low tilt.'],
        safe: ['Outside their counter', 'The rival stayed grounded. Your spacing kept their low tilt from connecting.'],
        blockedReply: ['Counter shielded', 'Your shield caught their low tilt.'],
        shieldedKick: ['Kick shielded', 'To try a crouch cancel, release Shield and hold Down before the kick.'],
        parriedKick: ['Kick parried', 'To try the low counter, hold Down before the kick and tap Attack at the spark.'],
        slipped: ['Rival escaped the grab', 'Choose a throw while your grip holds.'],
        noContact: ['No contact', 'Close the gap and try again.'],
      }[status.dataset.result];
      status.textContent = feedback[0];
      tip.textContent = feedback[1] + (e.outcome ? ' Choose ' + (defend ? 'Crouch counter' : 'Beat crouch') + ' to retry.' : '');
      return;
    }
    status.textContent = {
      windup: 'Watch the disc', follow: 'Flick left!', escaped: 'Second swing missed',
      caught: 'Both swings hit', missed: 'First swing missed', clear: 'Follow-up missed', interrupted: 'Swing interrupted',
    }[status.dataset.result];
    if (e.phase === 'windup')
      tip.textContent = 'Let the first swing hit. Tap left or flick the stick left when the spark appears.';
    if (!e.outcome) return;
    const result = {
      escaped: 'You shifted past the rim and took only the first 3%.',
      caught: e.outward > 0
        ? 'Your flick moved you. The second swing still reached from this spacing.'
        : 'The finisher caught you. Start with movement released, then flick left on the first spark.',
      clear: 'The finisher missed. Try a left flick during the first hit to practice the escape.',
      missed: 'The opening swing missed. Wait in place until Clover’s disc touches you.',
      interrupted: 'Clover lost the swing. Give her room to finish the first pass.',
    }[e.outcome];
    tip.textContent = result + ' Tap Attack to retry.';
  }
  function edgeFeedback(world, name, e) {
    const d = world.edgePractice, status = $('edge-status');
    if (d.phase === 'done' && name !== 'edgeResult') return;
    const move = (moves[e.moveId] || specials[e.moveId] || smashes[e.moveId] || throws[e.moveId] || grabs[e.moveId])?.label || 'Hit';
    status.dataset.result = e.outcome || name;
    if (d.corner) {
      const result = e.outcome || name;
      status.textContent = {
        cornerCue:d.samples?'Hold Shield through the hit':'Release Shield to parry', shieldSlip:'Pushed off · grab the lip or jump',
        caughtLip:'Pushed off · caught the ledge', backOnstage:'Pushed off · recovered onstage',
        pushedOff:'Lost the corner', heldCorner:'Blocked · kept your footing', parriedCorner:'Parried · held the corner',
        caught:'Hit by ' + move, interrupted:'Interrupted the swing', avoided:'Evaded the swing',
      }[result];
      if (e.outcome && d.samples) {
        const rows=Object.entries(d.samples).map(([kind,b])=>kind+' · '+b.energy+'% shield left, '+b.stunFrames+' frames of shieldstun, '+Math.round(b.slide)+' px of slide.');
        $('recovery-tip').textContent=(rows.length?rows.join(' ')+' ':'Hold Shield until the smash connects. ')+'Choose Compare shield strengths to repeat the same smash.';
      }else if (e.outcome) $('recovery-tip').textContent = 'Compare Block at lip and Block farther in. Repeat at the lip and release Shield as the chalk turns mint.';
      return;
    }
    if (name === 'ledge') {
      status.textContent = 'Catch at ' + e.f.damage + '% · ' + e.guardFrames + 'f protected';
    } else if (name === 'edgeOpen') {
      status.textContent = 'Grip marks gone · punish now';
    } else if (d.timeCatch && name === 'edgeResult') {
      const result = {
        timedHit: move + ' caught the hang', timedGrab: move + ' caught the hang',
        intercepted: move + ' intercepted the approach', rolledAway: 'Rival rolled to safety',
        tooEarly: 'Swing passed through · ' + d.earlyFrames + 'f of protection left',
        caught: 'Rival countered with ' + move, missed: 'Missed the recovery',
      }[e.outcome];
      status.textContent = result + (d.guardFrames ? ' · ' + d.guardFrames + 'f catch' : '');
      $('recovery-tip').textContent = 'Try the same swing after the other recovery, or raise Dummy damage and repeat.';
    } else if (name === 'edgeLand') {
      status.textContent = 'Landed · ' + Math.round(e.f.landingLag * 60) + 'f landing recovery';
    } else if (name === 'edgeCancel') {
      status.textContent = move + ' · ' + e.frames + 'f saved · airborne';
      $('recovery-tip').textContent = 'Aim Down and tap Attack now to catch the dog underneath.';
    } else if (name === 'teeter') {
      status.textContent = 'Balanced at the lip';
    } else if (name === 'edgeCue') {
      status.textContent = 'Rival let go · low tilt now';
    } else {
      status.textContent = {
        covered: move + ' caught the ledge jump', followup: move + ' connected · ' + d.frames + 'f saved',
        caught: 'Rival hit you with ' + move, claimed: 'You took the ledge', offstage: move + ' hit offstage',
        other: move + ' connected', settled: 'Landing recovery finished on the platform',
        overshot: 'Sailed past the platform', waited: 'Rival climbed onstage', missed: 'Rival slipped away',
      }[e.outcome];
      $('recovery-tip').textContent = d.pattern === 'lip' ? 'Retry Guard the ledge. Time Down + Attack as the rival lets go.' :
        'Compare Land at the tip and Land deeper with the same neutral aerial.';
    }
  }
  function shieldFeedback(world, name, e) {
    const result = $('shield-status');
    const tip = $('recovery-tip');
    if (e.pattern === 'crossup') {
      const kit = world.dogs[0].kit;
      const phase = e.outcome || e.phase;
      const back = world.shieldPractice.dir > 0 ? 'Left' : 'Right';
      const timing = ' · ' + e.landingFrames + 'f to spare';
      const feedback = {
        counter:['Blocked · watch Brisket’s paws', 'Keep your facing and watch which side he lands on.'],
        front:['In front · tap Attack', 'Keep holding Shield and tap Attack to grab him.'],
        behind:['Behind · jump and attack ' + back.toLowerCase(), 'Aim ' + back + ' and press Jump + Attack for ' + moves[kit.air.back].label + '. On touch, hold the direction and slide from Jump to Attack.'],
        punish:[grabs[kit.grab].label + timing, 'Tap Attack again to pummel, or choose a direction to throw.'],
        rearPunish:[moves[kit.air.back].label + timing, 'Your back air hit before Brisket could raise his shield.'],
        lateCatch:['Grab after recovery', 'Tap Attack as his front landing touches down.'],
        lateAir:['Back air after recovery', 'Jump and attack toward his rear landing a little sooner.'],
        whiffGrab:['Grab missed', 'A shield grab reaches ahead. Jump and strike back when Brisket crosses you.'],
        counterBlocked:['Brisket blocked', 'He had time to shield. Start your counter closer to touchdown.'],
        counterHit:['Counter connected', 'Try a shield grab in front or a back air behind.'],
        waited:['Brisket recovered', 'Retry and watch his landing before choosing your counter.'],
        parry:['Parried Belly Drop', 'Hold Shield through impact to practice the landing read.'],
        hit:['Belly Drop connected', 'Keep Shield raised until the hit lands.'],
        poked:['Shield poked', 'Hold a centered shield through the drop.'],
        break:['Shield broken', 'Retry with a fresh shield.'],
        interrupted:['Dive interrupted', 'Let the dive reach your shield to practice the counter.'],
      }[phase];
      if (feedback) {
        result.dataset.result = phase;
        [result.textContent,tip.textContent] = feedback;
      }
      return;
    }
    if (e.pattern === 'breakEscape' || e.pattern === 'breakPunish') {
      const defend = e.pattern === 'breakEscape';
      const finish = e.moveId && (smashes[e.moveId] || moves[e.moveId] || specials[e.moveId] || grabs[e.moveId])?.label;
      const timing = e.frames + 'f · ' + e.struggles + (e.struggles === 1 ? ' escape input' : ' escape inputs');
      result.dataset.result = e.phase;
      result.textContent = {
        pop:'Shield burst', dizzy:defend ? 'Dizzy · tap or flick' : 'Dizzy · release a strike',
        awake:'Woke in ' + timing, guarded:'Awake · blocked ' + (finish || 'the swing') + ' · ' + timing,
        clear:'Woke and escaped · ' + timing, lateHit:'Woke but got hit · ' + timing,
        punished:(finish || 'Hit') + ' caught the dizzy dog · ' + timing,
        grabbed:(finish || 'Grab') + ' caught the dizzy dog · ' + timing,
      }[e.phase];
      return;
    }
    if (e.pattern === 'dodgeTiming' && name === 'shieldCue') {
      result.dataset.result = e.phase;
      if (e.phase === 'sweep') {
        result.textContent = (e.dodge.wear ? 'Repeated' : 'Fresh') + ' dodge · protected ' +
          Math.round(e.dodge.safeFrom*60) + '–' + (Math.round(e.dodge.safeUntil*60)-1) + 'f';
      } else {
        result.textContent = e.phase === 'again' ? 'Dodged · repeat now' : 'Fresh again';
        tip.textContent = e.phase === 'again' ? 'Keep Shield held. Tap Down again now to test the shorter window, or wait for Fresh again.' :
          'Tap Down while shielding. Pip will sweep on the same beat as before.';
      }
      return;
    }
    if (world.shieldPractice.jumpIn) {
      if (name === 'shieldCue') {
        result.dataset.result = e.phase;
        result.textContent = e.phase === 'touchdown' ? 'Tap Grab' : 'Watch the jump';
        return;
      }
      const plan = world.shieldPractice.jumpIn;
      const answer = e.outcome === 'miss' ? (e.lastDodge === 'spotDodge' ? 'Spot-dodged' :
        e.lastDodge === 'shieldRoll' ? 'Rolled clear' : e.pattern === 'yourHop' ? 'No catch' : 'Escaped') : {
        block:'Blocked the aerial', parry:'Parried the aerial', grabbed:'Caught by the landing grab',
        interrupted:'Jump-in interrupted', hit:'Hit by the aerial', break:'Shield broken', poked:'Shield poked',
        landGrab:'Grabbed after touchdown', bufferedGrab:'Buffered landing grab', airGrab:'Grab started in the air',
        blockedAir:'Aerial hit the shield',
      }[e.outcome];
      result.dataset.result = e.outcome;
      result.textContent = answer;
      const advice = e.pattern === 'yourHop' ? (e.outcome === 'bufferedGrab' || e.outcome === 'landGrab'
        ? 'Tap a direction to throw.' : 'Hop beside the shield, then tap Grab as your paws reach the ground.') :
        plan.grab ? 'That was an empty hop. Spot-dodge as the paws reach for you, or jump clear.' :
        'That was a falling aerial. Hold Shield through the swing, or release just before impact to parry.';
      tip.textContent = advice + ' Choose Jump-in practice to retry.';
      return;
    }
    const aerial = e.pattern === 'kick' || e.pattern === 'drop';
    const dummy = world.dogs[1];
    const attackName =
      e.pattern === 'low' ? 'Tail Broom' : e.pattern === 'high' ? 'Slip Lead' :
      aerial ? moves[dummy.kit.air[e.pattern === 'kick' ? 'forward' : 'down']].label
        : (e.pattern === 'grab' || e.pattern === 'counterGrab') ? grabs[dummy.kit.grab].label : smashes[dummy.kit.smashes.side].label;
    if (name === 'shieldCue') {
      result.dataset.result = e.phase;
      if (e.pattern === 'counterGrab') {
        result.textContent = e.phase === 'counterTap' ? 'Rise · tap Attack' :
          e.phase === 'windup' ? attackName + ' coming' : attackName + ' · dodge';
        if (e.phase === 'counterTap') tip.textContent = 'Center the stick and tap Attack for a jab, or aim a tilt. You can keep Shield held.';
        return;
      }
      result.textContent = e.phase === 'counter' ? 'Blocked · tap Grab' : e.phase === 'windup' ? attackName + ' coming' : attackName;
      if (e.phase === 'windup' && (e.pattern === 'low' || e.pattern === 'high'))
        tip.textContent = e.pattern === 'low' ? 'Cover the paws. Hold Shield and gently aim down.' : 'Cover the ears. Hold Shield and aim up.';
      return;
    }
    result.dataset.result = e.outcome;
    const feedback = {
      spotPunish: ['Dodge counter · ' + e.landingFrames + 'f left', 'Your strike caught the missed grab. The frame count shows how long the rival still needed to recover.'],
      dodgeClipped: ['Pip caught the repeat', 'The final frame of Dewclaw caught your paws. Retry and wait for Fresh again before your second dodge.'],
      freshClear: ['Both sweeps missed', 'You recovered the full dodge window before the second sweep. Retry and dodge again immediately to compare.'],
      wornClear: ['Cleared the sweep', 'The second dodge had a shorter window. Repeat from the same spot to compare the timing.'],
      ordinaryPunish: ['Grab punished', 'Your strike landed after your dodge finished. Tap Attack while your dog is still rising to counter sooner.'],
      counterBlocked: ['Rival shielded', 'The grab recovered before your hit reached them. Try a quicker strike or start the dodge earlier.'],
      parry: ['Parry', 'Shield released on time. After a melee parry, tap Attack to counter.'],
      block: e.pattern === 'low' || e.pattern === 'high'
        ? ['Covered the ' + (e.pattern === 'low' ? 'paws' : 'ears'), 'The bubble intercepted ' + attackName + '.']
        : ['Blocked', 'You held Shield through contact. Try releasing it just before the hit.'],
      poked: ['Shield poked', 'The attack reached your dog outside the bubble. Hold Shield and gently aim toward the hit.'],
      found: ['Found the opening', 'Your hit reached the dog outside the bubble. Try the same swing against a fresh shield.'],
      sealed: ['Shield held', 'The bubble caught your attack. Aim for the exposed paws with a down tilt.'],
      brokeGuard: ['Shield broken', 'Your attack depleted the bubble. A low poke can deal damage while the rival still has shield left.'],
      caughtGuard: ['Guard grabbed', 'Your grab reached the rival through the shield. Tap a direction to throw.'],
      hitOpen: ['Guard down', 'Your attack reached the rival after the shield dropped. Retry to catch their exposed paws.'],
      woreOut: ['Shield ran out', 'Choose Poke their shield to retry and catch the paws before the bubble breaks.'],
      break: ['Shield broken', 'Choose the matchup again to start with a fresh shield.'],
      hit: ['Hit', aerial ? 'Keep Shield held until the aerial lands. Tap Grab when the shield flashes.' : 'Try holding Shield through the windup, then release as the strike reaches you.'],
      grabbed: ['Grabbed', 'Hold Shield, then tap Down just before the grab reaches you.'],
      interrupted: ['Interrupted', 'You caught the dummy first. Choose the same matchup to retry.'],
      spaced: ['Out of reach', 'Pip dashed clear. At its closest, Disc Hook fell short by ' + e.gap + ' game pixels. Try the same grab against Belly Drop.'],
      punish: ['Grab punish', dummy.stats.name + ' had ' + e.landingFrames + (e.landingFrames === 1 ? ' frame' : ' frames') + ' of landing recovery left when Disc Hook caught him. Aim to throw.'],
      lateCatch: ['Grab landed late', dummy.stats.name + ' had time to act before Disc Hook landed. Tap Grab as the shield flashes.'],
      late: ['Grab missed', dummy.stats.name + ' escaped the grab. Try tapping Grab as the shield flashes.'],
      waited: ['No punish', 'Choose the matchup again. Keep Shield held and tap Grab when the hit lands.'],
      counterHit: ['Counter landed', 'Your counter connected. Choose the same matchup to try Disc Hook.'],
      miss: [
        e.lastDodge === 'shieldRoll'
          ? 'Rolled clear'
          : e.lastDodge === 'spotDodge'
            ? 'Spot-dodged'
            : 'Missed',
        'Choose the same matchup to try another exchange.',
      ],
    };
    [result.textContent, tip.textContent] = feedback[e.outcome];
    if (e.pattern === 'low' || e.pattern === 'high') tip.textContent += ' Release Shield and raise it again to retry.';
  }
  function wallFeedback(world, name, event) {
    const status = $('wall-status');
    const d = world.wallPractice;
    if (d.spring) {
      const back=d.inward<0?'left':'right';
      const line={
        wallCue:['swing','Watch Pip’s heel','His back paw will send you into the brickwork.'],
        hit:['flight','Back Heel · tap Shield','Tap Shield to catch the wall. Keep Jump released to plant your paws.'],
        wallTech:['wallTech','Paws planted','Tap Jump during the brace to kick away.'],
        wallChoice:['choice','Choose your exit','Tap Jump to spring up, or tap Attack to stay against the wall.'],
        wallStay:['stayed','Stayed low','Use Up + Special to reach for the lip with Ledge Lasso.'],
        wallTechJump:['wallTechJump',event.delay?'Sprang on frame '+event.delay:'Sprang at impact','Steer '+back+' toward the roof. Use Up + Special to catch the lip.'],
        wallBounce:['wallBounce','Missed the brace','Retry kick and tap Shield when the heel hits.'],
        ledge:['returned','Caught the ledge','Switch wall to try the other side, or turn off Guided timing for match speed.']
      }[name];
      if(line && (name!=='hit' || d.phase==='flight'))[status.dataset.result,status.textContent,$('recovery-tip').textContent]=line;
      return;
    }
    if (d.ceiling) {
      const away = d.side === 'left' ? 'left' : 'right';
      const feedback = {
        wallCue:['swing','Watch Pip’s Flip Kick'],
        hit:['flight','Flip Kick · tap Shield'],
        ceilingBounce:['ceilingBounce','Missed tech · bounced down'],
        ceilingTech:['ceilingTech','Ceiling tech · air jump saved'],
        ledge:['returned','Caught the ledge'],
      }[name];
      if (feedback) {
        status.dataset.result = feedback[0];
        status.textContent = feedback[1];
        if (name === 'ceilingTech') $('recovery-tip').textContent = 'Steer ' + away + ' past the lip, then use Up + Special to hook it.';
        if (name === 'ceilingBounce') $('recovery-tip').textContent = 'Choose Retry kick. Tap Shield at the hit spark before your head reaches the table.';
        if (name === 'ledge') $('recovery-tip').textContent = 'You made it back. Choose Switch wall to try the other edge.';
      }
      return;
    }
    if (d.runner) {
      if (name === 'wallKick') {
        status.dataset.result = 'kick';
        status.textContent = world.dogs[0].jumps ? 'Wall jump · air jump saved' : 'Wall jump · air jump already spent';
      } else if (name === 'wallReturn') {
        status.dataset.result = d.outcome;
        const landing = d.route === 'platform' ? 'Landed on a platform' :
          (d.route === 'ledge' ? 'Caught ' : 'Landed on ') + (d.crossed ? 'far roof' : 'near roof');
        status.textContent = d.route === 'out' ? 'Missed the roofs' : landing + ' · ' +
          (d.jumps ? 'air jump saved' : 'air jump spent');
      }
      return;
    }
    if (world.wallPractice.phase === 'done' && status.dataset.result !== 'flight') return;
    if (name === 'wallBounce' && event.hard) {
      status.dataset.result = 'hardImpact';
      status.textContent = 'Too fast to tech · ' + Math.round(event.speed) + ' px/s';
      $('recovery-tip').textContent = 'Retry kick. Hold Up as the heel hits and tap Shield. A shallower hit can be teched.';
      return;
    }
    const feedback = {
      wallCue: [
        'swing',
        'Watch Pip’s heel',
        'Tap Shield as the kick connects. Hold Jump at the wall to spring away.',
      ],
      hit: ['flight', 'Back Heel · tap Shield', 'Tap Shield now. Keep Jump held for a wall-tech jump.'],
      wallTech: [
        'wallTech',
        'Wall tech',
        'You stopped at the brickwork. Jump or use Up + Special to reach the roof.',
      ],
      wallTechJump: [
        'wallTechJump',
        'Wall-tech jump',
        'You kicked away and kept your air jump. Steer toward the lip to recover.',
      ],
      wallBounce: [
        'wallBounce',
        'Missed tech',
        'The wall bounced you back. Retry and tap Shield when Back Heel connects.',
      ],
    };
    if (!feedback[name] || (name === 'hit' && world.wallPractice.phase !== 'flight')) return;
    [status.dataset.result, status.textContent, $('recovery-tip').textContent] = feedback[name];
    if (d.heavy && name === 'hit') $('recovery-tip').textContent = 'Hold Up through the hit freeze to soften the impact. Tap Shield before the wall.';
    if (d.heavy && d.phase === 'done') status.textContent += ' · ' + Math.round(d.speed) + ' px/s';
  }
  const techResponses={mix:'Rival mix',stay:'In place',away:'Roll away',through:'Roll through'};
  function chaseFeedback(world, name, e) {
    const d = world.chasePractice, status = $('launch-status'), tip = $('recovery-tip');
    if(d.role==='readTech'){
      const state=e.outcome || e.phase;
      const notes={
        fall:['Watch the landing','Stay near the landing spot. Read the direction at contact.'],
        getup:[techResponses[d.choice],'Move to where their paws will settle. Start your attack before the roll ends.'],
        opening:['Recovery open','A quick low hit or a grab can catch them now.'],
        caught:['Hit the recovery','Your hit landed before the rival could act.'],
        grabPunish:['Grabbed the recovery','You caught their landing. Choose a direction to throw.'],
        early:['Caught them airborne','Let them touch down to practice a grounded punish.'],
        escaped:['Rival recovered','Try starting your swing earlier, or turning to cover the other side.'],
        away:['Left the landing','Stay near the rival as they touch down.']
      };
      const note=notes[state];
      if(!note)return;
      status.dataset.result=state;
      const tally=d.phase==='done' && d.response==='mix'?' · '+d.caught+'/'+d.tries+' reads':'';
      status.textContent=note[0]+tally;
      tip.textContent=note[1]+(d.phase==='done'?' Choose Read the tech to retry.':'');
      return;
    }
    const attack = d.role === 'attack';
    if (d.bait) {
      const rival = world.dogs[d.slot], move = moves[rival.kit.floorAttack];
      const feedback = {
        fall:['Watch the landing', 'Stay close and watch which way the rival faces.'],
        down:['Rival knocked down', 'Hold Shield to block the sweep, or step outside its reach.'],
        getup:[move.label, move.hint],
        sweepBlock:['Blocked ' + move.label, 'Tap Grab out of shield before the rival stands.'],
        sweepParry:['Parried ' + move.label, 'Their swing stopped. Tap Attack or Grab to punish.'],
        sweep:[move.label + ' hit you', 'Try shielding the swing, then grabbing as the rival gets up.'],
        grabPunish:['Grabbed the recovery', 'Tap Attack to pummel or choose a direction to throw.'],
        punished:['Hit the get-up', 'Your attack landed before the rival could act again.'],
        interrupted:['Hit before the swing', 'Let the rival begin their get-up attack to practice the punish.'],
        heldGuard:['Blocked, rival stood up', 'Tap Grab when the sweep hits your shield.'],
        lateGrab:['Rival recovered before the grab', 'Try parrying the sweep, then jab during the opening.'],
        escaped:['Rival stood up', 'Stay close enough to hit or grab during the recovery.'],
        away:['Left the setup', 'Choose Bait the get-up to retry.'],
      };
      const state = e.outcome || e.phase;
      status.dataset.result = state;
      [status.textContent, tip.textContent] = feedback[state];
      if (d.contactFrame && ['sweep','sweepBlock','sweepParry'].includes(state))
        status.textContent += ' · frame ' + d.contactFrame + ' ' + d.contactSide;
      return;
    }
    if (name === 'chaseCue') {
      status.dataset.result = e.phase;
      if (e.phase === 'fall') status.textContent = attack ? 'Watch the landing' : 'Tap Shield before landing';
      if (e.phase === 'down') status.textContent = attack ? 'Down · tap Attack' : 'Missed tech';
      if (e.phase === 'locked') {
        status.textContent = e.locks === 1 ? 'First jab lock' : 'Second jab lock';
        tip.textContent = attack
          ? e.locks === 1 ? 'Tap Attack again after the paw retracts, or start your finisher.' : 'Tap Down + Smash now to finish.'
          : 'As the bounce settles, tap a side to roll or tap Attack to sweep.';
      }
      if (e.phase === 'getup') {
        status.textContent = e.type === 'getupRoll' ? 'Rolling away' : 'Getting up';
        if (attack && e.type === 'getupRoll') tip.textContent = 'Follow the roll and catch the rival as their paws come down.';
      }
      return;
    }
    const messages = {
      finish: ['Finisher landed', d.locks + (d.locks === 1 ? ' lock' : ' locks') + ' into the finisher.'],
      third: ['Third jab launched', 'A third jab sends the rival airborne. Try a stronger hit after the second.'],
      early: ['Hit before landing', 'Watch for the dust from the landing before you jab.'],
      launched: ['Launched off the floor', 'A quick tap of neutral Attack starts the lock.'],
      escaped: [attack ? 'Rival got away' : 'Escaped', attack ? 'The rival finished getting up. Jab as they touch down.' : 'The jab missed your get-up.'],
      caught: [attack ? 'Caught the get-up' : 'Caught getting up', attack ? 'Your hit landed before the rival could act again.' : 'Try a roll away or sweep as your dog settles.'],
      sweep: [attack ? 'Hit by a sweep' : 'Get-up sweep landed', 'The get-up attack reached the waiting chaser.'],
      tech: ['Tech in place', 'Your Shield press recovered the landing before the jab.'],
      techRoll: ['Tech roll', 'You rolled out as you touched the floor.'],
      away: ['Left the setup', 'Choose the drill again to return to the landing.'],
    };
    const [label, message] = messages[e.outcome];
    const success = attack ? ['finish','caught'].includes(e.outcome) : ['tech','techRoll','escaped','sweep'].includes(e.outcome);
    status.dataset.result = success ? 'clear' : e.outcome;
    status.textContent = label;
    tip.textContent = message + ' Choose ' + (attack ? 'Jab lock' : 'Escape the lock') + ' to retry.';
  }
  function survivalFeedback(world, name, e) {
    const d = world.survivalPractice, status = $('launch-status'), tip = $('recovery-tip');
    const inward = d.dir > 0 ? 'left' : 'right', move = throws[d.moveId].label;
    const aim = d.moveId === 'cloverForehandPass' ? 'Hold Down to slow the low throw' : 'Hold Up + ' + inward + ' to bend the throw higher';
    let label, message;
    if (name === 'survivalReady' || name === 'survivalStart') {
      label = name === 'survivalReady' ? 'Tap Attack to start' : move;
      message = name === 'survivalReady' && d.study ? 'Tap Attack to take the throw. At impact, change your aim to compare the paths, then tap Attack to launch.' :
        name === 'survivalReady' && d.pattern === 'lastStock' ? 'Take the throw once with the stick centered. Retry and change direction during the last-stock impact.' :
        name === 'survivalReady' ? 'Take ' + move + ' with the stick centered. Tap Attack to retry from the same mark.' :
        aim + ' at the hit spark. Then steer ' + inward + ' toward the ledge.';
    } else if (name === 'survivalAim') {
      const path = d.preview.path;
      label = path.zone ? 'Crosses ' + path.zone + ' boundary in ' + path.ticks + 'f' :
        path.contact ? 'Reaches the ' + path.contact + ' in ' + path.ticks + 'f' : 'Control returns inside the boundary';
      message = 'Change your stick direction to redraw the path. Tap Attack to commit that angle, then steer back toward the stage.';
    } else if (name === 'blastThreat') {
      label = e.finalHit ? 'Last stock · steer now' : 'Blast line · aim now';
      if (e.finalHit) message = aim + ' before the hit releases. The mint arrow shows your launch.';
    } else if (name === 'launchDI') {
      label = Math.round(e.scale * 100) + '% speed · ' + Math.round(Math.abs(e.angle) * 180 / Math.PI) + '° turn';
      message = 'At the mint arrow, aim up-' + inward + ' and tap Shield. Jump toward the ledge and use Up + Special if you need more height.';
      if (d.releaseZone !== undefined) label += d.releaseZone ? ' · on course for the ' + d.releaseZone + ' line' : ' · room to recover';
    } else if (name === 'survivalBuffer') {
      label = 'Shield + up-' + inward;
    } else if (name === 'survivalFree') {
      label = 'Recover to the ledge';
    } else if (name === 'survivalResult') {
      label = { ko: 'Ring-out', ledge: 'Caught the ledge', land: 'Back onstage', miss: 'Missed grab' }[e.outcome];
      message = e.outcome === 'ko' ? (d.free ? 'You survived the throw. Try dodging inward sooner, then use your recovery.' :
        aim + ' during the freeze.') : e.outcome === 'miss' ? 'The rival missed the setup.' :
        'Your launch was ' + Math.round(d.scale * 100) + '% speed. The gold trail on a retry marks your last flight.';
      message += ' Tap Attack to retry.';
    } else return;
    status.dataset.result = e.outcome || name;
    status.textContent = label;
    if (message) tip.textContent = message;
  }
  function stockFeedback(world, name, e) {
    const d = world.stockPractice, status = $('launch-status'), tip = $('recovery-tip');
    let label, message;
    if (name === 'stockStart') {
      label = 'Lift arriving';
      message = d.slot ? 'Face the landing. Time your grab as the last mail tag goes out.' :
        'Tap Down when the lamps turn mint, or stay aboard and let the lift drop you.';
    } else if (name === 'stockReady') {
      label = d.slot ? 'Watch the mail tags' : 'Lift ready';
    } else if (name === 'stockLeave') {
      label = 'Protected · ' + e.frames + ' frames';
    } else if (name === 'stockOpen') {
      label = 'Open to a grab';
    } else if (name === 'stockResult') {
      [label, message] = {
        protected: ['Grab passed through', 'You landed with protection. Try staying on the lift until it drops you.'],
        caught: ['Caught on landing', 'The last tag expired before the grab. Leave earlier or jump over the rival.'],
        clear: ['Clear of the grab', 'Their paws missed you. Try dropping straight onto the landing.'],
        hit: ['Hit the guard', 'You struck the rival during your return.'],
        timed: ['Grab timed', 'Your grab became active after the last tag went out.'],
        early: ['Still protected', 'Your grab reached the dog while a tag was lit. Try grabbing later.'],
        miss: ['Out of reach', 'Face the landing and let the dog reach paw height before grabbing.'],
        timeout: ['Landing uncontested', 'Try a grab when the last tag goes out.'],
        ko: ['Lost the stock', 'Aim back toward the landing.'],
      }[e.outcome];
      message += ' Tap Attack to retry.';
    } else return;
    status.dataset.result = e.outcome || name;
    status.textContent = label;
    if (message) tip.textContent = message;
  }
  function meteorFeedback(world, name, e) {
    const d = world.meteorPractice, floor = d.pattern === 'spikeFloor', status = $('launch-status'), tip = $('recovery-tip');
    if (d.phase === 'done' && name !== 'meteorResult') return;
    let label, message;
    if (name === 'meteorReady' || name === 'meteorStart') {
      label = name === 'meteorReady' ? 'Tap Attack to start' : 'Pogo Paw incoming';
      message = floor ? 'Pip will spike you toward the platform. Take the hit, then tap Shield before your paws touch down.' :
        'Pip will spike you past the ledge. When the gold streaks turn mint, tap Jump or Up + Special and steer toward the stage.';
    } else if (name === 'hit' && e.meteor) {
      label = floor ? 'Tap Shield before landing' : 'Falling · wait for mint';
    } else if (name === 'meteorWindow') label = 'Jump or Up + Special';
    else if (name === 'meteorCancel') {
      label = e.option === 'jump' ? 'Jump spent' : 'Up Special spent';
      message = 'Steer ' + (d.dir > 0 ? 'left' : 'right') + ' toward the ledge to save the stock.';
    } else if (name === 'meteorResult') {
      const outcomes = {
        tech: ['Teched in place', 'Your paws met the platform and you stopped the rebound.'],
        techRoll: ['Tech roll', 'You crossed the landing before the attacker could chase the bounce.'],
        bounce: ['Meteor bounce', 'The platform sent you back up. Try Shield at the hit spark, with a side to roll.'],
        hardImpact: ['Too fast to tech · ' + Math.round(d.hardSpeed) + ' px/s', 'Hold ' +
          (d.dir > 0 ? 'Right' : 'Left') + ' through the hit freeze and tap Shield to try a shallower landing.'],
        saved: ['Saved the stock', 'Your ' + (d.cancel === 'jump' ? 'jump' : 'Up Special') + ' broke the spike and you reached the stage.'],
        returned: ['Back onstage', 'You reached safety after the launch.'],
        ko: ['Ring-out', 'Tap a fresh Jump or Up + Special at the mint marks. Keep steering toward the ledge.'],
        weak: ['Light hit', 'Pogo Paw clipped you. Try 100% for a meteor.'],
        avoided: ['Avoided the spike', 'Take the opening hit to practice the response.'],
      };
      [label, message] = outcomes[e.outcome];
      message += ' Tap Attack to retry.';
    } else return;
    status.dataset.result = e.outcome || name;
    status.textContent = label;
    if (message) tip.textContent = message;
  }
  function launchFeedback(world, name, e) {
    const result = $('launch-status'),
      tip = $('recovery-tip');
    let label, message;
    if (world.launchPractice.pattern === 'breakaway') {
      const d=world.launchPractice;
      if (name==='breakawayWindow') {
        result.dataset.result='window';
        result.textContent='Orbit or air dodge';
        tip.textContent=(d.pauseAtWindow?'Paused. ':'')+'Tap Attack to swing, Shield to dodge' +
          (d.pauseAtWindow?', or Jump to watch Pip’s kick.':'.');
      } else if (name==='hitstunCancel') {
        result.dataset.result=e.option;
        result.textContent=(e.option==='aerial'?moves[e.moveId].label:'Air dodge')+' · '+e.frames+'f early';
      } else if (name==='breakawayResult') {
        result.dataset.result=e.outcome;
        result.textContent={counter:(moves[e.moveId]?.label || 'Aerial')+' interrupted the kick',evaded:'Dodged the kick',
          caughtDodge:'Pip caught the dodge recovery',caught:'Flying Kick connected',clear:'Pip missed',otherHit:'Counterhit'}[e.outcome] +
          (d.saved?' · acted '+d.saved+'f early':'');
        tip.textContent=d.late?'Pip waited before kicking. Retry and watch where each dog will land.':
          'Choose Late kick and try the same response. Pip can catch your dodge as its protection ends.';
      }
      return;
    } else if (world.launchPractice.pattern === 'juggle') {
      const d = world.launchPractice, side = d.dir > 0 ? 'right' : 'left';
      if (d.phase === 'done' && name !== 'juggleResult') return;
      if (name === 'launchDI') {
        label = 'Thrown · release the direction';
        message = d.chase ? 'Brisket is running ' + side + ' to cover your drift. Watch for the opening.' :
          'Wait for the mint arrow. Brisket is stepping under your landing.';
      } else if (name === 'juggleCue') {
        label = d.chase ? 'Choose your drift now' : 'Flick ' + side + ' now';
        message = d.chase ? 'Try the same drift, then retry and cut back behind Brisket.' :
          'Press ' + side + ' from neutral and hold to drift past Crown Lift.';
      } else if (name === 'tumbleWiggle') {
        label = 'Tumble broken · drift free';
        message = 'Keep steering. You can still jump, air dodge, fast-fall or attack.';
      } else if (name === 'juggleResult') {
        label = { clean:'Clean landing · jump and dodge saved', juggled:(moves[d.finisher]?.label || 'Brisket') + ' caught you', downed:'Knocked down',
          landed:'Landed on your feet', counter:'Counterhit', tech:'Teched the landing', ledge:'Caught the ledge', out:'Ring-out' }[e.outcome];
        message = d.chase ? 'Retry and reverse your drift as Brisket runs out. He has to commit to the chase.' :
          'Choose Chase the drift to see how Brisket can cover the same escape.';
      } else return;
      result.dataset.result = e.outcome || name;
      result.textContent = label;
      tip.textContent = message;
      return;
    } else if (name === 'launchDI') {
      label = 'Tap Shield before landing';
      message =
        'The dashed gold line shows the original launch. The solid aqua line shows yours. Hold a side at landing to tech roll.';
    } else if (name === 'tech') {
      label = e.dir ? 'Tech roll ' + (e.dir < 0 ? 'left' : 'right') : 'Tech in place';
      message = 'Clean landing. Choose Launch practice to try the same throw again.';
    } else if (name === 'knockdown') {
      label = 'Missed tech';
      message = 'Tap Attack to sweep, tap a side to roll, or tap Up or Jump to stand.';
    } else if (name === 'getup') {
      label =
        e.type === 'floorAttack'
          ? moves[e.f.kit.floorAttack].label
          : e.dir
            ? 'Get-up roll ' + (e.dir < 0 ? 'left' : 'right')
            : 'Stand up';
      message = 'Choose Launch practice to retry. Tap Shield shortly before your paws touch down.';
    } else if (name === 'tumbleEscape' || name === 'ko') {
      label = name === 'ko' ? 'Ring-out' : e.option;
      message = 'Choose Launch practice to take the throw again.';
    } else return;
    result.dataset.result = name;
    result.textContent = label;
    tip.textContent = message;
  }
  function airFeedback(world, name, e) {
    const result = $('air-status');
    if (e.pattern === 'highReturn') {
      const phase = name === 'airStart' ? 'approach' : e.phase || e.outcome;
      const guard = world.dogs[1];
      result.dataset.result = phase;
      result.textContent = {approach:'Returning high',takeoff:guard.stats.name+' jumps out',clipped:'Clipped · keep recovering',
        counterHit:'Counter hit · reach the stage',clean:'Clean return',saved:'Recovered after the hit',
        counter:'Countered and recovered',miss:'Stock lost'}[phase];
      if (phase === 'takeoff') $('recovery-tip').textContent = 'Jump over '+moves[guard.kit.air.forward].label+' or dodge through it. Steer back to the stage.';
      if (phase === 'clipped') $('recovery-tip').textContent = 'Steer toward the lip. Use your remaining jump or Up Special as soon as you can act.';
      if (name === 'airResult') $('recovery-tip').textContent = 'Choose Beat the edgeguard to retry, or take this opening into a three-stock fight.';
      return;
    }
    if (e.pattern === 'interrupted') {
      const phase = name === 'airStart' ? 'approach' : e.phase || e.outcome;
      const move = specials[world.dogs[0].kit.specials.up].label;
      result.dataset.result = phase;
      result.textContent = {approach:'Noodle is covering the ledge',clipped:'Knot Poke · Up Special restored',
        cast:'Cast again now',return:move + ' · second attempt',saved:'Recovered after the hit',
        returned:'Back onstage',miss:'Stock lost',hit:'Grabbed',interrupted:'Guard caught'}[phase];
      if (phase === 'cast') $('recovery-tip').textContent = 'Aim up toward the stage and press Special again for ' + move + '.';
      if (phase === 'miss') $('recovery-tip').textContent = 'Choose Interrupted return to retry. Release Special after your first cast so you can press it again.';
      return;
    }
    if (e.pattern === 'lastDodge') {
      if (name === 'airStart') {
        result.dataset.result = 'approach';
        result.textContent = 'Returning';
      } else {
        result.dataset.result = e.outcome;
        result.textContent = {ledge:'Caught the ledge',land:'Back onstage',miss:'Fell short'}[e.outcome];
        $('recovery-tip').textContent = e.outcome === 'miss' ? (world.airPractice.wide ?
          'Aim straight inward for the full horizontal distance. Choose Last dodge to retry.' :
          'Aim up and inward together, then tap Shield. Choose Last dodge to retry.') :
          'Try the other starting point, or guard this ledge against Rival in a stock match.';
      }
      return;
    }
    if (name === 'airStart') {
      result.dataset.result = 'approach';
      result.textContent = e.pattern === 'edge' ? 'Guard at the ledge' : 'Watch your landing';
      return;
    }
    if (name === 'airCue') {
      result.dataset.result = 'swing';
      result.textContent = moves[e.moveId].label;
      return;
    }
    result.dataset.result = e.outcome;
    const labels = {
      evade: e.evaded === 'neutralAirDodge' ? 'Dodged in place' : 'Dodged the strike',
      ledge: 'Caught the ledge',
      land: 'Back onstage',
      hit: 'Hit',
      interrupted: 'Interrupted',
      miss: 'Missed',
    };
    result.textContent = labels[e.outcome];
    if (e.outcome === 'hit')
      $('recovery-tip').textContent =
        e.pattern === 'neutral'
          ? 'Tap Shield before the up tilt reaches you. Choose In place to try again.'
          : 'Start your dodge as the guard winds up. Choose At the ledge to retry.';
    else if (e.outcome === 'ledge' || e.outcome === 'land')
      $('recovery-tip').textContent =
        (e.evaded ? 'You slipped the guard’s strike. ' : '') +
        (e.outcome === 'ledge'
          ? 'Tap Shield again to roll onstage, or tap Attack.'
          : 'Choose At the ledge to retry, or switch sides.');
    else $('recovery-tip').textContent = 'Choose In place or At the ledge to try another approach.';
  }
  function rollFeedback(world, name, e, practiceFight) {
    const result = $('roll-status');
    const drill=world.rollPractice;
    if(drill.pattern==='scout'){
      const count=drill.rollHabit?.count || 0;
      const words={observed:'Roll observed',caught:'Caught by the grab',baited:'Grab missed',hit:'Guard landed a hit',
        counter:'You hit the guard',clear:'Exchange ended'};
      result.dataset.result=name==='ledgeRoll'?'active':e.outcome;
      result.textContent=(name==='ledgeRoll'?'Rolling':words[e.outcome])+' · '+count+'/2 rolls';
      if(name!=='ledgeRoll'){
        $('recovery-tip').textContent=drill.rollForecast?'The guard committed to your usual timing. Choose Next catch to try a different exit.':
          count===2?'The guard has seen two rolls. Choose Next catch and watch where the guard faces.':'Choose Next catch. Roll twice in a row to teach the guard your timing.';
        $('roll-fight').hidden=count!==2 || !!practiceFight;
      }
      return;
    }
    if (name === 'ledgeRoll') {
      result.dataset.result = 'active';
      result.textContent = world.rollPractice.pattern === 'read' ? 'Watch for the grab' : 'Swing at the lip';
      return;
    }
    const labels = {
      passed: 'Past the guard',
      counter: 'Counter connected',
      caught: world.rollPractice.rolled ? 'Roll caught' : 'Grabbed',
      hit: 'Hit',
      clear: 'Guard missed',
    };
    result.dataset.result = e.outcome;
    result.textContent = labels[e.outcome];
    const tips = {
      passed: e.evaded
        ? 'You rolled through the swing. Try Attack as your dog turns back.'
        : 'You cleared the guard. Choose Read the roll to face a waiting grab.',
      counter: 'Your follow-up connected. Choose Close guard to try the timing again.',
      caught: world.rollPractice.rolled
        ? 'The guard waited at the end of your roll. Try jumping from the same ledge.'
        : 'The guard caught you. Choose the same pattern to try another ledge option.',
      hit: 'The strike caught you. Choose Close guard and tap Shield from the ledge.',
      clear: 'The guard missed. Choose either pattern to try another ledge option.',
    };
    $('recovery-tip').textContent = tips[e.outcome];
  }
  function trumpFeedback(world, name, e) {
    const drill = world.trumpPractice;
    const player = world.dogs[0];
    const status = $('trump-status');
    if (drill.guardSlot!==undefined) {
      if (name!=='runoffCue') return;
      const defend=drill.guardSlot===1, guard=world.dogs[drill.guardSlot], move=moves[guard.kit.air.back].label;
      const outward=drill.side, inward=outward==='left'?'right':'left';
      const lines={
        go:defend ? ['Rival is running','Roll or jump before the other dog catches your ledge.'] :
          ['Dash '+outward,'Run off the lip. Steer '+inward+' as you fall to take the ledge.'],
        turn:['Steer '+inward,'Release '+outward+' and steer toward the stage to take the occupied ledge.'],
        bump:defend ? ['Bumped off','Steer '+inward+'. Try to recover after the back air.'] :
          ['Ledge taken','Press Down + Jump together, then aim '+outward+' and tap Attack.'],
        aim:['Aim '+outward+' · Attack','Release Down, hold '+outward+' and press Attack. Steer '+inward+' during the swing.'],
        backAir:[move+' hit',defend?'Steer '+inward+' and use your recovery.':'Steer '+inward+' to land on the stage.'],
        landed:[defend?'Rival landed the follow-up':move+' · back onstage',defend?'Retry and tap Shield as Rival runs toward you.':'Try the opposite ledge, then turn off half speed.'],
        escaped:[defend?'Escaped the run-off':'The rival got away','A roll or jump can clear the lip before it changes hands.'],
        empty:['Ledge taken · no follow-up','Aim away from the stage and tap Attack immediately after the drop jump.'],
        fell:[defend?'Rival fell':'Lost the stock','Steer back toward the deck as soon as the back air starts.'],
        holderLost:[defend?'Lost the stock':'Rival fell before the back air','Retry to play the exchange again.'],
        stranded:['Hit · still offstage','Land on the starting deck to finish the follow-up.'],
        missed:['Missed the ledge','Start with a full dash. Turn inward as soon as your dog runs off.'],
      };
      const [label,tip]=lines[e.phase];
      status.dataset.result=e.phase; status.textContent=label; $('recovery-tip').textContent=tip;
      return;
    }
    let result, label, tip;
    if (name === 'ledgeTrump') {
      if (e.target === player) {
        result = 'lost';
        label = 'Bumped off';
        tip = 'You can still jump or use Up + Special. Catching the lip again leaves you open to a hit.';
      } else if (!e.f.ledge.protectedCatch) {
        result = 'regrab';
        label = 'Vulnerable regrab';
        tip = 'You took the ledge back. Roll, jump or attack before the rival reaches you.';
      } else {
        result = 'won';
        label = 'Ledge trump';
        tip =
          'You bumped the other dog off. To try a regrab, tap Down to drop, then jump back toward the lip.';
      }
    } else if (name === 'ledge' && !e.trump && e.f === player && !e.protectedCatch) {
      result = 'regrab';
      label = 'Vulnerable regrab';
      tip = 'You caught the ledge again. Land or take a hit to restore protection for your next catch.';
    } else if (name === 'ledge' && !e.trump && e.f === player && e.protectedCatch) {
      result = 'safe';
      label = 'Protected catch';
      tip = 'You caught a free ledge with fresh protection. Choose either role to try the contest again.';
    } else if (
      name === 'ledge' &&
      !e.trump &&
      e.protectedCatch &&
      e.f.index === 1 &&
      drill.role === 'defend' &&
      drill.phase === 'caught'
    ) {
      result = 'clear';
      label = 'Cleared the ledge';
      tip = 'You left the lip before the rival arrived. Choose Defend the ledge to try a different exit.';
    } else if (name === 'hit' && e.f.index === 1 && drill.phase === 'intercepted') {
      result = 'intercepted';
      label = 'Recovery intercepted';
      tip = 'Your attack reached the rival before they caught the ledge.';
    } else if (
      name === 'ko' &&
      e.f === player &&
      (drill.phase === 'approach' || status.dataset.result === 'lost')
    ) {
      result = 'miss';
      label = 'Missed the ledge';
      tip = 'Choose Take the ledge or Defend the ledge to retry.';
    } else return;
    status.dataset.result = result;
    status.textContent = label;
    $('recovery-tip').textContent = tip;
  }
  function launchControls(world,pattern) {
    const juggle=pattern==='juggle', breakaway=pattern==='breakaway', survival=!!world.survivalPractice,
      baitSweep=pattern==='bait' || pattern==='baitBack',
      readTech=pattern==='readTech', chase=!!world.chasePractice;
    $('juggle-chase').hidden = !juggle;
    $('breakaway-pause').hidden=$('breakaway-late').hidden=!breakaway;
    if (breakaway) {
      $('breakaway-pause').setAttribute('aria-pressed',String(world.launchPractice.pauseAtWindow));
      $('breakaway-late').setAttribute('aria-pressed',String(world.launchPractice.late));
    }
    if (juggle) $('juggle-chase').setAttribute('aria-pressed', String(world.launchPractice.chase));
    const launchOptions = world.survivalPractice || world.stockPractice || world.meteorPractice || world.chasePractice ||
      ((juggle || breakaway) && world.launchPractice);
    $('launch-side').hidden = $('launch-slow').hidden = !launchOptions;
    $('launch-study').hidden = !survival;
    $('launch-study').setAttribute('aria-pressed', String(!!world.survivalPractice?.study));
    $('launch-throw').setAttribute('aria-pressed', String(!launchOptions));
    $('launch-juggle').setAttribute('aria-pressed', String(juggle));
    $('launch-breakaway').setAttribute('aria-pressed',String(breakaway));
    $('launch-survival').setAttribute('aria-pressed', String(pattern === 'survival'));
    $('launch-last-stock').setAttribute('aria-pressed', String(pattern === 'lastStock'));
    $('launch-stock-return').setAttribute('aria-pressed', String(pattern === 'stockReturn'));
    $('launch-stock-catch').setAttribute('aria-pressed', String(pattern === 'stockCatch'));
    $('launch-floor-spike').setAttribute('aria-pressed', String(pattern === 'spikeFloor'));
    $('launch-edge-spike').setAttribute('aria-pressed', String(pattern === 'spikeEdge'));
    $('launch-lock').setAttribute('aria-pressed', String(chase && pattern === 'attack'));
    $('launch-escape').setAttribute('aria-pressed', String(chase && pattern === 'defend'));
    $('launch-bait').setAttribute('aria-pressed', String(baitSweep));
    $('launch-read').setAttribute('aria-pressed',String(readTech));
    $('launch-response').hidden=!readTech;
    if(readTech)$('launch-response').textContent='Response · '+techResponses[world.chasePractice.response];
    $('launch-behind').hidden = !baitSweep;
    $('launch-behind').setAttribute('aria-pressed', String(pattern === 'baitBack'));
    if (launchOptions) $('launch-slow').setAttribute('aria-pressed', String(launchOptions.slow));
  }
  function movementReadout(world) {
    const landing = world.spacingPractice?.pattern === 'landing' && world.spacingPractice;
    const compare = $('hop-compare');
    if (landing || !compare.hidden) {
      const peaks = [];
      for (const [peak, prefix] of [[landing?.peak, ''], [landing?.previousPeak, 'Previous: ']]) {
        if (peak?.complete) peaks.push(prefix + (peak.short ? 'Short hop' : 'Full jump') + ' · ' +
          Math.round(peak.floorY - peak.y) + ' px');
      }
      const comparison = peaks.join(' / ');
      if (compare.textContent !== comparison) compare.textContent = comparison;
      compare.hidden = !comparison;
    }
    const wave=world.wavePractice;
    if (wave?.pattern === 'platform' && wave.phase === 'active' && wave.contact !== null) {
      const player=world.dogs[world.trainingPlayerSlot];
      const bar = $('wave-recovery'), tip = $('wave-tip'), lag = Math.max(0, Math.ceil(player.landingLag * 60 - 1e-8));
      const canBuffer = player.landingLag <= window.DogFight.inputWindow + 1e-8;
      if (bar.value !== bar.max - lag) bar.value = bar.max - lag;
      if (bar.classList.contains('ready') !== canBuffer) bar.classList.toggle('ready', canBuffer);
      const cue = player.attack?.grabAttempt ? 'Reaching for the shield.' : player.command?.type === 'grab' ? 'Grab queued.' :
        canBuffer ? 'Tap Grab now.' : 'Landing recovery · ' + lag + ' frames';
      if (tip.textContent !== cue) tip.textContent = cue;
    }
  }
  function waveFeedback(world) {
    const d = world.wavePractice, back = d.pattern === 'back', [f, rival] = world.dogs;
    const side = (back ? -d.dir : d.dir) > 0 ? 'right' : 'left';
    const grab = grabs[rival.kit.grab].label;
    const status = $('wave-status'), tip = $('wave-tip');
    const bar = $('wave-recovery');
    bar.hidden = back || d.phase === 'done';
    status.dataset.result = d.outcome || d.phase;
    if (d.phase === 'ready') {
      bar.max = f.kit.airDodge.directional[3];
      bar.value = 0;
      bar.classList.remove('ready');
      status.textContent = back ? 'Slip past ' + grab : 'Catch the shield';
      tip.textContent = (back ? 'Tap Jump, then aim down-' : 'Aim down-') + side + ' and tap Shield. ' +
        (back ? 'Release the direction to keep facing the grab.' : 'Release the direction and tap Grab as your paws settle.');
    } else if (d.phase === 'active') {
      status.textContent = f.lastMove;
      tip.textContent = back ? 'Release the direction to keep facing the rival.' : 'Tap Grab as the slide ends.';
    } else {
      const result = {
        clear: ['Grab whiffed', 'You slid back and kept facing ' + rival.stats.name + '.'],
        caught: ['Caught by ' + grab, 'Dodge diagonally away just after jumping.'],
        grabbed: ['Shield caught', grabs[f.kit.grab].label + ' reached the shield. Aim now to throw.'],
        otherGrab: ['Grab connected', 'Try landing with a diagonal dodge before the catch.'],
        otherDodge: ['Grab missed', 'Try clearing it with a backward wavedash.'],
        short: ['Grab fell short', 'Dodge toward the shield and grab as you finish sliding.'],
        missedFloor: ['Missed the platform', 'Aim the diagonal onto the platform.'],
        late: ['Time up', 'Choose the exercise again to retry.'],
      }[d.outcome];
      status.textContent = result[0] + (d.distance ? ' · ' + d.distance + ' px slide' : '');
      tip.textContent = result[1];
    }
  }
  function footworkPanel(world,pattern,player,keyFor,footworkPatterns){
      const practice = world.footworkPractice;
      for (const id of footworkPatterns)
        $('footwork-' + id).setAttribute('aria-pressed', String(practice.pattern === id));
      $('footwork-side').hidden = $('footwork-slow').hidden = pattern === 'bait';
      $('footwork-slow').setAttribute('aria-pressed', String(practice.slow));
      $('footwork-patterns').toggleAttribute('data-close-clash',!!practice.exchange);
      $('clash-options').hidden = pattern!=='power';
      $('clash-fight').hidden=true;
      if(pattern==='power')$('clash-role').value=practice.exchange || 'reach';
      $('footwork-pause').hidden = practice.pauseOnWindup === undefined && !practice.exchange;
      $('footwork-pause').textContent = practice.exchange ? 'Pause at cue' : 'Pause at windup';
      $('footwork-worn').hidden = pattern!=='brace';
      $('footwork-worn').setAttribute('aria-pressed',String(!!practice.worn));
      $('footwork-pause').setAttribute('aria-pressed', String(!!(practice.waitAtLight ?? practice.pauseOnWindup)));
      $('footwork-status').dataset.result = 'ready';
      $('footwork-status').textContent = {
        brake: 'Brake at the chalk', pivot: 'Catch the chase', antiAir: 'Catch the landing',
        center:'Take ground',brace:'Brace at the chalk',dashShield:'Run to the chalk',
        angleHigh: 'Tag the hop', angleLow: 'Clip the recovery',
        cancelDash:'Catch the hop from a run', cancelTurn:'Turn away, then swing back',
        boostGrab:'Shield just beyond dash-grab range', boostPivot:'Rival behind your run',boostSmash:'Catch the hop with an up smash',
        bait: 'Bait Bear Hug', match: 'Clash jabs', power: practice.exchange==='jab'?'Interrupt Bolt Kick':'Bolt Kick vs. Body Check', disc: 'Bat Round Trip',
        reflect:'Pip · tap Attack to start', returnFire:'Clover · tap neutral Special',
        crawl:'Noodle · get under Round Trip',
        armor:'Brisket · punch through a jab', armorGrab:'Pip · catch the shoulder',
      }[pattern];
      const discInput = player.kind === 'noodle' ? 'aim toward Clover and tap Attack' : 'tap Attack';
      const diagonal = (pattern === 'angleLow' ? 'down-' : 'up-') + (practice.dir > 0 ? 'right' : 'left');
      const angleTip = 'Tap Attack to start the swing. Aim ' + diagonal +
        ' with '+keyFor(0,'walk')+' on keyboard, slide from the center dot on touch, or tilt the stick sideways with a little vertical aim. Repeat with level aim to compare.';
      return {
        cancelDash:'You’re already running. Hold ' + (practice.dir > 0 ? 'Right' : 'Left') +
          ' and tap Attack for a dash attack. Immediately press Up + Jump to catch the rival above you.',
        cancelTurn:'Tap ' + (practice.dir > 0 ? 'Left' : 'Right') + ' + Attack to start a tilt facing away. Immediately press ' +
          (practice.dir > 0 ? 'Right' : 'Left') + ' + Jump to swing a back air toward the rival.',
        center:'Run toward the other dog to push them back, or jump or roll past and land behind them. Keep their paws off your chalk.',
        brace:'Tap Attack to start the run. Stand still once, then retry holding Shield. Compare how far their shoulder pushes you.',
        angleHigh: angleTip, angleLow: angleTip,
        boostGrab:'You’re running. Tap Grab once to test its reach. Retry with Attack, then tap Grab as the windup begins.',
        boostPivot:'You’re running away from the rival. Tap Attack, then press back and tap Grab to reach behind you.',
        boostSmash:'Hold '+(practice.dir>0?'Right':'Left')+' and tap Attack. As the dash attack starts, aim up and tap Smash. Try Up + Smash alone from the same mark to compare its reach.',
        antiAir: 'Run ' + (practice.dir > 0 ? 'right' : 'left') + ' to the chalk as the rival hops. Hold Up and tap Jump + Smash together. Hold Smash longer to compare.',
        brake: 'Run ' + (practice.dir > 0 ? 'right' : 'left') + ' to the chalk. Release forward for a beat, then press forward and tap Attack together. Compare that with holding forward and tapping Attack.',
        dashShield:'Run ' + (practice.dir > 0 ? 'right' : 'left') + ' to the chalk. Keep forward held and add Shield when Brisket swings. Tap Grab on the block to catch him before he jumps away.',
        pivot: 'Run ' + (practice.dir > 0 ? 'right' : 'left') + ' to the chalk with the rival on your heels. Press back and tap Attack together to catch them during your skid.',
        bait: 'Dash right to the chalk, then reverse. When Brisket misses his grab, dash back in and tap Attack. Choose Footwork practice to retry.',
        match: 'Tap Attack to start the count. On the third chalk light, tap Attack again to meet the other dog’s jab.',
        power: practice.exchange==='jab' ? 'Tap Attack to start. On the third light, tap Attack again to catch Pip winding up. A late jab meets the kick.' :
          practice.exchange==='smash' ? 'Tap Attack to start. On the third light, tap and release Smash to kick through Brisket’s jab.' :
          'You’re Pip. Tap Attack to start and immediately hold Smash. Release on the third light to kick through Brisket’s Body Check.',
        armor:'Tap Attack to start, then hold Smash. Release on the third light. Pip will jab as Brisket plants his feet.',
        armorGrab:'Tap Attack to start the count. Try a jab on the third light. Retry and tap Grab on the same beat to catch Brisket.',
        disc: 'Tap Attack to start. Clover throws Round Trip. On the third light, ' + discInput + ' to bat the disc away.',
        reflect:'Tap Attack to call for the throw. When Clover releases Round Trip, tap Special with the directions released. Catch the disc on the second bark.',
        returnFire:'Tap Special with the directions released. Pip is watching your throw. Hold Shield when you hear the second bark send the disc back.',
        crawl:'Tap Attack to cue Clover. Hold Down and move toward her under both passes. Cross the chalk, then shield her low serve or reach her with a tilt.',
      }[pattern];
  }
  function edgePanel(world,pattern,player,keyFor){
      const d = world.edgePractice, side = d.dir > 0 ? 'right' : 'left';
      for (const id of ['lip','shortCatch','longCatch','tip','deep','corner','inside','light']) $('edge-' + id).setAttribute('aria-pressed', String(id === d.pattern));
      $('edge-slow').setAttribute('aria-pressed', String(d.slow));
      $('edge-status').dataset.result = 'ready';
      $('edge-status').textContent = d.corner ? (pattern === 'corner' ? 'At the lip' : pattern === 'light' ? 'Twelve pixels inside the lip' : 'One step in') + ' · hold Shield' :
        d.timeCatch ? (pattern === 'longCatch' ? 'Long recovery' : 'Short recovery') + ' · tap Attack to start' :
        pattern === 'lip' ? 'Guard the ' + side + ' ledge' : 'Drifting ' + side + ' · tap Attack';
      if(pattern==='light')return 'Hold '+keyFor(0,'shield')+' for a firm block. Try the same smash with '+keyFor(0,'walk')+' + '+keyFor(0,'shield')+', the center dot + Shield, or left stick click + Shield. Compare your footing and shield energy.';
      return d.corner ? 'Hold Shield through the charged smash. Compare the two floor marks, then try releasing Shield when the chalk turns mint.' :
        d.timeCatch ? 'Tap Attack to send the rival toward the ledge. Watch the last grip mark turn gold. Time Down + Attack to hit as it disappears.' :
        pattern === 'lip' ? 'Walk ' + side + ' to the chalk (P1: Shift + direction, or slide from the center dot). When the rival lets go, tap Down + Attack.' :
        'Tap Attack with the directions released for ' + moves[player.kit.air.neutral].label + '. Coast through the landing. If you slip off, tap Down + Attack.';
  }
  function escapePanel(world,pattern){
    for (const id of ['tip','close','counter','break','gripEscape','gripThrow','carry']) $('escape-' + id).setAttribute('aria-pressed', String(id === pattern));
    $('escape-slow').setAttribute('aria-pressed', String(world.escapePractice.slow));
    $('escape-status').dataset.result = 'ready';
    if (world.escapePractice.gripDrill) {
      escapeFeedback(world, {phase:'ready'});
      return $('recovery-tip').textContent;
    } else if (pattern === 'counter') {
      return crouchCounterPrompt(world);
    } else if (pattern === 'break') {
      $('escape-status').textContent = 'Rival crouching';
      return 'Try a light hit and watch for the low tilt. Retry with a grab and throw or a stronger launcher.';
    } else {
      $('escape-status').textContent = 'Rim Rattle';
      return 'Tap Attack to start. Watch Clover’s disc, then flick left on the first hit spark.';
    }
  }
  function shieldPanel(world,pattern,player){
    $('shield-status').dataset.result = 'ready';
    const guard = world.shieldPractice;
    $('shield-status').textContent = guard.coverage ? (pattern === 'poke' ? 'Rival shield' : 'Your shield') + (guard.worn ? ' · 30%' : ' · 100%') : 'Hold Shield to begin';
    if (pattern === 'dodgeTiming') $('shield-status').textContent = 'Spot-dodge once';
    if (pattern === 'breakEscape') $('shield-status').textContent = 'Hold your worn shield';
    if (pattern === 'breakPunish') $('shield-status').textContent = 'Rival has a worn shield';
    $('shield-strength').hidden = !guard.coverage;
    $('shield-strength').setAttribute('aria-pressed', String(!!guard.coverage && !guard.worn));
    $('jump-in-options').hidden = !guard.jumpIn;
    $('shield-landing-options').hidden = pattern !== 'crossup';
    if (pattern === 'crossup') {
      $('shield-landing-choice').value = guard.landingChoice;
      $('shield-landing-speed').setAttribute('aria-pressed',String(guard.slow));
    }
    for (const button of $('shield-patterns').querySelectorAll(':scope > button:not(#shield-strength)'))
      button.setAttribute('aria-pressed', String(button.id === 'shield-' + (guard.jumpIn ? 'jumpIn' : pattern)));
    if (guard.jumpIn) {
      $('jump-in-choice').value = pattern;
      $('jump-in-speed').setAttribute('aria-pressed',String(guard.slow));
      if (pattern === 'yourHop') $('shield-status').textContent = 'Hop beside the shield';
    }
    return {
        yourHop: 'Hold Hop or Jump beside the rival. Tap Grab as your paws touch down, then choose a throw.',
        crossup: 'Block Belly Drop. If Brisket lands in front, tap Attack to grab. If he crosses behind, jump and attack back.',
        emptyHop: 'Hold Shield to start. Let the empty hop grab you once. Retry and tap Down as the rival reaches for you.',
        fallingAir: 'Hold Shield to start. Watch the falling swing, then hold your ground or release Shield to parry.',
        mixHop: 'Hold Shield to start. Watch for a swing on the way down or a grab after touchdown.',
        kick: 'You’re Clover. Hold Shield. Tap Grab when Pip’s Flying Kick hits the far side of your shield.',
        drop: 'You’re Clover. Hold Shield. Tap Grab as Brisket’s Belly Drop hits to catch him before he recovers.',
        strike: 'Raise Shield to start. Roll through the strike, or release Shield as it lands to parry.',
        grab: 'Raise Shield to start. Tap Down just before the grab to spot-dodge, or tap a side to roll.',
        counterGrab: 'Hold Shield. Tap Down as the grab comes out, then release Down. Tap Attack as your dog rises to punish with a jab.',
        dodgeTiming: 'Hold Shield and tap Down, then release Down. Pip sweeps at the end of your dodge. Try repeating the dodge immediately and after a rest.',
        breakEscape: 'Hold Shield until it bursts. Try staying still after landing, then retry and tap Attack or flick the stick repeatedly. Keep Shield held to block the punish as you wake.',
        breakPunish: 'Hold a smash as the rival’s shield wears out. Wait for the dizzy landing, then release. Choose Punish the break to retry.',
        low: 'Hold Shield. Noodle sweeps your paws. Aim Down gently with the stick, Walk + Down, or a drag from the center dot.',
        high: 'Hold Shield. Noodle jumps for your ears. Aim Up as the lead swings over the bubble.',
        poke: 'The rival holds their shield high. Aim Down and tap Attack for ' + moves[player.kit.tilts.down].label + '.',
      }[pattern];
  }
  function climbPanel(world,pattern,practiceSide) {
    const trap = pattern === 'trap', inward = practiceSide === 'left' ? 'right' : 'left';
    for (const role of ['escape','trap','rise','coverRise','patience'])
      $('climb-' + role).setAttribute('aria-pressed', String(pattern === role));
    $('climb-slow').setAttribute('aria-pressed', String(world.climbPractice.slow));
    $('climb-status').dataset.result = 'ready';
    $('climb-status').textContent = practiceSide === 'left' ? 'Left ledge' : 'Right ledge';
    return pattern === 'patience' ? 'Tap Attack to start. Hang below Brisket’s charge. ' + ledgeTrapCounterTip(world.dogs[0]) :
      pattern === 'rise' ? 'Tap Down + Jump to spring from below the lip. Release Down, hold ' + inward + ' and tap Attack. Land onstage after the hit.' :
      pattern === 'coverRise' ? 'Hold Shield or tap Attack to start. Watch the rival spring from below and swing. Block, parry, or intercept the return.' :
      trap ? 'Tap Attack to start. Watch the rival’s paws touch down, then tap Attack again to catch the climb.'
      : 'Press ' + inward + ' to climb. Release the direction and hold Shield as your dog stands up.';
  }
  function platformPanel(world,pattern,player) {
    const below = pattern === 'below', hold = pattern === 'hold';
    const drop = pattern === 'shield-drop', ferry = pattern === 'ferry';
    const layers = pattern === 'layers';
    for (const id of ['below','top','hold','shield-drop','ferry','layers']) $('platform-' + id).setAttribute('aria-pressed', String(pattern === id));
    $('platform-slow').hidden = !(drop || ferry || layers);
    $('platform-slow').setAttribute('aria-pressed', String(!!world.platformPractice.slow));
    $('platform-status').dataset.result = 'ready';
    $('platform-status').textContent = layers ? 'Jump from the chalk' : ferry ? 'Challenger on the gate' : drop ? 'Hold Shield to start' : hold ? 'Defend the high platform' : below ? 'Rival below' : 'Rival on top';
    return layers && player.kind==='otis' ? 'Jump straight up. Hold Down from the top of your jump through both perches. Tap Attack as Otis lands for Cinder Sweep.'
      : layers ? 'Jump straight up. At the apex, tap Down and release to land on top, or hold it to pass through. Watch for the second perch below.'
      : ferry ? 'Tap Attack to send the ferry left. Watch the challenger jump from the gate. Block the rising aerial or drop through and strike first.'
      : drop && world.dogs[1].kind==='fern' ? 'Hold Shield through both kicks. On the second spark, flick down-right and tap Attack for ' + moves[player.kit.air.down].label + '.'
      : drop ? 'Hold Shield. When the rising aerial hits your shield, keep holding it, flick down-right and tap Attack for ' + moves[player.kit.air.down].label + '.'
      : hold ? 'Tap Attack to start. Watch the right wing. Shield the rising aerial or intercept the second jump.'
      : below
      ? 'Tap Down to drop. As your paws pass the platform, aim down and tap Attack for ' + moves[player.kit.air.down].label + '.'
      : 'Press Down and Attack together for ' + moves[player.kit.tilts.down].label + '. Keep both paws on the platform.';
  }
  function wallPanel(world,pattern,player) {
    const d = world.wallPractice;
    $('wall-spring').setAttribute('aria-pressed',String(!!d.spring));
    $('wall-guide').hidden=!d.spring;
    $('wall-guide').setAttribute('aria-pressed',String(!!d.guided));
    $('wall-ceiling').setAttribute('aria-pressed', String(!!d.ceiling));
    $('wall-impact').setAttribute('aria-pressed', String(!!d.heavy));
    for (const kind of ['pip','noodle']) $('wall-'+kind).setAttribute('aria-pressed', String(kind === d.runner));
    $('wall-status').dataset.result = 'ready';
    $('wall-status').textContent = d.ceiling ? 'Below the tabletop' : d.runner ? player.stats.name + ' · one air jump left' : pattern === 'right' ? 'Right wall' : 'Left wall';
    const away = d.inward === 1 ? 'left' : 'right';
    return d.spring ? 'Tap Attack to cue Pip. Tap Shield at the heel to brace. Once your paws plant, tap Jump to spring off with your air jump saved.' :
      d.ceiling ? 'Tap Attack to cue Pip’s Flip Kick. Tap Shield at the hit spark to brace against the underside.' :
      d.runner ? 'Flick '+away+' off the brickwork. Steer back to the near roof, or hold '+away+
      ' to cross the gap. Retry with Jump alone to spend your air jump instead.' :
      d.heavy ? 'Noodle starts at 185%. First tap Shield with no direction. Retry with Up + Shield when Pip’s heel hits.' :
      'You’re Noodle at 90%. Tap Shield when Pip’s Back Heel hits. Hold Jump at the wall to kick away.';
  }
  function airPanel(world,pattern,practiceSide) {
    let message;
    const edge = pattern === 'edge', last = pattern === 'lastDodge', wide = world.airPractice.wide;
    const interrupted = pattern === 'interrupted', high = pattern === 'highReturn';
    $('air-status').dataset.result = 'ready';
    $('air-status').textContent = edge
      ? practiceSide === 'left'
        ? 'Left ledge'
        : 'Right ledge'
      : 'Jump to begin';
    if (last) $('air-status').textContent = (wide ? 'Wide' : 'Low') + ' · ' + practiceSide + ' ledge';
    if (interrupted || high) $('air-status').textContent = world.dogs[0].stats.name + ' · ' + practiceSide + ' ledge';
    $('air-neutral').setAttribute('aria-pressed', String(pattern === 'neutral'));
    $('air-edge').setAttribute('aria-pressed', String(edge));
    $('air-lastDodge').setAttribute('aria-pressed', String(last));
    $('air-interrupted').setAttribute('aria-pressed', String(interrupted));
    $('air-highReturn').setAttribute('aria-pressed', String(high));
    $('air-side').hidden = !edge && !last && !interrupted && !high;
    $('air-dog-label').hidden = $('air-speed').hidden = $('air-return-fight').hidden = !interrupted && !high;
    $('air-dog').value = world.dogs[0].kind;
    $('air-speed').setAttribute('aria-pressed',String(!!world.airPractice.slow));
    $('air-distance').hidden = !last;
    $('air-fight').hidden = !last && !interrupted;
    $('air-fight').textContent = interrupted ? 'Edgeguard as Noodle · 3 stocks' : 'Guard against Rival · 3 stocks';
    $('air-return-fight').textContent = 'Recover as ' + world.dogs[0].stats.name + ' · 3 stocks';
    $('air-distance').textContent = wide ? 'Start low' : 'Start wide';
    message = high ? 'Tap Attack to start drifting back. Watch '+world.dogs[1].stats.name+' jump off the edge. Change height or air dodge, then get back onstage.' :
      interrupted ? 'Aim up and ' + (practiceSide === 'left' ? 'right' : 'left') +
      ' and tap Special. Release it as Noodle swings. At “Cast again now,” use Up + Special a second time and steer in.' :
      last ? 'Your jump and Up Special are spent. Aim ' + (wide ? '' : 'up and ') +
      (practiceSide === 'left' ? 'right' : 'left') + ' and tap Shield to catch the ledge.' : edge
      ? 'Aim up and ' +
        (practiceSide === 'left' ? 'right' : 'left') +
        ', then tap Shield to slip past the guard and catch the lip.'
      : 'Jump. As you fall toward the dummy, release the directions and tap Shield before its up tilt connects.';
    return message;
  }
  function trumpPanel(world,pattern,practiceSide) {
    let message;
    const defend = pattern === 'defend';
    for (const role of ['take','defend','runoff','escape'])
      $('trump-'+role).setAttribute('aria-pressed',String(pattern===role));
    const runoff=world.trumpPractice.guardSlot!==undefined;
    $('trump-speed').hidden=$('trump-fight').hidden=!runoff;
    $('trump-speed').setAttribute('aria-pressed',String(!!world.trumpPractice.slow));
    $('trump-status').dataset.result = 'ready';
    $('trump-status').textContent = (practiceSide === 'left' ? 'Left' : 'Right') + ' ledge';
    message = runoff ? (pattern==='escape'?'Tap Attack to start. You have the ledge. Roll or jump before Rival grabs it.' :
      'Tap Attack to start. Dash '+practiceSide+' off the stage. Guided practice pauses for the turn, the drop jump and the back air.') : defend
      ? 'The rival is coming. Wait to feel the bump, or tap Shield to roll before they catch the lip.'
      : 'The rival has the ledge. Drift ' +
        (practiceSide === 'left' ? 'right' : 'left') +
        ' or use your recovery to take it.';
    return message;
  }
  function rollPanel(world,pattern,practiceSide,practiceFight) {
    let message;
    const read = pattern === 'read', scout=pattern==='scout';
    $('roll-status').dataset.result = 'ready';
    $('roll-status').textContent = scout?'Tap Attack · '+(world.rollPractice.rollHabit?.count || 0)+'/2 rolls':practiceSide === 'left' ? 'Left ledge' : 'Right ledge';
    $('roll-guard').setAttribute('aria-pressed', String(!read && !scout));
    $('roll-read').setAttribute('aria-pressed', String(read));
    $('roll-scout').setAttribute('aria-pressed',String(scout));
    $('roll-scout').textContent=scout?'Next catch':'Teach the guard';
    $('roll-fight').hidden=!scout || world.rollPractice.rollHabit?.count!==2 || !!practiceFight;
    message = scout?'Tap Attack to cue the guard. Tap Shield to roll, then choose Next catch. After two rolls, try jumping or waiting out the grab.':read
      ? 'The guard is waiting where your roll ends. Tap Shield to test the read, or jump from the ledge.'
      : 'Tap Shield to roll through the guard’s swing. As your dog turns back, tap Attack.';
    return message;
  }
  function spacingPanel(world,pattern,player,keyFor,padFor,settings,flickJumpTip) {
    let message;
    const practice = world.spacingPractice, approach = pattern === 'approach';
    const run = practice.dir > 0 ? 'right' : 'left', back = practice.dir > 0 ? 'left' : 'right';
    const key = keyFor(0,practice.dir > 0 ? 'aimLeft' : 'aimRight');
    $('spacing-approach').setAttribute('aria-pressed', String(approach));
    $('spacing-retreat').setAttribute('aria-pressed', String(pattern === 'retreat'));
    $('spacing-landing').setAttribute('aria-pressed', String(pattern === 'landing'));
    $('spacing-airPower').setAttribute('aria-pressed', String(pattern === 'airPower'));
    $('spacing-fastfall').setAttribute('aria-pressed', String(pattern === 'fastfall'));
    $('spacing-apex-pause').hidden = pattern !== 'fastfall';
    $('spacing-apex-pause').setAttribute('aria-pressed', String(!!practice.pauseAtApex));
    $('spacing-sweet').setAttribute('aria-pressed', String(isSweetPractice(practice)));
    $('spacing-aligned').hidden = !isSweetPractice(practice);
    $('spacing-aligned').setAttribute('aria-pressed', String(pattern === 'sweetAligned'));
    $('spacing-flick').hidden = pattern !== 'landing';
    $('spacing-flick').setAttribute('aria-pressed', String(practice.flickJump ?? settings.flickJump1));
    $('spacing-cancel').setAttribute('aria-pressed', String(pattern === 'cancel'));
    for (const id of ['footstool','footstoolTech']) $('spacing-' + id).setAttribute('aria-pressed', String(pattern === id));
    $('spacing-reverse').setAttribute('aria-pressed', String(pattern === 'reverse'));
    $('spacing-wavebounce').setAttribute('aria-pressed', String(pattern === 'wavebounce'));
    $('spacing-guard').hidden = pattern !== 'wavebounce';
    $('spacing-guard').setAttribute('aria-pressed', String(!!practice.guard));
    $('spacing-slow').setAttribute('aria-pressed', String(practice.slow));
    $('spacing-status').dataset.result = 'ready';
    $('spacing-status').textContent = isFootstoolPractice(practice) ? (pattern === 'footstool' ? 'Footstool rescue' : 'Tech a footstool') :
      pattern === 'cancel' ? 'Down + Attack' : isReversalPractice(practice) ? (pattern === 'reverse' ? 'Rival behind' : 'Rival ahead') :
      pattern === 'landing' ? 'Hop or Jump · hold ' + run : approach ? 'Jump past the shield' : 'Jump away from the shield';
    message = isFootstoolPractice(practice) ? (pattern === 'footstool' ?
      'Your jumps are spent. Tap Attack to fall, then press Jump at the mint marks over the rival’s head. Hold Jump and steer ' + run + ' to the ledge.' :
      'Tap Attack to start. The rival will jump off your head. Tap Shield before you hit the floor to tech, or add a direction for a tech roll.') :
      pattern === 'cancel' ? 'Press Down + Attack. Try holding Shield only after touchdown. On the retry, start holding it as the chalk turns mint.' :
      isReversalPractice(practice) ? reversalTip(world, practice) : pattern === 'landing' ? 'Tap Jump ('+keyFor(0,'jump')+' or '+padFor(0,'jump')+') for a short hop. Hold it for a full jump. Move '+run+' and attack at the green stripe for a clean hit or the gold fork for a late hit.' : 'Running ' + run + '. ' + (approach
      ? 'Press ' + back + ' and Jump together to turn. Steer ' + run + ' and tap Attack during takeoff.'
      : 'Keep drifting ' + run + '. Tap Jump and aim your back air ' + back + ' with ' + key + ', the right stick, or a flick from Smash.');
    if (pattern === 'landing' && (practice.flickJump ?? settings.flickJump1)) message = flickJumpTip;
    if (pattern === 'airPower') {
      $('spacing-status').textContent = 'Tap or hold Jump';
      message = 'Tap Jump for a short hop or hold it for a full jump. Keep the stick centered. Tap Attack as your paws come down to the chalk beside the rival’s ears.';
    }
    if (pattern === 'fastfall') {
      $('spacing-status').textContent = moves[player.kit.air.neutral].label + ' · tap Attack';
      message = 'You’re rising into Pip’s shield. Tap Attack with no direction. At the apex, hold Shield for an ordinary fall or tap Down and hold Shield to land sooner.';
    }
    if (isSweetPractice(practice)) {
      const move = moves[practice.moveId], aim = practice.side === 'up' ? 'Up' : run;
      $('spacing-status').textContent = move.label + ' · ' + aim + ' + Attack';
      message = 'Aim ' + aim + ' and tap Attack. The gold box marks ' + move.sweetSpot.label.toLowerCase() +
        '. Catch the rival’s mint center in it for the sweet spot.';
    }
    return message;
  }
  function wavePanel(world){
    const d = world.wavePractice;
    $('wave-back').setAttribute('aria-pressed', String(d.pattern === 'back'));
    $('wave-platform').setAttribute('aria-pressed', String(d.pattern === 'platform'));
    $('wave-slow').setAttribute('aria-pressed', String(d.slow));
    waveFeedback(world);
    return $('wave-tip').textContent;
  }
  function freshnessPanel(world){
    const lab = world.freshnessPractice;
    const rageTest = lab.rageDamage != null;
    $('freshness-ko').hidden = $('freshness-guard').hidden = $('freshness-clear').hidden =
      $('freshness-history').hidden = rageTest || !!lab.drive;
    $('freshness-rage').hidden = !!lab.drive;
    $('freshness-drive').setAttribute('aria-pressed', String(!!lab.drive));
    $('freshness-edge').hidden = $('freshness-fight').hidden = !lab.drive;
    $('freshness-edge').textContent = lab.drive?.edge ? 'Move to center' : 'Move to ledge';
    $('freshness-percent').hidden = !rageTest && !lab.drive;
    $('freshness-percent').textContent = 'Set yourself to ' + (lab.rageDamage ? 0 : 150) + '%';
    $('freshness-rage').setAttribute('aria-pressed', String(rageTest));
    $('freshness-ko').setAttribute('aria-pressed', String(lab.koTest && !rageTest));
    $('freshness-guard').setAttribute('aria-pressed', String(lab.guard));
    return lab.drive ? 'Tap Smash for ' + smashes[world.dogs[0].kit.smashes.side].label +
      '. Hold and release to charge. Try the same swing from the ledge or against a hurt rival.' :
      rageTest ? 'Fully charge Up + Smash and release. Switch your own damage and repeat. The mint trail follows the last launch.' :
      lab.koTest ? 'Fully charge Up + Smash, release, then choose Return to marks. The mint trail shows your previous launch.' :
      'Land a hit, choose Return to marks, and repeat. Mix in other moves to restore its power.';
  }
  function launchPanel(world,pattern,result){
    if(pattern==='survival' || pattern==='lastStock'){
      survivalFeedback(world,'survivalReady',{});
      return $('recovery-tip').textContent;
    }
    if(pattern==='spikeFloor' || pattern==='spikeEdge'){
      meteorFeedback(world,'meteorReady',{});
      return $('recovery-tip').textContent;
    }
    result.dataset.result='ready';
    result.textContent='Tap Attack to begin';
    switch(pattern){
      case 'stockReturn': return 'Tap Down when the lift lights up. The rival will grab at your landing. Retry and stay aboard to compare.';
      case 'stockCatch': return 'The rival will drop in front of you. Try an early grab, then retry and time it as the last mail tag goes out.';
      case 'readTech': return 'Tap Attack to cue the fall. Chase the roll or cover the landing spot, then hit or grab as protection ends. Change Response to rehearse one option.';
      case 'bait': case 'baitBack': return 'Tap Attack to start. Try waiting beside the rival, then retry and block their get-up attack. Tap Grab at the shield spark.';
      case 'attack': return 'Tap Attack to start the fall. As the rival lands, tap neutral Attack. You can jab twice, then tap Down + Smash.';
      case 'defend': return 'Tap Attack to start the fall. Tap Shield just before you land. If you miss, try rolling away or sweeping as the second jab settles.';
      case 'breakaway':
        result.textContent=world.launchPractice.late?'Delayed Flying Kick':'Rising Flying Kick';
        return 'You’re Clover. Tap Attack to take Chin Flick. Watch for the mint dodge mark and gold aerial mark as you slow down.';
      case 'juggle':
        result.textContent='Escape the juggle · tap Attack';
        return 'Brisket will up throw you on Picnic at 80%. Tap Attack to start. Stay neutral once, then retry and flick toward the mint arrow.';
      default:
        result.textContent='Up throw incoming';
        return 'Start at 90%. Hold left or right as the throw hits to bend your launch. Tap Shield just before landing.';
    }
  }
  function frameState(world,f) {
    const frames = seconds => Math.ceil(seconds * 60 - 1e-8);
    if (world.hitStop > 0 || f.impactLag > 0) return 'Hitstop ' + frames((world.hitStop + world.finalHitHold) || f.impactLag) + 'f';
    if (f.stockLift) return 'Respawn platform';
    if (f.grip) return 'Grapple';
    if (f.ledge) return 'Hanging';
    if (f.shieldBreak) return f.shieldBreak.phase === 'pop' ? 'Shield break · airborne' : 'Dizzy · ' + frames(f.stun) + 'f';
    if (f.stun > 0) {
      const options=[];
      if (world.canEscapeHitstun(f,false)) options.push('Shield');
      if (world.canEscapeHitstun(f,true)) options.push('Attack');
      return 'Hitstun ' + frames(f.stun) + 'f' + (options.length ? ' · ' + options.join(' or ') : '');
    }
    if (f.shieldStun > 0) return 'Shieldstun ' + frames(f.shieldStun) + 'f';
    if (f.landingLag > 1e-8) return 'Landing recovery ' + frames(f.landingLag) + 'f';
    if (f.jumpSquat) return 'Jump squat ' + Math.round(f.jumpSquat.time * 60) + '/3' +
      (f.jumpSquat.aerial?.fromWindup ? ' · canceled ' + moves[f.jumpSquat.aerial.fromWindup].label : '');
    const dodge = f.airDodge || f.floorAction;
    if (dodge?.wear !== undefined) {
      const label = f.airDodge ? 'Air dodge' : dodge.type === 'spotDodge' ? 'Spot-dodge' : 'Roll';
      const safe = dodge.time + 1e-8 >= dodge.safeFrom && dodge.time < dodge.safeUntil - 1e-8;
      return label + (dodge.wear ? ' · worn ' + dodge.wear : ' · fresh') +
        (safe ? ' · protected' : ' · vulnerable') + ' · ' + frames(dodge.duration - dodge.time) + 'f left';
    }
    if (f.floorAction) return 'Floor action · ' + frames(f.floorAction.duration - f.floorAction.time) + 'f';
    if (f.clashRecoil) return 'Clash recoil';
    if (f.attack) return f.lastMove + (f.attack.fromWindup ? ' · from ' + moves[f.attack.fromWindup].label :
      f.attack.fromJumpSquat ? ' · jump cancel' : '') + ' · frame ' + Math.round(f.attack.time * 60);
    if (f.smashCharge) return 'Charging ' + smashes[f.smashCharge.moveId].label + (f.smashCharge.fromJumpSquat ? ' · jump cancel' : '');
    if (f.shield) return 'Shield up';
    if (f.shieldDrop > 0) return 'Lowering shield';
    return f.ground < 0 ? (f.vy < 0 ? 'Rising' : 'Falling') : 'Grounded';
  }
  function panel(kind,world,pattern,practiceSide,{keyFor,padFor,settings,flickJumpTip,footworkPatterns,practiceFight}) {
    const player=world.dogs[0],result=$('launch-status');
    if (kind==='wave') return wavePanel(world);
    if (kind==='freshness') return freshnessPanel(world);
    if (kind==='spacing') return spacingPanel(world,pattern,player,keyFor,padFor,settings,flickJumpTip);
    if (kind==='climb') return climbPanel(world,pattern,practiceSide);
    if (kind==='platform') return platformPanel(world,pattern,player);
    if (kind==='escape') return escapePanel(world,pattern);
    if (kind==='edge') return edgePanel(world,pattern,player,keyFor);
    if (kind==='footwork') return footworkPanel(world,pattern,player,keyFor,footworkPatterns);
    if (kind==='wall') return wallPanel(world,pattern,player);
    if (kind==='trump') return trumpPanel(world,pattern,practiceSide);
    if (kind==='roll') return rollPanel(world,pattern,practiceSide,practiceFight);
    if (kind==='air') return airPanel(world,pattern,practiceSide);
    if (kind==='shield') return shieldPanel(world,pattern,player);
    if (kind==='launch') return launchPanel(world,pattern,result);
    if (kind==='turn') return turnPanel(world);
  }
  function resetDrill(world,kind,pattern,direction,study,practiceSide,fromHang) {
    const launch = kind === 'launch';
    const breakaway = launch && pattern === 'breakaway';
    const juggle = launch && pattern === 'juggle';
    const baitSweep = launch && (pattern === 'bait' || pattern === 'baitBack');
    const readTech=launch && pattern==='readTech';
    const chase = launch && (pattern === 'attack' || pattern === 'defend' || baitSweep || readTech);
    const stock = launch && (pattern === 'stockReturn' || pattern === 'stockCatch');
    const survival = launch && (pattern === 'survival' || pattern === 'lastStock');
    const meteor = launch && (pattern === 'spikeFloor' || pattern === 'spikeEdge');
    if (chase) world.resetChasePractice(pattern, direction ?? world.chasePractice?.dir ?? 1, world.chasePractice?.slow ?? true,readTech?study:undefined);
    else if (meteor) world.resetMeteorPractice(pattern, direction ?? world.meteorPractice?.dir ?? 1,
      world.meteorPractice?.slow ?? true, study === 'impact' ? 185 : world.meteorPractice?.baseline ?? 100);
    else if (stock) world.resetStockPractice(pattern, direction ?? world.stockPractice?.dir ?? 1, world.stockPractice?.slow ?? true);
    else if (survival) world.resetSurvivalPractice(direction ?? world.survivalPractice?.dir ?? 1, world.survivalPractice?.slow ?? true,
      world.survivalPractice?.baseline, study, pattern);
    else if (juggle || breakaway) world.resetLaunchPractice(pattern, direction ?? world.launchPractice?.dir ?? 1,
      world.launchPractice?.slow ?? true, breakaway ? !!world.launchPractice?.late : !!world.launchPractice?.chase);
    else if (launch) world.resetLaunchPractice();
    else if (kind === 'wave') world.resetWavePractice(pattern, direction ?? world.wavePractice?.dir ?? 1, world.wavePractice?.slow ?? true);
    else if (kind === 'edge') world.resetEdgePractice(pattern, direction ?? world.edgePractice?.dir ?? 1, world.edgePractice?.slow ?? true);
    else if (kind === 'freshness') {
      const lab = world.freshnessPractice;
      if (pattern === 'drive' && lab?.drive) world.resetFreshnessPractice();
      else if (pattern === 'drive' || (lab?.drive && ['repeat','edge','percent'].includes(pattern))) {
        const edge = lab?.drive?.edge ?? false;
        const damage = lab?.drive ? lab.baseline : 0;
        world.resetDrivePractice(pattern === 'edge' ? !edge : edge, pattern === 'percent' ? (damage ? 0 : 60) : damage);
      } else if (pattern === 'rage' || (lab?.rageDamage != null && pattern !== 'ko')) {
        if (pattern === 'rage' && lab?.rageDamage != null) world.resetFreshnessPractice();
        else {
          const ownDamage = pattern === 'percent' ? (lab.rageDamage ? 0 : 150) : lab?.rageDamage ?? 0;
          world.resetFreshnessPractice(true, false, true, undefined, ownDamage);
        }
      } else world.resetFreshnessPractice(pattern === 'repeat' || pattern === 'guard',
        pattern === 'guard' ? !lab.guard : pattern === 'ko' ? false : lab?.guard ?? false,
        pattern === 'ko' ? !lab?.koTest : lab?.koTest ?? false);
    }
    else if (kind === 'footwork') {
      world.resetFootworkPractice(pattern,pattern==='bait'?1:direction ?? world.footworkPractice?.dir ?? 1,
        world.footworkPractice?.pattern!=='bait'?world.footworkPractice?.slow ?? true:true, pattern==='brace' && (study ?? world.footworkPractice?.worn ?? false),
        pattern==='power' ? study ?? (world.footworkPractice?.pattern==='power' ? world.footworkPractice.exchange || 'reach' : 'smash') : undefined);
    }
    else if (kind === 'spacing') {
      world.resetSpacingPractice(pattern, direction ?? world.spacingPractice?.dir ?? 1,
        world.spacingPractice?.slow ?? true, world.spacingPractice?.pattern === 'wavebounce' ? world.spacingPractice.guard : true);
    }
    else if (kind === 'escape') world.resetEscapePractice(pattern, world.escapePractice?.slow ?? true, world.escapePractice?.baseline);
    else if (kind === 'platform') world.resetPlatformPractice(pattern, world.platformPractice?.slow ?? true);
    else if (kind === 'wall') world.resetWallPractice(pattern, direction === 'impact' ? '' : direction, direction === 'impact');
    else if (kind === 'shield') world.resetShieldPractice(pattern, direction ?? world.shieldPractice?.worn ?? true, study?.choice, study?.dir);
    else if (kind === 'air') world.resetAirPractice(pattern, practiceSide,
      pattern === 'lastDodge' && (direction ?? world.airPractice?.wide ?? false),
      study ?? (world.airPractice?.pattern === pattern ? world.dogs[0].kind : undefined));
    else if (kind === 'roll') world.resetLedgeRollPractice(pattern, practiceSide);
    else if (kind === 'climb') world.resetClimbPractice(pattern, practiceSide, world.climbPractice?.slow ?? true);
    else if (kind === 'trump') world.resetLedgeTrumpPractice(pattern, practiceSide);
    else if (kind === 'turn') world.resetTraining(false, fromHang);
  }
  function frameReadout(world,mode,count,miss,hasMoment){
    const status=$('frame-status');
    if(mode==='reach'){
      status.textContent='Try a jab, tilt, smash or aerial. A swing out of reach freezes the fight.';
      return;
    }
    if(miss){
      status.textContent=miss.caption;
      $('reach-again').textContent=hasMoment?'Retry moment':'Resume play';
      return;
    }
    const slot = world.trainingPlayerSlot, player = world.dogs[slot], rival = world.dogs[1-slot];
    const heldAerial = world.heldAerials && player.command?.type === 'attack' && player.prev[player.command.button || 'attack'];
    const queued = player.heldRecoveryJump ? (heldAerial ? ' · Jump + Attack held' : ' · Jump held') :
      player.jumpBuffer > 1e-8 && !player.jumpSquat ? ' · Jump buffered' : '';
    status.textContent = 'Frame +' + count + '\n' + player.stats.name + ' · ' + frameState(world,player) + queued +
      '\n' + rival.stats.name + ' · ' + frameState(world,rival);
  }
  const launchPatterns={
    'launch-throw':'strike','launch-juggle':'juggle','launch-breakaway':'breakaway','launch-lock':'attack',
    'launch-read':'readTech','launch-escape':'defend','launch-floor-spike':'spikeFloor','launch-edge-spike':'spikeEdge',
    'launch-stock-return':'stockReturn','launch-survival':'survival','launch-last-stock':'lastStock','launch-stock-catch':'stockCatch',
  };
  function choosePattern(id,world,drill){
    if(id.startsWith('wall-')){
      const w=world.wallPractice,kind=id.slice(5);
      let pattern=kind,side=w.side;
      if(kind==='guide'){w.guided=!w.guided;pattern='spring';}
      if(kind==='impact' && w.heavy)pattern='';
      if(kind==='side' || kind==='retry'){
        pattern=w.spring?'spring':w.ceiling?'ceiling':w.heavy?'impact':w.runner;
        if(kind==='side')side=side==='left'?'right':'left';
      }
      return drill('wall',false,side,pattern);
    }
    const fixed=launchPatterns[id];
    if(fixed)return drill('launch',false,fixed);
    const launch=world.launchPractice,chase=world.chasePractice;
    const current=world.survivalPractice || world.meteorPractice || world.stockPractice || chase || launch;
    switch(id){
      case 'breakaway-late':
        launch.late=!launch.late;
        return drill('launch',false,'breakaway');
      case 'breakaway-pause':
        launch.pauseAtWindow=!launch.pauseAtWindow;
        if(!launch.pauseAtWindow)launch.paused=false;
        $(id).setAttribute('aria-pressed',String(launch.pauseAtWindow));
        return $('game').focus({preventScroll:true});
      case 'juggle-chase':
        launch.chase=!launch.chase;
        return drill('launch',false,'juggle');
      case 'launch-response':{
        const options=Object.keys(techResponses);
        return drill('launch',false,'readTech',chase.dir,options[(options.indexOf(chase.response)+1)%options.length]);
      }
      case 'launch-bait':return drill('launch',false,chase?.role==='baitBack'?'baitBack':'bait');
      case 'launch-behind':return drill('launch',false,chase.role==='bait'?'baitBack':'bait');
      case 'launch-study':return drill('launch',false,current.pattern,current.dir,!current.study);
      case 'launch-side':return drill('launch',false,current.pattern || current.role,-current.dir);
      case 'launch-slow':
        current.slow=!current.slow;
        $(id).setAttribute('aria-pressed',String(current.slow));
        return $('game').focus({preventScroll:true});
    }
  }
  function installTrainingTaps(){
    // Chromium can omit click on a training button after two thumbs release the fight controls.
    const trainingTools=window.document?.getElementById?.('training-tools');
    if(!trainingTools)return;
    let trainingPress = null, handledTrainingTap = false;
    document.addEventListener('pointerdown', () => { handledTrainingTap = false; }, true);
    trainingTools.addEventListener('pointerdown', e => {
      const button = e.target.closest('button');
      trainingPress = button && !button.disabled && e.pointerType === 'touch'
        ? { button, id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    });
    trainingTools.addEventListener('pointercancel', () => { trainingPress = null; });
    trainingTools.addEventListener('pointerup', e => {
      const press = trainingPress;
      trainingPress = null;
      if (!press || press.id !== e.pointerId || press.button.disabled ||
          Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8 ||
          document.elementFromPoint(e.clientX, e.clientY)?.closest('button') !== press.button) return;
      handledTrainingTap = true;
      press.button.click();
    });
    // A toolbar reflow can send the native click from this tap to a different button.
    document.addEventListener('click', e => {
      if (e.detail > 0 && handledTrainingTap) {
        handledTrainingTap = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);
  }
  installTrainingTaps();
  window.PracticeFeedback={resetDamage,choosePattern,frameReadout,panel,resetDrill,frameState,launchControls,turnPanel,wavePanel,freshnessPanel,firstReach,launchPanel,armReach,setReachOpening,sampleReach,finishedMiss,drawMiss,movementReadout,updateFreshnessReadout,airPanel,trumpPanel,rollPanel,spacingPanel,wallPanel,platformPanel,climbPanel,footworkPanel,edgePanel,shieldPanel,escapePanel,event,techResponses,reversalTip,ledgeTrapCounterTip,crouchCounterPrompt,escapeFeedback,survivalFeedback,meteorFeedback,waveFeedback};
})();
