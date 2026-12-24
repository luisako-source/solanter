{
const C = window.SOLANTER, $ = id => document.getElementById(id);
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Portada: panel con polvo que se limpia con el cepillo ---------- */
const hero = $("inicio"), cp = $("placas"), cd = $("polvo"), gp = cp.getContext("2d"), gd = cd.getContext("2d");
const polvo = document.createElement("canvas"), gc = polvo.getContext("2d", { willReadFrequently: true });
const mini = document.createElement("canvas"), gm = mini.getContext("2d", { willReadFrequently: true });
mini.width = 64; mini.height = 40;
let W, H, D, S, borde, cep = { x: 0, y: 0, l: 240 }, hecho = false, entrada = 0;

// La misma semilla da siempre el mismo polvo
const azar = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

function placas() {
  const g = gp;
  g.setTransform(D, 0, 0, D, 0, 0);
  g.fillStyle = "#0B2545"; g.fillRect(0, 0, W, H);
  const pw = Math.max(170, W / 6.4), ph = pw * 1.62, c = 6, f = 10, m = 7;
  for (let i = -1; i * pw < W; i++) for (let j = 0; j * ph < H + ph; j++) {
    const x = i * pw + pw * .35, y = j * ph - ph * .3;
    g.fillStyle = "#34527A"; g.fillRect(x + 2, y + 2, pw - 4, ph - 4);
    g.fillStyle = "#0D2B50"; g.fillRect(x + m, y + m, pw - 2 * m, ph - 2 * m);
    const cw = (pw - 2 * m) / c, ch = (ph - 2 * m) / f;
    for (let a = 0; a < c; a++) for (let b = 0; b < f; b++) {
      g.fillStyle = (a * 7 + b * 3 + i + j) % 5 ? "#0F3059" : "#113561";
      g.fillRect(x + m + a * cw + 1, y + m + b * ch + 1, cw - 2, ch - 2);
    }
    g.strokeStyle = "rgba(143,163,184,.28)"; g.lineWidth = 1; g.beginPath();
    for (let a = 0; a < c; a++) for (const k of [.33, .67]) { const q = x + m + (a + k) * cw; g.moveTo(q, y + m); g.lineTo(q, y + ph - m); }
    g.stroke();
  }
  // Bajo el polvo está el reflejo del sol
  const movil = W < 760, r = movil ? W * .27 : Math.min(W * .17, H * .34), sx = movil ? W * .7 : W * .79, sy = movil ? H * .8 : H * .5;
  g.globalCompositeOperation = "screen";
  const h = g.createRadialGradient(sx, sy, r * .8, sx, sy, r * 2.4);
  h.addColorStop(0, "rgba(245,163,0,.55)"); h.addColorStop(1, "rgba(245,163,0,0)");
  g.fillStyle = h; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over";
  const luz = g.createRadialGradient(sx - r * .3, sy - r * .35, 0, sx, sy, r * 1.1);
  luz.addColorStop(0, "#FFD466"); luz.addColorStop(.55, "#F9B220"); luz.addColorStop(1, "#F5A300");
  g.globalAlpha = .95; g.fillStyle = luz; g.beginPath(); g.arc(sx, sy, r, 0, 7); g.fill();
  g.globalAlpha = .22; g.strokeStyle = "#0B2545"; g.lineWidth = 2;
  g.save(); g.clip(); g.beginPath();
  const cw = (pw - 2 * m) / c;
  for (let q = pw * .35 + m; q < W; q += cw) { g.moveTo(q, 0); g.lineTo(q, H); }
  const ch = (ph - 2 * m) / f;
  for (let q = -ph * .3 + m; q < H; q += ch) { g.moveTo(0, q); g.lineTo(W, q); }
  g.stroke(); g.globalAlpha = .9; g.strokeStyle = "#0F3059"; g.lineWidth = r * .15; // franja del logotipo
  g.beginPath(); g.moveTo(sx - r * .72, sy + r * 1.0); g.lineTo(sx + r * 1.0, sy - r * .72); g.stroke();
  g.restore(); g.globalAlpha = 1;
}

function ensuciar() {
  const g = gc, z = azar(77);
  g.setTransform(D, 0, 0, D, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H);
  g.fillStyle = "rgba(206,163,112,.94)"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { // manchas amplias
    const x = z() * W, y = z() * H, r = 50 + z() * 190, q = g.createRadialGradient(x, y, 0, x, y, r), t = z() > .5 ? "226,190,142" : "172,126,78";
    q.addColorStop(0, `rgba(${t},.3)`); q.addColorStop(1, `rgba(${t},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const n = W * H / 260; // grano
  for (let i = 0; i < n; i++) { g.fillStyle = z() > .5 ? "rgba(245,218,178,.55)" : "rgba(124,86,48,.4)"; const s = .6 + z() * 1.5; g.fillRect(z() * W, z() * H, s, s); }
  for (let i = 0; i < W * H / 9000; i++) { // gotas de barro secas
    const x = z() * W, y = z() * H, r = 3 + z() * 11; g.strokeStyle = `rgba(140,98,56,${.2 + z() * .3})`; g.lineWidth = 1 + z() * 1.6;
    g.beginPath(); g.ellipse(x, y, r, r * (.8 + z() * .3), 0, 0, 7); g.stroke();
  }
}

// La barra del cepillo sigue la diagonal del logotipo: S*x + y = constante
const dir = () => { const n = Math.hypot(1, S); return [1 / n, -S / n]; };
function borrar(a, b, l) {
  const [ux, uy] = dir(), k = l / 2, z = Math.random;
  gc.globalCompositeOperation = "destination-out"; gc.fillStyle = "#000"; gc.beginPath();
  gc.moveTo(a.x - ux * k, a.y - uy * k); gc.lineTo(a.x + ux * k, a.y + uy * k);
  gc.lineTo(b.x + ux * k, b.y + uy * k); gc.lineTo(b.x - ux * k, b.y - uy * k); gc.closePath(); gc.fill();
  gc.lineWidth = 16; gc.lineCap = "butt"; gc.strokeStyle = "#000"; gc.beginPath();
  gc.moveTo(b.x - ux * k, b.y - uy * k); gc.lineTo(b.x + ux * k, b.y + uy * k); gc.stroke();
  for (let i = 0; i < 5; i++) { // flecos en los extremos
    const e = (z() > .5 ? 1 : -1) * (k + z() * 9); gc.lineWidth = 2 + z() * 3; gc.beginPath();
    gc.moveTo(a.x + ux * e, a.y + uy * e); gc.lineTo(b.x + ux * e, b.y + uy * e); gc.stroke();
  }
}

function pintar() {
  gd.setTransform(1, 0, 0, 1, 0, 0); gd.clearRect(0, 0, cd.width, cd.height); gd.drawImage(polvo, 0, 0);
  if (hecho) return;
  const [ux, uy] = dir(), ang = Math.atan2(uy, ux), l = cep.l, g = gd;
  g.setTransform(D, 0, 0, D, 0, 0); g.translate(cep.x, cep.y); g.rotate(ang);
  g.strokeStyle = "#E8EEF3"; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 900); g.stroke();
  g.strokeStyle = "#8FA3B8"; g.lineWidth = 2; g.beginPath(); g.moveTo(3, 24); g.lineTo(3, 900); g.stroke();
  g.fillStyle = "#fff"; g.fillRect(-l / 2, -17, l, 34);
  g.fillStyle = "#F5A300"; for (let x = -l / 2; x < l / 2; x += 9) { g.beginPath(); g.moveTo(x, -17); g.lineTo(x + 5, -17); g.lineTo(x + 9, 17); g.lineTo(x + 4, 17); g.fill(); }
  g.fillStyle = "rgba(11,37,69,.16)"; g.fillRect(-l / 2, 8, l, 9);
  g.fillStyle = "#0B2545"; g.fillRect(-l / 2 - 8, -20, 8, 40); g.fillRect(l / 2, -20, 8, 40); g.fillRect(-13, -9, 26, 26);
}

let ultimo = 0;
function medir(ya) {
  const t = performance.now(); if (!ya && t - ultimo < 120) return; ultimo = t;
  gm.clearRect(0, 0, 64, 40); gm.drawImage(polvo, 0, 0, 64, 40);
  const d = gm.getImageData(0, 0, 64, 40).data; let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 120) n++;
  const p = Math.round(n / 25.6);
  if (p >= 97 && !hecho) terminar(); else if (!hecho) $("limpio").textContent = `Limpio al ${p} %`;
}
function terminar() {
  hecho = true; gc.setTransform(1, 0, 0, 1, 0, 0); gc.globalCompositeOperation = "source-over"; gc.clearRect(0, 0, polvo.width, polvo.height); gc.setTransform(D, 0, 0, D, 0, 0);
  $("pista").textContent = "Así vuelve a entrar el sol."; $("limpio").textContent = ""; $("todo").textContent = "Ensuciar otra vez"; pintar();
}

function montar(animar) {
  cancelAnimationFrame(entrada); hecho = false;
  W = hero.clientWidth; H = hero.clientHeight; D = Math.min(devicePixelRatio || 1, 2);
  for (const c of [cp, cd, polvo]) { c.width = W * D; c.height = H * D; }
  S = W < 760 ? .38 : 1;
  const o = hero.getBoundingClientRect();
  borde = Math.max(...[...hero.querySelector(".hero-txt").children].map(e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return (b.right - o.left) * S + b.bottom - o.top; })) + 56;
  placas(); ensuciar();
  $("pista").textContent = "Arrastra el cepillo y limpia el resto."; $("todo").textContent = "Limpiar todo";
  const largo = 2 * (W + H), punto = c => { const y = Math.min(H * .72, H - 120), x = (c - y) / S; return { x, y }; };
  const corto = W < 760 ? 130 : 230, fin = W < 760 ? { x: W * .42, y: borde - S * W * .42 } : punto(borde);
  let c0 = borde * .35;
  borrar({ x: (-400) / S, y: 0 }, { x: c0 / S, y: 0 }, largo);
  if (!animar || quieto) { borrar({ x: 0, y: c0 }, { x: 0, y: borde }, largo); cep = { ...fin, l: corto }; pintar(); medir(true); return; }
  const t0 = performance.now();
  const paso = t => {
    const k = Math.min(1, Math.max(0, (t - t0) / 1300)), c = borde * (.35 + .65 * (1 - (1 - k) ** 3));
    borrar({ x: 0, y: c0 }, { x: 0, y: c }, largo); c0 = c;
    const q = (c - borde) / (S * S + 1), rec = Math.max(0, (k - .7) / .3);
    cep = { x: fin.x + q * S, y: fin.y + q, l: corto + (largo - corto) * (1 - rec) ** 2 };
    pintar(); medir(k === 1); if (k < 1) entrada = requestAnimationFrame(paso);
  };
  entrada = requestAnimationFrame(paso);
}

let arrastre = null;
const pos = e => { const r = cd.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
cd.addEventListener("pointerdown", e => { if (hecho) return; cancelAnimationFrame(entrada); cep.l = W < 760 ? 130 : 230; arrastre = pos(e); cd.setPointerCapture(e.pointerId); Object.assign(cep, arrastre); borrar(arrastre, arrastre, cep.l); pintar(); medir(); });
cd.addEventListener("pointermove", e => { if (!arrastre || hecho) return; const p = pos(e); borrar(arrastre, p, cep.l); arrastre = p; Object.assign(cep, p); pintar(); medir(); });
for (const t of ["pointerup", "pointercancel"]) cd.addEventListener(t, () => { if (arrastre && !hecho) medir(true); arrastre = null; });
$("todo").addEventListener("click", () => hecho ? montar(false) : terminar());
let ancho = 0;
new ResizeObserver(() => { if (hero.clientWidth !== ancho) { const primera = !ancho; ancho = hero.clientWidth; montar(primera); } }).observe(hero);
document.fonts?.ready.then(() => { if (ancho && !hecho && !arrastre) montar(true); });

/* ---------- Calculadora ---------- */
const nf = n => new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" }).format(n);
const red = n => n < 200 ? Math.round(n / 5) * 5 : n < 5000 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100;
const TOPE = { vivienda: [4, 60], nave: [20, 4000], planta: [500, 100000] }, INICIO = { vivienda: 12, nave: 300, planta: 10000 };
const val = n => document.querySelector(`input[name=${n}]:checked`).value;
const aRango = n => { const [a, b] = TOPE[val("tipo")]; return 100 * Math.log(Math.max(a, Math.min(b, n)) / a) / Math.log(b / a); };
const deRango = r => { const [a, b] = TOPE[val("tipo")], n = a * (b / a) ** (r / 100), e = n < 50 ? 1 : n < 500 ? 10 : n < 5000 ? 50 : 500; return Math.round(n / e) * e; };
const euro = n => n.toFixed(2).replace(".", ",");

const con = t => 1 + (C.iva[t] || 0) / 100;
const corto = n => Number.isInteger(+n.toFixed(2)) ? String(Math.round(n)) : euro(n);
const tarifa = t => { const [a, b] = C.precios[t].map(x => corto(x * con(t))), m = C.minimo[t]; return `De ${a} a ${b} € por placa, ${C.iva[t] ? "IVA incluido" : "sin IVA"}.${m ? ` Mínimo por visita: ${corto(m * con(t))} €.` : ""}`; };
$("pv").textContent = tarifa("vivienda"); $("pn").textContent = tarifa("nave");

function calcular() {
  const tipo = val("tipo"), n = Math.max(0, Math.floor(+$("num").value || 0)), p = C.precios[tipo]?.map(x => x * con(tipo)), v = +val("vez"), min = (C.minimo[tipo] || 0) * con(tipo);
  const de = p && Math.max(min, p[0] * n) * v, a = p && Math.max(min, p[1] * n) * v;
  const luz = parseFloat($("luz").value.replace(",", ".")) || 0, kwp = n * C.kwpPorPlaca, kwh = kwp * C.kwhPorKwp * val("suc") / 100;
  $("r-precio").textContent = !n ? "Pon tus placas" : p ? de === a ? `${nf(de)}\u00a0€` : `${nf(de)} a ${nf(a)}\u00a0€` : "Precio a medida";
  $("r-nota").textContent = !n ? "" : p ? tarifa(tipo) : `Tu planta ronda los ${kwp >= 1000 ? (kwp / 1000).toFixed(1).replace(".", ",") + " MW" : nf(kwp) + " kW"}. Lo calculamos por MW, según filas, accesos y agua.`;
  $("r-kwh").textContent = `${nf(red(kwh))} kWh`;
  $("r-eur").textContent = luz ? `Son unos ${nf(red(kwh * luz))} € al año a ${euro(luz)} € el kWh.` : "Pon el valor del kWh para verlo en euros.";
  $("r-tit").textContent = v === 1 ? "Una limpieza te costaría" : "Dos limpiezas al año te costarían";
  const pierde = kwh * luz;
  $("r-ver").textContent = !n || !luz || !p ? "" : pierde > a ? "Pierdes más de lo que cuesta limpiar." : pierde < de ? "Pierdes menos de lo que cuesta limpiar. Puedes esperar." : "Está en el límite. Mándanos una foto y te decimos si merece la pena.";
  $("lugar").value = tipo; if (n) $("n-placas").value = n;
}
document.querySelectorAll("input[name=tipo]").forEach(r => r.addEventListener("change", () => {
  const t = val("tipo"); $("num").value = INICIO[t]; $("luz").value = euro(C.precioLuz[t]); $("rango").value = aRango(INICIO[t]); calcular();
}));
document.querySelectorAll("input[name=suc],input[name=vez]").forEach(r => r.addEventListener("change", calcular));
$("num").addEventListener("input", () => { $("rango").value = aRango(+$("num").value || 1); calcular(); });
$("rango").addEventListener("input", () => { $("num").value = deRango(+$("rango").value); calcular(); });
$("luz").addEventListener("input", calcular);
$("fcalc").addEventListener("submit", e => e.preventDefault());
$("rango").value = aRango(+$("num").value); calcular();

/* ---------- Contacto ---------- */
$("pronto").hidden = !!(C.telefono || C.whatsapp || C.email);
const enlace = (txt, href) => { const a = document.createElement("a"); a.className = "btn marino"; a.textContent = txt; a.href = href; return a; };
if (C.telefono) { // teléfono visible y pulsable
  const a = document.createElement("a"); a.href = "tel:+34" + C.telefono.replace(/\D/g, ""); a.textContent = C.telefono; $("directo").append("O llámanos: ", a); }
$("fcont").addEventListener("submit", e => {
  e.preventDefault();
  const q0 = [...document.querySelectorAll("#fcont input[type=checkbox]:checked")].map(c => c.value);
  const l = $("lugar"), nota = $("nota").value.trim();
  const m = `Hola, soy ${$("nombre").value.trim()}. Quiero presupuesto para mis placas solares.\n\nNecesito: ${q0.join(", ") || "que me aconsejéis"}\nMunicipio: ${$("municipio").value.trim()}\nInstalación: ${l.selectedOptions[0].textContent}\nNúmero de placas: ${nf(+$("n-placas").value)}${q0.includes("Limpieza") ? "\nLimpiezas al año: " + val("vez") : ""}${nota ? "\nNotas: " + nota : ""}`;
  $("mensaje").value = m; $("listo").hidden = false; $("estado").textContent = "";
  $("acciones").querySelectorAll("a").forEach(a => a.remove());
  const q = encodeURIComponent(m), b = [];
  if (C.whatsapp) b.push(enlace("Enviar por WhatsApp", `https://wa.me/${C.whatsapp}?text=${q}`));
  if (C.email) b.push(enlace("Enviar por correo", `mailto:${C.email}?subject=${encodeURIComponent("Presupuesto para mis placas solares")}&body=${q}`));
  $("acciones").prepend(...b);
  if (!b.length) $("estado").textContent = "Mensaje preparado. Cópialo y guárdalo para cuando abramos.";
  (b[0] || $("copiar")).focus();
});
$("copiar").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("mensaje").value); $("estado").textContent = "Mensaje copiado."; }
  catch { $("mensaje").select(); $("estado").textContent = "Mensaje seleccionado. Cópialo con el menú de tu dispositivo."; }
});

$("averia").addEventListener("click", () => { $("q-limpieza").checked = false; $("q-revision").checked = $("q-reparacion").checked = true; });
$("pasar").addEventListener("click", () => { $("q-limpieza").checked = true; });

/* ---------- Datos para buscadores ---------- */
const ld = document.createElement("script"); ld.type = "application/ld+json";
ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": [
  { "@type": "Service", name: "Limpieza y mantenimiento de placas solares", serviceType: ["Limpieza de placas solares", "Revisión visual de instalaciones fotovoltaicas"], areaServed: { "@type": "AdministrativeArea", name: "Región de Murcia" }, provider: { "@type": "Organization", name: "Solanter", ...(C.telefono && { telephone: C.telefono }), ...(C.email && { email: C.email }) } },
  { "@type": "FAQPage", mainEntity: [...document.querySelectorAll("#faq details")].map(d => ({ "@type": "Question", name: d.querySelector("summary").textContent, acceptedAnswer: { "@type": "Answer", text: d.querySelector("p").textContent } })) }
] });
document.head.append(ld);
}

// El logo vuelve al principio de la página
document.querySelectorAll(".logo").forEach(a => a.addEventListener("click", e => {
  e.preventDefault(); history.replaceState(null, "", location.pathname + location.search); scrollTo(0, 0);
}));
