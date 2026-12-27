#!/usr/bin/env node
/*
 * envolver-artifact.js — convierte el artifact.html (fragmento: <style> + contenido, sin <html>) en un
 * documento HTML COMPLETO listo para publicar con las herramientas mcp__claude-artifacts__* (que exigen
 * <!DOCTYPE html>, <title> y <meta name="claude:search">). Escribe artifact-pub.html junto al original.
 *
 * Uso: node envolver-artifact.js sessions/<fecha>/artifact.html "Título" "Descripción breve para la búsqueda"
 */
const fs = require('fs');
const path = require('path');
const [, , input, titulo = 'COACH', descr = 'Sesión de entrenamiento con ejercicios, GIFs y registro de pesos.'] = process.argv;
if (!input) throw new Error('Falta la ruta del artifact.html');
const frag = fs.readFileSync(input, 'utf8');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const m = frag.match(/^\s*(<style>[\s\S]*?<\/style>)([\s\S]*)$/);
const style = m ? m[1] : '';
const body = m ? m[2] : frag;
const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="claude:search" content="${esc(descr)}">
${style}
</head>
<body>
${body}
</body>
</html>
`;
const out = path.join(path.dirname(input), 'artifact-pub.html');
fs.writeFileSync(out, html);
console.log('OK -> ' + out + ' (' + Math.round(html.length / 1024) + ' KB)');
