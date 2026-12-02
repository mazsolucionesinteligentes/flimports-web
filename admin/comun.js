// Piezas compartidas del panel: cliente con sesión, formato, estados, ciclos, modales, WhatsApp.
import { createClient } from '../vendor/supabase.mjs';
import { ciclo, cicloDeCodigo, cicloVecino, llegada, fechaCorta, fechaLarga, nombreCiclo } from '../js/ciclos.js';

export { ciclo, cicloDeCodigo, cicloVecino, llegada, fechaCorta, fechaLarga, nombreCiclo };
export const RAIZ = new URL('../', import.meta.url).href;
const cfgSupa = await (await fetch(RAIZ + 'supabase.json')).json();
export const sb = createClient(cfgSupa.url, cfgSupa.anon, { auth: { persistSession: true, storageKey: 'fl-panel' } });

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
export const pesos = (n) => fmt.format(Number(n) || 0);
export const num = (n) => Number(n) || 0;
export const fechaHora = (t) => new Date(t).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' });
export const sinTildes = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const ESTADOS = {
  pendiente_pago: ['Esperando pago', 'gris'],
  sena_pagada: ['Seña pagada', 'azul'],
  pagado: ['Pagado', 'azul'],
  pedido_al_proveedor: ['Pedido al proveedor', 'violeta'],
  listo: ['Llegó · listo', 'oro'],
  entregado: ['Entregado', 'verde'],
  cancelado: ['Cancelado', 'rojo'],
};
/** Estados con pago confirmado (cuentan para la lista al proveedor, ventas y ganancia). */
export const CONFIRMADOS = ['sena_pagada', 'pagado', 'pedido_al_proveedor', 'listo', 'entregado'];
export const chip = (estado) => `<span class="chip ${ESTADOS[estado]?.[1] || ''}">${ESTADOS[estado]?.[0] || estado}</span>`;
export const saldo = (p) => Math.max(0, num(p.total) - num(p.cobrado));

let _cfg;
export async function config(recargar = false) {
  if (!_cfg || recargar) {
    const { data } = await sb.from('config').select('*').eq('id', 1).single();
    _cfg = data;
  }
  return _cfg;
}

/** Pedidos de un ciclo con cliente, ítems y pagos. */
export async function pedidosDelCiclo(codigo) {
  const { data, error } = await sb.from('pedidos')
    .select('*, clientes(*), pedido_items(*), pagos(*)').eq('ciclo', codigo).order('creado', { ascending: false });
  if (error) throw error;
  return data;
}

/** Códigos de ciclos que tienen pedidos (más el actual), del más nuevo al más viejo. */
export async function ciclosConPedidos() {
  const { data } = await sb.from('pedidos').select('ciclo');
  const set = new Set((data || []).map((x) => x.ciclo));
  set.add(ciclo().codigo);
  return [...set].sort().reverse();
}

/** Selector de ciclo con flechas. Llama a `alCambiar(codigo)` y guarda la elección en la URL (#tab?c=...). */
export function selectorCiclo(el, codigo, alCambiar) {
  const pintar = (c) => {
    const actual = ciclo().codigo;
    el.innerHTML = `<div class="sel-ciclo">
      <button class="btn gris" data-paso="-1" type="button" aria-label="Ciclo anterior">‹</button>
      <div><b>${esc(nombreCiclo(cicloDeCodigo(c)))}</b>${c === actual ? '<span class="chip oro">abierto</span>' : (c < actual ? '<span class="chip gris">cerrado</span>' : '<span class="chip gris">futuro</span>')}</div>
      <button class="btn gris" data-paso="1" type="button" aria-label="Ciclo siguiente">›</button>
      ${c !== actual ? '<button class="link" data-hoy type="button">Ir al actual</button>' : ''}</div>`;
    el.querySelectorAll('[data-paso]').forEach((b) => { b.onclick = () => cambiar(cicloVecino(c, Number(b.dataset.paso)).codigo); });
    el.querySelector('[data-hoy]')?.addEventListener('click', () => cambiar(actual));
  };
  const cambiar = (c) => {
    const [tab] = location.hash.slice(1).split('?');
    history.replaceState(null, '', `#${tab}?c=${c}`);
    pintar(c);
    alCambiar(c);
  };
  pintar(codigo);
}
/** Ciclo pedido en la URL del panel (#tab?c=AAAA-MM-N) o el actual. */
export function cicloDeLaUrl() {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  return /^\d{4}-\d{2}-[123]$/.test(q.get('c') || '') ? q.get('c') : ciclo().codigo;
}

/** Tarjeta de número para dashboards. */
export const tarjeta = (titulo, valor, detalle = '', clase = '') =>
  `<div class="kpi ${clase}"><span>${esc(titulo)}</span><b>${valor}</b>${detalle ? `<small>${detalle}</small>` : ''}</div>`;

/** Aviso flotante. */
export function aviso(texto, tipo = 'ok') {
  let t = document.getElementById('aviso');
  if (!t) { t = document.createElement('div'); t.id = 'aviso'; document.body.append(t); }
  t.className = `aviso ${tipo} visible`;
  t.textContent = texto;
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('visible'), 2800);
}

/** Ventana modal. Devuelve el elemento del contenido; se cierra con modal.cerrar(). */
export function modal(titulo, html) {
  const d = document.createElement('dialog');
  d.className = 'modal';
  d.innerHTML = `<header><h2>${esc(titulo)}</h2><button class="btn gris" type="button" data-cerrar>Cerrar</button></header><div class="modal-cuerpo">${html}</div>`;
  document.body.append(d);
  d.querySelector('[data-cerrar]').onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  d.showModal();
  d.cerrar = () => d.close();
  return d;
}

/** Confirmación sin diálogos del navegador. */
export function confirmar(texto, boton = 'Sí, seguir') {
  return new Promise((ok) => {
    const d = modal('Confirmar', `<p>${texto}</p><div class="fila-botones"><button class="btn rojo" data-si type="button">${esc(boton)}</button><button class="btn gris" data-no type="button">Cancelar</button></div>`);
    d.querySelector('[data-si]').onclick = () => { ok(true); d.close(); };
    d.querySelector('[data-no]').onclick = () => { ok(false); d.close(); };
    d.addEventListener('close', () => ok(false));
  });
}

/** Botón con texto de espera mientras corre `fn`. */
export async function ocupado(boton, fn) {
  const t = boton.textContent;
  boton.disabled = true;
  boton.textContent = 'Guardando…';
  try { return await fn(); } catch (e) { aviso(e.message || 'Error', 'mal'); throw e; } finally { boton.disabled = false; boton.textContent = t; }
}

// ---------- WhatsApp semiautomático ----------
export const telWa = (tel) => {
  const d = String(tel || '').replace(/\D/g, '');
  return d.startsWith('54') ? d : `549${d}`;
};
export const linkWa = (tel, texto) => `https://wa.me/${telWa(tel)}?text=${encodeURIComponent(texto)}`;
export const urlSeguimiento = (numero) => `${RAIZ}seguimiento/?n=${encodeURIComponent(numero)}`;

/** Mensajes listos para mandar al cliente de un pedido. */
export async function mensajes(p) {
  const cfg = await config();
  const c = cicloDeCodigo(p.ciclo);
  const l = llegada(c, cfg.llegada_min, cfg.llegada_max);
  const nombre = (p.clientes?.nombre || '').split(' ')[0];
  const s = saldo(p);
  const pago = [cfg.alias && `Alias: ${cfg.alias}`, cfg.cbu && `CBU/CVU: ${cfg.cbu}`, cfg.titular && `Titular: ${cfg.titular}`].filter(Boolean).join('\n');
  return {
    pago: ['Recordar pago', `Hola ${nombre}! Te escribo de FL Imports por tu pedido ${p.numero}. Para que entre en la tanda que cierra el ${fechaCorta(c.cierre)} falta el pago de ${pesos(p.modo_pago === 'sena' && !num(p.cobrado) ? p.a_pagar_ahora : s)}.${pago ? '\n' + pago : ''}\nCualquier duda avisame!`],
    confirmado: ['Pago confirmado', `Hola ${nombre}! Confirmamos tu pago del pedido ${p.numero} ✅ Entra en la tanda que cierra el ${fechaCorta(c.cierre)} y llega aprox. ${fechaCorta(l.desde)} al ${fechaCorta(l.hasta)}. Podés seguirlo acá: ${urlSeguimiento(p.numero)}`],
    cierre: ['Se acerca el cierre', `Hola ${nombre}! Te aviso que el pedido de FL Imports cierra el ${fechaCorta(c.cierre)} a las 23:59. Si querés sumar algo, es ahora 😉 ${RAIZ}`],
    llego: ['Llegó / listo', `Hola ${nombre}! Llegó tu pedido ${p.numero} 🎉 Ya está listo para ${p.entrega === 'envio' ? 'enviarte' : 'retirar'}.${s > 0 ? ` Te queda un saldo de ${pesos(s)}.` : ''} ¿Coordinamos?`],
    gracias: ['Gracias', `Gracias ${nombre} por tu compra en FL Imports! Cualquier cosa que necesites, acá estamos.`],
  };
}

/** Botonera de WhatsApp para un pedido. */
export async function botonesWa(p, cuales) {
  const m = await mensajes(p);
  return (cuales || Object.keys(m)).map((k) =>
    `<a class="btn wa chico-btn" href="${linkWa(p.clientes?.telefono, m[k][1])}" target="_blank" rel="noopener">${m[k][0]}</a>`).join('');
}

/** Agrupa ítems de pedidos confirmados por proveedor y producto (sumando cantidades). */
export function agruparPorProveedor(pedidos, proveedores) {
  const porProv = new Map();
  pedidos.filter((p) => CONFIRMADOS.includes(p.estado)).forEach((p) => p.pedido_items.forEach((i) => {
    const prov = i.proveedor_id ?? 0;
    if (!porProv.has(prov)) porProv.set(prov, new Map());
    const m = porProv.get(prov);
    const clave = i.producto_id ?? i.nombre;
    const x = m.get(clave) || { nombre: i.nombre, producto_id: i.producto_id, cantidad: 0, costo: 0, sinCosto: false };
    x.cantidad += i.cantidad;
    if (i.costo == null) x.sinCosto = true; else x.costo += num(i.costo) * i.cantidad;
    m.set(clave, x);
  }));
  return [...porProv.entries()].map(([id, m]) => ({
    id, nombre: proveedores.find((x) => x.id === id)?.nombre || 'Sin proveedor asignado',
    whatsapp: proveedores.find((x) => x.id === id)?.whatsapp || '',
    items: [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  }));
}

/** Números de un ciclo (para Resumen, Finanzas e Historial). */
export function numerosCiclo(pedidos, gastos = []) {
  const vivos = pedidos.filter((p) => p.estado !== 'cancelado');
  const conf = pedidos.filter((p) => CONFIRMADOS.includes(p.estado));
  const ventas = conf.reduce((a, p) => a + num(p.total), 0);
  const cobrado = vivos.reduce((a, p) => a + num(p.cobrado), 0);
  const costo = conf.reduce((a, p) => a + p.pedido_items.reduce((b, i) => b + num(i.costo) * i.cantidad, 0), 0);
  const sinCosto = conf.some((p) => p.pedido_items.some((i) => i.costo == null));
  const comisiones = vivos.reduce((a, p) => a + (p.pagos || []).reduce((b, x) => b + num(x.comision), 0), 0);
  const envios = conf.reduce((a, p) => a + num(p.envio), 0);
  const gastosTot = gastos.reduce((a, g) => a + num(g.monto), 0);
  return {
    pedidos: vivos.length, confirmados: conf.length, pendientes: vivos.filter((p) => p.estado === 'pendiente_pago').length,
    ventas, cobrado, aCobrar: conf.reduce((a, p) => a + saldo(p), 0), costo, sinCosto, comisiones, envios,
    gastos: gastosTot, ganancia: ventas - costo - comisiones - gastosTot,
    unidades: conf.reduce((a, p) => a + p.pedido_items.reduce((b, i) => b + i.cantidad, 0), 0),
  };
}

/** Descarga un .xlsx con varias hojas: [{nombre, filas:[{col: valor}]}]. */
export async function descargarExcel(nombreArchivo, hojas) {
  const XLSX = (await import('../vendor/xlsx.mjs')).default;
  const libro = XLSX.utils.book_new();
  hojas.forEach((h) => XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(h.filas), h.nombre.slice(0, 31)));
  XLSX.writeFile(libro, nombreArchivo);
}

/** Abre una ventana lista para imprimir / guardar como PDF. */
export function imprimir(titulo, html) {
  const w = window.open('', '_blank');
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>body{font:14px Arial,sans-serif;margin:30px;color:#111}h1{font:22px Georgia,serif}h2{font:18px Georgia,serif;margin-top:26px}
    table{border-collapse:collapse;width:100%;margin-top:10px}th,td{border:1px solid #bbb;padding:7px 9px;text-align:left}th{background:#eee}
    td.n{text-align:right}.chico{color:#666;font-size:12px}@media print{button{display:none}}</style></head>
    <body><button id="imprimir" style="float:right;padding:10px 16px">Imprimir / Guardar PDF</button>${html}</body></html>`);
  w.document.close();
  w.document.getElementById('imprimir').addEventListener('click', () => w.print());   // sin onclick en línea (CSP)
}
