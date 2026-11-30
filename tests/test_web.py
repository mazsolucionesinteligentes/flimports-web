"""Prueba la web pública local contra el Supabase real. Usa: python3 tests/test_web.py <carpeta_capturas>
Hace una compra de prueba (cliente 'TEST Borrar', tel 1100000000) — se borra antes de lanzar."""
import os, subprocess, sys, time, pathlib
from playwright.sync_api import sync_playwright

if os.environ.get("FL_PEDIDOS_DE_PRUEBA") != "1":
    sys.exit("Esta prueba crea pedidos en la base REAL (la tienda ya está en uso). Corré con FL_PEDIDOS_DE_PRUEBA=1 y borrá los pedidos TEST después.")

RAIZ = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp")
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765", "-d", str(RAIZ)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
BASE = "http://localhost:8765/"
errores = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        for nombre, vp in [("compu", {"width": 1366, "height": 900}), ("celu", {"width": 390, "height": 844})]:
            ctx = b.new_context(viewport=vp)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errores.append(f"{nombre}: {e}"))
            pg.on("console", lambda m: m.type == "error" and errores.append(f"{nombre} consola: {m.text}"))
            pg.goto(BASE); pg.wait_for_selector(".item", timeout=20000)
            assert "cierra en" in pg.inner_text("#franja")
            pg.screenshot(path=str(OUT / f"inicio-{nombre}.png"))
            pg.goto(BASE + "catalogo/?q=sauvage"); pg.wait_for_selector("#resultados:has-text('producto')")
            n_sauvage = pg.locator(".item").count()
            pg.goto(BASE + "catalogo/"); pg.wait_for_selector(".item")
            total = pg.locator(".item").count()
            assert total >= 80, total
            if pg.is_visible("#b-filtros"):
                pg.click("#b-filtros")
            pg.select_option("#genero", "Femenino"); time.sleep(0.3)
            fem = pg.locator(".item").count()
            assert 0 < fem < total, fem
            pg.screenshot(path=str(OUT / f"catalogo-{nombre}.png"))
            pg.goto(BASE + "catalogo/"); pg.wait_for_selector(".item")
            pg.locator(".item-link").first.click(); pg.wait_for_selector("#agregar")
            pg.click("#mas"); pg.click("#agregar")
            pg.screenshot(path=str(OUT / f"producto-{nombre}.png"))
            pg.goto(BASE + "carrito/"); pg.wait_for_selector("#f")
            assert pg.locator(".linea").count() == 1
            pg.fill("input[name=nombre]", "TEST Borrar"); pg.fill("input[name=telefono]", "11 0000-0000")
            pg.check("input[value=sena]")
            pg.screenshot(path=str(OUT / f"carrito-{nombre}.png"), full_page=True)
            pg.click("#b-confirmar"); pg.wait_for_selector(".numero", timeout=20000)
            numero = pg.inner_text(".numero")
            assert numero.startswith("FL-"), numero
            pg.screenshot(path=str(OUT / f"confirmado-{nombre}.png"), full_page=True)
            pg.goto(BASE + f"seguimiento/?n={numero}"); pg.wait_for_selector(".linea-tiempo", timeout=20000)
            assert "Pedido recibido" in pg.inner_text(".linea-tiempo")
            pg.screenshot(path=str(OUT / f"seguimiento-{nombre}.png"), full_page=True)
            print(nombre, "OK · pedido", numero, "· catálogo", total, "· femeninos", fem, "· sauvage", n_sauvage)
            ctx.close()
        b.close()
finally:
    srv.terminate()
print("ERRORES:", errores or "ninguno")
