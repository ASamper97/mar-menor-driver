# Inventario de recursos gráficos

Estado a 9 de diciembre de 2026, tarde (rama `remaster/cabo-de-palos`). Todo lo que hay en el repositorio es propio, generado por código o de licencia libre compatible. **Ningún recurso procede de GTA ni de otros juegos comerciales. No se ha comprado nada.**

## Incluidos en el juego

| Recurso | Ruta | Origen | Licencia | Atribución | Tamaño en disco | Memoria de GPU (medida o calculada) |
|---|---|---|---|---|---|---|
| 12 materiales PBR (24 JPG) | `assets/tex/*_a.jpg`, `*_n.jpg` | Poly Haven, 1K, reprocesados | CC0 1.0 | No exigida; registrada en `assets/tex/README.md` | 3,3 MB | 64 MB calculados (2 matrices de 4×1024² + 2 de 8×512², RGBA8 con mipmaps); 32 MB en perfil «baja» (todo a 512) |
| HDRI Blue Lagoon 1K | `assets/tex/blue_lagoon_1k.hdr` | Poly Haven | CC0 1.0 | Ídem | 1,5 MB | Semiflotante 1024×512, sin mipmaps (~4 MB) más el PMREM que ya existía |
| Kit de mobiliario (mesa, silla, banco, salvavidas) | `assets/models/kit_cabo.glb`, `kit_a.jpg`, `kit_n.jpg` | Poly Haven, glTF 1K, reprocesados con `tools/buildkit.mjs` | CC0 1.0 | No exigida; autores en `assets/models/README.md` | 0,98 MB | Atlas 1536×1024 ×2 con mipmaps: ~16,8 MB calculados |
| 12 materiales PBR en KTX2 (UASTC + zstd, con mipmaps) | `assets/tex/ktx/*.ktx2` | Los mismos de Poly Haven, codificados con `tools/buildktx.mjs` | CC0 1.0 | No exigida | 16 MB | **16 MB medidos** (`PBR.bytes`, transcodificado a BC7) frente a 64 MB en RGBA8; los JPG quedan como reserva (`?pbrjpg`, navegadores sin BC7/ASTC/ETC2) |
| 6 coches del jugador | `assets/models/car_*.glb` | Sketchfab, Daniel Zhabotinsky, reprocesados con `tools/buildcar.mjs` | CC BY 4.0 | **Obligatoria**: `ATTRIBUTION.md` y descripción del coche en el garaje | 9,4 MB en total (1,0–1,7 MB cada uno) | Texturas WebP 1024: solo el coche elegido |
| Tráfico y aparcados (9 modelos) | `assets/models/fleet_cars.glb` | Ídem, simplificados a 5.000 triángulos con color en los vértices (`tools/buildfleet.mjs`) | CC BY 4.0 | **Obligatoria**: `ATTRIBUTION.md` | 0,38 MB | Sin texturas; geometría instanciada a menos de 60 m (tráfico) y 45 m (aparcados); el modelo procedural sigue de lejos |
| Vegetación (3 palmeras, pino, palmito, chumbera) | `assets/models/veg_kit.glb` | Sketchfab, PlantCatalog y rhcreations, reprocesados con `tools/buildveg.mjs` | CC BY 4.0 | **Obligatoria**: `ATTRIBUTION.md` | 3,0 MB | Detalle cercano instanciado (50–80 m); de lejos, las palmeras y matas procedurales |
| Barcos, cabos, defensas, boyas y aparejos | `src/marina.js` | Generados por código | Propio | — | 0 | Geometría compartida e instanciada; modelos detallados en los trozos cercanos y sencillos en los lejanos |
| Elementos reales del territorio (chimeneas, pozos, castillete, paradas, reciclaje, entradas de población) | `data/territory.json` | OpenStreetMap, extraído con `tools/territory.py` | ODbL 1.0 | **Obligatoria**: «© OpenStreetMap contributors» (`ATTRIBUTION.md`) | 49 KB | Modelos propios (`src/territoryprops.js`), instanciados por trozo |
| Huertos, invernaderos, marquesinas, contenedores, chimeneas y señales S-500 | `src/world.js`, `src/territoryprops.js`, `src/materials.js` | Generados por código | Propio | — | 0 | Geometría compartida e instanciada |
| Mistral GT (fase 2) | `assets/models/concept-car.glb` | Khronos glTF Sample Assets («Car Concept») | CC BY 4.0 | **Obligatoria**: `ATTRIBUTION.md` | 2,6 MB | Solo si se elige el coche |
| Ortofoto, relieve, mapa, catastro, Mapillary | `data/` | IGN, OSM, Catastro, Mapillary | CC BY 4.0 / ODbL / CC BY-SA 4.0 (detecciones) | `ATTRIBUTION.md` | — | — |
| RGBELoader (three r170) | `vendor/three/examples/jsm/loaders/RGBELoader.js` | three.js | MIT | `ATTRIBUTION.md` (three.js) | — | — |

## Solo como referencia (no incluidas)

- 49 fotografías de Wikimedia Commons de Cabo de Palos: `docs/REFERENCIAS_CABO_DE_PALOS.md`. Licencias: dominio público, CC0, CC BY 2.0–4.0 y CC BY-SA 2.0–4.0, leídas una a una de los metadatos.

## Descargados y no usados (fuera del repositorio)

- Poly Haven CC0: Ocean Buoy, Planter Pot Clay, Street Lamp 01 y 02. La farola victoriana no corresponde a Cabo de Palos según las referencias (nº 36 del catálogo). La boya de Poly Haven no se usa: las boyas del puerto se generan por código, en el mismo estilo que los barcos.
- Kiri '86 (Daniel Zhabotinsky, CC BY 4.0): descargado con el resto; no se incluye en el repositorio.

## Bloqueados

| Recurso | Motivo | Qué haría falta |
|---|---|---|
| Fachada de la iglesia de Santa María del Mar | No hay ninguna foto libre del exterior ni planos publicados; las fuentes de texto solo dicen que es moderna y está en el Paseo del Puerto, junto al centro de visitantes | Una foto propia o con licencia libre |

## Fase 3, personalidad territorial (10/12)

| Recurso | Origen | Licencia |
|---|---|---|
| `data/landmarks.json` | `tools/landmarks.py` con geometría de OpenStreetMap y descripciones de fuentes de texto citadas en cada ficha | ODbL 1.0 (geometría); el resto es elaboración propia |
| Detalle de lugares emblemáticos, puente y molinos | geometría procedural propia (`src/landmarks.js`, `src/props.js`) | propia |
| Atlas de rótulos de comercio | dibujado en tiempo de ejecución con las fuentes del juego (`src/shopnames.js`); nombres genéricos inventados | propia |
| Textura de luz de farolas | generada en tiempo de ejecución con las farolas de OSM (`src/nightlight.js`) | propia / ODbL |

## Fase 3, consolidación (10/12 tarde)

| Recurso | Origen | Licencia |
|---|---|---|
| `data/agri.json` | `tools/agri.py`: parcelas agrícolas de OSM clasificadas con la ortofoto PNOA (índice de verde) | geometría ODbL 1.0; ortofoto PNOA © Instituto Geográfico Nacional, CC BY 4.0 (ya atribuida) |
| `data/places.json`, `data/place_municipality.json` | `tools/places.py`: nombres de lugar y límites municipales de OSM | ODbL 1.0 |
| Iglesias (`data/landmarks.json`, `churches`) | geometría de OSM; forma y colores por observación de fotos públicas de Wikimedia Commons (no se usan como textura) | ODbL 1.0 (geometría); modelo propio |
| Atlas de hojas de los huertos | dibujado por código en tiempo de ejecución | propio |

## Fase 3, cierre (10/12 noche)

| Recurso | Origen | Licencia |
|---|---|---|
| `data/localfeatures.json` | `tools/localfeatures.py`: templos, plazas, fuentes, ayuntamientos, pantalanes, paseos, monumentos y museos de OSM por núcleo | ODbL 1.0 |
| `data/localkit.json`, `src/localkit.js` | `tools/localkit.py`: posiciones de OSM; geometría propia (fuentes, banderas, C-101, torre, bancos, vagoneta) | ODbL 1.0 (posiciones); modelos propios |
| `data/shopedges.json` | `tools/shopfronts.py`: comercios de OSM y lados de edificio a la calle | ODbL 1.0 |
| `data/nucleos.json`, `docs/nucleos.md` | `tools/nucleos.py`: revisión por núcleo | elaboración propia sobre datos ODbL |
| Iglesias nuevas (`data/landmarks.json`) | planta de OSM; forma y color observados en fotos de Wikimedia Commons citadas en cada ficha (no se usan como textura) | ODbL 1.0 (planta); modelo propio |
| Teja y revoco de los edificios singulares | sombreador propio (`src/landmarks.js`) | propio |

## Fase 3, cierre territorial y validación (11/12)

| Recurso | Origen | Licencia |
|---|---|---|
| `data/plazas.json`, `src/plazas.js` | `tools/plazas.py`: geometría de OSM (calle Mayor, plazas, paseos, andén, árboles, estatuas, boyas); pavimentos por sombreador propio, ficus con la copa del árbol de alineación existente, arcos y torre del Zoco, farolas, boyas y andén modelados por código | ODbL 1.0 (posiciones); modelos y sombreadores propios |
| `src/bench.js` | banco de pruebas propio | propio |

No se ha añadido ninguna textura, modelo descargado ni recurso de terceros.

## Fase 4 (20/12)

| Recurso | Origen | Licencia |
|---|---|---|
| `assets/models/protagonist.glb` | `tools/blender/protagonist.py`: modelado, esqueleto y animaciones por script en Blender 5.3 | propio |
| `assets/models/car_brisa.glb` | `tools/blender/car_brisa.py`: carrocería, ópticas y ruedas por script en Blender 5.3; diseño inventado, sin marca | propio |
| Música de la radio | `src/radio.js`: compuesta y sintetizada en tiempo real por el juego (Web Audio); no hay archivos de audio | propio |

## Garaje y pruebas previas a la fase 5 (20/12)

Se reutilizan los coches existentes. La corrección del guardado y las pruebas de colisiones y reaparición no añaden recursos ni modifican los modelos. El Brisa sigue siendo un coche opcional con menos detalle que los modelos CC BY.

## Fase 5.1 — Autobuses y paradas (21/12)

| Recurso | Origen | Licencia |
|---|---|---|
| Paradas y planos de entorno | Posiciones y orientación de `data/territory.json` y vías de `data/world.json`, ya distribuidas. Los planos y los rótulos se dibujan en `src/territoryprops.js` | Datos © colaboradores de OpenStreetMap, ODbL 1.0. Diseño propio |
| Cubierta, cristales, banco, apoyo de hormigón y poste | Geometría propia en `src/territoryprops.js` | Propio |
| Cabina, conductor, puertas, ruedas y luces | Modelado original por código sobre el autobús existente en `src/fleet.js` | Propio |
| Comparativas de Cala Flores | Capturas del juego en Chromium con SwiftShader, sin ilustraciones externas | Mismas atribuciones que el juego |

Son modelos genéricos. OSM confirma cubierta en 234 paradas y ausencia de cubierta en 129. Se conserva la aproximación anterior de mostrar cubierta en las 381 sin dato. No se ha comprobado el diseño de cada parada sobre el terreno. Sin archivos de terceros nuevos, marcas ni logotipos añadidos.

## Fase 5.2 — Señalización local y pasajeros (21/12)

| Elemento | Procedencia y alcance |
|---|---|
| Placa de parada y pictograma | Dibujo propio por código sobre la referencia de la [señal S-19 del catálogo español](https://www.boe.es/boe/dias/2025/06/17/pdfs/BOE-A-2025-12199.pdf#page=363). La franja inferior con línea y nombre es una adaptación para el juego. |
| Números de línea | Correspondencias de nombres cotejadas con los listados del operador de las [líneas 43](https://www.transportesurbanoscartagena.es/tiempos-de-espera/linea/43) y [44](https://www.transportesurbanoscartagena.es/tiempos-de-espera/linea/44). No se importan tablas, horarios ni gráficos del operador. |
| Planos del entorno | Calles, paradas y costa ya disponibles en `data/world.json`, `data/territory.json` y `data/coast.png`. Se mantienen las atribuciones del mapa en [ATTRIBUTION.md](../ATTRIBUTION.md), incluidos los datos © colaboradores de OpenStreetMap (ODbL 1.0). |
| Colores y mobiliario | Observación de referencias de [autobuses de La Manga en Onda Regional](https://www.orm.es/noticias-2024/el-autobus-de-la-manga-tendra-siete-paradas-mas-hasta-septiembre/) y de [marquesinas de La Manga](https://www.laopiniondemurcia.es/municipios/2023/09/28/manga-convierte-municipio-smart-city-92560817.html). Las bandas azules, el verde de carrocería y los colores de las placas son aproximaciones propias. |
| Viajeros y capturas | Peatones articulados existentes en `src/people.js`. Las imágenes `f5b_*.jpg` son capturas del juego con SwiftShader. |
| Pavimento y base de la marquesina | Subdivisión local de la geometría en `src/sidewalks.js` y solera adaptada al relieve en `src/territoryprops.js`. Se reutilizan las aceras y las alturas del mapa. El ajuste no corrige todas las discontinuidades en pendientes o límites de trozos. |

Las referencias fotográficas solo se usaron para observar. No se han incorporado fotografías, logotipos ni archivos de terceros. La rotulación carece de certificación oficial. La correspondencia por zona y nombre no verifica la ubicación precisa del poste en cada sentido.
