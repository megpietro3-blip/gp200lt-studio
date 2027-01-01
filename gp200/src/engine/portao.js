/* portao.js - portao de qualidade: tudo o que entra no programa ou e criado nele passa aqui antes de ir para a pedaleira. Igual nos dois programas.
   avalia(entrada,ctx) -> relatorio {estado:'aprovado'|'aviso'|'bloqueado', tipo, formato, alvo, origem, testes, medidas, avisos, bloqueios, simplificacoes, proximo, sha256, versao}.
   entrada: {nome, dados (bytes do arquivo) | receita (efeito da IA ou do programa) | preset (objeto do core) | esquema (projeto tirado da foto de um esquema),
             processa (opcional: async (x Float32Array, {knobs,cauda}) -> Float32Array, quando o som sai de outro lugar), tipo (opcional), origem:{fonte,autor,licenca,licencaTexto,url,criadoPor}}
   esquema (Tarefa B): {versao, nome, legibilidade (0 a 1), componentes:[{ref,valor}], ligacoes:[['R1.2','C1.1']] ou [{de,para}], simplificacoes:[texto], receita (efeito.js; sem ela fica bloqueado)}.
   avisos e bloqueios: [{k (codigo fixo, nao muda com o idioma), m (o que houve), c (o que fazer)}].
   ctx: {modelo:'lt'|'gp200', cat (catalogo, para presets), slots:{nam,ir,snap} (nomes lidos; null = nao lido), semRefs, testar:false (pula o som)}
   O som so e medido quando o programa sabe tocar o item no computador (efeito de um motor nosso, NAM, IR). Os sinais de teste sao feitos aqui, sempre iguais.
   tela(x) mostra o relatorio antes de gravar, pede confirmacao para aviso, guarda o relatorio na biblioteca deste computador e segura o bloqueado em quarentena. */
(function(root,f){ if(typeof module==='object'&&module.exports){ const fs=require('fs'), L=n=>{ let v; return ()=>v||(v=n()); };
    module.exports=f({CRIAR:L(()=>require('./criar.js')),E:L(()=>require('./efeito.js')),VFX:L(()=>require('./vfx.js')),IN:L(()=>require('./instala.js')),NAM:L(()=>require('./nam_engine.js')),VOL:L(()=>require('./volume.js')),C:L(()=>require('../core.js')),U:L(()=>require('./gp200usb.js')),
      IMP:L(()=>{ require('./nam_a2lite.js'); const w={}; new Function('window','NamEngine',fs.readFileSync(__dirname+'/importers.js','utf8'))(w,require('./nam_engine.js')); return w.IMP; })}); }
  else root.PORTAO=f({CRIAR:()=>root.CRIAR,E:()=>root.EFEITO,VFX:()=>root.VFX,IN:()=>root.INSTALA,NAM:()=>root.NamEngine,VOL:()=>root.VOLUME,C:()=>root.GPCORE,U:()=>root.GP200USB,IMP:()=>root.IMP}); })(typeof self!=='undefined'?self:this,function(D){
'use strict';
const VERSAO='1.0', ALVO={lt:'GP-200LT',gp200:'GP-200'}, VX={lt:'gp200lt',gp200:'gp200'}, LIM=12, dec=new TextDecoder();
// ------------------------------------------------------------- SHA-256 (sem depender de crypto.subtle, que nao existe fora de https)
const K32=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function sha256(u){ const n=u.length, T=((n+72)>>6)<<6, m=new Uint8Array(T), v=new DataView(m.buffer), w=new Int32Array(64), h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]; m.set(u); m[n]=0x80; v.setUint32(T-4,n*8>>>0); v.setUint32(T-8,Math.floor(n/0x20000000));
  const ro=(x,k)=>x>>>k|x<<32-k; for(let p=0;p<T;p+=64){ for(let i=0;i<16;i++) w[i]=v.getInt32(p+4*i); for(let i=16;i<64;i++){ const a=w[i-15], b=w[i-2]; w[i]=(ro(a,7)^ro(a,18)^a>>>3)+w[i-7]+(ro(b,17)^ro(b,19)^b>>>10)+w[i-16]|0; }
    let [a,b,c,d,e,f,g,k]=h; for(let i=0;i<64;i++){ const t1=k+(ro(e,6)^ro(e,11)^ro(e,25))+(e&f^~e&g)+K32[i]+w[i]|0, t2=(ro(a,2)^ro(a,13)^ro(a,22))+(a&b^a&c^b&c)|0; k=g; g=f; f=e; e=d+t1|0; d=c; c=b; b=a; a=t1+t2|0; }
    [a,b,c,d,e,f,g,k].forEach((x,i)=>{ h[i]=h[i]+x|0; }); } return h.map(x=>(x>>>0).toString(16).padStart(8,'0')).join(''); }
// ------------------------------------------------------------- relatorio
const n1=v=>Number.isFinite(v)?(Math.round(v*10)/10).toFixed(1).replace('.','.'):v===-Infinity?'-∞':'?', r1=v=>Number.isFinite(v)?Math.round(v*10)/10:v===-Infinity?-999:null;
const s0=(v,n)=>typeof v==='string'?v.trim().slice(0,n||120):'';
const av=(R,m,c,k)=>{ R.avisos.push({k:k||'',m,c:c||''}); }, bl=(R,m,c,k)=>{ R.bloqueios.push({k:k||'',m,c:c||''}); }, nao=(R,nome,porque)=>{ R.testes.push({nome,feito:false,porque}); };
function novo(e,mod){ const o=e.origem&&typeof e.origem==='object'?e.origem:{};
  return {versao:VERSAO,quando:Date.now(),nome:s0(e.nome,80),tipo:'',rotulo:'',tamanho:0,sha256:'',formato:{},alvo:{modelo:mod,nome:ALVO[mod],bloco:''},
    origem:{fonte:s0(o.fonte),autor:s0(o.autor,60),licenca:s0(o.licenca,30),licencaTexto:s0(o.licencaTexto),url:s0(o.url,200),criadoPor:['ia','programa','pessoa'].includes(o.criadoPor)?o.criadoPor:'importado'},
    testes:[],medidas:{},avisos:[],bloqueios:[],simplificacoes:[],estado:'',proximo:''}; }
function fecha(R){ R.estado=R.bloqueios.length?'bloqueado':R.avisos.length?'aviso':'aprovado';
  R.proximo=R.bloqueios.length?R.bloqueios[0].c||'This item cannot go to the pedal.':R.avisos.length?'Read the warnings. If everything is fine, confirm to write.':'Ready to write.'; return R; }
/* Nome de marca em algo que o programa ou a IA criou: so avisa (pode ser so a inspiracao do som). Palavras comuns demais (Orange, Rat, Zoom) ficam de fora. */
const MARCAS=['Boss','Ibanez','Tube Screamer','Tubescreamer','Klon','Fender','Marshall','Mesa Boogie','Boogie','Vox','Peavey','EVH','5150','Electro-Harmonix','EHX','Big Muff','MXR','Dunlop','Cry Baby','ProCo','Strymon','Eventide','TC Electronic','Line 6','Helix','Valeton','Friedman','Soldano','Diezel','Bogner','ENGL','Kemper','Neural DSP','Fuzz Face','Univox','Uni-Vibe','JHS','Keeley','Wampler','Fulltone','DigiTech','Whammy','Hughes & Kettner','Laney','Dumble','Darkglass','Ampeg','Roland','Jazz Chorus','Walrus','Catalinbread','EarthQuaker','Chase Bliss','Hiwatt','Matchless','Maxon','Xotic','Suhr'];
function marca(R,nome){ const s=' '+String(nome||'').toLowerCase().replace(/[^a-z0-9&]+/g,' ')+' ', m=MARCAS.find(x=>s.includes(' '+x.toLowerCase().replace(/[^a-z0-9&]+/g,' ').trim()+' '));
  if(m) av(R,'The name “'+nome+'” uses the brand '+m+'.','Change it to a name of your own before sharing: the brand belongs to another company.','marca'); }
// ------------------------------------------------------------- sinais de teste e medidas (sempre iguais)
const db=v=>v>0?20*Math.log10(v):-Infinity;
const seno=(f,a,n,sr,dc)=>{ const x=new Float32Array(n); for(let i=0;i<n;i++) x[i]=(dc||0)+a*Math.sin(2*Math.PI*f*i/sr); return x; };
const pico=(y,i0,i1)=>{ let m=0; for(let i=i0||0;i<(i1===undefined?y.length:i1);i++){ const v=Math.abs(y[i]); if(v>m) m=v; } return m; };
const rms=(y,i0,i1)=>{ i0=Math.max(0,i0); i1=Math.min(y.length,i1); let s=0; for(let i=i0;i<i1;i++) s+=y[i]*y[i]; return i1>i0?Math.sqrt(s/(i1-i0)):0; };
const rmsAC=(y,i0,i1)=>{ i0=Math.max(0,i0); i1=Math.min(y.length,i1); if(i1<=i0) return 0; let m=0; for(let i=i0;i<i1;i++) m+=y[i]; m/=i1-i0; let s=0; for(let i=i0;i<i1;i++) s+=(y[i]-m)**2; return Math.sqrt(s/(i1-i0)); };
const naoFin=y=>{ let n=0; for(const v of y) if(!Number.isFinite(v)) n++; return n; };
const salto=(y,i0,i1)=>{ let m=0; for(let i=Math.max(1,i0);i<i1;i++){ const d=Math.abs(y[i]-y[i-1]); if(d>m) m=d; } return m; };
/** Cauda em duas metades (depois que a entrada para em p). */
const metades=(y,p)=>{ const m=p+((y.length-p)>>1); return [db(rmsAC(y,p,m)),db(rmsAC(y,m,y.length))]; };
/** Oscila: depois que a entrada para, a cauda cresce, fica bem mais alta que o que entrou (ent), ou fica parada no mesmo volume. */
const oscila=(ent,a,b)=>b>-60&&(b>a+1||b>ent+6||Math.abs(b-a)<.5);
/** Estalo ao ligar: o maior degrau (segunda diferenca) nos primeiros ms, absoluto e comparado com o som ja parado. */
function clique(y,n0,i0,i1){ const d=(a,b)=>{ let m=0; for(let i=Math.max(2,a);i<b;i++) m=Math.max(m,Math.abs(y[i]-2*y[i-1]+y[i-2])); return db(m); }, a=d(0,n0), b=d(i0,i1); return {abs:a,rel:Number.isFinite(a)&&Number.isFinite(b)?a-b:0}; }
/** Amplitude do seno f entre i0 e i1 (DFT de um ponto com janela Hann). */
function amp(y,f,sr,i0,i1){ let re=0,im=0,sw=0; const N=i1-i0, w=2*Math.PI*f/sr; for(let i=0;i<N;i++){ const h=.5-.5*Math.cos(2*Math.PI*i/(N-1)), v=y[i0+i]*h; re+=v*Math.cos(w*i); im+=v*Math.sin(w*i); sw+=h; } return 2*Math.hypot(re,im)/sw; }
const dobra=(f,sr)=>{ f%=sr; return f>sr/2?sr-f:f; };
function guitarra(sr,seg){ const V=D.VOL(); return V?V.guitarra(sr,seg):seno(196,.3,Math.round(sr*seg),sr); }
const nivel=(y,sr)=>{ const V=D.VOL(); return V?V.mede([y],sr).total:db(rms(y,0,y.length)); };
/** Mede um processador P(x,{knobs,cauda}) -> y (mono, sr). o: {knobs:[{nome,min,max,valor}], drive, cauda (s), curto}. Guarda os numeros em R.medidas. */
async function testaSom(R,P,sr,o){ const M=R.medidas, kn=o.knobs||[], val=kn.map(k=>k.valor), N=s=>Math.round(s*sr), cs=o.cauda||1, ok={};
  const roda=async(x,op)=>{ op=op||{}; const y=await P(x,{knobs:op.knobs||val,cauda:op.cauda||0}); if(!y||!(y.length>=x.length)) throw Error('the processor did not return the sound'); return y; };
  // estabilidade: seno de 220 Hz a -12 dB, depois silencio
  const x1=seno(220,.25,N(.5),sr), y1=await roda(x1,{cauda:cs}), nf=naoFin(y1), pk=db(pico(y1)), on=db(rms(y1,N(.1),N(.5))), [a0,a1]=metades(y1,N(.5)), osc=oscila(db(rms(x1,0,x1.length)),a0,a1);
  const cl=clique(y1,N(.005),N(.1),N(.4)), sd=(()=>{ let m=0; for(let i=N(.1);i<N(.5);i++) m=Math.max(m,Math.abs(y1[i]-x1[i])); return db(m); })();
  let cms=null; const J=N(.01), alvo=Math.max(a0-60,-90); for(let i=N(.5);i+J<=y1.length;i+=J) if(db(rmsAC(y1,i,i+J))<alvo){ cms=Math.round((i-N(.5))/sr*1000); break; }
  M.estabilidade={naoFinitos:nf,picoDb:r1(pk),saidaDb:r1(on),caudaInicioDb:r1(a0),caudaFimDb:r1(a1),oscila:osc,cliqueLigarDb:r1(cl.rel),degrauLigarDb:r1(cl.abs),saltoDesligarDb:r1(sd),caudaMs:cms,caudaTestadaS:cs};
  ok.estabilidade=!(nf||pk>LIM||on<-70||osc); R.testes.push({nome:'estabilidade',feito:true,ok:ok.estabilidade});
  if(nf) bl(R,'The sound turns into invalid numbers (NaN or infinity).','This effect would freeze the pedal. Make it again with other settings.','nan');
  else if(pk>LIM) bl(R,'The volume shoots up (peak of '+n1(pk)+' dB).','Make it again with less gain or less feedback.','dispara');
  if(!nf&&on<-70) bl(R,'No sound comes through while the guitar is playing.','Check the mix and the volume, and make the effect again.','mudo');
  if(!nf&&osc) bl(R,'Keeps sounding on its own after you stop (it oscillates).','Lower the feedback and make it again.','oscila');
  if(!nf&&cl.abs>-40&&cl.rel>12) av(R,'May click when switched on (step of '+n1(cl.abs)+' dB at the start).','Switch it on with the volume low the first time and listen.','estalo');
  if(nf) return;
  // nivel: guitarra de teste em dois volumes, comparada com o som sem o efeito
  const g=guitarra(sr,o.curto?1.2:2), L=[]; for(const s of [1,.1]){ const x=g.map(v=>v*s), y=await roda(x), a=nivel(x,sr), b=nivel(y,sr); L.push({entradaDb:r1(a),saidaDb:r1(b),ganhoDb:r1(b-a),picoDb:r1(db(pico(y)))}); }
  M.nivel={volumes:L,volumeVsBypassDb:L[0].ganhoDb,folgaDb:r1(-L[0].picoDb)}; R.testes.push({nome:'nivel',feito:true,ok:L[0].picoDb<=0&&Math.abs(L[0].ganhoDb)<=12});
  if(!o.soMede&&L[0].picoDb>0) av(R,'Goes over 0 dB at the output with the guitar at normal volume (peak of '+n1(L[0].picoDb)+' dB).','Lower the effect\'s volume (Level).','clip');
  if(!o.soMede&&Math.abs(L[0].ganhoDb)>12) av(R,'It is '+n1(Math.abs(L[0].ganhoDb))+' dB '+(L[0].ganhoDb>0?'louder':'quieter')+' than the sound without the effect.','Set the volume so switching it on is not a shock.','volume');
  // corte: curva de saida por entrada (seno de 220 Hz) e distorcao harmonica
  const curva=[]; let ini=null, g0=null; for(const e of [-36,-24,-18,-12,-6,0]){ const x=seno(220,Math.pow(10,e/20),N(.2),sr), y=await roda(x), i0=N(.06), i1=N(.2), a=amp(y,220,sr,i0,i1); let hs=0; for(let k=2;k<=8&&220*k<sr/2;k++) hs+=amp(y,220*k,sr,i0,i1)**2;
    const out=db(a), thd=a>0?100*Math.sqrt(hs)/a:0, gn=out-e; if(g0===null) g0=gn; if(ini===null&&(thd>1||gn<g0-1)) ini=e; curva.push([e,r1(out),r1(thd)]); }
  M.corte={hz:220,curva,inicioDb:ini}; R.testes.push({nome:'corte',feito:true,ok:true});
  // resposta: ganho em 100 Hz, 1 kHz e 5 kHz, com cada knob principal em 3 posicoes
  const HZ=[100,1000,5000], resp=async kv=>{ const r=[]; for(const f of HZ){ const x=seno(f,.063,N(.15),sr), y=await roda(x,{knobs:kv}); r.push(r1(db(amp(y,f,sr,N(.05),N(.15)))+24)); } return r; }, RK=[];
  if(kn.length) for(const [j,k] of kn.slice(0,3).entries()){ const pos=[]; for(const v of [k.min,(k.min+k.max)/2,k.max]){ const kv=val.slice(); kv[j]=v; pos.push({valor:r1(v),db:await resp(kv)}); } RK.push({nome:k.nome,pos}); }
  else RK.push({nome:'',pos:[{valor:null,db:await resp(val)}]});
  M.resposta={hz:HZ,knobs:RK}; R.testes.push({nome:'resposta',feito:true,ok:true});
  // aliasing (drive, distorcao, fuzz, NAM): seno de 5 kHz forte; o que volta dobrado abaixo da metade da taxa e sujeira
  if(o.drive){ const f=5000, x=seno(f,.5,N(.2),sr), y=await roda(x), i0=N(.05), i1=N(.2), a=amp(y,f,sr,i0,i1); let s=0; for(let k=2;k<=12;k++) if(f*k>sr/2){ const z=dobra(f*k,sr); if(Math.abs(z-f)>50) s+=amp(y,z,sr,i0,i1)**2; }
    const tot=rms(y,i0,i1), al=tot>0?db(Math.sqrt(s/2)/tot):-Infinity; M.aliasing={hz:f,nivelDb:r1(al),fundamentalDb:r1(db(a))}; R.testes.push({nome:'aliasing',feito:true,ok:al<=-20});
    if(al>-20) av(R,'Metallic hiss on high notes with distortion (aliasing at '+n1(al)+' dB).','Use less gain, or cut the treble before the distortion.','aliasing'); }
  else nao(R,'aliasing','Only measured on drive, distortion, fuzz and NAM.');
  // tempo: atraso (impulso) e cauda
  const xi=new Float32Array(N(.3)); xi[0]=.5; const yi=await roda(xi), mi=pico(yi); let lat=null; for(let i=0;i<yi.length;i++) if(Math.abs(yi[i])>=.5*mi&&mi>0){ lat=r1(i/sr*1000); break; }
  M.tempo={latenciaMs:lat,caudaMs:cms}; R.testes.push({nome:'tempo',feito:true,ok:true});
  // robustez: knobs nos extremos, entrada muito fraca e muito forte, corrente continua
  const ex=[]; let rob=true; if(kn.length) for(const [nm,kv] of [['min',kn.map(k=>k.min)],['max',kn.map(k=>k.max)]]){ const y=await roda(x1,{knobs:kv,cauda:cs>=3?2*cs:cs}), f=naoFin(y), p=db(pico(y)), [b0,b1]=metades(y,N(.5)), os=!f&&oscila(db(rms(x1,0,x1.length)),b0,b1);
    ex.push({knobs:nm,naoFinitos:f,picoDb:r1(p),caudaInicioDb:r1(b0),caudaFimDb:r1(b1),oscila:os}); const q=nm==='min'?'With the knobs at minimum, ':'With the knobs at maximum, ';
    if(f||p>LIM){ rob=false; bl(R,q+(f?'the sound turns into invalid numbers.':'the volume shoots up (peak of '+n1(p)+' dB).'),'Narrow the knob ranges and make the effect again.','extremo'); }
    else if(os) av(R,q+'the effect keeps sounding on its own, without stopping.','Some delays do this on purpose. If it is not what you want, narrow the range of the repeat knob.','extremo-oscila'); }
  const yb=await roda(seno(220,1e-4,N(.3),sr)), ya=await roda(seno(220,2,N(.3),sr)), yd=await roda(seno(220,.1,N(.4),sr,.25)), fb=naoFin(yb)+naoFin(ya)+naoFin(yd), pa=db(pico(ya));
  const med=(y,i0,i1)=>{ let s=0; for(let i=i0;i<i1;i++) s+=y[i]; return db(Math.abs(s/(i1-i0))); }, dc=med(y1,N(.1),N(.5)), dci=med(yd,N(.2),N(.4));
  M.robustez={extremos:ex,baixoSaidaDb:r1(db(rms(yb,N(.1),N(.3)))),altoPicoDb:r1(pa),dcGeradoDb:r1(dc),dcEntradaSaidaDb:r1(dci),naoFinitos:fb};
  if(fb){ rob=false; bl(R,'With a very weak, very strong or DC input, the sound turns into invalid numbers.','This effect would freeze the pedal. Make it again with other settings.','robustez-nan'); }
  else if(pa>LIM+6){ rob=false; bl(R,'With a very strong guitar at the input, the volume shoots up (peak of '+n1(pa)+' dB).','Make it again with less gain.','entrada-forte'); }
  if(dc>-30) av(R,'Generates DC at the output ('+n1(dc)+' dB).','May click when switched on and off.','dc');
  R.testes.push({nome:'robustez',feito:true,ok:rob}); }
/** Processadores: efeito com receita, .fxlab de motor nosso, NAM e IR (convolucao, como a pedaleira faz). Mono -> mono. */
const est=x=>{ const s=new Float32Array(2*x.length); for(let i=0;i<x.length;i++) s[2*i]=s[2*i+1]=x[i]; return s; }, esq=y=>{ const o=new Float32Array(y.length>>1); for(let i=0;i<o.length;i++) o[i]=y[2*i]; return o; };
const pReceita=r=>async(x,o)=>esq(await D.E().tocar(r,est(x),{knobs:o.knobs,cauda:o.cauda}));
const pArquivo=b=>async(x,o)=>esq(await D.E().tocarArquivo(b,est(x),{knobs:o.knobs,cauda:o.cauda}));
const pIr=h=>async(x,o)=>{ const n=x.length+Math.round((o.cauda||0)*44100), y=new Float32Array(n); for(let i=0;i<x.length;i++){ const v=x[i]; if(!v) continue; for(let k=0;k<h.length&&i+k<n;k++) y[i+k]+=v*h[k]; } return y; };
// ------------------------------------------------------------- cada tipo
function namArq(j){ const S=j.config&&Array.isArray(j.config.submodels)?j.config.submodels.map(s=>s&&s.model).filter(Boolean):[], lite=m=>!!m&&m.architecture==='WaveNet'&&Array.isArray(m.weights)&&m.weights.length===1871, L=lite(j)?j:S.find(lite);
  const a2=j.architecture==='SlimmableContainer'||!!(j.config&&Array.isArray(j.config.layers)&&j.config.layers.some(l=>l&&Array.isArray(l.kernel_sizes)));
  const pesos=Array.isArray(j.weights)?j.weights.length:S.reduce((s,m)=>s+(Array.isArray(m.weights)?m.weights.length:0),0);
  return {nome:L?(j.architecture==='SlimmableContainer'?'A2 (with A2 Lite inside)':'A2 Lite'):a2?'A2 Full (without A2 Lite)':j.architecture==='WaveNet'?'A1 (classic WaveNet)':String(j.architecture||'?').slice(0,30),sr:+((L||j).sample_rate||j.sample_rate||0),pesos,lite:!!L}; }
async function checaNam(R,u,e,ctx){ R.tipo='nam'; R.rotulo='NAM capture'; R.alvo.bloco='NAM'; const t=dec.decode(u); let j; try{ j=JSON.parse(t); }catch(x){ return bl(R,'The file is not a valid .nam (the text is broken).','Download the file again.','nam-texto'); }
  if(!j||typeof j!=='object'||typeof j.architecture!=='string') return bl(R,'The file is not a .nam (the architecture is missing).','Choose a .nam file.','nam-formato');
  const a=namArq(j), K=D.CRIAR(), inf=K?K.namInfo(j):null; R.formato={arquitetura:a.nome,amostragemHz:a.sr||null,pesos:a.pesos,versao:s0(j.version,12)};
  if(inf){ R.formato.equipamento=inf.nome; R.formato.tipoEquipamento=inf.gear; R.formato.volumeDb=inf.loud; if(!R.origem.autor) R.origem.autor=inf.autor; }
  let m; try{ m=D.IMP().namPick(t,R.nome); }catch(x){ return bl(R,String(x&&x.message||x)+'.',a.lite?'Download the file again.':'Look for the A2 version of this capture, which includes the A2 Lite (on TONE3000, filter by A2 and Lite size).','nam-incompativel'); }
  if(m.sub!=null) R.simplificacoes.push('The file has several sizes; only the A2 Lite goes, which is what the pedal runs.');
  if(inf&&inf.comCab) av(R,'This capture already includes the cabinet (cab).','Turn off the preset\'s CAB block, or the sound will have two cabinets.','nam-cab');
  R.medidas.custo={dsp:'fixed (A2 Lite)',pesos:1871};
  if(ctx.testar===false) return nao(R,'som','Sound test turned off.'); const eng=D.NAM().loadNam(m.model);
  await testaSom(R,(x,o)=>{ const z=new Float32Array(x.length+Math.round((o.cauda||0)*48000)); z.set(x); return eng.process(z); },48000,{drive:true,cauda:.3,curto:true,soMede:true});
  nao(R,'knobs','The NAM knobs (gain, volume and tone) belong to the pedal and are calibrated when writing; they are not measured here.'); }
async function checaIr(R,u,e,ctx){ R.tipo='ir'; R.rotulo='IR (cab response)'; R.alvo.bloco='CAB'; const I=D.IMP(), buf=u.buffer.slice(u.byteOffset,u.byteOffset+u.length); let w,r;
  try{ w=I.parseWav(buf); r=I.irFromWav(buf); }catch(x){ return bl(R,'The WAV cannot be read: '+String(x&&x.message||x)+'.','Export the IR again as mono WAV, 24 bits, 44.1 kHz.','wav'); }
  const ms=w.frames/w.rate*1000; R.formato={amostragemHz:w.rate,bits:w.flt?'float 32':w.bits,canais:w.ch,duracaoMs:r1(ms),amostras:w.frames}; R.medidas.custo={dsp:'fixed (1024 points)',pontos:1024};
  if(!r.peak) return bl(R,'The IR is silent.','Check that you exported the right file.','ir-mudo');
  if(w.rate!==44100) R.simplificacoes.push('Converted from '+w.rate+' Hz to 44.1 kHz.');
  if(w.ch===2) av(R,'Stereo IR: the pedal only uses the left channel.','If the two sides are different, export it in mono.','ir-estereo');
  if(ms>23.3){ const c=Math.round(.0232*w.rate); let a=0,b=0; for(let i=0;i<w.frames;i++){ const v=w.flo(i)**2; a+=v; if(i<c) b+=v; } const p=a>0?100*(1-b/a):0; R.medidas.ir={perdaCaudaPct:r1(p)};
    av(R,'Long IR ('+n1(ms)+' ms): the pedal only uses the first 23 ms; '+n1(p)+'% of the energy is left out.','Use a short IR, or accept the cut.','ir-longo'); R.simplificacoes.push('Cut at 23 ms (1024 points).'); }
  let cheio=0; for(let i=0;i<r.n;i++) if(Math.abs(r.samples[i])>=8388600) cheio++; if(cheio>1) av(R,'The IR hits the limit at '+cheio+' points (it may be clipped).','Export it with the volume a little lower.','ir-clip');
  const h=Float32Array.from(r.samples.subarray(0,r.n),v=>v/8388608); let s=0,e2=0,ab=0,pi=0; for(let i=0;i<h.length;i++){ s+=h[i]; e2+=h[i]*h[i]; ab+=Math.abs(h[i]); if(Math.abs(h[i])>Math.abs(h[pi])) pi=i; }
  R.medidas.ir=Object.assign(R.medidas.ir||{},{picoEmMs:r1(pi/44.1),ganhoDcDb:r1(db(Math.abs(s))),energiaDb:r1(db(Math.sqrt(e2))),piorCasoDb:r1(db(ab))});
  if(ctx.testar===false) return nao(R,'som','Sound test turned off.'); await testaSom(R,pIr(h),44100,{cauda:.1,soMede:true}); nao(R,'volume','The IR volume is measured on the raw convolution; the pedal has the CAB block\'s Volume to adjust it.'); }
const cloOk=b=>{ if(b[0]!==0x56||b[1]!==0x54||b[2]!==0x53||b[3]!==0x49) return true; let c=0xFFFF; for(let i=12;i<0x1288;i++){ c^=b[i]; for(let k=0;k<8;k++) c=c&1?c>>>1^0xA001:c>>>1; } return b[8]===c>>>8&&b[9]===(c&255); };
function checaSnap(R,u){ R.tipo='snap'; R.rotulo='SnapTone capture'; R.alvo.bloco='SnapTone'; const U=D.U(); R.formato={bytes:u.length};
  if(u.length!==8192&&u.length!==8840) return bl(R,'Unexpected size ('+u.length+' bytes): a SnapTone capture has 8,192 or 8,840 bytes.','Use the original .clo or the capture exported by this program.','snap-tamanho');
  let b=u.slice(0,8192); const vt=b[0]===0x56&&b[1]===0x54&&b[2]===0x53&&b[3]===0x49; R.formato.cabecalho=vt?'VTSI (.clo)':'capture (.bin)';
  if(!cloOk(b)) return bl(R,'The capture is damaged (the checksum does not match).','Download or export the file again.','snap-soma');
  if(!vt&&U&&U.snapToClo){ try{ b=U.snapToClo(b); R.simplificacoes.push('Converted to the GP-200 .clo format.'); }catch(x){ return bl(R,'The capture was refused: '+String(x&&x.message||x)+'.','Use another capture.','snap-recusada'); } }
  const ck=U&&U.inspectSnapBlob?U.inspectSnapBlob(b):{ok:true}; if(!ck.ok) return bl(R,'The capture was refused: '+(ck.errors||[]).join('; ')+'.','Use another capture.','snap-recusada');
  nao(R,'som','The program cannot play SnapTone on the computer; the sound can only be heard on the pedal.'); }
/** Preset: confere blocos, faixas dos knobs e o que ele usa da pedaleira. O som dos blocos de fabrica nao roda no computador. */
function checaPreset(R,p,ctx,soma){ R.tipo='preset'; R.rotulo='Preset'; R.alvo.bloco='preset'; const C=D.C(), cat=ctx.cat; R.formato={nome:p.name,autor:p.author};
  if(soma===false) av(R,'The file\'s checksum is wrong.','It may be a hand-edited file. Check the sound after writing.','prst-soma');
  if(p.badChain) av(R,'The block order was invalid and goes back to the default order.','Check the block order after writing.','ordem');
  if(R.origem.criadoPor==='ia') marca(R,p.name);
  nao(R,'som','The factory amps and effects only run inside the pedal; the preset\'s sound is not measured on the computer.'); if(!cat) return;
  const des=[], fora=[], falta=[], S=ctx.slots||{}, vz=(L,i)=>!!L&&L[i]!==null&&L[i]!==undefined&&!L[i]; let cheios=0;
  p.blocks.forEach((b,k)=>{ const d=cat.dec(k,b.id); if(!d){ des.push(C.MODS[k]); return; } if(d.none) return; cheios++; const m=cat.model(d.f,d.i); if(!m) return;
    for(const q of m.p){ const v=b.fl[q.s], z=C.eff(q,b.fl); if(!Number.isFinite(v)||v<z.mn-1e-4||v>z.mx+1e-4) fora.push(C.MODS[k]+' · '+q.n+': '+(Number.isFinite(v)?n1(v):'?')+' → '+n1(C.legal(z,Number.isFinite(v)?v:z.d))); }
    if(ctx.semRefs) return; if(d.f===C.NAM&&vz(S.nam,d.i)) falta.push('NAM '+(d.i+1)); else if(m.ir!=null&&vz(S.ir,m.ir)) falta.push('IR '+(m.ir+1)); else if(m.snap!=null&&vz(S.snap,m.snap)) falta.push('SnapTone '+m.n); });
  R.medidas.blocos={usados:cheios,desconhecidos:des.length,foraDaFaixa:fora.length};
  if(des.length&&!cheios) bl(R,'No block of this preset is known here: it looks like it is from the other pedal.','Open it in the program for the '+ALVO[R.alvo.modelo==='lt'?'gp200':'lt']+'.','outra-pedaleira');
  else if(des.length) av(R,'Blocks with an unknown code become Empty: '+des.join(', ')+'.','Check these blocks after writing.','bloco-desconhecido');
  if(fora.length){ av(R,fora.length+' setting(s) out of range go with the nearest valid value.','Check the knobs of these blocks.','fora-faixa'); R.simplificacoes.push(...fora.slice(0,20)); }
  if(falta.length) av(R,'The preset uses '+falta.join(', ')+', which is empty on this pedal.','Write the missing file to that slot, or change the block.','falta-ref'); }
const conferida=r=>{ const E=D.E(); if(!r||typeof r!=='object'||!Array.isArray(r.knobs)||!Array.isArray(r.avisos)) return false; if(r.motor==='livre') return Array.isArray(r.pecas)&&r.pecas.every(p=>p&&typeof p.t==='string'); if(r.motor==='copia') return !!r.dados&&Array.isArray(r.dados.pre); return !!E.C[r.motor]&&!!r.ajustes&&typeof r.ajustes==='object'&&Object.keys(E.C[r.motor]).every(c=>Number.isFinite(r.ajustes[c])); };
const BLOCO={eco:'delay',noite:'delay',sala:'reverb',pedal:'drive',grave:'pre',livre:'mod',copia:'drive'};
/** Efeito proprio: .fxlab ou .vfx (bytes), com ou sem a receita. */
async function checaEfeito(R,u,e,ctx,r){ const E=D.E(), V=D.VFX(), IN=D.IN(), mod=R.alvo.modelo; R.tipo='efeito'; R.rotulo=r?'Custom effect (recipe)':'Custom effect .fxlab'; let b=u;
  if(!(u[0]===0x46&&u[1]===0x58&&u[2]===0x4c)){ R.rotulo='ToneFX .vfx effect'; let d; try{ d=JSON.parse(dec.decode(u)); }catch(x){ return bl(R,'This .vfx file is broken.','Download the file again.','vfx-defeito'); }
    const T=Array.isArray(d.rates)?d.rates:null; R.formato.taxas=T; if(T&&!T.includes(44100)) return bl(R,'The effect does not accept 44.1 kHz, which is the pedal\'s rate.','Ask the author for a 44.1 kHz version.','vfx-taxa');
    const pede=[d.needs,...(Array.isArray(d.builds)?d.builds:[]).map(z=>z&&z.needs)].flatMap(x=>Array.isArray(x)?x.map(String):typeof x==='number'?[x&1?'dry':'',x&2?'background':''].filter(Boolean):[]);
    if(pede.some(x=>/dry/i.test(x))) return bl(R,'The effect asks for the dry signal (VFX_NEEDS_DRY), which the pedal does not provide.','Ask the author for a version without it.','vfx-dry');
    if(pede.some(x=>/background/i.test(x))) return bl(R,'The effect asks for background work (VFX_NEEDS_BACKGROUND), which the pedal does not have.','Ask the author for a version without it.','vfx-background');
    let v; try{ v=V.abre(dec.decode(u),VX[mod]); }catch(x){ return bl(R,String(x&&x.message||x)+'.',x&&x.code==='alvo'?'Ask the author for the version for the '+ALVO[mod]+'.':'Download the file again.','vfx'); } b=v.bytes; R.alvo.bloco=v.bloco; }
  let f; try{ f=E.ler(b); }catch(x){ return bl(R,'It is not a valid .fxlab effect.','Export or download the effect again.','fxlab'); }
  const mt=E.motorDe(b), cabe=V.ALVO[VX[mod]].cabe, motor=mt?mt.motor:r?r.motor:'livre', lug=(mod==='lt'?IN.LT:IN).lugares(motor,f.ocupa); if(!R.alvo.bloco) R.alvo.bloco=BLOCO[motor]||'mod';
  Object.assign(R.formato,{formato:'FXL1',bytes:b.length,codigoBytes:f.ocupa,estadoBytes:f.estado,memoriaBytes:f.historia,knobs:f.knobs.length,motor:mt?mt.motor:'',taxaHz:44100});
  R.medidas.custo={dsp:r&&r.motor==='livre'?Math.round(100*r.custo/E.TETO)+'%':'fixed (ready-made engine)',codigoBytes:f.ocupa,cabeBytes:cabe,estadoBytes:f.estado,memoriaBytes:f.historia,lugares:lug.length};
  if(b.length>IN.MAX) bl(R,'Effect too big ('+b.length+' bytes; the maximum is '+IN.MAX+').','Simplify the effect and create it again.','fxlab-grande');
  else if(f.ocupa>cabe) bl(R,'Does not fit in the '+ALVO[mod]+': it uses '+f.ocupa+' bytes of code, and the maximum is '+cabe+'.','Simplify the effect (fewer pieces) and create it again.','fxlab-cabe');
  else if(!lug.length) bl(R,'No own-effect place on the '+ALVO[mod]+' has room for it.','Simplify the effect (fewer pieces) and create it again.','fxlab-lugar');
  if(!mt&&!r&&!e.processa) av(R,'Code from another source: the program checks the format, but cannot play this effect on the computer.','Only install it if you trust whoever made it. Switch it on with the volume low the first time.','codigo-externo');
  if(r||R.origem.criadoPor!=='importado') marca(R,f.nome);
  if(ctx.testar===false) return nao(R,'som','Sound test turned off.');
  const P=e.processa?(x,o)=>e.processa(x,o):r?pReceita(r):mt?pArquivo(b):null; if(!P) return nao(R,'som','The file only has ready-made code, from an engine the program does not know; it cannot be heard before writing.');
  const dr=r?r.motor==='pedal'||r.motor==='copia'||r.motor==='livre'&&r.pecas.some(p=>p.t==='distorcao'):motor==='pedal'||motor==='copia'||!!e.drive;
  await testaSom(R,P,44100,{knobs:f.knobs,drive:dr,cauda:motor==='eco'||motor==='sala'||motor==='noite'?3:1}); }
/** Projeto de um pedal tirado da foto de um esquema: so passa se der para ler e se ja virou uma receita. */
async function checaEsquema(R,e,ctx){ R.tipo='esquema'; R.rotulo='Pedal from a schematic'; const s=e.esquema, L=Array.isArray(s&&s.componentes)?s.componentes:[], lg=Number(s&&s.legibilidade);
  R.formato={versao:s&&s.versao||null,componentes:L.length,ligacoes:Array.isArray(s&&s.ligacoes)?s.ligacoes.length:0,legibilidade:Number.isFinite(lg)?lg:null};
  if(Array.isArray(s&&s.simplificacoes)) R.simplificacoes.push(...s.simplificacoes.filter(z=>typeof z==='string').map(z=>z.slice(0,200)).slice(0,20)); marca(R,s&&s.nome||R.nome);
  if(!Number.isFinite(lg)||lg<.6) bl(R,'The schematic photo cannot be read properly'+(Number.isFinite(lg)?' ('+Math.round(lg*100)+'% readable)':'')+'.','Take another photo straight on, with good light and without cutting the edges.','esquema-ilegivel');
  if(!L.length) bl(R,'No component was recognised in the schematic.','Take another photo, closer and sharper.','esquema-vazio');
  const refs=new Set(L.map(c=>c&&c.ref)), sem=L.filter(c=>!c||!c.ref||c.valor==null||String(c.valor).trim()===''||/\?/.test(String(c.valor))).map(c=>c&&c.ref||'?');
  if(sem.length) bl(R,'Component values are missing: '+sem.slice(0,12).join(', ')+'.','Type the missing values, or take a sharper photo of that part.','esquema-valores');
  const lig=(Array.isArray(s&&s.ligacoes)?s.ligacoes:[]).map(l=>Array.isArray(l)?l:[l&&l.de,l&&l.para]), solto=[...new Set(lig.flat().map(p=>String(p||'').split('.')[0]).filter(q=>q&&!refs.has(q)&&!/^(in|out|gnd|vcc|v\+|v-|terra|entrada|saida)$/i.test(q)))];
  if(solto.length) bl(R,'Connections to components that are not in the list: '+solto.slice(0,12).join(', ')+'.','Check the schematic; part of it may have been left out of the photo.','esquema-ligacoes');
  if(!s||!s.receita) bl(R,'The schematic has not yet become an effect the pedal can play.','Finish converting the schematic before writing.','esquema-sem-receita');
  if(R.bloqueios.length||!s.receita) return; return checaReceita(R,{...e,receita:s.receita},ctx); }
async function checaReceita(R,e,ctx){ const E=D.E(); let r; try{ r=conferida(e.receita)?e.receita:E.conferir(JSON.parse(JSON.stringify(e.receita))); }catch(x){ return bl(R,'The effect recipe does not add up: '+String(x&&x.message||x)+'.','Ask for the effect again, in other words.','receita'); }
  if(Array.isArray(r.avisos)) R.simplificacoes.push(...r.avisos.filter(z=>typeof z==='string'));
  let b=e.dados; if(!b){ try{ b=E.montar(r,D.VFX().ALVO[VX[R.alvo.modelo]].cabe); }catch(x){ return bl(R,'The effect could not be built: '+String(x&&x.message||x)+'.','Simplify the effect and create it again.','montar'); } }
  R.tamanho=b.length; R.sha256=sha256(b); if(!R.nome) R.nome=r.nome; const tipo=R.tipo, rot=R.rotulo; await checaEfeito(R,b,e,ctx,r); if(tipo==='esquema'){ R.tipo=tipo; R.rotulo=rot; }
  // parametro invalido: a receita com knobs absurdos tem que voltar para dentro da faixa (ou ser recusada inteira)
  let ok=true; try{ const c=E.curto(r); (c.knobs||[]).forEach((k,i)=>{ k.valor=i%2?1e9:NaN; }); const z=E.conferir(c); ok=z.knobs.every(k=>Number.isFinite(k.valor)&&k.valor>=Math.min(k.min,k.max)&&k.valor<=Math.max(k.min,k.max)); }catch(x){ ok=true; }
  R.medidas.robustez=Object.assign(R.medidas.robustez||{},{parametroInvalidoCorrigido:ok}); if(!ok) bl(R,'An invalid value on a knob is not corrected by the recipe.','Make the effect again.','parametro-invalido'); }
// ------------------------------------------------------------- avalia
const ehSnap=(u,n)=>u.length>=4&&u[0]===0x56&&u[1]===0x54&&u[2]===0x53&&u[3]===0x49||(u.length===8192||u.length===8840)&&/\.(clo|bin)$/i.test(n||'');
async function avalia(e,ctx){ e=e||{}; ctx=Object.assign({},ctx); const mod=ctx.modelo==='gp200'?'gp200':'lt', R=novo(e,mod); ctx.modelo=mod;
  try{ if(e.esquema){ await checaEsquema(R,e,ctx); if(!R.sha256){ R.sha256=sha256(new TextEncoder().encode(JSON.stringify(e.esquema))); } return fecha(R); }
    if(e.receita){ await checaReceita(R,e,ctx); return fecha(R); }
    if(e.preset&&!e.dados){ const C=D.C(); let d; try{ d=C.buildData(e.preset,ctx.cat); }catch(x){ bl(R,'The preset is out of format: '+String(x&&x.message||x)+'.','Open the preset again.','preset-formato'); R.tipo='preset'; return fecha(R); }
      R.tamanho=d.length; R.sha256=sha256(d.subarray(8)); if(!R.nome) R.nome=e.preset.name; checaPreset(R,e.preset,ctx,true); return fecha(R); }
    const u=e.dados instanceof Uint8Array?e.dados:e.dados?new Uint8Array(e.dados):null; if(!u||!u.length){ bl(R,'The file is empty.','Choose another file.','vazio'); return fecha(R); }
    R.tamanho=u.length; R.sha256=sha256(u); if(u.length>64e6){ bl(R,'The file is over 64 MB; nothing the pedal uses is that big.','Choose another file.','grande'); return fecha(R); }
    let t=e.tipo; if(!t){ if(ehSnap(u,e.nome)) t='snap'; else{ const K=D.CRIAR(), i=K?await K.identifica(e.nome,u,{}):null; t=i&&i.tipo; if(i){ R.rotulo=i.rotulo; if(i.erro&&!['nam','zip','pacote'].includes(t)){ bl(R,i.erro.replace(/^./,c=>c.toUpperCase())+'.',i.avisos&&i.avisos[0]||'Choose a file the pedal uses.','ilegivel'); R.tipo=t; return fecha(R); } } } }
    if(t==='nam') await checaNam(R,u,e,ctx); else if(t==='ir') await checaIr(R,u,e,ctx); else if(t==='snap') checaSnap(R,u); else if(t==='efeito') await checaEfeito(R,u,e,ctx,null);
    else if(t==='prst'){ const C=D.C(); let r; try{ r=C.fromPrst(u); }catch(x){ R.tipo='preset'; bl(R,'The .prst file is damaged: '+String(x&&x.message||x)+'.','Export the preset again.','prst'); return fecha(R); } checaPreset(R,e.preset||C.parseData(r.data),ctx,r.sumOk); }
    else if(t==='pacote'||t==='zip'||t==='hlx'){ R.tipo=t; R.rotulo=R.rotulo||t; nao(R,'som','Each part goes through the gate when it is written.'); }
    else{ R.tipo=t||'desconhecido'; bl(R,'This type of file does not go straight to the pedal.','The pedal uses .nam (A2 Lite), .wav (IR), SnapTone, .prst, full preset (.zip), .fxlab and .vfx.','tipo-desconhecido'); }
  }catch(x){ bl(R,'The gate could not check this item: '+String(x&&x.message||x)+'.','Try again. If it keeps happening, the item should not go to the pedal.','erro-interno'); }
  return fecha(R); }
// ------------------------------------------------------------- biblioteca (relatorios e quarentena) neste computador
/* db: {le(chave), poe(chave,valor), chaves(), tira(chave)} (PACOTE.DB no programa). Sem db: so na memoria. Uma entrada por SHA-256: o mesmo arquivo de novo e reconhecido. */
function biblioteca(db){ const M=new Map(), B=db||{le:async k=>M.get(k),poe:async(k,v)=>{ M.set(k,v); },chaves:async()=>[...M.keys()],tira:async k=>{ M.delete(k); }}, P='portao:';
  return {async le(h){ try{ return h&&await B.le(P+h)||null; }catch(x){ return null; } },
    async guarda(R,dados){ if(!R||!R.sha256) return; const v=JSON.parse(JSON.stringify(R)); if(R.estado==='bloqueado'&&dados&&dados.length<=4e6) v.quarentena={dados:Uint8Array.from(dados)}; else if(R.estado==='bloqueado'){ const a=await this.le(R.sha256); if(a&&a.quarentena) v.quarentena=a.quarentena; }
      try{ await B.poe(P+R.sha256,v); }catch(x){ console.warn('relatório não guardado',x); v.naoGuardado=true; } return v; },
    async lista(){ try{ const L=[]; for(const k of await B.chaves()) if(String(k).startsWith(P)){ const v=await B.le(k); if(v) L.push(v); } return L.sort((a,b)=>b.quando-a.quando); }catch(x){ return []; } },
    async quarentena(){ return (await this.lista()).filter(v=>v.estado==='bloqueado'); },
    async tira(h){ try{ if(B.tira) await B.tira(P+h); }catch(x){} }}; }
// ------------------------------------------------------------- tela
/* x: {dlg,esc,toast,work (opcional),modelo,db}. passa() antes de gravar; grava() em volta da gravacao; depois() com o resultado. */
const ESTADO={aprovado:'Approved',aviso:'Approved with a warning',bloqueado:'Blocked'};
const TESTE={estabilidade:'Stability',nivel:'Level',corte:'Clipping point',resposta:'Frequency response',aliasing:'Aliasing',tempo:'Latency and tail',robustez:'Robustness',som:'Sound',knobs:'Knobs',volume:'Volume'};
function tela(x){ const E=x.esc, B=biblioteca(x.db), ctx0=c=>Object.assign({modelo:x.modelo},c||{});
  const li=a=>'<ul>'+a.map(z=>'<li>'+E(z.m)+(z.c?'<br><small>'+E(z.c)+'</small>':'')+'</li>').join('')+'</ul>';
  function resumo(R){ const M=R.medidas, L=[]; const s=M.estabilidade, n=M.nivel, c=M.corte, r=M.resposta, t=M.tempo, a=M.aliasing, o=M.robustez;
    if(s) L.push(['Stability','peak of '+n1(s.picoDb)+' dB · '+(s.oscila?'keeps sounding on its own':'stops on its own')+' · '+(s.naoFinitos?s.naoFinitos+' invalid numbers':'no invalid numbers')]);
    if(n) L.push(['Level','gain of '+n1(n.volumeVsBypassDb)+' dB compared with the sound without the effect · headroom of '+n1(n.folgaDb)+' dB']);
    if(c) L.push(['Clipping point',c.inicioDb===null?'does not clip up to 0 dB input':'starts at '+n1(c.inicioDb)+' dB input']);
    if(r&&r.knobs[0]) L.push(['Frequency response',r.hz.map((h,i)=>h+' Hz '+n1(r.knobs[0].pos[Math.floor(r.knobs[0].pos.length/2)].db[i])+' dB').join(' · ')]);
    if(a) L.push(['Aliasing',n1(a.nivelDb)+' dB']); if(t) L.push(['Latency and tail','latency of '+(t.latenciaMs===null?'?':n1(t.latenciaMs))+' ms · tail of '+(t.caudaMs===null?'?':t.caudaMs)+' ms']);
    if(o&&o.altoPicoDb!==undefined) L.push(['Robustness','with a strong input, peak of '+n1(o.altoPicoDb)+' dB · DC generated: '+n1(o.dcGeradoDb)+' dB']);
    if(M.custo) L.push(['Cost',[M.custo.dsp?'processor: '+M.custo.dsp:'',M.custo.codigoBytes?'code: '+M.custo.codigoBytes+'/'+M.custo.cabeBytes+' bytes':'',M.custo.memoriaBytes?'memory: '+Math.round(M.custo.memoriaBytes/1024)+' KB':''].filter(Boolean).join(' · ')]);
    return L.length?'<table class="smr">'+L.map(([k,v])=>'<tr><td>'+E(k)+'</td><td>'+E(v)+'</td></tr>').join('')+'</table>':''; }
  function html(R,o){ o=o||{}; const g=R.origem, cls=R.estado==='bloqueado'?'err':R.estado==='aviso'?'warn':'ok', nf=R.testes.filter(t=>!t.feito);
    return '<div class="'+cls+'"><b>'+E(ESTADO[R.estado])+'</b> · '+E(R.rotulo||R.tipo)+' · '+E(R.alvo.nome)+'</div>'
     +(o.onde?'<p>Goes to <b>'+E(o.onde)+'</b>'+(o.substitui?', replacing “'+E(o.substitui)+'”.':'.')+'</p>':'')+(o.copia?'<p class="mut">'+E(o.copia)+'</p>':'')
     +(R.bloqueios.length?'<div class="err"><b>Why it cannot be written</b>'+li(R.bloqueios)+'</div>':'')+(R.avisos.length?'<div class="warn"><b>Warnings</b>'+li(R.avisos)+'</div>':'')
     +'<p><b>Next step:</b> '+E(R.proximo)+'</p>'+resumo(R)
     +(R.simplificacoes.length?'<p class="mut"><b>Simplifications:</b> '+E(R.simplificacoes.slice(0,8).join('; '))+(R.simplificacoes.length>8?'…':'')+'</p>':'')
     +(nf.length?'<p class="mut"><b>Not measured:</b> '+E(nf.map(t=>TESTE[t.nome]+': '+t.porque).join(' '))+'</p>':'')
     +((g.fonte||g.autor||g.licenca)?'<p class="mut"><b>Source:</b> '+E([g.fonte,g.autor?'made by '+g.autor:'',g.licencaTexto||g.licenca].filter(Boolean).join(' · '))+'</p>':'')
     +(R.repetido?'<p class="mut" id="pt-rep">This same file already went through the gate on '+E(new Date(R.repetido.quando).toLocaleString())+' ('+E(ESTADO[R.repetido.estado]||'')+').</p>':'')
     +'<p class="mut">Quality gate '+VERSAO+' · SHA-256 '+E(R.sha256.slice(0,16))+'…</p>'; }
  async function confere(e,c){ const f=()=>avalia(e,ctx0(c)); let R=x.work?await x.work('Checking “'+(e.nome||'')+'”',async p=>{ p(.3,'Checking the file and measuring the sound…'); await new Promise(r=>setTimeout(r,30)); return f(); }):await f();
    const a=await B.le(R.sha256); if(a){ R.repetido={quando:a.quando,estado:a.estado}; R.gravacoes=a.gravacoes||[]; } await B.guarda(R,e.dados); return R; }
  /** Mostra o relatorio. Devolve o relatorio se a pessoa confirmou; null se cancelou ou se foi bloqueado (nada e gravado). */
  async function passa(e,c,o){ o=o||{}; const R=await confere(e,c);
    if(R.estado==='bloqueado'){ await x.dlg({title:'Quality gate: “'+R.nome+'”',html:html(R,o)+'<p id="pt-nada">Nothing was written. The item stays in quarantine on this computer, with the report.</p>',buttons:[['Close',null,'pri']]}); return null; }
    const w=R.estado==='aviso', ok=await x.dlg({title:'Quality gate: “'+R.nome+'”',html:html(R,o)+(w?'<label class="row"><input type="checkbox" id="pt-ok"> I read the warnings and want to write it like this</label>':''),
      buttons:[['Cancel',null],[w?'Write anyway':'Write',1,w?'bad':'pri']],collect:b=>!w||b.querySelector('#pt-ok').checked||(x.toast('Tick that you read the warnings to write.',true),false)});
    R.decisao=ok?'gravar':'cancelado'; await B.guarda(R); return ok?R:null; }
  /** Varios itens de uma vez (restaurar uma copia): um relatorio so. Devolve, para cada item, o relatorio ou null. */
  async function lote(L,c,o){ o=o||{}; const RS=[]; for(const e of L) RS.push(await avalia(e,ctx0(c))); for(const [i,R] of RS.entries()) await B.guarda(R,L[i].dados);
    const n=k=>RS.filter(R=>R.estado===k).length, w=n('aviso')>0, sim=RS.some(R=>R.estado!=='bloqueado'); if(!sim){ await x.dlg({title:'Quality gate',html:'<p>No item can be written.</p>'+RS.map(R=>'<p><b>'+E(R.nome)+'</b>: '+E(R.bloqueios[0].m)+'</p>').join(''),buttons:[['Close',null,'pri']]}); return RS.map(()=>null); }
    const ok=await x.dlg({title:'Quality gate',html:'<p>Approved: '+n('aprovado')+' · with a warning: '+n('aviso')+' · blocked: '+n('bloqueado')+'. The blocked ones are not written.</p>'+(o.copia?'<p class="mut">'+E(o.copia)+'</p>':'')+'<table class="smr">'+RS.map((R,i)=>'<tr><td>'+E(L[i].onde||'')+' '+E(R.nome)+'</td><td>'+E(ESTADO[R.estado])+'</td><td>'+E((R.bloqueios[0]||R.avisos[0]||{m:''}).m)+'</td></tr>').join('')+'</table>'+(w?'<label class="row"><input type="checkbox" id="pt-ok"> I read the warnings and want to write it like this</label>':''),
      buttons:[['Cancel',null],[w?'Write anyway':'Write',1,w?'bad':'pri']],collect:b=>!w||b.querySelector('#pt-ok').checked||(x.toast('Tick that you read the warnings to write.',true),false)});
    for(const R of RS) if(R.estado!=='bloqueado'){ R.decisao=ok?'gravar':'cancelado'; await B.guarda(R); } return RS.map(R=>ok&&R.estado!=='bloqueado'?R:null); }
  /** Em volta da gravacao: guarda o erro, se houver, para depois() explicar como voltar. */
  async function grava(R,fn){ R.gravacao={inicio:Date.now()}; try{ return await fn(); }catch(e){ R.gravacao.erro=String(e&&e.message||e); R.gravacao.codigo=e&&e.code||''; throw e; } }
  /** Resultado da gravacao. Falhou: avisa que o slot pode ter ficado incompleto e diz como voltar (nada: a pedaleira recusou antes de gravar). Deu certo e da para desfazer: oferece. o: {onde,conferido,recupera,desfaz(),calado,nada} */
  async function depois(R,ok,o){ o=o||{}; const g=R.gravacao||{}; (R.gravacoes=R.gravacoes||[]).push({quando:Date.now(),onde:o.onde||'',ok:!!ok,conferido:!!(ok&&o.conferido),erro:g.erro||''}); R.gravacoes=R.gravacoes.slice(-20); delete R.gravacao; await B.guarda(R);
    if(!ok&&o.nada) return false; if(!ok){ await x.dlg({small:true,title:'Writing did not finish',html:'<p>“'+E(R.nome)+'” '+(g.erro?'stopped halfway: '+E(g.erro):'was not confirmed by the pedal')+'.</p><div class="warn" id="pt-meio">'+E(o.onde||'Slot')+' may have been left incomplete, or with what was there before.</div><p><b>How to go back:</b> '+E(o.recupera||'Read the slots again and write once more.')+'</p>',buttons:[['Got it',null,'pri']]}); return false; }
    if(o.desfaz&&!o.calado&&await x.dlg({small:true,title:'Written and checked',html:'<p>“'+E(R.nome)+'” is in '+E(o.onde||'')+'.</p><p class="mut">If the sound is not good, you can go back to what was there before.</p>',buttons:[['Close',null],['Undo',1]]})) await o.desfaz(); return true; }
  /** Relatorios guardados neste computador (os bloqueados ficam em quarentena). */
  async function lista(){ const L=(await B.lista()).slice(0,60); if(!L.length) return x.dlg({small:true,title:'Gate reports',html:'<p>Nothing has gone through the quality gate yet.</p>',buttons:[['Close',null,'pri']]});
    const v=await x.dlg({title:'Gate reports',html:'<p class="mut">What went through the quality gate on this computer. Blocked items stay in quarantine and are never written.</p><select id="pt-l" size="12" style="width:100%;height:auto">'+L.map((R,i)=>'<option value="'+i+'"'+(i?'':' selected')+'>'+E(new Date(R.quando).toLocaleString([],{dateStyle:'short',timeStyle:'short'})+' · '+ESTADO[R.estado]+(R.estado==='bloqueado'?' (quarantine)':'')+' · '+(R.rotulo||R.tipo)+' · '+R.nome)+'</option>').join('')+'</select>',
      buttons:[['Close',null],['View report',1,'pri']],collect:b=>({i:+b.querySelector('#pt-l').value})}); if(!v) return; const R=L[v.i];
    await x.dlg({title:'Report: “'+R.nome+'”',html:html(R)+((R.gravacoes||[]).length?'<p class="mut"><b>Writes:</b> '+E(R.gravacoes.map(z=>new Date(z.quando).toLocaleString()+' '+z.onde+' '+(z.ok?'written and checked':'did not finish')).join('; '))+'</p>':''),buttons:[['Close',null,'pri']]}); return lista(); }
  return {passa,lote,grava,depois,lista,confere,html,biblioteca:B}; }
return {VERSAO,avalia,biblioteca,tela,sha256,namArq,testaSom,MARCAS,ESTADO};
});
