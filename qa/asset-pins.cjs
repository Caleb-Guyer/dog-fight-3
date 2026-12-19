'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const read=name=>readFileSync(path.join(__dirname,'../docs',name),'utf8');
const hash=name=>createHash('sha256').update(read(name)).digest('hex').slice(0,16);
const runtime=read('runtime/app.js');
const pinned=new Map([...runtime.matchAll(/['"](?:\.\/)?([a-z][a-z0-9-]*\.(?:js|css))\?v=([0-9a-f]+)['"]/g)].map(m=>m.slice(1)));
test('every deferred menu script and stylesheet has the revision of its actual file',()=>{
  const files=new Set([...read('app.js').matchAll(/['"](?:\.\/)?([a-z][a-z0-9-]*\.(?:js|css))['"]/g)].map(m=>m[1]));
  assert.deepEqual(new Set(pinned.keys()),files);
  assert(files.size>=42);
  for(const name of files)assert.equal(pinned.get(name),hash(name),name);
  for(const name of ['practice-menu.css','versus-select.css','online.css','replays.css','pack-touch.js','stage-music.js','online.js'])
    assert(files.has(name));
});
test('Duel and Group load the same version of every shared, deferred file',()=>{
  const pack=read('pack.html');
  const common=[...pinned.keys()].filter(name=>pack.includes('./'+name+'?v='));
  assert(common.includes('online.js'));assert(common.includes('score.js'));
  for(const name of common)assert(pack.includes('./'+name+'?v='+pinned.get(name)+'"'),name);
  assert(read('index.html').includes('./runtime/app.js?v='+hash('runtime/app.js')+'"'));
});
