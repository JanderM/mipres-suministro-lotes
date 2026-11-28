<%@ include file="encabezado.jsp" %>

<% if (datos.mensajeOk) { %>
  <div class="ok" role="status"><%= datos.mensajeOk %></div>
<% } %>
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
  <h2>Buscar operadores (formulario con m&eacute;todo GET)</h2>
  <form method="get" action="/operadores">
    <label for="q">Usuario, nombre o documento</label>
    <input type="text" id="q" name="q" value="<%= datos.busqueda %>" maxlength="60">
    <button type="submit">Buscar</button>
    <a class="boton secundario" href="/operadores">Limpiar</a>
  </form>
</section>

<section>
  <h2>Operadores registrados (<%= datos.operadores.length %>)</h2>
  <% if (datos.operadores.length === 0) { %>
    <p>No hay operadores para mostrar.</p>
  <% } else { %>
    <table>
      <thead>
        <tr><th>ID</th><th>Usuario</th><th>Nombre completo</th><th>Documento</th><th>Nacimiento</th><th>Acciones</th></tr>
      </thead>
      <tbody>
        <% for (const operador of datos.operadores) { %>
          <tr>
            <td><%= operador.id_operador %></td>
            <td><%= operador.usuario %></td>
            <td><%= operador.nombres %> <%= operador.apellidos %></td>
            <td><%= operador.tipo_documento %> <%= operador.numero_documento %></td>
            <td><%= operador.fecha_nacimiento %></td>
            <td>
              <a class="boton secundario" href="/operadores?accion=editar&amp;id=<%= operador.id_operador %>">Editar</a>
              <form class="en-linea" method="post" action="/operadores"
                    onsubmit="return confirm('¿Desactivar este operador?');">
                <input type="hidden" name="accion" value="eliminar">
                <input type="hidden" name="idOperador" value="<%= operador.id_operador %>">
                <button type="submit" class="peligro">Desactivar</button>
              </form>
            </td>
          </tr>
        <% } %>
      </tbody>
    </table>
  <% } %>
</section>

<section>
  <h2>Registrar operador (formulario con m&eacute;todo POST)</h2>
  <form method="post" action="/operadores">
    <input type="hidden" name="accion" value="crear">
    <div class="fila-formulario">
      <div>
        <label for="usuario">Usuario</label>
        <input type="text" id="usuario" name="usuario" required minlength="4" maxlength="30" value="<%= datos.formulario.usuario %>">
      </div>
      <div>
        <label for="contrasena">Contrase&ntilde;a (m&iacute;nimo 8)</label>
        <input type="password" id="contrasena" name="contrasena" required minlength="8" autocomplete="new-password">
      </div>
    </div>
    <div class="fila-formulario">
      <div>
        <label for="nombres">Nombres</label>
        <input type="text" id="nombres" name="nombres" required value="<%= datos.formulario.nombres %>">
      </div>
      <div>
        <label for="apellidos">Apellidos</label>
        <input type="text" id="apellidos" name="apellidos" required value="<%= datos.formulario.apellidos %>">
      </div>
    </div>
    <div class="fila-formulario">
      <div>
        <label for="tipoDocumento">Tipo de documento</label>
        <select id="tipoDocumento" name="tipoDocumento" required>
          <% for (const tipo of datos.tiposDocumento) { %>
            <option value="<%= tipo %>" <%= datos.formulario.tipoDocumento === tipo ? 'selected' : '' %>><%= tipo %></option>
          <% } %>
        </select>
      </div>
      <div>
        <label for="numeroDocumento">N&uacute;mero de documento</label>
        <input type="text" id="numeroDocumento" name="numeroDocumento" required pattern="[0-9]{5,15}" value="<%= datos.formulario.numeroDocumento %>">
      </div>
      <div>
        <label for="fechaNacimiento">Fecha de nacimiento</label>
        <input type="date" id="fechaNacimiento" name="fechaNacimiento" required value="<%= datos.formulario.fechaNacimiento %>">
      </div>
    </div>
    <p><button type="submit">Guardar operador</button></p>
  </form>
</section>

<%@ include file="pie.jsp" %>
