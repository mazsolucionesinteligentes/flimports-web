import { sb } from './supa.js';
import { marco, config, cicloActual, textoLlegada, esc, pesos, foto, url, wa, tarjeta, aviso } from './ui.js';
import { fechaCorta } from './ciclos.js';
import { agregar } from './carrito.js';

marco('catalogo');
const app = document.getElementById('app');
const id = Number(new URLSearchParams(location.search).get('id'));

const [{ data: p }, cfg, c, { data: cats }] = await Promise.all([
  sb.from('productos').select('id,nombre,slug,descripcion,categoria_id,marca,genero,precio,imagen_url,galeria,disponible,destacado,actualizado').eq('id', id).maybeSingle(), config(), cicloActual(),
  sb.from('categorias').select('id,nombre,slug,padre_id'),
]);

if (!p) {
  app.innerHTML = `<div class="vacio"><h1 class="titulo">Producto no disponible</h1>
    <p>Puede que ya no lo estemos trayendo. Mirá el <a href="${url('catalogo/')}">catálogo</a> o consultanos por WhatsApp.</p></div>`;
} else {
  document.title = `${p.nombre} · FL Imports`;
  document.querySelector('meta[name=description]').content =
    `${p.nombre} por encargo en FL Imports. ${String(p.descripcion || '').slice(0, 140)}`;
  const fotos = [foto(p), ...(Array.isArray(p.galeria) ? p.galeria : [])].filter(Boolean);
  const cat = cats.find((k) => k.id === p.categoria_id);
  const contacto = cfg.contactos[0];
  app.innerHTML = `
  <p class="chico"><a href="${url('catalogo/')}">Catálogo</a>${cat ? ` › <a href="${url('catalogo/?cat=' + cat.slug)}">${esc(cat.nombre)}</a>` : ''}</p>
  <div class="producto">
    <div class="galeria">
      <img class="principal" id="principal" src="${esc(fotos[0])}" alt="${esc(p.nombre)}">
      ${fotos.length > 1 ? `<div class="miniaturas">${fotos.map((f) => `<img src="${esc(f)}" alt="" data-foto="${esc(f)}">`).join('')}</div>` : ''}
    </div>
    <div class="ficha">
      <span class="category">${esc(p.marca || '')}</span>
      <h1>${esc(p.nombre)}</h1>
      <div class="tags">${[p.genero, cat?.nombre].filter(Boolean).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
      <div class="precio">${pesos(p.precio)}</div>
      <div class="fechas">Encargalo antes del <b>${fechaCorta(c.cierre)} a las 23:59</b><br>Llega aprox. <b>${textoLlegada(c)}</b></div>
      <div class="acciones">
        <span class="cantidad"><button type="button" id="menos" aria-label="Menos">−</button><input id="cant" type="number" value="1" min="1" max="20" aria-label="Cantidad"><button type="button" id="mas" aria-label="Más">+</button></span>
        <button class="btn grande" id="agregar" type="button">Agregar al carrito</button>
      </div>
      ${contacto ? `<a class="btn wa" href="${wa(contacto.whatsapp, `Hola! Quería consultar por ${p.nombre}`)}" target="_blank" rel="noopener">Consultar por WhatsApp</a>` : ''}
      <h2 style="font-size:22px;margin:28px 0 8px">Descripción</h2>
      <div class="desc">${esc(p.descripcion || 'Producto importado por encargo.')}</div>
    </div>
  </div>
  <section class="seccion" style="padding-left:0;padding-right:0" id="relacionados" hidden><h2>También te puede gustar</h2><div class="grid" id="rel"></div></section>`;

  const cant = document.getElementById('cant');
  const fijar = (n) => { cant.value = Math.max(1, Math.min(20, n || 1)); };
  document.getElementById('menos').onclick = () => fijar(Number(cant.value) - 1);
  document.getElementById('mas').onclick = () => fijar(Number(cant.value) + 1);
  cant.onchange = () => fijar(Number(cant.value));
  document.getElementById('agregar').onclick = () => {
    agregar(p.id, Number(cant.value));
    aviso(`Agregado al carrito · <a href="${url('carrito/')}">Ver carrito</a>`);
  };
  app.querySelectorAll('[data-foto]').forEach((m) => { m.onclick = () => { document.getElementById('principal').src = m.dataset.foto; }; });

  const { data: rel } = await sb.from('productos').select('id,nombre,marca,precio,imagen_url')
    .neq('id', p.id).eq(p.marca ? 'marca' : 'categoria_id', p.marca || p.categoria_id).limit(4);
  if (rel?.length) {
    document.getElementById('relacionados').hidden = false;
    document.getElementById('rel').innerHTML = rel.map(tarjeta).join('');
  }
}
