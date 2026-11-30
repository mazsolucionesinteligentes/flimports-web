import { sb } from './supa.js';
import { marco, config, cicloActual, cuentaRegresiva, textoLlegada, tarjeta, faqs, esc, url } from './ui.js';
import { fechaCorta } from './ciclos.js';

marco('inicio');
cuentaRegresiva(document.getElementById('cuenta'));

const [cfg, c] = await Promise.all([config(), cicloActual()]);
document.getElementById('reloj-txt').innerHTML =
  `Pedido del <b>${fechaCorta(c.inicio)}</b> al <b>${fechaCorta(c.cierre)}</b> · llega aprox. <b>${textoLlegada(c)}</b>`;
document.getElementById('faqs').innerHTML = faqs(cfg).map((f) =>
  `<details><summary>${esc(f.p)}</summary><p>${esc(f.r)}</p></details>`).join('');

const [{ data: cats }, { data: prods, error }] = await Promise.all([
  sb.from('categorias').select('id,nombre,slug,padre_id,orden').order('orden'),
  sb.from('productos').select('id,nombre,marca,precio,imagen_url,categoria_id,destacado,actualizado')
    .order('destacado', { ascending: false }).order('actualizado', { ascending: false }),
]);
const dest = document.getElementById('destacados');
if (error) {
  dest.innerHTML = `<p class="vacio">No pudimos cargar el catálogo. Probá de nuevo en un rato o escribinos por WhatsApp.</p>`;
} else {
  const lista = prods.filter((p) => p.destacado);
  if (!lista.length) document.getElementById('dest-titulo').textContent = 'Últimos agregados';
  dest.innerHTML = (lista.length ? lista : prods).slice(0, 8).map(tarjeta).join('') || '<p class="vacio">Pronto vas a ver productos acá.</p>';

  // Categorías principales con la cantidad de productos (contando las subcategorías)
  const raiz = (id) => { let x = cats.find((k) => k.id === id); while (x && x.padre_id) x = cats.find((k) => k.id === x.padre_id); return x; };
  const cuenta = {};
  prods.forEach((p) => { const r = raiz(p.categoria_id); if (r) cuenta[r.id] = (cuenta[r.id] || 0) + 1; });
  const conProductos = cats.filter((k) => !k.padre_id && cuenta[k.id]);
  if (conProductos.length) {
    document.getElementById('categorias').hidden = false;
    document.getElementById('cats').innerHTML = conProductos.map((k) =>
      `<a class="cat" href="${url('catalogo/?cat=' + k.slug)}"><b>${esc(k.nombre)}</b><span>${cuenta[k.id]} productos</span></a>`).join('');
  }
}
