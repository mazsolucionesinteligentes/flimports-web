// Configuración: seña, días de llegada, datos de transferencia, contactos, retiro, Instagram, zonas de envío y preguntas frecuentes.
import { sb, esc, num, aviso, ocupado, confirmar, config } from '../comun.js';

export async function render(el) {
  const cfg = await config(true);
  const { data: zonas } = await sb.from('zonas_envio').select('*').order('orden');
  const contactos = Array.isArray(cfg.contactos) ? cfg.contactos : [];
  const faq = Array.isArray(cfg.faq) ? cfg.faq : [];
  el.innerHTML = `<div class="cab-vista"><h1>Configuración</h1></div>
  <form id="f-cfg">
    <div class="dos-col">
      <div class="caja"><h2>Cobro</h2>
        <label>Seña (% del total)<input name="sena_pct" type="number" min="1" max="100" value="${cfg.sena_pct}"></label>
        <label>Alias<input name="alias" value="${esc(cfg.alias)}"></label>
        <label>CBU / CVU<input name="cbu" value="${esc(cfg.cbu)}"></label>
        <label>Titular de la cuenta<input name="titular" value="${esc(cfg.titular)}"></label></div>
      <div class="caja"><h2>Llegada y retiro</h2>
        <div class="dos-col" style="gap:10px"><label>Llega desde (días después del cierre)<input name="llegada_min" type="number" min="0" value="${cfg.llegada_min}"></label>
          <label>hasta<input name="llegada_max" type="number" min="0" value="${cfg.llegada_max}"></label></div>
        <label>Dónde / cómo se retira<textarea name="retiro_texto" rows="3">${esc(cfg.retiro_texto)}</textarea></label>
        <label>Instagram (solo el usuario, sin @)<input name="instagram" value="${esc(cfg.instagram)}"></label></div>
    </div>
    <div class="caja"><h2>WhatsApp de contacto</h2><p class="muted">Aparecen como botones en la web. Número con código de país, ej. 5491112345678.</p>
      <div id="contactos">${contactos.map((c) => filaContacto(c)).join('')}</div>
      <button class="btn gris chico-btn" id="b-mas-contacto" type="button">+ Agregar contacto</button></div>
    <div class="caja"><h2>Preguntas frecuentes</h2><p class="muted">Si la dejás vacía, la web muestra las de siempre.</p>
      <div id="faq">${faq.map((x) => filaFaq(x)).join('')}</div>
      <button class="btn gris chico-btn" id="b-mas-faq" type="button">+ Agregar pregunta</button></div>
    <button class="btn oro grande" type="submit">Guardar configuración</button>
  </form>
  <div class="caja" style="margin-top:16px"><h2>Zonas de envío</h2><p class="muted">El cliente elige una zona y se suma el precio. Precio 0 = "a coordinar".</p>
    <div class="tabla-wrap"><table><thead><tr><th>Zona</th><th class="n">Precio</th><th class="n">Orden</th><th>Activa</th><th></th></tr></thead><tbody>
    ${zonas.map((z) => `<tr><td><input value="${esc(z.nombre)}" data-zona="${z.id}" data-campo="nombre"></td>
      <td class="n"><input type="number" min="0" value="${num(z.precio)}" data-zona="${z.id}" data-campo="precio" style="width:120px"></td>
      <td class="n"><input type="number" value="${z.orden}" data-zona="${z.id}" data-campo="orden" style="width:80px"></td>
      <td><input type="checkbox" ${z.activa ? 'checked' : ''} data-zona="${z.id}" data-campo="activa" style="width:22px;height:22px"></td>
      <td><button class="link rojo" data-borrar-zona="${z.id}" type="button">Borrar</button></td></tr>`).join('')}</tbody></table></div>
    <form id="f-zona" class="fila-botones" style="margin-top:10px"><input name="nombre" placeholder="Ej: CABA" required style="max-width:240px">
      <input name="precio" type="number" min="0" placeholder="Precio" style="max-width:140px"><button class="btn gris" type="submit">Agregar zona</button></form></div>`;

  el.querySelector('#b-mas-contacto').onclick = () => el.querySelector('#contactos').insertAdjacentHTML('beforeend', filaContacto({}));
  el.querySelector('#b-mas-faq').onclick = () => el.querySelector('#faq').insertAdjacentHTML('beforeend', filaFaq({}));
  el.addEventListener('click', (e) => { if (e.target.dataset.quitar !== undefined) e.target.closest('.fila-quitar').remove(); });
  el.querySelector('#f-cfg').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const cts = [...el.querySelectorAll('#contactos .fila-quitar')].map((r) => ({ nombre: r.querySelector('[data-n]').value.trim(), whatsapp: r.querySelector('[data-w]').value.replace(/\D/g, '') })).filter((c) => c.nombre && c.whatsapp);
    const fq = [...el.querySelectorAll('#faq .fila-quitar')].map((r) => ({ p: r.querySelector('[data-p]').value.trim(), r: r.querySelector('[data-r]').value.trim() })).filter((x) => x.p && x.r);
    const datos = { sena_pct: Math.min(100, Math.max(1, num(f.sena_pct.value))), llegada_min: num(f.llegada_min.value), llegada_max: Math.max(num(f.llegada_min.value), num(f.llegada_max.value)),
      alias: f.alias.value.trim(), cbu: f.cbu.value.trim(), titular: f.titular.value.trim(), retiro_texto: f.retiro_texto.value.trim(),
      instagram: f.instagram.value.trim().replace(/^@/, ''), contactos: cts, whatsapp: cts[0]?.whatsapp || '', faq: fq };
    await ocupado(f.querySelector('[type=submit]'), async () => {
      const { error } = await sb.from('config').update(datos).eq('id', 1);
      if (error) throw error;
    });
    aviso('Configuración guardada');
  };
  el.querySelectorAll('[data-zona]').forEach((i) => { i.onchange = async () => {
    const v = i.type === 'checkbox' ? i.checked : (i.dataset.campo === 'nombre' ? i.value.trim() : num(i.value));
    const { error } = await sb.from('zonas_envio').update({ [i.dataset.campo]: v }).eq('id', i.dataset.zona);
    aviso(error ? error.message : 'Zona guardada', error ? 'mal' : 'ok'); }; });
  el.querySelectorAll('[data-borrar-zona]').forEach((b) => { b.onclick = async () => {
    if (!(await confirmar('¿Borrar esta zona? Si ya la usaron pedidos, mejor destildá "Activa".', 'Borrar'))) return;
    const { error } = await sb.from('zonas_envio').delete().eq('id', b.dataset.borrarZona);
    if (error) return aviso(error.message, 'mal');
    render(el); }; });
  el.querySelector('#f-zona').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.from('zonas_envio').insert({ nombre: e.target.nombre.value.trim(), precio: num(e.target.precio.value) });
    if (error) return aviso(error.message, 'mal');
    aviso('Zona agregada'); render(el); };
}

const filaContacto = (c) => `<div class="fila-botones fila-quitar" style="margin-bottom:8px"><input data-n placeholder="Nombre" value="${esc(c.nombre || '')}" style="max-width:200px">
  <input data-w placeholder="5491112345678" value="${esc(c.whatsapp || '')}" style="max-width:240px"><button class="link rojo" data-quitar type="button">Quitar</button></div>`;
const filaFaq = (x) => `<div class="fila-quitar caja" style="padding:12px"><input data-p placeholder="Pregunta" value="${esc(x.p || '')}" style="margin-bottom:6px">
  <textarea data-r rows="2" placeholder="Respuesta">${esc(x.r || '')}</textarea><button class="link rojo" data-quitar type="button">Quitar</button></div>`;
