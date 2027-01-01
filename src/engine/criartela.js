/* criartela.js - janela "Criar/Importar": escolher o bloco, pedir o som (nome, descrição, arquivo ou link), conferir e colocar na pedaleira. Igual nos dois programas.
   x: {dlg,ask,tell,esc,toast,pick,ls,modelo:'lt'|'gp200',cat,ligada(),cadeia(),slots(kind),lerLista(kind),KIND,usa(kind,slot,familia),abrePrst(file),cofre,
       efeito:{abrir(txt),instala(nome,bytes,motor)},timbre:{abrir(txt)},esquema:{abrir({bloco})},site(url),volta(),fetch} */
window.CRIARTELA=function(x){'use strict';
const K=window.CRIAR, T=K.T3K, {esc}=x, FAMN=['PRE','WAH','DST','AMP','NR','CAB','EQ','MOD','DLY','RVB','VOL','NAM'];
const M={passo:'bloco',bl:null,modo:'nome',txt:'',link:'',res:null,tom:null,mods:null,item:null,zip:null,slot:null,ocup:'',feito:null,ini:0};
const fx=(u,o)=>(x.fetch||fetch)(u,o);
// ---- sessao do TONE3000: fica so neste computador, no perfil do programa
const sessao=()=>{ const s=x.ls.get('t3k',null); return s&&typeof s.access==='string'?s:null; }, chave=()=>x.ls.get('t3kChave','')||T.CHAVE;
async function acesso(){ const s=sessao(); if(!s) return null; if(s.vence-60000>Date.now()) return s.access; if(!s.refresh){ x.ls.set('t3k',null); return null; }
  try{ const n=await T.token(fx,{chave:chave(),refresh:s.refresh}); x.ls.set('t3k',n); return n.access; }catch(e){ x.ls.set('t3k',null); return null; } }
const espera=ms=>new Promise(r=>setTimeout(r,ms));
/* Abre um endereco do TONE3000 no navegador. No programa do Windows quem abre e o proprio programa; no Mac (sem o programa por tras), uma aba nova. */
const abreSite=async u=>{ if(await x.site(u)) return true; try{ window.open(u,'_blank','noopener'); }catch(e){ AVISOS.erro('Could not open the website in the browser.',e); } return true; };
/** Login so onde o programa pode receber a volta do TONE3000 (no Mac nao pode: fica o caminho de baixar e arrastar). */
const podeEntrar=()=>!!chave()&&x.podeEntrar!==false;
/** Login no navegador do sistema. O programa abre a pagina do TONE3000 e espera a volta em /t3k/volta. */
async function entra(){ const k=chave(); if(!k){ await x.tell('TONE3000','<p>This app does not have the TONE3000 key yet. Meanwhile, use <b>Search the site</b>: download the file there and drag it here.</p>'); return false; }
  const pk=await T.pkce(window.crypto), volta=location.origin+'/t3k/volta', url=T.autoriza({chave:k,volta,challenge:pk.challenge,state:pk.state});
  if(!await x.site(url)){ await x.tell('TONE3000','<p>I could not open the browser. Update the app to sign in through TONE3000, or use <b>Search the site</b>.</p>'); return false; }
  M.ocup='Sign in to your account on the page that opened in the browser. Then come back here.'; tela();
  try{ for(let i=0;i<200&&!M.fim;i++){ await espera(1500); const v=await x.volta().catch(()=>null); if(!v||!v.state) continue; if(v.state!==pk.state) continue;
      if(!v.code) throw Error('the login was canceled'); const s=await T.token(fx,{chave:k,code:v.code,verifier:pk.verifier,volta}); x.ls.set('t3k',s); x.toast('Done: connected to TONE3000.'); return true; }
    if(!M.fim) x.toast('The TONE3000 login took too long. Try again.',true); return false; }
  catch(e){ x.toast('Error: '+e.message,true); return false; } finally{ M.ocup=''; tela(); } }
// ---- telas
let el=null, fecha=null; M.fim=false;
const B=()=>K.bloco(M.bl), q=s=>el&&el.querySelector(s);
const chips=()=>{ const c=x.cadeia&&x.cadeia(); if(!c||!c.length) return ''; const b=B(); return '<div class="cri-cad">'+c.map(k=>'<span class="'+(b&&b.f.includes(k.f)?'alvo':'')+'" title="'+esc(k.nome)+'">'+esc(FAMN[k.f]||'')+'</span>').join('<i>›</i>')+'</div>'+(b?'<p class="mut">The new sound goes in the highlighted block.</p>':''); };
function passoBloco(){ return '<p>Choose the block you want to fill.</p>'+chips()+'<div class="cri-bl">'+K.BLOCOS.map(b=>'<button data-bl="'+b.id+'" class="'+(M.bl===b.id?'on':'')+'"><b>'+esc(b.nome)+'</b><span>'+esc(b.dica)+'</span></button>').join('')+'</div>'; }
const ABAS=[['nome','By name'],['descr','Describe'],['arq','File'],['link','Link'],['esq','Schematic photo']];
function passoPedir(){ const b=B(), s=sessao(), nam=b.rotas.includes('nam')||b.id==='cab';
  let h='<div class="row"><button id="cvb">← '+esc(b.nome)+'</button></div>'+chips()+'<div class="abas" role="tablist">'+ABAS.filter(([a])=>a!=='esq'||(b.rotas.includes('vfx')&&x.esquema)).map(([a,t])=>'<button role="tab" data-modo="'+a+'" aria-selected="'+(M.modo===a)+'" class="'+(M.modo===a?'on':'')+'">'+t+'</button>').join('')+'</div>';
  if(M.modo==='nome'){
    if(nam){ h+='<p>Write the name of the '+(b.id==='cab'?'IR or cab':'gear')+'. E.g.: '+esc(b.id==='cab'?'“4x12 V30”':b.id==='amp'?'“clean Twin”':'“transparent Klon”')+'.</p><div class="row"><input id="cbu" placeholder="Name or style" value="'+esc(M.txt)+'" maxlength="120">'+(s?'<button id="cbb" class="pri">Search TONE3000</button>':'')+'<button id="cbs">Search the site</button></div>';
      h+=s?'<p class="mut">Connected to TONE3000. <button id="cbx">Sign out</button></p>':'<p class="mut">'+(podeEntrar()?'<button id="cbe">Sign in to TONE3000</button> to search and download here. ':'')+'Without signing in, open the site, download the file and drag it here.</p>'+zona();
      if(M.res) h+=M.res.lista.length?'<div class="cri-res">'+M.res.lista.map((t,i)=>'<div class="pdc"><h4>'+esc(t.titulo)+'</h4><p>'+esc(t.autor?'by '+t.autor:'')+'</p><p class="mut">'+esc(t.licencaTexto)+'</p><div class="row"><button data-tom="'+i+'" class="pri">Choose</button><button data-ver="'+i+'">See on the site</button></div></div>').join('')+'</div>':'<p>Nothing found with that name. Try other words.</p>';
      if(M.mods) h+='<h4>'+esc(M.tom.titulo)+'</h4>'+(M.mods.some(m=>m.serve)?'<div class="iae">'+M.mods.map((m,i)=>m.serve?'<button data-mod="'+i+'">'+esc(m.nome||'capture '+(i+1))+'</button>':'').join('')+'</div>':'<p class="warn">This tone has no '+(b.id==='cab'?'IR':'A2 Lite capture')+', which is what the pedal runs. Choose another.</p>'); }
    else h+='<p>Write the name of the pedal. The AI looks up how it works and creates a similar effect, with a generic name.</p><div class="row"><input id="cbu" placeholder="E.g.: Dyna Comp style compressor" value="'+esc(M.txt)+'" maxlength="120"><button id="cbi" class="pri">Create with the AI</button></div>'; }
  else if(M.modo==='descr'){ h+='<p>Describe the sound you want. You can make up a pedal that does not exist.</p><textarea id="cbd" rows="3" maxlength="'+(x.maxp?x.maxp():400)+'" placeholder="E.g.: fuzz that cleans up when I lower the guitar volume, with a gate">'+esc(M.txt)+'</textarea><div class="row">'
      +(b.rotas.includes('vfx')?'<button id="cbi" class="pri">Create new effect</button>':'')+(b.rotas.includes('preset')?'<button id="cbt"'+(b.rotas.includes('vfx')?'':' class="pri"')+'>Build a tone with the AI</button>':'')+'</div>'
      +(b.id==='cab'?'<p class="mut">A cab needs an IR file. Search by name or open a .wav.</p>':'<p class="mut">'+(b.rotas.includes('vfx')?'<b>New effect:</b> the AI builds a custom effect, you listen to it and put it on the pedal. ':'')+(b.rotas.includes('preset')?'<b>Tone:</b> the AI builds the preset with the blocks the pedal already has.':'')+'</p>'); }
  else if(M.modo==='arq') h+='<p>Choose or drag a file. The app reads its content, explains what it is and says where it goes.</p>'+zona()+'<p class="mut">.nam (A2 Lite), .wav (IR), .prst, full preset, .fxlab, .vfx, .hlx (Helix), .aidax (AIDA-X), .zip with several.</p>';
  else if(M.modo==='esq') h+='<p>Do you have the schematic of an analog pedal you own? Send the photo or the PDF. The program reads the circuit, shows what it understood so you can check and fix it, and only then builds the effect with the part values.</p><p class="mut">Proven for op-amp overdrive, distortion and fuzz, and two-transistor drive. Other kinds become an approximation you adjust, or you cancel.</p><div class="row"><button id="cbq" class="pri">Open the schematic photo</button></div>';
  else h+='<p>Paste a TONE3000 tone link.</p><div class="row"><input id="cbl" placeholder="https://www.tone3000.com/tones/…" value="'+esc(M.link)+'"><button id="cbk" class="pri">Open</button></div><p class="mut">From other sites, open the link in the browser, download the file and drag it into <b>File</b>.</p>';
  return h; }
const zona=()=>'<div class="cri-zona" id="cbz" tabindex="0" role="button">Drag the file here or <u>click to choose</u></div>';
function passoZip(){ const z=M.zip; return '<div class="row"><button id="cvp">← Back</button></div><h3>'+esc(z.rotulo)+'</h3><p>'+esc(z.resumo)+'</p><div class="cri-res">'+z.itens.map((i,n)=>'<div class="pdc"><h4>'+esc(i.nome)+' <small>'+esc(i.rotulo)+'</small></h4><p class="mut">'+esc(i.erro||i.resumo||'')+'</p>'+(i.destino?'<div class="row"><button data-zi="'+n+'" class="pri">Use this one</button></div>':'')+'</div>').join('')+'</div>'; }
function plano(){ const i=M.item, b=B(), k=i.destino, sl=k==='nam'||k==='ir'?x.slots(k):null; return K.confere(i,{bloco:b&&b.id,modelo:x.modelo,slots:sl?{[k]:sl}:{},slot:M.slot,namNoPreset:k==='nam'&&x.temNam&&x.temNam()}); }
function passoConferir(){ const i=M.item, p=plano(), b=K.bloco(p.bloco), lig=x.ligada(), linha=(t,v)=>v?'<tr><th>'+t+'</th><td>'+v+'</td></tr>':'';
  let h='<div class="row"><button id="cvp">← Back</button></div><h3>Check before saving</h3><table class="cri-tab">'+linha('File',esc(i.nome))+linha('What it is',esc(i.rotulo)+(i.resumo?' · '+esc(i.resumo):''))+linha('Author',esc(i.autor||(i.nam&&i.nam.autor)||'not given'))
    +linha('License',esc(i.licencaTexto||'not given: check before sharing'))+linha('Source',i.fonte?esc(i.fonte):'file from your computer')+(p.kind==='prst'||p.kind==='pacote'||p.kind==='hlx'?'':linha('Block',b?esc(b.nome):''))+linha('Goes to',esc(p.onde))+'</table>';
  if((p.kind==='nam'||p.kind==='ir')&&lig){ const sl=x.slots(p.kind)||[]; if(sl.length) h+='<div class="row"><label>Slot <select id="csl">'+sl.map((n,s)=>'<option value="'+s+'" '+(s===p.slot?'selected':'')+'>'+(p.kind==='nam'?'NAM ':'IR ')+(s+1)+' · '+esc(n||'vazio')+'</option>').join('')+'</select></label></div>'; }
  if(p.substitui) h+='<p class="warn">Replaces “'+esc(p.substitui)+'”. Other presets that use this slot also change sound.</p>';
  for(const a of p.avisos) h+='<p class="warn">'+esc(a)+'</p>'; if(p.erro) h+='<p class="err">'+esc(p.erro.charAt(0).toUpperCase()+p.erro.slice(1))+'.</p>'+proximo(i);
  if(p.ok&&p.kind==='hlx'&&i.conv) h+=relHlx(i.conv);
  if(!lig&&p.ok) h+='<p class="warn">Connect the pedal to save.</p>';
  h+='<div class="row">'+(p.ok?'<button id="cpo" class="pri" '+(lig&&(p.slot!==null||p.kind==='prst'||p.kind==='pacote'||p.kind==='efeito'||p.kind==='hlx')?'':'disabled')+'>Put on the pedal</button>':'')+(p.ok&&p.kind==='hlx'?'<button data-modo2="descr">Describe it to the AI</button>':'')+'</div>'; return h; }
/* Helix: o que virou o que. status: igual, aproximado, fora, extra (posto pelo programa). */
const EST={igual:'Same gear',aproximado:'Similar',fora:'Left out',extra:'Added'};
function relHlx(r){ const c=r.contagem, s=r.snapshots;
  let h='<h4>How the preset turned out</h4><p class="mut">'+['igual','aproximado','fora'].map(k=>esc(EST[k])+': '+c[k]).join(' · ')+'</p><table class="cri-tab cri-hlx">'
   +r.relatorio.map(z=>'<tr><th>'+esc(z.nome||'—')+(z.real?'<br><small>'+esc(z.real)+'</small>':'')+'</th><td>'+esc(z.vira||'—')+(z.vira&&!z.ligado?' <small>(off)</small>':'')+'</td><td><b>'+esc(EST[z.status]||'')+'</b>'+(z.motivo&&z.codigo!=='mesmo'&&z.codigo!=='parecido'?'<br><small>'+esc(z.motivo)+'</small>':'')+'</td></tr>').join('')+'</table>';
  if(s.total) h+='<p class="warn">Snapshots in the file: '+s.total+'. The pedal only gets the current state of the blocks; snapshots are not converted.</p>';
  if(r.controles) h+='<p class="warn">The Helix expression pedal and footswitches are not converted.</p>';
  return h; }
/** Um .hlx e convertido ao abrir: o que nao converte fica so com a explicacao e a IA. */
function prepara(i){ if(i.destino!=='hlx'||i.conv) return i; try{ if(!window.HELIX||!x.cat) throw Error('this program doesn\'t convert Helix presets yet'); i.conv=window.HELIX.converte(i.dados,x.cat,{modelo:x.modelo,C:window.GPCORE}); }
  catch(e){ i.destino=null; i.erro=String(e&&e.message||e); } return i; }
/** Proximo passo para o que ainda nao entra direto. */
function proximo(i){ if(i.tipo==='aidax') return '<div class="row"><button data-modo2="nome">Look for it as NAM</button><button data-modo2="descr">Recreate with the AI</button></div>';
  if(i.tipo==='hlx') return '<p class="mut">You can still build the tone with the AI by describing the preset.</p><div class="row"><button data-modo2="descr">Describe it to the AI</button></div>';
  if(i.tipo==='audio') return '<p class="mut">For a capture: record the NAM training signal through your gear and train it on the TONE3000 site. Then open the .nam here.</p><div class="row"><button id="cpm">Build a similar tone with the AI</button></div>';
  if(i.tipo==='nam') return '<div class="row"><button data-modo2="nome">Look for the A2 version</button></div>'; return ''; }
function passoFeito(){ const f=M.feito; return '<h3>Done</h3><p>'+f.texto+'</p>'+(f.k?'<p class="mut">To match the volume of the other presets, use <b>Equal volume</b>. To keep it in the preset, click <b>Save</b>.</p>':'')+'<div class="row">'+(f.desfaz?'<button id="cdz">Undo</button>':'')+'<button id="cnv" class="pri">Create another</button></div>'; }
function tela(){ if(!el||M.fim) return; const h=M.ocup?'<p>'+esc(M.ocup)+'</p><div class="bar"><i style="width:100%"></i></div>':M.passo==='bloco'?passoBloco():M.passo==='pedir'?passoPedir():M.passo==='zip'?passoZip():M.passo==='conferir'?passoConferir():passoFeito();
  HTMLUI.montar(el, h); liga(); }
/* Outra janela (pergunta, nome, barra de progresso) fecha esta. reabre() volta para onde estava. */
const reabre=()=>M.fim?abrir(true):tela();
const vai=f=>Promise.resolve().then(f).catch(e=>{ M.ocup=''; x.toast('Error: '+e.message,true); reabre(); });
/* Um NAM ou IR so entra no bloco dele: se a pessoa tinha escolhido outro bloco, o arquivo decide (um IR vai para a caixa). */
const blocoDo=i=>{ if(!M.bl||((i.destino==='nam'||i.destino==='ir')&&i.blocos.length&&!i.blocos.includes(M.bl))) M.bl=i.blocos[0]||'amp'; };
async function ocupado(t,f){ M.ocup=t; tela(); try{ return await f(); } finally{ M.ocup=''; } }
async function abreBytes(nome,u,meta){ const i=await K.identifica(nome,u,{unzip:window.PACOTE&&window.PACOTE.unzip,namPick:window.IMP&&window.IMP.namPick}); Object.assign(i,meta||{}); i.dados=u; prepara(i);
  if(i.tipo==='zip'&&i.itens&&!i.erro){ M.zip=i; M.passo='zip'; return tela(); } M.item=i; M.slot=null; blocoDo(i); M.passo='conferir'; if((i.destino==='nam'||i.destino==='ir')&&x.ligada()) await x.lerLista(i.destino); reabre(); }
const abreArquivo=async f=>{ if(f) await abreBytes(f.name,new Uint8Array(await f.arrayBuffer())); };
async function escolheTom(t){ const a=await acesso(); if(!a) return entra(); M.tom=t; M.mods=await ocupado('Reading the captures of “'+t.titulo+'”…',()=>T.modelos(fx,a,t.id,B().formato)); tela(); }
async function baixaMod(m){ const a=await acesso(); if(!a) return entra(); const t=M.tom, d=await ocupado('Downloading “'+(m.nome||t.titulo)+'”…',()=>T.baixa(fx,a,m)); await abreBytes(d.nome,d.dados,{autor:t.autor,licenca:t.licenca,licencaTexto:t.licencaTexto,fonte:'TONE3000 · '+t.url}); }
async function coloca(){ const i=M.item, p=plano(); if(!p.ok) return; const b=K.bloco(p.bloco), arq=new File([i.dados],i.nome);
  if(p.kind==='nam'||p.kind==='ir'){ const KD=x.KIND[p.kind], s=p.slot, ant=p.substitui; let velho=null;
    if(ant){ velho=x.cofre?await x.cofre.le(p.kind,s,ant):null; if(!await x.ask('Replace '+KD.lab(s),'<p>“'+esc(ant)+'” will be replaced. Other presets that use this slot also change.</p><p>'+(velho?'The app keeps a copy of it: <b>Undo</b> brings it back.':'The app has no copy of it. To go back, you will need the original file.')+'</p>','Replace','bad')) return; }
    const nm=await KD.put(s,arq,undefined,{criadoPor:'importado',fonte:i.fonte||'',autor:i.autor||'',licenca:i.licenca||'',licencaTexto:i.licencaTexto||''}); if(!nm) return reabre(); const fam=b?b.f[0]:p.kind==='ir'?5:3; await x.usa(p.kind,s,fam).catch(()=>{});
    M.feito={k:p.kind,texto:'“'+esc(nm)+'” is in '+esc(KD.lab(s))+' and in the open preset, in the block '+esc(FAMN[p.kind==='ir'?5:fam])+'.',desfaz:{k:p.kind,s,nm,velho,ant}}; M.passo='feito'; return reabre(); }
  if(p.kind==='hlx'){ fecha(null); return x.abrePrst(new File([i.conv.prst],(i.conv.nome||'Helix').replace(/[^\w -]/g,'_')+'.prst')); }
  if(p.kind==='prst'||p.kind==='pacote'){ const f=p.kind==='pacote'&&!/\.zip$/i.test(arq.name)?new File([i.dados],arq.name+'.zip'):arq; fecha(null); return x.abrePrst(f); }
  if(p.kind==='efeito'){ let u=i.dados, mt=b&&b.motor||'livre'; if(u[0]!==0x46||u[1]!==0x58||u[2]!==0x4c){ const v=window.VFX.abre(new TextDecoder().decode(u),x.modelo==='lt'?'gp200lt':'gp200'); u=v.bytes; mt=({delay:'eco',reverb:'sala',drive:'pedal'})[v.bloco]||mt; }
    fecha(null); return x.efeito.instala(window.EFEITO.ler(u).nome,u,mt); } }
async function desfaz(){ const d=M.feito&&M.feito.desfaz; if(!d) return; const KD=x.KIND[d.k];
  if(d.velho){ const nm=await KD.put(d.s,new File([d.velho.dados],d.velho.arq||d.ant),d.ant,{criadoPor:'programa',fonte:'copy saved on this computer'}); if(nm){ M.feito={texto:'“'+esc(d.ant)+'” is back in '+esc(KD.lab(d.s))+'.'}; if(x.reload) await x.reload(d.k,d.s); } }
  else if(!d.ant){ if(await x.ask('Undo','<p>“'+esc(d.nm)+'” will be erased from '+esc(KD.lab(d.s))+', which was empty.</p>','Delete','bad')&&await x.apaga(d.k,d.s)) M.feito={texto:esc(KD.lab(d.s))+' is empty again.'}; }
  else{ await x.tell('Undo','<p>The app has no copy of “'+esc(d.ant)+'”. To go back, import the original file into slot '+esc(KD.lab(d.s))+'.</p>'); } reabre(); }
function liga(){ const on=(s,f)=>{ const e=q(s); if(e) e.onclick=()=>vai(f); };
  el.querySelectorAll('[data-bl]').forEach(b=>b.onclick=()=>{ M.bl=b.dataset.bl; M.passo='pedir'; M.res=M.mods=M.tom=null; tela(); });
  el.querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>{ M.modo=b.dataset.modo; tela(); });
  el.querySelectorAll('[data-modo2]').forEach(b=>b.onclick=()=>{ M.modo=b.dataset.modo2; M.passo='pedir'; if(M.item&&M.item.hlx&&M.modo==='descr') M.txt='Recreate this Helix preset: '+M.item.hlx.blocos.join(', '); tela(); });
  const ip=q('#cbu')||q('#cbd'); if(ip){ ip.oninput=()=>{ M.txt=ip.value; }; if(ip.id==='cbu') ip.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); const b=q('#cbb')||q('#cbi')||q('#cbs'); if(b) b.click(); } }; }
  const il=q('#cbl'); if(il) il.oninput=()=>{ M.link=il.value; };
  on('#cvb',()=>{ M.passo='bloco'; tela(); }); on('#cvp',()=>{ M.passo=M.zip&&M.passo==='conferir'?'zip':'pedir'; if(M.passo==='pedir') M.zip=null; tela(); });
  on('#cbe',async()=>{ await entra(); reabre(); }); on('#cbx',()=>{ x.ls.set('t3k',null); M.res=null; tela(); });
  on('#cbs',()=>abreSite(T.buscaSite(M.txt,M.bl)).then(()=>x.toast('Download the file on the site and drag it here.')));
  on('#cbb',async()=>{ if(!M.txt.trim()) return x.toast('Write what to search for.',true); const a=await acesso(); if(!a) return entra(); M.mods=M.tom=null; M.res=await ocupado('Searching TONE3000…',()=>T.busca(fx,a,{texto:M.txt,bl:M.bl})); tela(); });
  el.querySelectorAll('[data-tom]').forEach(b=>b.onclick=()=>vai(()=>escolheTom(M.res.lista[b.dataset.tom]))); el.querySelectorAll('[data-ver]').forEach(b=>b.onclick=()=>vai(()=>abreSite(M.res.lista[b.dataset.ver].url)));
  el.querySelectorAll('[data-mod]').forEach(b=>b.onclick=()=>vai(()=>baixaMod(M.mods[b.dataset.mod])));
  el.querySelectorAll('[data-zi]').forEach(b=>b.onclick=()=>vai(async()=>{ const i=prepara(M.zip.itens[b.dataset.zi]); M.item=i; M.slot=null; blocoDo(i); M.passo='conferir'; if((i.destino==='nam'||i.destino==='ir')&&x.ligada()) await x.lerLista(i.destino); reabre(); }));
  on('#cbi',()=>{ const b=B(), t=(M.txt||'').trim(); if(!t) return x.toast('Write what you want.',true); fecha(null); return x.efeito.abrir((M.modo==='nome'?'Recreate with a generic name the sound of this pedal ('+b.nome+'): ':b.nome+': ')+t); });
  on('#cbt',()=>{ const t=(M.txt||'').trim(); if(!t) return x.toast('Write what you want.',true); fecha(null); return x.timbre.abrir(t); });
  on('#cpm',()=>{ fecha(null); return x.timbre.abrir(''); });
  on('#cbq',()=>{ fecha(null); return x.esquema.abrir({bloco:M.bl}); });
  on('#cbk',async()=>{ const id=T.linkTom(M.link); if(!id) return x.toast('That link is not a TONE3000 tone. From another site, download the file and drag it into File.',true); const a=await acesso(); if(!a){ await abreSite('https://www.tone3000.com/tones/'+id); return x.toast('Download the A2 Lite capture on the site and drag it into File.'); } const t=await ocupado('Reading the tone…',()=>T.detalhe(fx,a,id)); M.modo='nome'; M.res={lista:[t]}; await escolheTom(t); });
  const z=q('#cbz'); if(z){ const pega=()=>vai(async()=>{ const [f]=await x.pick(''); await abreArquivo(f); }); z.onclick=pega; z.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pega(); } };
    z.ondragover=e=>{ e.preventDefault(); z.classList.add('on'); }; z.ondragleave=()=>z.classList.remove('on'); z.ondrop=e=>{ e.preventDefault(); z.classList.remove('on'); const f=e.dataTransfer.files[0]; vai(()=>abreArquivo(f)); }; }
  const sl=q('#csl'); if(sl) sl.onchange=()=>{ M.slot=+sl.value; tela(); };
  on('#cpo',coloca); on('#cdz',desfaz); on('#cnv',()=>{ Object.assign(M,{passo:'bloco',item:null,zip:null,res:null,mods:null,tom:null,feito:null,slot:null}); tela(); }); }
async function abrir(continua){ M.fim=false; if(!continua&&M.passo==='feito') Object.assign(M,{passo:'bloco',feito:null,item:null,zip:null});
  await x.dlg({title:'Create / Import',html:'<div id="cri"></div>',buttons:[['Close',null]],open:(bd,done)=>{ el=bd.querySelector('#cri'); fecha=done; tela(); }}); M.fim=true; el=null; }
return {abrir,M,abreBytes};
};
