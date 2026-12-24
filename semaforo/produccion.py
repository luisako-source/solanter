"""Producción mensual esperable por kWp en cada municipio.

Datos: NASA POWER (CC BY 4.0), radiación horaria de CERES SYN1deg y temperatura y viento
horarios de MERRA-2, de 2006 a 2025, del almacén público de Amazon.
Modelo: transposición de Hay y Davies, reflexión del vidrio, temperatura de Faiman y
potencia de Huld (el mismo de PVGIS), con pvlib. Pérdidas del sistema: 14 %.

Se ejecuta una vez y guarda ../datos/produccion.json. Necesita: pip install pvlib numcodecs
"""
import concurrent.futures as cf
import json
import math
import pathlib
import time
import urllib.request

import numcodecs
import numpy as np
import pandas as pd
import pvlib

AQUI = pathlib.Path(__file__).parent
BASE = "https://nasa-power.s3.amazonaws.com/"
SOL = BASE + "syn1deg/temporal/power_syn1deg_hourly_temporal_utc.zarr/"
AIRE = BASE + "merra2/temporal/power_merra2_hourly_temporal_utc.zarr/"
CASOS = {"sur": [(30, 180)], "plana": [(10, 180)], "eo": [(20, 90), (20, 270)]}
HORAS = pd.date_range("2006-01-01", "2025-12-31 23:00", freq="h", tz="UTC")


def bajar(u):
    for i in range(5):
        try:
            with urllib.request.urlopen(u, timeout=90) as r:
                return r.read()
        except OSError:
            time.sleep(2 ** i)
    raise RuntimeError("Sin respuesta de " + u)


class Zarr:
    def __init__(self, url, origen):
        self.url, self.meta = url, json.loads(bajar(url + ".zmetadata"))["metadata"]
        self.lat, self.lon = self.todo("lat"), self.todo("lon")
        self.ini = int((HORAS[0] - pd.Timestamp(origen, tz="UTC")).total_seconds() // 3600) - int(self.todo("time")[0])
        self.trozos = {}

    def trozo(self, var, idx):
        a = self.meta[var + "/.zarray"]
        x = numcodecs.get_codec(a["compressor"]).decode(bajar(self.url + var + "/" + a.get("dimension_separator", ".").join(map(str, idx))))
        for f in reversed(a.get("filters") or []):
            x = numcodecs.get_codec(f).decode(x)
        return np.frombuffer(x, a["dtype"]).reshape(a["chunks"])

    def todo(self, var):
        a = self.meta[var + "/.zarray"]
        n = math.ceil(a["shape"][0] / a["chunks"][0])
        return np.concatenate([self.trozo(var, (i,)) for i in range(n)])[: a["shape"][0]]

    def serie(self, var, j, i):
        ct, cy, cx = self.meta[var + "/.zarray"]["chunks"]
        fin, sal = self.ini + len(HORAS), []
        for t in range(self.ini // ct, (fin - 1) // ct + 1):
            k = (var, t, j // cy, i // cx)
            if k not in self.trozos:
                self.trozos[k] = self.trozo(var, k[1:])
            sal.append(self.trozos[k][max(0, self.ini - t * ct): fin - t * ct, j % cy, i % cx])
        s = np.concatenate(sal).astype(float)
        return np.where(s < -900, np.nan, s)

    def en(self, var, lat, lon):
        """Interpolación bilineal en la malla."""
        y = (lat - self.lat[0]) / (self.lat[1] - self.lat[0]); x = (lon - self.lon[0]) / (self.lon[1] - self.lon[0])
        j, i = int(y), int(x); fy, fx = y - j, x - i
        s = self.serie
        return (s(var, j, i) * (1 - fx) + s(var, j, i + 1) * fx) * (1 - fy) + (s(var, j + 1, i) * (1 - fx) + s(var, j + 1, i + 1) * fx) * fy


def main():
    sol, aire = Zarr(SOL, "2000-12-31"), Zarr(AIRE, "1980-12-31")
    sal = []
    for m in json.loads((AQUI / "municipios.json").read_text()):
        la, lo = m["lat"], m["lon"]
        ghi, dhi, dni = (sol.en("ALLSKY_SFC_SW_" + v, la, lo) for v in ("DWN", "DIFF", "DNI"))
        t2, ws = aire.en("T2M", la, lo), aire.en("WS2M", la, lo)
        # Cada valor es la media de la hora que empieza: el sol se calcula a la media
        p = pvlib.solarposition.get_solarposition(HORAS + pd.Timedelta("30min"), la, lo)
        extra = pvlib.irradiance.get_extra_radiation(HORAS).to_numpy()
        zen = p["apparent_zenith"].to_numpy(); az = p["azimuth"].to_numpy()
        x = {"id": m["id"], "nombre": m["nombre"]}
        for k, casos in CASOS.items():
            kw = 0
            for inc, ori in casos:
                poa = pvlib.irradiance.get_total_irradiance(inc, ori, zen, az, dni, ghi, dhi, dni_extra=extra, model="haydavies")
                aoi = pvlib.irradiance.aoi(inc, ori, zen, az)
                g = np.nan_to_num(poa["poa_direct"] * pvlib.iam.physical(aoi) + poa["poa_diffuse"] * 0.95).clip(0)
                tc = pvlib.temperature.faiman(g, t2, ws)
                kw = kw + np.nan_to_num(pvlib.pvarray.huld(g, tc, 1.0, cell_type="csi")) / len(casos)
            e = pd.Series(kw * 0.86, HORAS)
            mes = e.groupby([e.index.year, e.index.month]).sum().unstack()
            x[k] = [round(float(v), 1) for v in mes.mean()]
            if k == "sur":
                x["sd"] = [round(float(v), 3) for v in mes.std() / mes.mean()]
        sal.append(x)
        print(m["nombre"], *(round(sum(x[k])) for k in CASOS), "huecos:", int(np.isnan(ghi).sum()), flush=True)
    (AQUI.parent / "datos" / "produccion.json").write_text(
        json.dumps({"fuente": "NASA POWER, 2006-2025", "municipios": sal}, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
