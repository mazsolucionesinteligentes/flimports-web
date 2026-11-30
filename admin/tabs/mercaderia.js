// Mercadería y entregas: tildar lo que llegó (por producto), pasar pedidos completos a "listo", avisar y entregar.
import { sb, esc, pesos, num, chip, saldo, selectorCiclo, cicloDeLaUrl, pedidosDelCiclo, aviso, confirmar, ocupado, tarjeta,
  linkWa, mensajes, fechaCorta } from '../comun.js';
import { abrirPedido } from '../pedido.js';

let codigo;
export async function render(el) {
  codigo = cicloDeLaUrl();
  el.innerHTML = `<div class="cab-vista"><h1>Mercadería y entregas</h1><div id="sel"></div></div><div id="cont"><p class="cargando">Cargando…</p></div>`;
  selectorCiclo(el.querySelector('#sel'), codigo, (c) => { codigo = c; pintar(el.querySelector('#cont')); });
  await pintar(el.querySelector('#cont'));
}

async function pintar(cont) {
  const pedidos = await pedidosDelCiclo(codigo);
  const enCamino = pedidos.filter((p) => ['pedido_al_proveedor', 'listo', 'entregado'].includes(p.estado));
  // Productos agrupados: cuántos se pidieron y cuántos llegaron
  const prods = new Map();
  enCamino.forEach((p) => p.pedido_items.forEach((i) => {
    const k = i.producto_id ?? i.nombre;
    const x = prods.get(k) || { nombre: i.nombre, pedidos: 0, llegaron: 0, items: [] };
    x.pedidos += i.cantidad; x.llegaron += i.recibidos; x.items.push(i);
    prods.set(k, x);
  }));
  const lista = [...prods.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const completos = enCamino.filter((p) => p.estado === 'pedido_al_proveedor' && p.pedido_items.every((i) => i.recibidos >= i.cantidad));
  const listos = enCamino.filter((p) => p.estado === 'listo');
  const entregados = enCamino.filter((p) => p.estado === 'entregado');
  const totU = lista.reduce((a, x) => a + x.pedidos, 0), llegU = lista.reduce((a, x) => a + Math.min(x.llegaron, x.pedidos), 0);

  const filasListos = await Promise.all(listos.map(async (p) => {
    const m = await mensajes(p);
    return `<tr class="clic" data-id="${p.id}"><td><b>${esc(p.numero)}</b></td><td>${esc(p.clientes?.nombre)}</td><td>${p.entrega === 'envio' ? '🚚 ' + esc(p.direccion) : '🏬 Retiro'}</td>
      <td class="n ${saldo(p) ? 'error' : ''}">${pesos(saldo(p))}</td>
      <td><div class="fila-botones"><a class="btn wa chico-btn" href="${linkWa(p.clientes?.telefono, m.llego[1])}" target="_blank" rel="noopener">Avisar que llegó</a>
      <button class="btn oro chico-btn" data-entregar="${p.id}" type="button">Entregado</button></div></td></tr>`;
  }));

  cont.innerHTML = `
    <div class="kpis">${tarjeta('Unidades que llegaron', `${llegU} / ${totU}`, totU ? `<span class="barra-prog" style="display:block;margin-top:6px"><i style="width:${Math.round(100 * llegU / totU)}%"></i></span>` : '')}
      ${tarjeta('Listos para entregar', listos.length, '', listos.length ? 'oro' : '')}${tarjeta('Entregados', entregados.length, '', 'bien')}
      ${tarjeta('Saldo a cobrar en entregas', pesos(listos.reduce((a, p) => a + saldo(p), 0)))}</div>
    <div class="caja"><h2>1 · ¿Qué llegó?</h2>
      ${lista.length ? `<p class="muted">Tildá cada producto cuando llega (o poné cuántos llegaron si vino incompleto).</p>
      <div class="fila-botones" style="margin-bottom:10px"><button class="btn gris" id="b-todo" type="button">Llegó todo</button>
        <label style="margin:0;flex-direction:row;align-items:center;gap:8px">Fecha de llegada <input type="date" id="llegada" style="width:auto"></label></div>
      <div class="tabla-wrap"><table><thead><tr><th>Producto</th><th class="n">Pedidos</th><th class="n">Llegaron</th><th>Listo</th></tr></thead><tbody>
      ${lista.map((x, k) => `<tr><td>${esc(x.nombre)}</td><td class="n">${x.pedidos}</td><td class="n"><input type="number" min="0" max="${x.pedidos}" value="${Math.min(x.llegaron, x.pedidos)}" data-cant="${k}" style="width:80px"></td>
        <td><input type="checkbox" data-llego="${k}" ${x.llegaron >= x.pedidos ? 'checked' : ''} style="width:22px;height:22px" aria-label="Llegó"></td></tr>`).join('')}
      </tbody></table></div>` : `<p class="muted">Todavía no hay pedidos marcados como "Pedido al proveedor" en esta tanda. Hacelo en <a href="#proveedores?c=${codigo}">Lista al proveedor</a>.</p>`}</div>
    <div class="caja"><h2>2 · Pedidos completos</h2>
      ${completos.length ? `<p>${completos.length} pedido(s) tienen todo lo que encargaron. Pasalos a <b>listo para entregar</b>:</p>
        <p>${completos.map((p) => `${esc(p.numero)} (${esc(p.clientes?.nombre)})`).join(' · ')}</p>
        <button class="btn oro" id="b-listos" type="button">Marcar ${completos.length} como listos</button>`
      : `<p class="muted">${enCamino.some((p) => p.estado === 'pedido_al_proveedor') ? 'Ningún pedido está completo todavía.' : 'No hay pedidos esperando mercadería.'}</p>`}</div>
    <div class="caja"><h2>3 · Para entregar</h2>${listos.length ? `<div class="tabla-wrap"><table><thead><tr><th>Pedido</th><th>Cliente</th><th>Entrega</th><th class="n">Saldo</th><th></th></tr></thead><tbody>${filasListos.join('')}</tbody></table></div>` : '<p class="muted">Nada para entregar ahora.</p>'}</div>
    <div class="caja"><h2>Entregados</h2>${entregados.length ? entregados.map((p) => `${esc(p.numero)} · ${esc(p.clientes?.nombre)}`).join('<br>') : '<p class="muted">Ninguno todavía.</p>'}</div>`;

  const guardarCant = async (x, cant) => {
    let resto = cant;                                  // reparte lo que llegó entre los pedidos, en orden
    for (const i of x.items.sort((a, b) => a.id - b.id)) {
      const r = Math.min(i.cantidad, resto);
      resto -= r;
      if (r !== i.recibidos) {
        const { error } = await sb.from('pedido_items').update({ recibidos: r }).eq('id', i.id);
        if (error) throw error;
      }
    }
  };
  cont.querySelectorAll('[data-llego]').forEach((ch) => { ch.onchange = async () => {
    const x = lista[ch.dataset.llego];
    await guardarCant(x, ch.checked ? x.pedidos : 0);
    aviso('Guardado'); pintar(cont); }; });
  cont.querySelectorAll('[data-cant]').forEach((inp) => { inp.onchange = async () => {
    const x = lista[inp.dataset.cant];
    await guardarCant(x, Math.max(0, Math.min(x.pedidos, num(inp.value))));
    aviso('Guardado'); pintar(cont); }; });
  cont.querySelector('#b-todo')?.addEventListener('click', async (e) => {
    await ocupado(e.target, async () => {
      for (const x of lista) await guardarCant(x, x.pedidos);
      await sb.from('ciclos').upsert({ codigo, llegada_real: cont.querySelector('#llegada').value || new Date().toISOString().slice(0, 10) });
    });
    aviso('Todo marcado como recibido'); pintar(cont);
  });
  cont.querySelector('#llegada')?.addEventListener('change', async (e) => {
    if (!e.target.value) return;
    const { error } = await sb.from('ciclos').upsert({ codigo, llegada_real: e.target.value });
    aviso(error ? error.message : 'Fecha de llegada guardada', error ? 'mal' : 'ok');
  });
  cont.querySelector('#b-listos')?.addEventListener('click', async (e) => {
    await ocupado(e.target, async () => {
      const { error } = await sb.from('pedidos').update({ estado: 'listo', actualizado: new Date().toISOString() }).in('id', completos.map((p) => p.id));
      if (error) throw error;
    });
    aviso('Pedidos listos para entregar'); pintar(cont);
  });
  cont.querySelectorAll('[data-entregar]').forEach((b) => { b.onclick = async () => {
    const p = listos.find((x) => x.id === Number(b.dataset.entregar));
    if (saldo(p) > 0 && !(await confirmar(`${esc(p.numero)} todavía debe ${pesos(saldo(p))}. ¿Lo marcás entregado igual? (Registrá el pago en el pedido.)`, 'Entregado igual'))) return;
    const { error } = await sb.from('pedidos').update({ estado: 'entregado', actualizado: new Date().toISOString() }).eq('id', p.id);
    if (error) return aviso(error.message, 'mal');
    await sb.from('pedido_items').update({ entregado: true }).eq('pedido_id', p.id);
    aviso('Entregado ✅'); pintar(cont); }; });
  if (!cont.dataset.clic) {                           // una sola vez por contenedor
    cont.dataset.clic = '1';
    cont.addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-id]');
      if (tr && !e.target.closest('a,button,input')) abrirPedido(Number(tr.dataset.id), () => pintar(cont));
    });
  }
}
