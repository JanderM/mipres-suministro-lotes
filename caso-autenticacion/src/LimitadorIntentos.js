/* =========================================================================
   LimitadorIntentos.js  -  Bloqueo temporal tras varios intentos fallidos
   Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
   ---------------------------------------------------------------------
   Protege el inicio de sesion contra el "ataque de fuerza bruta" (probar
   muchas contrasenas seguidas). Si una misma clave (usuario + direccion IP)
   falla demasiadas veces dentro de una ventana de tiempo, se bloquea por un rato.
   Los datos se guardan en memoria: se pierden al reiniciar el servidor.
   ========================================================================= */
'use strict';

class LimitadorIntentos {
  // maximoFallos: fallos permitidos; ventanaMs: tiempo que dura el conteo y el bloqueo;
  // ahora: funcion que devuelve la hora (se puede reemplazar en las pruebas).
  constructor({ maximoFallos = 5, ventanaMs = 15 * 60 * 1000, ahora = () => Date.now() } = {}) {
    this.maximoFallos = maximoFallos;
    this.ventanaMs = ventanaMs;
    this.ahora = ahora;
    this.registros = new Map(); // clave -> { fallos, inicio }
  }

  // Devuelve cuantos segundos faltan para poder intentar de nuevo, o 0 si no esta bloqueado.
  segundosDeBloqueo(clave) {
    const registro = this.registros.get(clave);
    if (!registro) return 0;
    const transcurrido = this.ahora() - registro.inicio;
    if (transcurrido >= this.ventanaMs) {
      this.registros.delete(clave); // la ventana ya paso: se olvida el historial
      return 0;
    }
    return registro.fallos >= this.maximoFallos ? Math.ceil((this.ventanaMs - transcurrido) / 1000) : 0;
  }

  registrarFallo(clave) {
    const registro = this.registros.get(clave);
    if (!registro || this.ahora() - registro.inicio >= this.ventanaMs) {
      this.registros.set(clave, { fallos: 1, inicio: this.ahora() });
    } else {
      registro.fallos += 1;
    }
    this.limpiar();
  }

  // Un inicio de sesion correcto borra los fallos de esa clave.
  reiniciar(clave) {
    this.registros.delete(clave);
  }

  // Evita que el mapa crezca sin limite: borra las claves cuya ventana ya vencio.
  limpiar() {
    if (this.registros.size < 1000) return;
    const ahora = this.ahora();
    for (const [clave, registro] of this.registros) {
      if (ahora - registro.inicio >= this.ventanaMs) this.registros.delete(clave);
    }
  }
}

module.exports = LimitadorIntentos;
