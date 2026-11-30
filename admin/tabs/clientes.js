// Clientes: buscador, cantidad de pedidos, total gastado, último pedido; detalle con historial.
import { sb, esc, pesos, num, chip, fechaHora, modal, linkWa, sinTildes, CONFIRMADOS, tarjeta } from '../comun.js';
import { abrirPedido } from '../pedido.js';

export async function render(el) {
  const [{ data: clientes }, { data: pedidos }] = await Promise.all([
    sb.from('clientes').select('*').order('creado', { ascending: false }),
    sb.from('pedidos').select('id,numero,ciclo,cliente_id,total,estado,creado'),
  ]);
  const stats = new Map();
  pedidos.forEach((p) => {
    const s = stats.get(p.cliente_id) || { n: 0, gastado: 0, ultimo: null, pedidos: [] };
    s.pedidos.push(p);
    if (CONFIRMADOS.includes(p.estado)) { s.n += 1; s.gastado += num(p.total); }
    if (!s.ultimo || p.creado > s.ultimo) s.ultimo = p.creado;
    stats.set(p.cliente_id, s);
  });
  const recurrentes = clientes.filter((c) => (stats.get(c.id)?.n || 0) > 1).length;
  el.innerHTML = `<div class="cab-vista"><h1>Clientes</h1></div>
    <div class="kpis">${tarjeta('Clientes', clientes.length)}${tarjeta('Compraron más de una vez', recurrentes)}
      ${tarjeta('Gasto promedio', pesos(clientes.length ? [...stats.values()].reduce((a, s) => a + s.gastado, 0) / Math.max(1, [...stats.values()].filter((s) => s.n).length) : 0), 'por cliente que pagó')}</div>
    <div class="filtros-barra"><input type="search" id="q" placeholder="Buscar por nombre, teléfono, email o localidad…">
      <select id="orden"><option value="nuevo">Más nuevos</option><option value="gastado">Más gastaron</option><option value="pedidos">Más pedidos</option><option value="nombre">Nombre</option></select></div>
    <div id="lista"></div>`;
  const pintar = () => {
    const q = sinTildes(el.querySelector('#q').value);
    const o = el.querySelector('#orden').value;
    const st = (c) => stats.get(c.id) || { n: 0, gastado: 0, ultimo: null, pedidos: [] };
    const lista = clientes.filter((c) => !q || sinTildes(`${c.nombre} ${c.telefono} ${c.email} ${c.localidad}`).includes(q))
      .sort({ gastado: (a, b) => st(b).gastado - st(a).gastado, pedidos: (a, b) => st(b).n - st(a).n,
        nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'), nuevo: () => 0 }[o]);
    el.querySelector('#lista').innerHTML = lista.length ? `<div class="tabla-wrap"><table><thead><tr><th>Nombre</th><th>Teléfono</th><th>Localidad</th><th class="n">Pedidos pagos</th><th class="n">Gastó</th><th>Último pedido</th></tr></thead><tbody>
      ${lista.map((c) => `<tr class="clic" data-cli="${c.id}"><td><b>${esc(c.nombre)}</b></td><td>${esc(c.telefono)}</td><td>${esc(c.localidad)}</td>
        <td class="n">${st(c).n}</td><td class="n">${pesos(st(c).gastado)}</td><td>${st(c).ultimo ? fechaHora(st(c).ultimo) : '—'}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="caja vacio">Sin clientes todavía.</div>';
  };
  el.querySelector('#q').oninput = pintar;
  el.querySelector('#orden').onchange = pintar;
  el.addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-cli]');
    if (!tr) return;
    const c = clientes.find((x) => x.id === Number(tr.dataset.cli));
    const s = stats.get(c.id) || { pedidos: [] };
    const d = modal(c.nombre, `<div class="dos-col"><div class="caja"><h3>Contacto</h3><p>📱 <a href="${linkWa(c.telefono, `Hola ${esc(c.nombre.split(' ')[0])}!`)}" target="_blank" rel="noopener">${esc(c.telefono)}</a>
      ${c.email ? `<br>✉️ ${esc(c.email)}` : ''}${c.direccion ? `<br>📍 ${esc(c.direccion)}${c.localidad ? ', ' + esc(c.localidad) : ''}` : ''}</p><p class="muted">Cliente desde ${fechaHora(c.creado)}</p></div>
      <div class="caja"><h3>Compras</h3><p>${s.n || 0} pedido(s) pagos · ${pesos(s.gastado || 0)}</p></div></div>
      <div class="caja"><h3>Pedidos</h3><div class="tabla-wrap"><table><thead><tr><th>Pedido</th><th>Fecha</th><th class="n">Total</th><th>Estado</th></tr></thead><tbody>
      ${s.pedidos.sort((a, b) => (a.creado < b.creado ? 1 : -1)).map((p) => `<tr class="clic" data-ped="${p.id}"><td>${esc(p.numero)}</td><td>${fechaHora(p.creado)}</td><td class="n">${pesos(p.total)}</td><td>${chip(p.estado)}</td></tr>`).join('')}
      </tbody></table></div></div>`);
    d.querySelectorAll('[data-ped]').forEach((r) => { r.onclick = () => { d.close(); abrirPedido(Number(r.dataset.ped)); }; });
  });
  pintar();
}
