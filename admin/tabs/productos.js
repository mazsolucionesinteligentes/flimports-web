// Productos: buscar, filtrar, editar (foto, categoría, marca, costo, precio), alta/baja; precios por margen; categorías.
import { sb, esc, pesos, num, modal, aviso, confirmar, ocupado, sinTildes, tarjeta, RAIZ } from '../comun.js';

const slugify = (s) => sinTildes(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
const GENEROS = ['', 'Femenino', 'Masculino', 'Unisex'];
let prods = [], cats = [], provs = [];

export async function render(el) {
  el.innerHTML = `<div class="cab-vista"><h1>Productos</h1><div class="fila-botones">
      <button class="btn oro" id="b-nuevo" type="button">+ Nuevo producto</button>
      <button class="btn gris" id="b-precios" type="button">Actualizar precios por margen</button>
      <button class="btn gris" id="b-cats" type="button">Categorías</button></div></div>
    <div id="kpis"></div>
    <div class="filtros-barra"><input type="search" id="q" placeholder="Buscar por nombre, marca o código…">
      <select id="f-cat"><option value="">Todas las categorías</option></select>
      <select id="f-estado"><option value="">Todos</option><option value="si">Visibles en la web</option><option value="no">Ocultos</option><option value="sincosto">Sin costo cargado</option><option value="sinfoto">Sin foto</option><option value="dest">Destacados</option></select></div>
    <div id="lista"><p class="cargando">Cargando…</p></div>`;
  el.querySelector('#q').oninput = () => pintar(el);
  el.querySelector('#f-cat').onchange = () => pintar(el);
  el.querySelector('#f-estado').onchange = () => pintar(el);
  el.querySelector('#b-nuevo').onclick = () => editar(null, el);
  el.querySelector('#b-precios').onclick = () => precios(el);
  el.querySelector('#b-cats').onclick = () => categorias(el);
  el.addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-prod]');
    if (tr && !e.target.closest('input,button,a')) editar(prods.find((p) => p.id === Number(tr.dataset.prod)), el);
  });
  el.addEventListener('change', async (e) => {
    const i = e.target;
    if (!i.dataset.rapido) return;
    const id = Number(i.dataset.rapido);
    const val = i.type === 'checkbox' ? i.checked : num(i.value);
    const { error } = await sb.from('productos').update({ [i.dataset.campo]: val, actualizado: new Date().toISOString() }).eq('id', id);
    if (error) return aviso(error.message, 'mal');
    Object.assign(prods.find((p) => p.id === id), { [i.dataset.campo]: val });
    aviso('Guardado');
  });
  await cargar(el);
}

async function cargar(el) {
  const [a, b, c] = await Promise.all([sb.from('productos').select('*').order('nombre'), sb.from('categorias').select('*').order('orden'), sb.from('proveedores').select('*').order('nombre')]);
  prods = a.data || []; cats = b.data || []; provs = c.data || [];
  const sel = el.querySelector('#f-cat');
  const v = sel.value;
  sel.innerHTML = '<option value="">Todas las categorías</option>' + opcionesCat();
  sel.value = v;
  pintar(el);
}

const opcionesCat = (actual) => cats.filter((c) => !c.padre_id).map((c) => `<option value="${c.id}" ${c.id === actual ? 'selected' : ''}>${esc(c.nombre)}</option>`
  + cats.filter((s) => s.padre_id === c.id).map((s) => `<option value="${s.id}" ${s.id === actual ? 'selected' : ''}>&nbsp;&nbsp;↳ ${esc(s.nombre)}</option>`).join('')).join('');
const nombreCat = (id) => { const c = cats.find((x) => x.id === id); if (!c) return '—'; const p = cats.find((x) => x.id === c.padre_id); return p ? `${p.nombre} › ${c.nombre}` : c.nombre; };

function pintar(el) {
  const q = sinTildes(el.querySelector('#q').value);
  const cat = Number(el.querySelector('#f-cat').value) || null;
  const est = el.querySelector('#f-estado').value;
  const enCat = (p) => !cat || p.categoria_id === cat || cats.find((c) => c.id === p.categoria_id)?.padre_id === cat;
  const lista = prods.filter((p) => enCat(p) && (!q || sinTildes(`${p.nombre} ${p.marca} ${p.codigo_proveedor}`).includes(q))
    && ({ '': true, si: p.disponible, no: !p.disponible, sincosto: p.costo == null, sinfoto: !p.imagen_url, dest: p.destacado }[est]));
  el.querySelector('#kpis').innerHTML = `<div class="kpis">${tarjeta('Productos', prods.length, `${prods.filter((p) => p.disponible).length} visibles en la web`)}
    ${tarjeta('Sin costo', prods.filter((p) => p.costo == null).length, 'cargalo para ver la ganancia', prods.some((p) => p.costo == null) ? 'mal' : 'bien')}
    ${tarjeta('Sin foto', prods.filter((p) => !p.imagen_url).length)}</div>`;
  el.querySelector('#lista').innerHTML = lista.length ? `<p class="muted">${lista.length} producto(s). Precio, costo y "visible" se guardan al cambiarlos; tocá la fila para editar todo.</p>
    <div class="tabla-wrap"><table><thead><tr><th></th><th>Producto</th><th>Categoría</th><th class="n">Costo</th><th class="n">Precio</th><th class="n">Margen</th><th>Visible</th><th>Dest.</th></tr></thead><tbody>
    ${lista.map((p) => `<tr class="clic" data-prod="${p.id}"><td><img src="${esc(p.imagen_url || RAIZ + 'img/sin-foto.svg')}" alt="" width="44" height="44" style="object-fit:cover;border-radius:6px;background:#fff" loading="lazy"></td>
      <td><b>${esc(p.nombre)}</b><br><small class="muted">${esc(p.marca)}${p.genero ? ' · ' + esc(p.genero) : ''}</small></td><td>${esc(nombreCat(p.categoria_id))}</td>
      <td class="n"><input type="number" min="0" value="${p.costo ?? ''}" data-rapido="${p.id}" data-campo="costo" style="width:110px" aria-label="Costo"></td>
      <td class="n"><input type="number" min="0" value="${num(p.precio)}" data-rapido="${p.id}" data-campo="precio" style="width:110px" aria-label="Precio"></td>
      <td class="n">${p.costo ? Math.round(100 * (num(p.precio) - num(p.costo)) / num(p.costo)) + '%' : '—'}</td>
      <td><input type="checkbox" ${p.disponible ? 'checked' : ''} data-rapido="${p.id}" data-campo="disponible" style="width:22px;height:22px" aria-label="Visible"></td>
      <td><input type="checkbox" ${p.destacado ? 'checked' : ''} data-rapido="${p.id}" data-campo="destacado" style="width:22px;height:22px" aria-label="Destacado"></td></tr>`).join('')}
    </tbody></table></div>` : '<div class="caja vacio">No hay productos con esos filtros.</div>';
}

async function subirFoto(file) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ruta = `panel/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await sb.storage.from('productos').upload(ruta, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return sb.storage.from('productos').getPublicUrl(ruta).data.publicUrl;
}

function editar(p, el) {
  const n = p || { nombre: '', marca: '', genero: '', descripcion: '', precio: '', costo: null, categoria_id: cats[0]?.id, proveedor_id: provs[0]?.id, codigo_proveedor: '', imagen_url: '', galeria: [], disponible: true, destacado: false };
  const dolar = localStorage.getItem('fl_dolar') || '', margen = localStorage.getItem('fl_margen') || '40';
  const d = modal(p ? 'Editar producto' : 'Nuevo producto', `<form id="f-prod">
    <div class="dos-col"><div>
      <label>Nombre<input name="nombre" required value="${esc(n.nombre)}"></label>
      <div class="dos-col" style="gap:10px"><label>Marca<input name="marca" value="${esc(n.marca)}" list="marcas"></label>
        <label>Género<select name="genero">${GENEROS.map((g) => `<option value="${g}" ${g === n.genero ? 'selected' : ''}>${g || '—'}</option>`).join('')}</select></label></div>
      <datalist id="marcas">${[...new Set(prods.map((x) => x.marca).filter(Boolean))].sort().map((m) => `<option>${esc(m)}</option>`).join('')}</datalist>
      <label>Categoría<select name="categoria_id">${opcionesCat(n.categoria_id)}</select></label>
      <div class="dos-col" style="gap:10px"><label>Proveedor<select name="proveedor_id"><option value="">—</option>${provs.map((x) => `<option value="${x.id}" ${x.id === n.proveedor_id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
        <label>Código del proveedor<input name="codigo_proveedor" value="${esc(n.codigo_proveedor || '')}"></label></div>
      <label>Descripción<textarea name="descripcion" rows="5">${esc(n.descripcion)}</textarea></label>
    </div><div>
      <img id="prev" src="${esc(n.imagen_url || RAIZ + 'img/sin-foto.svg')}" alt="" style="width:100%;max-height:260px;object-fit:contain;background:#fff;border-radius:10px">
      <label style="margin-top:8px">Foto (subir archivo)<input type="file" name="foto" accept="image/*"></label>
      <label>…o link de la foto<input name="imagen_url" value="${esc(n.imagen_url)}" placeholder="https://…"></label>
      <div class="caja" style="padding:12px"><h3>Calculadora de precio</h3>
        <div class="dos-col" style="gap:8px"><label>Costo en US$<input id="c-usd" type="number" min="0" step="0.01"></label><label>Dólar hoy<input id="c-dolar" type="number" min="0" value="${esc(dolar)}"></label></div>
        <label>Margen %<input id="c-margen" type="number" min="0" value="${esc(margen)}"></label>
        <p class="muted" id="c-res">Costo × dólar = costo en pesos; + margen = precio (redondeado a $100).</p>
        <button class="btn gris chico-btn" id="c-usar" type="button">Usar estos valores</button></div>
      <div class="dos-col" style="gap:10px"><label>Costo ($)<input name="costo" type="number" min="0" value="${n.costo ?? ''}"></label>
        <label>Precio de venta ($)<input name="precio" type="number" min="0" required value="${n.precio}"></label></div>
      <label class="check"><input type="checkbox" name="disponible" ${n.disponible ? 'checked' : ''}> Visible en la web</label>
      <label class="check"><input type="checkbox" name="destacado" ${n.destacado ? 'checked' : ''}> Destacado en el inicio</label>
    </div></div>
    <div class="fila-botones" style="justify-content:space-between;margin-top:8px"><button class="btn oro grande" type="submit">Guardar</button>
      ${p ? `<span class="fila-botones"><a class="btn gris" href="${RAIZ}producto/?id=${p.id}" target="_blank" rel="noopener">Ver en la web ↗</a><button class="btn rojo" id="b-borrar" type="button">Borrar</button></span>` : ''}</div></form>`);
  const f = d.querySelector('#f-prod');
  const calc = () => {
    const usd = num(d.querySelector('#c-usd').value), dol = num(d.querySelector('#c-dolar').value), m = num(d.querySelector('#c-margen').value);
    if (!usd || !dol) return null;
    const costo = Math.round(usd * dol), precio = Math.ceil((costo * (1 + m / 100)) / 100) * 100;
    d.querySelector('#c-res').innerHTML = `Costo <b>${pesos(costo)}</b> → precio <b>${pesos(precio)}</b>`;
    return { costo, precio };
  };
  ['#c-usd', '#c-dolar', '#c-margen'].forEach((s) => { d.querySelector(s).oninput = calc; });
  d.querySelector('#c-usar').onclick = () => {
    const r = calc();
    if (!r) return aviso('Poné costo en US$ y dólar', 'mal');
    localStorage.setItem('fl_dolar', d.querySelector('#c-dolar').value);
    localStorage.setItem('fl_margen', d.querySelector('#c-margen').value);
    f.costo.value = r.costo; f.precio.value = r.precio;
  };
  f.foto.onchange = () => { if (f.foto.files[0]) d.querySelector('#prev').src = URL.createObjectURL(f.foto.files[0]); };
  f.imagen_url.onchange = () => { if (f.imagen_url.value) d.querySelector('#prev').src = f.imagen_url.value; };
  f.onsubmit = async (e) => {
    e.preventDefault();
    await ocupado(f.querySelector('[type=submit]'), async () => {
      let imagen = f.imagen_url.value.trim();
      if (f.foto.files[0]) imagen = await subirFoto(f.foto.files[0]);
      const datos = { nombre: f.nombre.value.trim(), marca: f.marca.value.trim(), genero: f.genero.value, descripcion: f.descripcion.value.trim(),
        categoria_id: Number(f.categoria_id.value) || null, proveedor_id: Number(f.proveedor_id.value) || null, codigo_proveedor: f.codigo_proveedor.value.trim() || null,
        costo: f.costo.value === '' ? null : num(f.costo.value), precio: num(f.precio.value), imagen_url: imagen,
        disponible: f.disponible.checked, destacado: f.destacado.checked, actualizado: new Date().toISOString() };
      const r = p ? await sb.from('productos').update(datos).eq('id', p.id)
        : await sb.from('productos').insert({ ...datos, slug: `${slugify(datos.nombre)}-${Date.now().toString(36)}` });
      if (r.error) throw r.error;
    });
    aviso('Producto guardado');
    d.close();
    cargar(el);
  };
  d.querySelector('#b-borrar')?.addEventListener('click', async () => {
    if (!(await confirmar(`¿Borrar "${esc(p.nombre)}"? Los pedidos viejos lo conservan. Si solo querés que no se vea, destildá "Visible".`, 'Borrar producto'))) return;
    const { error } = await sb.from('productos').delete().eq('id', p.id);
    if (error) return aviso(error.message, 'mal');
    aviso('Producto borrado'); d.close(); cargar(el);
  });
}

function precios(el) {
  const conCosto = prods.filter((p) => p.costo != null);
  const d = modal('Actualizar precios por margen', `<p>Recalcula el precio de los productos que tienen costo cargado: <b>precio = costo + margen</b>, redondeado a $100.</p>
    <div class="dos-col"><label>Margen %<input id="m" type="number" min="0" value="${esc(localStorage.getItem('fl_margen') || '40')}"></label>
    <label>Categoría<select id="mc"><option value="">Todas</option>${opcionesCat()}</select></label></div>
    <label>Si cambió el dólar, multiplicar el costo por (opcional, ej. 1.05 = +5%)<input id="mf" type="number" step="0.01" min="0" value="1"></label>
    <div id="prev-precios" class="muted"></div><button class="btn oro grande" id="ok" type="button">Aplicar</button>`);
  const elegir = () => {
    const c = Number(d.querySelector('#mc').value) || null;
    return conCosto.filter((p) => !c || p.categoria_id === c || cats.find((x) => x.id === p.categoria_id)?.padre_id === c);
  };
  const nuevo = (p) => { const costo = Math.round(num(p.costo) * (num(d.querySelector('#mf').value) || 1));
    return { costo, precio: Math.ceil((costo * (1 + num(d.querySelector('#m').value) / 100)) / 100) * 100 }; };
  const vista = () => { const l = elegir();
    d.querySelector('#prev-precios').innerHTML = `${l.length} producto(s) con costo (${prods.length - conCosto.length} sin costo no se tocan).<br>`
      + l.slice(0, 5).map((p) => `${esc(p.nombre)}: ${pesos(p.precio)} → <b>${pesos(nuevo(p).precio)}</b>`).join('<br>') + (l.length > 5 ? '<br>…' : ''); };
  d.querySelectorAll('input,select').forEach((i) => { i.oninput = vista; i.onchange = vista; });
  vista();
  d.querySelector('#ok').onclick = async (e) => {
    const l = elegir();
    if (!l.length) return aviso('No hay productos con costo', 'mal');
    await ocupado(e.target, async () => {
      for (const p of l) {
        const x = nuevo(p);
        const { error } = await sb.from('productos').update({ ...x, actualizado: new Date().toISOString() }).eq('id', p.id);
        if (error) throw error;
      }
    });
    localStorage.setItem('fl_margen', d.querySelector('#m').value);
    aviso(`${l.length} precios actualizados`); d.close(); cargar(el);
  };
}

function categorias(el) {
  const d = modal('Categorías', '<div id="cc"></div>');
  const pintarC = () => {
    d.querySelector('#cc').innerHTML = `<p class="muted">Las subcategorías aparecen adentro de su categoría en la web.</p>
      <div class="tabla-wrap"><table><thead><tr><th>Nombre</th><th>Dentro de</th><th class="n">Orden</th><th class="n">Productos</th><th></th></tr></thead><tbody>
      ${cats.map((c) => `<tr><td><input value="${esc(c.nombre)}" data-cat="${c.id}" data-campo="nombre"></td>
        <td><select data-cat="${c.id}" data-campo="padre_id"><option value="">— (es categoría)</option>${cats.filter((x) => !x.padre_id && x.id !== c.id).map((x) => `<option value="${x.id}" ${x.id === c.padre_id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></td>
        <td class="n"><input type="number" value="${c.orden}" data-cat="${c.id}" data-campo="orden" style="width:80px"></td><td class="n">${prods.filter((p) => p.categoria_id === c.id).length}</td>
        <td><button class="link rojo" data-borrar-cat="${c.id}" type="button">Borrar</button></td></tr>`).join('')}</tbody></table></div>
      <form id="f-cat" class="fila-botones" style="margin-top:12px"><input name="nombre" placeholder="Nueva categoría" required style="max-width:240px">
        <select name="padre" style="max-width:240px"><option value="">— (es categoría)</option>${cats.filter((x) => !x.padre_id).map((x) => `<option value="${x.id}">dentro de ${esc(x.nombre)}</option>`).join('')}</select>
        <button class="btn gris" type="submit">Agregar</button></form>`;
    d.querySelectorAll('[data-cat]').forEach((i) => { i.onchange = async () => {
      const v = i.dataset.campo === 'nombre' ? i.value.trim() : (Number(i.value) || (i.dataset.campo === 'orden' ? 0 : null));
      const { error } = await sb.from('categorias').update({ [i.dataset.campo]: v }).eq('id', i.dataset.cat);
      if (error) return aviso(error.message, 'mal');
      Object.assign(cats.find((c) => c.id === Number(i.dataset.cat)), { [i.dataset.campo]: v });
      aviso('Guardado'); }; });
    d.querySelectorAll('[data-borrar-cat]').forEach((b) => { b.onclick = async () => {
      if (!(await confirmar('¿Borrar la categoría? Sus subcategorías también se borran y los productos quedan sin categoría.', 'Borrar'))) return;
      const { error } = await sb.from('categorias').delete().eq('id', b.dataset.borrarCat);
      if (error) return aviso(error.message, 'mal');
      await cargar(el); pintarC(); }; });
    d.querySelector('#f-cat').onsubmit = async (e) => {
      e.preventDefault();
      const nombre = e.target.nombre.value.trim();
      const { error } = await sb.from('categorias').insert({ nombre, slug: slugify(nombre) || `cat-${Date.now()}`, padre_id: Number(e.target.padre.value) || null });
      if (error) return aviso(error.code === '23505' ? 'Ya existe una categoría con ese nombre' : error.message, 'mal');
      await cargar(el); pintarC(); };
  };
  d.addEventListener('close', () => cargar(el));
  pintarC();
}
