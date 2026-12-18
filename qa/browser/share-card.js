'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const p=await browser.newPage({viewport:{width:1200,height:630}});
    await p.goto('http://127.0.0.1:8080/');
    const cards=await p.evaluate(async()=>{
      const logo=new Image();logo.src='./assets/wordmark.png';await logo.decode();
      const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=630;
      const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
      const cards=[];
      for(const [a,b,first,second,l,r,z,size] of [
        ['pip','brisket','run','idle',420,780,3.5,4],
        ['pip','brisket','pipBoltKick','brisketHaymaker',400,800,3,3],
        ['clover','noodle','run','dashStart',420,780,3.5,3],
        ['pip','brisket','idle','idle',423,777,4,3]
      ]){
        const deck=DogFight.platforms('nightmail',3);
        const y=deck[0].y;
        c.save();
        c.translate(0,495-y);
        ArenaArt.draw(c,'nightmail',3,{left:0,right:1200,top:y-495,bottom:y+135},'original',deck);
        for(const [dog,x,face,pose] of [[a,l,1,first],[b,r,-1,second]]){
          c.fillStyle='#242135';
          c.fillRect(x-90,y-4,180,7);c.fillRect(x-69,y-8,138,12);
          DogArt.draw(c,dog,x,y,{face,pose,time:.18,phase:.3,scale:z});
        }
        c.restore();
        c.drawImage(logo,(1200-181*size)/2,52,181*size,34*size);
        cards.push(canvas.toDataURL().split(',')[1]);
      }
      return cards;
    });
    cards.forEach((data,i)=>fs.writeFileSync('share-'+i+'.png',Buffer.from(data,'base64')));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
