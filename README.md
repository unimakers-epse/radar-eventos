# Radar de eventos

Mapa y calendario de **competiciones de robótica, hackatones, concursos de cohetes y satélites, competiciones de vehículos, ferias de tecnología y congresos** de todo el mundo, con sus plazos de inscripción. Lo mantiene [Uni-Makers EPSE](https://unimakers-epse.github.io/), el club de mecatrónica de la Escuela Politécnica Superior de Elche (UMH).

**Web:** https://unimakers-epse.github.io/radar-eventos/

Es una web estática: HTML, CSS y JavaScript, sin servidor, sin compilación y sin claves. También funciona abriendo `index.html` en el ordenador.

## Qué hace

- **Mapa** con los eventos agrupados según el zoom, los nombres de los países en español y anillos de distancia desde Elche o desde tu ubicación. De cerca aparecen las calles.
- **Barra de meses** bajo el mapa: pulsa un mes para filtrar; con mayúsculas eliges un tramo.
- **Calendario** mensual y vista de **año completo**, con los eventos y los plazos.
- **Plazos** de inscripción abiertos, ordenados por urgencia.
- **Guardados**: marca eventos con la estrella, mira cuáles se pisan y comparte la lista con un enlace.
- **Filtros** por ámbito, tipo, distancia, inscripción, meses, precio, formato y público. Se guardan en la dirección, así que una búsqueda se puede compartir.
- **Exportar**: suscripción en Google Calendar (todo, España, solo plazos o por tipo), archivo `.ics` y tabla `.csv`.
- Tema oscuro y claro, versión para móvil, instalable como aplicación y con copia para usarla **sin conexión**.

Los guardados y la ubicación se quedan en el navegador de cada persona. No hay cookies ni estadísticas.

## Añadir o corregir un evento

Todos los eventos están en [`data/events.js`](data/events.js). Copia un bloque `{ ... }` y cambia los campos; el propio archivo explica cada uno.

- Si la fecha **está confirmada** en la web oficial: usa `start` y `end` (`AAAA-MM-DD`) y `status: "confirmada"`.
- Si **no está confirmada**: usa solo `month` (`AAAA-MM`), `status: "estimada"` y explica en `dateNote` de dónde sale el mes. **No se inventan días.**
- Si se conoce el plazo: `deadline` (`AAAA-MM-DD`), `deadlineWhat` (qué se cierra ese día) y `signupSource` (dónde lo has visto). Si solo se sabe el estado, `signup: "abierta"`, `"cerrada"` o `"pronto"`.
- Pon siempre en `source` la página donde has comprobado la fecha.
- Si el país es nuevo, añádelo en `COUNTRIES` (arriba del mismo archivo) con su continente y su código numérico ISO 3166, que sirve para resaltarlo en el mapa.
- Al terminar una revisión, cambia `DATA_DATE`.

Para comprobar que no se ha colado ningún fallo: `node tools/check-events.mjs`.

Quien no use GitHub a diario puede proponer un evento con el [formulario](https://github.com/unimakers-epse/radar-eventos/issues/new?template=evento.yml).

## Calendarios para suscribirse

| Archivo | Contenido |
|---|---|
| `calendario.ics` | Todos los eventos con día confirmado y todos los plazos |
| `calendarios/espana.ics` | Solo España |
| `calendarios/plazos.ics` | Solo plazos de inscripción |
| `calendarios/robotica.ics`, `hackathon.ics`, `espacio.ics`, `vehiculos.ics`, `tech.ics`, `ciencia.ics` | Uno por tipo |

La acción `.github/workflows/calendario.yml` revisa los datos y regenera estos archivos cada vez que cambia `data/events.js` en `main`. Necesita *Settings → Actions → General → Workflow permissions → Read and write permissions*. A mano: `node tools/build-ics.mjs`.

Google Calendar refresca las suscripciones cada varias horas, así que un cambio puede tardar en aparecer.

## Cómo está organizado

| Archivo | Para qué |
|---|---|
| `data/events.js` | Los eventos |
| `data/world.js` | Contornos y nombres de los países |
| `js/nucleo.js` | Fechas, distancias, filtros y estado |
| `js/mapa.js` | El mapa |
| `js/vistas.js` | Lista, barra de meses, calendario y año |
| `js/ficha.js` | Ficha de cada evento, exportar e información |
| `js/app.js` | Conecta los botones con todo lo anterior |
| `css/style.css` | Aspecto; los colores están al principio |
| `sw.js` | Uso sin conexión |

Si añades un archivo que la web necesite sin conexión, ponlo en la lista de `sw.js`. Si cambias una imagen, una fuente o Leaflet, sube el número de `CACHE` en ese mismo archivo.

## Publicarla en otra cuenta

Sube todo el contenido a un repositorio, con `index.html` en la raíz, y en **Settings → Pages** elige *Deploy from a branch*, rama `main`, carpeta `/ (root)`. Cambia también la dirección del repositorio en `js/nucleo.js` (`R.REPO`) y las direcciones de `og:` en `index.html`.

## Créditos

- Mapa: [Leaflet](https://leafletjs.com/) (licencia BSD-2, en `js/vendor/`), contornos de [Natural Earth](https://www.naturalearthdata.com/) (dominio público) y calles de Esri (World Light/Dark Gray Canvas; © Esri, HERE, Garmin, © OpenStreetMap).
- Tipografía: [Archivo](https://github.com/Omnibus-Type/Archivo), con licencia SIL Open Font (en `css/fuentes/`).
- Hecho por Uni-Makers EPSE. Datos revisados el 23 de diciembre de 2026.
