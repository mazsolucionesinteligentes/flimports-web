import { sb } from './supa.js';
import { marco, config, esc, pesos, wa } from './ui.js';
import { cicloDeCodigo, llegada, fechaCorta } from './ciclos.js';

marco('seguimiento');
const f = document.getElementById('f');
const res = document.getElementById('res');
const err = document.getElementById('err');
const ultimo = JSON.parse(localStorage.getItem('fl_ultimo') || '{}');
const n = new URLSearchParams(location.search).get('n');
f.numero.value = n || ultimo.numero || '';
if (!n || n === ultimo.numero) f.telefono.value = ultimo.telefono || '';

const PASOS = [
  ['pendiente_pago', 'Pedido recibido', 'Esperando el pago (total o seña).'],
  ['pago', 'Pago confirmado', 'Tu pedido entra en la tanda actual.'],
  ['pedido_al_proveedor', 'Pedido al proveedor', 'Cerramos la tanda y encargamos la mercadería.'],
  ['listo', 'Llegó · listo para entregar', 'Te escribimos para coordinar la entrega.'],
  ['entregado', 'Entregado', '¡Que lo disfrutes!'],
];
const nivel = (estado) => ({ pendiente_pago: 0, sena_pagada: 1, pagado: 1, pedido_al_proveedor: 2, listo: 3, entregado: 4 }[estado] ?? 0);

async function buscar() {
  err.hidden = true;
  res.innerHTML = '<p class="cargando">Buscando…</p>';
  const { data, error } = await sb.rpc('ver_pedido', { p_numero: f.numero.value.trim(), p_telefono: f.telefono.value.trim() });
  if (error || !data) {
    res.innerHTML = '';
    err.textContent = 'No encontramos un pedido con ese número y teléfono. Revisá los datos (el número empieza con FL-).';
    err.hidden = false;
    return;
  }
  const cfg = await config();
  const c = cicloDeCodigo(data.ciclo);
  const l = llegada(c, cfg.llegada_min ?? 3, cfg.llegada_max ?? 4);
  const actual = nivel(data.estado);
  const saldo = Number(data.total) - Number(data.cobrado);
  const contacto = cfg.contactos[0];
  res.innerHTML = `<div class="caja">
    <h2>Pedido ${esc(data.numero)} · hola ${esc(data.nombre)}!</h2>
    ${data.estado === 'cancelado' ? '<p class="error">Este pedido fue cancelado. Si tenés dudas escribinos.</p>' : `
    <ol class="linea-tiempo">${PASOS.map(([, t, d], i) => `<li class="${i <= actual ? 'hecho' : ''} ${i === actual ? 'actual' : ''}">
      <span></span><b>${t}</b><small>${d}</small></li>`).join('')}</ol>`}
    <div class="fechas">Tanda que cierra el <b>${fechaCorta(c.cierre)}</b> · llegada ${data.llegada_real
      ? `<b>${fechaCorta(new Date(data.llegada_real + 'T12:00:00-03:00'))}</b>` : `estimada <b>${fechaCorta(l.desde)} al ${fechaCorta(l.hasta)}</b>`}
      · ${data.entrega === 'envio' ? 'Envío' : 'Retiro'}</div>
    ${data.items.map((i) => `<div class="linea" style="grid-template-columns:1fr auto"><span>${i.cantidad} × ${esc(i.nombre)}</span><b>${pesos(i.precio * i.cantidad)}</b></div>`).join('')}
    <div class="totales">${Number(data.envio) ? `<span>Envío</span><span>${pesos(data.envio)}</span>` : ''}
      <span>Total</span><span class="grande">${pesos(data.total)}</span>
      <span>Pagado</span><span>${pesos(data.cobrado)}</span>
      ${saldo > 0 ? `<span>Saldo</span><b>${pesos(saldo)}</b>` : ''}</div>
    ${contacto ? `<a class="btn wa" href="${wa(contacto.whatsapp, `Hola! Consulto por mi pedido ${data.numero}`)}" target="_blank" rel="noopener">Consultar por WhatsApp</a>` : ''}
  </div>`;
}

f.addEventListener('submit', (e) => { e.preventDefault(); buscar(); });
if (f.numero.value && f.telefono.value) buscar();
