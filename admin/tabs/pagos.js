// Pagos: pedidos que deben plata (para registrar pagos rápido) y lista de pagos cobrados del ciclo.
import { sb, esc, pesos, num, chip, saldo, fechaHora, selectorCiclo, cicloDeLaUrl, pedidosDelCiclo, tarjeta, aviso, linkWa, mensajes } from '../comun.js';
import { abrirPedido } from '../pedido.js';

let codigo;
export async function render(el) {
  codigo = cicloDeLaUrl();
  el.innerHTML = `<div class="cab-vista"><h1>Pagos</h1><div id="sel"></div></div><div id="cont"><p class="cargando">Cargando…</p></div>`;
  selectorCiclo(el.querySelector('#sel'), codigo, (c) => { codigo = c; pintar(el.querySelector('#cont')); });
  el.addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-id]');
    if (tr && !e.target.closest('a,button,input')) abrirPedido(Number(tr.dataset.id), () => pintar(el.querySelector('#cont')));
  });
  await pintar(el.querySelector('#cont'));
}

async function pintar(cont) {
  const pedidos = (await pedidosDelCiclo(codigo)).filter((p) => p.estado !== 'cancelado');
  const deben = pedidos.filter((p) => saldo(p) > 0);
  const pagos = pedidos.flatMap((p) => (p.pagos || []).map((x) => ({ ...x, pedido: p }))).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  const cobrado = pagos.reduce((a, x) => a + num(x.monto), 0);
  const comis = pagos.reduce((a, x) => a + num(x.comision), 0);
  const porMedio = {};
  pagos.forEach((x) => { porMedio[x.medio] = (porMedio[x.medio] || 0) + num(x.monto); });
  const filasDeben = await Promise.all(deben.map(async (p) => {
    const m = await mensajes(p);
    const sugerido = p.modo_pago === 'sena' && !num(p.cobrado) ? num(p.a_pagar_ahora) : saldo(p);
    return `<tr class="clic" data-id="${p.id}"><td><b>${esc(p.numero)}</b></td><td>${esc(p.clientes?.nombre)}</td><td>${chip(p.estado)}</td>
      <td class="n">${pesos(p.total)}</td><td class="n">${pesos(p.cobrado)}</td><td class="n error">${pesos(saldo(p))}</td>
      <td><div class="fila-botones"><input type="number" value="${Math.round(sugerido)}" min="1" style="width:120px" data-monto="${p.id}" aria-label="Monto">
        <button class="btn oro chico-btn" data-cobrar="${p.id}" type="button">Cobrado</button>
        <a class="btn wa chico-btn" href="${linkWa(p.clientes?.telefono, m.pago[1])}" target="_blank" rel="noopener">Recordar</a></div></td></tr>`;
  }));
  cont.innerHTML = `
    <div class="kpis">${tarjeta('Cobrado', pesos(cobrado), `${pagos.length} pago(s)`)}${tarjeta('Falta cobrar', pesos(deben.reduce((a, p) => a + saldo(p), 0)), `${deben.length} pedido(s)`, deben.length ? 'mal' : 'bien')}
      ${tarjeta('Comisiones', pesos(comis))}${Object.entries(porMedio).map(([m, v]) => tarjeta(m, pesos(v))).join('')}</div>
    <div class="caja"><h2>Pedidos con saldo</h2><p class="muted">Poné el monto que entró y tocá <b>Cobrado</b> (transferencia). Para otro medio o comisión, abrí el pedido.</p>
      ${deben.length ? `<div class="tabla-wrap"><table><thead><tr><th>Pedido</th><th>Cliente</th><th>Estado</th><th class="n">Total</th><th class="n">Cobrado</th><th class="n">Saldo</th><th>Registrar</th></tr></thead><tbody>${filasDeben.join('')}</tbody></table></div>` : '<p class="muted">Nadie debe plata en esta tanda. 🎉</p>'}</div>
    <div class="caja"><h2>Pagos registrados</h2>${pagos.length ? `<div class="tabla-wrap"><table><thead><tr><th>Fecha</th><th>Pedido</th><th>Cliente</th><th>Medio</th><th class="n">Monto</th><th class="n">Comisión</th></tr></thead><tbody>
      ${pagos.map((x) => `<tr class="clic" data-id="${x.pedido.id}"><td>${fechaHora(x.fecha)}</td><td>${esc(x.pedido.numero)}</td><td>${esc(x.pedido.clientes?.nombre)}</td><td>${esc(x.medio)}</td>
        <td class="n">${pesos(x.monto)}</td><td class="n">${num(x.comision) ? pesos(x.comision) : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Sin pagos todavía.</p>'}</div>`;
  cont.querySelectorAll('[data-cobrar]').forEach((b) => {
    b.onclick = async () => {
      const id = Number(b.dataset.cobrar);
      const monto = num(cont.querySelector(`[data-monto="${id}"]`).value);
      if (!(monto > 0)) return aviso('Poné el monto', 'mal');
      b.disabled = true;
      const { error } = await sb.from('pagos').insert({ pedido_id: id, monto, medio: 'transferencia' });
      if (error) { b.disabled = false; return aviso(error.message, 'mal'); }
      aviso('Pago registrado');
      pintar(cont);
    };
  });
}
