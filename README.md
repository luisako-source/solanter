# Web de Solanter

Web estática, sin compilación. Se publica tal cual con GitHub Pages (rama `main`, carpeta raíz).

- `js/config.js`: teléfono, WhatsApp, correo, precios orientativos y supuestos de la calculadora.
- `index.html`: textos.
- `css/style.css`: estilos. `js/app.js`: portada interactiva, calculadora y formulario.

Antes de anunciarla: rellenar el contacto en `js/config.js`, añadir aviso legal y privacidad con los datos del titular, y quitar la línea `noindex` de `index.html`.

Para verla en local: `python3 -m http.server` y abrir `http://localhost:8000`.
