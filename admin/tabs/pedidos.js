// Pedidos: lista filtrable por ciclo, estado y texto; cambio de estado en la tabla; detalle al tocar.
import { sb, esc, pesos, chip, saldo, fechaHora, selectorCiclo, cicloDeLaUrl, pedidosDelCiclo, ESTADOS, aviso, sinTildes,
  confirmar, CONFIRMADOS } from '../comun.js';
import { abrirPedido } from '../pedido.js';

let pedidos = [];
let codigo;
export async function render(el) {
  codigo = cicloDeLaUrl();
  el.innerHTML = `<div class="cab-vista"><h1>Pedidos</h1><div id="sel"></div></div>
    <div class="filtros-barra">
      <input type="search" id="q" placeholder="Buscar por número, cliente o teléfono…">
      <select id="estado"><option value="">Todos los estados</option><option value="confirmados">Con pago confirmado</option>
        ${Object.entries(ESTADOS).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}</select>
      <select id="masivo"><option value="">Cambiar estado de los seleccionados…</option>
        ${Object.entries(ESTADOS).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}</select>
    </div><div id="lista"><p class="cargando">Cargando…</p></div>`;
  const recargar = async () => { pedidos = await pedidosDelCiclo(codigo); pintar(el); };
  selectorCiclo(el.querySelector('#sel'), codigo, (c) => { codigo = c; recargar(); });
  el.querySelector('#q').oninput = () => pintar(el);
  el.querySelector('#estado').onchange = () => pintar(el);
  el.querySelector('#masivo').onchange = async (e) => {
    const estado = e.target.value;
    const ids = [...el.querySelectorAll('input[data-sel]:checked')].map((x) => Number(x.dataset.sel));
    e.target.value = '';
    if (!estado || !ids.length) return aviso('Tildá al menos un pedido', 'mal');
    if (!(await confirmar(`¿Pasar ${ids.length} pedido(s) a "${ESTADOS[estado][0]}"?`, 'Cambiar'))) return;
    const { error } = await sb.from('pedidos').update({ estado, actualizado: new Date().toISOString() }).in('id', ids);
    if (error) return aviso(error.message, 'mal');
    aviso('Estados actualizados');
    recargar();
  };
  el.addEventListener('change', async (e) => {
    if (e.target.dataset.cambiar) {
      const { error } = await sb.from('pedidos').update({ estado: e.target.value, actualizado: new Date().toISOString() }).eq('id', e.target.dataset.cambiar);
      if (error) return aviso(error.message, 'mal');
      aviso('Estado actualizado');
      recargar();
    }
    if (e.target.id === 'todos') el.querySelectorAll('input[data-sel]').forEach((x) => { x.checked = e.target.checked; });
  });
  el.addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-id]');
    if (!tr || e.target.closest('select,input,a,button')) return;
    abrirPedido(Number(tr.dataset.id), recargar);
  });
  await recargar();
}

function pintar(el) {
  const q = sinTildes(el.querySelector('#q').value);
  const est = el.querySelector('#estado').value;
  const lista = pedidos.filter((p) => (!est || (est === 'confirmados' ? CONFIRMADOS.includes(p.estado) : p.estado === est))
    && (!q || sinTildes(`${p.numero} ${p.clientes?.nombre} ${p.clientes?.telefono}`).includes(q)));
  el.querySelector('#lista').innerHTML = lista.length ? `<p class="muted">${lista.length} pedido(s) · total ${pesos(lista.reduce((a, p) => a + Number(p.total), 0))}</p>
    <div class="tabla-wrap"><table><thead><tr><th><input type="checkbox" id="todos" aria-label="Tildar todos"></th><th>Pedido</th><th>Fecha</th><th>Cliente</th><th>Entrega</th><th class="n">Unid.</th><th class="n">Total</th><th class="n">Saldo</th><th>Estado</th></tr></thead><tbody>
    ${lista.map((p) => `<tr class="clic" data-id="${p.id}"><td><input type="checkbox" data-sel="${p.id}" aria-label="Tildar"></td>
      <td><b>${esc(p.numero)}</b>${p.factura_numero ? ' 🧾' : ''}</td><td>${fechaHora(p.creado)}</td><td>${esc(p.clientes?.nombre)}</td>
      <td>${p.entrega === 'envio' ? '🚚 Envío' : '🏬 Retiro'}</td><td class="n">${p.pedido_items.reduce((a, i) => a + i.cantidad, 0)}</td>
      <td class="n">${pesos(p.total)}</td><td class="n ${saldo(p) && p.estado !== 'cancelado' ? 'error' : ''}">${pesos(saldo(p))}</td>
      <td><select data-cambiar="${p.id}" aria-label="Estado">${Object.entries(ESTADOS).map(([k, [t]]) => `<option value="${k}" ${k === p.estado ? 'selected' : ''}>${t}</option>`).join('')}</select></td></tr>`).join('')}
    </tbody></table></div>` : '<div class="caja vacio">No hay pedidos con esos filtros.</div>';
}
