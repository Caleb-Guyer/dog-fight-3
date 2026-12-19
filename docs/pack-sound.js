(() => {
  'use strict';
  function voice(context, output, level, start, end, length, delay = 0, type = 'triangle', volume = 0.085) {
    const now = context.currentTime + delay,
      oscillator = context.createOscillator(),
      gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(22, end), now + length);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * level), now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    oscillator.connect(gain);
    gain.connect(output);
    oscillator.onended=()=>{ oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(now);
    oscillator.stop(now + length + 0.014);
  }
  function cue(tone, name, detail = {}) {
    if(name==='clockBeat'){
      const pitch=detail.seconds===1?880:587;
      tone(pitch,pitch,.11,0,'triangle',.09);
      tone(pitch*2,pitch*2,.07,.004,'sine',.035);
      return;
    }
    if(name==='parcelLaunch'){tone(330,740,.18,0,'triangle',.09);tone(640,960,.12,.06,'sine',.06);return;}
    // The departure bell quotes the opening E, G, C from Gate’s Open.
    if (name==='go' || name==='ringBell' || name==='postmark') {
      const notes=name==='go'?[330,392,523]:name==='postmark'?[784,1047]:[[392,440,494,587,659,784][detail.count-1]];
      notes.forEach((pitch,i)=>{
        const at=i*.085;
        tone(pitch,pitch,.19,at,'sine',notes.length===1?.14:.095);
        tone(pitch*2.01,pitch*2,.13,at+.003,'triangle',.045);
      });
      return;
    }
    if (name === 'hit') {
      if (detail.armored) {
        tone(155, 92, .055, 0, 'triangle', .12);
        tone(750, 460, .04, .008, 'square', .033);
      } else if(detail.chargingSmash || detail.interruptedSmash){
        tone(670,110,.115,0,'triangle',.13);
        tone(175,82,.064,.034,'square',.03);
      } else if (detail.lock) {
        const note = detail.lock === 2 ? 285 : 206;
        tone(note, 78, 0.061, 0, 'triangle', 0.09);
        tone(note * 2, note, 0.032, 0.018, 'square', 0.031);
      } else if (detail.timing === 'late' && !detail.emphatic) {
        const pitch = { pip: 410, brisket: 155, noodle: 325, clover: 510, fern: 665, otis: 112 }[detail.owner.skin || detail.owner.kind];
        tone(pitch, pitch * 0.63, 0.045, 0, 'triangle', 0.09);
      } else if (detail.moveId === 'pipSpeedBag') {
        const pitch = detail.owner.attack?.flurryBeat % 2 ? 215 : 270;
        tone(pitch, 70, .044, 0, 'triangle', .09);
        tone(pitch * 2, pitch, .022, .003, 'square', .025);
      } else if (detail.moveId === 'pipBellKick') {
        tone(205, 56, .10, 0, 'triangle', .15);
        tone(880, 640, .09, .008, 'sine', .055);
      } else if (detail.emphatic) {
        tone(218, 56, 0.09, 0, 'sawtooth', 0.059);
        tone(105, 32, 0.19, 0.006, 'triangle', 0.17);
        tone(63, 32, 0.07, 0.05, 'sine', 0.09);
      } else if (detail.moveId && detail.owner.kind === 'noodle') {
        tone(330, 168, 0.06, 0, 'triangle', 0.09);
        tone(525, 335, 0.048, 0.019, 'square', 0.023);
      } else if (detail.moveId && detail.owner.kind === 'clover') {
        tone(590, 805, 0.045, 0, 'triangle', 0.09);
        tone(350, 260, 0.075, 0.012, 'sine', 0.08);
      } else if (detail.moveId && (detail.owner.skin || detail.owner.kind) === 'fern') {
        tone(680, 260, .037, 0, 'triangle', .104);
        tone(995, 740, .028, .009, 'square', .022);
      } else if (detail.moveId && (detail.owner.skin || detail.owner.kind) === 'otis') {
        tone(108, 49, .12, 0, 'triangle', .142);
        tone(305, 190, .071, .012, 'sine', .055);
      } else if (detail.moveId && detail.owner.kind === 'brisket') {
        tone(145, 54, 0.095, 0, 'triangle', 0.15);
        tone(255, 95, 0.04, 0, 'square', 0.027);
      } else {
        tone(detail.name === 'jab2' ? 620 : 425, 175, 0.034, 0, 'square', 0.036);
        tone(detail.name === 'jab2' ? 155 : 122, 54, 0.069, 0, 'triangle', 0.095);
      }
    } else if (name === 'parry') {
      tone(1280, 1640, 0.055, 0, 'square', 0.053);
      tone(760, 1260, 0.14, 0.035, 'triangle', 0.085);
    } else if (name === 'platformDrop' && detail.fromShield) {
      tone(690, 250, 0.065, 0, 'triangle', 0.05);
    } else if (name === 'ledgeTrump') {
      tone(490, 245, 0.075, 0, 'triangle', 0.06);
    } else if (name === 'ledgeRoll') {
      tone(215, 86, 0.085, 0, 'triangle', 0.045);
    } else if (name === 'ledgeStrain' || name === 'ledgeSlip') {
      const pitch = name === 'ledgeStrain' ? 440 : 210;
      tone(pitch, pitch / 2, .10, 0, 'triangle', .06);
    } else if (name === 'ledgeClimbPlant') {
      tone(142, 71, 0.046, 0, 'triangle', 0.035);
    } else if (name === 'shieldRoll' || name === 'spotDodge') {
      tone(name === 'shieldRoll' ? 195 : 315, 76, name === 'shieldRoll' ? 0.1 : 0.055, 0, 'triangle', 0.05);
    } else if (name === 'dodge') {
      if (detail.type === 'directionalAirDodge')
        tone(470, 155 - detail.dirY * 55, 0.12, 0, 'triangle', 0.065);
      else tone(260, 370, 0.07, 0, 'sine', 0.07);
    } else if (name === 'waveland') {
      tone(175, 64, 0.095, 0, 'triangle', 0.055);
    } else if (name === 'fastFall') {
      tone(610, 220, .055, 0, 'triangle', .045);
    } else if (name === 'landingCancel') {
      tone(540, 760, 0.055, 0, 'triangle', 0.055);
    } else if (name === 'wallKick') {
      tone(135, 64, .05, 0, 'triangle', .05);
      tone(({pip:590,fern:925,otis:235})[detail.f.skin || detail.f.kind] || 405, 790, .075, .029, 'square', .023);
    } else if (name === 'wallTech' || name === 'wallTechJump' || name === 'ceilingTech') {
      tone(630, 920, 0.052, 0, 'triangle', 0.075);
      if (name === 'wallTechJump') tone(870, 1440, 0.082, 0.04, 'square', 0.024);
    } else if (detail.hard && (name === 'wallBounce' || name === 'meteorBounce' || name === 'floorBounce' || name === 'ceilingBounce')) {
      tone(224, 48, 0.065, 0, 'square', 0.045);
      tone(107, 37, 0.14, 0.025, 'triangle', 0.12);
    } else if (name === 'wallBounce' || name === 'ceilingBounce' || name === 'ceilingBump') {
      tone(165, 56, 0.075, 0, 'triangle', 0.09);
    } else if (name === 'tech') {
      tone(560, 890, 0.055, 0, 'triangle', 0.075);
      tone(910, 1250, 0.07, 0.043, 'square', 0.026);
    } else if (name === 'knockdown') {
      tone(125, 41, 0.1, 0, 'triangle', 0.095);
      tone(110, 50, 0.045, 0.082, 'square', 0.025);
    } else if (name === 'grabCatch') {
      const pitch = { pip: 470, brisket: 130, noodle: 315, clover: 635,fern:710,otis:98 }[detail.f.skin || detail.f.kind];
      tone(pitch * 1.25, pitch, 0.052, 0, 'square', 0.035);
      tone(pitch, pitch * 0.8, 0.065, 0.01, 'triangle', 0.06);
      if (detail.grabStyle === 'dash') tone(pitch * 0.72, pitch, 0.043, 0.027, 'triangle', 0.045);
      if (detail.grabStyle === 'pivot') tone(pitch * 1.42, pitch * 0.9, 0.055, 0.033, 'triangle', 0.05);
    } else if (name === 'pummelHit') {
      const [start, end, wave] = {
        pip: [410, 230, 'square'],
        brisket: [145, 62, 'triangle'],
        noodle: [320, 540, 'triangle'],
        clover: [885, 610, 'sine'],fern:[650,335,'triangle'],otis:[112,48,'square']
      }[detail.f.skin || detail.f.kind];
      tone(start, end, 0.053, 0, wave, wave === 'square' ? 0.033 : 0.085);
      tone(end * 0.7, end * 0.45, 0.055, 0.009, 'triangle', 0.068);
    } else if (name === 'blastThreat') {
      if (detail.finalHit) {
        tone(106, 44, .18, 0, 'triangle', .14);
        tone(58, 36, .13, .13, 'triangle', .09);
      }
      tone(180, 290, 0.075, 0, 'triangle', 0.11);
      tone(310, 160, 0.1, 0.065, 'square', 0.035);
    } else if (name === 'stockReady') {
      tone(360, 445, 0.07, 0, 'triangle', 0.07);
      tone(560, 660, 0.08, 0.06, 'triangle', 0.07);
    } else if (name === 'stockLeave') {
      tone(310, 160, 0.09, 0, 'triangle', 0.055);
    } else if (name === 'stockOpen') {
      tone(720, 430, 0.08, 0, 'sine', 0.07);
    } else if (name === 'specialTurn') {
      const turned = detail.turn === 'turnaround';
      tone(turned ? 300 : 460, turned ? 390 : 235, 0.06, 0, 'triangle', 0.065);
    } else if (name === 'meteorBounce') {
      tone(143, 43, 0.12, 0, 'triangle', 0.15);
      tone(296, 130, 0.055, 0.012, 'square', 0.035);
    } else if (name === 'footstool' || name === 'pogoShield') {
      tone(165, 95, .06, 0, 'triangle', .08);
      tone(310, 620, .09, .025, 'triangle', .06);
    } else if (name === 'tumbleWiggle') {
      tone(460, 740, 0.065, 0, 'triangle', 0.045);
    } else if (name === 'meteorCancel') {
      tone(360, 680, 0.07, 0, 'triangle', 0.09);
      tone(690, 920, 0.045, 0.034, 'sine', 0.07);
    } else if (name === 'throwBounce') {
      const heavy = detail.moveId === 'brisketSitSlam';
      tone(heavy ? 109 : 430, heavy ? 45 : 650, 0.1, 0, 'triangle', heavy ? 0.14 : 0.065);
    } else if (name === 'discReflect') {
      tone(330, 650, .055, 0, 'triangle', .085);
      tone(640, 1150, .09, .04, 'sine', .09);
    } else if (name === 'attackClash') {
      const pitch = detail.projectile ? 1130 : 880;
      tone(pitch, pitch * 0.72, 0.055, 0, 'square', 0.035);
      tone(pitch * 1.51, pitch * 1.42, 0.09, 0.009, 'sine', 0.085);
      if (detail.winner !== null) tone(270, 105, 0.075, 0.025, 'triangle', 0.105);
    } else if (name === 'edgeCancel') {
      tone(620, 950, 0.055, 0, 'triangle', 0.055);
    } else if (name === 'footworkCue' && detail.beat) {
      const pitch = detail.beat === 3 ? 890 : 490;
      tone(pitch, pitch * 0.96, 0.047, 0, 'triangle', 0.085);
    } else if (name === 'grabEscape' || name === 'grabClash') {
      tone(475, 795, 0.055, 0, 'triangle', 0.065);
    } else if (name === 'smashReady') {
      tone(590, 740, 0.065, 0, 'triangle', 0.08);
      tone(880, 1100, 0.105, 0.048, 'triangle', 0.062);
    } else if (name === 'smashRelease') {
      const pitch = { pip: 400, brisket: 135, noodle: 325, clover: 540, fern: 675, otis: 106 }[detail.f.skin || detail.f.kind];
      tone(pitch, pitch * 0.52, 0.075, 0, 'triangle', 0.05 + detail.f.attack.power * 0.04);
    } else if (name === 'shieldPoke') {
      tone(1060, 580, 0.055, 0.018, 'triangle', 0.11);
    } else if (name === 'crouchCancel' && detail.planted) {
      tone(155, 83, 0.055, 0.012, 'triangle', 0.075);
    } else if (name === 'sweetSpot') {
      tone(1090, 1420, 0.065, 0, 'triangle', 0.065);
    } else if (name === 'recover' && detail.moveId === 'brisketCannon') {
      tone(95, 46, 0.12, 0, 'sawtooth', 0.048);
      tone(145, 410, 0.15, 0.018, 'triangle', 0.085);
    } else if (name === 'recover' && detail.moveId === 'noodleLasso') {
      tone(500, 175, 0.08, 0, 'triangle', 0.07);
      tone(185, 620, 0.09, 0.075, 'triangle', 0.043);
    } else if (name === 'recover' && detail.moveId === 'cloverSail') {
      tone(330, 545, 0.15, 0, 'sine', 0.09);
      tone(465, 695, 0.18, 0.035, 'triangle', 0.04);
    } else if (name === 'special' && detail.moveId === 'pipBark') {
      tone(375, 170, 0.055, 0.035, 'square', 0.03);
      tone(430, 145, 0.07, 0.17, 'square', 0.04);
    } else if(name==='plateBreak'){
      const note=440+detail.count*110;tone(note,note*1.5,.07);tone(note*2,note,.12,.045);
    } else if (name === 'counter' || name === 'catch' || name === 'skip') {
      tone(name === 'counter' ? 830 : 560, name === 'counter' ? 350 : 875, 0.07, 0, 'triangle', 0.065);
    } else if (name === 'jump' || name === 'recover')
      tone(name === 'jump' ? 260 : 330, name === 'jump' ? 430 : 720, 0.1, 0, 'triangle', 0.043);
    else if (name === 'ko') {
      if(detail.zone==='top'){
        tone(620,1460,.20,0,'triangle',.10);
        tone(1760,1760,.09,.22,'sine',.065);
      }else tone(690, 71, 0.38, 0, 'sawtooth', 0.056);
      tone(150, 39, 0.47, 0.02, 'sine', 0.13);
    } else if (name === 'block') {
      const weight = (detail.impactFrames || 2) - 2;
      tone(880 - weight * 76, 510 - weight * 62, 0.04 + weight * 0.008, 0, 'square', 0.025);
      tone(520 - weight * 65, 350 - weight * 48, 0.075 + weight * 0.012, 0.012, 'triangle', 0.06);
      if(detail.secondBeat)tone(415,220,.105,.014,'triangle',.065);
    } else if (name === 'break') {
      tone(910, 525, 0.044, 0, 'square', 0.025);
      tone(385, 85, 0.08, 0.022, 'triangle', 0.055);
    } else if (name === 'dizzyLand') {
      tone(110, 54, .07, 0, 'triangle', .05);
      tone(700, 615, .11, .035, 'sine', .035);
    } else if (name === 'swat') tone(580, 210, 0.12, 0, 'square', 0.034);
    else if(name==='ballDrop')tone(620,290,.09,0,'sine',.055);
    else if(name==='ballCatch'){
      tone(440,750,.08,0,'triangle',.05);
      if(detail.aerial)tone(880,1110,.09,.05,'sine',.05);
    }
    else if (name === 'land' && detail.speed > 420) tone(90, 45, 0.063, 0, 'triangle', 0.037);
    else if (name === 'tick') tone(390, 420, 0.11);
    else if (name === 'win')
      [392, 494, 587, 784].forEach((v, i) => tone(v, v * 1.02, 0.25, i * 0.11, 'triangle', 0.1));
    else if (name === 'menu') tone(420, 560, 0.065, 0, 'triangle', 0.055);
    else if (name === 'disc' || name === 'special') tone(260, 145, 0.095, 0, 'triangle', 0.037);
  }
  window.FightAudio = { voice, cue };
})();
