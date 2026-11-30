// Lista al proveedor: solo pedidos con pago confirmado, productos repetidos sumados, una lista por proveedor.
// Copiar para WhatsApp, Excel, PDF; marcar "pedido al proveedor". Abajo: alta/edición de proveedores.
import { sb, esc, pesos, num, selectorCiclo, cicloDeLaUrl, pedidosDelCiclo, agruparPorProveedor, aviso, confirmar, ocupado,
  cicloDeCodigo, nombreCiclo, fechaCorta, descargarExcel, imprimir, linkWa, tarjeta, ciclo } from '../comun.js';

let codigo;
export async function render(el) {
  codigo = cicloDeLaUrl();
  el.innerHTML = `<div class="cab-vista"><h1>Lista al proveedor</h1><div id="sel"></div></div><div id="cont"><p class="cargando">Cargando…</p></div>
    <div class="caja"><h2>Proveedores</h2><div id="provs"></div></div>`;
  selectorCiclo(el.querySelector('#sel'), codigo, (c) => { codigo = c; pintar(el); });
  await pintar(el);
}

async function pintar(el) {
  const cont = el.querySelector('#cont');
  const [pedidos, { data: proveedores }, { data: cic }] = await Promise.all([pedidosDelCiclo(codigo),
    sb.from('proveedores').select('*').order('nombre'), sb.from('ciclos').select('*').eq('codigo', codigo).maybeSingle()]);
  const grupos = agruparPorProveedor(pedidos, proveedores);
  const pendientes = pedidos.filter((p) => p.estado === 'pendiente_pago');
  const paraMarcar = pedidos.filter((p) => ['sena_pagada', 'pagado'].includes(p.estado));
  const c = cicloDeCodigo(codigo);
  const abierto = codigo === ciclo().codigo;
  const texto = (g) => `Pedido FL Imports · tanda ${fechaCorta(c.inicio)} al ${fechaCorta(c.cierre)}\n\n`
    + g.items.map((i) => `${i.cantidad} x ${i.nombre}`).join('\n') + `\n\nTotal: ${g.items.reduce((a, i) => a + i.cantidad, 0)} unidades`;

  cont.innerHTML = `
    ${abierto ? `<div class="caja" style="border-color:#6b5a39">⏳ Esta tanda todavía está <b>abierta</b> (cierra el ${fechaCorta(c.cierre)} 23:59). La lista puede seguir creciendo.</div>` : ''}
    ${pendientes.length ? `<div class="caja">⚠️ <b>${pendientes.length}</b> pedido(s) no entran porque esperan el pago: <a href="#pagos?c=${codigo}">ver pagos</a>.</div>` : ''}
    <div class="kpis">${tarjeta('Proveedores', grupos.length)}${tarjeta('Unidades', grupos.reduce((a, g) => a + g.items.reduce((b, i) => b + i.cantidad, 0), 0))}
      ${tarjeta('Costo total', pesos(grupos.reduce((a, g) => a + g.items.reduce((b, i) => b + i.costo, 0), 0)), grupos.some((g) => g.items.some((i) => i.sinCosto)) ? '⚠️ hay productos sin costo' : '')}
      ${tarjeta('Pedido al proveedor', cic?.pedido_al_proveedor ? fechaCorta(new Date(cic.pedido_al_proveedor)) : 'todavía no', '', cic?.pedido_al_proveedor ? 'bien' : '')}</div>
    ${grupos.length ? grupos.map((g, k) => `<div class="prov"><div class="cab-vista"><h2>📦 ${esc(g.nombre)}</h2>
        <div class="fila-botones"><button class="btn gris" data-copiar="${k}" type="button">Copiar para WhatsApp</button>
        ${g.whatsapp ? `<a class="btn wa" href="${linkWa(g.whatsapp, texto(g))}" target="_blank" rel="noopener">Mandar por WhatsApp</a>` : ''}
        <button class="btn gris" data-excel="${k}" type="button">Excel</button><button class="btn gris" data-pdf="${k}" type="button">PDF</button></div></div>
      <div class="tabla-wrap"><table><thead><tr><th>Producto</th><th class="n">Cantidad</th><th class="n">Costo</th></tr></thead><tbody>
      ${g.items.map((i) => `<tr><td>${esc(i.nombre)}</td><td class="n"><b>${i.cantidad}</b></td><td class="n">${i.sinCosto ? '<span class="muted">sin costo</span>' : pesos(i.costo)}</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td class="n"><b>${g.items.reduce((a, i) => a + i.cantidad, 0)}</b></td><td class="n"><b>${pesos(g.items.reduce((a, i) => a + i.costo, 0))}</b></td></tr></tbody></table></div>
      <textarea readonly id="txt-${k}" style="margin-top:10px" rows="5">${esc(texto(g))}</textarea></div>`).join('')
      : '<div class="caja vacio">Todavía no hay pedidos con pago confirmado en esta tanda.</div>'}
    ${grupos.length ? `<div class="caja"><h2>¿Ya le hiciste el pedido al proveedor?</h2>
      <p class="muted">Pasa los ${paraMarcar.length} pedido(s) pagos a "Pedido al proveedor" (el cliente lo ve en el seguimiento) y guarda la fecha.</p>
      <div class="fila-botones"><button class="btn oro grande" id="b-marcar" type="button" ${paraMarcar.length ? '' : 'disabled'}>Marcar como pedido al proveedor</button>
      <button class="btn gris" id="b-excel-todo" type="button">Excel con todo (por proveedor y por cliente)</button></div></div>` : ''}`;

  cont.querySelectorAll('[data-copiar]').forEach((b) => { b.onclick = async () => { await navigator.clipboard.writeText(texto(grupos[b.dataset.copiar])); aviso('Lista copiada: pegala en WhatsApp'); }; });
  cont.querySelectorAll('[data-excel]').forEach((b) => { b.onclick = () => { const g = grupos[b.dataset.excel];
    descargarExcel(`FL-${codigo}-${g.nombre}.xlsx`, [{ nombre: g.nombre, filas: g.items.map((i) => ({ Producto: i.nombre, Cantidad: i.cantidad, Costo: i.sinCosto ? '' : i.costo })) }]); }; });
  cont.querySelectorAll('[data-pdf]').forEach((b) => { b.onclick = () => { const g = grupos[b.dataset.pdf];
    imprimir(`Pedido ${g.nombre} ${codigo}`, `<h1>FL Imports · Pedido a ${esc(g.nombre)}</h1><p class="chico">${esc(nombreCiclo(c))}</p>
      <table><thead><tr><th>Producto</th><th>Cantidad</th></tr></thead><tbody>${g.items.map((i) => `<tr><td>${esc(i.nombre)}</td><td class="n">${i.cantidad}</td></tr>`).join('')}
      <tr><th>Total</th><th class="n">${g.items.reduce((a, i) => a + i.cantidad, 0)}</th></tr></tbody></table>`); }; });
  cont.querySelector('#b-excel-todo')?.addEventListener('click', () => {
    const conf = pedidos.filter((p) => !['pendiente_pago', 'cancelado'].includes(p.estado));
    descargarExcel(`FL-${codigo}-pedido-completo.xlsx`, [
      ...grupos.map((g) => ({ nombre: g.nombre, filas: g.items.map((i) => ({ Producto: i.nombre, Cantidad: i.cantidad, Costo: i.sinCosto ? '' : i.costo })) })),
      { nombre: 'Por cliente', filas: conf.flatMap((p) => p.pedido_items.map((i) => ({ Pedido: p.numero, Cliente: p.clientes?.nombre, Telefono: p.clientes?.telefono,
        Producto: i.nombre, Cantidad: i.cantidad, Precio: num(i.precio), Entrega: p.entrega, Saldo: num(p.total) - num(p.cobrado) }))) },
    ]);
  });
  cont.querySelector('#b-marcar')?.addEventListener('click', async (e) => {
    if (!(await confirmar(`¿Marcar ${paraMarcar.length} pedido(s) como "Pedido al proveedor"?`, 'Sí, ya lo pedí'))) return;
    await ocupado(e.target, async () => {
      const { error } = await sb.from('pedidos').update({ estado: 'pedido_al_proveedor', actualizado: new Date().toISOString() }).in('id', paraMarcar.map((p) => p.id));
      if (error) throw error;
      const r = await sb.from('ciclos').upsert({ codigo, pedido_al_proveedor: new Date().toISOString() });
      if (r.error) throw r.error;
    });
    aviso('Listo: pedidos marcados');
    pintar(el);
  });

  // Alta / edición de proveedores
  const provs = el.querySelector('#provs');
  provs.innerHTML = `<div class="tabla-wrap"><table><thead><tr><th>Nombre</th><th>WhatsApp (con código de área)</th><th>Notas</th><th></th></tr></thead><tbody>
    ${proveedores.map((p) => `<tr><td><input value="${esc(p.nombre)}" data-campo="nombre" data-prov="${p.id}"></td><td><input value="${esc(p.whatsapp)}" data-campo="whatsapp" data-prov="${p.id}" placeholder="5491112345678"></td>
      <td><input value="${esc(p.notas)}" data-campo="notas" data-prov="${p.id}"></td><td><button class="link rojo" data-borrar-prov="${p.id}" type="button">Borrar</button></td></tr>`).join('')}
    </tbody></table></div><form id="f-prov" class="fila-botones" style="margin-top:10px"><input name="nombre" placeholder="Nuevo proveedor" style="max-width:300px" required><button class="btn gris" type="submit">Agregar proveedor</button></form>`;
  provs.querySelectorAll('[data-prov]').forEach((i) => { i.onchange = async () => {
    const { error } = await sb.from('proveedores').update({ [i.dataset.campo]: i.value.trim() }).eq('id', i.dataset.prov);
    aviso(error ? error.message : 'Guardado', error ? 'mal' : 'ok'); }; });
  provs.querySelectorAll('[data-borrar-prov]').forEach((b) => { b.onclick = async () => {
    if (!(await confirmar('¿Borrar este proveedor? Sus productos quedan "sin proveedor".', 'Borrar'))) return;
    const { error } = await sb.from('proveedores').delete().eq('id', b.dataset.borrarProv);
    if (error) return aviso(error.message, 'mal');
    pintar(el); }; });
  provs.querySelector('#f-prov').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.from('proveedores').insert({ nombre: e.target.nombre.value.trim() });
    if (error) return aviso(error.message, 'mal');
    aviso('Proveedor agregado');
    pintar(el);
  };
}
