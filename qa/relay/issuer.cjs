'use strict';
// Optional server component. Never copy this directory or its config to Pages.
const {createHmac,randomBytes}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {createServer}=require('node:http');

function issuer({origin,urls,secret,ttl=1800,limit,stun},clock=Date.now){
  const site=new URL(origin);
  if(site.origin!==origin||!(site.protocol==='https:'||site.protocol==='http:'&&site.hostname==='127.0.0.1'))
    throw Error('Use the exact HTTPS game origin without a path.');
  if(typeof secret!=='string'||!/^[0-9a-f]{64}$/.test(secret))throw Error('Use a new 32-byte secret encoded as lowercase hex.');
  if(!Array.isArray(urls)||!urls.length||urls.length>4||urls.some(s=>typeof s!=='string'||s.length>240||
    !/^turns?:[a-z0-9.-]+:\d{1,5}\?transport=(?:tcp|udp)$/.test(s)||+s.split(':')[2].split('?')[0]<1||+s.split(':')[2].split('?')[0]>65535))
    throw Error('Configure fixed TURN URLs with port and transport.');
  if(stun!==undefined&&(typeof stun!=='string'||stun.length>240||!/^stun:[a-z0-9.-]+:\d{1,5}$/.test(stun)||
    +stun.split(':')[2]<1||+stun.split(':')[2]>65535))throw Error('Check STUN URL.');
  if(!Number.isSafeInteger(ttl)||ttl<120||ttl>3600||!Number.isSafeInteger(limit)||limit<1||limit>10000)
    throw Error('Check credential lifetime and maximum issues per minute.');
  const issued=[];
  return (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Vary','Origin');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    const reject=status=>{res.writeHead(status);res.end();};
    if(req.url!=='/rooms')return reject(404);
    if(req.method!=='GET')return reject(405);
    if(req.headers.origin!==origin||req.headers.cookie||req.headers.authorization)return reject(403);
    res.setHeader('Access-Control-Allow-Origin',origin);
    // Last line of defence for one process. Enforce per-client and aggregate quotas upstream.
    const now=clock();
    while(issued.length&&issued[0]<=now-60000)issued.shift();
    if(issued.length>=limit){
      res.setHeader('Retry-After',String(Math.ceil((60000+issued[0]-now)/1000)));
      return reject(429);
    }
    issued.push(now);
    const username=Math.floor(now/1000)+ttl+':'+randomBytes(16).toString('hex');
    const credential=createHmac('sha1',secret).update(username).digest('base64');
    res.setHeader('Content-Type','application/json');
    const iceServers=[{urls,username,credential}];
    if(stun)iceServers.unshift({urls:stun});
    res.end(JSON.stringify({ttl,iceServers}));
  };
}
module.exports={issuer};
if(require.main===module){
  try{
    const config=JSON.parse(readFileSync(process.argv[2],'utf8'));
    if(!config.origin?.startsWith('https://'))throw Error();
    const secret=readFileSync(process.argv[3],'utf8').trim();
    const server=createServer({requestTimeout:5000,headersTimeout:5000},issuer({...config,secret}));
    server.maxConnections=64;
    server.listen(9471,'127.0.0.1',()=>console.log('Room credential service listening on loopback.'));
  }catch{
    console.error('Check config, secret file and permissions. Use node issuer.cjs CONFIG_FILE SECRET_FILE');
    process.exitCode=1;
  }
}
