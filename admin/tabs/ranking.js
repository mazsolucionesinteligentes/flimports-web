// Más vendidos: productos, marcas y categorías por unidades y por plata, en un período.
import { sb, esc, pesos, num, CONFIRMADOS, ciclo, cicloVecino, tarjeta } from '../comun.js';

export async function render(el) {
  el.innerHTML = `<div class="cab-vista"><h1>Más vendidos</h1>
    <select id="periodo" style="width:auto"><option value="1">Tanda actual</option><option value="3">Último mes (3 tandas)</option><option value="9">Últimos 3 meses</option><option value="36">Último año</option><option value="0">Todo</option></select></div>
    <div id="cont"><p class="cargando">Cargando…</p></div>`;
  const [{ data: items }, { data: prods }, { data: cats }] = await Promise.all([
    sb.from('pedido_items').select('producto_id,nombre,cantidad,precio,costo,pedidos!inner(ciclo,estado)'),
    sb.from('productos').select('id,marca,categoria_id'), sb.from('categorias').select('id,nombre,padre_id')]);
  const pintar = () => {
    const n = Number(el.querySelector('#periodo').value);
    const desde = n ? cicloVecino(ciclo().codigo, -(n - 1)).codigo : '0000';
    const vale = items.filter((i) => CONFIRMADOS.includes(i.pedidos.estado) && i.pedidos.ciclo >= desde);
    const sumar = (clave) => {
      const m = new Map();
      vale.forEach((i) => { const k = clave(i); if (!k) return; const x = m.get(k) || { k, u: 0, plata: 0, gan: 0 };
        x.u += i.cantidad; x.plata += num(i.precio) * i.cantidad; x.gan += i.costo == null ? 0 : (num(i.precio) - num(i.costo)) * i.cantidad; m.set(k, x); });
      return [...m.values()].sort((a, b) => b.u - a.u || b.plata - a.plata);
    };
    const prod = (i) => prods.find((p) => p.id === i.producto_id);
    const catRaiz = (id) => { let c = cats.find((x) => x.id === id); while (c && c.padre_id) c = cats.find((x) => x.id === c.padre_id); return c?.nombre; };
    const porProd = sumar((i) => i.nombre), porMarca = sumar((i) => prod(i)?.marca || 'Sin marca'), porCat = sumar((i) => catRaiz(prod(i)?.categoria_id) || 'Sin categoría');
    const barras = (lista, max = 10) => { const top = lista[0]?.u || 1;
      return lista.length ? `<div class="barras">${lista.slice(0, max).map((x) => `<div><b title="${esc(x.k)}">${esc(x.k)}</b><span class="barra-prog"><i style="width:${Math.round(100 * x.u / top)}%"></i></span><span>${x.u} u · ${pesos(x.plata)}</span></div>`).join('')}</div>` : '<p class="muted">Sin ventas en este período.</p>'; };
    el.querySelector('#cont').innerHTML = `<div class="kpis">${tarjeta('Unidades vendidas', vale.reduce((a, i) => a + i.cantidad, 0))}${tarjeta('Ventas', pesos(vale.reduce((a, i) => a + num(i.precio) * i.cantidad, 0)))}
      ${tarjeta('Productos distintos', porProd.length)}</div>
      <div class="caja"><h2>Productos</h2>${barras(porProd, 15)}</div>
      <div class="dos-col"><div class="caja"><h2>Marcas</h2>${barras(porMarca)}</div><div class="caja"><h2>Categorías</h2>${barras(porCat)}</div></div>`;
  };
  el.querySelector('#periodo').onchange = pintar;
  pintar();
}
