// Resumen del ciclo: cuenta regresiva, números clave, pendientes de pago y próximos pasos.
import { sb, esc, pesos, chip, saldo, tarjeta, selectorCiclo, cicloDeLaUrl, cicloDeCodigo, ciclo, pedidosDelCiclo,
  numerosCiclo, config, llegada, fechaCorta, linkWa, mensajes, CONFIRMADOS } from '../comun.js';
import { abrirPedido } from '../pedido.js';
import { falta } from '../../js/ciclos.js';

let reloj;
export async function render(el) {
  el.innerHTML = `<div class="cab-vista"><h1>Resumen</h1><div id="sel"></div></div><div id="cont"><p class="cargando">Cargando…</p></div>`;
  selectorCiclo(el.querySelector('#sel'), cicloDeLaUrl(), (c) => pintar(el.querySelector('#cont'), c));
  await pintar(el.querySelector('#cont'), cicloDeLaUrl());
}

async function pintar(cont, codigo) {
  clearInterval(reloj);
  const cfg = await config();
  const c = cicloDeCodigo(codigo);
  const l = llegada(c, cfg.llegada_min, cfg.llegada_max);
  const [pedidos, { data: gastos }, { data: cic }] = await Promise.all([pedidosDelCiclo(codigo),
    sb.from('gastos').select('monto').eq('ciclo', codigo), sb.from('ciclos').select('*').eq('codigo', codigo).maybeSingle()]);
  const n = numerosCiclo(pedidos, gastos || []);
  const abierto = codigo === ciclo().codigo;
  const pendientes = pedidos.filter((p) => p.estado === 'pendiente_pago');
  const listos = pedidos.filter((p) => p.estado === 'listo');
  const paraPedir = pedidos.filter((p) => ['sena_pagada', 'pagado'].includes(p.estado));

  const pasos = [];
  if (abierto) pasos.push(`El pedido está <b>abierto</b>: cierra el <b>${fechaCorta(c.cierre)} a las 23:59</b> (faltan <span class="reloj" id="reloj"></span>).`);
  if (pendientes.length) pasos.push(`<b>${pendientes.length}</b> pedido(s) esperan el pago: recordales por WhatsApp (abajo).`);
  if (!abierto && paraPedir.length && !cic?.pedido_al_proveedor) pasos.push(`La tanda cerró: <a href="#proveedores?c=${codigo}">armá la lista para el proveedor</a>.`);
  if (paraPedir.length && abierto) pasos.push(`Ya hay <b>${paraPedir.length}</b> pedido(s) pagos para la lista al proveedor (<a href="#proveedores?c=${codigo}">ver lista</a>).`);
  if (pedidos.some((p) => p.estado === 'pedido_al_proveedor')) pasos.push(`Cuando llegue la mercadería, tildala en <a href="#mercaderia?c=${codigo}">Mercadería y entregas</a>.`);
  if (listos.length) pasos.push(`<b>${listos.length}</b> pedido(s) listos para entregar: avisales y marcalos entregados en <a href="#mercaderia?c=${codigo}">Entregas</a>.`);
  if (!pasos.length) pasos.push('Nada pendiente en este ciclo. 👌');

  cont.innerHTML = `
    <div class="caja" style="display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;align-items:center">
      <div>Tanda del <b>${fechaCorta(c.inicio)}</b> al <b>${fechaCorta(c.cierre)}</b> · llegada estimada <b>${fechaCorta(l.desde)} al ${fechaCorta(l.hasta)}</b>
      ${cic?.pedido_al_proveedor ? `<br><span class="muted">Pedido al proveedor el ${fechaCorta(new Date(cic.pedido_al_proveedor))}</span>` : ''}
      ${cic?.llegada_real ? `<span class="muted"> · llegó el ${fechaCorta(new Date(cic.llegada_real + 'T12:00:00-03:00'))}</span>` : ''}</div>
      <a class="btn oro" href="#proveedores?c=${codigo}">Lista al proveedor</a></div>
    <div class="kpis">
      ${tarjeta('Pedidos', n.pedidos, `${n.confirmados} con pago confirmado`)}
      ${tarjeta('Esperando pago', n.pendientes, n.pendientes ? 'recordales' : 'ninguno', n.pendientes ? 'mal' : '')}
      ${tarjeta('Ventas confirmadas', pesos(n.ventas), `${n.unidades} unidades`)}
      ${tarjeta('Cobrado', pesos(n.cobrado), `falta cobrar ${pesos(n.aCobrar)}`)}
      ${tarjeta('Costo proveedor', pesos(n.costo), n.sinCosto ? '⚠️ hay productos sin costo cargado' : '')}
      ${tarjeta('Comisiones + gastos', pesos(n.comisiones + n.gastos), `<a href="#finanzas?c=${codigo}">cargar gastos</a>`)}
      ${tarjeta('Ganancia estimada', pesos(n.ganancia), 'ventas − costo − comisiones − gastos', n.ganancia >= 0 ? 'bien oro' : 'mal')}
    </div>
    <div class="caja"><h2>Qué hacer ahora</h2><ul>${pasos.map((x) => `<li>${x}</li>`).join('')}</ul></div>
    <div class="caja"><h2>Esperando pago</h2>${pendientes.length ? `<div class="tabla-wrap"><table><thead><tr><th>Pedido</th><th>Cliente</th><th class="n">A pagar</th><th>WhatsApp</th></tr></thead><tbody>
      ${(await Promise.all(pendientes.map(async (p) => {
        const m = await mensajes(p);
        return `<tr class="clic" data-id="${p.id}"><td>${esc(p.numero)}</td><td>${esc(p.clientes?.nombre)}</td><td class="n">${pesos(p.modo_pago === 'sena' ? p.a_pagar_ahora : saldo(p))}</td>
        <td><a class="btn wa chico-btn" href="${linkWa(p.clientes?.telefono, m.pago[1])}" target="_blank" rel="noopener">Recordar pago</a></td></tr>`;
      }))).join('')}</tbody></table></div>` : '<p class="muted">No hay pedidos esperando pago.</p>'}</div>
    ${abierto ? `<div class="caja"><h2>Avisar que se acerca el cierre</h2>
      <p class="muted">Mensaje para tus estados de WhatsApp / historias de Instagram:</p>
      <textarea id="msj-cierre" rows="3">⏰ ¡Últimos días para encargar en FL Imports! El pedido cierra el ${fechaCorta(c.cierre)} a las 23:59 y llega aprox. ${fechaCorta(l.desde)} al ${fechaCorta(l.hasta)}. Mirá el catálogo 👉 ${new URL('../', location.href).href}</textarea>
      <div class="fila-botones" style="margin-top:8px"><button class="btn gris" id="b-copiar-cierre" type="button">Copiar mensaje</button></div></div>` : ''}
    <div class="caja"><h2>Últimos pedidos</h2>${pedidos.length ? `<div class="tabla-wrap"><table><thead><tr><th>Pedido</th><th>Cliente</th><th class="n">Total</th><th>Estado</th></tr></thead><tbody>
      ${pedidos.slice(0, 8).map((p) => `<tr class="clic" data-id="${p.id}"><td>${esc(p.numero)}</td><td>${esc(p.clientes?.nombre)}</td><td class="n">${pesos(p.total)}</td><td>${chip(p.estado)}</td></tr>`).join('')}
      </tbody></table></div><p><a href="#pedidos?c=${codigo}">Ver todos los pedidos →</a></p>` : '<p class="muted">Todavía no hay pedidos en esta tanda.</p>'}</div>`;

  cont.querySelectorAll('tr[data-id]').forEach((tr) => tr.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    abrirPedido(Number(tr.dataset.id), () => pintar(cont, codigo));
  }));
  cont.querySelector('#b-copiar-cierre')?.addEventListener('click', async () => {
    await navigator.clipboard.writeText(cont.querySelector('#msj-cierre').value);
    (await import('../comun.js')).aviso('Mensaje copiado');
  });
  const r = cont.querySelector('#reloj');
  if (r) {
    const tick = () => { const f = falta(c.cierre); r.textContent = `${f.d}d ${String(f.h).padStart(2, '0')}:${String(f.m).padStart(2, '0')}:${String(f.s).padStart(2, '0')}`; };
    tick();
    reloj = setInterval(tick, 1000);
  }
}
