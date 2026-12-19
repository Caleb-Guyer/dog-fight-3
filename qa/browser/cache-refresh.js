'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const base='http://127.0.0.1:8080/dog-fight-3/';
const work=fs.mkdtempSync(path.join(process.env.RUNNER_TEMP,'df3-stage-'));
const candidate=path.resolve('docs'),stage=path.join(work,'docs');
const endpoint='https://relay.example.invalid/rooms';
fs.cpSync(candidate,stage,{recursive:true});
const file=path.join(stage,'online.js');
const online=fs.readFileSync(file,'utf8');
assert(online.includes("const relayIssuer = '';"));
fs.writeFileSync(file,online.replace("const relayIssuer = '';", "const relayIssuer = '"+endpoint+"';"));
execFileSync(process.execPath,['tools/build-runtime.cjs',stage],{stdio:'inherit'});
execFileSync(process.execPath,['tools/build-runtime.cjs',stage,'--check'],{stdio:'inherit'});
const build=root=>fs.readFileSync(root+'/index.html','utf8').match(/data-build="([^"]+)"/)[1];
assert.notEqual(build(stage),build(candidate));
let dir=candidate,requests=[];
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png'};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,base),name=url.pathname;
  const file=path.resolve(dir,name.slice('/dog-fight-3/'.length)||'index.html');
  if(!name.startsWith('/dog-fight-3/')||!file.startsWith(dir+'/')||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end();
  requests.push(name);
  const ext=path.extname(file);
  res.setHeader('Content-Type',types[ext]||'application/octet-stream');
  res.setHeader('Cache-Control',ext==='.html'?'no-store':'public,max-age=7200');
  fs.createReadStream(file).pipe(res);
});
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  const failures=[],errors=[];
  try{
    for(const mode of ['group','duel']){
      for(const initial of [candidate,stage]){
        const page=await browser.newPage();
        page.setDefaultTimeout(13000);
        page.on('pageerror',e=>errors.push(e.message));
        // Routing would turn off the browser cache. Intercept only the placeholder
        // credential request in script. No grant or external service is involved.
        await page.addInitScript(endpoint=>{
          const real=window.fetch;
          window.grants=0;
          window.fetch=(url,...args)=>{
            if(url!==endpoint)return real.call(window,url,...args);
            window.grants++;
            return Promise.resolve(new Response('',{status:503}));
          };
        },endpoint);
        const samples=[];
        for(const root of [initial,initial===stage?candidate:stage,initial]){
          // Leave the previous document. Reusing a hash URL on the same page
          // can be a fragment traversal without any HTML request at all.
          await page.goto('about:blank');
          dir=root;requests=[];
          await page.goto(base+(mode==='group'?'pack.html':'index.html#online/duel'));
          await page.locator(mode==='group'?'#create':'#online-join').waitFor();
          await page.waitForFunction(()=>!!window.DogOnline);
          assert.equal(await page.locator('html').getAttribute('data-build'),build(root));
          const sample=await page.evaluate(async()=>{
            const room={};
            const direct=await new Promise(resolve=>DogOnline.preparePeer(room,opts=>resolve(!!opts.secure&&!opts.config)));
            DogOnline.cancelPeerSetup(room);
            const url=[...document.scripts].find(s=>s.src.includes('/online.js?')).src;
            return {version:new URL(url).search,grants,direct};
          });
          const warm=!requests.includes('/dog-fight-3/runtime/engine.js');
          if(sample.grants!==Number(root===stage)||!sample.direct||warm!==!!samples.length)failures.push([mode,samples.length]);
          samples.push({configured:root===stage,warm,...sample});
        }
        console.log('::notice::'+JSON.stringify({mode,build:build(candidate),samples}));
        await page.context().close();
      }
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(failures,[]);
  }finally{await browser.close();}
}
server.listen(8080,'127.0.0.1',()=>run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close()));
