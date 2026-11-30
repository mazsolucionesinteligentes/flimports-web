// Ciclos de pedido por fecha del mes (hora Argentina, UTC-3 fijo):
// 1–10 → N=1, 11–20 → N=2, 21–fin de mes → N=3. Cierre: 23:59:59 del último día. Espejo de ciclo_de() en SQL.
const OFF = 3 * 3600e3;                       // Argentina = UTC-3 todo el año

function partesAR(t) {
  const d = new Date(t.getTime() - OFF);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}
const diasDelMes = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const dosDig = (n) => String(n).padStart(2, '0');

function armar(y, m, n) {
  const ini = n === 1 ? 1 : n === 2 ? 11 : 21;
  const fin = n === 1 ? 10 : n === 2 ? 20 : diasDelMes(y, m);
  return {
    codigo: `${y}-${dosDig(m)}-${n}`,
    inicio: new Date(Date.UTC(y, m - 1, ini, 0, 0, 0) + OFF),
    cierre: new Date(Date.UTC(y, m - 1, fin, 23, 59, 59) + OFF),
    diaInicio: { y, m, d: ini }, diaCierre: { y, m, d: fin },
  };
}

/** Ciclo al que pertenece un instante (por defecto, ahora). */
export function ciclo(t = new Date()) {
  const { y, m, d } = partesAR(t);
  return armar(y, m, d <= 10 ? 1 : d <= 20 ? 2 : 3);
}

/** Ciclo a partir de su código 'AAAA-MM-N'. */
export function cicloDeCodigo(codigo) {
  const [y, m, n] = codigo.split('-').map(Number);
  return armar(y, m, n);
}

/** Ciclo anterior / siguiente. */
export function cicloVecino(codigo, paso) {
  let [y, m, n] = codigo.split('-').map(Number);
  n += paso;
  if (n > 3) { n = 1; m += 1; if (m > 12) { m = 1; y += 1; } }
  if (n < 1) { n = 3; m -= 1; if (m < 1) { m = 12; y -= 1; } }
  return armar(y, m, n);
}

/** Fecha de llegada estimada: cierre + días (mínimo y máximo). */
export function llegada(c, min = 3, max = 4) {
  const dia = 24 * 3600e3;
  return { desde: new Date(c.cierre.getTime() + min * dia), hasta: new Date(c.cierre.getTime() + max * dia) };
}

/** 'dd/mm' en hora Argentina. */
export function fechaCorta(t) {
  const { m, d } = partesAR(t);
  return `${dosDig(d)}/${dosDig(m)}`;
}

/** 'dd/mm/aaaa' en hora Argentina. */
export function fechaLarga(t) {
  const { y, m, d } = partesAR(t);
  return `${dosDig(d)}/${dosDig(m)}/${y}`;
}

/** Nombre legible: 'Ciclo 1 · Diciembre 2026 (01/12 al 10/12)'. */
export function nombreCiclo(c) {
  const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre',
    'Noviembre', 'Diciembre'];
  const [y, m, n] = c.codigo.split('-').map(Number);
  return `${meses[m - 1]} ${y} · ${n}° pedido (${fechaCorta(c.inicio)} al ${fechaCorta(c.cierre)})`;
}

/** Texto del tiempo que falta: {d, h, m, s, total}. */
export function falta(hasta, ahora = new Date()) {
  const total = Math.max(0, hasta.getTime() - ahora.getTime());
  const s = Math.floor(total / 1000);
  return { total, d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
}
