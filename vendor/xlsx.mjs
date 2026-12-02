// SheetJS 0.18.5 guardado dentro del sitio (npm, integridad verificada) y fijado con SRI. Solo se usa para EXPORTAR.
const ARCHIVO = new URL('./xlsx-0.18.5.js', import.meta.url).href;
const SRI = 'sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw';

if (!window.XLSX?.utils) {
  await new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = ARCHIVO; s.integrity = SRI; s.crossOrigin = 'anonymous';
    s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar la librería de Excel'));
    document.head.append(s);
  });
}
export default window.XLSX;
