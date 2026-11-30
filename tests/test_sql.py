"""Pruebas de las funciones públicas contra el Supabase real (como visitante anónimo).
Correr: python3 tests/test_sql.py"""
import json, pathlib, urllib.request, urllib.error

CFG = json.loads((pathlib.Path(__file__).parent.parent / "supabase.json").read_text())
H = {"apikey": CFG["anon"], "Content-Type": "application/json"}


def llamar(metodo, ruta, cuerpo=None):
    req = urllib.request.Request(CFG["url"] + ruta, method=metodo, headers=H,
                                 data=json.dumps(cuerpo).encode() if cuerpo is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read() or "null")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or "null")


def rpc(f, **args):
    return llamar("POST", f"/rest/v1/rpc/{f}", args)


def test_ciclos():
    casos = {"2026-12-01T12:00:00-03:00": "2026-12-1", "2026-12-10T23:59:00-03:00": "2026-12-1",
             "2026-12-11T00:00:00-03:00": "2026-12-2", "2026-12-20T23:59:00-03:00": "2026-12-2",
             "2026-12-21T00:00:00-03:00": "2026-12-3", "2026-12-31T23:59:00-03:00": "2026-12-3",
             "2026-12-11T02:00:00+00:00": "2026-12-1",   # 23:00 del 10 en Argentina
             "2027-02-28T10:00:00-03:00": "2027-02-3"}
    for t, esperado in casos.items():
        st, r = rpc("ciclo_de", t=t)
        assert st == 200 and r == esperado, (t, st, r, esperado)
    for codigo, cierre in {"2026-12-1": "2026-12-10", "2026-12-2": "2026-12-20", "2026-12-3": "2026-12-31",
                           "2027-02-3": "2027-02-28", "2028-02-3": "2028-02-29"}.items():
        st, r = rpc("ciclo_cierre", codigo=codigo)
        assert r == cierre, (codigo, r)


def test_telefono():
    for t in ["+54 9 11 5019-6418", "011 15 5019-6418", "1150196418", "5491150196418", "11 15 50196418"]:
        st, r = rpc("normalizar_tel", t=t)
        assert r == "1150196418", (t, r)


def test_privacidad():
    for tabla in ["pedidos", "clientes", "pagos", "pedido_items", "gastos", "proveedores"]:
        st, r = llamar("GET", f"/rest/v1/{tabla}?select=*&limit=1")
        assert st in (401, 403) or r == [], (tabla, st, r)
    st, r = llamar("POST", "/rest/v1/productos", {"nombre": "x", "precio": 1})
    assert st in (401, 403), ("anon no debe crear productos", st, r)
    st, r = llamar("GET", "/rest/v1/productos?select=id&limit=1")
    assert st == 200, st


def test_pedidos_invalidos():
    st, r = rpc("crear_pedido", d={"nombre": "", "telefono": "1150196418", "items": []})
    assert st == 400 and "nombre" in r["message"], r
    st, r = rpc("crear_pedido", d={"nombre": "Test", "telefono": "1150196418", "items": []})
    assert st == 400 and "vacío" in r["message"], r
    st, r = rpc("crear_pedido", d={"nombre": "Test", "telefono": "1150196418",
                                   "items": [{"producto_id": 999999, "cantidad": 1}]})
    assert st == 400 and "disponible" in r["message"], r
    st, r = rpc("ver_pedido", p_numero="FL-99999", p_telefono="1150196418")
    assert st == 200 and r is None, r


def test_pedido_real(producto_id=None):
    """Necesita un producto disponible: crea un pedido de prueba (TEST) con precio trucado y seña."""
    st, prods = llamar("GET", "/rest/v1/productos?select=id,precio&disponible=eq.true&limit=1")
    if not prods:
        print("  (sin productos todavía: salteo test_pedido_real)")
        return None
    p = prods[0]
    st, r = rpc("crear_pedido", d={"nombre": "TEST Borrar", "telefono": "1100000000", "modo_pago": "sena",
                                   "items": [{"producto_id": p["id"], "cantidad": 2, "precio": 1}]})
    assert st == 200, r
    assert float(r["subtotal"]) == float(p["precio"]) * 2, ("precio trucado no se ignoró", r)
    assert float(r["a_pagar_ahora"]) >= float(r["total"]) / 2, r
    st, v = rpc("ver_pedido", p_numero=r["numero"], p_telefono="+54 9 11 0000-0000")
    assert v and v["estado"] == "pendiente_pago" and v["items"][0]["cantidad"] == 2, v
    st, v = rpc("ver_pedido", p_numero=r["numero"], p_telefono="1199999999")
    assert v is None, "otro teléfono no debe ver el pedido"
    return r["numero"]


if __name__ == "__main__":
    import os
    for nombre, f in list(globals().items()):
        if nombre == "test_pedido_real" and os.environ.get("FL_PEDIDOS_DE_PRUEBA") != "1":
            print("salteo test_pedido_real (crea un pedido en la base real; FL_PEDIDOS_DE_PRUEBA=1 para correrlo)")
            continue
        if nombre.startswith("test_"):
            f()
            print("OK", nombre)
