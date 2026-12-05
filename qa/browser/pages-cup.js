const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {appendFileSync} = require('node:fs');
const {play} = require('./cup-full-run.js');
const {trial} = require('./cup-frame-times.js');
const {play:playRush} = require('./dash-back.js');
const {lastStockPractice} = require('./cup-relay.js');
const {chromium} = require('playwright-core');

const site = 'https://caleb-guyer.github.io/dog-fight-3/';
async function main() {
  const kind = process.argv[2];
  const browser = await chromium.launch({headless:true,
    executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try {
    await play(browser,kind,site);
    if(kind==='pip' || kind==='clover')await require('./ledge-strikes.js').ledgeStrike(browser,site,kind==='pip'?'fern':'otis',kind==='pip'?'keyboard':'touch');
    if(kind==='brisket' || kind==='noodle')await require('./jab-lessons.js').jabLesson(browser,site,kind==='brisket'?'fern':'otis',kind==='brisket'?'keyboard':'touch');
    if(kind==='noodle')await require('./rope-punish.js').ropeSpacing(browser,site,true);
    if(kind==='noodle')await require('./underfoot.js').underfoot(browser,site,'touch');
    if(kind==='brisket')for(const dog of ['fern','otis'])await require('./wide-returns.js').wideReturn(browser,site,dog,dog==='otis');
    if(kind==='clover')for(const touch of [false,true])await require('./bench-crossing.js').crossBenches(browser,site,touch);
    if(kind==='noodle')for(const touch of [false,true])await require('./lasso-return.js').lassoReturn(browser,site,touch);
    if(kind==='clover')for(const touch of [false,true])await require('./buzzer-finish.js').buzzerFinish(browser,site,touch);
    if(kind==='clover')await require('./shared-stock.js').fourStations(browser,site);
    if(kind==='clover')await require('./couch-keys.js').counterpickPads(browser,site);
    if(kind==='brisket')await require('./shared-stock.js').sharedStock(browser,site,true);
    if(kind==='brisket')await require('./couch-keys.js').arcadeKeys(browser,site);
    if(kind==='brisket')await require('./pack-time.js').timedCabinet(browser,site);
    if(kind==='noodle')await require('./smash-review.js').sample(browser,site,'touch');
    if (kind !== 'pip') return;
    await require('./boat-boarding.js').boarding(browser,site,true);
    await require('./special-studies.js').downAirs(browser,'keyboard',site,['fern','otis']);
    await require('./first-keys.js').firstKeys(browser,site);
    await require('./attack-reach.js').attackReach(browser,site,'keyboard');
    await require('./recovery-inset.js').recoveryInset(browser,site);
    await require('./grab-display.js').practice(browser,site);
    for(const device of ['keyboard','touch','controller']){
      await require('./rival-menu.js').rivalMenu(browser,device,site);
      await lastStockPractice(browser,device,site+'#arcade/last-stock');
      await playRush(browser,device,site);
      console.log('::notice title=Published last-stock practice::'+device+' completed fighter select, loss, retry, win and round two.');
    }
    // Use separate, real-time browser contexts for timing. The route above uses a virtual clock.
    const samples = [];
    for (let i=0;i<3;i++) samples.push(await trial(browser,site,false));
    const median = key => Number(samples.map(s=>s[key]).sort((a,b)=>a-b)[1].toFixed(1));
    const result = {navigationToMovementMs:median('firstMove'),confirmToMovementMs:median('fromConfirm'),
      frameIntervalP95Ms:median('interval'),fightCallbackP95Ms:median('callback')};
    assert(samples.every(s=>s.reads<=3),'Repeated layout measurements during the live fight');
    const notes = 'Public GitHub Pages, Pip vs Noodle on Picnic Table. Hosted Chrome '+browser.version()+
      ', Ubuntu 24.04, 390×844 viewport, 4× CPU throttling. Median of three fresh browser contexts. '+
      'Each trial entered from fighter select and measured 240 fight frames. Movement timing includes the match countdown.';
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,notes+'\n\n```json\n'+JSON.stringify({result,samples},null,2)+'\n```\n');
    console.log('::notice title=Pages Cup timing::'+JSON.stringify(result));
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);console.log('::error::'+String(error.stack).replaceAll('\n','%0A'));process.exitCode=1;});
