/* atualiza.js - avisa que saiu versao nova e troca o conteudo do programa quando a pessoa clica. So no Windows: no Mac quem faz isso e o abridor. */
(function(root){'use strict';
root.GPUP={
  /** o: {ver, dlg, toast, leave, disconnect, post, esc, box} */
  start(o){
    const b=document.createElement('button'); b.id='b-up'; b.className='hidden pri'; o.box.prepend(b); let last=null;
    const look=async()=>{ let r; try{ r=await (await fetch('/api/update')).json(); }catch(e){ r={err:'no answer'}; } last=r; const up=!!r.nova; b.classList.toggle('hidden',!up); if(up){ b.textContent='Update to '+r.nova; b.title='A new version of the program is out'; } return r; };
    b.onclick=async()=>{ const r=last; if(!r||!r.nova) return;
      if(!r.pode){ if(await o.dlg({small:true,title:'Version '+r.nova,html:'<p>This version changed a part of the program that cannot be replaced from here. Download the new file from the project page and use it instead of this one.</p>',buttons:[['Not now',null],['Open the page',1,'pri']]})) o.post('/api/site').catch(()=>0); return; }
      if(!await o.dlg({small:true,title:'Update to version '+r.nova,html:'<p>You are on '+o.esc(r.atual)+'. The program downloads the new version from our GitHub, checks the file and reloads the window. Your presets and settings stay as they are.</p><p class="mut">This updates the program on the computer. It does not touch the pedal firmware.</p>',buttons:[['Not now',null],['Update',1,'pri']]})||!await o.leave()) return;
      b.disabled=true; b.textContent='Downloading…'; let q; try{ q=await o.post('/api/update'); }catch(e){ q={}; } if(q.ok){ o.disconnect(); location.reload(); return; }
      b.disabled=false; b.textContent='Update to '+r.nova; o.toast('Not updated: '+(q.err||'no answer')+'. The program stays on version '+r.atual+'.',true); };
    fetch('/api/ok',{method:'POST',headers:{'X-Token':o.token||''}}).catch(()=>0);
    setTimeout(look,1500); return {look,button:b}; } };
})(self);
