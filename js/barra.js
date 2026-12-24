// Barra fija de contacto. Solo salen los botones con dato en config.js; sin datos no hay barra.
{
const C = window.SOLANTER, tel = (C.telefono || "").replace(/\D/g, "").replace(/^(00)?34(?=\d{9}$)/, "");
const datos = [
  tel && ["Llamar", C.telefono, "tel:+34" + tel, '<path d="M6.6 3.5 9 8 7 10c1 2.8 4.2 6 7 7l2-2 4.5 2.400v3.100c0 .6-.5 1-1 1C10.5 21.5 2.5 13.5 2.5 4.500c0-.5.4-1 1-1z"/>'],
  C.whatsapp && ["WhatsApp", "", `https://wa.me/${C.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent("Hola, quiero información para mis placas solares.")}`, '<path d="M3 21l1.5-4.800A9 9 0 1 1 8 19.600z"/><path d="M8.5 10.500h7M8.5 13.500h4.5"/>'],
  C.email && ["Correo", C.email, "mailto:" + C.email, '<path d="M3 5.500h18v13H3z"/><path d="m3 6.5 9 7 9-7"/>']
].filter(Boolean);
if (datos.length) {
  const nav = document.createElement("nav"); nav.className = "barra"; nav.setAttribute("aria-label", "Contacto");
  for (const [nombre, dato, href, icono] of datos) {
    const a = document.createElement("a"); a.href = href;
    a.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${icono}</svg>`;
    const t = document.createElement("span"); t.textContent = nombre; a.append(t);
    if (dato) { const d = document.createElement("small"); d.textContent = dato; a.append(d); }
    nav.append(a);
  }
  document.body.append(nav); document.body.classList.add("con-barra");
}
}
