'use strict';
// Entirely in memory. The browser job separately verifies real TLS requests and accepted TURN allocations.
const {issuer}=require('./issuer.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const secret=randomBytes(32).toString('hex');
const origin='https://example.invalid';
const config={origin,secret,ttl:300,limit:2,stun:'stun:relay.invalid:3478',
  urls:['turn:relay.invalid:3478?transport=udp','turns:relay.invalid:443?transport=tcp']};
function call(server,req={}){
  const headers={};
  let status=200,body;
  server({url:'/rooms',method:'GET',headers:{origin},...req},{
    setHeader(k,v){headers[k]=v;},writeHead(s){status=s;},end(v){body=v;}
  });
  assert.equal(headers['Cache-Control'],'no-store');
  return {headers,status,body};
}
test('credentials are ephemeral, unique and scoped to the configured relay list',()=>{
  const server=issuer(config,()=>2000000);
  const {headers,body}=call(server);
  assert.equal(headers['Access-Control-Allow-Origin'],origin);
  assert.equal(headers['Content-Type'],'application/json');
  assert(!body.includes(secret));
  const {ttl,iceServers:[stun,turn]}=JSON.parse(body);
  assert.equal(ttl,300);
  assert.equal(stun.urls,config.stun);
  assert.deepEqual(turn.urls,config.urls);
  assert.match(turn.username,/^2300:[0-9a-f]{32}$/);
  assert(turn.credential);
  const other=JSON.parse(call(server).body).iceServers[1];
  assert.notEqual(other.username,turn.username);
  assert.notEqual(other.credential,turn.credential);
});
test('unrecognized origins and private or ambiguous requests are refused without a grant',()=>{
  const server=issuer(config);
  for(const req of [{headers:{}},{headers:{origin:origin+'.example'}},{headers:{origin,cookie:'a=b'}},
    {headers:{origin,authorization:'unused'}},{url:'/rooms?code=example'},{method:'POST'}]){
    const got=call(server,req);
    assert(got.status>=400);
    assert.equal(got.headers['Access-Control-Allow-Origin'],undefined);
    assert.equal(got.body,undefined);
  }
  assert.equal(call(server).status,200);
});
test('the rolling limit rejects excess issuance and releases one slot at a time',()=>{
  let now=0;
  const server=issuer(config,()=>now);
  assert.equal(call(server).status,200);
  now=1000;assert.equal(call(server).status,200);
  const denied=call(server);
  assert.equal(denied.status,429);assert.equal(denied.headers['Retry-After'],'59');
  assert.equal(denied.body,undefined);
  now=60000;assert.equal(call(server).status,200);assert.equal(call(server).status,429);
  now+=1000;assert.equal(call(server).status,200);
});
test('configuration cannot use a missing secret, endpoint overrides or an unlimited grant count',()=>{
  for(const invalid of [{secret:undefined},{secret:'short'},{origin:'*'},{origin:'http://game.invalid'},
    {origin:origin+'/game/'},{limit:undefined},{limit:0},{ttl:90},{ttl:3601},{stun:'turn:relay.invalid:1'},
    {urls:[]},{urls:['turn:any:65536?transport=tcp']},{urls:['https://other.invalid/']}])
    assert.throws(()=>issuer({...config,...invalid}));
});
