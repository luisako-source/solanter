{
// Foto diaria de satélite de la NASA (GIBS), con la Región dibujada encima
const $ = id => document.getElementById(id), sec = $("espacio");
const CAPA = "VIIRS_NOAA20_CorrectedReflectance_TrueColor", DIAS = 8;
// Encuadre en grados Mercator: del norte de Argelia a Albacete
const O = -5.5, E = 2.5, S = 37.2, N = 43.2, M = 111319.4908;
const dia = i => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
const nombre = s => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }); };
const guardadas = {};

function cargar(f) {
  return guardadas[f] ??= new Promise((ok, mal) => {
    const w = innerWidth < 700 ? 800 : 1200, im = new Image();
    im.crossOrigin = "anonymous"; im.onerror = () => { delete guardadas[f]; mal(); };
    im.onload = () => vacia(im) ? mal() : ok(im.src);
    im.src = `https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${CAPA}&STYLES=&FORMAT=image/jpeg&CRS=EPSG:3857&BBOX=${[O, S, E, N].map(x => Math.round(x * M)).join(",")}&WIDTH=${w}&HEIGHT=${w * .75}&TIME=${f}`;
  });
}
// Mientras el satélite no ha pasado, la imagen llega en negro
function vacia(im) {
  const c = document.createElement("canvas"); c.width = 40; c.height = 30;
  const g = c.getContext("2d"); g.drawImage(im, 0, 0, 40, 30);
  const d = g.getImageData(0, 0, 40, 30).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 12) n++;
  return n > 240;
}

let pedida;
async function ver(f) {
  pedida = f; $("esp-dia").textContent = nombre(f); $("esp-estado").textContent = "Cargando la foto…";
  try { const u = await cargar(f); if (pedida !== f) return; const im = $("esp-foto"); im.src = u; await im.decode(); if (pedida !== f) return; im.alt = `Foto de satélite del sureste de España y el norte de Argelia, ${nombre(f)}`; $("esp-estado").textContent = ""; return true; }
  catch { if (pedida === f) $("esp-estado").textContent = "De este día no hay foto. Prueba con otro."; }
}

async function empezar() {
  fetch("datos/mapa.json").then(r => r.json()).then(m => {
    // Mismo mapa del semáforo, que está en Mercator a 365,48 unidades por grado
    const k = 365.48, svg = $("esp-region");
    svg.setAttribute("viewBox", `${O * k + 855.7} ${15385.4 - N * k} ${(E - O) * k} ${(N - S) * k}`);
    // La máscara tapa las líneas interiores y deja solo el borde de la Región
    const g = m.municipios.map(x => `<path d="${x.d}"/>`).join("");
    svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    svg.innerHTML = `<mask id="solo-borde" maskUnits="userSpaceOnUse" x="-3000" y="-3000" width="9000" height="9000"><path d="M-3000-3000h9000v9000h-9000z" fill="#fff"/><g fill="#000" stroke="#000" stroke-width="3">${g}</g></mask><g class="borde" mask="url(#solo-borde)">${g}</g>`;
  }).catch(() => {});
  const r = $("esp-rango"); let i = 0;
  for (; i < 4; i++) if (await ver(dia(i))) break;
  if (i === 4) { sec.hidden = true; return; }
  const ultima = i; r.max = DIAS - 1; r.value = DIAS - 1; r.disabled = false;
  const f = () => dia(ultima + DIAS - 1 - r.value);
  r.setAttribute("aria-valuetext", nombre(f()));
  r.addEventListener("input", () => { r.setAttribute("aria-valuetext", nombre(f())); ver(f()); });
  // El resto de días se descarga solo si alguien va a mover la barra
  const previas = () => { for (let j = 1; j < DIAS; j++) cargar(dia(ultima + j)).catch(() => {}); };
  for (const e of ["pointerenter", "focus", "touchstart"]) r.addEventListener(e, previas, { once: true, passive: true });
}
new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); empezar(); } }, { rootMargin: "300px" }).observe(sec);
}
