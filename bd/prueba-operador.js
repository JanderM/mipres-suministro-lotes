/* =========================================================================
   prueba-operador.js  -  Prueba de las 4 operaciones CRUD del modulo operador
   Evidencia GA7-220501096-AA2-EV01
   ---------------------------------------------------------------------
   Requiere un servidor MySQL corriendo localmente con la base de datos
   "mipres_lotes" ya creada (ver evidencia GA6-220501096-AA2-EV02: abrir
   estructura.sql o el archivo .mwb con MySQL Workbench y ejecutarlo).

   Ejecutar con:  node bd/prueba-operador.js
   ========================================================================= */
'use strict';
const OperadorRepositorio = require('./OperadorRepositorio');
const { cerrarConexion } = require('./conexion');

async function ejecutarPrueba() {
  const operadorRepositorio = new OperadorRepositorio();

  console.log('1) INSERCION: crear un operador de prueba...');
  const idNuevo = await operadorRepositorio.crear({
    usuario: 'jmesa_prueba',
    contrasena: 'ClaveTemporal123',
    nombres: 'Jander de Jesus',
    apellidos: 'Mesa Ojeda',
    tipoDocumento: 'CC',
    numeroDocumento: '1193136764',
    fechaNacimiento: '2000-01-01',
  });
  console.log('   Operador creado con id_operador =', idNuevo);

  console.log('2) CONSULTA: listar todos los operadores activos...');
  const operadores = await operadorRepositorio.consultarTodos();
  console.log('   Total de operadores activos:', operadores.length);
  console.table(operadores);

  console.log('3) ACTUALIZACION: cambiar el nombre del operador creado...');
  await operadorRepositorio.actualizar(idNuevo, {
    nombres: 'Jander de Jesus',
    apellidos: 'Mesa Ojeda (actualizado)',
    tipoDocumento: 'CC',
    numeroDocumento: '1193136764',
    fechaNacimiento: '2000-01-01',
  });
  const actualizado = await operadorRepositorio.consultarPorId(idNuevo);
  console.log('   Operador despues de actualizar:', actualizado);

  console.log('4) ELIMINACION: dar de baja (eliminacion logica) al operador de prueba...');
  await operadorRepositorio.eliminar(idNuevo);
  const trasEliminar = await operadorRepositorio.consultarPorId(idNuevo);
  console.log('   activo despues de eliminar:', trasEliminar.activo, '(0 = eliminado logicamente)');

  await cerrarConexion();
  console.log('Prueba terminada sin errores.');
}

ejecutarPrueba().catch((error) => {
  console.error('La prueba fallo:', error.message);
  process.exitCode = 1;
});
