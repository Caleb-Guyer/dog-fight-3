// Shared by the two fight screens. Settings never change an input binding.
(() => {
  'use strict';
  const key='dog-fight-3.touch.v1';
  const preset={left:false,size:100,opacity:100};
  const sizes=[85,100,115],levels=[60,80,100];
  let choice;
  function read(){
    let raw;
    try{raw=JSON.parse(localStorage.getItem(key));}catch{}
    choice={left:raw?.left===true,size:sizes.includes(raw?.size)?raw.size:100,
      opacity:levels.includes(raw?.opacity)?raw.opacity:100};
  }
  const style=document.createElement('style');
  style.textContent=`
  @media(pointer:coarse){
    .touch-pad,#touch{direction:var(--pad-side,ltr)}
    .touch-pad>div,#touch>div{direction:ltr;opacity:var(--pad-alpha,1);min-width:0}
    .touch-pad button:active,#touch button:active{border-color:#fff4ca;background:#79503c}
    #touch{left:max(1%,env(safe-area-inset-left));right:max(1%,env(safe-area-inset-right));
      bottom:calc(5rem + env(safe-area-inset-bottom));gap:6px}
    #touch>div{grid-template-columns:repeat(2,minmax(0,1fr));width:min(34%,calc(132px * var(--pad-size,1)))}
    #touch>div+div{grid-template-columns:repeat(3,minmax(0,1fr));width:min(64%,calc(225px * var(--pad-size,1)))}
    #touch button{min-width:0;padding-inline:1px;font-size:clamp(11px,3.4vw,14px);min-height:clamp(34px,calc(44px * var(--pad-size,1)),14dvh)}
    #touch [data-key=attack]{background:#854d36e6;border-color:#f6ca7c}
    #stock-review #touch{bottom:3px}
    .touch-pad .dpad,.touch-pad .touch-actions{gap:4px}
    .touch-pad .touch-actions button{min-width:0}
    .touch-pad .dpad{grid-template-rows:repeat(3,clamp(32px,calc(35px * var(--pad-size,1)),16dvh))}
    .touch-pad .touch-actions{grid-template-rows:repeat(2,clamp(34px,calc(41px * var(--pad-size,1)),19dvh))}
    .touch-editor{margin:.45rem 0}
    .touch-editor>button{width:100%;min-height:38px}
    .touch-choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:6px}
    .touch-choices button{min-width:0;min-height:40px;white-space:normal}
    .touch-choices output{grid-column:1/-1;font-weight:bold}
    .touch-choices output:empty{display:none}
  }
  @media(pointer:coarse) and (orientation:landscape){
    .touch-pad .dpad{grid-template-columns:repeat(3,minmax(0,calc(45px * var(--pad-size,1))))}
    .touch-pad .touch-actions{grid-template-columns:repeat(4,minmax(0,calc(65px * var(--pad-size,1))))}
  }
  @media(pointer:coarse) and (orientation:portrait){
    #match .touch-pad .dpad{grid-template-rows:repeat(3,clamp(34px,calc(5.6dvh * var(--pad-size,1)),65px))}
    #match .touch-pad .touch-actions{grid-template-rows:repeat(3,clamp(35px,calc(5.7dvh * var(--pad-size,1)),64px))}
    #match .touch-pad .touch-actions button{font-size:clamp(10px,3.05vw,14px)}
    #match .touch-pad .touch-actions{justify-self:var(--action-end,end)}
    #match .touch-pad .dpad{justify-self:var(--pad-end,start)}
  }`;
  document.head.append(style);
  function render(){
    const root=document.documentElement.style;
    root.setProperty('--pad-side',choice.left?'rtl':'ltr');
    root.setProperty('--action-end',choice.left?'start':'end');
    root.setProperty('--pad-end',choice.left?'end':'start');
    root.setProperty('--pad-size',choice.size/100);
    root.setProperty('--pad-alpha',choice.opacity/100);
    const set=document.getElementById('touch-choices');
    if(!set)return;
    set.querySelector('[data-edit=side]').textContent='Move · '+(choice.left?'Right':'Left');
    set.querySelector('[data-edit=size]').textContent='Size · '+choice.size+'%';
    set.querySelector('[data-edit=opacity]').textContent='Opacity · '+choice.opacity+'%';
  }
  function install(){
    const box=document.getElementById('dialog-body');
    let target=document.querySelector('#break .fight-settings');
    if(box){
      if(!['pause','controls','options'].includes(document.getElementById('dialog').dataset.view))return;
      target=box.querySelector('.option-list, .dialog-actions')||box;
    }
    if(!target || document.getElementById('touch-choices'))return;
    const block=document.createElement('div');
    block.className='touch-editor';
    block.innerHTML='<button type="button" id="edit-touch" class="utility" aria-controls="touch-choices" aria-expanded="false">Touch controls</button>'+
      '<div id="touch-choices" class="touch-choices" hidden>'+
      ['side','size','opacity','reset'].map(k=>'<button type="button" class="utility" data-edit="'+k+'">'+(k==='reset'?'Reset touch':'')+'</button>').join('')+
      '<output aria-live="polite"></output></div>';
    const open=block.firstElementChild,list=block.lastElementChild;
    block.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      e.stopPropagation();
      if(b===open){
        list.hidden=!list.hidden;open.setAttribute('aria-expanded',String(!list.hidden));
        if(!list.hidden)block.scrollIntoView({block:'nearest'});
        return;
      }
      const k=b.dataset.edit,values=k==='size'?sizes:levels;
      if(k==='reset')choice={...preset};
      else if(k==='side')choice.left=!choice.left;
      else choice[k]=values[(values.indexOf(choice[k])+1)%values.length];
      let message=k==='reset'?'Touch controls reset.':'';
      try{localStorage.setItem(key,JSON.stringify(choice));}
      catch{message='Storage unavailable. These changes last until you leave.';}
      list.querySelector('output').textContent=message;render();
    };
    if(target===box)box.append(block);
    else if(target.classList.contains('option-list'))target.prepend(block);
    else target.after(block);
    render();
  }
  addEventListener('storage',e=>{if(!e.key||e.key===key){read();render();}});
  read();render();install();
  window.TouchPanel=install;
})();
