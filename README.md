# Mar Menor Driver

**[Jugar ahora](https://asamper97.github.io/mar-menor-driver/)** · [Código](https://github.com/ASamper97/mar-menor-driver)

Juego de conducción en 3D, de código abierto, por el **Mar Menor, La Manga, Cartagena y el Campo de Cartagena**. Funciona en el navegador, sin instalar nada, y está hecho con datos abiertos de OpenStreetMap.

- Unos 1.000 km² de mapa real: de San Pedro del Pinatar a Cartagena y de Torre-Pacheco a Cabo de Palos.
- 43.000 calles, 26.000 edificios de OpenStreetMap y unos 61.000 más generados donde el mapa aún no tiene edificios.
- El Mar Menor y el Mediterráneo con su costa real: islas, golas, puertos, playas y salinas.
- Relieve real de las sierras de Cartagena, Calblanque y el Cabezo Gordo.
- Ciclo de día y noche, lluvia, nubes, farolas, ventanas que se encienden y el faro de Cabo de Palos girando.
- Tráfico con semáforos, peatones, veleros en la laguna y molinos de viento.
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
src/materials.js      sombreadores: fachadas procedurales, suelo, agua del Mar Menor y del Mediterráneo
src/sky.js            cielo, sol, luna, nubes, niebla, lluvia, ciclo día/noche
src/car.js            modelos de coche procedurales y física de conducción
src/collide.js        colisiones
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
2. Abre `tools/fetch-elevation.html` en un navegador (servido por HTTP) y guarda `elevacion-marmenor.bin`.
3. Ejecuta:

```bash
pip install osmium shapely numpy scipy pillow
python3 tools/build_data.py murcia-latest.osm.pbf elevacion-marmenor.bin data/
```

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
- Relieve: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) de Mapzen en AWS Open Data. Sus fuentes y atribuciones están en [ATTRIBUTION.md](ATTRIBUTION.md).
- three.js: MIT, © autores de three.js.
