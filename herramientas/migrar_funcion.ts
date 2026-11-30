// Función TEMPORAL "migrar": copia productos + fotos del Supabase viejo de FL al nuevo. Saltea los ya copiados; máx. 25 por llamada.
// Se borra después de usarla.
const URL_NUEVA = Deno.env.get("SUPABASE_URL")!;
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") ||
  (Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"))[0] as string);
const VIEJA = "https://wsrlkgqxlmjtpssizxon.supabase.co/storage/v1/object/public/productos-imagenes/";
const h: Record<string, string> = SR.startsWith("sb_") ? { apikey: SR } : { apikey: SR, Authorization: `Bearer ${SR}` };

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST", { status: 405 });
  const filas: any[] = await req.json();
  const c = await fetch(`${URL_NUEVA}/rest/v1/productos?select=id`, { headers: h });
  const ya = new Set((await c.json()).map((x: any) => x.id));        // los ya copiados se saltean
  if (ya.size >= 87) return Response.json({ error: "migración completa, no hago nada" }, { status: 409 });
  const log: string[] = [];
  for (const f of filas.filter((x) => !ya.has(x.id)).slice(0, 25)) {
    let img = "";
    if (f.imagen) {
      const r = await fetch(f.imagen.startsWith("http") ? f.imagen : VIEJA + f.imagen);
      if (r.ok) {
        const tipo = r.headers.get("content-type") ?? "image/png";
        const clave = f.imagen.split("/").pop();
        const s = await fetch(`${URL_NUEVA}/storage/v1/object/productos/${clave}`, {
          method: "POST", headers: { ...h, "Content-Type": tipo, "x-upsert": "true" }, body: await r.arrayBuffer() });
        if (s.ok) img = `${URL_NUEVA}/storage/v1/object/public/productos/${clave}`;
        else log.push(`${f.id} foto subida ${s.status}`);
      } else log.push(`${f.id} foto vieja ${r.status}`);
    }
    delete f.imagen;
    f.imagen_url = img;
    const i = await fetch(`${URL_NUEVA}/rest/v1/productos`, {
      method: "POST", headers: { ...h, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(f) });
    if (!i.ok) log.push(`${f.id} insert ${i.status} ${await i.text()}`);
  }
  return Response.json({ ok: true, filas: filas.length, log });
});
