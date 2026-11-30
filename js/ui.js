// Piezas compartidas de la web pública: encabezado con el ciclo, pie, tarjetas, avisos.
import { sb, RAIZ } from './supa.js';
import { ciclo, llegada, fechaCorta, falta } from './ciclos.js';
import { agregar, cantidadTotal } from './carrito.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
export const pesos = (n) => fmt.format(Number(n) || 0);
export const url = (ruta = '') => RAIZ + ruta;
export const foto = (p) => p.imagen_url || url('img/sin-foto.svg');
export const wa = (num, texto = '') => `https://wa.me/${num}${texto ? '?text=' + encodeURIComponent(texto) : ''}`;
export const sinTildes = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

let _cfg;
/** Configuración pública (WhatsApp, transferencia, seña, días de llegada, FAQ). */
export async function config() {
  if (!_cfg) {
    const { data } = await sb.from('config').select('*').eq('id', 1).maybeSingle();
    _cfg = data || {};
    _cfg.contactos = Array.isArray(_cfg.contactos) && _cfg.contactos.length ? _cfg.contactos
      : (_cfg.whatsapp ? [{ nombre: 'FL Imports', whatsapp: _cfg.whatsapp }] : []);
  }
  return _cfg;
}

/** Datos del ciclo abierto ahora, con la llegada estimada. */
export async function cicloActual() {
  const cfg = await config();
  const c = ciclo();
  return { ...c, ...llegada(c, cfg.llegada_min ?? 3, cfg.llegada_max ?? 4) };
}

export function textoLlegada(c) {
  return fechaCorta(c.desde) === fechaCorta(c.hasta) ? fechaCorta(c.desde)
    : `${fechaCorta(c.desde)} al ${fechaCorta(c.hasta)}`;
}

/** Cuenta regresiva que se actualiza sola dentro de `el` (y salta al ciclo siguiente al llegar a 0). */
export function cuentaRegresiva(el, corto = false) {
  let c = ciclo();
  const tick = () => {
    let f = falta(c.cierre);
    if (f.total === 0) { c = ciclo(); f = falta(c.cierre); }
    const hh = String(f.h).padStart(2, '0'), mm = String(f.m).padStart(2, '0'), ss = String(f.s).padStart(2, '0');
    el.innerHTML = corto ? `${f.d}d ${hh}:${mm}:${ss}`
      : `<b>${f.d}</b><small>días</small><b>${hh}</b><small>horas</small><b>${mm}</b><small>min</small><b>${ss}</b><small>seg</small>`;
  };
  tick();
  return setInterval(tick, 1000);
}

/** Encabezado + franja del ciclo + pie. `activa`: 'inicio'|'catalogo'|'seguimiento'|'carrito'. */
export async function marco(activa) {
  const nav = [['inicio', '', 'Inicio'], ['catalogo', 'catalogo/', 'Catálogo'], ['seguimiento', 'seguimiento/', 'Seguí tu pedido']];
  const cab = document.createElement('div');
  cab.innerHTML = `
  <div class="franja" id="franja"><span>Pedido abierto · cierra en <b id="franja-cuenta"></b></span>
    <span class="franja-llega" id="franja-llega"></span></div>
  <header class="cab">
    <a class="marca" href="${url()}"><img src="${url('img/logo.png')}" alt="FL Imports" width="94" height="50"></a>
    <nav>${nav.map(([k, r, t]) => `<a href="${url(r)}" class="${k === activa ? 'activo' : ''}">${t}</a>`).join('')}</nav>
    <a class="btn-carrito ${activa === 'carrito' ? 'activo' : ''}" href="${url('carrito/')}" aria-label="Carrito">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM5.2 4l.6 3H21l-2.2 8.2a2 2 0 0 1-1.9 1.5H8.6a2 2 0 0 1-2-1.6L4 2H1V0h4.6l.6 4Z"/></svg>
      <span class="badge" id="badge" hidden></span></a>
  </header>`;
  document.body.prepend(...cab.children);
  cuentaRegresiva(document.getElementById('franja-cuenta'), true);
  actualizarBadge();
  window.addEventListener('carrito', actualizarBadge);
  window.addEventListener('storage', actualizarBadge);

  const cfg = await config();
  const c = await cicloActual();
  document.getElementById('franja-llega').textContent = `· llega aprox. ${textoLlegada(c)}`;
  const pie = document.createElement('footer');
  pie.className = 'pie';
  pie.innerHTML = `
    <img src="${url('img/logo.png')}" alt="FL Imports" width="120" height="64">
    <p>Productos importados <b>por encargo</b>. Tomamos pedidos en tres tandas por mes (del 1 al 10, del 11 al 20 y del 21 a fin de mes) y la mercadería llega unos días después del cierre.</p>
    <div class="pie-botones">${cfg.contactos.map((x) =>
      `<a class="btn wa" href="${wa(x.whatsapp)}" target="_blank" rel="noopener">WhatsApp ${esc(x.nombre)}</a>`).join('')}
      ${cfg.instagram ? `<a class="btn outline" href="https://instagram.com/${esc(cfg.instagram)}" target="_blank" rel="noopener">Instagram</a>` : ''}</div>
    <p class="pie-links"><a href="${url('catalogo/')}">Catálogo</a> · <a href="${url('seguimiento/')}">Seguí tu pedido</a> · <a href="${url('#faq')}">Preguntas frecuentes</a></p>
    <p class="chico">FL Imports · Argentina</p>`;
  document.body.append(pie);
}

function actualizarBadge() {
  const b = document.getElementById('badge');
  if (!b) return;
  const n = cantidadTotal();
  b.hidden = n === 0;
  b.textContent = n;
}

/** Aviso flotante breve. */
export function aviso(texto, tipo = 'ok') {
  let t = document.getElementById('aviso');
  if (!t) { t = document.createElement('div'); t.id = 'aviso'; document.body.append(t); }
  t.className = `aviso ${tipo} visible`;
  t.innerHTML = texto;
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('visible'), 2600);
}

/** Tarjeta de producto para grillas. */
export function tarjeta(p) {
  return `<article class="item">
    <a href="${url('producto/?id=' + p.id)}" class="item-link">
      <img class="photo" loading="lazy" src="${esc(foto(p))}" alt="${esc(p.nombre)}">
      <div class="details">
        <span class="category">${esc(p.marca || '')}</span>
        <h3>${esc(p.nombre)}</h3>
        <span class="price">${pesos(p.precio)}</span>
      </div></a>
    <button class="btn agregar" data-agregar="${p.id}" type="button">Agregar al carrito</button>
  </article>`;
}

// Un solo manejador para todos los botones "Agregar al carrito" de la página
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-agregar]');
  if (!b) return;
  agregar(Number(b.dataset.agregar), 1);
  aviso(`Agregado al carrito · <a href="${url('carrito/')}">Ver carrito</a>`);
});

/** Lista de preguntas frecuentes (de la configuración o, si está vacía, las de siempre). */
export function faqs(cfg) {
  if (Array.isArray(cfg.faq) && cfg.faq.length) return cfg.faq;
  const sena = cfg.sena_pct ?? 50;
  return [
    { p: '¿Cómo funciona la compra por encargo?', r: 'No tenemos stock: juntamos los pedidos de cada tanda (del 1 al 10, del 11 al 20 y del 21 a fin de mes), al cierre le pedimos todo al proveedor y la mercadería llega unos días después.' },
    { p: '¿Cuándo me llega?', r: 'En cada producto ves la fecha de cierre del pedido actual y la fecha estimada de llegada. Te avisamos cuando está listo.' },
    { p: '¿Cómo pago?', r: `Por transferencia: podés pagar el total o dejar una seña del ${sena}% y el resto al retirar. Al confirmar el pedido te mostramos los datos.` },
    { p: '¿Hacen envíos?', r: 'Sí. Podés retirar o pedir envío; el costo depende de la zona y lo ves antes de confirmar.' },
    { p: '¿Cómo sigo mi pedido?', r: 'En "Seguí tu pedido" con tu número de pedido (FL-…) y tu teléfono.' },
  ];
}
