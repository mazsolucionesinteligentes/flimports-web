// Historial: todas las tandas con sus números; tocar una lleva a su resumen.
import { sb, esc, pesos, ciclosConPedidos, cicloDeCodigo, nombreCiclo, numerosCiclo, ciclo, tarjeta } from '../comun.js';

export async function render(el) {
  const [{ data: pedidos }, { data: gastos }] = await Promise.all([
    sb.from('pedidos').select('ciclo,estado,total,cobrado,envio,pedido_items(costo,cantidad,precio),pagos(comision)'), sb.from('gastos').select('ciclo,monto')]);
  const codigos = await ciclosConPedidos();
  const filas = codigos.map((c) => ({ c, n: numerosCiclo(pedidos.filter((p) => p.ciclo === c), gastos.filter((g) => g.ciclo === c)) }));
  const tot = numerosCiclo(pedidos, gastos);
  el.innerHTML = `<div class="cab-vista"><h1>Historial de tandas</h1></div>
    <div class="kpis">${tarjeta('Tandas', codigos.length)}${tarjeta('Ventas totales', pesos(tot.ventas))}${tarjeta('Ganancia total', pesos(tot.ganancia), '', 'oro')}
      ${tarjeta('Promedio por tanda', pesos(tot.ventas / Math.max(1, filas.filter((f) => f.n.confirmados).length)), 'en ventas')}</div>
    <div class="tabla-wrap"><table><thead><tr><th>Tanda</th><th class="n">Pedidos pagos</th><th class="n">Unidades</th><th class="n">Ventas</th><th class="n">Costo</th><th class="n">Gastos+com.</th><th class="n">Ganancia</th><th class="n">Falta cobrar</th></tr></thead><tbody>
    ${filas.map(({ c, n }) => `<tr class="clic" data-c="${c}"><td><b>${esc(nombreCiclo(cicloDeCodigo(c)))}</b>${c === ciclo().codigo ? ' <span class="chip oro">abierta</span>' : ''}</td>
      <td class="n">${n.confirmados}</td><td class="n">${n.unidades}</td><td class="n">${pesos(n.ventas)}</td><td class="n">${pesos(n.costo)}</td>
      <td class="n">${pesos(n.gastos + n.comisiones)}</td><td class="n"><b>${pesos(n.ganancia)}</b></td><td class="n ${n.aCobrar ? 'error' : ''}">${pesos(n.aCobrar)}</td></tr>`).join('')}
    </tbody></table></div>`;
  el.querySelectorAll('tr[data-c]').forEach((tr) => { tr.onclick = () => { location.hash = `resumen?c=${tr.dataset.c}`; }; });
}
