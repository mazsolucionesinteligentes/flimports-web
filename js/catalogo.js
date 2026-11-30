import { sb } from './supa.js';
import { marco, tarjeta, esc, sinTildes } from './ui.js';

marco('catalogo');
const $ = (id) => document.getElementById(id);
const campos = ['q', 'cat', 'marca', 'genero', 'min', 'max', 'orden'];

const [{ data: cats }, { data: prods, error }] = await Promise.all([
  sb.from('categorias').select('id,nombre,slug,padre_id,orden').order('orden'),
  sb.from('productos').select('id,nombre,marca,genero,precio,imagen_url,categoria_id,destacado,actualizado,descripcion'),
]);
if (error) {
  $('grid').innerHTML = '<p class="vacio">No pudimos cargar el catálogo. Probá de nuevo en un rato o escribinos por WhatsApp.</p>';
  throw error;
}

// Opciones de categoría (solo las que tienen productos) con subcategorías indentadas
const usadas = new Set(prods.map((p) => p.categoria_id));
const hijos = (id) => cats.filter((k) => k.padre_id === id);
const tieneProductos = (k) => usadas.has(k.id) || hijos(k.id).some(tieneProductos);
const opcionesCat = [];
cats.filter((k) => !k.padre_id && tieneProductos(k)).forEach((k) => {
  opcionesCat.push(`<option value="${esc(k.slug)}">${esc(k.nombre)}</option>`);
  hijos(k.id).filter(tieneProductos).forEach((h) => opcionesCat.push(`<option value="${esc(h.slug)}">&nbsp;&nbsp;— ${esc(h.nombre)}</option>`));
});
$('cat').insertAdjacentHTML('beforeend', opcionesCat.join(''));
const marcas = [...new Set(prods.map((p) => p.marca).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
$('marca').insertAdjacentHTML('beforeend', marcas.map((m) => `<option>${esc(m)}</option>`).join(''));

// Estado desde la URL
const params = new URLSearchParams(location.search);
campos.forEach((c) => { if (params.has(c)) $(c).value = params.get(c); });

function idsDeCategoria(slug) {
  const k = cats.find((x) => x.slug === slug);
  if (!k) return null;
  const ids = new Set([k.id]);
  let cambio = true;
  while (cambio) { cambio = false; cats.forEach((x) => { if (x.padre_id && ids.has(x.padre_id) && !ids.has(x.id)) { ids.add(x.id); cambio = true; } }); }
  return ids;
}

function render() {
  const v = Object.fromEntries(campos.map((c) => [c, $(c).value.trim()]));
  const palabras = sinTildes(v.q).split(/\s+/).filter(Boolean);
  const ids = v.cat ? idsDeCategoria(v.cat) : null;
  let lista = prods.filter((p) => {
    if (ids && !ids.has(p.categoria_id)) return false;
    if (v.marca && p.marca !== v.marca) return false;
    if (v.genero && p.genero !== v.genero) return false;
    if (v.min && Number(p.precio) < Number(v.min)) return false;
    if (v.max && Number(p.precio) > Number(v.max)) return false;
    if (palabras.length) { const t = sinTildes(`${p.nombre} ${p.marca}`); return palabras.every((w) => t.includes(w)); }
    return true;
  });
  const ord = {
    'precio-asc': (a, b) => a.precio - b.precio, 'precio-desc': (a, b) => b.precio - a.precio,
    nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'), nuevos: (a, b) => (b.actualizado > a.actualizado ? 1 : -1),
  }[v.orden] || ((a, b) => (b.destacado - a.destacado) || a.nombre.localeCompare(b.nombre, 'es'));
  lista = lista.sort(ord);
  const cat = cats.find((x) => x.slug === v.cat);
  $('titulo').textContent = cat ? cat.nombre : 'Catálogo';
  document.title = `${cat ? cat.nombre : 'Catálogo'} · FL Imports`;
  $('resultados').textContent = `${lista.length} producto${lista.length === 1 ? '' : 's'}`;
  $('grid').innerHTML = lista.map(tarjeta).join('') || '<p class="vacio">No encontramos productos con esos filtros. ¿Lo buscás? Escribinos por WhatsApp y lo conseguimos.</p>';
  const q = new URLSearchParams(Object.entries(v).filter(([, x]) => x));
  history.replaceState(null, '', q.toString() ? `?${q}` : location.pathname);
}

let t;
$('q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 150); });
['cat', 'marca', 'genero', 'orden'].forEach((c) => $(c).addEventListener('change', render));
['min', 'max'].forEach((c) => $(c).addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 300); }));
$('limpiar').addEventListener('click', () => { campos.forEach((c) => { $(c).value = ''; }); render(); });
$('b-filtros').addEventListener('click', () => $('filtros').classList.toggle('abierto'));
render();
