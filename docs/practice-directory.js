(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  function show(footworkPatterns,showDialog,startExercise,fighter) {
    const practiceGroups = [
      ['Movement','Footwork','footwork', footworkPatterns],
      ['Movement','Wavedash','wave',['back','platform']],
      ['Movement','Platforms','platform',['below','top','hold','ferry','shield-drop','layers']],
      ['Attack','Match clock','clock',['bell','points']],
      ['Attack','Ground spacing','poke',['intercept','fern','otis','rope']],
      ['Attack','Combo practice','combo',['example','rim','reel','confirm','throwChase','late','compare','record','defend','mix','tapes','flurry','escapeFlurry','pairs']],
      ['Attack','Aerial spacing','spacing',['approach','retreat','bench','landing','airPower','fastfall','sweet','cancel','footstool','footstoolTech','reverse','wavebounce']],
      ['Attack','Knockdowns','launch',['lock','bait','read','floor-spike','edge-spike']],
      ['Attack','Move freshness','freshness',['training','ko','rage','drive']],
      ['Defense','Combo escape','escape',['tip','reel','close','counter','break','gripEscape','gripThrow','carry']],
      ['Defense','Shield pressure','shield',['kick','drop','crossup','strike','grab','counterGrab','dodgeTiming','breakEscape','breakPunish','jumpIn','low','high','poke','crossfire']],
      ['Defense','Launch & survival','launch',['throw','juggle','breakaway','survival','last-stock','review','escape','stock-return','stock-catch']],
      ['Defense','Air dodge','air',['neutral','edge','lastDodge','interrupted','highReturn']],
      ['Recovery','Edgeguarding','edge',['lip','shortCatch','longCatch','tip','deep','corner','inside','light','crossing','cage','pairs']],
      ['Recovery','Ledge recovery','ledge',['training','right','attack-training','cageExit','lasso','lantern','wharf']],
      ['Recovery','Ledge timing','climb',['escape','trap','rise','coverRise','patience']],
      ['Recovery','Ledge roll','roll',['guard','read','scout']],
      ['Recovery','Contested ledge','trump',['take','defend','runoff','escape','foundry']],
      ['Recovery','Stage techs & wall jumps','wall',['training','impact','ceiling','spring','pip','noodle']],
      ['Movement','Free practice','',['reset-training','partner-training','edge-duel','turn-practice']],
    ];
    const practiceAliases = {
      'combo-rim':'Clover Fern Rim Rattle down smash hitstop shift escape multihit finisher',
      'turn-practice':'dash dance running turn around skid brake stopping distance',
      'launch-review':'stock replay last hit loss KO retry Haymaker Pip Brisket',
      'ledge-lasso':'Noodle Ledge Lasso tether hook timing drift low recovery Night Mail guard',
      'ledge-wharf':'Saltwind Wharf cargo scow mail boat moving platform air jump doubles story edgeguard recovery',
      'ledge-lantern':'blast radar four players recovery basket bridge offstage map lantern viaduct',
      'clock-points':'Time Battle points knockout last three seconds final score comeback hold lead clock Pip Brisket smash roll lead change replay',
      'clock-bell':'four player timed stock match chase protect the lead last ten seconds Sudden Death',
      'poke-fern':'Fern dash attack running Hurdle Kick jump cancel forward aerial Slipstream',
      'poke-otis':'Otis dash attack running shoulder Heel Brake stomp stamp crowd control',
      'combo-reel':'Noodle Slip Lead falling forward air Loop Lift up tilt guided combo landing',
      'escape-reel':'Pip Noodle Slip Lead shield after rope defend combo landing',
      'poke-intercept':'Noodle Knot Poke Ankle Tap grounded spacing attack rush jab tilt',
      'shield-crossfire':'group fight two attacks Air Ram Quick Paw simultaneous shield Brisket Pip',
      'combo-pairs':'multiplayer four dogs pummel throw grabs pairs',
      'trump-foundry':'group multiplayer crowded ledge recovery bump three dogs furnace',
      'edge-crossing':'furnace roofs gap anti-air aerial landing',
      'ledge-cageExit':'Lowbell Foundry inspection cage open roof double jump return guard recovery shaft',
      'edge-pairs':'four player 4 player couch edgeguards teams split screen side smash throw recovery rival',
      'edge-cage':'Foundry inspection cage falling aerial anti-air up tilt block shield counter landing',
      'combo-tapes':'recording share saved mixup defend attack sequence',
      'combo-compare':'compare defenses escape reply opening gap jab counterattack jump hitstun',
      'footwork-center':'push weight roll jump crossup shoulder ground spacing', 'footwork-crawl':'Noodle Clover duck boomerang projectile skip serve', 'footwork-antiAir':'anti-air',
      'footwork-angleHigh':'up angled forward tilt', 'footwork-angleLow':'down angled forward tilt',
      'footwork-reflect':'Pip bark projectile Clover', 'footwork-returnFire':'Clover Pip projectile reflect',
      'footwork-power':'Pip Bolt Kick quick smash charged jab interrupt startup clash Brisket Body Check',
      'footwork-armor':'Brisket Haymaker armor', 'footwork-armorGrab':'Brisket armor grab',
      'footwork-cancelDash':'attack cancel', 'footwork-cancelTurn':'attack cancel',
      'spacing-bench':'platform run off short hop aerial air jump bench crossing', 'spacing-landing':'short hop full jump flick', 'spacing-fastfall':'fast fall shield',
      'platform-below':'drop through platform falling down air aerial attack stick right stick',
      'platform-top':'crouch down tilt grounded attack',
      'platform-layers':'fall through platform drop fast fall aerial landing',
      'escape-tip':'SDI smash directional influence', 'escape-close':'SDI smash directional influence',
      'launch-survival':'directional influence DI knockout', 'launch-breakaway':'hitstun cancel tumble combo escape',
      'launch-escape':'jab lock tech', 'launch-bait':'getup attack tech chase', 'launch-read':'tech chase roll reaction read mixup landing grab punish',
      'launch-stock-return':'respawn invincibility angel platform', 'launch-stock-catch':'respawn invincibility angel platform',
      'shield-kick':'Clover Disc Hook out of shield counter', 'shield-drop':'Clover Disc Hook out of shield counter',
      'shield-grab':'spot dodge roll', 'shield-strike':'perfect shield release',
      'shield-crossup':'shield grab back air out of shield cross up landing punish',
      'shield-jumpIn':'empty hop falling aerial grab', 'freshness-training':'stale moves staling',
      'freshness-drive':'launch height angle ground slide ledge side smash back air',
      'air-lastDodge':'recovery low wide directional air dodge edgeguard',
      'edge-light':'light shield firm analog trigger coverage pushback block stun corner pressure',
      'air-interrupted':'up special recovery hit reset return edgeguard',
      'air-highReturn':'offstage high recovery short hop forward aerial edgeguard rival',
      'trump-runoff':'ledge trump run off back aerial edgeguard follow up',
      'trump-escape':'ledge trump run off roll jump avoid edgeguard',
      'edge-duel':'two players couch local edge smash jab short hop finisher charge percent survival roles',
      'poke-rope':'two players couch noodle lead snap rope tip handle close range smash',
      'partner-training':'local two players sparring', 'reset-training':'free training dummy',
      'wall-ceiling':'ceiling tech under stage recovery Noodle Pip',
      'wall-spring':'late delayed wall tech jump brace stage spike saved recovery',
    };
    const practiceTitles = {'poke-rope':'Noodle’s rope tip','edge-pairs':'Four-player edgeguards','edge-duel':'Two-player edge duel','clock-points':'Last three seconds','ledge-lasso':'Last-rope return','spacing-bench':'Cross the benches','combo-rim':'Slip the rim','launch-review':'Replay a lost stock','turn-practice':'Dash reversals','combo-reel':'Slip Lead into Loop Lift','escape-reel':'Defend the landing','ledge-lantern':'Lantern return','ledge-wharf':'Overboard at Saltwind Wharf','clock-bell':'Beat the bell','shield-crossfire':'Cover both sides','poke-fern':'Hurdle Kick into forward air','poke-otis':'Heel Brake on both sides','poke-intercept':'Meet Pip’s rush','edge-crossing':'Guard the crossing','edge-cage':'Hold the cage','ledge-cageExit':'Find the open roof','combo-pairs':'Viaduct double grab','trump-foundry':'Foundry ledge scramble','roll-scout':'Teach the guard your ledge roll','reset-training':'Free training', 'shield-drop':'Punish Brisket’s Belly Drop',
      'shield-strike':'Parry or roll through a strike', 'shield-grab':'Dodge an incoming grab', 'wall-impact':'Tech a heavy impact'};
    function searchWords(value) {
      return value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    }
    const topics = {
      Movement: 'Footwork & platforms',
      Attack: 'Combos & aerials',
      Defense: 'Shields & dodges',
      Recovery: 'Ledges & wall jumps',
    };
    const groups = practiceGroups.map(([topic, family, prefix, names]) => ({
      topic, family, drills: names.map(name => {
        const id = prefix ? prefix + '-' + name : name;
        const label = practiceTitles[id] || $(id).textContent.trim();
        const keywords = searchWords([topic, family, label, practiceAliases[id] || '', id].join(' '));
        return {id, label, keywords};
      }),
    }));
    showDialog('practice', 'Find a drill',
      '<label class="practice-search">Search all drills<input id="practice-query" type="search" placeholder="Try down air, crawl, or parry" autocomplete="off"></label>' +
      '<button id="practice-back" type="button" class="utility" hidden></button>' +
      '<div id="practice-count" role="status"></div><div id="practice-results"></div>');
    const query = $('practice-query'), results = $('practice-results'), back = $('practice-back');
    let topic = '', family = '';
    function choice(container, key, value, label) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset[key] = value;
      button.textContent = label;
      container.append(button);
      return button;
    }
    function refresh() {
      const words = searchWords(query.value).split(' ').filter(Boolean);
      const searching = words.length > 0;
      $('dialog-title').textContent = searching ? 'Drill search' : family || topic || 'Find a drill';
      back.hidden = !(searching || topic);
      back.textContent = '‹ ' + (searching ? family || topic || 'All topics' : family ? topic : 'All topics');
      results.replaceChildren();
      const status = $('practice-count');
      status.textContent = '';
      if (searching) {
        let count = 0;
        for (const group of groups) {
          const found = group.drills.filter(d => words.every(word => d.keywords.includes(word)));
          if (!found.length) continue;
          const section = document.createElement('section'), title = document.createElement('h3');
          title.textContent = group.family;
          section.append(title);
          for (const d of found) choice(section,'exercise',d.id,d.label);
          results.append(section);
          count += found.length;
        }
        status.textContent = count ? count + (count === 1 ? ' drill' : ' drills') : 'No drills found.';
        if (!count) choice(results,'clear','','Clear search');
      } else if (!topic) {
        for (const [name,hint] of Object.entries(topics)) {
          const button = choice(results,'lane',name,name);
          const description = document.createElement('small');
          description.textContent = hint;
          button.append(description);
        }
      } else if (!family) {
        for (const g of groups.filter(g => g.topic === topic)) choice(results,'family',g.family,g.family);
      } else {
        const group = groups.find(g => g.topic === topic && g.family === family);
        for (const d of group.drills) choice(results,'exercise',d.id,d.label);
      }
      results.scrollTop = 0;
    }
    function clearSearch() {
      query.value = '';
      refresh();
      query.focus();
    }
    back.onclick = () => {
      if (searchWords(query.value)) return clearSearch();
      const last = family || topic;
      if (family) family = '';
      else topic = '';
      refresh();
      [...results.querySelectorAll('button')].find(b => b.dataset.family === last || b.dataset.lane === last)?.focus();
    };
    query.oninput = refresh;
    query.onkeydown = e => {
      if (e.isComposing) return;
      if (['ArrowDown','Enter'].includes(e.key)) {
        e.preventDefault();
        const first = results.querySelector('button');
        if (e.key === 'ArrowDown') first?.focus();
        else if (!e.repeat) first?.click();
      }
    };
    function visit(url,id){
      const target=new URL(url,location.href);
      // Preserve the directory in its own history entry. Neither the query
      // nor the player's other settings belong in a shareable practice URL.
      const drill={id,topic,family,query:query.value,fighter};
      try{
        history.replaceState({...history.state,drill},'', '#training/practice');
        sessionStorage.setItem('dog-fight-3.to-drill',JSON.stringify({target:target.href,at:Date.now(),fighter}));
      }catch{}
      location.href=target.href;
    }
    results.onclick = e => {
      const button = e.target.closest('button');
      if (!button) return;
      if(['poke-fern','poke-otis'].includes(button.dataset.exercise)){return visit('./pack.html?rush='+button.dataset.exercise.slice(5),button.dataset.exercise);}
      if (button.dataset.exercise==='ledge-lasso') { return visit('./pack.html?lasso=guide',button.dataset.exercise); }
      if (button.dataset.exercise==='spacing-bench') { return visit('./pack.html?bench=guide',button.dataset.exercise); }
      if (button.dataset.exercise==='combo-rim') { return visit('./pack.html?rim=attack',button.dataset.exercise); }
      if (button.dataset.exercise==='launch-review') { return visit('./pack.html?local&review=haymaker',button.dataset.exercise); }
      if (button.dataset.exercise==='clock-points') { return visit('./pack.html?bell=steal',button.dataset.exercise); }
      if (button.dataset.exercise==='clock-bell') { return visit('./pack.html?bell',button.dataset.exercise); }
      if (['combo-reel','escape-reel'].includes(button.dataset.exercise)) { return visit('./pack.html?intercept='+(button.dataset.exercise==='combo-reel'?'guide':'defend'),button.dataset.exercise); }
      if (button.dataset.exercise==='poke-intercept') { return visit('./pack.html?intercept',button.dataset.exercise); }
      if (button.dataset.exercise==='shield-crossfire') { return visit('./pack.html?crossfire',button.dataset.exercise); }
      if (button.dataset.exercise==='combo-pairs') { return visit('./pack.html?grabs',button.dataset.exercise); }
      if (button.dataset.exercise==='ledge-wharf') { return visit('./pack.html?story=wharf&opening=catch',button.dataset.exercise); }
      if (button.dataset.exercise==='ledge-lantern') { return visit('./pack.html?ledge=lantern',button.dataset.exercise); }
      if (button.dataset.exercise==='ledge-cageExit') { return visit('./pack.html?ledge=exit',button.dataset.exercise); }
      if (button.dataset.exercise==='edge-pairs') { return visit('./pack.html?local&pairs=edges',button.dataset.exercise); }
      if (button.dataset.exercise==='poke-rope') { return visit('./pack.html?local&duel=rope',button.dataset.exercise); }
      if (button.dataset.exercise==='edge-duel') { return visit('./pack.html?local&duel=edge',button.dataset.exercise); }
      if (button.dataset.exercise==='edge-cage') { return visit('./pack.html?ledge=cage',button.dataset.exercise); }
      if (button.dataset.exercise==='edge-crossing') { return visit('./pack.html?ledge=crossing',button.dataset.exercise); }
      if (button.dataset.exercise==='trump-foundry') { return visit('./pack.html?ledge',button.dataset.exercise); }
      if (button.dataset.exercise) return startExercise(button.dataset.exercise);
      if ('clear' in button.dataset) return clearSearch();
      if (button.dataset.lane) topic = button.dataset.lane;
      else family = button.dataset.family;
      refresh();
      results.querySelector('button')?.focus();
    };
    const prior=history.state?.drill;
    if(prior && location.hash==='#training/practice'){
      history.replaceState({...history.state,drill:null},'');
      topic=Object.hasOwn(topics,prior.topic)?prior.topic:'';
      family=groups.some(g=>g.topic===topic && g.family===prior.family)?prior.family:'';
      if(typeof prior.query==='string')query.value=prior.query;
    }
    refresh();
    const previous=prior && [...results.querySelectorAll('[data-exercise]')].find(b=>b.dataset.exercise===prior.id);
    (previous || results.querySelector('button') || query).focus();
  }
  function footworkFeedback(world,e) {
    const status = $('footwork-status');
    const state = e.outcome || e.phase;
    status.dataset.result = state;
    const pattern = world.footworkPractice.pattern;
    if (pattern === 'center' || pattern==='brace') {
      const result={
        heldLine:['Held the chalk · '+world.footworkPractice.distance+' px pushed','Retry unguarded and compare the distance. A fresh shield braces harder than a worn one.'],
        lostLine:['Pushed past the chalk · '+world.footworkPractice.distance+' px','Retry holding Shield before the shoulders meet, or roll through the runner.'],
        gaveRoom:['Yielded the chalk','The runner reached your mark. Hold Shield in their path or cross over and land behind them.'],
        caughtRunner:['Caught the runner','Choose a throw. Retry and compare a grab with bracing in place.'],
        crossed:['Changed sides','You landed behind the rival. Retry and try pushing through on foot.'],
        tookGround:['Took ground','You pushed the rival back. Retry and roll through them as your shoulders meet.'],
        lostGround:['Rival reached the chalk','Move forward sooner, or jump as the rival approaches and land behind them.'],
        hitFirst:['Hit landed','Retry with movement alone to compare a push with a jump or roll.']
      }[state];
      if(result)[status.textContent,$('recovery-tip').textContent]=result;
      return;
    }
    if (pattern === 'crawl') {
      const feedback = {
        castHigh:['Round Trip away', 'Get low and crawl toward Clover.'],
        under:['First pass clear', 'Keep low and move past the chalk as the disc comes back.'],
        inside:['Inside the chalk', 'Clover is lining up Skip Serve. Shield, or reach her with a tilt.'],
        castLow:['Skip Serve away', 'This shot bounces low. Hold Shield.'],
        shortCrawl:['Both passes clear · short of the chalk', 'Add a side while holding Down to gain ground under the disc.'],
        castHit:['Hit on the way out', 'Hold Down and move toward Clover.'],
        returnHit:['Clipped on the return', 'Stay low until the disc passes your ears a second time.'],
        highGuard:['Blocked the high disc', 'Try holding Down and crawling forward while the disc passes overhead.'],
        lowHit:['Skip Serve hit low', 'The bouncing serve reaches the floor. Shield it or interrupt Clover.'],
        lowGuard:['Blocked Skip Serve', 'You took ground under Round Trip and blocked the low follow-up.'],
        caughtServe:['Caught Clover', 'You reached Clover before Skip Serve could stop you.'],
        earlyHit:['Hit before the return', 'Let Round Trip pass overhead twice to practice the full approach.'],
        avoided:['Disc avoided', 'Try crawling under both passes and reaching the chalk.'],
      }[state];
      if (feedback) [status.textContent,$('recovery-tip').textContent] = feedback;
      return;
    }
    if (pattern === 'armor' || pattern === 'armorGrab') {
      const punch = pattern === 'armor';
      status.textContent = {count:'Beat ' + e.beat, go:punch ? 'Release Smash!' : 'Grab now!',
        caughtArmor:'Grabbed the planted shoulder', ordinaryGrab:'Grab landed outside the armor window',
        armoredPunch:'Jab absorbed · Haymaker landed', cleanPunch:'Haymaker landed clean',
        interruptedPunch:'Punch interrupted', blockedPunch:'Blocked Haymaker', parriedPunch:'Parried Haymaker',
        missedSwing:'No clean hit'}[state];
      if (e.outcome) $('recovery-tip').textContent = punch ?
        'Try again. Holding Smash through the jab leaves Brisket open. Release on the third light to punch through it.' :
        'Retry with Attack on the third light, then try Grab on that same beat. A catch leaves you free to pummel or throw.';
      return;
    }
    if (pattern === 'dashShield') {
      status.textContent = {
        atMark:'Hold Shield now', dashBlocked:'Dash shield · tap Grab', standingBlock:'Blocked · tap Grab',
        caughtCounter:'Caught Brisket', jumpedClear:'Brisket jumped clear', parriedApproach:'Parried Gate Check',
        ranIntoSwing:'Gate Check hit you', shortStop:'Stopped short of the chalk',
        intercepted:'You caught Brisket first', avoided:'Gate Check missed',
      }[state];
      if (state === 'dashBlocked' || state === 'standingBlock')
        $('recovery-tip').textContent = 'Keep Shield held and tap Grab during the block. Brisket will jump as soon as his swing ends.';
      else if (e.outcome) $('recovery-tip').textContent = state === 'caughtCounter'
        ? 'You have the grab. Choose a throw, or tap Run up and shield to retry on the same mark.'
        : 'Run to the chalk. Keep forward held and add Shield as Brisket swings. Tap Grab when his paw hits the shield.';
      return;
    }
    if (world.footworkPractice.discRole) {
      const pip = pattern === 'reflect';
      status.textContent = {
        cast:pip ? 'Bark now!' : 'Round Trip is away',
        reflected:pip ? 'Disc sent back!' : 'Incoming · shield now!',
        returnedHit:'Round Trip hit Clover', returnGuard:'Clover guarded the return',
        returnParry:'Clover parried the return', castParry:'Pip parried the cast',
        discHit:'Round Trip hit Pip', castGuard:'Pip guarded the cast',
        returnMiss:'The return missed', missedSwing:'No disc contact', otherHit:'Close-range hit',
      }[state];
      if (e.outcome) $('recovery-tip').textContent = pip
        ? 'Retry and compare holding Shield with tapping neutral Special just as Clover lets go of the disc.'
        : 'Retry and hold Shield when the mint streak points back at Clover. Switch sides to mirror the throw.';
      return;
    }
    if (world.footworkPractice.boost) {
      const pivot = pattern === 'boostPivot';
      status.textContent = {cancelNow:pivot ? 'Reverse + Grab' : 'Tap Grab now',
        boostCatch:'Boost grab caught the shield', boostPivotCatch:'Caught behind', regularCatch:'Regular grab',
        shortReach:world.footworkPractice.closestGap > 0 ? 'Grab fell short by ' + Math.ceil(world.footworkPractice.closestGap) + ' px' : 'Missed the grab',
        guardedDash:'Dash attack blocked', swingMiss:'Dash attack missed', groundHit:'Ground hit'}[state];
      $('recovery-tip').textContent = state === 'cancelNow' ? (pivot ? 'Press back and tap Grab.' : 'Tap Grab during the windup.') +
        (world.footworkPractice.pauseOnWindup ? ' Tap Attack again to finish the swing.' : '') :
        state === 'boostCatch' || state === 'boostPivotCatch' || state === 'regularCatch' ?
          'You have the collar. Tap Attack to pummel or choose a direction to throw.' :
          'Retry with Attack first. Tap Grab in the first two frames of the dash attack.';
      return;
    }
    if(pattern==='boostSmash'){
      const player=world.dogs[0];
      status.textContent={cancelNow:'Windup · Up + Smash',boostSmashCatch:player.lastMove+' · caught the hop',
        groundMiss:'Ground swing missed',lateSmash:'Up smash missed',otherHit:player.lastMove+' · hit'}[state];
      $('recovery-tip').textContent=state==='cancelNow'?'Release forward, hold Up and tap Smash. Tap Attack again to finish the dash attack instead.':
        state==='boostSmashCatch'?'Turn off Pause at windup and Half speed to try it at match speed.':'Retry and tap Up + Smash in the first two frames of the dash attack.';
      return;
    }
    if (pattern === 'cancelDash' || pattern === 'cancelTurn') {
      const practice = world.footworkPractice, player = world.dogs[0], dash = pattern === 'cancelDash';
      const aim = dash ? 'Up' : practice.dir > 0 ? 'Right' : 'Left';
      if (state === 'cancelNow') {
        status.textContent = window.DogFight.moves[e.moveId].label + ' · windup';
        $('recovery-tip').textContent = 'Press ' + aim + ' + Jump to switch to a rising aerial.' +
          (practice.pauseOnWindup ? ' Or release Attack and tap it again to finish the ground swing.' : '');
      } else {
        status.textContent = {risingCatch:player.lastMove + ' · caught the hop',
          backCatch:player.lastMove + ' · back air connected', otherHit:player.lastMove + ' · hit',
          airMiss:'Aerial missed', groundMiss:'Ground swing missed'}[state];
        $('recovery-tip').textContent = state === 'groundMiss' ? 'The rival cleared the swing. Retry and jump during the windup.' :
          'Turn off Pause at windup and Half speed to practice at match speed. Switch sides to mirror the opening.';
      }
      return;
    }
    if (pattern === 'angleHigh' || pattern === 'angleLow') {
      const move = world.dogs[0].lastMove;
      status.textContent = state === 'missedAngle' ? 'Miss · ' + (move || 'no swing') :
        move + (state === 'angledHit' ? (pattern === 'angleLow' ? ' · caught the recovery' : ' · caught the hop') : ' · hit');
      return;
    }
    if (pattern === 'antiAir') {
      const move = world.dogs[0].lastMove;
      status.textContent = {
        atMark:'Jump + Up Smash', slideCatch:move + ' · caught the landing',
        specialCatch:move + ' · jump-cancel special', otherCatch:move + ' · hit',
        caughtShield:'The rival landed and blocked', overshot:'Missed the landing',
      }[state];
      if (e.outcome) $('recovery-tip').textContent = {
        slideCatch:'Your up smash carried your run under the falling dog. Retry and hold Smash to see when their shield comes up.',
        specialCatch:'Your up special started during jump squat and intercepted the rival.',
        otherCatch:'You landed a hit. To slide underneath, run to the chalk and tap Jump and Up + Smash together.',
        caughtShield:'Your swing reached the shield. Retry and release Smash sooner.',
        overshot:'Retry. Run to the chalk, hold Up, then tap Jump and Smash together as the rival falls.',
      }[state];
      return;
    }
    if (pattern === 'brake' || pattern === 'pivot') {
      const move = world.dogs[0].lastMove;
      status.textContent = {
        atMark: pattern === 'brake' ? 'Brake now' : 'Turn and strike',
        slidingHit: move + (pattern === 'brake' ? ' · sliding hit' : ' · caught the chase'),
        dashHit: move + ' · dash attack', plantedHit: move + ' · planted hit', overshot: 'Missed the opening',
      }[state];
      if (e.outcome) $('recovery-tip').textContent = {
        slidingHit: 'Your tilt connected while carrying the run into its windup. Switch sides to try it the other way.',
        dashHit: 'That was your dash attack. Retry and let go of forward for a beat before aiming and tapping Attack.',
        plantedHit: 'You connected after planting your paws. Tap Attack earlier in the skid to carry speed into the swing.',
        overshot: 'Retry and start your tilt as your lead paw reaches the chalk.',
      }[state];
      return;
    }
    if (world.footworkPractice.exchange) {
      const jab=world.footworkPractice.exchange==='jab';
      $('clash-fight').hidden=!e.outcome || !$('return-fight').hidden;
      status.textContent={
        count:'Beat '+e.beat,go:jab?'Jab now':'Tap Smash now',releaseKick:'Release Smash',
        brokeThrough:'Bolt Kick won the clash',overpowered:'Jab lost the clash',
        hitFirst:jab?'Jab landed first':'Kick landed first',hitTaken:jab?'Kick landed first':'Jab landed first',
        interruptedKick:'Jab interrupted the windup',otherHit:'Different move',
        matched:'Both swings recoiled',missedSwing:'No contact',
      }[state];
      if(e.outcome)$('recovery-tip').textContent={
        interruptedKick:jab?'Your jab hit before the kick became active. Turn off the third-light pause and try a later jab.':'Brisket touched Pip during the windup. Start the kick earlier or release it sooner.',
        otherHit:jab?'Retry with Attack and leave the directions released for Body Check.':'Retry with a tap of Smash and leave the directions released for Bolt Kick.',
        brokeThrough:'Pip’s kick was active when the jab arrived. Try the exchange as Brisket.',
        overpowered:'Your jab met the active kick. Retry and jab as Pip starts to move.',
        hitFirst:jab?'Your jab reached Pip first. Turn off the third-light pause and try waiting a beat.':'You caught Brisket before the jab met your kick.',
        hitTaken:jab?'Pip reached you first. On the third light, tap Attack.':'Brisket reached you first. Tap and release Smash sooner.',
        matched:'Both swings stopped when their hitboxes met.',missedSwing:'Retry and take the swing on the third light.',
      }[state];
      return;
    }
    if (pattern !== 'bait') {
      status.textContent = {
        count: 'Beat ' + e.beat, go: pattern === 'power' ? 'Release!' : 'Swing!',
        matched: 'Paws clashed', brokeThrough: 'Breakthrough', overpowered: 'Swing beaten',
        batted: 'Disc batted away', hitTaken: 'Rival hit first', hitFirst: 'You hit first', missedSwing: 'No contact',
      }[state];
      if (e.outcome) {
        const result = {
          matched: pattern === 'power' ? 'Both swings recoiled. Start charging before the first beat.' :
            'Both dogs recoiled at the point of contact. Neither took damage.',
          brokeThrough: 'Your swing beat the rival’s and carried on.',
          overpowered: 'The stronger attack broke through your swing.',
          batted: 'Your swing knocked Clover’s disc out of play.',
          hitTaken: 'Their attack reached your dog first. Watch the chalk lights and take your swing sooner.',
          hitFirst: 'You landed a clean hit before the attacks met.',
          missedSwing: 'The attacks missed each other. Hold your ground and time your swing to the third light.',
        }[state];
        $('recovery-tip').textContent = result + ' Choose the exercise again to retry.';
      }
      return;
    }
    status.textContent = {
      tell: 'Bear Hug coming', opening: 'Grab missed · attack', caught: 'Caught',
      early: 'Hit first', late: 'Brisket recovered', clash: 'Grabs clashed', punish: 'Whiff punish',
    }[state];
    if (e.outcome)
      $('recovery-tip').textContent = {
        caught: 'Brisket caught you. Retry and reverse as your lead paw crosses the chalk.',
        early: 'You beat the grab to the punch. Retry and let his paws close on empty air.',
        late: 'You cleared Bear Hug. Turn back sooner and attack while his paws are still out.',
        clash: 'Both grabs met. Retry and let Bear Hug miss before you counter.',
        punish: 'You caught Brisket with ' + e.remaining + (e.remaining === 1 ? ' frame' : ' frames') + ' left in his recovery.',
      }[state];
  }
  function menu(records,kind,{showDialog,toLobby,fighterSheet,practiceFromCard,recoveryClinic}){
    const {fighters}=window.DogFight;
    const loss=records.list().find(({entry:e})=>e.card&&e.mode!=='local'&&e.winner!==e.side&&
      window.FightRecords.coaching(e.card,e.side));
    const game=loss?.entry,slot=game?.side;
    const tip=game&&window.FightRecords.coaching(game.card,slot);
    const dog=game?.card.players[slot].kind||(kind==='pip'?'clover':'pip');
    const teacher=['noodle','brisket','otis'].find(id=>id!==dog&&id!==kind);
    const row=(id,who,title,line)=>'<button type="button" class="training-pick" id="train-'+id+'">'+
      '<img alt="" src="'+window.DogArt.portrait(who,0)+'"><span><strong>'+title+'</strong><small>'+line+'</small></span></button>';
    showDialog('training-menu','Training',
      row('free',kind,'Free practice','Pick a partner, try moves or find a drill.')+
      row('dog',teacher,'Learn a fighter','Try a signature move and a recovery.')+
      row('loss',dog,tip?'Fix my last mistake':'Get back onstage',tip?
        fighters[dog].name+' vs '+fighters[game.card.players[1-slot].kind].name+' · '+tip.label:
        'Try a sample KO as '+fighters[dog].name+'. Your last solo loss goes here.'));
    $('train-free').onclick=toLobby;
    $('train-dog').onclick=()=>fighterSheet(kind,true);
    $('train-loss').onclick=()=>game?practiceFromCard(slot,{id:loss.id,archived:game,game,index:0}):recoveryClinic(false,false,dog);
    $('train-free').focus({preventScroll:true});
  }
  window.PracticeDirectory={show,footworkFeedback,menu};
})();
