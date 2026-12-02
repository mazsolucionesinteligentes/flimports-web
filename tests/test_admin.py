"""Prueba del panel con Supabase simulado: login, todas las pestañas, pago, lista al proveedor, mercadería y entrega."""
import pathlib, subprocess, sys, time
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FAKE = (RAIZ / "tests/fake_supabase.js").read_text()
TABS = ["resumen", "pedidos", "pagos", "clientes", "proveedores", "mercaderia", "facturacion", "finanzas", "historial", "ranking", "productos", "config"]

srv = subprocess.Popen([sys.executable, "-m", "http.server", "8766"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errores = []
try:
    with sync_playwright() as p:
        nav = p.chromium.launch(channel="chrome")
        for ancho, alto in [(1366, 860), (390, 844)]:
            pag = nav.new_page(viewport={"width": ancho, "height": alto}, bypass_csp=True)  # wait_for_function usa eval
            pag.on("pageerror", lambda e: errores.append(f"{ancho} pageerror {e}"))
            pag.on("console", lambda m: m.type == "error" and errores.append(f"{ancho} console {m.text}"))
            pag.route("**/vendor/supabase.mjs", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
            pag.goto("http://localhost:8766/admin/")
            pag.fill("input[name=usuario]", "prueba")
            pag.fill("input[name=clave]", "x")      # el falso no valida nada
            pag.click("#f-login button")
            pag.wait_for_selector("#nav a", state="attached")
            for t in TABS:
                pag.evaluate(f"location.hash = '{t}'")
                pag.wait_for_function("!document.querySelector('#vista .cargando')", timeout=8000)
                txt = pag.inner_text("#vista")
                if "No se pudo cargar" in txt: errores.append(f"{ancho} {t}: {txt[:200]}")
                pag.screenshot(path=str(RAIZ / f"tests/capturas/admin-{t}-{ancho}.png"), full_page=True)
            if ancho == 1366:
                # Pago: FL-00002 debe pasar a seña pagada
                pag.evaluate("location.hash = 'pagos'"); pag.wait_for_selector("[data-cobrar='2']")
                pag.fill("[data-monto='2']", "95000"); pag.click("[data-cobrar='2']"); time.sleep(0.5)
                assert pag.evaluate("__db.pedidos[1].estado") == "sena_pagada", pag.evaluate("__db.pedidos[1]")
                # Lista al proveedor: Sauvage sumado = 3
                pag.evaluate("location.hash = 'proveedores'"); pag.wait_for_selector("#b-marcar")
                assert "3 x Sauvage EDT 100ml" in pag.input_value("#txt-0"), pag.input_value("#txt-0")
                pag.click("#b-marcar"); pag.click("dialog [data-si]"); time.sleep(0.5)
                assert pag.evaluate("__db.pedidos.every(p => p.estado === 'pedido_al_proveedor')")
                # Mercadería: llegó todo → listos → entregar FL-00001
                pag.evaluate("location.hash = 'mercaderia'"); pag.wait_for_selector("#b-todo")
                pag.click("#b-todo"); pag.wait_for_selector("#b-listos"); pag.click("#b-listos")
                pag.wait_for_selector("[data-entregar='1']"); pag.click("[data-entregar='1']"); time.sleep(0.5)
                assert pag.evaluate("__db.pedidos[0].estado") == "entregado"
                # Detalle del pedido abre y muestra WhatsApp
                pag.evaluate("location.hash = 'pedidos'"); pag.wait_for_selector("tr[data-id='2']")
                pag.click("tr[data-id='2'] td:nth-child(2)"); pag.wait_for_selector("dialog .btn.wa")
                pag.click("dialog [data-cerrar]")
                # Producto: cambiar precio rápido
                pag.evaluate("location.hash = 'productos'"); pag.wait_for_selector("[data-campo='precio'][data-rapido='1']")
                pag.fill("[data-campo='precio'][data-rapido='1']", "120000"); pag.press("[data-campo='precio'][data-rapido='1']", "Tab"); time.sleep(0.4)
                assert pag.evaluate("__db.productos[0].precio") == 120000
                print("flujo completo OK")
            pag.close()
        # Verificación en 2 pasos: primera vez muestra el QR; código malo da error; el bueno entra
        pag = nav.new_page(viewport={"width": 1366, "height": 860})
        pag.on("pageerror", lambda e: errores.append(f"2p pageerror {e}"))
        pag.on("console", lambda m: m.type == "error" and errores.append(f"2p console {m.text}"))
        pag.add_init_script("window.__aal = 'aal1'")
        pag.route("**/vendor/supabase.mjs", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
        pag.goto("http://localhost:8766/admin/")
        pag.fill("input[name=usuario]", "prueba"); pag.fill("input[name=clave]", "x"); pag.click("#f-login button")
        pag.wait_for_selector(".dp-fondo .dp-qr")
        assert "SECRETOPRUEBA" in pag.inner_text(".dp-caja") or pag.locator("code").count() == 1
        assert pag.is_hidden("#v-app"), "el panel no puede verse antes del código"
        pag.fill("input[name=codigo]", "000000"); pag.click(".dp-btn"); pag.wait_for_selector(".dp-error:not([hidden])")
        pag.fill("input[name=codigo]", "123456"); pag.click(".dp-btn")
        pag.wait_for_selector("#nav a", state="attached"); assert pag.locator(".dp-fondo").count() == 0
        # librerías locales con SRI: la de Excel carga bien
        assert pag.evaluate("import('/vendor/xlsx.mjs').then(m => typeof m.default.utils.book_new)") == "function"
        print("2 pasos OK")
        pag.close()
        nav.close()
finally:
    srv.terminate()
print("ERRORES:", errores or "ninguno")
