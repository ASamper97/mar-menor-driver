# Mar Menor Driver

**[Jugar ahora](https://asamper97.github.io/mar-menor-driver/)** · [Código](https://github.com/ASamper97/mar-menor-driver)

Juego de conducción en 3D, de código abierto, por el **Mar Menor, La Manga, Cartagena y el Campo de Cartagena**. Funciona en el navegador, sin instalar nada, y está hecho con datos abiertos de OpenStreetMap.

- Unos 1.000 km² de mapa real: de San Pedro del Pinatar a Cartagena y de Torre-Pacheco a Cabo de Palos.
- Descarga en las **plantas de residuos reales**: El Gorguel y el Centro de Gestión de Residuos de San Javier.
- Relieve **LiDAR** del IGN (MDT05, a 10 m) y **ortofoto PNOA** del IGN como suelo real y color de cada tejado.
- **Aceras en 3D con bordillo** en todas las calles urbanas (unos 14 km² de baldosa): el coche nota el escalón al subirse.
- **Coches aparcados** en cordón en las calles de sentido único y llenando los aparcamientos en superficie; más tráfico circulando.
- **Peatones articulados** (cadera, rodillas, codos) que pasean, giran en las esquinas o cruzan la calle, charlan en corrillos o se sientan en los bancos.
- **Suspensión por rueda** (cabeceo, balanceo, botes) y **objetos derribables**: señales, papeleras y bancos salen volando si les das.
- **Señales de tráfico, farolas, postes, papeleras y bancos reales**: unos 8.000 de cada, situados con los objetos que [Mapillary](https://www.mapillary.com) detecta en fotos a pie de calle (stop, ceda, prohibido, velocidad, pasos de peatones, rotondas, aparcamiento, paneles de dirección…).
- **Edificios reales del Catastro** con su número de plantas en toda la zona: San Javier, San Pedro del Pinatar, Los Alcázares y Torre-Pacheco (servicio ATOM) y Cartagena, La Unión y su campo (servicio WFS, `tools/fetch-catastro-wfs.html`).
- **Monumentos de Cartagena**: cúpulas del Palacio Consistorial, Teatro Romano, murallas, un crucero en el muelle de Alfonso XII y buques de la Armada en el Arsenal.
- **Rótulos con texto real**: unas 28.600 placas de calle en las esquinas (en Cartagena, con el modelo azul oficial del Ayuntamiento), paneles azules de autovía con el número de salida, los destinos y las placas de carretera con su color (A-/AP- azul, N- rojo, autonómicas naranja/amarillo) y carteles flecha blancos hacia los pueblos reales. Se generan con `python3 tools/signage.py murcia.osm.pbf data/world.json data/signage.json`; los tipos de orilla, con `python3 tools/shores.py murcia.osm.pbf data`.
- **Orillas por tipo**: muelles de hormigón con norays en los puertos (Cabo de Palos, Cartagena, puertos del Mar Menor), costa rocosa con rompiente y playas de arena, según OpenStreetMap (`tools/shores.py`). Rótulos con el nombre real de unos 1.000 bares, restaurantes, farmacias y tiendas, con toldos y terrazas. Detalles en [docs/REMASTER.md](docs/REMASTER.md).
- **Semáforos reales** (unos 580 de Mapillary) y **pasos de cebra** de OpenStreetMap y Mapillary, que los peatones usan para cruzar.
- **Abolladuras**: la chapa se hunde donde chocas.
- **Paseos marítimos**: barandillas, pantalanes de madera con sus casetas de balneario en el Mar Menor, chiringuitos y pasarelas en las playas.
- 43.000 calles de OpenStreetMap con su ancho ajustado a las fachadas.
- El Mar Menor y el Mediterráneo con su costa real: islas, golas, puertos, playas y salinas.
- Relieve real de las sierras de Cartagena, Calblanque y el Cabezo Gordo.
- Ciclo de día y noche, lluvia, nubes, farolas, ventanas que se encienden y el faro de Cabo de Palos girando.
- Vida en la calle: coches, furgonetas, autobuses, motos y bicis que respetan los semáforos; peatones en grupos, familias y gente mayor; bañistas, toallas y sombrillas en las playas; veleros en la laguna y molinos de viento.
- Física de conducción con deslizamiento de neumáticos, derrapes, daños y seis coches.
- Misiones: un asiático para el capitán, caldero en Cabo de Palos, contrarreloj por La Manga, persecución, huida, ruta de los molinos, gota fría y taxi.
- GPS con rutas por la red de calles, minimapa y mapa grande con viaje rápido.

Inspirado en [Murcia Driver](https://dperezcabrera.github.io/murcia-driver/), de dperezcabrera. Este proyecto no reutiliza su código: es un motor nuevo.

## Jugar en local

No hace falta compilar nada. Sirve la carpeta con cualquier servidor estático:

```bash
python3 -m http.server 8000
# y abre http://localhost:8000
```

Abrir `index.html` directamente con `file://` no funciona, porque el navegador bloquea la carga de módulos y datos.

## Publicar en GitHub Pages

1. Sube el repositorio a GitHub.
2. En *Settings → Pages*, elige *GitHub Actions* como origen.
3. El flujo `.github/workflows/pages.yml` publica la carpeta tal cual en cada `push` a `main`.

## Controles

| Tecla | Acción |
| --- | --- |
| W / ↑ | Acelerar |
| S / ↓ | Frenar y marcha atrás |
| A / D | Girar |
| Espacio | Freno de mano |
| C | Cambiar cámara (arrastra el ratón para mirar alrededor) |
| M | Mapa: clic para el GPS, mayúsculas + clic para viajar |
| R | Volver a la carretera |
| T / Y | Avanzar una hora / cambiar el tiempo |
| H | Claxon |
| Esc | Pausa |

También funciona con mando y con botones táctiles en el móvil.

## Cómo está hecho

```
index.html            interfaz (menú, HUD, mapa)
src/main.js           arranque, bucle, cámara, entrada, menús
src/data.js           carga y decodificación de los datos, relieve y costa
src/world.js          mundo por trozos de 500 m: suelo pintado, edificios, marcas viales, árboles, farolas, agua, puentes
src/real.js           lo leído en la foto aérea: árboles, coches aparcados y asfalto (data/real.json, data/anchos.json); la pintura, las palmeras de avenida y los lados de aparcamiento, en data/marcas.json
src/materials.js      sombreadores: fachadas procedurales, suelo, agua del Mar Menor y del Mediterráneo
src/sky.js            cielo, sol, luna, nubes, niebla, lluvia, ciclo día/noche
src/car.js            modelos de coche procedurales y física de conducción
src/collide.js        colisiones
src/prueba.js         prueba de rendimiento que se lanza desde el menú
src/traffic.js        grafo de calles, GPS (A*), tráfico, semáforos y peatones
src/missions.js       misiones
src/hud.js            velocímetro, minimapa y mapa grande
src/audio.js          sonido sintetizado (motor, neumáticos, olas, lluvia, sirena)
src/props.js          palmeras, pinos, farolas, semáforos, molinos, faros, barcos, sombrillas
tools/build_data.py   genera data/ a partir de OpenStreetMap y la elevación
tools/fetch-elevation.html  descarga la rejilla de elevación desde el navegador
vendor/three/         three.js r170 (MIT)
```

Todo es procedural: no hay modelos ni texturas externas. Las fachadas, los tejados, el agua y el suelo se dibujan en los sombreadores o en lienzos generados al vuelo.

## Regenerar los datos

1. Descarga `murcia-latest.osm.pbf` de [Geofabrik](https://download.geofabrik.de/europe/spain/murcia.html).
2. Abre `tools/fetch-elevation.html` (servido por HTTP) y guarda `elevacion-marmenor.bin` (relieve de reserva).
3. Sigue `tools/fetch-ign.html` para descargar el MDT05 y la ortofoto PNOA del IGN y los edificios del Catastro, y desempaquétalos:

```bash
python3 tools/unpak.py mdt05-marmenor.bin raw/mdt
python3 tools/unpak.py pnoa-marmenor.bin raw/pnoa
python3 tools/unpak.py catastro-marmenor.bin raw/catastro && (cd raw/catastro && for z in *.zip; do unzip -o $z -d ${z%.zip}; done)
```

   Para las señales y el mobiliario urbano, abre `tools/fetch-mapillary.html` con tu propio token de cliente de Mapillary (gratis en https://www.mapillary.com/dashboard/developers) y guarda `mapillary-marmenor.bin`. No hace falta desempaquetarlo.

4. Genera los datos del juego:

```bash
pip install osmium shapely numpy scipy pillow pyproj lxml tifffile imagecodecs mapbox-vector-tile
python3 tools/build_data.py murcia-latest.osm.pbf elevacion-marmenor.bin data/ \
  mdt=raw/mdt pnoa=raw/pnoa catastro=raw/catastro mly=mapillary-marmenor.bin
```

Las cuatro últimas opciones son voluntarias: sin ellas se usa el relieve de reserva, suelo pintado y edificios de OpenStreetMap.

Para comprobar que nada queda mal colocado (árboles o farolas en la calzada, dentro de edificios o en el agua):

```bash
python3 tools/audit.py data/
```

Para cambiar la zona, edita el recuadro (`S, N, W, E`) y el origen (`LAT0, LON0`) al principio de `tools/build_data.py`, y los mismos límites en `tools/fetch-elevation.html`.

## Cómo colaborar

Hay ideas para todos los niveles en [CONTRIBUTING.md](CONTRIBUTING.md): misiones nuevas, monumentos, edificios del Catastro, puentes a varios niveles, mejores coches, música, multijugador…

## Licencias

- Código: [MIT](LICENSE).
- Datos del mapa en `data/`: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), con licencia [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Si redistribuyes o modificas los datos, deben seguir bajo ODbL.
- Relieve MDT05, alturas de edificios PNOA-LiDAR y ortofoto PNOA: © Instituto Geográfico Nacional de España, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Edificios: © Dirección General del Catastro, con reconocimiento de la fuente.
- Posición y tipo de señales, farolas y mobiliario urbano: derivados de las detecciones de [Mapillary](https://www.mapillary.com) sobre fotos con licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Relieve de reserva: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) de Mapzen en AWS Open Data. Fuentes y atribuciones en [ATTRIBUTION.md](ATTRIBUTION.md).
- three.js: MIT, © autores de three.js.
