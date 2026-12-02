// Supabase JS 2.120.0 guardado DENTRO del sitio: bajado del registro oficial de npm, integridad verificada (sha512 del
// paquete) y fijado con SRI. Así el panel no depende de un CDN de terceros que alguien pudiera adulterar.
const ARCHIVO = new URL('./supabase-2.120.0.js', import.meta.url).href;
const SRI = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';

if (!window.supabase?.createClient) {
  await new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = ARCHIVO; s.integrity = SRI; s.crossOrigin = 'anonymous';
    s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar la librería de Supabase (¿archivo alterado?)'));
    document.head.append(s);
  });
}
export const createClient = window.supabase.createClient;
