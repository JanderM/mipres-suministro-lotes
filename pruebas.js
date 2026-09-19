/* Pruebas rapidas de lectura y validacion (no tocan la red). node pruebas.js */
const assert = require('assert');
const { leerArchivo, armarRegistro } = require('./servidor');

let ok = 0;
const prueba = (nombre, fn) => { try { fn(); ok++; console.log('  OK  ' + nombre); } catch (e) { console.error('  FALLO ' + nombre + ' -> ' + e.message); process.exitCode = 1; } };

// CSV con ;
prueba('lee CSV con punto y coma', () => {
  const csv = 'NoPrescripcionAsociada;ConTecAsociada;CantTotEntregada;ValorEntregado;NoLote;EntregaCompleta;UltEntrega;CausaNoEntrega\n20250100000001;1;30;15000;LOTE1;1;1;0\n';
  const filas = leerArchivo('datos.csv', Buffer.from(csv, 'utf8'));
  assert.strictEqual(filas.length, 1);
  const { registro, errores } = armarRegistro(filas[0], 1);
  assert.deepStrictEqual(errores, []);
  assert.strictEqual(registro.NoPrescripcionAsociada, '20250100000001');
  assert.strictEqual(registro.ConTecAsociada, 1);
  assert.strictEqual(registro.EntregaCompleta, 1);
  assert.strictEqual(typeof registro.ValorEntregado, 'string');
});

// TXT con | y encabezados con tildes/variantes
prueba('lee TXT con | y alias de columnas', () => {
  const txt = 'Prescripcion|ConTec|Cantidad|Valor|Lote|Completa|UltimaEntrega|Causa\n999|02|10,5|8000|L2|0|0|7\n';
  const filas = leerArchivo('x.txt', Buffer.from(txt, 'utf8'));
  const { registro, errores, avisos } = armarRegistro(filas[0], 1);
  assert.deepStrictEqual(errores, []);
  assert.strictEqual(registro.ConTecAsociada, 2);
  assert.strictEqual(registro.CantTotEntregada, '10,5');
  assert.strictEqual(registro.CausaNoEntrega, 7);
  assert.ok(Array.isArray(avisos));
});

// Errores de validacion
prueba('detecta campos faltantes e invalidos', () => {
  const csv = 'NoPrescripcionAsociada;ConTecAsociada;CantTotEntregada;ValorEntregado;EntregaCompleta;UltEntrega;CausaNoEntrega\n;abc;;doce;5;1;200\n';
  const filas = leerArchivo('mal.csv', Buffer.from(csv, 'utf8'));
  const { errores } = armarRegistro(filas[0], 1);
  assert.ok(errores.some((e) => /prescripcion/i.test(e)));
  assert.ok(errores.some((e) => /ConTecAsociada/.test(e)));
  assert.ok(errores.some((e) => /CantTotEntregada/.test(e)));
  assert.ok(errores.some((e) => /ValorEntregado/.test(e)));
  assert.ok(errores.some((e) => /EntregaCompleta debe ser 0 o 1/.test(e)));
  assert.ok(errores.some((e) => /CausaNoEntrega/.test(e)));
});

// ZIP que contiene un CSV
prueba('lee CSV dentro de un ZIP', () => {
  const AdmZip = require('adm-zip');
  const zip = new AdmZip();
  zip.addFile('carpeta/datos.csv', Buffer.from('Prescripcion;ConTec;Cantidad;Valor;Lote;Completa;UltEntrega;Causa\n123;1;5;100;L;1;1;0\n', 'utf8'));
  const filas = leerArchivo('paquete.zip', zip.toBuffer());
  assert.strictEqual(filas.length, 1);
  const { errores } = armarRegistro(filas[0], 1);
  assert.deepStrictEqual(errores, []);
});

// Excel (.xlsx) generado al vuelo
prueba('lee un archivo .xlsx', () => {
  const XLSX = require('xlsx');
  const ws = XLSX.utils.aoa_to_sheet([
    ['NoPrescripcionAsociada', 'ConTecAsociada', 'CantTotEntregada', 'ValorEntregado', 'NoLote', 'EntregaCompleta', 'UltEntrega', 'CausaNoEntrega'],
    ['20250100000009', 3, 12, 45000, 'LOTE-9', 1, 0, 0],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Hoja1');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const filas = leerArchivo('datos.xlsx', buf);
  const { registro, errores } = armarRegistro(filas[0], 1);
  assert.deepStrictEqual(errores, []);
  assert.strictEqual(registro.NoPrescripcionAsociada, '20250100000009');
  assert.strictEqual(registro.ConTecAsociada, 3);
});

// RAR debe fallar con mensaje claro
prueba('rechaza .rar con mensaje entendible', () => {
  try {
    leerArchivo('x.rar', Buffer.from('Rar!'));
    throw new Error('deberia haber lanzado');
  } catch (e) {
    assert.ok(/rar/i.test(e.message) && /zip/i.test(e.message));
  }
});

console.log('\n' + ok + ' pruebas OK');
