{
// Buscador de direcciones de la portada (CartoCiudad, IGN) y puerta de entrada al 3D
const $ = id => document.getElementById(id), API = "https://www.cartociudad.es/geocoder/api/geocoder/";
const caja = $("d3-dir"), lista = $("d3-lista"), aviso = $("d3-aviso"), dlg = $("casa3d");
let espera, opciones = [], pedida = "";
const norma = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const buscar = async q => (await (await fetch(`${API}candidates?limit=5&provincia_filter=Murcia&q=${encodeURIComponent(q)}`)).json()) || [];
const cerrar = () => { lista.hidden = true; caja.setAttribute("aria-expanded", "false"); };

caja.addEventListener("input", () => {
  clearTimeout(espera); aviso.textContent = ""; const q = caja.value.trim(); if (q.length < 6) return cerrar();
  espera = setTimeout(async () => {
    pedida = q; try { const r = await buscar(q); if (pedida !== q || caja.value.trim() !== q) return; opciones = r; } catch { return; }
    lista.replaceChildren(...opciones.map(o => { const b = document.createElement("button"); b.type = "button"; b.textContent = o.address; b.addEventListener("click", () => { caja.value = o.address; cerrar(); ir(o); }); const li = document.createElement("li"); li.append(b); return li; }));
    lista.hidden = !opciones.length; caja.setAttribute("aria-expanded", String(!!opciones.length));
  }, 320);
});
caja.addEventListener("keydown", e => { if (e.key === "Escape") cerrar(); if (e.key === "ArrowDown" && !lista.hidden) { e.preventDefault(); lista.querySelector("button")?.focus(); } });
document.addEventListener("click", e => { if (!e.target.closest("#d3")) cerrar(); });
$("d3").addEventListener("submit", async e => {
  e.preventDefault(); clearTimeout(espera); pedida = ""; cerrar(); const q = caja.value.trim(); if (!q) { caja.focus(); return; }
  aviso.textContent = "Buscando…";
  try { const [o] = await buscar(q); if (!o) { aviso.textContent = "No la encontramos. Escribe calle, número y municipio."; return; } ir(o); }
  catch { aviso.textContent = "El buscador no responde ahora. Prueba en un momento."; }
});
$("d3-ejemplo").addEventListener("click", () => abrir(37.99405, -1.11274, true, "Palacio de los Deportes, Murcia"));

async function ir(o) {
  let { lat, lng } = o;
  if (!+lat) try { const f = await (await fetch(`${API}find?id=${encodeURIComponent(o.id)}&type=${encodeURIComponent(o.type)}${o.portalNumber ? "&portal=" + o.portalNumber : ""}`)).json(); lat = f.lat; lng = f.lng; } catch {}
  if (!+lat) { aviso.textContent = "Necesitamos también el número y el municipio."; return; }
  aviso.textContent = ""; abrir(+lat, +lng, o.type === "portal", o.address, o.muni);
}
async function abrir(lat, lng, exacto, nombre, muni) {
  caja.blur(); $("c3-dir").textContent = nombre.toLowerCase().replace(/(^|[\s(,/])\p{L}/gu, s => s.toUpperCase()).replace(/ (De|Del|La|Las|Los|El|Y)(?= )/g, s => s.toLowerCase()); if (muni) $("municipio").value = muni;
  $("c3-estado").textContent = "Preparando tu tejado…"; $("c3-panel").hidden = true; dlg.showModal();
  try { await (await import("./casa3d.js?v=5")).abrir(lat, lng, exacto); }
  catch (e) { console.error(e); $("c3-estado").textContent = "Tu navegador no ha podido abrir el 3D. Prueba con otro o usa la calculadora."; }
}
$("mas-cerca").addEventListener("click", () => setTimeout(() => caja.focus(), 600));
$("c3-cerrar").addEventListener("click", () => dlg.close());
}
