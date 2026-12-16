(() => {
  'use strict';
  const {fighters,kits,specials,smashes,moves,grabs,pummels,throws,timeMove}=window.DogFight;
  Object.assign(fighters,{
    fern:{...fighters.pip,base:'pip',name:'Fern',breed:'Whippet',style:'Whiff punisher',color:'#a9dc94',
      strength:'Fern can backstep just outside a punch.',move:'Needle Run',tip:'Step back with Neutral Special. When the punch misses, lunge with Side Special.',speed:422,jump:702,weight:.80},
    otis:{...fighters.brisket,base:'brisket',name:'Otis',breed:'Old English sheepdog',style:'Crowd control',color:'#e6b1ba',
      strength:'The floor shakes on both sides of Otis.',move:'Floor Shaker',tip:'Use Down Special just before the other dog lands. The shockwave takes a moment.',speed:255,jump:619,weight:1.32}
  });
  // New attacks use the same frame-based hit and shield resolution as the original cast.
  kits.fern={...kits.pip,specials:{...kits.pip.specials},tilts:{...kits.pip.tilts}};
  kits.otis={...kits.brisket,specials:{...kits.brisket.specials},tilts:{...kits.brisket.tilts}};
  // A missed heel leaves Fern open on her back. Otis trades a slower
  // get-up for one low, two-sided hit. Late boxes share the first hit ledger.
  Object.assign(kits.fern,{
    defense:{rollDistance:144,roll:[25,2,11],spot:[19,2,9]},
    airDodge:{...kits.pip.airDodge,distance:138,directional:[35,3,13,12]},
    ledgeRoll:{...kits.pip.ledgeRoll,label:'Running Start',distance:120},
    wallKick:{rise:676,push:283,frames:5},floorAttack:'fernBackstretch'
  });
  Object.assign(kits.otis,{
    defense:{rollDistance:108,roll:[31,4,15],spot:[24,3,14]},
    airDodge:{...kits.brisket.airDodge,distance:104,neutral:[31,4,16,8]},
    ledgeRoll:{...kits.brisket.ledgeRoll,label:'Short Haul',distance:99},
    floorAttack:'otisDoubleStamp'
  });
  moves.fernBackstretch=strike('Backstretch',[8,3,19],[33,-19,32,15],5,138,2.3,24,{
    floorAttack:true,hint:'Kick ahead on frame 8. The heel reaches farther behind Fern on frame 13 and hits harder.',
    late:{start:13/60,active:3/60,box:[-39,-17,36,15],rear:true,dmg:7,base:163,growth:2.7,angle:25}
  });
  moves.otisDoubleStamp=strike('Double Stamp',[12,4,23],[0,-16,69,15],8,175,2.8,46,{
    floorAttack:true,around:true,hint:'Otis plants both paws on frame 12. The low hit covers both sides. A jump clears it.'
  });
  timeMove(moves.fernBackstretch);timeMove(moves.otisDoubleStamp);
  function grapple(dog,id,dash,pivot,pummel,forward,back,up,down){
    Object.assign(kits[dog],{grab:id,dashGrab:dash,pivotGrab:pivot,pummel,throws:{forward,back,up,down}});
    for(const key of [id,dash,pivot,pummel,forward,back,up,down])timeMove(grabs[key] || pummels[key] || throws[key]);
  }
  const hook={grip:[31,-44],hold:.96,reel:4/60};
  const scoop={grip:[32,-53],hold:1.29,reel:7/60};
  Object.assign(grabs,{
    fernCuff:{...hook,label:'Cuff Catch',frames:[4,3,13],box:[38,-37,20,19]},
    fernPass:{...hook,label:'Passing Lane',frames:[5,4,20],box:[41,-34,23,21],reel:9/60,pass:true,carry:1.17,brake:980},
    fernHitch:{...hook,label:'Hitch Step',frames:[3,3,16],box:[43,-34,23,19],carry:.16,brake:2900},
    otisScoop:{...scoop,label:'Low Scoop',frames:[6,5,21],box:[30,-34,25,28]},
    otisPlow:{...scoop,label:'Snowplow',frames:[10,8,26],box:[38,-32,34,30],carry:1.32,brake:560},
    otisHinge:{...scoop,label:'Gate Latch',frames:[6,7,22],box:[42,-42,34,34],carry:.44,brake:1600}
  });
  pummels.fernKnee={label:'Quick Knee',frames:[3,2,7],dmg:1.5,recoil:[5,-9],hitPause:1};
  pummels.otisBump={label:'Shoulder Bump',frames:[8,3,12],dmg:3.5,recoil:[9,-5],hitPause:3};
  const toss=(label,frames,via,release,dmg,base,growth,angle,extra)=>({label,frames,via,release,dmg,base,growth,angle,...extra});
  Object.assign(throws,{
    fernChase:toss('Chase Toss',[4,2,8],[21,-54],[47,-42],5,163,2.7,32,{stun:.26}),
    fernRelay:toss('Baton Pass',[8,3,16],[-2,-82],[-54,-46],9,241,4.35,25),
    fernSkip:toss('Skip Up',[6,2,9],[35,-54],[26,-79],5,337,2.35,73,{jumpCancel:true,link:2,stun:.28}),
    fernCut:toss('Cut Behind',[7,2,13],[0,-63],[-42,-43],6,206,2.4,-38,{reverseLaunch:true,bounce:{lift:104,scale:.19,carry:1.15}}),
    otisShunt:toss('Shunt',[11,5,22],[22,-69],[74,-53],12,314,4.8,27,{hard:true}),
    otisUnload:toss('Unload',[14,5,24],[-8,-89],[-66,-62],13,332,4.9,48,{hard:true}),
    otisLoft:toss('Loft',[9,4,14],[8,-65],[0,-91],8,402,3.5,89),
    otisDrop:toss('Dead Weight',[13,4,18],[17,-84],[38,-53],11,307,3.2,-79,{bounce:{lift:196,scale:.36,carry:.27}})
  });
  grapple('fern','fernCuff','fernPass','fernHitch','fernKnee','fernChase','fernRelay','fernSkip','fernCut');
  grapple('otis','otisScoop','otisPlow','otisHinge','otisBump','otisShunt','otisUnload','otisLoft','otisDrop');
  kits.otis.shoulderCarry={lift:10/60,rest:[-6,-79],walk:129,air:86,hop:511};
  kits.fern.footwork={...kits.pip.footwork,reverseFrames:9,turnBrake:4000};
  kits.otis.footwork={...kits.brisket.footwork,reverseFrames:3,turnBrake:1290};
  kits.fern.recovery='Switchback rises diagonally. Face the stage, aim up and tap Special.';
  kits.otis.recovery='Boiler Lift rises almost straight up. Drift underneath the lip before using Up Special.';
  for(const [kind,base,id,pose,label,frames,box,dmg,angle] of [
    ['fern','pip','fernSlipstream','pipDiveKick','Slipstream',[4,3,13],[49,-42,30,15],7,26],
    ['otis','brisket','otisBroadside','brisketRam','Broadside',[11,6,18],[34,-38,44,29],13,58]
  ]){
    moves[id]={...moves[pose],label,frames,box,dmg,angle};
    timeMove(moves[id]);
    kits[kind].air={...kits[base].air,forward:id};
  }
  kits.fern.ledgeAttack='fernRailSweep';
  moves.fernRailSweep={label:'Rail Sweep',ledgeAttack:true,frames:[6,4,15],
    climb:[[3,-8,27],[6,7,6],[10,24,0]],box:[52,-16,33,12],
    dmg:6,base:144,growth:2.85,angle:19,sweetSpot:{label:'Boot tip',outer:true,box:[77,-16,10,11],bonus:2,launch:1.12,angle:16}};
  kits.otis.ledgeAttack='otisBellHoist';
  moves.otisBellHoist={label:'Bell Hoist',ledgeAttack:true,frames:[12,6,18],
    climb:[[5,-9,29],[10,3,14],[13,12,-6],[17,20,-9],[21,27,0]],box:[23,-62,26,41],
    dmg:11,base:208,growth:4,angle:79,hard:true};
  timeMove(moves.fernRailSweep);timeMove(moves.otisBellHoist);
  function strike(label,frames,box,dmg,base,growth,angle,extra={}){
    return {label,frames,box,dmg,base,growth,angle,...extra};
  }
  kits.fern.ground=['fernToeFlick','fernStrideKick'];
  moves.fernToeFlick=strike('Toe Flick',[3,3,9],[38,-25,30,20],3,106,1.35,62,{link:3,jumpCancel:true,lockFrames:23,stun:.27});
  moves.fernStrideKick=strike('Stride Kick',[4,4,15],[51,-35,33,21],7,196,3.9,27,{step:160});
  kits.otis.ground=['otisPawPat','otisCollarTug','otisYardGate'];
  moves.otisPawPat=strike('Paw Pat',[5,5,10],[34,-35,34,23],4,87,1.45,23,{link:4,lockFrames:30,stun:.25});
  moves.otisCollarTug=strike('Collar Tug',[5,4,13],[42,-39,33,25],3,71,.8,32,{link:4,pull:true,stun:.20,grabCancel:true});
  moves.otisYardGate=strike('Yard Gate',[7,5,20],[0,-35,77,28],10,195,3.8,42,{around:true,hard:true});
  for(const id of [...kits.fern.ground,...kits.otis.ground])timeMove(moves[id]);
  function smash(kind,side,id,move){
    timeMove(move);smashes[id]=move;kits[kind].smashes[side]=id;
  }
  kits.fern.smashes={};kits.otis.smashes={};
  smash('fern','side','fernPhotoFinish',strike('Photo Finish',[8,3,20],[53,-35,32,16],9,167,3.95,31,{
    sweetSpot:{label:'Lead heel',outer:true,box:[75,-35,12,12],bonus:4,launch:1.23,angle:22}
  }));
  smash('fern','up','fernHeelFlip',strike('Heel Flip',[6,4,18],[18,-76,32,33],12,189,4.55,82,{
    latePose:'fernHeelFlipBack',late:{start:10/60,active:4/60,box:[-23,-72,28,31],dmg:8,base:144,growth:3.2,angle:64,rear:true}
  }));
  smash('fern','down','fernSplitStance',strike('Split Stance',[6,4,17],[0,-15,66,13],9,161,4,24,{
    around:true,sweetSpot:{label:'Back heel',outer:true,box:[-55,-24,17,19],bonus:4,launch:1.22,angle:18}
  }));
  smash('otis','side','otisBufferStop',strike('Buffer Stop',[15,6,27],[38,-40,45,30],13,194,4.45,41,{
    hard:true,sweetSpot:{label:'Shoulder',box:[44,-41,14,20],bonus:5,launch:1.2,angle:34}
  }));
  smash('otis','up','otisBellTower',strike('Bell Tower',[10,4,31],[12,-49,53,27],4,93,1,88,{
    setupHit:true,pull:true,lift:135,stun:.32,secondPose:'otisBellTowerRing',
    second:{start:19/60,active:5/60,box:[0,-87,52,47],dmg:12,base:214,growth:4.85,angle:88,hard:true,around:true}
  }));
  smash('otis','down','otisCrossTies',strike('Cross Ties',[9,4,31],[52,-14,44,18],12,187,4.35,28,{
    secondPose:'otisCrossTiesRear',
    second:{start:20/60,active:5/60,box:[-57,-16,49,19],dmg:16,base:217,growth:4.9,angle:35,rear:true,hard:true}
  }));
  function aerial(kind,side,id,move,land,landingWindow){
    timeMove(move);
    moves[id]={...move,land,landingWindow};
    kits[kind].air[side]=id;
  }
  aerial('fern','neutral','fernSplitStep',strike('Split Step',[3,5,10],[0,-23,39,19],5,95,2.1,53,
    {stun:.29}),3,[2,11]);
  aerial('fern','back','fernAnchorLeg',strike('Anchor Leg',[6,4,14],[-48,-34,35,15],7,161,3.75,36,
    {sweetSpot:{label:'Heel tip',box:[-72,-34,12,10],bonus:3,launch:1.18,angle:23}}),6,[4,16]);
  aerial('fern','up','fernHurdleClear',strike('Hurdle Clear',[4,3,15],[7,-77,24,25],3,78,1.25,86,
    {setupHit:true,secondPose:'fernTrailHeel',second:{start:9/60,active:3/60,box:[-3,-93,25,28],dmg:6,base:154,growth:3.25,angle:80}}),5,[3,15]);
  aerial('fern','down','fernHookedHeel',strike('Hooked Heel',[5,5,14],[20,-3,25,23],6,107,2.05,63,
    {pull:true,stun:.29}),5,[3,15]);
  aerial('otis','neutral','otisGateSwing',strike('Gate Swing',[8,10,18],[0,-36,61,24],10,176,3.85,38,
    {late:{start:12/60,active:6/60,box:[0,-28,52,21],dmg:6,base:116,growth:2.7,angle:57}}),9,[5,23]);
  aerial('otis','back','otisCoalShove',strike('Coal Shove',[10,5,20],[-51,-37,44,24],14,226,4.75,31,
    {hard:true}),11,[6,24]);
  aerial('otis','up','otisBellClapper',strike('Bell Clapper',[8,6,18],[0,-88,41,36],10,184,3.85,83,
    {around:true,sweetSpot:{label:'Bell crown',box:[0,-114,18,12],bonus:3,launch:1.13,angle:90}}),8,[4,19]);
  aerial('otis','down','otisDropWeight',strike('Drop Weight',[11,8,20],[0,4,32,28],13,218,4.3,-78,
    {meteor:18,late:{start:14/60,active:5/60,box:[4,-3,40,20],dmg:8,base:155,growth:3.2,angle:36}}),13,[5,27]);
  moves.fernHurdle=strike('Hurdle Kick',[5,4,15],[36,-40,27,28],7,197,2.45,76,
    {dashAttack:true,carry:.91,brake:2170,jumpCancel:true,link:2});
  moves.otisHeelBrake=strike('Heel Brake',[8,3,27],[39,-37,32,27],4,89,1.3,30,{
    dashAttack:true,carry:1.12,brake:1920,setupHit:true,secondPose:'otisHeelStamp',
    second:{start:18/60,active:4/60,box:[0,-12,75,13],dmg:9,base:208,growth:3.75,angle:62,around:true}
  });
  for(const [kind,id] of [['fern','fernHurdle'],['otis','otisHeelBrake']]){
    timeMove(moves[id]);kits[kind].dashAttack=id;
  }
  moves.fernScissor=strike('Scissor Kick',[5,4,11],[13,-87,23,33],6,176,2.95,83,{
    sweetSpot:{label:'Heel tip',box:[14,-116,13,12],bonus:2,launch:1.12,angle:88}
  });
  moves.fernHook=strike('Heel Hook',[4,3,12],[48,-11,36,11],4,104,1.6,24,{pull:true,stun:.25});
  moves.otisBellSwing=strike('Bell Swing',[7,4,21],[-32,-75,30,32],5,132,2.2,78,{
    rear:true,secondPose:'otisBellSwingFront',
    second:{start:13/60,active:5/60,box:[37,-82,36,34],dmg:9,base:205,growth:3.9,angle:67}
  });
  moves.otisCinderSweep=strike('Cinder Sweep',[9,5,16],[49,-11,48,14],9,186,3.65,11,{lowLaunch:true});
  for(const [kind,up,down] of [['fern','fernScissor','fernHook'],['otis','otisBellSwing','otisCinderSweep']]){
    timeMove(moves[up]);timeMove(moves[down]);Object.assign(kits[kind].tilts,{up,down});
  }
  function signature(skin,side,...args){
    const id=skin+side;
    specials[id]=strike(...args);
    timeMove(specials[id]);
    kits[skin].specials[side]=id;
  }
  signature('fern','neutral','False Start',[7,4,10],[32,-36,26,19],6,96,2.8,30);
  signature('fern','side','Needle Run',[5,9,13],[45,-38,29,19],9,158,4.2,25);
  signature('fern','up','Switchback',[3,8,16],[14,-53,21,32],6,142,3.3,68);
  signature('fern','down','Heel Scythe',[7,5,12],[30,-15,39,17],8,140,3.5,62);
  signature('otis','neutral','Dinner Gong',[9,8,18],[12,-42,57,36],11,180,4.6,55,{around:true});
  signature('otis','side','Wool Bale',[10,12,16],[43,-35,44,30],13,198,4.5,38);
  signature('otis','up','Boiler Lift',[6,10,17],[0,-60,44,37],9,165,4.2,84,{around:true});
  signature('otis','down','Floor Shaker',[15,6,22],[0,-15,87,20],15,232,4.8,72,{around:true});
  for(const [skin,id,label,frames,box,damage,angle] of [
    ['fern','fernLance','Whistle Lance',[4,3,7],[47,-34,26,14],6,28],
    ['otis','otisRake','Wool Rake',[8,6,12],[30,-28,45,24],10,52]
  ]){
    moves[id]=strike(label,frames,box,damage,150,3.9,angle);
    timeMove(moves[id]);
    kits[skin].tilts.forward=id;
  }
})();
