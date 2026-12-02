// Supabase falso en memoria para probar el panel con Playwright (sin red ni contraseñas).
const hoy = new Date();
const ar = new Date(hoy.getTime() - 3 * 3600e3);
const dia = ar.getUTCDate(), n = dia <= 10 ? 1 : dia <= 20 ? 2 : 3;
const CICLO = `${ar.getUTCFullYear()}-${String(ar.getUTCMonth() + 1).padStart(2, '0')}-${n}`;
const t = (h) => new Date(hoy.getTime() - h * 3600e3).toISOString();
const db = window.__db = {
  config: [{ id: 1, sena_pct: 50, llegada_min: 3, llegada_max: 4, whatsapp: '5491100000000', alias: 'fl.imports', cbu: '000', titular: 'Prueba', retiro_texto: 'Zona norte', instagram: 'flimports', faq: [], contactos: [{ nombre: 'Franco', whatsapp: '5491100000000' }] }],
  categorias: [{ id: 1, nombre: 'Perfumería', slug: 'perfumeria', padre_id: null, orden: 1 }, { id: 2, nombre: 'Perfumes', slug: 'perfumes', padre_id: 1, orden: 10 }, { id: 3, nombre: 'Tecnología', slug: 'tecnologia', padre_id: null, orden: 4 }],
  proveedores: [{ id: 1, nombre: 'Elegância', whatsapp: '', notas: '' }],
  productos: [
    { id: 1, nombre: 'Sauvage EDT 100ml', slug: 's', descripcion: '', categoria_id: 2, marca: 'DIOR', genero: 'Masculino', proveedor_id: 1, codigo_proveedor: 'A1', precio: 100000, costo: 60000, imagen_url: '', galeria: [], disponible: true, destacado: true },
    { id: 2, nombre: 'Good Girl 80ml', slug: 'g', descripcion: '', categoria_id: 2, marca: 'CAROLINA HERRERA', genero: 'Femenino', proveedor_id: 1, codigo_proveedor: 'A2', precio: 90000, costo: null, imagen_url: '', galeria: [], disponible: true, destacado: false },
  ],
  zonas_envio: [{ id: 1, nombre: 'Envío (a coordinar)', precio: 0, activa: true, orden: 1 }],
  clientes: [{ id: 1, nombre: 'Ana Pérez', telefono: '1122223333', email: 'ana@x.com', direccion: '', localidad: '', creado: t(50) }, { id: 2, nombre: 'Juan Gómez', telefono: '1144445555', email: '', direccion: 'Calle 1', localidad: 'Tigre', creado: t(40) }],
  pedidos: [
    { id: 1, numero: 'FL-00001', ciclo: CICLO, cliente_id: 1, entrega: 'retiro', zona_id: null, direccion: '', envio: 0, subtotal: 200000, total: 200000, modo_pago: 'total', a_pagar_ahora: 200000, cobrado: 200000, estado: 'pagado', factura_numero: null, factura_fecha: null, notas: '', creado: t(30), actualizado: t(30) },
    { id: 2, numero: 'FL-00002', ciclo: CICLO, cliente_id: 2, entrega: 'envio', zona_id: 1, direccion: 'Calle 1', envio: 0, subtotal: 190000, total: 190000, modo_pago: 'sena', a_pagar_ahora: 95000, cobrado: 0, estado: 'pendiente_pago', factura_numero: null, factura_fecha: null, notas: 'Tocar timbre', creado: t(10), actualizado: t(10) },
  ],
  pedido_items: [
    { id: 1, pedido_id: 1, producto_id: 1, nombre: 'Sauvage EDT 100ml', precio: 100000, costo: 60000, proveedor_id: 1, cantidad: 2, recibidos: 0, entregado: false },
    { id: 2, pedido_id: 2, producto_id: 1, nombre: 'Sauvage EDT 100ml', precio: 100000, costo: 60000, proveedor_id: 1, cantidad: 1, recibidos: 0, entregado: false },
    { id: 3, pedido_id: 2, producto_id: 2, nombre: 'Good Girl 80ml', precio: 90000, costo: null, proveedor_id: 1, cantidad: 1, recibidos: 0, entregado: false },
  ],
  pagos: [{ id: 1, pedido_id: 1, monto: 200000, medio: 'transferencia', comision: 0, fecha: t(29), nota: '' }],
  gastos: [], ciclos: [],
};
const PK = { ciclos: 'codigo' };
const FK = { clientes: 'cliente_id', pedidos: 'pedido_id', productos: 'producto_id', proveedores: 'proveedor_id', categorias: 'categoria_id' };
let sec = 100;
function recalcular(pid) {
  const p = db.pedidos.find((x) => x.id === pid); if (!p) return;
  p.cobrado = db.pagos.filter((x) => x.pedido_id === pid).reduce((a, x) => a + Number(x.monto), 0);
  if (['pendiente_pago', 'sena_pagada', 'pagado'].includes(p.estado)) p.estado = p.cobrado >= p.total ? 'pagado' : p.cobrado > 0 ? 'sena_pagada' : 'pendiente_pago';
}
function relaciones(sel) { const r = []; const re = /(\w+)(!inner)?\(([^()]*)\)/g; let m; while ((m = re.exec(sel))) r.push(m[1]); return r; }
function expandir(tabla, fila, sel) {
  const o = { ...fila };
  for (const rel of relaciones(sel)) {
    if (FK[rel] && rel !== tabla && FK[rel] in fila) o[rel] = db[rel].find((x) => x.id === fila[FK[rel]]) || null;
    else o[rel] = db[rel].filter((x) => x[FK[tabla]] === fila.id).map((x) => ({ ...x }));
  }
  return o;
}
class Q {
  constructor(tabla) { this.t = tabla; this.f = []; this.op = 'select'; this.sel = '*'; }
  select(s = '*') { if (this.op === 'select') this.sel = s; this.ret = true; return this; }
  eq(c, v) { this.f.push((r) => String(r[c]) === String(v)); return this; }
  in(c, vs) { this.f.push((r) => vs.map(String).includes(String(r[c]))); return this; }
  order() { return this; }
  limit() { return this; }
  single() { this.uno = 'single'; return this; }
  maybeSingle() { this.uno = 'maybe'; return this; }
  insert(d) { this.op = 'insert'; this.d = d; return this; }
  update(d) { this.op = 'update'; this.d = d; return this; }
  upsert(d) { this.op = 'upsert'; this.d = d; return this; }
  delete() { this.op = 'delete'; return this; }
  then(ok, mal) { return Promise.resolve().then(() => this.run()).then(ok, mal); }
  run() {
    const T = db[this.t]; const pk = PK[this.t] || 'id';
    const match = () => T.filter((r) => this.f.every((f) => f(r)));
    let data = null;
    if (this.op === 'select') data = match().map((r) => expandir(this.t, r, this.sel));
    if (this.op === 'insert') { data = [].concat(this.d).map((x) => { const r = { id: ++sec, creado: new Date().toISOString(), fecha: new Date().toISOString(), comision: 0, nota: '', ...x }; T.push(r); return r; });
      if (this.t === 'pagos') data.forEach((x) => recalcular(x.pedido_id)); }
    if (this.op === 'update') { data = match(); data.forEach((r) => Object.assign(r, this.d)); }
    if (this.op === 'upsert') { const r = T.find((x) => x[pk] === this.d[pk]); if (r) Object.assign(r, this.d); else T.push({ ...this.d }); data = [this.d]; }
    if (this.op === 'delete') { data = match(); data.forEach((r) => T.splice(T.indexOf(r), 1));
      if (this.t === 'pagos') data.forEach((x) => recalcular(x.pedido_id));
      if (this.t === 'pedidos') data.forEach((p) => { db.pedido_items = db.pedido_items.filter((i) => i.pedido_id !== p.id); db.pagos = db.pagos.filter((i) => i.pedido_id !== p.id); }); }
    if (this.uno) { if (!data.length && this.uno === 'single') return { data: null, error: { message: 'no rows' } }; data = data[0] || null; }
    return { data, error: null };
  }
}
let sesion = null;
export function createClient() {
  return {
    from: (t) => new Q(t),
    rpc: async () => ({ data: null, error: null }),
    auth: {
      getSession: async () => ({ data: { session: sesion } }),
      signInWithPassword: async ({ email }) => { sesion = { user: { email } }; return { data: {}, error: null }; },
      signOut: async () => { sesion = null; return {}; },
      // 2 pasos simulado: window.__aal = 'aal1' fuerza la pantalla de alta; el código válido es 123456
      mfa: {
        getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: window.__aal || 'aal2', nextLevel: 'aal2' }, error: null }),
        listFactors: async () => ({ data: { totp: [], all: [] }, error: null }),
        unenroll: async () => ({ error: null }),
        enroll: async () => ({ data: { id: 'f1', totp: { qr_code: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', secret: 'SECRETOPRUEBA' } }, error: null }),
        challengeAndVerify: async ({ code }) => code === '123456' ? (window.__aal = 'aal2', { error: null }) : ({ error: { message: 'Invalid TOTP code' } }),
      },
    },
    storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: (r) => ({ data: { publicUrl: 'https://x/' + r } }) }) },
  };
}
