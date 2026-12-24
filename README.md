# Web de Solanter

Web estática, sin compilación. Se publica tal cual con GitHub Pages (rama `main`, carpeta raíz).

- `js/config.js`: teléfono, WhatsApp, correo, precios orientativos y supuestos de la calculadora.
- `index.html`: textos.
- `css/style.css`: estilos. `js/app.js`: portada interactiva, calculadora y formulario.

## Semáforo del polvo

`semaforo/calcular.py` descarga cada mañana datos públicos de la NOAA (GEFS-Aerosols y GFS, sin clave), estima la suciedad de los 45 municipios con el modelo de Coello y Boyle (2019) y escribe `datos/semaforo.json`. Lo lanza `.github/workflows/semaforo.yml`. Los umbrales están al principio del script. Si los datos tienen más de cuatro días, la web oculta el semáforo.

El mapa sale de [es-atlas](https://github.com/martgnz/es-atlas) (MIT), con límites municipales del IGN (CC BY 4.0).

## Para abrir la web

1. Rellenar `js/config.js`: teléfono, WhatsApp, correo y titular. El aviso de «todavía no hemos empezado» desaparece solo, y salen los enlaces legales.
2. Revisar `aviso-legal.html` y `privacidad.html`.
3. Confirmar precios, mínimo por visita y los compromisos de los apartados de seguridad y de reparación.
4. Poner el dominio propio en Settings > Pages y cambiar la dirección de `og:image` en `index.html`.
5. Quitar la línea `noindex` de `index.html` para que Google la encuentre.

Al cambiar un archivo de `css` o `js`, sube el número de `?v=3` en los HTML para que los móviles no usen la copia antigua.

Para verla en local: `python3 -m http.server` y abrir `http://localhost:8000`.
