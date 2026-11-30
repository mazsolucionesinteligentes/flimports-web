// Ventana de detalle de un pedido: datos, ítems, pagos (registrar/borrar), estado, factura y WhatsApp.
import { sb, esc, pesos, num, chip, saldo, fechaHora, modal, aviso, confirmar, ocupado, botonesWa, ESTADOS, nombreCiclo,
  cicloDeCodigo, linkWa } from './comun.js';

async function traer(id) {
  const { data, error } = await sb.from('pedidos').select('*, clientes(*), pedido_items(*), pagos(*)').eq('id', id).single();
  if (error) throw error;
  return data;
}

/** Abre el pedido. `alCambiar()` se llama cuando se guardó algo (para refrescar la lista de atrás). */
export async function abrirPedido(id, alCambiar = () => {}) {
  let p = await traer(id);
  const d = modal(`Pedido ${p.numero}`, '<p class="cargando">Cargando…</p>');
  const cuerpo = d.querySelector('.modal-cuerpo');

  async function pintar() {
    const cl = p.clientes || {};
    const s = saldo(p);
    const sugerido = p.modo_pago === 'sena' && !num(p.cobrado) ? num(p.a_pagar_ahora) : s;
    cuerpo.innerHTML = `
      <div class="fila-botones" style="justify-content:space-between;margin-bottom:12px">
        <div>${chip(p.estado)} <span class="muted">${fechaHora(p.creado)} · ${esc(nombreCiclo(cicloDeCodigo(p.ciclo)))}</span></div>
        <label style="margin:0;min-width:230px">Estado<select id="estado">${Object.entries(ESTADOS).map(([k, [t]]) =>
          `<option value="${k}" ${k === p.estado ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      </div>
      <div class="dos-col">
        <div class="caja"><h3>Cliente</h3>
          <b>${esc(cl.nombre)}</b><br><a href="${linkWa(cl.telefono, `Hola ${esc((cl.nombre || '').split(' ')[0])}!`)}" target="_blank" rel="noopener">${esc(cl.telefono)}</a>
          ${cl.email ? `<br>${esc(cl.email)}` : ''}
          <p>${p.entrega === 'envio' ? `🚚 <b>Envío</b> · ${esc(p.direccion)}${cl.localidad ? ', ' + esc(cl.localidad) : ''}` : '🏬 <b>Retiro</b>'}</p>
          ${p.notas ? `<p class="muted">📝 ${esc(p.notas)}</p>` : ''}
        </div>
        <div class="caja"><h3>Plata</h3>
          <table><tbody>
            <tr><td>Productos</td><td class="n">${pesos(p.subtotal)}</td></tr>
            ${num(p.envio) ? `<tr><td>Envío</td><td class="n">${pesos(p.envio)}</td></tr>` : ''}
            <tr><td><b>Total</b></td><td class="n"><b>${pesos(p.total)}</b></td></tr>
            <tr><td>Eligió</td><td class="n">${p.modo_pago === 'sena' ? `Seña (${pesos(p.a_pagar_ahora)})` : 'Pago total'}</td></tr>
            <tr><td>Cobrado</td><td class="n">${pesos(p.cobrado)}</td></tr>
            <tr><td>Saldo</td><td class="n ${s ? 'error' : ''}">${pesos(s)}</td></tr>
          </tbody></table>
        </div>
      </div>
      <div class="caja"><h3>Productos</h3>
        <div class="tabla-wrap"><table><thead><tr><th>Producto</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Costo</th><th class="n">Llegaron</th></tr></thead><tbody>
        ${p.pedido_items.map((i) => `<tr><td>${esc(i.nombre)}</td><td class="n">${i.cantidad}</td><td class="n">${pesos(i.precio)}</td>
          <td class="n">${i.costo == null ? '<span class="muted">—</span>' : pesos(i.costo)}</td><td class="n">${i.recibidos}/${i.cantidad}${i.entregado ? ' ✅' : ''}</td></tr>`).join('')}
        </tbody></table></div></div>
      <div class="caja"><h3>Pagos</h3>
        ${p.pagos.length ? `<div class="tabla-wrap"><table><thead><tr><th>Fecha</th><th>Medio</th><th class="n">Monto</th><th class="n">Comisión</th><th>Nota</th><th></th></tr></thead><tbody>
          ${p.pagos.sort((a, b) => (a.fecha > b.fecha ? 1 : -1)).map((x) => `<tr><td>${fechaHora(x.fecha)}</td><td>${esc(x.medio)}</td><td class="n">${pesos(x.monto)}</td>
            <td class="n">${num(x.comision) ? pesos(x.comision) : '—'}</td><td>${esc(x.nota)}</td><td><button class="link rojo" data-borrar-pago="${x.id}" type="button">Borrar</button></td></tr>`).join('')}
          </tbody></table></div>` : '<p class="muted">Todavía no hay pagos registrados.</p>'}
        ${p.estado !== 'cancelado' && s > 0 ? `<form id="f-pago" class="fila-botones" style="margin-top:12px;align-items:flex-end">
          <label style="margin:0;flex:1;min-width:120px">Monto<input name="monto" type="number" min="1" step="1" value="${Math.round(sugerido)}"></label>
          <label style="margin:0;flex:1;min-width:120px">Medio<select name="medio"><option>transferencia</option><option>efectivo</option><option>mercado pago</option><option>otro</option></select></label>
          <label style="margin:0;flex:1;min-width:110px">Comisión<input name="comision" type="number" min="0" step="1" value="0"></label>
          <label style="margin:0;flex:2;min-width:140px">Nota<input name="nota" placeholder="Opcional"></label>
          <button class="btn oro" type="submit">Registrar pago</button></form>` : ''}
      </div>
      <div class="caja"><h3>Factura</h3>
        <form id="f-fact" class="fila-botones" style="align-items:flex-end">
          <label style="margin:0;flex:2;min-width:160px">Número de factura<input name="numero" value="${esc(p.factura_numero || '')}" placeholder="Ej: 00003-00000125"></label>
          <label style="margin:0;flex:1;min-width:140px">Fecha<input name="fecha" type="date" value="${esc(p.factura_fecha || '')}"></label>
          <button class="btn gris" type="submit">Guardar factura</button></form></div>
      <div class="caja"><h3>Avisar por WhatsApp</h3><div class="fila-botones">${await botonesWa(p)}</div>
        <p class="muted">Se abre WhatsApp con el mensaje armado; lo revisás y lo mandás.</p></div>
      <div class="fila-botones" style="justify-content:space-between">
        <button class="btn rojo" id="b-borrar" type="button">Borrar pedido</button>
      </div>`;

    cuerpo.querySelector('#estado').onchange = async (e) => {
      const { error } = await sb.from('pedidos').update({ estado: e.target.value, actualizado: new Date().toISOString() }).eq('id', p.id);
      if (error) return aviso(error.message, 'mal');
      aviso('Estado actualizado');
      await recargar();
    };
    cuerpo.querySelector('#f-pago')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      if (!(num(f.monto.value) > 0)) return aviso('Poné el monto', 'mal');
      await ocupado(f.querySelector('button'), async () => {
        const { error } = await sb.from('pagos').insert({ pedido_id: p.id, monto: num(f.monto.value), medio: f.medio.value,
          comision: num(f.comision.value), nota: f.nota.value.trim() });
        if (error) throw error;
      });
      aviso('Pago registrado');
      await recargar();
    });
    cuerpo.querySelectorAll('[data-borrar-pago]').forEach((b) => {
      b.onclick = async () => {
        if (!(await confirmar('¿Borrar este pago? Se recalcula lo cobrado.', 'Borrar pago'))) return;
        const { error } = await sb.from('pagos').delete().eq('id', b.dataset.borrarPago);
        if (error) return aviso(error.message, 'mal');
        aviso('Pago borrado');
        await recargar();
      };
    });
    cuerpo.querySelector('#f-fact').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      await ocupado(f.querySelector('button'), async () => {
        const { error } = await sb.from('pedidos').update({ factura_numero: f.numero.value.trim() || null,
          factura_fecha: f.fecha.value || null }).eq('id', p.id);
        if (error) throw error;
      });
      aviso('Factura guardada');
      await recargar();
    });
    cuerpo.querySelector('#b-borrar').onclick = async () => {
      if (!(await confirmar(`¿Borrar el pedido ${esc(p.numero)} con sus pagos? No se puede deshacer. Si solo no lo van a pagar, mejor cambiá el estado a "Cancelado".`, 'Borrar pedido'))) return;
      const { error } = await sb.from('pedidos').delete().eq('id', p.id);
      if (error) return aviso(error.message, 'mal');
      aviso('Pedido borrado');
      d.close();
      alCambiar();
    };
  }

  async function recargar() { p = await traer(id); await pintar(); alCambiar(); }
  await pintar();
}
