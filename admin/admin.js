// Panel FL Imports: login + menú de pestañas. Cada pestaña es un módulo en tabs/<id>.js con `export async function render(el)`.
import { sb, aviso } from './comun.js';
import { dosPasos, vigilarInactividad } from './seguridad.js';

const PESTANAS = [
  ['resumen', '📊', 'Resumen'], ['pedidos', '🧾', 'Pedidos'], ['pagos', '💵', 'Pagos'], ['clientes', '👥', 'Clientes'],
  ['proveedores', '📦', 'Lista al proveedor'], ['mercaderia', '🚚', 'Mercadería y entregas'], ['facturacion', '🧮', 'Facturación'],
  ['finanzas', '📈', 'Finanzas'], ['historial', '🗂️', 'Historial'], ['ranking', '🏆', 'Más vendidos'],
  ['productos', '🏷️', 'Productos'], ['config', '⚙️', 'Configuración'],
];
const $ = (id) => document.getElementById(id);

async function mostrar() {
  const { data: { session } } = await sb.auth.getSession();
  // Solo se entra con el código de 6 números del celular (la base rechaza datos de clientes sin él).
  const ok = !!session && await dosPasos(sb);
  $('v-login').hidden = ok;
  $('v-app').hidden = !ok;
  if (ok) { vigilarInactividad(sb, 30, () => { location.hash = ''; mostrar(); }); ir(); }
}

async function ir() {
  const [id] = (location.hash.slice(1) || 'resumen').split('?');
  const tab = PESTANAS.find((p) => p[0] === id) ? id : 'resumen';
  $('nav').innerHTML = PESTANAS.map(([k, i, t]) => `<a href="#${k}" class="${k === tab ? 'activo' : ''}"><span>${i}</span>${t}</a>`).join('');
  $('menu').classList.remove('abierto');
  const vista = $('vista').cloneNode(false);          // contenedor limpio: no arrastra manejadores de otra pestaña
  $('vista').replaceWith(vista);
  vista.innerHTML = '<p class="cargando">Cargando…</p>';
  try {
    const m = await import(`./tabs/${tab}.js`);
    await m.render(vista);
  } catch (e) {
    console.error(e);
    vista.innerHTML = `<div class="caja"><p class="error">No se pudo cargar esta sección: ${String(e.message || e)}</p></div>`;
  }
}

let ultimaTab = '';
window.addEventListener('hashchange', () => {
  const tab = location.hash.slice(1).split('?')[0];
  if (tab !== ultimaTab) { ultimaTab = tab; ir(); }      // cambiar solo el ?c= no recarga la pestaña
});
$('b-menu').onclick = () => $('menu').classList.toggle('abierto');
$('b-salir').onclick = async () => { await sb.auth.signOut(); location.hash = ''; mostrar(); };

$('f-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const u = f.usuario.value.trim();
  const email = u.includes('@') ? u : `${u}@flimports.com.ar`;
  const b = f.querySelector('button');
  b.disabled = true;
  const { error } = await sb.auth.signInWithPassword({ email, password: f.clave.value });
  b.disabled = false;
  if (error) { $('err-login').textContent = 'Usuario o contraseña incorrectos.'; $('err-login').hidden = false; return; }
  aviso('¡Hola!');
  mostrar();
});

ultimaTab = location.hash.slice(1).split('?')[0];
mostrar();
