"""Semáforo del polvo: estima cómo de sucias están las placas en cada municipio.

Datos públicos de la NOAA (sin clave):
  - GEFS-Aerosols: partículas PM10 y PM2,5 y polvo mineral a ras de suelo.
  - GFS: lluvia acumulada en 24 horas.
Modelo: Coello y Boyle (2019), el mismo que implementa pvlib.soiling.hsu.
La lluvia de 5 mm o más deja la placa limpia; la de 1 a 5 mm quita parte.
Si llueve con calima es barro: no lava y ensucia más.

Lee  municipios.json (id, nombre, lat, lon) e historico.json (días ya descargados).
Escribe historico.json y ../datos/semaforo.json.
"""
import concurrent.futures as cf
import datetime as dt
import json
import math
import pathlib
import sys
import time
import urllib.error
import urllib.request

import eccodes

AQUI = pathlib.Path(__file__).parent
QUIMICA = "https://noaa-gefs-pds.s3.amazonaws.com/gefs.{d}/00/chem/pgrb2ap25/gefs.chem.t00z.a2d_0p25.f{h:03d}.grib2"
LLUVIA = "https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.{d}/00/atmos/gfs.t00z.pgrb2.0p25.f{h:03d}"
DIAS, PREVISION = 90, 3
HORAS = (6, 12, 18, 24)
LAVA, ENJUAGA = 5.0, 1.0            # mm en un día
V10, V25 = 0.004, 0.0009            # m/s, velocidades de depósito de pvlib
ARRASTRE = 5e5                      # polvo en el agua de lluvia frente al del aire, en volumen (valor aproximado)
CALIMA = 20.0                       # µg/m3 de polvo mineral, media del día
VERDE, ROJO = 1.0, 2.5              # % de pérdida estimada
# El modelo global no ve el polvo local (tráfico, obras, campo). Se suma este fondo de
# partículas gruesas para acercar la media (7 a 15) a la medida en las estaciones de la
# Región: de 11 a 25 µg/m3 en 2022, descontada la calima (Informe anual, CARM).
FONDO = 7.0
INCLINACION = math.cos(math.radians(20))

MUN = json.loads((AQUI / "municipios.json").read_text())


def bajar(url, rango=None):
    for intento in range(4):
        try:
            r = urllib.request.Request(url, headers={"Range": f"bytes={rango[0]}-{rango[1]}"} if rango else {})
            with urllib.request.urlopen(r, timeout=60) as f:
                return f.read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                return None
        except OSError:
            pass
        time.sleep(2 ** intento)
    raise RuntimeError("Sin respuesta de " + url)


def campos(url, filtros):
    """Valores por municipio de los mensajes GRIB cuyo índice contiene cada filtro."""
    idx = bajar(url + ".idx")
    if idx is None:
        return None
    lineas = [l for l in idx.decode().splitlines() if l]
    ini = [int(l.split(":")[1]) for l in lineas] + [None]
    sal = {}
    for clave, partes in filtros.items():
        n = next((i for i, l in enumerate(lineas) if all(p in l for p in partes)), None)
        if n is None:
            return None
        fin = ini[n + 1] - 1 if ini[n + 1] else ""
        crudo = bajar(url, (ini[n], fin))
        if crudo is None:
            return None
        g = eccodes.codes_new_from_message(crudo)
        try:
            if (eccodes.codes_get(g, "Ni"), eccodes.codes_get(g, "Nj"), eccodes.codes_get(g, "jScansPositively")) != (1440, 721, 0):
                raise RuntimeError("La malla de NOAA ha cambiado")
            v = eccodes.codes_get_values(g)
            sal[clave] = [float(bilineal(v, m["lat"], m["lon"])) for m in MUN]
        finally:
            eccodes.codes_release(g)
    return sal


def bilineal(g, lat, lon):
    """Interpola en la malla regular de 0,25 grados (de 90 N a 90 S, de 0 a 360 E)."""
    v, ni, y, x = g, 1440, (90 - lat) / 0.25, (lon % 360) / 0.25
    j, i = int(y), int(x)
    fy, fx = y - j, x - i
    k = (i + 1) % ni
    return ((v[j * ni + i] * (1 - fx) + v[j * ni + k] * fx) * (1 - fy)
            + (v[(j + 1) * ni + i] * (1 - fx) + v[(j + 1) * ni + k] * fx) * fy)


def media(columnas):
    return [sum(c) / len(c) for c in zip(*columnas)]


def dia(pasada, salto=0):
    """PM10, PM2,5, polvo (µg/m3) y lluvia (mm) del día `pasada + salto`."""
    d = pasada.strftime("%Y%m%d")
    q = [campos(QUIMICA.format(d=d, h=h + 24 * salto), {
        "pm10": (":PMTC:surface:", "aerosol=Total aerosol"),
        "pm25": (":PMTF:surface:", "aerosol=Total aerosol"),
        "polvo": (":PMTC:surface:", "aerosol=Dust dry"),
    }) for h in HORAS]
    acum = ":0-{} day acc".format(salto + 1)
    ll = campos(LLUVIA.format(d=d, h=24 * (salto + 1)), {"mm": (":APCP:surface:", acum)})
    if None in q or ll is None:
        return None
    if salto:
        antes = campos(LLUVIA.format(d=d, h=24 * salto), {"mm": (":APCP:surface:", ":0-{} day acc".format(salto))})
        if antes is None:
            return None
        ll["mm"] = [max(0.0, a - b) for a, b in zip(ll["mm"], antes["mm"])]
    sal = {k: [round(v, 1) for v in media([c[k] for c in q])] for k in ("pm10", "pm25", "polvo")}
    sal["mm"] = [round(v, 1) for v in ll["mm"]]
    return sal


def perdida(masa):
    return 34.37 * math.erf(0.17 * masa ** 0.8473)


def pasar(masa, h, i):
    """Masa de suciedad (g/m2) tras un día."""
    mm = h["mm"][i]
    if h["polvo"][i] >= CALIMA:  # lluvia de barro: no lava y deja el polvo que arrastra (lo traen los primeros mm)
        masa += ARRASTRE * h["polvo"][i] * 1e-6 * min(mm, LAVA) / 1000
    elif mm >= LAVA:
        masa = 0.0
    elif mm >= ENJUAGA:
        masa *= 0.6
    grueso = max(0.0, h["pm10"][i] - h["pm25"][i]) + FONDO
    return masa + (grueso * V10 + h["pm25"][i] * V25) * 86400e-6 * INCLINACION


def nivel(p):
    return "verde" if p < VERDE else "rojo" if p >= ROJO else "ambar"


def main():
    f_hist = AQUI / "historico.json"
    hist = json.loads(f_hist.read_text()) if f_hist.exists() else {}
    hoy = dt.datetime.now(dt.timezone.utc).date()
    fechas = [hoy - dt.timedelta(days=n) for n in range(DIAS, -1, -1)]
    faltan = [d for d in fechas if d.isoformat() not in hist]
    with cf.ThreadPoolExecutor(10) as ex:
        for d, r in zip(faltan, ex.map(dia, faltan)):
            if r:
                hist[d.isoformat()] = r
            else:
                print("Sin datos:", d)
    hist = {k: hist[k] for k in sorted(hist) if k >= fechas[0].isoformat()}
    if len(hist) < DIAS * 0.9:
        sys.exit(f"Solo hay {len(hist)} días de {DIAS}: no se publica.")
    ultimo = dt.date.fromisoformat(max(hist))
    if (hoy - ultimo).days > 2:
        sys.exit("Los datos tienen más de dos días: no se publica.")
    with cf.ThreadPoolExecutor(PREVISION) as ex:
        prev = [p for p in ex.map(lambda s: dia(ultimo, s), range(1, PREVISION + 1)) if p]

    sal = []
    for i, m in enumerate(MUN):
        masa, serie = 0.0, []
        for h in hist.values():
            masa = pasar(masa, h, i)
            serie.append(perdida(masa))
        claves = list(hist)
        lavado = next((k for k in reversed(claves) if hist[k]["mm"][i] >= LAVA and hist[k]["polvo"][i] < CALIMA), None)
        calima = next((k for k in reversed(claves) if hist[k]["polvo"][i] >= CALIMA), None)
        dias = []
        for s, h in enumerate(prev, 1):
            masa = pasar(masa, h, i)
            dias.append({"f": (ultimo + dt.timedelta(days=s)).isoformat(), "n": nivel(perdida(masa)),
                         "mm": h["mm"][i], "calima": h["polvo"][i] >= CALIMA})
        sal.append({"id": m["id"], "n": nivel(serie[-1]), "p": round(serie[-1], 1),
                    "lluvia": lavado, "calima": calima, "prev": dias})
    f_hist.write_text(json.dumps(hist, separators=(",", ":")) + "\n")
    destino = AQUI.parent / "datos" / "semaforo.json"
    destino.parent.mkdir(exist_ok=True)
    destino.write_text(json.dumps({"fecha": ultimo.isoformat(), "desde": next(iter(hist)), "municipios": sal}, separators=(",", ":")) + "\n")
    print(ultimo, {c: sum(x["n"] == c for x in sal) for c in ("verde", "ambar", "rojo")}, "previsión:", len(prev))


if __name__ == "__main__":
    main()
