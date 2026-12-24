{
// Contar placas sobre la ortofoto oficial (PNOA, IGN). El mapa se carga solo al abrirlo.
const $ = id => document.getElementById(id), C = window.SOLANTER, dlg = $("tejado");
let map, grupos = [[]], capa, n = 0;
const cargarLeaflet = () => window.L ? Promise.resolve() : new Promise((ok, mal) => {
  const c = document.createElement("link"); c.rel = "stylesheet"; c.href = "lib/leaflet/leaflet.css"; document.head.append(c);
  const s = document.createElement("script"); s.src = "lib/leaflet/leaflet.js"; s.onload = ok; s.onerror = mal; document.head.append(s);
});
const decir = t => { $("tj-estado").textContent = t; };

$("abrir-tejado").addEventListener("click", async () => {
  dlg.showModal();
  try { await cargarLeaflet(); } catch { return decir("No se ha podido cargar el mapa. Escribe el número de placas a mano."); }
  if (!map) crear(); map.invalidateSize();
});
$("tj-cerrar").addEventListener("click", () => dlg.close());

function crear() {
  map = L.map("tj-mapa", { zoomControl: false, maxZoom: 21, doubleClickZoom: false, attributionControl: true }).setView([37.985, -1.128], 15);
  L.control.zoom({ zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(map);
  map.attributionControl.setPrefix(false);
  const t = L.tileLayer("https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={z}&TileCol={x}&TileRow={y}", { maxNativeZoom: 19, maxZoom: 21, attribution: "PNOA CC BY 4.0 scne.es" }).addTo(map);
  let fallos = 0; t.on("tileerror", () => { if (++fallos === 6) decir("La foto aérea no responde ahora. Escribe el número de placas a mano."); }); t.on("tileload", () => { fallos = 0; });
  capa = L.layerGroup().addTo(map);
  map.on("click", e => { if (map.getZoom() < 18) return decir("Acércate más, hasta distinguir las placas."); grupos.at(-1).push(e.latlng); pintar(); });
}

// Superficie en m² de un polígono pequeño
function area(p) {
  const r = Math.PI / 180, k = 6371008.8 * r, c = Math.cos(p[0].lat * r); let a = 0;
  p.forEach((u, i) => { const v = p[(i + 1) % p.length]; a += (u.lng * v.lat - v.lng * u.lat) * k * k * c; });
  return Math.abs(a / 2);
}
function pintar() {
  capa.clearLayers();
  for (const g of grupos) {
    if (g.length > 1) L.polygon(g, { color: "#F5A300", weight: 3, fillOpacity: .3, interactive: false }).addTo(capa);
    g.forEach(p => L.circleMarker(p, { radius: 6, color: "#0B2545", weight: 2, fillColor: "#F5A300", fillOpacity: 1, interactive: false }).addTo(capa));
  }
  const m2 = grupos.filter(g => g.length > 2).reduce((s, g) => s + area(g), 0), puntos = grupos.flat().length;
  n = m2 ? Math.max(1, Math.round(m2 / C.m2PorPlaca)) : 0;
  decir(n ? `Unas ${n} placas en ${Math.round(m2)} m².` : puntos ? "Sigue marcando las esquinas." : "Toca las esquinas del grupo de placas.");
  $("tj-usar").disabled = $("tj-otro").disabled = !n; $("tj-deshacer").disabled = !puntos;
  if (!grupos.at(-1).length && n) decir(`Unas ${n} placas en ${Math.round(m2)} m². Marca el siguiente grupo.`);
}
$("tj-deshacer").addEventListener("click", () => { if (!grupos.at(-1).length && grupos.length > 1) grupos.pop(); grupos.at(-1).pop(); pintar(); });
$("tj-otro").addEventListener("click", () => { if (grupos.at(-1).length > 2) grupos.push([]); pintar(); });
$("tj-usar").addEventListener("click", () => { $("num").value = n; $("num").dispatchEvent(new Event("input")); dlg.close(); $("num").focus(); });

const ir = (lat, lng) => { map.setView([lat, lng], 19); decir("Busca tus placas y toca las esquinas del grupo."); };
$("tj-buscar").addEventListener("submit", async e => {
  e.preventDefault(); const q = $("tj-dir").value.trim(); if (!q || !map) return;
  decir("Buscando…");
  const api = "https://www.cartociudad.es/geocoder/api/geocoder/", filtro = "&limit=1&comunidad_autonoma_filter=" + encodeURIComponent("Región de Murcia");
  try {
    let [c] = await (await fetch(`${api}candidates?q=${encodeURIComponent(q)}${filtro}`)).json();
    if (c && !(+c.lat && +c.lng)) c = await (await fetch(`${api}find?id=${encodeURIComponent(c.id)}&type=${encodeURIComponent(c.type)}${c.portalNumber ? "&portal=" + c.portalNumber : ""}`)).json();
    if (!c || !+c.lat) return decir("No la encontramos. Prueba con calle, número y municipio, o mueve el mapa.");
    ir(+c.lat, +c.lng);
  } catch { decir("El buscador no responde ahora. Mueve el mapa hasta tu tejado."); }
});
$("tj-aqui").addEventListener("click", () => {
  if (!map) return; decir("Buscando dónde estás…");
  navigator.geolocation.getCurrentPosition(p => ir(p.coords.latitude, p.coords.longitude), () => decir("No tenemos permiso para saber dónde estás. Escribe la dirección."), { enableHighAccuracy: true, timeout: 12000 });
});
}
