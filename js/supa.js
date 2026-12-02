// Cliente Supabase para la web pública (solo lectura del catálogo + funciones crear_pedido / ver_pedido).
import { createClient } from '../vendor/supabase.mjs';

export const RAIZ = new URL('../', import.meta.url).href;      // raíz del sitio (funciona en subcarpeta o dominio)
const cfg = await (await fetch(RAIZ + 'supabase.json')).json();
export const sb = createClient(cfg.url, cfg.anon, { auth: { persistSession: false } });
