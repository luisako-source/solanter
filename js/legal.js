{
const C = window.SOLANTER, T = C.titular, v = { ...T, email: C.email, telefono: C.telefono, web: location.host + location.pathname.replace(/[^/]*$/, "") };
const listo = !!(T.nombre && T.nif && T.domicilio && C.email);
// Enlaces del pie y del formulario, solo cuando los datos están completos
document.querySelectorAll("[data-legal]").forEach(e => { e.hidden = !listo; });
document.querySelectorAll("[data-pendiente]").forEach(e => { e.hidden = listo; });
document.querySelectorAll("[data-t]").forEach(e => { e.textContent = v[e.dataset.t] || ""; });
document.querySelectorAll("[data-si]").forEach(e => { e.hidden = !v[e.dataset.si]; });
}
