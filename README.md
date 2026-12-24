# Web de Solanter

Web estática, sin compilación. Se publica tal cual con GitHub Pages (rama `main`, carpeta raíz).

- `js/config.js`: teléfono, WhatsApp, correo, precios orientativos y supuestos de la calculadora.
- `index.html`: textos.
- `css/style.css`: estilos. `js/app.js`: portada interactiva, calculadora y formulario.

## Semáforo del polvo

`semaforo/calcular.py` descarga cada mañana datos públicos de la NOAA (GEFS-Aerosols y GFS, sin clave), estima la suciedad de los 45 municipios con el modelo de Coello y Boyle (2019) y escribe `datos/semaforo.json`. Lo lanza `.github/workflows/semaforo.yml`. Los umbrales están al principio del script. Si los datos tienen más de cuatro días, la web oculta el semáforo.

El mapa sale de [es-atlas](https://github.com/martgnz/es-atlas) (MIT), con límites municipales del IGN (CC BY 4.0).

## Otras herramientas

- `js/direccion.js` y `js/casa3d.js`: buscador de la portada y tejado en 3D (Three.js, en `lib/three`). Los edificios están en `datos/edificios`, una celda de 0,01 grados por archivo: altura en decímetros (0 si no se sabe) y contorno en millonésimas de grado. Salen de Overture Maps 2026-12-16, licencia ODbL, y se generan con `semaforo/edificios.py`.
- `js/espacio.js`: foto diaria de satélite de NASA GIBS. Se descarga en el navegador de quien visita la web.
- `js/produccion.js`: compara la producción de un mes con la esperable. Los datos están en `datos/produccion.json` y se generan una sola vez con `semaforo/produccion.py` (NASA POWER y pvlib).
- `js/tejado.js`: cuenta placas sobre la ortofoto PNOA del IGN. Usa Leaflet, copiado en `lib/leaflet`, y el buscador de CartoCiudad.
- `js/cubierta.js`: preguntas y respuestas del test de cubierta para naves.

## Para abrir la web

1. Rellenar `js/config.js`: teléfono, WhatsApp, correo y titular. El aviso de «todavía no hemos empezado» desaparece solo, y salen los enlaces legales.
2. Revisar `aviso-legal.html` y `privacidad.html`.
3. Confirmar precios, mínimo por visita y los compromisos de los apartados de seguridad y de reparación.
4. Poner el dominio propio en Settings > Pages y cambiar la dirección de `og:image` en `index.html`.
5. Quitar la línea `noindex` de `index.html` para que Google la encuentre.

Al cambiar un archivo de `css` o `js`, sube el número de `?v=6` en los HTML para que los móviles no usen la copia antigua.

Para verla en local: `python3 -m http.server` y abrir `http://localhost:8000`.
