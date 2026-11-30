import { sb } from './supa.js';
import { marco, config, cicloActual, textoLlegada, esc, pesos, foto, url, wa, aviso } from './ui.js';
import { fechaCorta } from './ciclos.js';
import { leer, cambiar, quitar, vaciar } from './carrito.js';

marco('carrito');
const app = document.getElementById('app');
const [cfg, c, { data: zonas }] = await Promise.all([config(), cicloActual(),
  sb.from('zonas_envio').select('id,nombre,precio').order('orden')]);
const sena = cfg.sena_pct ?? 50;
const guardado = JSON.parse(localStorage.getItem('fl_datos') || '{}');   // datos del cliente de la vez anterior
let productos = {};
let quitados = 0;

async function cargarProductos() {
  const ids = leer().map((x) => x.id);
  if (!ids.length) { productos = {}; return; }
  const { data } = await sb.from('productos').select('id,nombre,marca,precio,imagen_url').in('id', ids);
  productos = Object.fromEntries((data || []).map((p) => [p.id, p]));
}

function totales(form) {
  const items = leer().filter((x) => productos[x.id]);
  const subtotal = items.reduce((a, x) => a + productos[x.id].precio * x.cantidad, 0);
  const envio = form?.entrega?.value === 'envio' ? Number(zonas.find((z) => String(z.id) === form.zona.value)?.precio || 0) : 0;
  const total = subtotal + envio;
  const ahora = form?.modo_pago?.value === 'sena' ? Math.ceil(total * sena / 100 / 100) * 100 : total;
  return { items, subtotal, envio, total, ahora };
}

function pintar() {
  const items = leer();
  if (!items.length) {
    app.innerHTML = `<h1 class="titulo">Tu carrito</h1><div class="vacio"><p>Tu carrito está vacío.</p>
      <a class="btn" href="${url('catalogo/')}">Ver catálogo</a></div>`;
    return;
  }
  app.innerHTML = `
  <h1 class="titulo">Tu carrito</h1>
  <div class="carrito">
    <section>
      ${quitados ? `<p class="error">${quitados} producto(s) ya no están disponibles y se sacaron del carrito.</p>` : ''}
      <div id="lineas">${items.filter((x) => productos[x.id]).map((x) => {
        const p = productos[x.id];
        return `<div class="linea"><img src="${esc(foto(p))}" alt="">
          <div><h3><a href="${url('producto/?id=' + p.id)}">${esc(p.nombre)}</a></h3><span class="chico">${pesos(p.precio)} c/u</span></div>
          <div class="der"><b>${pesos(p.precio * x.cantidad)}</b>
            <span class="cantidad"><button type="button" data-menos="${p.id}" aria-label="Menos">−</button><input value="${x.cantidad}" data-cant="${p.id}" type="number" min="1" max="20" aria-label="Cantidad"><button type="button" data-mas="${p.id}" aria-label="Más">+</button></span>
            <button class="quitar" data-quitar="${p.id}" type="button">Quitar</button></div></div>`;
      }).join('')}</div>
      <div class="fechas" style="margin-top:18px">Este pedido entra en la tanda que cierra el <b>${fechaCorta(c.cierre)} a las 23:59</b> y llega aprox. <b>${textoLlegada(c)}</b>.<br><span class="chico">El pedido entra en la tanda cuando confirmamos el pago (total o seña).</span></div>
    </section>
    <form class="form" id="f" novalidate>
      <div class="caja"><h2>Entrega</h2>
        <div class="opciones">
          <label class="opcion"><input type="radio" name="entrega" value="retiro" checked><span><b>Retiro</b>${esc(cfg.retiro_texto || 'Coordinamos el lugar y horario por WhatsApp.')}</span></label>
          ${zonas?.length ? `<label class="opcion"><input type="radio" name="entrega" value="envio"><span><b>Envío</b>Elegí la zona; el costo se suma al total.</span></label>` : ''}
        </div>
        <div id="envio-campos" hidden>
          <label>Zona<select name="zona">${(zonas || []).map((z) => `<option value="${z.id}">${esc(z.nombre)}${Number(z.precio) ? ' · ' + pesos(z.precio) : ''}</option>`).join('')}</select></label>
          <label>Dirección<input name="direccion" autocomplete="street-address" value="${esc(guardado.direccion || '')}"></label>
          <label>Localidad<input name="localidad" autocomplete="address-level2" value="${esc(guardado.localidad || '')}"></label>
        </div></div>
      <div class="caja"><h2>Tus datos</h2>
        <label>Nombre y apellido<input name="nombre" autocomplete="name" required value="${esc(guardado.nombre || '')}"></label>
        <label>Teléfono / WhatsApp<input name="telefono" type="tel" autocomplete="tel" required placeholder="11 1234-5678" value="${esc(guardado.telefono || '')}"></label>
        <label>Email (opcional)<input name="email" type="email" autocomplete="email" value="${esc(guardado.email || '')}"></label>
        <label>Notas (opcional)<textarea name="notas" rows="2" placeholder="Algo que tengamos que saber"></textarea></label></div>
      <div class="caja"><h2>Pago por transferencia</h2>
        <div class="opciones">
          <label class="opcion"><input type="radio" name="modo_pago" value="total" checked><span><b>Pago el total</b>Transferís todo ahora.</span></label>
          <label class="opcion"><input type="radio" name="modo_pago" value="sena"><span><b>Dejo una seña del ${sena}%</b>El resto lo pagás cuando llega.</span></label>
        </div>
        <div class="totales" id="totales"></div>
        <p class="error" id="err" hidden></p>
        <button class="btn grande" style="width:100%" type="submit" id="b-confirmar">Confirmar pedido</button>
        <p class="chico">Al confirmar te damos tu número de pedido y los datos para transferir.</p></div>
    </form>
  </div>`;
  const f = document.getElementById('f');
  const refrescar = () => {
    document.getElementById('envio-campos').hidden = f.entrega.value !== 'envio';
    const t = totales(f);
    document.getElementById('totales').innerHTML = `<span>Productos</span><span>${pesos(t.subtotal)}</span>
      ${f.entrega.value === 'envio' ? `<span>Envío</span><span>${t.envio ? pesos(t.envio) : 'a coordinar'}</span>` : ''}
      <span>Total</span><span class="grande">${pesos(t.total)}</span>
      ${f.modo_pago.value === 'sena' ? `<span>Seña a transferir ahora</span><b>${pesos(t.ahora)}</b>` : ''}`;
  };
  f.addEventListener('change', refrescar);
  refrescar();
  f.addEventListener('submit', (e) => { e.preventDefault(); confirmar(f); });
}

app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-menos],[data-mas],[data-quitar]');
  if (!b) return;
  const id = Number(b.dataset.menos || b.dataset.mas || b.dataset.quitar);
  const it = leer().find((x) => x.id === id);
  if (b.dataset.quitar) quitar(id);
  else if (it) cambiar(id, it.cantidad + (b.dataset.mas ? 1 : -1));
  pintar();
});
app.addEventListener('change', (e) => {
  if (e.target.dataset.cant) { cambiar(Number(e.target.dataset.cant), Number(e.target.value) || 1); pintar(); }
});

async function confirmar(f) {
  const err = document.getElementById('err');
  const boton = document.getElementById('b-confirmar');
  err.hidden = true;
  const datos = Object.fromEntries(['nombre', 'telefono', 'email', 'direccion', 'localidad', 'notas']
    .map((k) => [k, (f[k]?.value || '').trim()]));
  const falta = !datos.nombre ? 'Completá tu nombre.' : datos.telefono.replace(/\D/g, '').length < 8 ? 'Revisá el teléfono.'
    : f.entrega.value === 'envio' && !datos.direccion ? 'Completá la dirección de envío.' : '';
  if (falta) { err.textContent = falta; err.hidden = false; return; }
  boton.disabled = true;
  boton.textContent = 'Confirmando…';
  const items = leer().filter((x) => productos[x.id]).map((x) => ({ producto_id: x.id, cantidad: x.cantidad }));
  const { data, error } = await sb.rpc('crear_pedido', { d: { ...datos, entrega: f.entrega.value,
    zona_id: f.entrega.value === 'envio' ? f.zona.value : null, modo_pago: f.modo_pago.value, items } });
  if (error) {
    err.textContent = error.message || 'No pudimos confirmar el pedido. Probá de nuevo.';
    err.hidden = false;
    boton.disabled = false;
    boton.textContent = 'Confirmar pedido';
    return;
  }
  localStorage.setItem('fl_datos', JSON.stringify(datos));
  localStorage.setItem('fl_ultimo', JSON.stringify({ numero: data.numero, telefono: datos.telefono }));
  vaciar();
  listo(data, datos);
}

function listo(r, datos) {
  window.scrollTo(0, 0);
  const contacto = cfg.contactos[0];
  const msj = `Hola! Soy ${datos.nombre}. Hice el pedido ${r.numero} por ${pesos(r.total)}`
    + (r.modo_pago === 'sena' ? ` y transferí la seña de ${pesos(r.a_pagar_ahora)}.` : ` y transferí ${pesos(r.a_pagar_ahora)}.`)
    + ' Te mando el comprobante.';
  const fila = (k, v) => v ? `<div><span>${k}</span><b>${esc(v)} <button class="copiar" type="button" data-copiar="${esc(v)}">Copiar</button></b></div>` : '';
  app.innerHTML = `<div class="ok-box">
    <h2>¡Pedido recibido!</h2><p>Tu número de pedido es</p><div class="numero">${esc(r.numero)}</div>
    <p>Total <b>${pesos(r.total)}</b>${r.modo_pago === 'sena' ? ` · Seña a transferir: <b>${pesos(r.a_pagar_ahora)}</b>` : ''}</p>
    <div class="datos-pago"><b>Transferí ${pesos(r.a_pagar_ahora)} a:</b>
      ${fila('Alias', cfg.alias)}${fila('CBU / CVU', cfg.cbu)}${fila('Titular', cfg.titular)}
      ${!cfg.alias && !cfg.cbu ? '<p>Te pasamos los datos por WhatsApp.</p>' : ''}</div>
    <p>Mandanos el comprobante por WhatsApp. Con el pago confirmado, tu pedido entra en la tanda que cierra el <b>${fechaCorta(c.cierre)}</b>.</p>
    ${contacto ? `<a class="btn wa grande" href="${wa(contacto.whatsapp, msj)}" target="_blank" rel="noopener">Enviar comprobante por WhatsApp</a>` : ''}
    <p style="margin-top:18px"><a href="${url('seguimiento/?n=' + encodeURIComponent(r.numero))}">Seguí tu pedido</a></p></div>`;
  app.querySelectorAll('[data-copiar]').forEach((b) => {
    b.onclick = async () => { await navigator.clipboard.writeText(b.dataset.copiar); aviso('Copiado'); };
  });
}

await cargarProductos();
// Saca del carrito lo que ya no está disponible
leer().forEach((x) => { if (!productos[x.id]) { quitar(x.id); quitados += 1; } });
pintar();
