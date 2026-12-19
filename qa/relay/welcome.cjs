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
        if(!b[2])return ws.close();
        ws.send(Uint8Array.of(0,1,...new TextEncoder().encode('DogFight3QA'+Math.floor(Math.random()*10000000))));
        setTimeout(()=>ws.close(),5000);
      }else if(b[0]===16 && b[1]<2){
        console.log('Service note',b[1],JSON.stringify(new TextDecoder().decode(b.slice(2,1024))));
      }else if(b[0]===0&&b[1]===1){
        console.log('Name accepted',!!b[2]);
      }else if(b[0]===176)ws.send(Uint8Array.of(144));
      else if(b[0]===192)ws.send(Uint8Array.of(160,...new TextEncoder().encode('Dog Fight 3 Web client')));
    };
    ws.onclose=e=>{clearTimeout(timer);console.log('Closed',url,e.code);done();};
    ws.onerror=e=>console.log('Unable to connect',url,e.message);
  });
}
(async()=>{for(const site of ['wss://server1.dark-wire.com/','wss://server2.dark-wire.com:6400/'])await read(site);})();
