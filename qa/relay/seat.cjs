'use strict';
const {readFileSync,writeFileSync,existsSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const {createServer,createConnection}=require('node:net');
const {chromium}=require('playwright-core');
const {createHash,X509Certificate}=require('node:crypto');
const dir=process.env.RELAY_LAB,seat=Number(process.argv[2]);
assert(process.env.GITHUB_ACTIONS==='true'&&process.env.RUNNER_OS==='Linux'&&process.getuid()!==0&&dir);
assert([1,2,3,4].includes(seat));
const address='198.51.100.'+(seat*4+2);
const interfaces=require('node:os').networkInterfaces();
assert.deepEqual(Object.keys(interfaces).sort(),['home','lo']);
assert(interfaces.home.some(n=>n.address===address));
for(const port of [8080,9001,9471]){
  createServer(local=>{
    const service=createConnection(port,'192.0.2.10');
    local.on('error',()=>service.destroy());service.on('error',()=>local.destroy());
    local.pipe(service);service.pipe(local);
  }).listen(port,'127.0.0.1');
}
(async()=>{
  for(let n=0;n<300&&!existsSync(dir+'/ready');n++)await new Promise(r=>setTimeout(r,100));
  const cert=new X509Certificate(readFileSync(dir+'/cert'));
  const spki=createHash('sha256').update(cert.publicKey.export({type:'spki',format:'der'})).digest('base64');
  const chrome=await chromium.launchServer({host:address,port:9650,headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),
    args:['--ignore-certificate-errors-spki-list='+spki,'--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  const url=new URL(chrome.wsEndpoint());
  url.hostname=address;
  writeFileSync(dir+'/seat'+seat,url.href,{mode:0o600});
  console.log('Seat '+seat+' ready');
})();
