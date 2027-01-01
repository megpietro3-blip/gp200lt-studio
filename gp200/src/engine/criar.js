/* criar.js - "Criar/Importar": a pessoa escolhe o bloco, pede o som, e a pedaleira recebe. Sem DOM. Igual nos dois programas.
   Aqui ficam: a lista de blocos, a leitura de qualquer arquivo (pelo conteudo, nao pela extensao), o cliente do TONE3000 (API oficial v1, OAuth com PKCE)
   e a conferencia antes de gravar. Quem grava e o mesmo codigo dos botoes NAM e IR. */
(function(root,f){ if(typeof module==='object'&&module.exports) module.exports=f(); else root.CRIAR=f(); })(typeof self!=='undefined'?self:this,function(){
'use strict';
// familias da pedaleira, na ordem do core.js
const PRE=0, WAH=1, DST=2, AMP=3, NR=4, CAB=5, EQ=6, MOD=7, DLY=8, RVB=9, VOL=10, NAM=11;
/* Blocos que a pessoa pode pedir. f: blocos da pedaleira onde o som entra (o primeiro e o normal). rotas: nam (captura), ir (caixa), vfx (efeito proprio),
   preset (blocos de fabrica, pela IA de timbres). gears/formato: filtro do TONE3000. motor: grupo de lugares para um efeito proprio (instala.js). */
const BLOCOS=[
 {id:'amp',nome:'Amplifier',dica:'The heart of the tone: clean, crunch or distorted.',f:[AMP],rotas:['nam','preset'],gears:'amp_amp-cab',formato:'nam'},
 {id:'cab',nome:'Cab / IR',dica:'The cab and the mic, in a response file (IR).',f:[CAB],rotas:['ir'],gears:'cab',formato:'ir'},
 {id:'dist',nome:'Distortion',dica:'Distortion pedal, from rock to metal.',f:[DST],rotas:['nam','vfx','preset'],gears:'pedal',formato:'nam',motor:'pedal'},
 {id:'drive',nome:'Drive / overdrive',dica:'Light saturation, from transparent to crunch.',f:[DST,PRE],rotas:['nam','vfx','preset'],gears:'pedal',formato:'nam',motor:'pedal'},
 {id:'fuzz',nome:'Fuzz',dica:'Transistor saturation, full and rough.',f:[DST],rotas:['nam','vfx','preset'],gears:'pedal',formato:'nam',motor:'pedal'},
 {id:'boost',nome:'Boost',dica:'More volume or more gain at the input.',f:[PRE,DST],rotas:['nam','vfx','preset'],gears:'pedal',formato:'nam',motor:'pedal'},
 {id:'comp',nome:'Compressor',dica:'Evens out the notes and adds sustain.',f:[PRE],rotas:['vfx','preset'],motor:'livre'},
 {id:'eq',nome:'Equalizer',dica:'Cuts or boosts frequency bands.',f:[EQ],rotas:['vfx','preset'],motor:'grave'},
 {id:'gate',nome:'Noise gate',dica:'Cuts the hiss when you stop playing.',f:[NR],rotas:['vfx','preset'],motor:'livre'},
 {id:'wah',nome:'Wah',dica:'Filter that opens and closes, on the expression pedal.',f:[WAH],rotas:['vfx','preset'],motor:'livre'},
 {id:'mod',nome:'Modulation',dica:'Chorus, flanger, phaser, tremolo, vibrato.',f:[MOD],rotas:['vfx','preset'],motor:'livre'},
 {id:'delay',nome:'Delay',dica:'Echo: digital, analog, tape.',f:[DLY],rotas:['vfx','preset'],motor:'eco'},
 {id:'reverb',nome:'Reverb',dica:'Room, plate, spring, ambience.',f:[RVB],rotas:['vfx','preset'],motor:'sala'},
 {id:'pitch',nome:'Pitch / octaver',dica:'Octave, harmony or lower tuning.',f:[MOD,PRE],rotas:['vfx','preset'],motor:'livre'},
 {id:'synth',nome:'Synth / filter',dica:'Envelope filter and synth sounds.',f:[MOD,WAH],rotas:['vfx','preset'],motor:'livre'},
 {id:'vol',nome:'Volume / utility',dica:'Volume, pan, split and other utilities.',f:[VOL],rotas:['vfx','preset'],motor:'livre'},
 {id:'combo',nome:'Combo pedal',dica:'More than one stage together: amp + cab, drive + gate + EQ, wah + fuzz.',f:[AMP,DST,PRE],rotas:['nam','preset','vfx'],gears:'amp-cab_pedal',formato:'nam',motor:'pedal'}];
const bloco=id=>BLOCOS.find(b=>b.id===id)||null;

// ---- leitura de arquivo pelo conteudo
const dec=new TextDecoder();
const u32=(u,o)=>(u[o]|u[o+1]<<8|u[o+2]<<16|u[o+3]<<24)>>>0, txt4=(u,o)=>String.fromCharCode(u[o],u[o+1],u[o+2],u[o+3]);
/** Cabecalho de um WAV, sem ler o audio. */
function wavInfo(u){ if(u.length<44||txt4(u,0)!=='RIFF'||txt4(u,8)!=='WAVE') return null; const v=new DataView(u.buffer,u.byteOffset,u.byteLength); let p=12, w=null;
  while(p+8<=u.length){ const id=txt4(u,p), sz=v.getUint32(p+4,true), b=p+8; if(id==='fmt '&&sz>=16&&b+16<=u.length) w={fmt:v.getUint16(b,true),ch:v.getUint16(b+2,true),rate:v.getUint32(b+4,true),bits:v.getUint16(b+14,true),align:v.getUint16(b+12,true)};
    else if(id==='data'&&w){ const n=Math.min(sz,u.length-b); w.frames=w.align?Math.floor(n/w.align):0; w.ms=w.rate?w.frames/w.rate*1000:0; return w; } p=b+sz+(sz&1); } return w&&w.frames!==undefined?w:null; }
const ms=x=>x<10?x.toFixed(1).replace('.','.'):String(Math.round(x));
/* O que o NAM diz de si. gear_type: amp, pedal, pedal_amp, amp_cab, amp_pedal_cab, preamp, studio (metadados do NAM). */
const COM_CAB=/cab/i;
function namInfo(j){ const md=j.metadata&&typeof j.metadata==='object'?j.metadata:{}, subs=j.config&&Array.isArray(j.config.submodels)?j.config.submodels.map(s=>s&&s.model).filter(Boolean):[];
  const lite=m=>!!m&&m.architecture==='WaveNet'&&Array.isArray(m.weights)&&m.weights.length===1871, temLite=lite(j)||subs.some(lite), sr=+((subs.find(lite)||{}).sample_rate||j.sample_rate||0);
  const gt=String(md.gear_type||'').toLowerCase(), nome=[md.gear_make,md.gear_model].filter(x=>typeof x==='string'&&x.trim()).join(' ')||(typeof md.name==='string'?md.name:'');
  return {lite:temLite&&(!sr||sr===48000),sr,arq:j.architecture,gear:gt,nome:nome.slice(0,60),autor:typeof md.modeled_by==='string'?md.modeled_by.slice(0,60):'',tom:typeof md.tone_type==='string'?md.tone_type:'',loud:Number.isFinite(+md.loudness)&&md.loudness!==null&&md.loudness!==''?+md.loudness:null,comCab:COM_CAB.test(gt)}; }
const sugereNam=g=>/pedal/.test(g)&&!/amp/.test(g)?['drive','dist','fuzz','boost']:/amp/.test(g)&&/pedal/.test(g)?['combo','amp']:/cab/.test(g)?['amp','combo']:['amp','drive','dist'];
/* Helix .hlx: {data:{tone:{dsp0,dsp1,...},meta:{name}}}. AIDA-X .aidax/.json: {model_data:{...},state_dict:{...}}. */
const ehHlx=j=>!!(j&&j.data&&typeof j.data==='object'&&j.data.tone&&typeof j.data.tone==='object'&&(j.data.tone.dsp0||j.data.tone.dsp1));
const ehAida=j=>!!(j&&j.model_data&&typeof j.model_data==='object'&&j.state_dict&&typeof j.state_dict==='object');
function hlxResumo(j){ const t=j.data.tone, blocos=[]; for(const d of ['dsp0','dsp1']){ const x=t[d]; if(!x||typeof x!=='object') continue; for(const k of Object.keys(x)) if(/^block\d+$/.test(k)&&x[k]&&typeof x[k]==='object'&&typeof x[k]['@model']==='string') blocos.push(x[k]['@model']); }
  const nm=j.data.meta&&typeof j.data.meta.name==='string'?j.data.meta.name:''; return {nome:nm.slice(0,40),blocos:blocos.slice(0,32),snaps:Object.keys(t).filter(k=>/^snapshot\d+$/.test(k)).length}; }
/* modelo: 'lt' ou 'gp200'. unzip: async (bytes) -> {nome:bytes} (PACOTE.unzip). Devolve {tipo,rotulo,resumo,destino,blocos,avisos,erro,itens}.
   destino: o que o programa ja sabe gravar (nam, ir, prst, pacote, efeito, hlx = convertido pelo helix.js); null = so explica. */
async function identifica(nome,u,o){ o=o||{}; nome=String(nome||''); const r=(tipo,rotulo,x)=>Object.assign({tipo,rotulo,nome,tamanho:u.length,resumo:'',destino:null,blocos:[],avisos:[],erro:null},x||{});
  if(!u||!u.length) return r('vazio','Empty file',{erro:'the file is empty'});
  if(u.length>64e6) return r('grande','File too big',{erro:'the file is over 64 MB; nothing the pedal uses is that big'});
  if(u[0]===0x50&&u[1]===0x4B&&u[2]===3&&u[3]===4){ let Z=null; try{ Z=o.unzip?await o.unzip(u):null; }catch(e){ return r('zip','ZIP',{erro:e.message}); }
    if(!Z) return r('zip','ZIP',{erro:'I could not open the .zip here'});
    if(Z['pacote.json']&&Z['preset.prst']) return r('pacote','Complete preset',{destino:'pacote',resumo:'Preset with the scenes and the NAMs, IRs and effects it uses.'});
    const itens=[]; for(const [n,d] of Object.entries(Z).slice(0,40)){ if(/(^|\/)\.|__MACOSX/.test(n)) continue; const i=await identifica(n.split('/').pop(),d,{...o,unzip:null}); i.caminho=n; i.dados=d; itens.push(i); }
    const ok=itens.filter(i=>i.destino), fora=itens.length-ok.length; return r('zip','ZIP file',{itens,resumo:'Files: '+itens.length+'. Going to the pedal: '+ok.length+(fora?'. Left out: '+fora:'')+'.',erro:itens.length?null:'the .zip is empty'}); }
  const w=wavInfo(u); if(w){ const desc=w.rate+' Hz · '+(w.fmt===3?'float':w.bits+' bits')+' · '+(w.ch===1?'mono':w.ch===2?'stereo':w.ch+' channels')+' · '+(w.ms>=1000?(w.ms/1000).toFixed(1).replace('.','.')+' s':ms(w.ms)+' ms');
    if(w.ms<=1500) return r('ir','IR (cab response)',{destino:'ir',blocos:['cab'],resumo:desc,wav:w,avisos:[w.ms>23.3?'The pedal uses only the first 23 ms. The rest of the file is left out.':'',w.rate!==44100?'It is converted to 44.1 kHz when saved.':'',w.ch===2?'Stereo: the pedal uses only the left channel.':''].filter(Boolean)});
    return r('audio','Audio',{resumo:desc,wav:w,blocos:['amp','drive','dist'],avisos:['Audio does not go straight into the pedal. With a dry and processed pair you can train a NAM capture; with a song, the tone AI builds a similar preset.']}); }
  if(u.length===1224&&txt4(u,0)==='TSRP') return r('prst','Preset .prst',{destino:'prst',resumo:'Preset exported by the Valeton app or by this one.'});
  if(u.length>=1080&&u32(u,0)===0x314c5846) return r('efeito','Custom effect .fxlab',{destino:'efeito',blocos:['delay','reverb','dist','mod'],resumo:'Effect made with the AI or with ToneFX.'});
  let j=null; const ini=u.subarray(0,64).findIndex(c=>c>32&&c!==0xEF&&c!==0xBB&&c!==0xBF);
  if(ini>=0&&(u[ini]===0x7B||u[ini]===0x5B)&&u.length<=40e6){ try{ j=JSON.parse(dec.decode(u)); }catch(e){ j=null; } }
  if(j&&typeof j==='object'){
    if(j.format==='vfx') return r('efeito','.vfx effect (ToneFX)',{destino:'efeito',blocos:['delay','reverb','dist','mod'],resumo:'Open ToneFX VFX format.'});
    if(typeof j.architecture==='string'){ const n=namInfo(j), bl=sugereNam(n.gear); const res=[n.nome,n.autor?'by '+n.autor:'',n.gear?'type '+n.gear:'',n.loud!==null?'volume '+n.loud.toFixed(1).replace('.','.')+' dB':''].filter(Boolean).join(' · ');
      // o importador do programa tem a palavra final (confere camadas e canais, e acha a Lite dentro de um arquivo A2): o que ele recusa nao aparece como pronto
      if(o.namPick){ let msg=null; try{ o.namPick(dec.decode(u),nome); }catch(e){ msg=String(e&&e.message||e); } n.lite=!msg; if(msg) return r('nam','NAM capture',{blocos:bl,nam:n,resumo:res,erro:msg}); }
      if(!n.lite) return r('nam','NAM capture',{blocos:bl,nam:n,resumo:res,erro:n.sr&&n.sr!==48000?'this capture was made at '+n.sr+' Hz; the pedal only runs 48 kHz captures':'this capture is not A2 Lite (the pedal only runs 48 kHz A2 Lite). Look for its A2 version, which includes the Lite one'});
      return r('nam','NAM A2 Lite capture',{destino:'nam',blocos:bl,nam:n,resumo:res,avisos:n.comCab?['This capture already includes the cab. Turn the CAB block off, or the sound gets two cabs.']:[]}); }
    if(ehHlx(j)){ const h=hlxResumo(j); return r('hlx','Helix preset (.hlx)',{hlx:h,destino:h.blocos.length?'hlx':null,resumo:(h.nome?'“'+h.nome+'” · ':'')+h.blocos.length+' blocos'+(h.snaps?' · '+h.snaps+' snapshots':''),avisos:['The app reads the Helix chain and builds the closest preset with the pedal\'s own blocks.']}); }
    if(ehAida(j)){ const m=j.model_data; return r('aidax','AIDA-X model',{resumo:[typeof m.model==='string'?m.model:'',m.hidden_size?m.hidden_size+' units':'',m.sample_rate?m.sample_rate+' Hz':''].filter(Boolean).join(' · '),blocos:['amp','drive'],avisos:['An AIDA-X model does not run on the GP-200. You can look for the same gear as a NAM on TONE3000, or recreate the sound with a capture or a custom effect.']}); }
    return r('json','JSON file',{erro:'I did not recognize this JSON: it is not NAM, .vfx, Helix or AIDA-X'}); }
  return r('desconhecido','Unknown file',{erro:'I did not recognize this file'+(/\.\w+$/.test(nome)?' ('+nome.split('.').pop()+')':'')+'. The pedal uses .nam (A2 Lite), .wav (IR), .prst, full preset (.zip), .fxlab and .vfx'}); }

// ---- TONE3000 (https://www.tone3000.com/api). O login acontece no navegador do sistema; o programa nunca ve a senha.
const T3K_SITE='https://www.tone3000.com', T3K_API=T3K_SITE+'/api/v1';
// Chave publica do projeto (t3k_pub_...), criada em Settings > API Keys no TONE3000. Vazia = so o caminho manual (abrir o site e arrastar o arquivo).
const T3K_CHAVE='t3k_pub_9ESSIxofY35JAIXUV-SSVFyr2trlmCOz';
const LICENCA={t3k:'TONE3000 license: personal use, see the terms on the site','cc-by':'CC BY: you can use it, crediting the author','cc-by-sa':'CC BY-SA: you can use it, crediting the author and keeping the license','cc-by-nc':'CC BY-NC: you can use it, non-commercial only','cc-by-nc-sa':'CC BY-NC-SA: non-commercial, keeping the license','cc-by-nd':'CC BY-ND: you can use it, without changes','cc-by-nc-nd':'CC BY-NC-ND: non-commercial and without changes',cco:'CC0: public domain'};
const b64url=u=>{ let s=''; for(const c of u) s+=String.fromCharCode(c); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
/** Par do PKCE (S256). cr: crypto (window.crypto ou require('crypto').webcrypto). */
async function pkce(cr){ const v=b64url(cr.getRandomValues(new Uint8Array(32))), h=new Uint8Array(await cr.subtle.digest('SHA-256',new TextEncoder().encode(v))); return {verifier:v,challenge:b64url(h),state:b64url(cr.getRandomValues(new Uint8Array(16)))}; }
function autoriza({chave,volta,challenge,state,prompt,toneId,bl}){ if(!/^t3k_pub_[\w-]+$/.test(chave||'')) throw Error('the TONE3000 public key is missing');
  const q=new URLSearchParams({client_id:chave,redirect_uri:volta,response_type:'code',code_challenge:challenge,code_challenge_method:'S256',state}); if(prompt) q.set('prompt',prompt); if(prompt==='load_tone'&&toneId) q.set('tone_id',String(toneId));
  const b=bl&&bloco(bl); if(b&&b.gears){ q.set('gears',b.gears); q.set('format',b.formato); if(b.formato==='nam') q.set('architecture','2'); } return T3K_API+'/oauth/authorize?'+q; }
const erroT3K=async(r,o)=>{ let j=null; try{ j=await r.json(); }catch(e){} const m=j&&(j.error_description||j.message||j.error); return Object.assign(Error((r.status===429?'TONE3000 asked to wait a little. Try again in a minute':r.status===401?'the TONE3000 login expired. Sign in again':r.status===403?'TONE3000 did not allow this download for the app. Download it on the site and drag the file here':(o||'TONE3000 answered with an error')+(m?' ('+String(m).slice(0,120)+')':''))+' (HTTP '+r.status+')'+(r.status>=500?'. Try again in a few minutes':'')),{status:r.status}); };
/** Troca o codigo da volta do login por tokens. */
async function token(fx,{chave,code,verifier,volta,refresh}){ const b=new URLSearchParams(refresh?{grant_type:'refresh_token',refresh_token:refresh,client_id:chave}:{grant_type:'authorization_code',code,code_verifier:verifier,redirect_uri:volta,client_id:chave});
  const r=await fx(T3K_API+'/oauth/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:b.toString()}); if(!r.ok) throw await erroT3K(r,'TONE3000 did not accept the login'); const j=await r.json();
  if(!j.access_token) throw Error('TONE3000 did not send the access'); return {access:j.access_token,refresh:j.refresh_token||refresh||null,vence:Date.now()+1000*Math.max(60,+j.expires_in||3600)}; }
const tom=t=>({id:t.id,titulo:String(t.title||'').slice(0,80),autor:t.user?String(t.user.display_name||t.user.username||'').slice(0,40):'',licenca:t.license||'',licencaTexto:LICENCA[t.license]||'License not given: check on the site before using it',
  gear:t.gear||'',formato:t.format||'',tamanhos:Array.isArray(t.sizes)?t.sizes:[],imagem:Array.isArray(t.images)&&typeof t.images[0]==='string'?t.images[0]:'',url:typeof t.url==='string'&&t.url.indexOf(T3K_SITE+'/')===0?t.url:T3K_SITE+'/tones/'+t.id,
  baixados:+t.downloads_count||0,a2:+t.a2_models_count||0,irs:+t.irs_count||0});
/** Busca filtrada pelo bloco. Para NAM, so A2 no tamanho Lite, que e o que a pedaleira roda. */
async function busca(fx,acesso,{texto,bl,pagina}){ const b=bloco(bl)||bloco('amp'), q=new URLSearchParams({query:String(texto||'').slice(0,120),page:String(pagina||1),page_size:'12'}); if(b.gears) q.set('gears',b.gears); q.set('format',b.formato||'nam'); if((b.formato||'nam')==='nam'){ q.set('architecture','2'); q.set('sizes','lite'); }
  const r=await fx(T3K_API+'/tones/search?'+q,{headers:{Authorization:'Bearer '+acesso}}); if(!r.ok) throw await erroT3K(r,'the TONE3000 search failed'); const j=await r.json(); return {lista:(Array.isArray(j.data)?j.data:[]).map(tom),total:+j.total||0,paginas:+j.total_pages||1}; }
async function detalhe(fx,acesso,id){ const r=await fx(T3K_API+'/tones/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+acesso}}); if(!r.ok) throw await erroT3K(r); return tom(await r.json()); }
/** Modelos de um tom. serve: o que a pedaleira roda (NAM A2 Lite ou IR). */
async function modelos(fx,acesso,id,formato){ const r=await fx(T3K_API+'/models?tone_id='+encodeURIComponent(id)+'&page_size=100',{headers:{Authorization:'Bearer '+acesso}}); if(!r.ok) throw await erroT3K(r); const j=await r.json();
  return (Array.isArray(j.data)?j.data:[]).filter(m=>m&&typeof m.model_url==='string'&&/^https:\/\//.test(m.model_url)).map(m=>({id:m.id,nome:String(m.name||'').slice(0,80),tamanho:m.size||'',arq:String(m.architecture_version||''),url:m.model_url,
    serve:formato==='ir'?m.architecture_version===null||m.architecture_version===undefined:String(m.architecture_version)==='2'&&/lite/i.test(String(m.size||''))})); }
async function baixa(fx,acesso,m){ const r=await fx(m.url,{headers:{Authorization:'Bearer '+acesso}}); if(!r.ok) throw await erroT3K(r,'the download failed'); const u=new Uint8Array(await r.arrayBuffer()); if(u.length>64e6) throw Error('the file is too big');
  const n=(decodeURIComponent(m.url.split('?')[0].split('/').pop()||'')||m.nome||'captura').replace(/[^\w .()-]/g,'_').slice(-80); return {nome:n,dados:u}; }
/** Numero do tom num link do TONE3000 (https://www.tone3000.com/tones/nome-123). Qualquer outro endereco: null. */
function linkTom(s){ let u; try{ u=new URL(String(s||'').trim()); }catch(e){ return null; } if(u.protocol!=='https:'||!/^(www\.)?tone3000\.com$/.test(u.hostname)) return null; const m=u.pathname.match(/^\/tones\/(?:[\w-]*?-)?(\d+)\/?$/); return m?m[1]:null; }
/** Busca no site (caminho manual, sem chave). */
const buscaSite=(texto,bl)=>{ const b=bloco(bl), q=new URLSearchParams(); if(texto) q.set('query',String(texto).slice(0,120)); if(b&&b.gears) q.set('gears',b.gears); if(b&&b.formato) q.set('format',b.formato); return T3K_SITE+'/search'+(String(q)?'?'+q:''); };

// ---- conferencia antes de gravar
const vazio=n=>!n;
/* item: resultado de identifica (+ autor/licenca/fonte se veio do TONE3000). ctx: {modelo:'lt'|'gp200', slots:{nam:[nome],ir:[nome]}, namNoPreset:bool, bloco:id}
   -> {ok, kind, slot, substitui, onde, avisos, erro} */
function confere(item,ctx){ ctx=ctx||{}; const b=bloco(ctx.bloco)||bloco(item.blocos&&item.blocos[0])||null, av=(item.avisos||[]).slice(), out=(x)=>Object.assign({ok:!x.erro,kind:null,slot:null,substitui:null,onde:'',avisos:av,erro:null,bloco:b&&b.id},x);
  if(item.erro) return out({erro:item.erro});
  if(item.destino==='nam'||item.destino==='ir'){ const k=item.destino, L=(ctx.slots&&ctx.slots[k])||[], n=k==='nam'?32:20, livre=L.length?L.findIndex(vazio):-1, slot=Number.isInteger(ctx.slot)?ctx.slot:livre>=0?livre:null;
    if(b&&k==='ir'&&b.id!=='cab') av.push('An IR goes in the cab block (CAB), not in '+b.nome+'.');
    if(b&&k==='nam'&&!b.rotas.includes('nam')) av.push('A NAM capture does not fit '+b.nome+'. It goes to the block '+(item.blocos&&bloco(item.blocos[0])?bloco(item.blocos[0]).nome:'amp')+'.');
    if(k==='nam'&&ctx.namNoPreset) av.push('Only 1 NAM fits per preset. If the open preset already uses one, this one replaces it.');
    if(slot===null&&!L.length) av.push('Read the pedal slots to choose where to save.');
    if(slot===null&&L.length) av.push('All '+n+' slots are taken: choose which one to replace.');
    return out({kind:k,slot,substitui:slot!==null&&L[slot]?L[slot]:null,onde:(k==='nam'?'NAM ':'IR ')+(slot!==null?slot+1:'?')}); }
  if(item.destino==='prst'||item.destino==='pacote'||item.destino==='hlx') return out({kind:item.destino,onde:'open preset (saved only when you save)'});
  if(item.destino==='efeito'){ if(ctx.modelo&&item.alvo&&item.alvo!==ctx.modelo) return out({erro:'this effect was made for the other pedal'}); return out({kind:'efeito',onde:'one of the custom effect places'}); }
  return out({erro:'this kind of file does not go straight to the pedal yet'}); }

return {BLOCOS,bloco,identifica,wavInfo,namInfo,hlxResumo,confere,T3K:{SITE:T3K_SITE,API:T3K_API,CHAVE:T3K_CHAVE,LICENCA,pkce,autoriza,token,busca,detalhe,modelos,baixa,linkTom,buscaSite},FAM:{PRE,WAH,DST,AMP,NR,CAB,EQ,MOD,DLY,RVB,VOL,NAM}};
});
