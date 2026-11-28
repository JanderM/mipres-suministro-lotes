/* =========================================================================
   MotorJsp.js  -  Motor de plantillas estilo JSP para Node.js
   Evidencia GA7-220501096-AA2-EV02 - Modulos de software codificados y probados
   ---------------------------------------------------------------------
   JSP (JavaServer Pages) es la tecnologia de Java para mezclar HTML con
   codigo del servidor. Como este proyecto esta hecho en Node.js, este
   motor entrega los MISMOS elementos de JSP:

     <% codigo %>                       scriptlet: codigo JavaScript (bucles, if...)
     <%= expresion %>                   expresion: imprime el valor (escapado)
     <%@ include file="x.jsp" %>        directiva include: reutiliza otro archivo

   El resultado es HTML que el servlet envia al navegador.
   ========================================================================= */
'use strict';
const fs = require('fs');
const path = require('path');

// Convierte caracteres peligrosos en entidades HTML (evita ataques XSS).
function escaparHtml(valor) {
  if (valor === null || valor === undefined) return '';
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

class MotorJsp {
  constructor(carpetaVistas) {
    this.carpetaVistas = carpetaVistas;
  }

  // Lee un archivo .jsp y expande las directivas <%@ include file="..." %>.
  leerPlantilla(nombreArchivo, profundidad = 0) {
    if (profundidad > 5) throw new Error('Demasiados include anidados');
    const ruta = path.join(this.carpetaVistas, path.basename(nombreArchivo));
    const texto = fs.readFileSync(ruta, 'utf8');
    return texto.replace(/<%@\s*include\s+file="([^"]+)"\s*%>/g, (_, archivo) =>
      this.leerPlantilla(archivo, profundidad + 1)
    );
  }

  // Compila la plantilla a una funcion de JavaScript y la ejecuta con los datos.
  renderizar(nombreArchivo, datos = {}) {
    const plantilla = this.leerPlantilla(nombreArchivo);
    let codigo = "let __salida = '';\n";
    const patron = /<%(=)?([\s\S]*?)%>/g;
    let ultimo = 0;
    let coincidencia;
    while ((coincidencia = patron.exec(plantilla)) !== null) {
      codigo += '__salida += ' + JSON.stringify(plantilla.slice(ultimo, coincidencia.index)) + ';\n';
      if (coincidencia[1]) {
        codigo += '__salida += escapar(' + coincidencia[2].trim() + ');\n'; // <%= %>
      } else {
        codigo += coincidencia[2] + '\n'; // <% %>
      }
      ultimo = patron.lastIndex;
    }
    codigo += '__salida += ' + JSON.stringify(plantilla.slice(ultimo)) + ';\nreturn __salida;';
    const funcion = new Function('escapar', 'datos', codigo);
    return funcion(escaparHtml, datos);
  }
}

module.exports = { MotorJsp, escaparHtml };
