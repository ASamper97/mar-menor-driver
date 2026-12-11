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

## Coches glTF de la fase 3 (`assets/models/car_*.glb`, `assets/models/fleet_cars.glb`)

Modelos de **Daniel Zhabotinsky** (https://sketchfab.com/DanielZhabotinsky), con licencia **Creative Commons Attribution 4.0 International** (https://creativecommons.org/licenses/by/4.0/). Descargados de Sketchfab con la sesión del propietario del proyecto; licencia, autor y origen comprobados en la ficha y en los metadatos `asset.extras` de cada archivo.

| Uso en el juego | Modelo original |
|---|---|
| Calima (jugador), tráfico y aparcados | Milano '95 — https://sketchfab.com/3d-models/milano-95-low-poly-model-122a22d210234596ad23623588d0d166 |
| Salitre (jugador), tráfico y aparcados | Kiri '94 — https://sketchfab.com/3d-models/kiri-94-low-poly-model-b92072c8cd9d4ee6b3c0be45de48223c |
| Levante (jugador) | Libeccio V6 '91 — https://sketchfab.com/3d-models/libeccio-v6-91-low-poly-model-2e14302c06b546b0821af441da718b68 |
| Calblanque (jugador), tráfico y aparcados | Urban '10 — https://sketchfab.com/3d-models/urban-10-low-poly-model-2866efdfa943484391ef8313768e074d |
| Caldero (jugador) | French delivery van — https://sketchfab.com/3d-models/french-delivery-van-low-poly-model-a350a422d200485ea57778dc42139edc |
| Flamenco (jugador) | Lolita '91 — https://sketchfab.com/3d-models/lolita-91-low-poly-model-128691a403ec4dd5af28c2e7c9037a3a |
| Tráfico y aparcados | Compact '07 — https://sketchfab.com/3d-models/compact-07-low-poly-model-25c6874d173a4f6ca63e150bbd505686 |
| Tráfico y aparcados | Ace '11 — https://sketchfab.com/3d-models/ace-11-low-poly-model-055ff8a21b8d4d279debca089e2fafcd |
| Tráfico y aparcados | Sigil '07 — https://sketchfab.com/3d-models/sigil-07-low-poly-model-22abe5284d4c4b55920b8462eb24a8c1 |
| Tráfico y aparcados | Kiri '10 — https://sketchfab.com/3d-models/kiri-10-low-poly-model-7fd6e15785fa4aa9bfd6e31eb7c97ba6 |
| Tráfico y aparcados | Olympic '95 — https://sketchfab.com/3d-models/olympic-95-low-poly-model-4809a093a0f341409757298a9e7e0003 |
| Tráfico y aparcados | Sialia SW '68 — https://sketchfab.com/3d-models/sialia-sw-68-low-poly-model-eea2291a90f04a4b860c9e74be14f2d6 |

Cambios (`tools/buildcar.mjs`, `tools/buildfleet.mjs`): orientación y escala, ruedas separadas y renombradas, insignias y adhesivos retirados, matrículas sustituidas por placas españolas, texturas reducidas a WebP de 1024 px y compresión Meshopt; para el tráfico, interior y bajos eliminados, color horneado en los vértices y simplificación a 5.000 triángulos. Los nombres de los coches del juego son propios.

## Vegetación glTF de la fase 3 (`assets/models/veg_kit.glb`)

Licencia **Creative Commons Attribution 4.0 International** (https://creativecommons.org/licenses/by/4.0/), comprobada en la ficha y en los metadatos de cada archivo:

| Uso en el juego | Modelo original | Autor |
|---|---|---|
| Palmera canaria | Realistic HD Canary Island date palm (31/40) — https://sketchfab.com/3d-models/realistic-hd-canary-island-date-palm-3140-622ffb9dc2904166a1b6f58de6cee854 | PlantCatalog (https://sketchfab.com/PlantCatalog) |
| Palmera datilera | Realistic HD Date palm (17/78) — https://sketchfab.com/3d-models/realistic-hd-date-palm-1778-9a6e53a3c4a94c3c8144492709fca607 | PlantCatalog |
| Washingtonia | Realistic HD California fan palm (1/25) — https://sketchfab.com/3d-models/realistic-hd-california-fan-palm-125-043b0134ef134978aff9fa44067f5715 | PlantCatalog |
| Palmito | Realistic HD Mediterranean fan palm (1/30) — https://sketchfab.com/3d-models/realistic-hd-mediterranean-fan-palm-130-093ea16cae024efa828b00b472061864 | PlantCatalog |
| Chumbera | Realistic HD Barbary fig (13/54) — https://sketchfab.com/3d-models/realistic-hd-barbary-fig-1354-d672d67572e9419ebc2317a3016e8612 | PlantCatalog |
| Pino piñonero | Umbrella Pine — https://sketchfab.com/3d-models/umbrella-pine-0de584cdb07a408c8e411d892cb2c9a7 | rhcreations (https://sketchfab.com/rhcreations) |

Cambios (`tools/buildveg.mjs`): color de las hojas horneado en los vértices y follaje simplificado; las palmeras, que en el original son ejemplares jóvenes, llevan un estípite adulto generado con la textura de tronco del propio modelo; texturas a WebP y compresión Meshopt.

## Elementos del territorio (`data/territory.json`)

Posiciones de chimeneas, pozos mineros, castillete, paradas de autobús y puntos de reciclaje, y trazado de las carreteras para los carteles de entrada a población: © OpenStreetMap contributors, con licencia Open Database License 1.0 (https://opendatacommons.org/licenses/odbl/). Extraídos con `tools/territory.py` del extracto regional de Geofabrik. Los límites municipales usados en `docs/TERRITORIAL_PLAN.md` tienen la misma procedencia.


## Lugares emblemáticos (fase 3)

Plantas de los edificios y posiciones de OpenStreetMap © colaboradores de OpenStreetMap (ODbL 1.0). Descripciones consultadas solo como observación, sin copiar textos ni usar imágenes: Wikipedia en español (Gran Hotel de Cartagena, Casa del Piñón, Mercado público de La Unión), M. C. Serrano Hidalgo y otros, estudio sobre la obra de Víctor Beltrí (core.ac.uk/download/132572342.pdf), Guía Repsol, itrem.carm.es, structurae.net, mymurcia.com, megaconstrucciones.net, Revista Murciana de Antropología y Jornadas de Patrimonio Cultural de la Región de Murcia (molinos de San Pedro del Pinatar). Los modelos son geometría propia.

## Fase 3, consolidación (10/12 tarde)

- Parcelas agrícolas, nombres de lugar y límites municipales: © colaboradores de OpenStreetMap, ODbL 1.0. La clasificación de las parcelas usa la ortofoto PNOA (© Instituto Geográfico Nacional, CC BY 4.0) solo para medir el verde.
- Iglesias de Roldán, San Javier, San Pedro del Pinatar, Torre-Pacheco, Santiago de la Ribera y Pozo Estrecho; Puente del Estacio: modelos propios. Las fotos de Wikimedia Commons y los textos consultados (enlazados en cada ficha de `tools/landmarks.py`) se usaron solo como observación; no se ha copiado ninguna imagen ni texto.

## Fase 3, cierre (10/12 noche)

- Templos, plazas, fuentes, ayuntamientos, comercios y monumentos usados para situar piezas y escaparates: © colaboradores de OpenStreetMap, ODbL 1.0.
- Fotos de Wikimedia Commons consultadas solo como observación para las iglesias de El Algar, Los Urrutias, Los Belones, Los Nietos, Dolores de Pacheco, Alumbres, La Aparecida y La Palma, la Torre Llagostera, el antiguo CIM y la Casa del Pueblo del Llano del Beal (licencias CC BY, CC BY-SA y CC0 indicadas en cada archivo; enlaces en `tools/landmarks.py`). No se ha copiado ninguna imagen.
- Medidas del CASA C-101 (12,25 m de largo, 10,6 m de envergadura, 4,25 m de alto): ficha «Pieza destacada, tercer trimestre 2022» del Museo de Aeronáutica y Astronáutica (ejercitodelaireydelespacio.defensa.gob.es); el modelo es propio.

## Fase 3, cierre territorial y validación (11/12)

- Trazados, plazas, paseos, andén, árboles, estatuas, bustos y boyas laterales usados en `data/plazas.json`: © colaboradores de OpenStreetMap, ODbL 1.0 (identificadores en `tools/plazas.py`).
- Fotos de Wikimedia Commons consultadas solo como observación (no se usan como textura ni se copian): «Calle Mayor in Cartagena, Spain.jpg» (CC BY 3.0), «Calle Mayor2.JPG» y «Calle mayor, Cartagena - panoramio.jpg» (CC BY-SA 3.0), «Bayán australiano (Ficus macrophylla), plaza de San Francisco, Cartagena», «20211116.Cartagena, Spain.-027/-029.jpg» y «+26.112.2021 in Cartagena. 12.jpg» (CC BY-SA 4.0), «Paseo Alfonso XII, Cartagena, Spain.jpg» (CC0), «Alcazaba Zoco (20230508 123227).jpg» (CC BY-SA 4.0), «Vista del Puerto Tomás Maestre - La Manga Del Mar Menor - panoramio.jpg» (CC BY-SA 3.0), «Amanecer en el Mar Menor .jpg» (CC BY-SA 3.0), «MOJON001-005.jpg» (CC BY 2.5) y «Busto en la Plaza Párroco Andrés Cánovas Cánovas, Balsicas 01-03.jpg» (CC BY 4.0; no se ha usado: sin posición).
- Textos consultados como observación: Región de Murcia Turismo e itrem.carm.es (Plaza de San Francisco, monumento a Isidoro Máiquez, paseo de la Muralla del Mar y sus Washingtonia, esculturas del paseo de Alfonso XII, Castillo de Ros), Ayuntamiento de Cartagena (carta de servicios de Playa Honda), Wikipedia en español (Estación de Balsicas-Mar Menor), avisos a navegantes de Figaro Nautisme (luces del canal del Estacio) y Murcia Today (Puerto Tomás Maestre).
- Todos los modelos y pavimentos son geometría y sombreadores propios.
