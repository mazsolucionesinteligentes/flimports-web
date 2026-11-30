// Carrito en el navegador: [{id, cantidad}]. Los precios NO se guardan acá (se leen siempre de la base).
const CLAVE = 'fl_carrito';

export function leer() {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE) || '[]');
    return Array.isArray(c) ? c.filter((x) => x && Number.isInteger(x.id) && x.cantidad > 0) : [];
  } catch { return []; }
}

function guardar(c) {
  localStorage.setItem(CLAVE, JSON.stringify(c));
  window.dispatchEvent(new CustomEvent('carrito'));
}

export function agregar(id, cantidad = 1) {
  const c = leer();
  const it = c.find((x) => x.id === id);
  if (it) it.cantidad = Math.min(20, it.cantidad + cantidad);
  else c.push({ id, cantidad: Math.min(20, cantidad) });
  guardar(c);
}

export function cambiar(id, cantidad) {
  const c = leer().map((x) => (x.id === id ? { ...x, cantidad: Math.max(1, Math.min(20, cantidad)) } : x));
  guardar(c);
}

export function quitar(id) { guardar(leer().filter((x) => x.id !== id)); }
export function vaciar() { guardar([]); }
export function cantidadTotal() { return leer().reduce((a, x) => a + x.cantidad, 0); }
