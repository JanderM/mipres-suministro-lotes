<%@ include file="encabezado.jsp" %>

<% if (datos.errores.length > 0) { %>
  <div class="error" role="alert">
    <ul style="margin:0;padding-left:18px;">
      <% for (const mensaje of datos.errores) { %>
        <li><%= mensaje %></li>
      <% } %>
    </ul>
  </div>
<% } %>

<section>
  <h2>Editar operador: <%= datos.operador.usuario %></h2>
  <form method="post" action="/operadores">
    <input type="hidden" name="accion" value="actualizar">
    <input type="hidden" name="idOperador" value="<%= datos.operador.id_operador %>">
    <div class="fila-formulario">
      <div>
        <label for="nombres">Nombres</label>
        <input type="text" id="nombres" name="nombres" required value="<%= datos.operador.nombres %>">
      </div>
      <div>
        <label for="apellidos">Apellidos</label>
        <input type="text" id="apellidos" name="apellidos" required value="<%= datos.operador.apellidos %>">
      </div>
    </div>
    <div class="fila-formulario">
      <div>
        <label for="tipoDocumento">Tipo de documento</label>
        <select id="tipoDocumento" name="tipoDocumento" required>
          <% for (const tipo of datos.tiposDocumento) { %>
            <option value="<%= tipo %>" <%= datos.operador.tipo_documento === tipo ? 'selected' : '' %>><%= tipo %></option>
          <% } %>
        </select>
      </div>
      <div>
        <label for="numeroDocumento">N&uacute;mero de documento</label>
        <input type="text" id="numeroDocumento" name="numeroDocumento" required pattern="[0-9]{5,15}" value="<%= datos.operador.numero_documento %>">
      </div>
      <div>
        <label for="fechaNacimiento">Fecha de nacimiento</label>
        <input type="date" id="fechaNacimiento" name="fechaNacimiento" required value="<%= datos.operador.fecha_nacimiento %>">
      </div>
    </div>
    <p>
      <button type="submit">Guardar cambios</button>
      <a class="boton secundario" href="/operadores">Cancelar</a>
    </p>
  </form>
</section>

<%@ include file="pie.jsp" %>
