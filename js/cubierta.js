{
const $ = id => document.getElementById(id);
// g: respuestas que obligan a parar; r: respuestas que hay que revisar
const PREG = [
  ["¿Cómo se sube a la cubierta?", [["fija", "Escalera fija o acceso interior"], ["mano", "Escalera de mano"], ["plataforma", "Plataforma elevadora"], ["nada", "No hay acceso preparado"]],
    { mano: ["r", "Acceso", "La escalera de mano debe estar sujeta, sobresalir un metro por arriba y usarse solo para subir y bajar."], plataforma: ["r", "Acceso", "Quien lleve la plataforma necesita formación. Bajarse de la cesta a la cubierta exige un procedimiento propio."], nada: ["g", "Acceso", "Falta una forma segura de subir y bajar."] }],
  ["¿De qué es la cubierta?", [["firme", "Hormigón o panel en buen estado"], ["chapa", "Chapa fina u oxidada"], ["fibro", "Fibrocemento"], ["ns", "No lo sé"]],
    { chapa: ["g", "Resistencia", "Alguien competente tiene que confirmar que aguanta el peso de una persona y por dónde se puede pisar."], fibro: ["g", "Fibrocemento", "Se rompe al pisarlo y, si es antiguo, puede llevar amianto. Sin un informe previo no se pisa ni se limpia."], ns: ["g", "Resistencia", "Hay que saber de qué es y si aguanta antes de que suba nadie."] }],
  ["¿Hay lucernarios o placas translúcidas?", [["no", "No hay"], ["prot", "Sí, con red o protección"], ["sin", "Sí, sin proteger"], ["ns", "No lo sé"]],
    { prot: ["r", "Lucernarios", "Comprueba que la protección cubre todos y sigue en buen estado."], sin: ["g", "Lucernarios", "Hay que protegerlos con red, reja o pasarela. Parecen suelo y no aguantan a una persona."], ns: ["g", "Lucernarios", "Hay que localizarlos antes de subir. Con polvo encima no se distinguen."] }],
  ["¿Tiene barandilla o peto de 90 cm en los bordes?", [["si", "Sí, en todo el perímetro"], ["parte", "Solo en parte"], ["no", "No"], ["ns", "No lo sé"]],
    { parte: ["r", "Bordes", "Los tramos sin barandilla necesitan protección o quedar fuera de la zona de trabajo."], no: ["b", "Bordes", "Sin protección en los bordes, hay que poner barandillas provisionales o redes. Si no es posible, trabajar sujetos."], ns: ["r", "Bordes", "Mide el peto: por debajo de 90 cm no protege como barandilla."] }],
  ["¿Hay línea de vida o puntos de anclaje?", [["rev", "Sí, revisados"], ["sin", "Sí, sin papeles de revisión"], ["no", "No"], ["ns", "No lo sé"]],
    { sin: ["r", "Línea de vida", "No debería usarse hasta que la revise una empresa especializada y lo deje por escrito."], no: ["a", "Línea de vida", "No es obligatoria en todas las naves, pero sin ella y sin protección en los bordes no hay a qué sujetarse."], ns: ["r", "Línea de vida", "Busca el certificado de instalación y la última revisión."] }],
  ["¿Se puede llegar a las placas sin pisarlas?", [["si", "Sí, hay pasillos"], ["no", "No, están pegadas o al borde"], ["ns", "No lo sé"]],
    { no: ["r", "Paso entre placas", "Quizá convenga limpiar desde plataforma o con pértiga, sin entrar entre las filas."], ns: ["r", "Paso entre placas", "Una foto desde arriba suele bastar para verlo."] }],
  ["¿Tu evaluación de riesgos incluye los trabajos en la cubierta?", [["si", "Sí"], ["no", "No"], ["ns", "No lo sé"]],
    { no: ["r", "Papeles", "Pide a tu servicio de prevención que la incluya y prepara la información de riesgos para las empresas que suban."], ns: ["r", "Papeles", "Pregúntaselo a tu servicio de prevención. Las empresas que suban necesitan esa información."] }]
];
$("cub-preg").innerHTML = PREG.map(([p, ops], i) => `<fieldset><legend>${i + 1}. ${p}</legend><div class="opciones cub-op">${ops.map(([v, t]) => `<label><input type="radio" name="cub${i}" value="${v}" required><span>${t}</span></label>`).join("")}</div></fieldset>`).join("");

let resumen = "";
$("fcub").addEventListener("submit", e => {
  e.preventDefault();
  const v = PREG.map((_, i) => document.querySelector(`input[name=cub${i}]:checked`).value), parar = [], revisar = [];
  PREG.forEach(([, , casos], i) => {
    const c = casos[v[i]]; if (!c) return; let [n, t, d] = c;
    // Bordes abiertos: grave si además no hay anclajes fiables. Sin línea de vida: solo importa si faltan bordes.
    if (n === "b") n = v[4] === "rev" ? "r" : "g";
    if (n === "a") { if (v[3] === "si") return; n = "r"; }
    (n === "g" ? parar : revisar).push([t, d]);
  });
  const lista = (id, x) => { $(id).hidden = !x.length; $(id).querySelector("ul").replaceChildren(...x.map(([t, d]) => { const li = document.createElement("li"), b = document.createElement("b"); b.textContent = t + ". "; li.append(b, d); return li; })); };
  lista("cub-parar", parar); lista("cub-rev", revisar);
  $("cub-tit").textContent = parar.length ? "Que no suba nadie todavía" : revisar.length ? "Hay cosas que resolver antes de subir" : "Por lo que cuentas, buen punto de partida";
  $("cub-res").dataset.n = parar.length ? "mal" : revisar.length ? "algo" : "bien";
  $("cub-res").hidden = false; $("cub-estado").textContent = "";
  resumen = [["Antes de que suba nadie:", parar], ["Por revisar:", revisar]].filter(x => x[1].length).map(([t, x]) => `${t}\n${x.map(y => `- ${y[0]}. ${y[1]}`).join("\n")}`).join("\n\n") || "Test de cubierta sin puntos pendientes.";
  $("cub-res").focus();
});
$("fcub").addEventListener("change", () => { $("cub-res").hidden = true; });
$("cub-copiar").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText("Revisión de la cubierta\n\n" + resumen); $("cub-estado").textContent = "Lista copiada."; }
  catch { $("cub-estado").textContent = "Tu navegador no deja copiar. Haz una captura de la lista."; }
});
$("cub-pedir").addEventListener("click", () => { $("lugar").value = "nave"; $("nota").value = "Test de cubierta.\n" + resumen; });
}
