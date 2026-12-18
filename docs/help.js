(() => {
  'use strict';
  const $=id=>document.getElementById(id),build=document.documentElement.dataset.build;
  const from=new URLSearchParams(location.search).get('from');
  if(from==='online'||from==='duel'){
    $('back').href=from==='online'?'./pack.html':'./index.html#online/duel';
    $('back').textContent='‹ Fighter select';
    $('mode').value=from==='online'?'Online group':'Online duel';
  }else if(from==='options'){
    $('back').href='./index.html#options';$('back').textContent='‹ Options';
  }
  $('version').textContent='Dog Fight 3 · Build '+build;
  // Only include known options. The URL, nickname, room code, stored saves
  // and controller IDs never belong in the report or in a public issue URL.
  const steps=[];
  function report(){
    const agent=navigator.userAgent;
    const browser=/Edg\//.test(agent)?'Edge':/Firefox/.test(agent)?'Firefox':/Chrome/.test(agent)?'Chrome':/Safari/.test(agent)?'Safari':'Browser';
    $('report-line').value=['Dog Fight 3 '+build,...['mode','arena','rules','input'].map(id=>$(id).value),browser,innerWidth+'×'+innerHeight].join(' · ')+
      (steps.length?'\n'+steps.join(' → '):'')+($('problem').value?'\n'+$('problem').value:'');
    if($('share-reading').checked && !$('include-reading').hidden)
      $('report-line').value+='\n'+[...$('readings').children].map(p=>p.textContent).join('\n');
    $('undo-step').disabled=!steps.length;
    $('add-step').disabled=steps.length>=12;
    $('copy-note').textContent='Nothing is sent automatically. Google Forms accepts feedback without sign-in. GitHub issues are public.';
  }
  $('add-step').onclick=()=>{steps.push($('step').value);report();};
  $('undo-step').onclick=()=>{steps.pop();report();};
  $('report').addEventListener('change',report);
  addEventListener('resize',report);report();
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('report-line').value);$('copy-note').textContent='Copied. Paste the details into your report.';}
    catch{$('report-line').focus();$('report-line').select();$('copy-note').textContent='Copy the selected text with your device’s Copy command.';}
  };

  const message=text=>{$('notice').textContent=text;};
  const dialog=$('confirm');
  let action;
  function ask(question,detail,verb,apply){
    $('question').textContent=question;$('detail').textContent=detail;$('apply').textContent=verb;
    action=apply;dialog.returnValue='cancel';dialog.showModal();
  }
  dialog.onclose=()=>{
    const run=action;action=null;
    if(dialog.returnValue!=='yes' || !run)return;
    try{const note=run();refresh();message(note);}
    catch(e){
      refresh();
      message(e.message?.startsWith('This save changed')?e.message:'Could not change that save. Check storage space and browser permissions.');
    }
  };
  const desk=window.SaveDesk;
  if(!desk){message('Save tools could not load. Reload this page to try again.');return;}
  const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
  function entry(slot,restore=false){
    const row=make('div','');row.className='entry';
    const title=make('div','');title.append(make('strong',slot.label),
      make('span',slot.value===undefined?'Unreadable save':slot.describe(slot.value)));
    const verb=restore?'Restore':'Clear',button=make('button',verb);
    button.setAttribute('aria-label',verb+' '+slot.label);
    button.onclick=()=>{
      let before;
      try{before=restore?localStorage.getItem(desk.prefix+slot.key):slot.text;}
      catch{message('This browser has blocked storage.');return;}
      ask(verb+' '+slot.label+'?',restore?(before===null?'Save this entry on this device?':'This replaces your current '+slot.label+' progress on this device.') :
        'This erases this slot on this device. Download a backup first if you want to keep it.',verb,()=>{
        desk.change(localStorage,slot.key,before,restore?slot.value:null,slot.playedAt);
        return slot.label+(restore?' restored.':' cleared.');
      });
    };
    row.append(title,button);return row;
  }
  function refresh(){
    $('list').replaceChildren();
    try{
      const {entries,damaged}=desk.inventory(localStorage);
      $('backup').disabled=!entries.length;
      for(const key of ['open','controls','names'])$(key).disabled=false;
      for(const slot of [...entries,...damaged])$('list').append(entry(slot));
      message(damaged.length?'Unreadable entries are skipped in backups.':entries.length?'Only progress listed here is backed up.':'No saved progress in this browser yet.');
    }catch{
      message('Storage is blocked. Allow site data and reload this page.');
      for(const key of ['backup','open','controls','names'])$(key).disabled=true;
    }
  }
  $('backup').onclick=()=>{
    try{
      const {text,damaged}=desk.backup(localStorage);
      const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
      const a=make('a','');a.download='Dog-Fight-3-'+new Date().toISOString().slice(0,10)+'.json';a.href=url;
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      message(damaged.length?'Backup requested. Unreadable saves were skipped.':'Backup requested. Check your downloads.');
    }catch{message('Could not prepare a backup. Check storage permissions.');}
  };
  function closeImport(){$('restore').hidden=true;$('choices').replaceChildren();$('file').value='';}
  $('cancel-import').onclick=()=>{closeImport();refresh();$('open').focus();};
  $('open').onclick=()=>{$('file').click();};
  $('file').onchange=async()=>{
    const file=$('file').files[0];if(!file)return;
    closeImport();
    try{
      if(file.size>256000)throw Error();
      const saves=desk.preview(await file.text());
      $('choices').replaceChildren(...saves.map(slot=>entry(slot,true)));
      $('restore').hidden=false;message('Backup opened. No saves changed.');
      $('choices').querySelector('button').focus();
    }catch{message('Could not read this progress backup. No saves changed.');}
  };
  for(const [id,label,keys] of [
    ['names','Clear player tags',['tag.0','tag.1','tag.2','tag.3']],
    ['controls','Reset controls',['controls','couch.layout.0','couch.layout.1','couch.layout.2','couch.layout.3']]
  ]){
    $(id).onclick=()=>ask(label+'?',id==='names'?'This removes the current nicknames for P1 to P4. Saved player profiles stay intact.':
      'Return the two keyboard layouts, controller mappings and couch assignments to defaults. Saved player profiles stay intact.',
      id==='names'?'Clear':'Reset',()=>{
        for(const key of keys)localStorage.removeItem(desk.prefix+key);
        return id==='names'?'Player tags cleared.':'Controls reset.';
      });
  }
  window.addEventListener('storage',refresh);
  refresh();
})();
