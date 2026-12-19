'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
async function read(url){
  const started=Date.now();
  await new Promise(done=>{
    const ws=new WebSocket(url,'bluewing');
    ws.binaryType='arraybuffer';
    const timer=setTimeout(()=>{console.log('Timed out',url);ws.close();done()},8500);
    ws.onopen=()=>ws.send(Uint8Array.of(0,0,...new TextEncoder().encode('revision 3')));
    ws.onmessage=e=>{
      const b=new Uint8Array(e.data);
      if(b[0]===0&&b[1]===0){
        console.log('Welcome',url,Date.now()-started,!!b[2],JSON.stringify(new TextDecoder().decode(b.slice(b[2]?5:3,1100))));
        ws.close();
      }else if(b[0]===176)ws.send(Uint8Array.of(144));
      else if(b[0]===192)ws.send(Uint8Array.of(160,...new TextEncoder().encode('Dog Fight 3 Web client')));
    };
    ws.onclose=e=>{clearTimeout(timer);console.log('Closed',url,e.code);done();};
    ws.onerror=e=>console.log('Unable to connect',url,e.message);
  });
}
(async()=>{for(const site of ['wss://server1.dark-wire.com/','wss://server2.dark-wire.com:6400/'])await read(site);})();
