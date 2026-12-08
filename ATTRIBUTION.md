# Atribuciones

## Mapa

`data/world.json`, `data/elevation.png` y `data/coast.png` contienen una base de datos derivada de OpenStreetMap:

© colaboradores de OpenStreetMap — https://www.openstreetmap.org/copyright  
Licencia: Open Database License 1.0 (ODbL) — https://opendatacommons.org/licenses/odbl/1-0/

El extracto de partida es `murcia-latest.osm.pbf` de Geofabrik (https://download.geofabrik.de/europe/spain/murcia.html).

Una parte de los edificios (los que llevan `proc = 1` en los datos) no está en OpenStreetMap: el script los genera a lo largo de las calles residenciales donde el mapa aún no tiene edificios. Son una aproximación para el juego, no datos reales.

## IGN: relieve LiDAR y ortofoto

- `data/elevation.png`: Modelo Digital del Terreno MDT05 (obtenido de vuelos LiDAR PNOA), servicio WCS INSPIRE del IGN (https://servicios.idee.es/wcs-inspire/mdt), remuestreado a 10 m. © Instituto Geográfico Nacional de España, CC BY 4.0.
- `data/ortho/*.jpg` y el color de los tejados: Ortofoto PNOA máxima actualidad, servicio WMTS del IGN (https://www.ign.es/wmts/pnoa-ma), nivel 16. PNOA cedido por © Instituto Geográfico Nacional de España, CC BY 4.0.

## Catastro

Edificios (huella, número de plantas sobre rasante, uso y año) de San Javier, San Pedro del Pinatar, Los Alcázares y Torre-Pacheco: © Dirección General del Catastro, servicio INSPIRE Buildings (ATOM). Partes de edificio de Cartagena, La Unión y su entorno: © Dirección General del Catastro, servicio WFS INSPIRE de edificios (https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx). Se usan con reconocimiento de la fuente.

## Mapillary: señales y mobiliario urbano

Posición y tipo de las señales de tráfico, farolas, postes de tendido, papeleras, bancos e hidrantes (`mly` en `data/world.json` y parte de `lamps`): derivados de los objetos que Mapillary detecta automáticamente en las fotos a pie de calle que aporta su comunidad (teselas vectoriales `mly_map_feature_point` y `mly_map_feature_traffic_sign`, https://www.mapillary.com/developer). Las imágenes de Mapillary tienen licencia CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). No se incluye ninguna foto en el juego. Las caras de las señales se dibujan a mano en `src/streetprops.js`.

## Relieve de reserva

Rejilla de elevación obtenida de Terrain Tiles (Mapzen, alojadas en AWS Open Data: https://registry.opendata.aws/terrain-tiles/). Las teselas combinan varias fuentes públicas, entre ellas SRTM (NASA), GMTED2010 (USGS), ETOPO1 (NOAA) y otras. La lista completa y el texto de atribución están en https://github.com/tilezen/joerd/blob/master/docs/attribution.md.

## Software

- three.js r170 — MIT — https://github.com/mrdoob/three.js
- Fuente Archivo (Google Fonts) — SIL Open Font License

## Inspiración

Murcia Driver, de dperezcabrera (https://dperezcabrera.github.io/murcia-driver/). Este proyecto no contiene código ni recursos de aquel.

## Rótulos con texto real (`data/signage.json`)

Generado por `tools/signage.py` a partir de OpenStreetMap (ODbL): nombres de calle (`name`), salidas de autovía (`motorway_junction` con `ref`), destinos de los ramales (`destination`, `destination:ref`) y límites municipales. Las placas de calle siguen el modelo de las *Instrucciones técnicas para la rotulación y colocación de placas de nominación de vías* del Ayuntamiento de Cartagena (placa azul ultramar RAL 5002, rótulo blanco en tipografía Antonio, altura de 3,5 m y 0,95 m desde la esquina); el escudo se representa de forma esquemática. Los carteles flecha blancos sobre las señales de dirección que detecta Mapillary se rotulan con los núcleos reales que quedan en el sentido de la marcha (el texto exacto de cada cartel no se conoce).

## Tipografías

- Antonio (Bold) — © The Antonio Project Authors, SIL Open Font License 1.1 (`vendor/fonts/OFL-antonio.txt`).
- Overpass (Bold) — © The Overpass Project Authors, SIL Open Font License 1.1 (`vendor/fonts/OFL-overpass.txt`).

## Modelo 3D del Mistral GT (`assets/models/concept-car.glb`)

«Car Concept», de Eric Chadwick © 2024 Darmstadt Graphics Group GmbH, con licencia Creative Commons Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/). Procede de los modelos de ejemplo de Khronos (https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) y, a su vez, de un modelo de dominio público (CC0) de «Unity Fan». Cambios: soldado de vértices, simplificación al 50 % con bordes bloqueados y compresión Meshopt (gltf-transform). Los logotipos de Khronos no forman parte de la licencia.

## Texturas, HDRI y mobiliario de la fase 3 (`assets/tex`, `assets/models/kit_*`)

Recursos de Poly Haven (https://polyhaven.com) con licencia **CC0 1.0** (dominio público). No exigen atribución; se registran por trazabilidad:

- Texturas: Clean Asphalt, Asphalt Track, Concrete Tiles, White Stucco 02, Worn Plaster Wall, Concrete Wall 008, Coral Stone Wall, Clay Roof Tiles, Gravel Road, Coast Sand 05, Dry Riverbed Rock, Weathered Planks. Reprocesadas (color con AO; normal + rugosidad empaquetadas). Detalle en `assets/tex/README.md`.
- HDRI: Blue Lagoon (1K).
- Modelos: Outdoor Table Chair Set 01 (James Ray Cock), Modular Street Seating (GurJas Studios), Lifebuoy (Hank Kaamura). Reprocesados con `tools/buildkit.mjs` (selección de piezas, simplificación y atlas). Detalle en `assets/models/README.md`.

Las fotografías de referencia de `docs/REFERENCIAS_CABO_DE_PALOS.md` no forman parte del juego: solo se enlazan, con su licencia y su autor.
