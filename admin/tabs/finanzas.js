// Finanzas por ciclo: ventas, cobrado, costo, comisiones, gastos (alta/baja) y ganancia real.
import { sb, esc, pesos, num, selectorCiclo, cicloDeLaUrl, pedidosDelCiclo, numerosCiclo, aviso, tarjeta, confirmar } from '../comun.js';

let codigo;
export async function render(el) {
  codigo = cicloDeLaUrl();
  el.innerHTML = `<div class="cab-vista"><h1>Finanzas</h1><div id="sel"></div></div><div id="cont"><p class="cargando">Cargando…</p></div>`;
  selectorCiclo(el.querySelector('#sel'), codigo, (c) => { codigo = c; pintar(el.querySelector('#cont')); });
  await pintar(el.querySelector('#cont'));
}

async function pintar(cont) {
  const [pedidos, { data: gastos }] = await Promise.all([pedidosDelCiclo(codigo), sb.from('gastos').select('*').eq('ciclo', codigo).order('fecha')]);
  const n = numerosCiclo(pedidos, gastos);
  const margen = n.ventas ? Math.round((100 * n.ganancia) / n.ventas) : 0;
  const filas = [['Ventas confirmadas', n.ventas, ''], ['− Costo de la mercadería', -n.costo, n.sinCosto ? '⚠️ hay productos sin costo: la ganancia sale más alta de lo real' : ''],
    ['− Comisiones de cobro', -n.comisiones, ''], ['− Gastos del ciclo', -n.gastos, ''], ['= Ganancia', n.ganancia, `${margen}% de las ventas`]];
  cont.innerHTML = `<div class="kpis">${tarjeta('Ventas', pesos(n.ventas), `${n.confirmados} pedidos pagos`)}${tarjeta('Cobrado', pesos(n.cobrado), `falta ${pesos(n.aCobrar)}`)}
      ${tarjeta('Costo', pesos(n.costo))}${tarjeta('Comisiones + gastos', pesos(n.comisiones + n.gastos))}
      ${tarjeta('Ganancia real', pesos(n.ganancia), `${margen}% de margen`, n.ganancia >= 0 ? 'bien oro' : 'mal')}</div>
    <div class="dos-col"><div class="caja"><h2>Cuenta del ciclo</h2><table><tbody>${filas.map(([t, v, d]) => `<tr><td>${t}${d ? `<br><small class="muted">${d}</small>` : ''}</td><td class="n"><b>${pesos(v)}</b></td></tr>`).join('')}</tbody></table>
      <p class="muted">Los envíos cobrados (${pesos(n.envios)}) están dentro de las ventas; si el envío te cuesta, cargalo como gasto.</p></div>
    <div class="caja"><h2>Gastos</h2>${gastos.length ? `<div class="tabla-wrap"><table><thead><tr><th>Fecha</th><th>Concepto</th><th class="n">Monto</th><th></th></tr></thead><tbody>
      ${gastos.map((g) => `<tr><td>${esc(g.fecha)}</td><td>${esc(g.concepto)}</td><td class="n">${pesos(g.monto)}</td><td><button class="link rojo" data-borrar="${g.id}" type="button">Borrar</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Sin gastos cargados.</p>'}
      <form id="f-gasto" style="margin-top:12px"><div class="dos-col" style="gap:8px"><label>Concepto<input name="concepto" required list="conceptos" placeholder="Ej: envío del proveedor"></label>
        <label>Monto<input name="monto" type="number" min="1" required></label></div>
        <datalist id="conceptos"><option>Envío del proveedor</option><option>Comisión Pix / cambio</option><option>Publicidad</option><option>Packaging</option><option>Envíos a clientes</option><option>Otros</option></datalist>
        <button class="btn oro" type="submit">Agregar gasto</button></form></div></div>`;
  cont.querySelector('#f-gasto').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const { error } = await sb.from('gastos').insert({ ciclo: codigo, concepto: f.concepto.value.trim(), monto: num(f.monto.value) });
    if (error) return aviso(error.message, 'mal');
    aviso('Gasto agregado'); pintar(cont);
  };
  cont.querySelectorAll('[data-borrar]').forEach((b) => { b.onclick = async () => {
    if (!(await confirmar('¿Borrar este gasto?', 'Borrar'))) return;
    const { error } = await sb.from('gastos').delete().eq('id', b.dataset.borrar);
    if (error) return aviso(error.message, 'mal');
    pintar(cont); }; });
}
