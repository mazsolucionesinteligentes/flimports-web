// Facturación (registro manual): pedidos con pago confirmado con y sin factura; número y fecha en la tabla; Excel para el contador.
import { sb, esc, pesos, num, chip, selectorCiclo, cicloDeLaUrl, pedidosDelCiclo, aviso, tarjeta, CONFIRMADOS, descargarExcel, fechaLarga } from '../comun.js';

let codigo;
export async function render(el) {
  codigo = cicloDeLaUrl();
  el.innerHTML = `<div class="cab-vista"><h1>Facturación</h1><div id="sel"></div></div>
    <p class="muted">Cargá el número de cada factura que emitas en ARCA. (La emisión automática es la próxima etapa.)</p>
    <div class="filtros-barra"><select id="ver"><option value="sin">Sin factura</option><option value="con">Con factura</option><option value="">Todos</option></select>
      <button class="btn gris" id="b-excel" type="button" style="flex:0">Excel para el contador</button></div><div id="cont"></div>`;
  selectorCiclo(el.querySelector('#sel'), codigo, (c) => { codigo = c; pintar(el); });
  el.querySelector('#ver').onchange = () => pintar(el);
  await pintar(el);
}

async function pintar(el) {
  const pedidos = (await pedidosDelCiclo(codigo)).filter((p) => CONFIRMADOS.includes(p.estado));
  const ver = el.querySelector('#ver').value;
  const lista = pedidos.filter((p) => !ver || (ver === 'sin' ? !p.factura_numero : !!p.factura_numero));
  const sinF = pedidos.filter((p) => !p.factura_numero);
  el.querySelector('#cont').innerHTML = `<div class="kpis">${tarjeta('Sin factura', sinF.length, pesos(sinF.reduce((a, p) => a + num(p.total), 0)), sinF.length ? 'mal' : 'bien')}
      ${tarjeta('Facturados', pedidos.length - sinF.length, pesos(pedidos.filter((p) => p.factura_numero).reduce((a, p) => a + num(p.total), 0)))}</div>
    ${lista.length ? `<div class="tabla-wrap"><table><thead><tr><th>Pedido</th><th>Cliente</th><th>Estado</th><th class="n">Total</th><th>N° factura</th><th>Fecha</th></tr></thead><tbody>
    ${lista.map((p) => `<tr><td><b>${esc(p.numero)}</b></td><td>${esc(p.clientes?.nombre)}</td><td>${chip(p.estado)}</td><td class="n">${pesos(p.total)}</td>
      <td><input value="${esc(p.factura_numero || '')}" data-fact="${p.id}" placeholder="00001-00000001"></td>
      <td><input type="date" value="${esc(p.factura_fecha || '')}" data-ffecha="${p.id}"></td></tr>`).join('')}</tbody></table></div>`
    : '<div class="caja vacio">No hay pedidos para mostrar.</div>'}`;
  el.querySelectorAll('[data-fact],[data-ffecha]').forEach((i) => { i.onchange = async () => {
    const id = i.dataset.fact || i.dataset.ffecha;
    const cambios = i.dataset.fact ? { factura_numero: i.value.trim() || null } : { factura_fecha: i.value || null };
    if (i.dataset.fact && i.value.trim()) {
      const f = el.querySelector(`[data-ffecha="${id}"]`);
      if (!f.value) { f.value = new Date().toISOString().slice(0, 10); cambios.factura_fecha = f.value; }
    }
    const { error } = await sb.from('pedidos').update(cambios).eq('id', id);
    aviso(error ? error.message : 'Factura guardada', error ? 'mal' : 'ok'); }; });
  el.querySelector('#b-excel').onclick = () => descargarExcel(`FL-${codigo}-facturacion.xlsx`, [{ nombre: 'Ventas', filas: pedidos.map((p) => ({
    Pedido: p.numero, Fecha: fechaLarga(new Date(p.creado)), Cliente: p.clientes?.nombre, Telefono: p.clientes?.telefono, Email: p.clientes?.email,
    Total: num(p.total), Cobrado: num(p.cobrado), Factura: p.factura_numero || '', FechaFactura: p.factura_fecha || '' })) }]);
}
