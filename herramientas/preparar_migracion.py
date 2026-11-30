"""Lee los productos públicos del Supabase viejo de FL y arma las filas para la función migrar (marca y género por nombre)."""
import json, re, sys, unicodedata, urllib.request
VIEJA = "https://wsrlkgqxlmjtpssizxon.supabase.co/rest/v1/productos?select=id,nombre,precio,descripcion,imagen_url,disponible&order=id"
KEY = "sb_publishable_hRYgVniEZAm_-c66aQnq1A_3KC3Q18M"
MARCAS = ["JEAN PAUL GAULTIER", "CAROLINA HERRERA", "PACO RABANNE", "RABANNE", "GIORGIO ARMANI", "ARMANI",
          "YVES SAINT LAURENT", "YSL", "DOLCE & GABBANA", "DOLCE GABBANA", "HUGO BOSS", "RALPH LAUREN", "CALVIN KLEIN",
          "TOMMY HILFIGER", "AZZARO", "LANCOME", "MONTBLANC", "MONT BLANC", "ISSEY MIYAKE", "NARCISO RODRIGUEZ",
          "ANTONIO BANDERAS", "LATTAFA", "AFNAN", "ARMAF", "AL HARAMAIN", "MAISON ALHAMBRA", "RASASI", "VERSACE",
          "VALENTINO", "DIOR", "CHRISTIAN DIOR", "CHANEL", "PRADA", "GUCCI", "BURBERRY", "GIVENCHY", "KENZO", "LACOSTE",
          "BVLGARI", "CARTIER", "SALVATORE FERRAGAMO", "FERRAGAMO", "MOSCHINO", "XERJOFF", "CREED", "TOM FORD",
          "MARC JACOBS", "VICTORIA'S SECRET", "ARIANA GRANDE", "JIMMY CHOO", "MERCEDES BENZ", "BENTLEY", "DAVIDOFF",
          "BHARARA", "FRENCH AVENUE", "ZIMAYA", "NASEEM", "EMPER", "PARIS CORNER", "ORIENTICA", "MANCERA", "MONTALE"]
MASC = r"\b(UOMO|HOMME|MEN|MAN|MASCULINO|POUR HOMME|HIM|HE)\b"
FEM = r"\b(DONNA|FEMME|WOMAN|WOMEN|FEMENINO|POUR FEMME|HER|SHE|GIRL|MISS|LADY)\b"


def sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", sin_tildes(s).lower()).strip("-")[:80]


req = urllib.request.Request(VIEJA, headers={"apikey": KEY})
filas, usados = [], set()
for p in json.load(urllib.request.urlopen(req)):
    n = sin_tildes(p["nombre"].upper())
    marca = next((m for m in MARCAS if n.startswith(m)), n.split()[0])
    marca = {"CHRISTIAN DIOR": "DIOR", "RABANNE": "PACO RABANNE", "YSL": "YVES SAINT LAURENT", "ARMANI": "GIORGIO ARMANI",
             "MONT BLANC": "MONTBLANC", "DOLCE GABBANA": "DOLCE & GABBANA", "SALVATORE FERRAGAMO": "FERRAGAMO"}.get(marca, marca)
    if n.startswith("EAN PAUL GAULTIER"):          # nombre mal escrito en la web vieja
        marca = "JEAN PAUL GAULTIER"
    genero = ("Unisex" if "UNISEX" in n else "Masculino" if re.search(MASC + r"|\bLE MALE\b|\bLE BEAU\b", n)
              else "Femenino" if re.search(FEM + r"|\bLA BELLE\b|\bCLASSIQUE\b|\bDIVINE\b", n) else "")
    s = slug(p["nombre"]) or f"producto-{p['id']}"
    if s in usados:
        s = f"{s}-{p['id']}"
    usados.add(s)
    filas.append({"id": p["id"], "nombre": p["nombre"], "slug": s, "descripcion": p.get("descripcion") or "",
                  "precio": p["precio"], "disponible": p.get("disponible", True), "imagen": p.get("imagen_url") or "",
                  "marca": marca.title() if marca.isupper() and len(marca) > 3 else marca, "genero": genero})
json.dump(filas, sys.stdout, ensure_ascii=False)
