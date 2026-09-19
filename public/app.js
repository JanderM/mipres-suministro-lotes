/* Lógica de la página. Habla solo con el servidor local (mismo origen). */

const $ = (id) => document.getElementById(id);

let filasReporte = []; // para el CSV descargable

// --- Cargar URLs base sugeridas ---
fetch('/api/config')
  .then((r) => r.json())
  .then((cfg) => {
    const dl = $('bases');
    (cfg.basesSugeridas || []).forEach((b) => {
      const o = document.createElement('option');
      o.value = b;
      dl.appendChild(o);
    });
    if (cfg.basesSugeridas && cfg.basesSugeridas[0]) $('base').value = cfg.basesSugeridas[0];
  })
  .catch(() => {});

// --- Mostrar / ocultar token ---
$('verToken').addEventListener('click', () => {
  const t = $('token');
  t.type = t.type === 'password' ? 'text' : 'password';
  $('verToken').textContent = t.type === 'password' ? 'ver' : 'ocultar';
});

// --- Lista de archivos elegidos ---
$('archivos').addEventListener('change', () => {
  const nombres = [...$('archivos').files].map((f) => f.name);
  $('listaArchivos').textContent = nombres.length ? 'Archivos: ' + nombres.join(', ') : '';
});

// --- Botones ---
$('btnValidar').addEventListener('click', () => ejecutar(true));
$('btnEnviar').addEventListener('click', () => {
  if (!confirm('Vas a ENVIAR los registros al Web Service del Ministerio. ¿Continuar?')) return;
  ejecutar(false);
});
$('btnDescargar').addEventListener('click', descargarCSV);

function leerArchivoBase64(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('No se pudo leer ' + file.name));
    fr.onload = () => {
      const b64 = String(fr.result).split(',')[1] || '';
      resolve({ nombre: file.name, contenidoBase64: b64 });
    };
    fr.readAsDataURL(file);
  });
}

function mostrarAviso(texto) {
  const a = $('aviso');
  a.textContent = texto;
  a.classList.toggle('oculto', !texto);
}

function bloquear(b) {
  $('btnValidar').disabled = b;
  $('btnEnviar').disabled = b;
  $('archivos').disabled = b;
}

async function ejecutar(modoPrueba) {
  mostrarAviso('');
  const files = [...$('archivos').files];
  if (!files.length) { mostrarAviso('Primero elige un archivo.'); return; }
  if (!$('nit').value.trim()) { mostrarAviso('Escribe el NIT de la entidad.'); return; }
  if (!modoPrueba && !$('token').value.trim()) { mostrarAviso('Escribe el token de inscripción para poder enviar.'); return; }

  bloquear(true);
  $('btnDescargar').disabled = true;
  filasReporte = [];
  $('tablaRes').querySelector('tbody').innerHTML = '';
  $('resumen').innerHTML = '';
  $('zonaResultados').style.display = 'block';
  $('barraZona').classList.remove('oculto');
  $('barraProg').style.width = '0';
  $('contador').textContent = 'Leyendo archivo(s)...';

  let archivos;
  try {
    archivos = await Promise.all(files.map(leerArchivoBase64));
  } catch (e) {
    mostrarAviso(e.message); bloquear(false); return;
  }

  const cuerpo = {
    base: $('base').value.trim(),
    nit: $('nit').value.trim(),
    tokenInscripcion: $('token').value.trim(),
    pausaMs: Number($('pausa').value) || 300,
    modoPrueba: modoPrueba || $('modoPrueba').checked,
    archivos,
  };

  let total = 0;
  let hechas = 0;

  try {
    const resp = await fetch('/api/procesar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    });
    if (!resp.ok || !resp.body) throw new Error('El servidor respondió con error ' + resp.status);

    const lector = resp.body.getReader();
    const dec = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await lector.read();
      if (done) break;
      buffer += dec.decode(value, { stream: true });
      const lineas = buffer.split('\n');
      buffer = lineas.pop();
      for (const linea of lineas) {
        if (!linea.trim()) continue;
        const ev = JSON.parse(linea);

        if (ev.tipo === 'inicio') {
          total = ev.total;
          $('contador').textContent =
            `${total} fila(s): ${ev.validos} válidas, ${ev.conError} con error de validación.` +
            (ev.modoPrueba ? ' (modo prueba)' : '');
        } else if (ev.tipo === 'paso' || ev.tipo === 'token') {
          $('contador').textContent = ev.mensaje;
        } else if (ev.tipo === 'fila') {
          hechas++;
          agregarFila(ev);
          if (total) $('barraProg').style.width = Math.round((hechas / total) * 100) + '%';
          $('contador').textContent = `Procesadas ${hechas} de ${total}...`;
        } else if (ev.tipo === 'fin') {
          $('barraProg').style.width = '100%';
          pintarResumen(ev);
          $('contador').textContent = 'Terminado.';
          $('btnDescargar').disabled = filasReporte.length === 0;
        } else if (ev.tipo === 'error_fatal') {
          mostrarAviso(ev.mensaje);
        }
      }
    }
  } catch (e) {
    mostrarAviso('Error: ' + e.message);
  } finally {
    bloquear(false);
  }
}

function agregarFila(ev) {
  filasReporte.push(ev);
  const tb = $('tablaRes').querySelector('tbody');
  const tr = document.createElement('tr');
  const clase = ev.estado === 'ENVIADO_OK' ? 'ok'
    : ev.estado === 'VALIDA' ? 'val'
    : 'err';
  tr.className = clase;
  const celdas = [
    ev.numeroFila, ev.noPrescripcion, ev.conTec, ev.estado,
    ev.httpCode || '', ev.idSuministro || '',
    [ev.mensaje, ev.avisos ? '⚠ ' + ev.avisos : ''].filter(Boolean).join('  '),
  ];
  celdas.forEach((c) => {
    const td = document.createElement('td');
    td.textContent = c;
    tr.appendChild(td);
  });
  tb.appendChild(tr);
}

function pintarResumen(ev) {
  const r = $('resumen');
  r.innerHTML = '';
  const add = (txt, cls) => {
    const s = document.createElement('span');
    s.className = 'pastilla ' + (cls || '');
    s.textContent = txt;
    r.appendChild(s);
  };
  if (ev.modoPrueba) {
    add('Modo prueba (no se envió nada)');
    add((ev.enviados ?? 0) + ' listas para enviar', 'ok');
    add((ev.conError ?? 0) + ' con error', ev.conError ? 'err' : '');
  } else {
    add((ev.exitosos ?? 0) + ' enviadas OK', 'ok');
    add((ev.fallidos ?? 0) + ' con error de envío', ev.fallidos ? 'err' : '');
    add((ev.conError ?? 0) + ' con error de validación', ev.conError ? 'warn' : '');
  }
}

function descargarCSV() {
  const enc = (v) => {
    const s = String(v ?? '');
    return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const cab = ['Fila', 'Prescripcion', 'ConTec', 'Estado', 'HTTP', 'IdSuministro', 'IdReporte', 'Mensaje', 'Avisos'];
  const lineas = [cab.join(';')];
  for (const f of filasReporte) {
    lineas.push([
      f.numeroFila, f.noPrescripcion, f.conTec, f.estado,
      f.httpCode || '', f.idSuministro || '', f.idReporte || '',
      f.mensaje || '', f.avisos || '',
    ].map(enc).join(';'));
  }
  const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const ahora = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  a.download = 'reporte-suministro-' + ahora + '.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}
