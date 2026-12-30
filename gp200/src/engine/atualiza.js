/* atualiza.js - avisa que saiu versao nova e troca o programa quando a pessoa clica. So no Windows: no Mac quem faz isso e o abridor.
   Ate a 2.16 o .exe so sabia trocar a tela: ficava antigo por baixo, sem as funcoes novas. r.exe e a versao do .exe; quem nao responde isso e um desses. */
(function(root){'use strict';
const menor=(a,b)=>{ const [x,y]=[a,b].map(v=>v.split('.').map(Number)); return x[0]-y[0]||x[1]-y[1]; };
root.GPUP={
  /** o: {ver, dlg, toast, leave, disconnect, post, esc, box} */
  start(o){
    const b=document.createElement('button'); b.id='b-up'; b.className='hidden pri'; o.box.prepend(b); let last=null;
    const rotulo=r=>r.nova?'Update to '+r.nova:'Finish update';
    const look=async()=>{ let r; try{ r=await (await fetch('/api/update')).json(); }catch(e){ r={err:'no answer'}; } last=r; r.velho=!!r.atual&&!r.exe; r.meio=r.velho||!!r.exe&&menor(r.exe,r.atual)<0;
      const up=!!r.nova||r.meio; b.classList.toggle('hidden',!up); if(up){ b.textContent=rotulo(r); b.title=r.nova?'A new version of the program is out':'The screen is up to date, but the program file is still old'; } return r; };
    const baixar=async r=>{ if(await o.dlg({small:true,title:'Download the program one last time',html:'<p>Your screen is new, but the program file (.exe) is still old. That is why some features, such as opening plugins, are off.</p><p>On the page that opens, download the <b>Windows</b> file for your pedal, close this program and open the new file. Your presets and settings stay.</p><p class="mut">After that, the update button replaces the whole program by itself.</p>',buttons:[['Not now',null],['Open the page',1,'pri']]})) o.post('/api/site').catch(()=>0); };
    b.onclick=async()=>{ const r=last; if(!r||!r.nova&&!r.meio) return; if(r.velho&&(!r.nova||!r.pode)) return baixar(r);
      const v=r.nova||r.atual; if(!await o.dlg({small:true,title:'Update to version '+v,html:'<p>The program downloads the new version from our GitHub, checks the file and reopens by itself. Your presets and settings stay as they are.</p><p class="mut">This updates the program on the computer. It does not touch the pedal firmware.</p>',buttons:[['Not now',null],['Update',1,'pri']]})||!await o.leave()) return;
      b.disabled=true; b.textContent='Downloading…'; let q={};
      if(!r.velho){ try{ q=await o.post('/api/programa'); }catch(e){ q={}; } if(q.ok){ b.textContent='Reopening…'; o.disconnect(); return; } }
      const err=q.err; if(r.nova&&r.pode){ try{ q=await o.post('/api/update'); }catch(e){ q={}; } if(q.ok){ o.disconnect(); location.reload(); return; } }
      b.disabled=false; b.textContent=rotulo(r); o.toast('Not updated: '+(err||q.err||'no answer')+'. The program stays on version '+r.atual+'.',true); };
    fetch('/api/ok',{method:'POST',headers:{'X-Token':o.token||''}}).catch(()=>0);
    setTimeout(look,1500); return {look,button:b,baixar}; } };
})(self);
