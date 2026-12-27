#!/usr/bin/env node
/*
 * construir-tobillo.js — mini-rutina de fortalecimiento de tobillo (~9 min) con cronómetro (Artifact autocontenido).
 *
 * 6 ejercicios, cada uno 2 pasadas seguidas (unilaterales: pierna derecha y luego izquierda): 35 s trabajo + 10 s descanso (x2) = 90 s
 * por ejercicio = ~9 min. (Petición de Noel, 23/12.)
 * Descarga los GIFs del catálogo y los incrusta como data: URI (el CSP de los Artifacts bloquea
 * imágenes remotas). Salida: sessions/2026-12-23-tobillo/artifact.html
 *
 * Uso: node construir-tobillo.js
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = __dirname;
const catalogo = JSON.parse(fs.readFileSync(path.join(root, 'catalogo.json'), 'utf8'));
const byId = new Map(catalogo.map(x => [x.id, x]));
const BASE = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/';

const TRABAJO = 35, DESCANSO = 10, PREP = 5;

// Orden: movilidad, gemelo/espinilla, goma y equilibrio. lado:true = una pierna por pasada.
const EJ = [
  { id: '1368', lado: true, nombre: 'Círculos de tobillo', pista: 'Sentado o de pie con el pie en el aire, dibuja círculos lentos y amplios con el pie, sin mover la pierna. Pasada 1: pierna derecha; pasada 2: izquierda. Cambia el sentido a mitad de la pasada.' },
  { id: '1373', lado: false, nombre: 'Elevación de talones con las dos piernas', pista: 'De pie, sube de puntillas con los dos pies y baja lento (3 segundos). Agárrate a una pared o silla si lo necesitas. Sin rebotar.' },
  { id: '1387', lado: true, nombre: 'Elevación de talones a una pierna', pista: 'Apoyado en una pared con una mano, sube de puntillas sobre UNA pierna y baja en 3 segundos. Pasada 1: derecha; pasada 2: izquierda. Si es mucho, hazlo con dos piernas.' },
  { id: '1000', lado: true, nombre: 'Elevación de puntas (tibial)', pista: 'De espaldas a una pared, a un paso de ella, talones en el suelo: levanta las puntas de los pies hacia las espinillas y baja lento. Sin goma. Una pierna por pasada, o las dos a la vez si es mucho.' },
  { id: '0999', lado: true, nombre: 'Empuje del pie contra goma', pista: 'Sentado con la pierna estirada y una goma alrededor de la planta del pie, sujeta con las dos manos. Empuja la punta hacia delante contra la goma y vuelve lento. Pasada 1: derecha; 2: izquierda. Sin goma: hazlo contra tu propia mano.' },
  { id: '1757', lado: true, nombre: 'Equilibrio a una pierna con bisagra de cadera', pista: 'De pie sobre UNA pierna con la rodilla ligeramente flexionada, inclina el tronco hacia delante llevando la otra pierna atrás, sin peso, y vuelve. Es equilibrio y tobillo a la vez. Pasada 1: derecha; 2: izquierda. Agárrate a algo si te desequilibras.' }
];

const gifs = [];
for (const e of EJ) {
  const x = byId.get(e.id);
  if (!x) throw new Error('No está en el catálogo: ' + e.id);
  const url = BASE + x.gif;
  const buf = execSync(`curl -sL --max-time 60 "${url}"`, { maxBuffer: 64 * 1024 * 1024 });
  if (!buf.length) throw new Error('GIF vacío: ' + url);
  e.src = `data:image/gif;base64,${buf.toString('base64')}`;
  process.stderr.write(`  incrustado ${e.id} (${Math.round(buf.length / 1024)} KB)\n`);
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const lista = EJ.map((e, i) => `
    <div class="item" data-i="${i}">
      <img src="${e.src}" alt="${esc(e.nombre)}">
      <div class="info"><div class="num">${i + 1}</div><div><h3>${esc(e.nombre)}</h3><p>${esc(e.pista)}</p></div></div>
    </div>`).join('');

// Datos para el cronómetro (sin los GIFs, que se leen de las <img> de la lista).
const datos = EJ.map(e => ({ nombre: e.nombre, pista: e.pista, lado: !!e.lado }));

const css = `<style>
  :root {
    --bg: #0f1115; --card: #181b22; --border: #2a2f3a; --text: #e8eaf0; --muted: #9aa3b2;
    --accent: #b57bff; --work: #ff7a3d; --rest: #3dd6a3;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  .wrap { max-width: 640px; margin: 0 auto; padding: 18px 16px 48px; }
  header h1 { margin: 0 0 4px; font-size: 1.5rem; }
  header p { margin: 0 0 14px; color: var(--muted); }
  .pills { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
  .pill { background: var(--card); border: 1px solid var(--border); border-radius: 999px; padding: 4px 12px; font-size: 0.85rem; color: var(--muted); }
  .pill b { color: var(--text); }
  #start { width: 100%; padding: 16px; font-size: 1.15rem; font-weight: 800; border: none; border-radius: 12px; background: var(--accent); color: #0f1115; cursor: pointer; margin-bottom: 20px; }
  .item { background: var(--card); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; margin-bottom: 12px; }
  .item img { display: block; width: 100%; background: #fff; max-height: 260px; object-fit: contain; }
  .info { display: flex; gap: 12px; padding: 12px 14px; }
  .num { flex: none; width: 32px; height: 32px; border-radius: 50%; background: var(--accent); color: #0f1115; font-weight: 800; display: flex; align-items: center; justify-content: center; }
  .info h3 { margin: 0 0 2px; font-size: 1.02rem; }
  .info p { margin: 0; color: var(--muted); font-size: 0.9rem; }
  /* Cronómetro a pantalla completa */
  #timer { position: fixed; inset: 0; z-index: 50; background: var(--bg); display: none; flex-direction: column; align-items: center; padding: 14px 16px 18px; overflow-y: auto; }
  #timer.on { display: flex; }
  #timer.work { background: #1f130d; }
  #timer.rest { background: #0b1f19; }
  .tbar { width: 100%; max-width: 560px; display: flex; justify-content: space-between; color: var(--muted); font-size: 0.9rem; }
  #phase { margin-top: 8px; font-size: 1.6rem; font-weight: 900; letter-spacing: 0.08em; }
  #timer.work #phase { color: var(--work); }
  #timer.rest #phase { color: var(--rest); }
  #count { font-size: 7rem; font-weight: 900; line-height: 1; font-variant-numeric: tabular-nums; margin: 4px 0; }
  #tname { font-size: 1.25rem; font-weight: 800; text-align: center; }
  #tpista { max-width: 520px; text-align: center; color: var(--muted); font-size: 0.92rem; margin: 4px 0 8px; }
  #tgif { width: 100%; max-width: 360px; max-height: 38vh; object-fit: contain; background: #fff; border-radius: 12px; }
  #tnext { color: var(--muted); font-size: 0.9rem; margin: 8px 0; text-align: center; }
  .bar { width: 100%; max-width: 560px; height: 8px; background: var(--border); border-radius: 4px; overflow: hidden; margin: 6px 0 12px; }
  .bar > div { height: 100%; width: 0; background: var(--accent); transition: width 0.3s linear; }
  .tbtns { display: flex; gap: 10px; width: 100%; max-width: 560px; }
  .tbtns button { flex: 1; padding: 13px 8px; font-size: 1rem; font-weight: 700; border-radius: 10px; border: 1px solid var(--border); background: var(--card); color: var(--text); cursor: pointer; }
  .tbtns button.main { background: var(--accent); color: #0f1115; border: none; }
  #done { display: none; text-align: center; margin-top: 24px; }
  #done h2 { font-size: 1.6rem; margin: 0 0 8px; }
</style>`;

const js = `
(function(){
  var EJ=${JSON.stringify(datos)};
  var W=${TRABAJO},R=${DESCANSO},P=${PREP};
  var $=function(id){return document.getElementById(id);};
  var timer=$('timer'),phase=$('phase'),count=$('count'),tname=$('tname'),tpista=$('tpista'),tgif=$('tgif'),tnext=$('tnext'),bar=$('barfill'),
      tpos=$('tpos'),tround=$('tround'),pauseB=$('pause'),done=$('done'),body=$('tbody');
  var imgs=[].slice.call(document.querySelectorAll('.item img'));
  // Secuencia: prep, y por cada ejercicio: trabajo1, descanso, trabajo2, descanso (el último descanso se omite)
  var seq=[{t:'prep',d:P,i:0,r:0}];
  EJ.forEach(function(e,i){
    seq.push({t:'work',d:W,i:i,r:1});seq.push({t:'rest',d:R,i:i,r:1});
    seq.push({t:'work',d:W,i:i,r:2});
    if(i<EJ.length-1)seq.push({t:'rest',d:R,i:i,r:2});
  });
  var total=seq.reduce(function(a,s){return a+s.d;},0);
  var idx=0,left=0,elapsed=0,running=false,iv=null,actx=null,wl=null;
  function beep(f,ms){
    try{
      actx=actx||new (window.AudioContext||window.webkitAudioContext)();
      var o=actx.createOscillator(),g=actx.createGain();o.frequency.value=f;o.connect(g);g.connect(actx.destination);
      g.gain.value=0.15;o.start();setTimeout(function(){try{o.stop();}catch(e){}},ms);
    }catch(e){}
  }
  function buzz(p){try{if(navigator.vibrate)navigator.vibrate(p);}catch(e){}}
  function pad(n){return n<10?'0'+n:''+n;}
  function show(){
    var s=seq[idx],e=EJ[s.i];
    timer.className='on '+(s.t==='work'?'work':(s.t==='rest'?'rest':''));
    phase.textContent=s.t==='work'?'¡TRABAJA!':(s.t==='rest'?'DESCANSA':'PREPÁRATE');
    var focoI=s.t==='rest'&&s.r===2&&s.i<EJ.length-1?s.i+1:s.i; // en el descanso tras la 2.ª vez, muestra el siguiente
    var f=EJ[focoI];
    tname.textContent=f.nombre;tpista.textContent=f.pista;tgif.src=imgs[focoI].src;
    count.textContent=left;
    tpos.textContent='Ejercicio '+(s.t==='prep'?1:(focoI+1))+' / '+EJ.length;
    tround.textContent=s.t==='prep'?'Empieza en...':(s.t==='rest'&&s.r===2?'Siguiente':(EJ[s.i].lado?(s.r===1?'Pierna DERECHA':'Pierna IZQUIERDA'):'Vez '+s.r+' / 2'));
    var nx=s.t==='work'&&s.r===1?'Después: descanso y la segunda pasada':(s.t==='work'&&s.i<EJ.length-1?'Siguiente: '+EJ[s.i+1].nombre:(s.t==='work'?'Último ejercicio: ¡casi está!':''));
    tnext.textContent=nx;
    bar.style.width=Math.min(100,Math.round(elapsed/total*100))+'%';
  }
  function next(){
    idx++;
    if(idx>=seq.length){finish();return;}
    left=seq[idx].d;
    var t=seq[idx].t;
    if(t==='work'){beep(880,350);buzz([200]);}else if(t==='rest'){beep(520,250);buzz([80,60,80]);}
    show();
  }
  function tick(){
    if(!running)return;
    left--;elapsed++;
    if(left<=0){next();return;}
    if(left<=3){beep(660,120);}
    count.textContent=left;
    bar.style.width=Math.min(100,Math.round(elapsed/total*100))+'%';
  }
  function finish(){
    running=false;clearInterval(iv);iv=null;
    beep(990,600);buzz([300,100,300]);
    timer.className='on';
    body.style.display='none';done.style.display='block';
    bar.style.width='100%';
    releaseWL();
  }
  function reqWL(){try{if(navigator.wakeLock&&navigator.wakeLock.request){navigator.wakeLock.request('screen').then(function(l){wl=l;},function(){});}}catch(e){}}
  function releaseWL(){try{if(wl){wl.release();wl=null;}}catch(e){}}
  function start(){
    idx=0;left=seq[0].d;elapsed=0;running=true;
    body.style.display='flex';done.style.display='none';
    pauseB.textContent='Pausa';
    show();beep(440,120);
    clearInterval(iv);iv=setInterval(tick,1000);reqWL();
  }
  $('start').addEventListener('click',start);
  pauseB.addEventListener('click',function(){
    if(!running&&iv===null)return;
    running=!running;pauseB.textContent=running?'Pausa':'Seguir';
  });
  $('skip').addEventListener('click',function(){elapsed+=left;left=0;next();});
  $('stop').addEventListener('click',function(){
    running=false;clearInterval(iv);iv=null;timer.className='';releaseWL();
  });
  $('again').addEventListener('click',start);
  $('close').addEventListener('click',function(){timer.className='';});
})();`;

const body = `
<div class="wrap">
  <header>
    <h1>🦶 Tobillo ~9 min — 6 ejercicios</h1>
    <p>Mini-rutina de fortalecimiento y estabilidad, casi sin material (la goma es opcional): cada ejercicio 2 pasadas de 35 s de trabajo y 10 s de descanso. En los de una pierna, la pasada 1 es la derecha y la 2 la izquierda. Si algo duele de verdad, paras; una molestia de hasta 2/10 que se va en unas horas es aceptable.</p>
  </header>
  <div class="pills">
    <div class="pill">Duración: <b>~9 min</b></div>
    <div class="pill">Formato: <b>2 × (35 s + 10 s)</b></div>
    <div class="pill">Material: <b>pared · goma (opcional)</b></div>
  </div>
  <button id="start" type="button">▶ Empezar cronómetro</button>
  ${lista}
</div>

<div id="timer">
  <div id="tbody" style="display:flex;flex-direction:column;align-items:center;width:100%;">
    <div class="tbar"><span id="tpos">Ejercicio 1 / 6</span><span id="tround">Empieza en...</span></div>
    <div id="phase">PREPÁRATE</div>
    <div id="count">5</div>
    <div class="bar"><div id="barfill"></div></div>
    <img id="tgif" alt="">
    <div id="tname"></div>
    <div id="tpista"></div>
    <div id="tnext"></div>
    <div class="tbtns">
      <button id="pause" type="button" class="main">Pausa</button>
      <button id="skip" type="button">Saltar</button>
      <button id="stop" type="button">Salir</button>
    </div>
  </div>
  <div id="done">
    <h2>¡Hecho! 💪</h2>
    <p>Rutina de tobillo completada. Si notas alguna molestia, apúntala y cuéntamela.</p>
    <div class="tbtns"><button id="again" type="button" class="main">Repetir</button><button id="close" type="button">Cerrar</button></div>
  </div>
</div>
<script>${js}</script>`;

const outDir = path.join(root, 'sessions', '2026-12-23-tobillo');
fs.mkdirSync(outDir, { recursive: true });
const out = css + '\n' + body;
fs.writeFileSync(path.join(outDir, 'artifact.html'), out);
const leftover = (out.match(/https?:\/\/[^"')\s]+/g) || []).filter(u => !u.startsWith('data:'));
if (leftover.length) process.stderr.write('  AVISO refs externas: ' + leftover.join(', ') + '\n');
console.log('OK -> ' + path.join(outDir, 'artifact.html') + ' (' + Math.round(out.length / 1024) + ' KB)');
