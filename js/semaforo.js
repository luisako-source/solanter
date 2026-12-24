{
const $ = id => document.getElementById(id), sec = $("semaforo");
const COLOR = { verde: "#2F8F5B", ambar: "#F5A300", rojo: "#C4342B" };
const TXT = {
  verde: ["Casi limpias", "Por el polvo, todavía puedes esperar."],
  ambar: ["Con polvo", "Empiezan a acumular polvo. Si no llueve pronto, piensa en limpiarlas."],
  rojo: ["Sucias", "Llevan demasiado polvo encima. Es buen momento para limpiarlas."]
};
const fecha = s => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); };
const larga = s => fecha(s).toLocaleDateString("es-ES", { day: "numeric", month: "long" });
const diaSem = s => fecha(s).toLocaleDateString("es-ES", { weekday: "long" });
const pct = n => n.toFixed(1).replace(".", ",") + "\u00a0%";
let mapa, datos, por, actual;

Promise.all(["datos/mapa.json", "datos/semaforo.json"].map(u => fetch(u, { cache: "no-cache" }).then(r => r.ok ? r.json() : Promise.reject(r.status)))).then(([m, d]) => {
  // Si la actualización diaria falla varios días, mejor no enseñar nada
  if ((Date.now() - fecha(d.fecha)) / 864e5 > 4) throw 0;
  mapa = m; datos = d; por = Object.fromEntries(d.municipios.map(x => [x.id, x]));
  sec.querySelector(".sem-rejilla").hidden = $("sem-nota").hidden = false; $("sem-espera").hidden = true;
  montar();
}).catch(() => { $("sem-espera").textContent = "Ahora mismo no podemos enseñar el mapa. Recarga la página o vuelve en un rato."; });

function montar() {
  const svg = $("mapa"), sel = $("municipio-polvo"), ns = "http://www.w3.org/2000/svg";
  svg.setAttribute("viewBox", `-6 -6 ${mapa.ancho + 12} ${mapa.alto + 12}`);
  for (const m of mapa.municipios) {
    const p = document.createElementNS(ns, "path"), t = document.createElementNS(ns, "title");
    p.setAttribute("d", m.d); p.setAttribute("fill", COLOR[por[m.id].n]); p.dataset.id = m.id;
    t.textContent = `${m.nombre}: ${TXT[por[m.id].n][0].toLowerCase()}`; p.append(t);
    p.addEventListener("click", () => elegir(m.id, true)); svg.append(p);
    sel.add(new Option(m.nombre, m.id));
  }
  sel.addEventListener("change", () => elegir(sel.value, true));
  const cuenta = c => datos.municipios.filter(x => x.n === c).length;
  $("leyenda").replaceChildren(...Object.keys(COLOR).map(c => { const s = document.createElement("li"), i = document.createElement("i"); i.style.background = COLOR[c]; s.append(i, `${TXT[c][0]}: ${cuenta(c)}`); return s; }));
  // Aviso de calima en los próximos días
  const previstos = datos.municipios[0].prev.map((x, i) => [x.f, datos.municipios.filter(m => m.prev[i].calima).length]).filter(x => x[1]);
  if (previstos.length) { $("aviso").hidden = false; $("aviso").textContent = `Se espera calima el ${diaSem(previstos[0][0])} en ${previstos[0][1] === datos.municipios.length ? "toda la Región" : previstos[0][1] + " municipios"}.`; }
  $("fecha-polvo").textContent = larga(datos.fecha);
  const h = () => { const m = location.hash.match(/^#polvo-([a-z-]+)$/); return m && por[m[1]] ? m[1] : null; };
  elegir(h() || "murcia"); if (h()) sec.scrollIntoView();
  addEventListener("hashchange", () => { if (h()) { elegir(h()); sec.scrollIntoView(); } });
}

function elegir(id, usuario) {
  actual = mapa.municipios.find(m => m.id === id); const x = por[id];
  $("municipio-polvo").value = id;
  document.querySelectorAll("#mapa path").forEach(p => p.classList.toggle("sel", p.dataset.id === id));
  $("mapa").append(document.querySelector("#mapa path.sel"));
  $("p-disco").style.setProperty("--c", COLOR[x.n]);
  $("p-estado").textContent = TXT[x.n][0]; $("p-consejo").textContent = TXT[x.n][1];
  $("p-perdida").textContent = pct(x.p);
  $("p-lluvia").textContent = x.lluvia ? larga(x.lluvia) : "Hace más de 90 días";
  $("p-calima").textContent = x.calima ? larga(x.calima) : "Ninguna en 90 días";
  $("p-prev").replaceChildren(...x.prev.map(d => {
    const li = document.createElement("li"), i = document.createElement("i"), b = document.createElement("b");
    i.style.background = COLOR[d.n]; b.textContent = diaSem(d.f);
    li.append(i, b, d.calima ? (d.mm >= .5 ? "Lluvia de barro" : "Calima") : d.mm >= 5 ? "Lluvia que lava" : d.mm >= .5 ? "Lluvia floja" : "Sin lluvia"); return li;
  }));
  $("e-polvo").textContent = "";
  if (usuario) try { history.replaceState(null, "", "#polvo-" + id); } catch {}
}

const enlace = () => location.href.split("#")[0] + "#polvo-" + actual.id;
const frase = () => `Placas solares en ${actual.nombre}, ${larga(datos.fecha)}: ${TXT[por[actual.id].n][0].toLowerCase()} según el Semáforo del polvo de Solanter.`;

async function imagen() {
  await document.fonts.ready;
  const c = document.createElement("canvas"), g = c.getContext("2d"), x = por[actual.id];
  c.width = 1080; c.height = 1350;
  const f = (p, t, fam = "Archivo") => { g.font = `${p} ${t}px ${fam}, sans-serif`; };
  g.fillStyle = "#0B2545"; g.fillRect(0, 0, 1080, 1350);
  const logo = new Image(); logo.src = "img/solanter-fondo-oscuro.svg"; await logo.decode();
  g.drawImage(logo, 70, 70, 400, 400 * 82.2 / 683.33);
  g.fillStyle = "#fff"; f(500, 36, "Inter"); g.textAlign = "right"; g.fillText(larga(datos.fecha), 1010, 108); g.textAlign = "left";
  g.save(); g.translate(300, 180); g.scale(1.18, 1.18);
  for (const m of [...mapa.municipios.filter(m => m !== actual), actual]) {
    const p = new Path2D(m.d); g.fillStyle = COLOR[por[m.id].n]; g.fill(p);
    g.lineWidth = m === actual ? 6 : 1.2; g.strokeStyle = m === actual ? "#fff" : "#0B2545"; g.lineJoin = "round"; g.stroke(p);
  }
  g.restore();
  g.fillStyle = "#fff"; f(600, 44); g.fillText("Semáforo del polvo", 70, 1010);
  let t = 92; do f(800, t -= 4); while (g.measureText(actual.nombre).width > 940); g.fillText(actual.nombre, 70, 1105);
  g.fillStyle = COLOR[x.n]; g.beginPath(); g.arc(106, 1180, 36, 0, 7); g.fill();
  g.fillStyle = "#fff"; f(700, 58); g.fillText(TXT[x.n][0], 165, 1200);
  f(500, 34, "Inter"); g.fillStyle = "#C9D5E0"; g.fillText(`Pérdida estimada por polvo: ${pct(x.p)}`, 70, 1262); f(500, 28, "Inter"); g.fillText(location.host + location.pathname.replace(/\/(index\.html)?$/, ""), 70, 1310);
  return new Promise(r => c.toBlob(r, "image/png"));
}
const fichero = b => new File([b], `polvo-${actual.id}-${datos.fecha}.png`, { type: "image/png" });

let lista = null; // la imagen se prepara antes, porque compartir exige un toque reciente
const preparar = () => { const id = actual.id; imagen().then(b => { if (actual.id === id) lista = { id, f: fichero(b) }; }).catch(() => {}); };
$("compartir").addEventListener("pointerenter", preparar);
$("compartir").addEventListener("focus", preparar);
$("compartir").addEventListener("click", async () => {
  const d = { text: frase(), url: enlace() };
  try {
    if (navigator.share) {
      const con = lista?.id === actual.id && { ...d, files: [lista.f] };
      return await navigator.share(con && navigator.canShare?.(con) ? con : d);
    }
  } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(`${d.text} ${d.url}`); $("e-polvo").textContent = "Enlace copiado. Pégalo donde quieras."; }
  catch { $("e-polvo").textContent = d.url; }
});
$("guardar").addEventListener("click", async () => {
  const f = fichero(await imagen()), a = document.createElement("a");
  a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  $("e-polvo").textContent = "Imagen guardada en descargas.";
});
}
