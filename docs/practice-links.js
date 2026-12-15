/* Legacy drill bookmarks load only on a direct visit. */
(() => {
  'use strict';
  window.PracticeLinks=function(hash){
    if (hash === '#training/compare-defenses') {
      return {match:{p1:'brisket',p2:'pip',stage:'nightmail'}, drill:['combo',false,'late','strike']};
    }
    if (hash === '#training/shield-punish') {
      return {match:{p1:'brisket', p2:'pip', stage:'nightmail'}, drill:['combo', false, 'record', 'punish']};
    }
    if (hash === '#training/read-the-hop') {
      return {match:{p1:'pip', p2:'brisket', stage:'nightmail'}, drill:['combo', false, 'mix']};
    }
    if (hash === '#training/haymaker' || hash === '#training/catch-haymaker' || hash === '#training/smash-clash') {
      return {match:{p1:'brisket', p2:'pip', stage:'nightmail'}, drill:['footwork', false, hash === '#training/smash-clash' ? 'power' : hash === '#training/haymaker' ? 'armor' : 'armorGrab']};
    }
    if (hash === '#training/dash-shield' || hash === '#training/hold-center' || hash === '#training/brace') {
      return {match:{p1:'pip', p2:'brisket', stage:'nightmail'}, drill:['footwork',false,hash==='#training/brace'?'brace':hash==='#training/hold-center'?'center':'dashShield']};
    }
    if (hash === '#training/disc-reflect' || hash === '#training/disc-return') {
      return {match:{p1:'pip', p2:'clover', stage:'nightmail'}, drill:['footwork',false,hash === '#training/disc-reflect' ? 'reflect' : 'returnFire']};
    }
    if (hash === '#training/shoulder-carry') {
      return {match:{p1:'brisket', p2:'pip', stage:'nightmail'}, drill:['escape',false,'carry']};
    }
    if (hash === '#training/grab-escape') {
      return {match:{p1:'pip', p2:'brisket', stage:'nightmail'}, drill:['escape',false,'gripEscape']};
    }
    if (hash === '#training/shield-break') {
      return {match:{p1:'pip', p2:'brisket', stage:'nightmail'}, drill:['shield', false, 'breakEscape']};
    }
    if (hash === '#training/dodge-timing') {
      return {match:{p1:'clover', p2:'pip', stage:'nightmail'}, drill:['shield', false, 'dodgeTiming']};
    }
    if (hash === '#training/spot-counter') {
      return {match:{p1:'clover', p2:'brisket', stage:'nightmail'}, drill:['shield', false, 'counterGrab']};
    }
    if (hash === '#training/roll-habit') {
      return {match:{p1:'pip',p2:'brisket',stage:'picnic'}, drill:['roll',false,'scout'], left:true};
    }
    if (hash === '#training/ledge-patience') {
      return {match:{p1:'pip', p2:'brisket', stage:'picnic'}, drill:['climb',false,'patience'], left:true};
    }
    if (hash === '#training/ledge-return') {
      return {match:{p1:'pip', p2:'brisket', stage:'nightmail'}, drill:['climb',false,'rise'], left:true};
    }
    if (hash === '#training/jump-ins') {
      return {match:{p1:'pip', p2:'pip', stage:'nightmail'}, drill:['shield', false, 'yourHop']};
    }
    if (hash === '#training/blast-radar' || hash === '#training/last-stock') {
      const finish=hash==='#training/last-stock';
      return {match:{p1:'pip', p2:'clover', stage:'picnic'}, drill:['launch', false, finish ? 'lastStock' : 'survival', 1, !finish]};
    }
    if (hash === '#training/landing-buffer') {
      return {match:{p1:'brisket', p2:'pip', stage:'picnic'}, frames:true};
    }
    if (hash === '#training/corner-pressure' || hash === '#training/light-shield') {
      return {match:{p1:'pip', p2:'brisket', stage:'picnic'}, drill:['edge', false, hash === '#training/light-shield'?'light':'corner']};
    }
    if (hash === '#training/edges' || hash === '#training/ledge-catch') {
      return {match:{p1: 'brisket', p2: 'pip', stage: 'bandstand'}, drill:['edge', false, hash === '#training/ledge-catch' ? 'shortCatch' : 'lip']};
    }
    if (hash === '#training/footstools') {
      return {match:{stage:'picnic'}, drill:['spacing', false, 'footstool']};
    }
    if (hash === '#training/wall-jumps' || hash === '#training/impact-tech' || hash === '#training/ceiling-tech' || hash === '#training/wall-spring') {
      return {match:{p1:'pip', p2:'brisket', stage:'laundry'}, drill:['wall', false, 'left', hash === '#training/wall-spring' ? 'spring' : hash === '#training/ceiling-tech' ? 'ceiling' : hash === '#training/impact-tech' ? 'impact' : 'pip']};
    }
    if (hash === '#training/spike-impact') {
      return {match:{p1:'pip', p2:'noodle', stage:'picnic'}, drill:['launch', false, 'spikeFloor', 1, 'impact']};
    }
    if (hash === '#training/crawl') {
      return {match:{p1:'noodle', p2:'clover', stage:'picnic'}, drill:['footwork',false,'crawl']};
    }
    if (hash === '#training/read-the-tech') {
      return {match:{p1:'pip',p2:'clover',stage:'picnic'}, drill:['launch',false,'readTech']};
    }
    if (hash === '#training/get-up') {
      return {match:{p1:'pip', p2:'clover', stage:'picnic'}, drill:['launch', false, 'bait']};
    }
    if (hash === '#training/boost-grab' || hash === '#training/dash-up-smash') {
      return {match:{p1:'brisket', p2:'pip', stage:'picnic'}, drill:['footwork',false,hash==='#training/boost-grab'?'boostGrab':'boostSmash']};
    }
    if (hash === '#training/attack-cancel') {
      return {match:{p1:'noodle', p2:'pip', stage:'nightmail'}, drill:['footwork', false, 'cancelDash']};
    }
    if (hash === '#training/angled-tilts') {
      return {match:{p1:'noodle', p2:'pip', stage:'picnic'}, drill:['footwork', false, 'angleHigh']};
    }
    if (hash === '#training/braking' || hash === '#training/catch-the-landing') {
      return {match:{p2: 'pip', stage: 'picnic'}, drill:['footwork', false, hash === '#training/braking' ? 'brake' : 'antiAir']};
    }
    if (/^#training\/turn\/(pip|brisket|noodle|clover|fern|otis)$/.test(hash)) {
      return {match:{p1:hash.split('/')[2],p2:'brisket',stage:'nightmail',form:'flat'}, drill:['turn']};
    }
    if (hash === '#training/breakaway') {
      return {match:{p1:'clover',p2:'pip',stage:'nightmail'}, drill:['launch',false,'breakaway']};
    }
    if (hash === '#training/tumble') {
      return {match:{p1:'pip', p2:'brisket', stage:'picnic'}, drill:['launch', false, 'juggle']};
    }
    if (hash === '#training/rapid-jab' || hash === '#training/escape-flurry') {
      return {match:{p1:'pip',p2:'brisket',stage:'nightmail'}, drill:['combo',false,hash === '#training/rapid-jab' ? 'flurry' : 'escapeFlurry']};
    }
    if (hash === '#training/combos') {
      return {match:{p1: 'clover', p2: 'pip', stage: 'picnic'}, drill:['combo', false, 'example']};
    }
    if (hash === '#training/ferry') {
      return {match:{p1:'brisket', p2:'pip', stage:'canal'}, drill:['platform', false, 'ferry']};
    }
    if (hash === '#training/pick-your-landing') {
      return {match:{p1:'pip', p2:'brisket', stage:'bandstand'}, drill:['platform', false, 'layers']};
    }
    if (hash === '#training/shield-drop') {
      return {match:{p1: 'brisket', p2: 'pip', stage: 'bandstand'}, drill:['platform', false, 'shield-drop']};
    }
    if (hash === '#training/runoff-trump' || hash === '#training/escape-runoff') {
      return {match:{p1:'pip',p2:'brisket',stage:'nightmail'}, drill:['trump',false,hash==='#training/runoff-trump'?'runoff':'escape'], left:true};
    }
    if (hash === '#training/beat-the-edgeguard') {
      return {match:{p1:'pip',p2:'brisket',stage:'picnic'}, drill:['air',false,'highReturn'], left:true};
    }
    if (/^#training\/interrupted-return(?:\/(pip|brisket|noodle|clover|fern|otis))?$/.test(hash)) {
      return {match:{p1:hash.split('/')[2] || 'pip',p2:'noodle',stage:'nightmail'}, drill:['air',false,'interrupted'], left:true};
    }
    if (/^#training\/last-dodge(?:\/(pip|brisket|noodle|clover|fern|otis))?$/.test(hash)) {
      return {match:{p1:hash.split('/')[2] || 'pip', p2:'brisket', stage:'nightmail'}, drill:['air', false, 'lastDodge', false], left:true};
    }
    if (hash === '#training/launch-height') {
      return {match:{p1:'pip', p2:'brisket', stage:'nightmail'}, drill:['freshness', false, 'drive']};
    }
    if (hash === '#training/rage') {
      return {match:{p1: 'brisket', p2: 'pip', stage: 'nightmail'}, drill:['freshness', false, 'rage']};
    }
    if (/^#training\/sweet-spots(?:\/(pip|brisket|noodle|clover|fern|otis))?$/.test(hash)) {
      return {match:{p1:hash.split('/')[2] || 'noodle', p2:'brisket', stage:'nightmail'}, drill:['spacing', false, 'sweet']};
    }
    if (hash === '#training/fast-fall') {
      return {match:{p1:'noodle', p2:'pip', stage:'nightmail'}, drill:['spacing', false, 'fastfall']};
    }
    if (hash === '#training/jump-in-damage') {
      return {match:{p1:'pip', p2:'brisket', stage:'nightmail'}, drill:['spacing', false, 'airPower']};
    }
    if (hash === '#training/short-hops' || hash === '#training/flick-jump') {
      return {match:{p1: 'pip', p2: 'brisket', stage: 'picnic'}, drill:['spacing', false, 'landing',undefined,hash==='#training/flick-jump'?'flick':undefined]};
    }
    if (hash === '#training/landing-cancel') {
      return {match:{p1: 'brisket', p2: 'pip', stage: 'picnic'}, drill:['spacing', false, 'cancel']};
    }
    return null;
  };
})();
