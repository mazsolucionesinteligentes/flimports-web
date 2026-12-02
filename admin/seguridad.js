// Seguridad del panel: verificación en 2 pasos (código de 6 números en el celular) + cierre por inactividad.
// La base de datos SOLO acepta cambios de sesiones que pasaron el código (aal2), así que una contraseña robada no alcanza.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Pide el código (o vincula el celular la primera vez). Devuelve true si la sesión quedó verificada; false si salió. */
export async function dosPasos(sb) {
  const { data: nivel, error: e1 } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (e1) throw e1;
  if (nivel.currentLevel === 'aal2') return true;

  const { data: fs, error: e2 } = await sb.auth.mfa.listFactors();
  if (e2) throw e2;
  const vinculado = (fs.totp || []).find((f) => f.status === 'verified');
  let factorId, alta = null;
  if (vinculado) {
    factorId = vinculado.id;
  } else {
    for (const f of (fs.all || []).filter((f) => f.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Panel ' + new Date().toISOString().slice(0, 16) });
    if (error) throw error;
    factorId = data.id; alta = data.totp;
  }

  return new Promise((resolver) => {
    const fondo = document.createElement('div');
    fondo.className = 'dp-fondo';
    fondo.innerHTML = `<form class="dp-caja" autocomplete="off">
      <h2>🔐 Verificación en 2 pasos</h2>
      ${alta ? `<p>Para proteger el panel, esta única vez vinculá tu celular:</p>
        <ol><li>Instalá <b>Google Authenticator</b> (o Microsoft Authenticator) en el celu.</li>
        <li>Tocá <b>+</b> → <b>Escanear código QR</b> y escaneá este código:</li></ol>
        <img class="dp-qr" alt="Código QR para vincular el celular" src="${esc(alta.qr_code)}">
        <details><summary>¿No podés escanear?</summary><p>Elegí “Ingresar clave” y escribí: <code>${esc(alta.secret)}</code></p></details>
        <p>Después escribí el código de 6 números que te muestra la app:</p>`
      : `<p>Abrí <b>Google Authenticator</b> en tu celular y escribí el código de 6 números del panel.</p>`}
      <input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="123456" required>
      <p class="dp-error" hidden></p>
      <button type="submit" class="dp-btn">Entrar</button>
      <button type="button" class="dp-link">Salir</button>
      <p class="dp-ayuda">¿Perdiste el celular? Pedile a Matías (MAZ) que te desvincule y lo volvés a vincular.</p>
    </form>`;
    document.body.append(fondo);
    const form = fondo.querySelector('form'), err = fondo.querySelector('.dp-error'), inp = form.codigo;
    inp.focus();
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = form.querySelector('.dp-btn'); b.disabled = true;
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: inp.value });
      b.disabled = false;
      if (error) { err.textContent = 'Código incorrecto o vencido. Probá con el que aparece ahora.'; err.hidden = false; inp.select(); return; }
      fondo.remove(); resolver(true);
    });
    fondo.querySelector('.dp-link').addEventListener('click', async () => { await sb.auth.signOut(); fondo.remove(); resolver(false); });
  });
}

let vigilando = false;
/** Cierra la sesión si no hay actividad durante `minutos`. */
export function vigilarInactividad(sb, minutos, alSalir) {
  if (vigilando) return;
  vigilando = true;
  let ultima = Date.now();
  const toque = () => { ultima = Date.now(); };
  ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove'].forEach((ev) => addEventListener(ev, toque, { passive: true }));
  const revisar = async () => {
    if (Date.now() - ultima < minutos * 60000) return;
    vigilando = false; clearInterval(reloj);
    await sb.auth.signOut();
    alSalir();
  };
  const reloj = setInterval(revisar, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) revisar(); });
}
