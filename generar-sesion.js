#!/usr/bin/env node
/*
 * COACH — Generador de página de sesión.
 *
 * Uso:  node generar-sesion.js sessions/<fecha>/sesion.json
 *
 * Lee un fichero de especificación (sesion.json) + el catalogo.json, y escribe
 * sessions/<fecha>/index.html con una tarjeta por ejercicio (GIF remoto, músculos,
 * series/reps/descanso, instrucción). El modelo (COACH) solo decide el contenido de
 * sesion.json; toda la mecánica (buscar datos, montar HTML, URLs de GIF) la hace este script.
 *
 * Esquema de sesion.json:
 * {
 *   "fecha": "2026-07-23",
 *   "patron": "Tirón — Espalda / Bíceps / Romboides",
 *   "entorno": "Gimnasio con máquinas",
 *   "tiempo": "60 min",
 *   "energia": "Alta",
 *   "objetivo": "Definición / pérdida de grasa",
 *   "acento": "#3ca8ff",              // opcional (color de acento)
 *   "intro": "Texto de justificación del split del día...",
 *   "calentamiento": "Texto del calentamiento...",
 *   "bloques": [
 *     { "titulo": "💪 Bloque principal", "ejercicios": [
 *         { "id": "2330", "series": "4", "reps": "10-12", "descanso": "75s",
 *           "nota": "Nota técnica clave...", "instruccion": "override opcional" }
 *     ]},
 *     { "titulo": "⚡ Finisher", "ejercicios": [ ... ] }
 *   ],
 *   "vuelta_calma": "Texto de vuelta a la calma...",
 *   "cierre": "Nota de cierre motivadora..."
 * }
 */

const fs = require('fs');
const path = require('path');

const RAW_BASE = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/';

// --- Traducción de músculos EN -> ES (para las etiquetas de cada tarjeta) ---
const MUS_ES = {
  'abdominals': 'Abdominales', 'lower abs': 'Abdomen bajo', 'ankle stabilizers': 'Estabilizadores de tobillo',
  'ankles': 'Tobillos', 'back': 'Espalda', 'biceps': 'Bíceps', 'brachialis': 'Braquial',
  'calves': 'Gemelos', 'chest': 'Pecho', 'upper chest': 'Pecho superior', 'core': 'Core',
  'deltoids': 'Deltoides', 'rear deltoids': 'Deltoides posterior', 'feet': 'Pies',
  'forearms': 'Antebrazos', 'glutes': 'Glúteos', 'grip muscles': 'Agarre', 'groin': 'Aductores',
  'hamstrings': 'Isquiotibiales', 'hands': 'Manos', 'hip flexors': 'Flexores de cadera',
  'inner thighs': 'Aductores', 'latissimus dorsi': 'Dorsales', 'lats': 'Dorsales',
  'lower back': 'Lumbar', 'obliques': 'Oblicuos', 'quadriceps': 'Cuádriceps',
  'rhomboids': 'Romboides', 'rotator cuff': 'Manguito rotador', 'shins': 'Tibial',
  'shoulders': 'Hombros', 'soleus': 'Sóleo', 'sternocleidomastoid': 'Cuello',
  'trapezius': 'Trapecios', 'traps': 'Trapecios', 'triceps': 'Tríceps',
  'upper back': 'Espalda alta', 'wrist extensors': 'Extensores de muñeca',
  'wrist flexors': 'Flexores de muñeca', 'wrists': 'Muñecas'
};

function musEs(m) {
  if (!m) return null;
  return MUS_ES[m.toLowerCase()] || (m.charAt(0).toUpperCase() + m.slice(1));
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function titleCase(s) {
  return String(s || '').replace(/\w\S*/g, t => t.charAt(0).toUpperCase() + t.slice(1));
}

// --- Argumentos ---
const specPath = process.argv[2];
if (!specPath) {
  console.error('Uso: node generar-sesion.js sessions/<fecha>/sesion.json');
  process.exit(1);
}

const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const root = __dirname;
const catalogo = JSON.parse(fs.readFileSync(path.join(root, 'catalogo.json'), 'utf8'));
const byId = new Map(catalogo.map(e => [e.id, e]));

const fecha = spec.fecha;
if (!fecha) { console.error('Falta "fecha" en la especificación.'); process.exit(1); }
const acento = spec.acento || '#3ca8ff';

// --- Render de una tarjeta de ejercicio ---
function renderCard(ej) {
  const ex = byId.get(ej.id);
  if (!ex) {
    console.error('AVISO: id no encontrado en catalogo.json:', ej.id);
    return `<div class="card"><div class="card-body"><h3>[id ${esc(ej.id)} no encontrado]</h3></div></div>`;
  }
  // Etiquetas de músculo: si la spec trae "musculos", se usan tal cual (override).
  // Si no, se derivan del catálogo (principal + secundarios) traducidas al español.
  const musculos = [];
  const push = m => { const t = musEs(m); if (t && !musculos.includes(t)) musculos.push(t); };
  if (Array.isArray(ej.musculos) && ej.musculos.length) {
    ej.musculos.forEach(m => { if (!musculos.includes(m)) musculos.push(m); });
  } else {
    push(ex.muscle);
    (ex.secondary || []).forEach(push);
  }
  const tags = musculos.slice(0, 4).map(m => `<span>${esc(m)}</span>`).join('');

  const gif = RAW_BASE + ex.gif;
  const instruccion = ej.instruccion || (ex.pasos_es || []).join(' ');

  // Prescripción: soporta reps o tiempo
  const medida = ej.reps ? { v: ej.reps, l: 'Reps' } : (ej.tiempo ? { v: ej.tiempo, l: 'Tiempo' } : { v: '—', l: 'Reps' });
  const presc = `
        <div class="prescription">
          <div><b>${esc(ej.series || '—')}</b><span>Series</span></div>
          <div><b>${esc(medida.v)}</b><span>${esc(medida.l)}</span></div>
          <div><b>${esc(ej.descanso || '—')}</b><span>Descanso</span></div>
        </div>`;

  const nota = ej.nota ? `<p class="note">Nota técnica: ${esc(ej.nota)}</p>` : '';

  // Referencia de pesos de la última vez (del registro pesos.json). Texto libre, p. ej.
  // "tú 30/35/40 kg · ella 15/20 kg". Ayuda a no tener que recordar la carga en cada máquina.
  const ref = ej.referencia ? `<p class="ref">📈 Última vez: ${esc(ej.referencia)}</p>` : '';

  // Tipo: etiqueta opcional para saber el orden. "compuesto" = hazlo primero (fresco);
  // "accesorio" = orden flexible (si la máquina está pillada, puedes reordenar sin problema).
  const tipo = ej.tipo === 'compuesto'
    ? `<span class="tipo tipo-comp">🔒 Compuesto · haz primero</span>`
    : (ej.tipo === 'accesorio' ? `<span class="tipo tipo-acc">🔄 Orden flexible</span>` : '');

  // Nombre: si la spec trae "nombre", se usa tal cual (override, p. ej. cardio con GIF prestado).
  const nombre = ej.nombre ? ej.nombre : titleCase(ex.name);

  return `
  <div class="card">
    <img src="${esc(gif)}" alt="${esc(nombre)}" loading="lazy">
    <div class="card-body">
      <h3>${esc(nombre)}</h3>
      ${tipo}
      <div class="muscles">${tags}</div>${presc}
      ${ref}
      <p class="instructions">${esc(instruccion)}</p>
      ${nota}
      ${logFor(ej)}
    </div>
  </div>`;
}

function renderBloque(b) {
  const cards = (b.ejercicios || []).map(renderCard).join('\n');
  return `  <div class="block-title">${esc(b.titulo || 'Bloque')}</div>\n${cards}`;
}

const calentamiento = spec.calentamiento
  ? `  <div class="block-title">🔥 Calentamiento</div>
  <p class="prose">${esc(spec.calentamiento)}</p>\n`
  : '';

const vuelta = spec.vuelta_calma
  ? `  <div class="block-title">🧘 Vuelta a la calma</div>
  <p class="prose">${esc(spec.vuelta_calma)}</p>\n`
  : '';

const cierre = spec.cierre
  ? `  <footer><b>Nota de coach:</b> ${esc(spec.cierre)}</footer>\n`
  : '';

// --- Registrador de pesos en la propia página (rellenar + generar texto para pegar a COACH) ---
let regNames = { tu: 'Tú', ella: 'Ella' };
let pesosReg = {};
try {
  const pj = JSON.parse(fs.readFileSync(path.join(root, 'pesos.json'), 'utf8'));
  if (pj.personas) regNames = pj.personas;
  pesosReg = pj.registro || {};
} catch {}

// Pesos de la última vez de un ejercicio, anteriores a esta sesión, por persona:
// { tu: ["37,5","42,5"], ella: [...] } (solo los números de la parte antes del paréntesis) o null.
const fechaSesion = String(fecha).slice(0, 10);
function pesosAnteriores(id) {
  const ent = (pesosReg[id] || [])
    .filter(e => String(e.fecha).slice(0, 10) < fechaSesion)
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  const nums = s => String(s || '').split('(')[0].match(/\d+(?:[.,]\d+)?/g) || [];
  const ultimo = who => { for (let i = ent.length - 1; i >= 0; i--) { const n = nums(ent[i][who]); if (n.length) return n; } return []; };
  const r = { tu: ultimo('tu'), ella: ultimo('ella') };
  return (r.tu.length || r.ella.length) ? r : null;
}

// Valores para precargar el registrador (p. ej. lo ya hecho a media sesión).
// spec.prellenado[<id>] = { tu: ["60","80",...], ella: [...] } (una casilla por serie).
const prellenado = spec.prellenado || {};
// Casillas de peso de UN ejercicio (se pintan dentro de su tarjeta). '' si no aplica.
function logFor(ej) {
  if (spec.sin_registrador || ej.id === '3666') return ''; // cardio de cinta: sin peso
  const ex = byId.get(ej.id);
  const nombre = ej.nombre ? ej.nombre : (ex ? titleCase(ex.name) : `Ejercicio ${ej.id}`);
  let sets = parseInt(ej.series, 10);
  if (!(sets >= 1 && sets <= 8)) sets = 1;
  const pre = prellenado[ej.id] || {};
  return wexRow({ nombre, sets, pre: { tu: pre.tu || [], ella: pre.ella || [] }, prev: pesosAnteriores(ej.peso_id || ej.id) });
}
const hayRegistro = !spec.sin_registrador && (spec.bloques || []).some(b => (b.ejercicios || []).some(e => e.id !== '3666'));

const wlogJS = `
(function(){
  var fecha=${JSON.stringify(fecha)};
  var gen=document.getElementById('wgen'),copy=document.getElementById('wcopy'),out=document.getElementById('wout'),clr=document.getElementById('wclear');
  if(!gen) return;
  var KP='pw:'+fecha+'|';
  function key(inp){return KP+inp.getAttribute('data-name')+'|'+inp.getAttribute('data-who')+'|'+inp.getAttribute('data-set');}
  function save(inp){try{var v=(inp.value||'').trim();if(v)localStorage.setItem(key(inp),v);else localStorage.removeItem(key(inp));}catch(e){}}
  // Restaura lo guardado en este navegador y autoguarda según se escribe (no se pierde al salir del artefacto).
  document.querySelectorAll('.win').forEach(function(inp){
    try{var v=localStorage.getItem(key(inp));if(v!=null&&!inp.value)inp.value=v;}catch(e){}
    inp.addEventListener('input',function(){save(inp);});
  });
  // Notas libres del entreno: autoguardado en el navegador y se incluyen en el resumen.
  var nt=document.getElementById('wnotes');
  function nkey(){return KP+'__notas';}
  if(nt){
    try{var nv=localStorage.getItem(nkey());if(nv&&!nt.value)nt.value=nv;}catch(e){}
    nt.addEventListener('input',function(){try{var v=nt.value.trim();if(v)localStorage.setItem(nkey(),nt.value);else localStorage.removeItem(nkey());}catch(e){}});
  }
  // Botones por ejercicio: "↺ Última vez" rellena con los pesos de la última vez; "✕" vacía el ejercicio.
  function exInputs(btn){var w=btn.parentNode;while(w&&!(w.classList&&w.classList.contains('wex')))w=w.parentNode;return w?w.querySelectorAll('.win'):[];}
  document.querySelectorAll('.wrep').forEach(function(b){b.addEventListener('click',function(){
    exInputs(b).forEach(function(inp){var p=inp.getAttribute('data-prev');if(p){inp.value=p;save(inp);}});
  });});
  document.querySelectorAll('.wx').forEach(function(b){b.addEventListener('click',function(){
    exInputs(b).forEach(function(inp){inp.value='';save(inp);});
  });});
  if(clr){
    var armed=false,at;
    function disarm(){armed=false;clr.textContent='Borrar';clr.classList.remove('warn');}
    clr.addEventListener('click',function(){
      if(!armed){armed=true;clr.textContent='¿Seguro? Pulsa otra vez';clr.classList.add('warn');at=setTimeout(disarm,3000);return;}
      clearTimeout(at);disarm();
      document.querySelectorAll('.win').forEach(function(inp){inp.value='';try{localStorage.removeItem(key(inp));}catch(e){}});
      if(nt){nt.value='';try{localStorage.removeItem(nkey());}catch(e){}}
      if(out){out.value='';out.hidden=true;}if(copy)copy.hidden=true;
    });
  }
  function build(){
    var order=[],data={};
    document.querySelectorAll('.win').forEach(function(inp){
      var n=inp.getAttribute('data-name'),who=inp.getAttribute('data-who'),set=+inp.getAttribute('data-set');
      if(order.indexOf(n)<0) order.push(n);
      data[n]=data[n]||{tu:[],ella:[]};
      data[n][who][set]=(inp.value||'').trim();
    });
    var lines=['PESOS '+fecha];
    order.forEach(function(n){
      var tu=(data[n].tu||[]).filter(function(v){return v;}).join('/');
      var ella=(data[n].ella||[]).filter(function(v){return v;}).join('/');
      if(!tu&&!ella) return;
      lines.push(n+': '+(tu||'-')+' | '+(ella||'-'));
    });
    var nota=nt?nt.value.trim():'';
    if(nota){lines.push('');lines.push('NOTAS: '+nota.replace(/\\r?\\n/g,'\\n'));}
    return lines.length>1?lines.join('\\n'):'PESOS '+fecha+' (rellena algún peso primero)';
  }
  gen.addEventListener('click',function(){
    out.value=build(); out.hidden=false; copy.hidden=false;
    out.style.height='auto'; out.style.height=(out.scrollHeight+4)+'px';
  });
  copy.addEventListener('click',function(){
    out.select(); out.setSelectionRange(0,99999);
    var done=function(){copy.textContent='¡Copiado!';setTimeout(function(){copy.textContent='Copiar';},1500);};
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(out.value).then(done,function(){try{document.execCommand('copy');done();}catch(e){}});}
    else{try{document.execCommand('copy');done();}catch(e){}}
  });
})();`;

function wexRow(o) {
  const boxes = who => Array.from({ length: o.sets }, (_, i) => {
    const pv = (o.pre && o.pre[who] && o.pre[who][i] != null) ? String(o.pre[who][i]).trim() : '';
    const prevV = (o.prev && o.prev[who] && o.prev[who][i]) ? String(o.prev[who][i]) : '';
    return `<input class="win" data-name="${esc(o.nombre)}" data-who="${who}" data-set="${i}" placeholder="${esc(prevV || String(i + 1))}"${prevV ? ` data-prev="${esc(prevV)}"` : ''}${pv ? ` value="${esc(pv)}"` : ''}>`;
  }).join('');
  const hayPrev = o.prev && (o.prev.tu.length || o.prev.ella.length);
  return `<div class="wex">
      <div class="whead"><div class="wname">${esc(o.nombre)}</div><div class="wacts">${hayPrev ? '<button type="button" class="wrep" title="Rellenar con los pesos de la última vez">↺ Última vez</button>' : ''}<button type="button" class="wx" title="Vaciar este ejercicio" aria-label="Vaciar este ejercicio">✕</button></div></div>
      <div class="wline"><span class="wwho">${esc(regNames.tu)}</span><div class="wsets">${boxes('tu')}</div></div>
      <div class="wline"><span class="wwho">${esc(regNames.ella)}</span><div class="wsets">${boxes('ella')}</div></div>
    </div>`;
}

const bloquesHtml = (spec.bloques || []).map(renderBloque).join('\n\n');

const notasHtml = hayRegistro ? `  <div class="block-title">📝 Notas del entreno</div>
  <textarea id="wnotes" class="wnotes" rows="4" placeholder="Apunta aquí lo que quieras durante el entreno: qué ejercicio cambiasteis, cómo va el tobillo, qué no hicisteis, sensaciones… Se guarda solo y sale en el resumen."></textarea>
` : '';

const registroPesos = hayRegistro ? `  <div class="block-title">📋 Resumen de pesos</div>
  <p class="prose">Los pesos se rellenan <b>en cada ejercicio</b>, justo debajo de su descripción: una casilla por serie, en blanco lo que no hagáis. Los números en <b>gris</b> son lo que hicisteis la última vez: toca <b>↺ Última vez</b> si repetís, o escribe encima si cambia; la <b>✕</b> vacía ese ejercicio. 💾 Se <b>guarda solo</b> en este dispositivo, así que puedes salir y volver sin perder nada. Al terminar pulsa <b>Generar resumen</b>, <b>copia</b> el texto y pásaselo a COACH; luego, si quieres, <b>Borrar</b> para dejarlo limpio.</p>
  <div class="wbtns"><button type="button" id="wgen">Generar resumen</button><button type="button" id="wcopy" hidden>Copiar</button><button type="button" id="wclear" class="wsec">Borrar</button></div>
  <textarea id="wout" readonly hidden></textarea>
  <script>${wlogJS}</script>
` : '';

const metaPills = [
  spec.entorno ? `<div class="pill">Entorno: <b>${esc(spec.entorno)}</b></div>` : '',
  spec.tiempo ? `<div class="pill">Tiempo: <b>${esc(spec.tiempo)}</b></div>` : '',
  spec.energia ? `<div class="pill">Energía: <b>${esc(spec.energia)}</b></div>` : '',
  spec.objetivo ? `<div class="pill">Objetivo: <b>${esc(spec.objetivo)}</b></div>` : ''
].filter(Boolean).join('\n      ');

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>COACH — ${esc(spec.patron || 'Sesión')} · ${esc(fecha)}</title>
<style>
  :root {
    --bg: #0f1115;
    --card-bg: #1a1d24;
    --accent: ${esc(acento)};
    --text: #f2f2f2;
    --muted: #9aa0ab;
    --border: #2a2e37;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
    background: var(--bg);
    color: var(--text);
    padding: 24px 16px 60px;
  }
  .wrap { max-width: 880px; margin: 0 auto; }
  header { margin-bottom: 28px; }
  header .eyebrow {
    color: var(--accent);
    font-weight: 700;
    letter-spacing: 0.08em;
    font-size: 0.8rem;
    text-transform: uppercase;
  }
  header h1 { margin: 6px 0 8px; font-size: 1.8rem; }
  header p { color: var(--muted); margin: 0; line-height: 1.5; }
  .meta-row { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 14px; }
  .pill {
    background: var(--card-bg);
    border: 1px solid var(--border);
    border-radius: 999px;
    padding: 6px 14px;
    font-size: 0.85rem;
    color: var(--muted);
  }
  .pill b { color: var(--text); }
  .prose { color: var(--muted); line-height: 1.6; margin-top: -6px; }
  .block-title {
    font-size: 1.05rem;
    font-weight: 700;
    margin: 32px 0 14px;
    color: var(--accent);
  }
  .card {
    background: var(--card-bg);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 16px;
    margin-bottom: 16px;
    display: grid;
    grid-template-columns: 160px 1fr;
    gap: 18px;
  }
  .card img {
    width: 160px;
    height: 160px;
    object-fit: cover;
    border-radius: 10px;
    background: #000;
  }
  .card-body h3 { margin: 0 0 4px; font-size: 1.1rem; }
  .tipo {
    display: inline-block; font-size: 0.7rem; font-weight: 700;
    letter-spacing: 0.02em; padding: 2px 8px; border-radius: 6px; margin-bottom: 8px;
  }
  .tipo-comp { background: color-mix(in srgb, var(--accent) 22%, transparent); color: var(--accent); }
  .tipo-acc { background: #2a2e37; color: var(--muted); }
  .muscles { font-size: 0.8rem; color: var(--muted); margin-bottom: 10px; }
  .muscles span {
    background: color-mix(in srgb, var(--accent) 15%, transparent);
    color: var(--accent);
    padding: 2px 8px;
    border-radius: 6px;
    margin-right: 6px;
    display: inline-block;
  }
  .prescription { display: flex; gap: 18px; margin-bottom: 10px; font-size: 0.9rem; }
  .prescription div b { display: block; font-size: 1.05rem; }
  .prescription div span { color: var(--muted); font-size: 0.75rem; text-transform: uppercase; }
  .instructions { font-size: 0.85rem; color: var(--muted); line-height: 1.5; margin: 0; }
  .note { font-size: 0.8rem; color: var(--accent); margin-top: 6px; }
  .reglog { display: flex; flex-direction: column; gap: 8px; margin: 4px 0 12px; }
  .card .wex { margin-top: 12px; background: #0f1115; }
  .card .wex .wname { font-size: 0; margin: 0; }
  .card .wex .wname::before { content: "⚖️ Pesos de hoy"; font-size: 0.85rem; font-weight: 700; color: var(--accent); }
  .wex { border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; background: var(--card-bg); }
  .wname { font-weight: 600; font-size: 0.95rem; margin-bottom: 6px; }
  .whead { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
  .whead .wname { margin-bottom: 6px; }
  .wacts { display: flex; gap: 6px; flex: none; }
  .wrep { padding: 5px 10px; font-size: 0.78rem; font-weight: 700; border-radius: 8px; border: 1px solid var(--accent); background: transparent; color: var(--accent); cursor: pointer; }
  .wx { padding: 5px 9px; font-size: 0.8rem; border-radius: 8px; border: 1px solid var(--border); background: transparent; color: var(--muted); cursor: pointer; }
  .wline { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
  .wwho { width: 42px; flex: none; font-size: 0.75rem; color: var(--muted); }
  .wsets { display: flex; gap: 5px; flex-wrap: wrap; }
  .win { width: 48px; padding: 8px 4px; text-align: center; font-size: 16px; border-radius: 8px; border: 1px solid var(--border); background: #0f1115; color: var(--text); }
  .win:focus { outline: 2px solid var(--accent); border-color: var(--accent); }
  .win::placeholder { color: #565b66; }
  .wbtns { display: flex; gap: 10px; margin-bottom: 10px; }
  .wbtns button { padding: 10px 16px; font-size: 0.95rem; font-weight: 700; border: none; border-radius: 8px; background: var(--accent); color: #0f1115; cursor: pointer; }
  #wcopy { background: var(--card-bg); color: var(--text); border: 1px solid var(--border); }
  .wsec { background: transparent !important; color: var(--muted) !important; border: 1px solid var(--border) !important; margin-left: auto; }
  .wsec.warn { color: #ff5a3c !important; border-color: #ff5a3c !important; }
  .wnotes { width: 100%; min-height: 96px; padding: 10px; font: 16px/1.5 inherit; font-family: inherit; border-radius: 8px; border: 1px solid var(--border); background: #0f1115; color: var(--text); resize: vertical; margin-bottom: 12px; }
  .wnotes:focus { outline: 2px solid var(--accent); border-color: var(--accent); }
  #wout { width: 100%; min-height: 80px; padding: 10px; font: 0.9rem/1.5 ui-monospace, monospace; border-radius: 8px; border: 1px solid var(--accent); background: #0f1115; color: var(--text); resize: vertical; margin-bottom: 12px; }
  .ref {
    font-size: 0.82rem; font-weight: 600; color: var(--text);
    background: color-mix(in srgb, var(--accent) 12%, transparent);
    border-left: 3px solid var(--accent); padding: 5px 10px; border-radius: 6px;
    margin: 8px 0 0;
  }
  footer {
    margin-top: 36px;
    padding-top: 20px;
    border-top: 1px solid var(--border);
    color: var(--muted);
    font-size: 0.9rem;
    line-height: 1.6;
  }
  @media (max-width: 560px) {
    .card { grid-template-columns: 1fr; }
    .card img { width: 100%; height: auto; max-height: 260px; }
  }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="eyebrow">COACH · Sesión de hoy</div>
    <h1>${esc(spec.patron || 'Sesión')}</h1>
    ${spec.intro ? `<p>${esc(spec.intro)}</p>` : ''}
    <div class="meta-row">
      ${metaPills}
    </div>
  </header>

${calentamiento}
${bloquesHtml}

${notasHtml}
${vuelta}
${registroPesos}
${cierre}</div>
</body>
</html>
`;

// La página se escribe en la MISMA carpeta que el sesion.json (no en sessions/<fecha>),
// para permitir varias sesiones el mismo día (p. ej. sessions/<fecha>-core/).
const outDir = path.dirname(specPath);
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'index.html');
fs.writeFileSync(outPath, html);

const nEj = (spec.bloques || []).reduce((n, b) => n + (b.ejercicios || []).length, 0);
console.log(`OK -> ${outPath} (${nEj} ejercicios, GIFs remotos)`);
