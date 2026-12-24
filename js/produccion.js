{
const $ = id => document.getElementById(id), C = window.SOLANTER;
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const nf = n => new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" }).format(n);
const num = id => parseFloat($(id).value.trim().replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0;
let datos, texto = "";

fetch("datos/produccion.json").then(r => r.ok ? r.json() : Promise.reject()).then(d => {
  datos = d;
  d.municipios.forEach(m => $("pr-mun").add(new Option(m.nombre, m.id))); $("pr-mun").value = "murcia";
  MES.forEach((m, i) => $("pr-mes").add(new Option(m, i)));
  $("pr-mes").value = (new Date().getMonth() + 11) % 12;
}).catch(() => { $("produccion").hidden = true; });

let tocado = false;
$("pr-luz").addEventListener("input", () => { tocado = true; });
$("pr-kwp").addEventListener("input", () => { if (!tocado) $("pr-luz").value = (num("pr-kwp") > 15 ? C.precioLuz.nave : C.precioLuz.vivienda).toFixed(2).replace(".", ","); });

$("fprod").addEventListener("submit", e => {
  e.preventDefault(); if (!datos) return;
  const m = datos.municipios.find(x => x.id === $("pr-mun").value), i = +$("pr-mes").value, kwp = num("pr-kwp"), real = num("pr-kwh"), luz = num("pr-luz");
  const mal = kwp <= 0 ? "pr-kwp" : $("pr-kwh").value.trim() === "" ? "pr-kwh" : null;
  $("pr-error").textContent = mal ? "Escribe la potencia y los kWh que produjo." : "";
  if (mal) { $("pr-res").hidden = true; return $(mal).focus(); }
  // Margen: lo que cambia ese mes de un año a otro, con un mínimo del 10 %
  const medio = m[$("pr-ori").value][i] * kwp, margen = Math.max(.10, 1.3 * m.sd[i]), lo = medio * (1 - margen), hi = medio * (1 + margen);
  const raro = real > hi * 1.25, bien = real >= lo, algo = real >= lo * .85;
  $("pr-res").hidden = false; $("pr-res").dataset.n = raro || bien ? "bien" : algo ? "algo" : "mal";
  $("pr-tit").textContent = raro ? "Sale demasiado alto" : bien ? "Producen lo que deberían" : algo ? "Producen algo menos de lo normal" : "Producen bastante menos de lo normal";
  $("pr-esp").textContent = `De ${nf(lo)} a ${nf(hi)} kWh`; $("pr-real").textContent = `${nf(real)} kWh`;
  const falta = [lo - real, medio - real].map(x => Math.max(0, x) * luz);
  $("pr-eur").textContent = raro || bien ? "" : `Con la luz a ${$("pr-luz").value} € el kWh, son de ${nf(falta[0])} a ${nf(falta[1])} € menos ese mes.`;
  $("pr-que").textContent = raro ? "Comprueba la potencia, el mes y que los kWh sean de un solo mes." : bien ? "Este mes no hay nada que haga sospechar. Vuelve a mirarlo después de una calima." : "Puede ser suciedad, una sombra nueva, un grupo de placas parado o el inversor. Si no viertes a la red, también es normal que el inversor frene cuando no consumes.";
  // Barra: lo esperado frente a lo real
  const top = Math.max(hi, real) * 1.08, p = x => (100 * x / top).toFixed(1) + "%";
  $("pr-banda").style.left = p(lo); $("pr-banda").style.width = p(hi - lo); $("pr-marca").style.left = p(real);
  $("pr-pedir").hidden = raro || bien;
  texto = `En ${MES[i]} mi instalación de ${$("pr-kwp").value.trim()} kWp en ${m.nombre} produjo ${nf(real)} kWh. Lo esperable era de ${nf(lo)} a ${nf(hi)} kWh.`;
  $("pr-res").focus();
});
$("pr-pedir").addEventListener("click", () => {
  $("q-revision").checked = true; $("q-limpieza").checked = false; $("nota").value = texto;
  $("municipio").value ||= $("pr-mun").selectedOptions[0].textContent;
});
}
