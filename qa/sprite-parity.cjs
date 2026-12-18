'use strict';
// Compare raw sprite pixels before and after minification. No real canvas or browser needed.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
global.window=globalThis;
require('../docs/engine.js');
require('../docs/roster.js');
global.document={createElement(name){
  assert.equal(name,'canvas');
  return {getContext(){return {
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:img=>{this.pixels=img.data;}
  };}};
}};
function art(path,source){
  let code=fs.readFileSync(require.resolve('../docs/'+path),'utf8');
  if(source)code=code.replace('window.DogArt =','window.samplePoses=poses;window.DogArt =');
  Function(code)();
  return DogArt;
}
test('every pose retains its pixels, offsets and wrist anchors in the shipped sprite bundle',()=>{
  const source=art('fighters-art.js',true),packed=art('runtime/fighters-art.js',false);
  const seen=new Map();
  let image,samples=0;
  const ctx={save(){},restore(){},translate(){},scale(){},drawImage(canvas,...box){image={canvas,box};}};
  assert(samplePoses.length>100);
  for(const dog of Object.keys(DogFight.fighters))for(const pose of samplePoses){
    for(let i=0;i<=16;i++){
      const phase=i/16,opts={pose,phase,time:i*.071,backRoll:!!(i%2),dodgeX:Math.cos(i*Math.PI/4),dodgeY:Math.sin(i*Math.PI/4)};
      source.draw(ctx,dog,0,0,opts);
      const frame=image;
      packed.draw(ctx,dog,0,0,opts);
      const key=dog+' '+pose+' '+i;
      assert.deepEqual(frame.box,image.box,key);
      if(!seen.has(frame.canvas)){
        assert(frame.canvas.pixels.length>0,key);
        assert.deepEqual(frame.canvas.pixels,image.canvas.pixels,key);
        seen.set(frame.canvas,image.canvas);
      }else assert.equal(seen.get(frame.canvas),image.canvas,key);
      for(const side of ['front','rear'])assert.deepEqual(source.pawPoint(dog,pose,phase,side),packed.pawPoint(dog,pose,phase,side),key);
      samples++;
    }
  }
  console.log('Compared',samples,'samples with',seen.size,'unique frames',samplePoses.length,'poses');
});
