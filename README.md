# Radar de eventos tech

Mapa y calendario de **competiciones de robótica, hackatones, eventos de tecnología, concursos aeroespaciales y congresos** de todo el mundo, con filtros por ámbito (mundo, continente o país), tipo, mes, precio, formato y público.

Es una web estática: HTML, CSS y JavaScript sin servidor ni compilación. Funciona directamente en GitHub Pages.

## Publicarla en GitHub Pages

1. Crea un repositorio nuevo en GitHub (por ejemplo `radar-eventos`) y súbele **todo el contenido de esta carpeta** (que `index.html` quede en la raíz del repositorio).
   - Desde la web: *Add file → Upload files* y arrastra todos los archivos y carpetas.
2. Ve a **Settings → Pages**.
3. En *Build and deployment*, elige **Source: Deploy from a branch**, rama `main` y carpeta `/ (root)`. Pulsa **Save**.
4. En uno o dos minutos la web estará en `https://TU-USUARIO.github.io/radar-eventos/`.

## Añadir o corregir un evento

Todos los eventos están en [`data/events.js`](data/events.js). Copia un bloque `{ ... }` y cambia los campos; el propio archivo explica cada uno.

- Si la fecha **está confirmada** en la web oficial: usa `start` y `end` (`AAAA-MM-DD`) y `status: "confirmada"`.
- Si **no está confirmada**: usa solo `month` (`AAAA-MM`), `status: "estimada"` y explica en `dateNote` de dónde sale el mes. **No se inventan días.**
- Pon siempre en `source` la página donde has comprobado la fecha.
- Si el país es nuevo, añádelo en `COUNTRIES` (arriba del mismo archivo) con su continente y su código numérico ISO 3166 (sirve para resaltarlo en el mapa).

Cualquier persona puede proponer cambios con un *pull request* sobre ese archivo.

## Exportar a Google Calendar

El botón **«Exportar a Google Calendar»** (en la lista y en el calendario) da dos opciones:

1. **Suscribirse:** añade el calendario `calendario.ics` de la web a Google Calendar y se actualiza solo. Solo funciona con la web ya publicada en GitHub Pages (por https).
2. **Descargar e importar:** descarga un `.ics` con los eventos que se ven en ese momento con los filtros. Se importa en Google Calendar → Ajustes → *Importar y exportar*.

Solo se exportan eventos con **fecha confirmada**; los «por confirmar» no tienen día y no se inventan.

`calendario.ics` se genera a partir de `data/events.js`:

- Automáticamente: la acción `.github/workflows/calendario.yml` lo regenera cada vez que cambias `data/events.js` en la rama `main`. Si es la primera vez, ve a *Settings → Actions → General → Workflow permissions* y marca **Read and write permissions** para que pueda guardar el archivo.
- A mano: `node tools/build-ics.mjs` y sube el `calendario.ics` resultante.

Google Calendar refresca las suscripciones cada varias horas, así que un cambio puede tardar en aparecer.

## Qué hace la web

- **Mapa** con los eventos agrupados según el zoom; al pulsar un grupo se acerca a esa zona.
- **Calendario** mensual con una barra de los 12 meses. Los eventos sin día confirmado aparecen aparte, en el mes que les toca.
- **Lista** ordenable por fecha, nombre o país.
- **Filtros**: ámbito (todo el mundo, un continente o un país), tipo de evento, búsqueda por texto, rango de meses, fecha confirmada o por confirmar, precio, formato (presencial, híbrido, en línea), público (universidad, escolar, profesional, abierto) y ocultar los ya celebrados.
- **Ficha de cada evento** con web oficial, enlace a Google Calendar, descarga `.ics`, cómo llegar, enlace directo (`#ev-id`) y la fuente de la fecha.
- Tema claro y oscuro, y diseño adaptado a móvil.

## Créditos

- Mapa: [Leaflet](https://leafletjs.com/) (licencia BSD-2, incluido en `js/vendor/`), contornos de países de [Natural Earth](https://www.naturalearthdata.com/) vía `world-atlas` (dominio público), teselas de Esri (World Light/Dark Gray Canvas; © Esri, HERE, Garmin, © OpenStreetMap). Se usan porque no necesitan clave.
- Tipografías: Space Grotesk e Inter (Google Fonts).
- Hecho por Uni-Makers EPSE. Datos revisados el 17 de diciembre de 2026.
