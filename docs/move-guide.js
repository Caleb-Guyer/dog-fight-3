(() => {
  'use strict';
  const descriptions = {
    fernHurdle:'Kick the rival upward. If it hits, jump right away and chase with a forward air. On a miss, you have to finish the kick.',
    otisHeelBrake:'Bump the rival with your shoulder, then stamp on both sides. The stamp stays low. A jumper can clear it.',
    fernPhotoFinish:'Plant the back paw and reach with the front heel. The tip sends a rival low and away. Up close the kick loses its bite.',
    fernHeelFlip:'Kick above and slightly in front of Fern. The heel passes behind her on the way down for a softer hit.',
    fernSplitStance:'Kick low on both sides at once. The back heel hits harder, so face away to catch a roll with it.',
    otisBufferStop:'Brace and drive the shoulder forward. The shoulder itself hits hardest. Give yourself time to wind up.',
    otisBellTower:'Scoop a rival off the floor, then lift both paws overhead. The second swing sends them straight up.',
    otisCrossTies:'Stamp ahead, then behind. The rear stamp travels farther and hits harder. A rival who jumps clears both.',
    fernSplitStep:'Tuck both knees and kick low on either side. Land beside the rival and tap Attack for a jab.',
    fernAnchorLeg:'Kick behind Fern. Space the heel tip to send a rival farther and flatter.',
    fernHurdleClear:'Two heels rise in succession. The trailing heel reaches higher and sends the rival upward.',
    fernHookedHeel:'Hook the rival below your front paw and pull them back toward your landing.',
    otisGateSwing:'Sweep both arms around Otis. The first swing clears space. The lingering hit pops the rival up.',
    otisCoalShove:'Turn a shoulder into the fighter behind you. Start early and leave room for the long recovery.',
    otisBellClapper:'Swing overhead. Hit with the crown at the top of the arc for a straight vertical launch.',
    otisDropWeight:'Stamp straight down as you drift. The opening stamp spikes an airborne rival at enough damage. The late hit sends them sideways.',
    fernSlipstream:'Catch a retreating rival with a fast, flat kick. Its short active window rewards an early read.',
    otisBroadside:'Start the shoulder swing before you reach a rival. It stays active across your landing approach.',
    fernneutral:'Tag the dog in front of you as you spring backward.',
    fernside:'Drive forward low to catch a missed swing.',
    fernRailSweep:'Swing a heel out along the roof. Catch the guard with the boot tip for a stronger, lower launch.',
    otisBellHoist:'Bring both paws up over the edge. The rising blow catches a guard dropping onto the roof.',
    fernup:'Burst diagonally up. Face the ledge to carry your momentum back onto the stage.',
    ferndown:'Sweep low in front of you. In the air, dive toward the floor.',
    fernScissor:'Kick a narrow column overhead. Catch a high jumper with the heel for a stronger vertical launch.',
    fernHook:'Catch an ankle at full stretch and pull the rival back toward jab range.',
    otisBellSwing:'Swing up behind you, then over the front shoulder. The second hit covers a different landing.',
    otisCinderSweep:'Sweep low from a planted stance. The shallow launch sends a rival outward toward the ledge.',
    fernLance:'Step into a fast, narrow thrust. Catch a landing from just outside jab range.',
    otisneutral:'Ring the gong to catch opponents on either side.',
    otisside:'Throw your weight into a rolling shoulder charge.',
    otisup:'Launch almost vertically. Move close to the edge before you lift off.',
    otisdown:'Plant your feet for a delayed shockwave on both sides. In the air, drop quickly.',
    otisRake:'Sweep your paw forward to lift a nearby opponent.',

    pipRailKick: 'Swing over the lip on one paw and kick low. Pip lands quickly enough to chase the rival inward.',
    brisketPorchBump: 'Haul up and drive your shoulder onto the stage. The shove hits hard, but a miss leaves you open.',
    noodleLatchWhip: 'Hang on with one paw and snap the lead across the edge. A distant rival gets pulled toward your landing spot.',
    cloverRimVault: 'Vault over the edge and scoop with the held disc. It sends a rival above you as you land farther in.',
    pipStampKick: 'Plant one foot and snap the other straight out. The quick recovery lets you chase the low launch.',
    pipChinFlick: 'Flick a paw under the chin. On contact, press Jump, Forward and Attack together to follow with Flying Kick.',
    pipDewclaw: 'Crouch and rake the rival’s ankles. At close range, release Down and tap Attack again for Quick Paw.',
    brisketGateCheck: 'Shove with the broad side of your forearm. The flat launch pushes rivals toward the edge.',
    brisketCrownLift: 'Drive the top of your head upward. It catches landings over either shoulder.',
    brisketDoorstop: 'Stamp one foot just ahead of you. It pops a grounded rival up in front of your paws.',
    noodleKnotPoke: 'Poke straight out with the lead. The line deals 5%, and the knot at the tip deals 7%.',
    noodleLoopLift: 'Send a narrow loop high above your head. It catches a falling rival and lifts them close.',
    noodleTailBroom: 'Sweep your tail along the floor. It pops a standing rival up and knocks an airborne rival downward just off the ledge.',
    cloverOneTwoPass: 'Tap once to check with your free paw for 2%, then flick the disc forward for another 4%.',
    cloverCanopyTap: 'Meet the rival with the flat of the disc overhead. The nearly straight-up launch keeps them above you.',
    cloverBackspin: 'Hook the rim low and flick it back toward you. Catch the rival close to send them behind you.',
    pipGrassSkid: 'Slide in heel-first for a quick, low kick. Pip recovers fast enough to chase.',
    brisketYardBuster: 'Lead with the shoulder. The first four frames of contact hit hardest, and a miss leaves Brisket open.',
    noodleLeadSweep: 'Plant your paws and sweep the lead along the ground. Catch a rival at the tip to pull them into paw range.',
    cloverRimRush: 'Skim the disc low, then scoop upward for a second hit. Jump as the rim pops the rival up to follow with an aerial.',
    pipSpin: 'A fast paw-wheel that catches rivals on either side.',
    pipDiveKick: 'The extended heel kicks the rival away. The trailing paw pops them up for Quick Paw on landing.',
    pipBackKick: 'A quick heel strike behind you with a low launch.',
    pipFlip: 'Catch the rival high over your forehead with the heel to launch almost straight up.',
    pipPogo: 'Kick down. Pip springs off a rival once per airtime. An intact shield gives a lower bounce. Steer across it or drift back. A parry stops the spring.',
    brisketCurl: 'Tuck into a broad body hit on both sides. The windup leaves time to dodge.',
    brisketRam: 'The leading shoulder launches hard. Clip them with the falling body to land close enough for Body Check.',
    brisketHip: 'Back into them at close range for a heavy hip check. Grazing them at full reach gives a softer bump.',
    brisketCrown: 'Lead with your forehead for a strong vertical launch.',
    brisketDrop: 'Hang briefly, then plunge. The landing can catch a rival beside you.',
    noodleCoil: 'Uncoil your tail in a wide sweep that reaches farther behind you.',
    noodleCast: 'The outward cast reaches farthest. The shorter returning loop draws the rival in for Ankle Tap.',
    noodleTail: 'Catch them at the very tip of the tail to send them skimming offstage.',
    noodleLoop: 'Hook a rival high above your head with the rope.',
    noodleHook: 'Reach below the platform and pull a rival upward toward you.',
    cloverOrbit: 'The disc circles twice. Stay close for both hits, or drift out after the first block to bait a counter.',
    cloverFore: 'The leading rim sends the rival outward. Brush them with the end of the sweep for a lift into Disc Tap.',
    cloverBack: 'The broad face of the disc sends the rival out. Scoop them on its upper rim to loft them for a chase.',
    cloverVolley: 'An upward disc swipe. Use it immediately after jumping out of Set Point.',
    cloverSkip: 'Slice downward and forward with the disc to spike an airborne rival.',
    pipBark: 'Two quick barks in front of Pip. The louder second bark can send an incoming disc back at its thrower.',
    pipPounce: 'Spring sideways. Two gold marks above your name mean you can pounce again. Tap Side + Special before you land.',
    pipHopper: 'Leap up, then tap Up + Special again for a second leap. Aim either hop left or right.',
    pipSlide: 'Slide under a rival and pop up at their feet. From the air, dive to the floor to start the slide.',
    brisketClinch: 'Scoop up a nearby rival and toss them overhead. Catches shielding or braced rivals.',
    brisketCharge: 'Commit to a long sideways shoulder charge. Brisket needs room to brake afterward.',
    brisketCannon: 'Hold Special to charge, then release to blast upward. A tap gives a shorter launch.',
    brisketBrace: 'Brace just before a strike. Brisket stops the hit and answers with a short counter. Grabs beat the stance.',
    noodleTug: 'Throw the rope straight ahead and yank a rival toward you. The knot at full extension adds 2% before freshness or staling.',
    noodleSling: 'Hook a rival and pull Noodle toward them. The cast reaches farther than a normal strike.',
    noodleLasso: 'Catch a solid ledge and reel Noodle to it. Without an edge in reach, Noodle hops and lashes overhead.',
    noodleTripLine: 'Drop a rope snare. It stays on the first platform it touches and trips one grounded rival. A new snare replaces the old one.',
    cloverRound: 'Throw a disc that curves home. It can hit once on the way out and once on the return.',
    cloverChase: 'Dash sideways. A nearby Round Trip disc ahead pulls the dash toward it, and Clover can catch it early.',
    cloverSail: 'Rise onto the disc. Hold Special and steer to glide, or let go to drop early.',
    cloverServe: 'Skim a low disc across the arena. It bounces twice off platform tops and disappears on contact with a rival.',
    pipBoltKick: 'Pip springs forward with both feet. The short windup lets you punish a missed attack.',
    pipScissors: 'One heel lifts a nearby rival into a second kick straight overhead.',
    pipDustDevil: 'Kick low in front, then sweep behind. Turn your back to the ledge for the stronger second kick.',
    brisketHaymaker: 'Release Smash to plant your feet. When the gold shoulder marks appear, one hit worth up to 8% deals damage without stopping the punch. Grabs still catch you.',
    brisketRoofRaiser: 'Drive upward with Brisket’s head and shoulders. The wide hit catches rivals on either side and launches them almost straight up.',
    brisketQuake: 'Slam both paws down. The shockwave spreads along the floor on both sides. Stand close for the biggest hit.',
    noodleLeadSnap: 'Crack the lead straight ahead. The knot at the far end hits much harder than the middle of the rope.',
    noodleBellPull: 'Catch a nearby rival in an upward loop, then snap the rope above Noodle’s head to launch them.',
    noodleSwitchback: 'Sweep the rope low on both sides and sling the rival across Noodle. A rival on your left flies right.',
    cloverLineDrive: 'Fire the disc straight ahead. A longer charge gives it more speed, range, and knockback.',
    cloverHaloLift: 'Lift the disc over Clover’s head. Catch a jumping rival with its top rim for a stronger launch.',
    cloverRimRattle: 'Spin the disc around your paws. The first pass catches low on either side so the second can knock the rival out.',
    fernCuff: 'Reach straight out at collar height. A narrow catch with just enough time for a knee.',
    fernPass: 'Run past a grounded rival and turn with the catch. Near a drop, Fern plants on this side instead.',
    fernHitch: 'Stop on a dime and catch a close pursuer. A longer reach can beat the turn.',
    fernKnee: 'Snap a knee up under the collar. Take one or two, then throw before they wriggle out.',
    fernChase: 'Send them skimming forward. Dash after the landing.',
    fernRelay: 'Pass them overhead and out behind you. Bring your back to the edge first.',
    fernSkip: 'Pop them up and a little forward. Jump out of the toss for an aerial.',
    fernCut: 'Bounce them behind you. Guess their landing wrong and they get the first swing.',
    otisScoop: 'Catch low with both paws. Tap Special to lift, walk or hop, then aim and tap Grab.',
    otisPlow: 'Slide through the approach with a low scoop. Leave room to stop on a miss.',
    otisHinge: 'Turn and close both paws on a pursuer. Otis keeps a little of his slide.',
    otisBump: 'Bump them with your shoulder. The windup gives them time to break loose.',
    otisShunt: 'Push them away low and hard. Make space near the edge.',
    otisUnload: 'Heave them up and back. A hefty throw when the open side is behind you.',
    otisLoft: 'Lift them straight up. Watch where they drift before starting an up smash.',
    otisDrop: 'Drive them into the deck at your feet. Wait for the bounce to catch their landing.',
    pipCollarTag: 'A quick paw to the collar. Stay close enough to touch noses.',
    brisketBearHug: 'Wrap both paws around a nearby rival. Tap Special to shoulder them, walk or hop, then aim and tap Grab to throw.',
    noodleLeadLoop: 'Cast the lead straight ahead. A distant catch takes longer to reel in.',
    cloverDiscHook: 'Slide forward with the disc and hook a rival over its rim.',
    pipTagDash: 'Keep your stride and dart a paw forward. Pip reaches first and recovers quickly on a miss.',
    pipHeelHook: 'Plant a heel and hook low behind you. The sharp stop is good for a close pursuer.',
    brisketFreightHug: 'Carry your weight forward into a two-paw scoop. Start the reach a few steps out.',
    brisketGateSwing: 'Swing both paws wide behind you. Brisket keeps sliding as the catch opens.',
    noodleRunningLoop: 'Cast the lead low from a moving start. The loop reaches well ahead of your paws.',
    noodleBackcast: 'Throw a long, narrow loop over your shoulder. Catch a pursuer while skidding away.',
    cloverScoopSlide: 'Slide the disc close to the floor and scoop the rival onto its rim.',
    cloverRimTurn: 'Plant one foot and sweep the disc upward behind you to catch a low jumper.',
    pipPawDrum: 'Keep one paw on the collar and drum with the other. A fast 1% tap.',
    brisketBearSqueeze: 'Lift and squeeze for 4%. The long windup gives the rival time to wriggle free.',
    noodleKnotTug: 'Give the loop a short tug. Each pull draws the rival toward you for 2%.',
    cloverRimTap: 'Flick the disc rim under the collar for 3%, then settle back into the hold.',
    pipKickoff: 'Plant one foot and boot the rival straight out of paw range.',
    pipSlipTurn: 'Duck under the collar and flick the rival low behind you.',
    pipPopFly: 'Pop the rival straight up. Jump as they leave your paws to chase with an aerial.',
    pipTumbleTrip: 'Sweep their feet for a short forward tumble. Dash after the landing.',
    brisketYardHeave: 'Wind up at the shoulder and heave the rival in a heavy forward arc.',
    brisketSuplex: 'Arch backward and sling the rival over your shoulder. Face inward at the edge.',
    brisketPress: 'Press the rival overhead, then send them almost straight up.',
    brisketSitSlam: 'Drive the rival into the floor for a high bounce. Over a gap they keep falling.',
    noodleSlingCast: 'Swing a wide loop and release at full lead length in front of you.',
    noodleReverseReel: 'Whip the lead across your back. Its low, long release reaches past the ledge.',
    noodleFlagpole: 'Hoist the rival to the top of the loop before sending them skyward.',
    noodleSlackSnap: 'Let the loop drop outward, then snap the rival inward to your feet for a follow-up.',
    cloverForehandPass: 'Flick the rival off the disc on a fast, flat line.',
    cloverBankPass: 'Roll the rival around the rim and send them high behind you.',
    cloverSetToss: 'Set the rival just ahead and above you. Jump on release and meet them with Sky Volley.',
    cloverSkipToss: 'Skim the rival off the rim. They skip once on the first platform they hit.',
  };
  const tiltInputs = {
    forward: 'Forward tilt · Side + Attack',
    up: 'Up tilt · Up + Attack',
    down: 'Down tilt · Down + Attack',
  };
  const airInputs = {
    neutral: 'Attack alone',
    forward: 'Forward + Attack',
    back: 'Back + Attack',
    up: 'Up + Attack',
    down: 'Down + Attack',
  };
  const smashInputs = { side: 'Side + Smash', up: 'Up + Smash', down: 'Down + Smash' };
  const throwInputs = {
    grab: 'Press Grab',
    dashGrab: 'Dash grab · Run + Grab',
    pivotGrab: 'Pivot grab · Reverse + Grab',
    pummel: 'Pummel · Tap Attack',
    forward: 'After catch · Forward',
    back: 'After catch · Back',
    up: 'After catch · Up',
    down: 'After catch · Down',
  };
  const airTips={
    pip:'Pip finishes his burst fastest. Save it for a late cut toward the ledge.',
    brisket:'Brisket travels the shortest distance and stays untouchable longest. Drift close before you commit.',
    noodle:'Noodle travels farthest. Start farther out when you want to catch the lip.',
    clover:'Clover has the quickest landing recovery. Aim down toward a platform to set up your next attack.',
    fern:'Drift back, then dodge past the guard. Fern travels almost as far as Noodle.',
    otis:'Use the dodge close to the edge. Leave room for Otis to drop before he can act again.',
  };
  const rollTips={
    pip:'Pip rolls just past a close guard. Tap Attack as he turns to jab first.',
    brisket:'Brisket takes longer to tuck his shoulder, then stays untouchable the longest.',
    noodle:'Noodle rolls farthest. A guard who waits at the end can grab him while he unwinds.',
    clover:'Clover pivots over her disc and lands farther in than Brisket, ready to turn sooner.',
    fern:'Fern rolls deep onto the stage. Look for a rival waiting at the end of the roll.',
    otis:'Otis stops near the edge. Face the drop and catch a guard who stepped past you.',
  };
  const strings={
    pip:'Tap Attack three times for Heel Kick. Tap once and hold the second Attack through Cross to start Speed Bag. Release for Bell Kick. For an aerial finish, press Jump, Forward and Attack together as Cross connects.',
    brisket:'Tap Attack for Body Check. As the shoulder connects, tap Attack for Bell Ringer or press Grab for Bear Hug. Once you catch the rival, tap a direction to throw.',
    noodle:'Tap Attack for Ankle Tap, then again for Reel In. After the pull connects, tap Attack for Whiplash or press Special for Tug Rope.',
    clover:'Tap Attack twice. When Set Point connects, press Jump, Up and Attack together for Sky Volley. Jump with Attack alone for both beats of Orbit.',
    fern:'Toe Flick pops the rival up. Tap Attack again for Stride Kick, or jump on contact and aim forward for Slipstream.',
    otis:'Paw Pat starts a three-hit string. Collar Tug draws the rival close. Tap Attack for Yard Gate on both sides, or tap Grab to choose a throw.',
  };
  const defenseGuide = {
    tumble: {
      label: 'Directional influence',
      input: 'Aim during the hit freeze',
      hint: 'Hold across the launch path to bend it during the freeze. Once hitstun ends, flick a fresh side to right your dog and regain air drift. You keep your jump and air dodge.',
    },
    techRoll: {
      label: 'Tech landing',
      input: 'Tap Shield just before landing',
      hint: 'Leave movement neutral to land in place, or hold left or right to roll through. The roll covers more ground and takes longer to finish.',
    },
    floorAttack: {
      input: 'After a knockdown · tap Attack',
    },
  };
  function guideMoveRow(move, input, direction, category, id) {
    return (
      '<li><canvas width="124" height="78" data-direction="' +
      direction +
      '" data-category="' +
      category +
      '" aria-hidden="true"></canvas><div><small>' +
      input +
      '</small><strong>' +
      move.label +
      '</strong><span>' +
      (descriptions[id] ?? move.hint) +
      (category === 'air' && move.late ? ' Clean ' + move.dmg + '%. Late ' + move.late.dmg +
        '% from frame ' + Math.round(move.late.start * 60) + '. A short hop deals 85% of these values.' : '') +
      (category === 'air' && move.meteor ? ' A strong spike rebounds off the floor. A falling rival can cancel from flight frame ' +
        (move.meteor + 1) + ' with a saved jump or Up Special.' : '') +
      (move.landingWindow ? ' Landing on frames ' + move.landingWindow[0] + '–' + (move.landingWindow[1] - 1) +
        ' takes ' + move.land + ' frames to recover. A timed Shield press cuts it to ' + Math.ceil(move.land / 2) +
        '. Elsewhere in the move it takes 2.' : '') +
      '</span>'+((category==='specials' || category==='tilts' || category==='air' && direction==='down')?
        '<button type="button" class="utility" '+(category==='specials'?'data-watch-special="'+direction+'" ':'')+
        'data-watch-move="'+(category==='specials'?direction:category==='tilts'?'tilt-'+direction:'down-air')+'" aria-label="Watch '+move.label+'">Watch move</button>':'')+
      (category==='ledge'?'<button type="button" class="utility" data-watch-move="ledge-attack">Practice from the ledge</button>':'')+
      (category==='smashes'?'<button type="button" class="utility" data-watch-move="smash-'+direction+'" aria-label="Compare '+move.label+' launches">Compare launches</button>':'')+
      (id==='noodleKnotPoke' || id==='noodleLeadSnap'?'<button type="button" class="utility" data-watch-move="'+(id==='noodleKnotPoke'?'knot-poke':'lead-snap')+'">Compare rope spacing</button>':'')+
      (category==='air'?'<button type="button" class="utility" data-watch-move="land-'+direction+'" aria-label="Compare '+move.label+' landings">Compare landings</button>':'')+'</div></li>'
    );
  }
  function moveGuide(kind,section,{keyFor,padFor,strikeKeys,specialInputs,settings={}}) {
    const {kits,fighters,moves,smashes,specials,grabs,pummels,throws}=window.DogFight;
    const kit = kits[kind],
      f = fighters[kind];
    const tabs = Object.entries(fighters)
      .map(
        ([key, dog]) =>
          '<button type="button" data-guide-kind="' +
          key +
          '" aria-pressed="' +
          (key === kind) +
          '">' +
          dog.name +
          '</button>',
      )
      .join('');
    const [button,title]=({air:['attack','Attack'],specials:['special','Special'],throws:['grab','Grab'],
      smashes:['smash','Smash'],defense:['shield','Shield']})[section];
    const binding='<p class="guide-binding"><strong>'+title+'</strong> '+[0,1].map(i=>
      '<span>P'+(i+1)+' · '+keyFor(i,button)+' / '+padFor(i,button)+'</span>').join('')+'</p>';
    const moveSet =
      section === 'throws' ? { ...grabs, ...pummels, ...throws } : { air: moves, smashes, specials }[section];
    const inputs = { air: airInputs, smashes: smashInputs, specials: specialInputs, throws: throwInputs }[
      section
    ];
    const entries =
      section === 'throws'
        ? {
            grab: kit.grab,
            dashGrab: kit.dashGrab,
            pivotGrab: kit.pivotGrab,
            pummel: kit.pummel,
            ...kit.throws,
          }
        : kit[section];
    const rows =
      section === 'defense'
        ? Object.entries(defenseGuide)
            .map(([key, move]) => guideMoveRow(key === 'floorAttack' ? moves[kit.floorAttack] : move, move.input, key, section))
            .join('')
        : Object.entries(entries)
            .map(([side, id]) => guideMoveRow(moveSet[id], inputs[side], side, section, id))
            .join('');
    const ledgeMove =
      '<h3 class="guide-section">Ledge attack</h3><ul class="move-rows guide-ledge">' +
      guideMoveRow(moves[kit.ledgeAttack], 'While hanging · tap Attack', 'ledge', 'ledge', kit.ledgeAttack) +
      '</ul><p>Wait below a swing, then choose your get-up. Three amber marks count down to a slip. Damage and repeated catches shorten your grip.</p>';
    const sections =
      '<div class="guide-tabs" role="group" aria-label="Move categories">' +
      [
        ['air', 'Attacks'],
        ['smashes', 'Smash attacks'],
        ['specials', 'Specials &amp; recovery'],
        ['throws', 'Grabs &amp; throws'],
        ['defense', 'Defense'],
      ]
        .map(
          ([key, label]) =>
            '<button type="button" data-guide-section="' +
            key +
            '" aria-pressed="' +
            (section === key) +
            '">' +
            label +
            '</button>',
        )
        .join('') +
      '</div>';
    let contents;
    if (section === 'defense') {
      const { roll, spot } = kit.defense;
      const { neutral, directional } = kit.airDodge;
      const airRows = [
        [
          'neutralAirDodge',
          'Tap Shield in midair',
          'Neutral air dodge',
          'Center your aim and tap Shield to tuck in place. ' +
            f.name +
            ' evades on frames ' +
            neutral[1] +
            '–' +
            neutral[2] +
            ' and can act again sooner than after a directional dodge.',
        ],
        [
          'directionalAirDodge',
          'Aim + tap Shield in midair',
          'Directional air dodge',
          airTips[kind] +
            ' Landing during the dodge gives you ' +
            directional[3] +
            ' frames of landing lag.',
        ],
      ]
        .map(([key, input, label, hint]) => guideMoveRow({ label, hint }, input, key, 'defense'))
        .join('');
      const groundRows = [
        [
          'shieldRoll',
          'Shield + Left or Right',
          'Shield Roll',
          'Roll through a rival, or roll backward to retreat. ' +
            f.name +
            ' finishes a forward roll in ' +
            roll[0] +
            ' frames. A backward roll is shorter and takes two more frames.',
        ],
        [
          'spotDodge',
          'Shield + Down',
          'Spot-dodge',
          'Evade in place, including grabs. ' +
            f.name +
            ' is untouchable on frames ' +
            spot[1] +
            '–' +
            spot[2] +
            ' and finishes on frame ' +
            spot[0] +
            '.',
        ],
        [
          'parry',
          'Release Shield just before contact',
          'Parry',
          'Release within five frames of a strike to take no damage. Counter a melee attacker immediately. A projectile can be parried from a distance.',
        ],
      ]
        .map(([key, input, label, hint]) => guideMoveRow({ label, hint }, input, key, 'defense'))
        .join('');
      contents =
        '<p class="recovery-note">Shield is L for P1, Slash for P2, either bumper on a gamepad, or Shield on touch.</p><h3 class="guide-section">On the ground</h3><p>Keep Shield held and press Jump, Grab, Up + Smash, or Up + Special. Tapping Attack while shielding also grabs straight ahead. If a falling opponent crosses behind you, aim back and tap Jump + Attack together for a back air. You can tap during impact. A grab immediately after a block needs four extra startup frames.</p><p>In <strong>Training → Shield practice</strong>, use Clover’s Disc Hook against Pip’s spaced kick and Brisket’s Belly Drop. Choose Strike or Grab to practice a parry or dodge with your own dog.</p><ul class="move-rows guide-shield">' +
        groundRows +
        '</ul><h3 class="guide-section">On a platform</h3><ul class="move-rows">' +
        guideMoveRow({ label: 'Shield drop', hint: 'Raise Shield, then tap either lower diagonal. Tap Attack with it for ' +
          moves[kit.air.down].label + ', or aim another aerial as you fall. Against Clover’s Orbit, wait for the second spark.' },
          'Hold Shield, then ↙ or ↘', 'platformDrop', 'defense') +
        '</ul><h3 class="guide-section">Shield coverage</h3><ul class="move-rows guide-coverage">' +
        guideMoveRow({ label: 'Tilt shield', hint: 'Shift the bubble toward a low sweep, high aerial or incoming disc. A hit that reaches an exposed part of your dog deals its normal damage. Try Guard low and Guard high in Shield practice.' },
          'Shield + gentle direction', 'shieldTilt', 'defense') +
        '</ul>' + (kit.crawl ? '<h3 class="guide-section">Crawl</h3><ul class="move-rows">' +
          guideMoveRow({label:'Belly crawl', hint:'Hold Down and a side to move low. Noodle can back up without turning. Hold Down alone after moving to stay flat. Try Crawl under the disc in Footwork practice.'},
            'Down + Left or Right', 'crawl', 'defense') + '</ul>' : '') +
        '<h3 class="guide-section">Crouch cancel</h3><ul class="move-rows guide-crouch">' +
        guideMoveRow({ label: 'Crouch cancel', hint: 'You take full damage and two-thirds of the usual launch speed. A light, low blow can leave your paws planted. Tap Attack at the spark for ' +
          moves[kit.tilts.down].label + '. Grabs and tethers can catch a crouch. Try both sides in Training → Combo escape.' }, 'Hold Down before contact', 'crouchHit', 'defense') +
        '</ul><h3 class="guide-section">In the air</h3><p>One dodge per airtime. Landing or catching a ledge refreshes it. Try <strong>Training → Air-dodge practice</strong>.</p><p>For a wavedash, tap Jump, then aim diagonally down and tap Shield. Release the direction to slide forward or backward and keep your facing. Do the same on the way down to waveland on a platform. Try <strong>Training → Wavedash</strong>.</p><ul class="move-rows guide-air-dodge">' +
        airRows +
        '</ul><h3 class="guide-section">At the ledge</h3><p>Tap Down or away to let go. Down + Jump spends your air jump below the lip. Aim inward and tap Attack for ' +
          moves[kit.air.forward].label + ' as you rise. Try both sides in <strong>Training → Ledge timing</strong>.</p><ul class="move-rows guide-ledge-climb">' +
        guideMoveRow({ label: 'Ledge climb', hint: 'On a fresh catch, protection ends ' +
          (kit.ledgeClimb.total - kit.ledgeClimb.protectedThrough) + ' frames before you can act. Hold Shield during the climb to guard as soon as you stand.' },
          'While hanging · press toward the stage', 'ledgeClimb', 'defense') +
        '</ul><p>Release Shield after an air dodge, then tap it again once you catch the lip. Try <strong>Training → Ledge roll practice</strong>.</p><ul class="move-rows guide-ledge-roll">' +
        guideMoveRow(
          { label: kit.ledgeRoll.label, hint: rollTips[kind] },
          'While hanging · tap Shield',
          'ledgeRoll',
          'defense',
        ) +
        '</ul><h3 class="guide-section">Ledge trumping</h3><p>Catch an occupied ledge to bump the other dog outward. On a fresh catch, a longer flight gives you more protected time. High damage shortens it. Watch the grip marks under the lip. The last mark turns gold for the final six frames. Regrabs leave you open until you land or take a hit. Try <strong>Edge practice → Long recovery</strong> to time a punish.</p>' +
        '<h3 class="guide-section">Between hits</h3><p>Flick a fresh direction during impact freeze to move a short distance. Center the stick and flick again for a second shift if time allows. On a keyboard or touch screen, tap a direction at the spark. Try <strong>Training → Combo escape</strong> at two distances.</p>' +
        '<h3 class="guide-section">Surviving a finisher</h3><p>On your last stock, two amber chevrons point toward the blast line if a centered stick would carry you out during hitstun. Hold across the throw during the freeze to bend your flight. On shallow launches, Down also slows you and Up adds speed. A late tap of Shield toward the stage queues an air dodge in open air. Try <strong>Training → Launch practice → Survival DI</strong>.</p>' +
        '<h3 class="guide-section">After a knockout</h3><p>Watch the lamps on the airmail lift. When they turn mint, tap Down, a side, Jump, or an aerial move to leave. Leaving early gives you more protection on landing. The last gold mail tag goes dark when you can be hit again. Try both sides in <strong>Training → Launch practice → Take the lift</strong> and <strong>Catch the return</strong>.</p>' +
        '<h3 class="guide-section">After a launch</h3><p>Choose <strong>Training → Launch practice</strong> to take an up throw and try the landing again.</p><p>On a strong meteor, tap Shield just before the platform to stop the bounce. Over open air, tap a fresh Jump or Up + Special when the gold streaks turn mint, then steer home. Try <strong>Spike landing</strong> and <strong>Offstage spike</strong>.</p><ul class="move-rows guide-defense">' +
        rows +
        '</ul><h3 class="guide-section">Stage walls and undersides</h3><p>Jump around a solid deck to reach the lip. If a hit sends you tumbling up into its underside, tap Shield just before contact to stop the bounce. Try <strong>Tech the underside</strong> in Wall tech practice.</p><p>Pip, Fern and Noodle can kick off a solid wall once per airtime. Flick away from it. Pip climbs highest, Noodle goes farthest sideways and Fern lands between them. The kick keeps your remaining air jump and Up Special. In <strong>Training → Wall tech practice</strong>, choose a dog’s wall jump to try both roofs, or take Pip’s Back Heel to practice a wall tech.</p><ul class="move-rows guide-wall">' +
        guideMoveRow(
          {
            label: 'Wall tech',
            hint: 'Tap in the last 11 frames of a tumble into a solid wall. Your dog plants its paws and briefly stops. Your saved air jump is still available.',
          },
          'Tap Shield before impact',
          'wallTech',
          'defense',
        ) +
        guideMoveRow(
          {
            label: 'Wall-tech jump',
            hint: 'Hold Jump at impact, or tap Jump in the first nine frames after your paws plant. Both routes keep your air jump. Waiting lets the protection from your tech run down.',
          },
          'Shield before impact, then Jump',
          'wallTechJump',
          'defense',
        ) +
        guideMoveRow(
          {
            label: 'Missed wall tech',
            hint: 'Your dog bounces back into open air, still tumbling. An early Shield press locks out another attempt for 28 frames.',
          },
          'Miss the Shield timing',
          'wallBounce',
          'defense',
        ) +
        '</ul>';
    } else if (section === 'throws') {
      contents =
        '<p class="recovery-note">After a catch, tap Attack to pummel or aim to throw. Tap Grab again to throw forward. If you’re caught, tap action buttons to escape.</p>'+
        '<details class="move-notes"><summary>Running grabs</summary><p>Grab while running to catch ahead. Reverse and press Grab together to catch behind. For a boost grab, start a dash attack and tap Grab in the first two frames. Hold back as you grab for a sliding pivot catch. Forward follows your new facing.</p></details><ul class="move-rows guide-throws">' +
        rows +
        '</ul>';
    } else if (section === 'smashes') {
      contents =
        '<p class="recovery-note"><strong>Charge</strong> Aim and hold Smash, then release. A tap swings immediately. Full charge takes one second. You can hold it for one more second before the move fires. Repeating a move lowers its damage and launch power. Try Training → Move freshness → KO test to see when this changes a stock.</p><ul class="move-rows guide-smashes">' +
        rows +
        '</ul>';
    } else if (section === 'specials') {
      contents =
        '<p class="recovery-note"><strong>Offstage</strong> ' +
        kit.recovery + ' While Up Special is rising beside a solid ledge, tap Grab (P1 '+keyFor(0,'grab')+', P2 '+keyFor(1,'grab')+') to cut the move short. Your paws are exposed for two frames before the catch.' +
        '</p><details class="move-notes"><summary>Changing direction in the air</summary><p>In the air, tap neutral Special, then immediately flick behind you for a <strong>B-reverse</strong>. Your dog turns and reverses its sideways speed. Flick back and release <em>before</em> Special for a turnaround that keeps your drift. Combine both inputs for a <strong>wavebounce</strong>. Try Training → Aerial practice.</p></details><ul class="move-rows guide-specials">' +
        rows +
        '</ul>' +
        ledgeMove;
    } else {
      contents =
        '<h3 class="guide-section">Ground combo</h3><div class="guide-chain">' +
        kit.ground.map((id) => moves[id].label).join(' / ') +
        '</div><p>' +
        strings[kind] + '</p>' +
        (kind==='fern' || kind==='otis'?'<button type="button" class="utility" data-watch-move="jab-chain">Practice jab follow-ups</button>':'')+
        '<details class="move-notes"><summary>Edges, clashes and jab locks</summary><p>Walk to a ledge to balance there. Dash to run off. Land an aerial at the tip of a platform with sideways speed to slide off and attack again. Try Training → Edge practice.' +
        '</p><p>When ground swings clash, a hit worth 9 more damage carries through. A finishing smash hit needs just 2 more damage to beat a first or second jab. Charging a two-hit smash steadily strengthens its opening clash against jabs. The second hit launches farther as the rival’s damage climbs. A jab can still interrupt the windup. You can also bat Clover’s flying discs. Try Training → Footwork practice → Clash jabs.' +
        '</p><p>If the rival misses a landing, tap neutral Attack for ' + moves[kit.ground[0]].label +
        '. You can jab lock twice before finishing with ' + smashes[kit.smashes.down].label + ' (Down + Smash). Try Training → Launch practice → Jab lock.' +
        '</p></details><h3 class="guide-section">Ground tilts</h3><p>Aim and tap Attack.'+
        (settings.quickAttack1===false?' Release quickly. Holding Attack starts a smash.':'')+
        (settings.tiltStick?' Flick the aim stick to tilt.':'')+
        '</p><details class="move-notes"><summary>Angles and running tilts</summary><p>Angle a forward tilt with a shallow diagonal on the stick, Walk + a diagonal on keyboard, or a slide from the center dot to a diagonal on touch. Aim high to tag a jumper or low to cover a recovery. With Tilt stick enabled, hold Up or Down and flick the aim stick sideways.</p><p>Out of a run, release forward briefly, then press forward and Attack together to slide into a tilt. Reverse and tap Attack to strike behind you while your paws still skid forward. Up and down tilts work straight out of the run.</p></details><ul class="move-rows guide-tilts">' +
        Object.entries(kit.tilts)
          .map(([side, id]) => guideMoveRow(moves[id], tiltInputs[side], side, 'tilts', id))
          .join('') +
        '</ul><h3 class="guide-section">Dash attack</h3><ul class="move-rows guide-dash">' +
        guideMoveRow(moves[kit.dashAttack], 'Run + Attack', 'dash', 'dash', kit.dashAttack) +
        '</ul>' +
        ledgeMove +
        '<h3 class="guide-section">Aerial attacks</h3><p>Jump + Attack gives a rising short-hop aerial. For a short hop, release Jump ('+keyFor(0,'jump')+' for P1, '+padFor(0,'jump')+' on the P1 pad) within six frames, or press Short Hop ('+keyFor(0,'hop')+' for P1). Tap Attack on the way down for a low approach. Short-hop aerials deal 85% damage.</p><details class="move-notes"><summary>Fast falls, landings and back airs</summary><p>Flick Down in the last three frames before the apex or as you descend to fast-fall. Forward follows your facing.</p><p>Press Shield during an aerial in the last seven frames before touchdown to halve its landing recovery, rounded up. Mint streaks at the paws mark a landing cancel. Keep holding Shield to block the reply. Try <strong>Training → Aerial practice → Landing cancel</strong>.</p><p>Each forward air has a clean hit and a softer follow-through. Practice landing the late hit into a jab in <strong>Training → Aerial practice → Landing hits</strong>.</p><p>Steer with the left stick and flick the right stick to swing in a separate direction. On keyboard, aim left/right/up/down with '+strikeKeys(0)+' for P1 or '+strikeKeys(1)+' for P2. On touch, flick outward from Smash. For a running back air, reverse direction with Jump and steer back along your original path. Try <strong>Aerial practice → Approach</strong>.</p></details><ul class="move-rows guide-airs">' +
        rows +
        '</ul>';
    }
    return '<div class="guide-dogs" role="group" aria-label="Fighter move list">' +
        tabs +
        '</div>' +
        sections + binding +
        contents +
        '<div class="dialog-actions"><button class="primary" data-do="close">Got it</button></div>';
  }
  function makeThumbnailRenderer(tools){
    const {clamp,ink,cream,mint,wallOptions,snap,pixelLine,attackPhase,attackPose,pose,movingGrabFeet,gripLead,pummelContact,throwVector,throwTrail,floorThrow,dashFootwork,floorSweep,floorRollTrack,ledgeRollTrail,shieldSlip,airDodgeSlip,raisedShield,swing,landingEffect,wallContactMark,parryContact,drawEffect,drawItem}=tools;
    const moveThumbnails=new Map();
  function throwGuidePartner(ctx, f, side, catching) {
    const a = f.attack;
    const kind = f.kind === 'brisket' ? 'pip' : 'brisket';
    const chestToFeet = window.DogFight.fighters[kind].height * 0.52;
    let x,
      y,
      face = -1,
      victimPose = 'grappled',
      phase = 0.25,
      release = null;
    if (a.pummel) {
      const { kits, grabs } = window.DogFight;
      const grabId = kits[f.kind].grab;
      const hold = grabs[grabId].grip;
      // The first contact frame and the captive's peak recoil share this anchor.
      a.time = a.start;
      x = hold[0] + a.recoil[0];
      y = hold[1] + a.recoil[1];
      f.grip = {
        owner: 0,
        target: 1,
        face: 1,
        grabId,
        phase: 'pummel',
        time: a.time,
        anchor: { x, y },
        high: y < -70,
      };
      [victimPose, phase] = pose({ index: 1, grip: f.grip }, null, f);
    } else if (catching) {
      const hand =
        window.DogArt.itemPoint(f.kind, a.moveId, attackPhase(a)) ||
        window.DogArt.pawPoint?.(f.kind, a.moveId, attackPhase(a)) ||
        a.grip;
      x = f.kind === 'noodle' ? a.box[0] + a.box[2] : clamp(hand[0] + 3, a.grip[0], a.box[0] + a.box[2]);
      y = f.kind === 'noodle' ? a.box[1] : clamp(hand[1], a.box[1] - a.box[3], a.box[1] + a.box[3]);
      x *= f.face;
      face = -f.face;
    } else if (f.kind === 'noodle' && (side === 'back' || side === 'up')) {
      // Show the taut rope one simulation frame before release. This is the same
      // second half of the handoff path that the captive follows during the match.
      a.time = a.start - 1 / 60;
      const t = clamp((2 * a.time) / a.start - 1, 0, 1),
        eased = t * t * (3 - 2 * t);
      x = a.via[0] + (a.release[0] - a.via[0]) * eased;
      y = a.via[1] + (a.release[1] - a.via[1]) * eased;
      face = x < 0 ? 1 : -1;
      victimPose = y < -70 ? 'grappledHigh' : 'grappled';
      f.grip = {
        owner: 0,
        target: 1,
        face: 1,
        phase: 'throw',
        time: a.time,
        anchor: { x, y },
        high: y < -70,
      };
    } else {
      a.thrown = true;
      const [dx, dy] = throwVector(a, side, 1);
      const distance = a.bounce
        ? clamp((-a.release[1] - chestToFeet) / dy, 0, 58)
        : clamp(a.base * 0.065, 12, 26);
      x = a.release[0] + dx * distance;
      y = a.release[1] + dy * distance;
      face = dx < 0 ? -1 : 1;
      victimPose = a.hard ? 'launch' : 'hurt';
      phase = 0.27;
      release = { dx, dy, floor: a.bounce ? { x, y: y + chestToFeet } : null };
    }
    window.DogArt.draw(ctx, kind, x, y + chestToFeet, { face, scale: 1, time: 0, pose: victimPose, phase });
    return release;
  }
  function guideLedge(ctx, edge, width) {
    ctx.save();
    ctx.translate(snap(edge.x, 2), snap(edge.y, 2));
    // A short cutaway of the picnic plank leaves the drop visible on the left.
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, width, 13);
    ctx.fillRect(3, 13, width - 11, 4);
    ctx.fillRect(13, 16, 8, 13);
    ctx.fillStyle = '#ab7253';
    ctx.fillRect(2, 3, width - 5, 8);
    ctx.fillRect(5, 11, width - 15, 3);
    ctx.fillRect(15, 15, 4, 12);
    ctx.fillStyle = '#e4ac72';
    ctx.fillRect(1, 1, width - 2, 3);
    ctx.fillStyle = '#674f50';
    ctx.fillRect(6, 6, 4, 4);
    ctx.fillStyle = '#f2c78e';
    ctx.fillRect(6, 6, 2, 2);
    pixelLine(ctx, 29, 8, 45, 8, '#815b50', 2, 2);
    ctx.restore();
  }
  function guideWall(ctx, wall) {
    // Cut away three courses of Laundry's warm brickwork under the overhanging roof trim.
    const h = wall.bottom - wall.top;
    ctx.save();
    ctx.translate(wall.x, wall.top);
    ctx.fillStyle = ink;
    ctx.fillRect(-6, -8, 34, 7);
    ctx.fillRect(-3, -2, 31, 4);
    ctx.fillStyle = '#474057';
    ctx.fillRect(0, 0, 26, h - 3);
    ctx.fillRect(0, h - 3, 17, 3);
    ctx.fillStyle = '#b47b6c';
    ctx.fillRect(3, 3, 23, h - 7);
    ctx.fillRect(3, h - 4, 14, 4);
    ctx.fillStyle = '#885f68';
    ctx.fillRect(2, 0, 25, 6);
    for (let i = 0; i < 3; i++) {
      const y = 12 + i * 16;
      ctx.fillRect(3, y, 23, 2);
      ctx.fillRect(i % 2 ? 10 : 18, y + 2, 2, Math.min(14, h - y - 5));
    }
    ctx.fillStyle = '#e6b187';
    ctx.fillRect(-4, -6, 31, 3);
    ctx.fillStyle = '#c98b73';
    ctx.fillRect(6, 16, 7, 2);
    ctx.fillRect(15, 32, 8, 2);
    ctx.restore();
  }
  function defenseThumbnail(source, kind, side) {
    source.width = 320;
    source.height = 228;
    const ctx = source.getContext('2d');
    ctx.translate(160, 148);
    const f = { kind, x: 0, y: 0, face: 1, stats: window.DogFight.fighters[kind] };
    let phase = 0,
      time = 0,
      wallMark = null;
    if (side === 'platformDrop') {
      const surface = -Math.round(f.stats.height * 0.65);
      pixelLine(ctx, -63, surface + 2, 63, surface + 2, '#885f68', 6, 2);
      pixelLine(ctx, -65, surface, 65, surface, '#e6b187', 3, 2);
      drawEffect(ctx, { type: 'platformDrop', x: 0, y: surface, life: 0.09, max: 11 / 60,
        size: f.stats.width + 6, fromShield: true });
      phase = 0.45;
    } else if (side === 'crawl') {
      phase = 2 / 6;
      pixelLine(ctx, -49, 1, 52, 1, '#94765f', 3, 2);
    } else if (side === 'crouchHit') {
      phase = 0.3;
      pixelLine(ctx, -43, 1, 42, 1, '#94765f', 3, 2);
      drawEffect(ctx, { type: 'crouchCancel', x: 0, y: 0, life: 0.14, max: 0.16, size: f.stats.width * 0.8, planted: true });
    } else if (side === 'tumble') {
      time = 0.21;
      pixelLine(ctx, -52, -5, -35, -15, '#c6a984', 3, 2);
      pixelLine(ctx, -45, -1, -36, -7, cream, 2, 2);
    } else if (side === 'ledgeClimb') {
      const kit = window.DogFight.kits[kind].ledgeClimb;
      const tick = Math.round(kit.lift * 0.85);
      const feet = window.DogFight.ledgeClimbPosition(kit, tick / 60);
      f.x = feet.x;
      f.y = feet.y;
      phase = tick / kit.total;
      guideLedge(ctx, { x: 0, y: 0 }, 65);
    } else if (side === 'ledgeRoll') {
      const roll = window.DogFight.kits[kind].ledgeRoll;
      const tick = Math.round(roll.plant + (roll.safe[1] - roll.plant) * 0.35);
      const edge = { x: 0, y: 0, index: 0, left: true };
      const action = window.DogFight.ledgeRollAction(roll, edge);
      action.time = tick / 60;
      const body = window.DogFight.ledgeRollPosition(action);
      f.x = body.x;
      f.y = body.y;
      f.floorAction = action;
      phase = action.time / action.duration;
      guideLedge(ctx, edge, Math.max(65, Math.round(body.x + f.stats.width + 9)));
      ledgeRollTrail(ctx, f);
    } else if (wallOptions.has(side)) {
      const y = -Math.round(f.stats.height * 0.52);
      const wall = { x: f.stats.width, top: y - 25, bottom: y + 31 };
      guideWall(ctx, wall);
      const jump = side === 'wallTechJump';
      const bounce = side === 'wallBounce';
      phase = jump ? 0.32 : bounce ? 0.5 : 0.4;
      // Keep the original contact on the masonry as the two airborne snapshots separate.
      f.x = jump ? -12 : bounce ? -18 : 0;
      f.y = jump ? -Math.round(f.stats.jump * 0.034) : bounce ? 3 : 0;
      wallMark = { type: side, x: wall.x, y, wall, face: -1, size: 13, color: bounce ? '#e0a379' : mint };
    } else if (side === 'neutralAirDodge' || side === 'directionalAirDodge') {
      const directed = side === 'directionalAirDodge';
      const [total, first, last] = window.DogFight.kits[kind].airDodge[directed ? 'directional' : 'neutral'];
      const tick = Math.round(first + (last - first) * (directed ? 0.7 : 0.5));
      phase = tick / total;
      f.airDodge = {
        type: side,
        time: tick / 60,
        duration: total / 60,
        safeFrom: first / 60,
        safeUntil: (last + 1) / 60,
        x: directed ? Math.SQRT1_2 : 0,
        y: directed ? -Math.SQRT1_2 : 0,
      };
      airDodgeSlip(ctx, f);
    } else {
      pixelLine(ctx, -49, 1, 50, 1, '#736477', 2, 2);
      if (side === 'techRoll') {
        phase = 0.42;
        f.floorAction = { type: 'techRoll', time: phase, duration: 1, dir: 1 };
        landingEffect(ctx, { type: 'techLand', x: -25, y: 0, size: 11, dir: 1 }, 0.3);
        floorRollTrack(ctx, f);
      } else if (side === 'floorAttack') {
        const moveId = window.DogFight.kits[kind].floorAttack, move = window.DogFight.moves[moveId];
        f.attack = { ...move, time: move.start + move.active * 0.32, moveId };
        phase = attackPhase(f.attack);
      } else if (side === 'shieldRoll' || side === 'spotDodge') {
        const rolling = side === 'shieldRoll';
        const [total, first, last] = window.DogFight.kits[kind].defense[rolling ? 'roll' : 'spot'];
        const tick = Math.round(first + (last - first) * (rolling ? 0.63 : 0.57));
        phase = tick / total;
        f.floorAction = {
          type: side,
          time: tick / 60,
          duration: total / 60,
          dir: rolling ? 1 : 0,
          safeFrom: first / 60,
          safeUntil: (last + 1) / 60,
        };
        shieldSlip(ctx, f);
      } else if (side === 'parry') {
        phase = 0.28;
      }
    }
    window.DogArt.draw(ctx, kind, f.x, f.y, {
      face: 1,
      scale: 1,
      time,
      pose: side === 'platformDrop' ? 'fall' : side === 'shieldTilt' ? 'shield' : side,
      phase,
      dodgeX: f.airDodge?.x || 0,
      dodgeY: f.airDodge?.y || 0,
    });
    if (side === 'shieldTilt') raisedShield(ctx, { ...f, index: 0, shieldHP: 0.30, shieldLeanX: 0.5, shieldLeanY: 0.85 });
    if (f.attack) floorSweep(ctx, f, f.attack);
    if (wallMark) wallContactMark(ctx, wallMark, 0.25);
    if (side === 'parry') {
      const [x, y] =
        kind === 'clover'
          ? window.DogArt.itemPoint(kind, side, phase)
          : window.DogArt.pawPoint(kind, side, phase);
      parryContact(ctx, x + 8, y - 3, 1, false, phase);
    }
  }
  function drawMoveThumbnail(canvas, kind, side, category = 'air') {
    const target = canvas.getContext('2d');
    const cacheKey = [kind, category, side, canvas.width, canvas.height].join('/');
    const cached = moveThumbnails.get(cacheKey);
    target.clearRect(0, 0, canvas.width, canvas.height);
    if (cached) {
      target.drawImage(cached, 0, 0);
      return;
    }
    const source = document.createElement('canvas');
    if (category === 'defense') {
      defenseThumbnail(source, kind, side);
      fitThumbnail(canvas, source, cacheKey);
      return;
    }
    const { kits, moves, specials, smashes, grabs, throws, pummels, fighters } = window.DogFight;
    const grapple = category === 'throws',
      movingCatch = grapple && (side === 'dashGrab' || side === 'pivotGrab'),
      catching = grapple && (side === 'grab' || movingCatch),
      pummeling = grapple && side === 'pummel';
    const dash = category === 'dash';
    const ledge = category === 'ledge';
    const kit = kits[kind];
    const singleMove = ledge ? kit.ledgeAttack : dash ? kit.dashAttack : null;
    const id = singleMove || (catching || pummeling ? kit[side] : kit[category][side]);
    const book = {
      air: moves,
      dash: moves,
      ledge: moves,
      tilts: moves,
      specials,
      smashes,
      throws: catching ? grabs : pummeling ? pummels : throws,
    };
    const move = book[category][id];
    // Fit the whole silhouette, including the rope or disc beyond the dog's body.
    const smash = category === 'smashes';
    source.width = movingCatch ? 520 : grapple ? 420 : smash ? 400 : 320;
    source.height = grapple ? 330 : smash ? 312 : 272;
    const ctx = source.getContext('2d');
    ctx.translate(movingCatch ? 260 : smash || grapple ? 190 : 150, grapple ? 190 : smash ? 185 : 158);
    const beat =
      (id === 'pipScissors' || id === 'noodleBellPull' || dash || category === 'tilts') && move.second
        ? move.second
        : move;
    const a = {
      ...move,
      moveId: id,
      time: ledge ? move.start : beat.start + beat.active * (dash ? 0.25 : 0.35),
      power: 0.75,
    };
    if (category === 'air') a.airSide = side;
    else if (category === 'tilts') a.tiltSide = side;
    else if (smash) {
      a.smashSide = side;
      a.fired = !!a.projectile;
    } else if (grapple) {
      if (catching) {
        a.grabAttempt = true;
        a.grabStyle = side === 'pivotGrab' ? 'pivot' : side === 'dashGrab' ? 'dash' : 'standing';
        a.runFace = 1;
      } else if (pummeling) a.pummel = true;
      else a.throwSide = side;
    } else if (!dash && !ledge) a.specialSide = side;
    if (id === 'noodleLasso') a.anchor = { x: 86, y: -86 };
    const fighter = { kind, index: 0, face: 1, x: 0, y: 0, ground: 0, stats: fighters[kind], attack: a };
    if (ledge) {
      const body = window.DogFight.ledgePosition(a);
      a.edge = { x: -body.x, y: -body.y, index: 0, left: true };
      a.planted = body.planted;
      fighter.ground = body.planted ? 0 : -1;
      guideLedge(ctx, a.edge, Math.max(77, Math.round(body.x + a.box[0] + a.box[2] + 4)));
    }
    if (dash) {
      fighter.vx = fighter.stats.speed;
      dashFootwork(ctx, fighter);
    }
    if (movingCatch) {
      // Keep the incoming run rightward for both diagrams. The pivot catches
      // behind that run, with its own paws, disc or rope genuinely facing left.
      fighter.face = side === 'pivotGrab' ? -1 : 1;
      fighter.vx = fighter.stats.speed * (side === 'pivotGrab' ? 0.28 : 0.82);
      movingGrabFeet(ctx, fighter);
    }
    const release = grapple ? throwGuidePartner(ctx, fighter, side, catching) : null;
    window.DogArt.draw(ctx, kind, 0, 0, {
      face: fighter.face,
      scale: 1,
      time: 0,
      pose: attackPose(fighter),
      phase: attackPhase(a),
    });
    swing(ctx, fighter);
    if (fighter.grip) gripLead(ctx, fighter, fighter.grip);
    if (pummeling) {
      const point = fighter.grip.anchor;
      pummelContact(ctx, point.x, point.y, kind, 1, 1, 0.25);
    }
    if (release) {
      throwTrail(
        ctx,
        a.release[0] - 6 * release.dx,
        a.release[1] - 6 * release.dy,
        release.dx,
        release.dy,
        kind,
        0.25,
      );
      if (release.floor)
        floorThrow(
          ctx,
          release.floor.x,
          release.floor.y,
          Math.sign(release.dx) || 1,
          kind === 'brisket',
          0.3,
        );
    }
    if (a.projectile)
      drawItem(ctx, {
        type: a.projectile,
        age: 0.14,
        x: a.projectile === 'drive' ? 85 : 73,
        y:
          a.projectile === 'snare'
            ? -6
            : a.projectile === 'skip'
              ? -23
              : a.projectile === 'drive'
                ? -39
                : -43,
        power: a.power,
        platform: 0,
        armedIn: 0,
        vx: 1,
      });
    fitThumbnail(canvas, source, cacheKey);
  }
  function fitThumbnail(canvas, source, cacheKey) {
    const target = canvas.getContext('2d');
    const { data } = source.getContext('2d').getImageData(0, 0, source.width, source.height);
    let left = source.width,
      right = -1,
      top = source.height,
      bottom = -1;
    for (let y = 0; y < source.height; y++)
      for (let x = 0; x < source.width; x++) {
        if (!data[(y * source.width + x) * 4 + 3]) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = y;
      }
    if (right < left) return;
    const w = right - left + 1,
      h = bottom - top + 1;
    const scale = Math.min(0.88, (canvas.width - 8) / w, (canvas.height - 8) / h);
    const width = Math.round(w * scale),
      height = Math.round(h * scale);
    target.imageSmoothingEnabled = false;
    target.drawImage(
      source,
      left,
      top,
      w,
      h,
      Math.round((canvas.width - width) / 2),
      Math.round((canvas.height - height) / 2),
      width,
      height,
    );
    const thumbnail = document.createElement('canvas');
    thumbnail.width = canvas.width;
    thumbnail.height = canvas.height;
    thumbnail.getContext('2d').drawImage(canvas, 0, 0);
    moveThumbnails.set(cacheKey, thumbnail);
  }
    return drawMoveThumbnail;
  }
  let renderer;
  function fetchGuide(showDialog,device,keyFor,padFor){
    const buttons=action=>device===2?'':(' ('+(device===1?padFor:keyFor)(0,action)+')');
    showDialog('ball','Fetch Ball',
      '<p id="fetch-keys"></p><p>Swat the ball three times for a gold shot. Catching it keeps the charge.</p>'+
      '<p>To drop it on a rival, jump, let go of the direction and tap Grab. Tap Attack near the falling ball to catch it mid-swing.</p>'+
      '<div class="dialog-actions"><button class="primary" data-do="fetch-match">Play Fetch · 3 stocks</button>'+
      '<button class="utility" data-do="drop-catch">Try the drop</button><button class="utility" data-do="defend-drop">Defend the landing</button>'+
      '<button class="utility" data-do="close">Got it</button></div>');
    document.getElementById('fetch-keys').textContent='Catch with Grab'+buttons('grab')+'. Aim and tap Attack'+buttons('attack')+' or Grab to throw.';
  }
  window.MoveGuide={sheet:moveGuide,fetchGuide,drawThumbnail(...args){
    renderer??=makeThumbnailRenderer(window.DogFightView.thumbnailTools);
    return renderer(...args);
  }};
})();
