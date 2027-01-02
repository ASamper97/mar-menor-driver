# Atribuciones

## Mapa

`data/world.json`, `data/elevation.png` y `data/coast.png` contienen una base de datos derivada de OpenStreetMap:

© colaboradores de OpenStreetMap — https://www.openstreetmap.org/copyright  
Licencia: Open Database License 1.0 (ODbL) — https://opendatacommons.org/licenses/odbl/1-0/

El extracto de partida es `murcia-latest.osm.pbf` de Geofabrik (https://download.geofabrik.de/europe/spain/murcia.html).

Una parte de los edificios (los que llevan `proc = 1` en los datos) no está en OpenStreetMap: el script los genera a lo largo de las calles residenciales donde el mapa aún no tiene edificios. Son una aproximación, no datos reales, y el juego ya no las dibuja: donde el Catastro no tiene edificios, no hay edificios.

## IGN: relieve LiDAR y ortofoto

- `data/elevation.png`: Modelo Digital del Terreno MDT05 (obtenido de vuelos LiDAR PNOA), servicio WCS INSPIRE del IGN (https://servicios.idee.es/wcs-inspire/mdt), remuestreado a 10 m. © Instituto Geográfico Nacional de España, CC BY 4.0.
- `data/alturas.json`: altura de 4.223 edificios de todo el mapa (cascos, periferias, pedanías y La Manga), del Modelo Digital de Superficies normalizado de edificación (PNOA-LiDAR, 2,5 m), servicio WCS del IGN (https://wcs-mds.idee.es/mds), con `tools/lidar.py`. CC BY 4.0 scne.es.
- `data/osm.json`: bancos, papeleras y especie de algunos árboles, de OpenStreetMap (extracto del 1 de enero de 2027, © colaboradores de OpenStreetMap, ODbL), con `tools/osm.py`.
- `data/viajes.json`: camino por las carreteras de OpenStreetMap (ODbL) hasta la planta de residuos de cada pueblo, con `tools/viajes.js`. Situación de las plantas: resolución ambiental AAS20180001 de la CARM (Centro de Gestión de Residuos de San Javier) y OpenStreetMap (El Gorguel).
- `data/lineas.json`: torres y líneas eléctricas de OpenStreetMap (extracto del 1 de enero de 2027, © colaboradores de OpenStreetMap, ODbL), con `tools/lineas.py`.
- `data/pueblos/planta_*.json` y `assets/models/lugar_planta_*`: plantas de residuos modeladas para el juego a partir de la ortofoto PNOA, el LIDAR y OpenStreetMap; fachadas, puertas y maquinaria son estimación.
- `data/marcas.json` y `tools/marcas_vistas.txt`: pintura de la calzada, palmeras de dos avenidas, lados de aparcamiento y anchos de las calles de las rutas, leídos en el vuelo «Campo de Cartagena» de 5 cm por píxel (agosto y septiembre de 2022, ortofoto provisional), servicio WMS PNOA histórico del IGN (https://www.ign.es/wms/pnoa-historico). Las imágenes no se guardan en el repositorio. © Instituto Geográfico Nacional de España, CC BY 4.0.
- `data/ortho/*.jpg` y el color de los tejados: Ortofoto PNOA máxima actualidad, servicio WMTS del IGN (https://www.ign.es/wmts/pnoa-ma), nivel 16. PNOA cedido por © Instituto Geográfico Nacional de España, CC BY 4.0.
- `data/orto/*.jpg`: Ortofoto PNOA máxima actualidad, servicio WMS del IGN (https://www.ign.es/wms-inspire/pnoa-ma), a 0,5 m por píxel en los cascos urbanos y con las sombras retiradas (`tools/orto_fina.py`). PNOA cedido por © Instituto Geográfico Nacional de España, CC BY 4.0.

## Catastro

Edificios (huella, número de plantas sobre rasante, uso y año) de San Javier, San Pedro del Pinatar, Los Alcázares y Torre-Pacheco: © Dirección General del Catastro, servicio INSPIRE Buildings (ATOM). Partes de edificio de Cartagena, La Unión y su entorno: © Dirección General del Catastro, servicio WFS INSPIRE de edificios (https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx). Se usan con reconocimiento de la fuente.

## Mapillary: señales y mobiliario urbano

Posición y tipo de las señales de tráfico, farolas, postes de tendido, papeleras, bancos e hidrantes (`mly` en `data/world.json` y parte de `lamps`): derivados de los objetos que Mapillary detecta automáticamente en las fotos a pie de calle que aporta su comunidad (teselas vectoriales `mly_map_feature_point` y `mly_map_feature_traffic_sign`, https://www.mapillary.com/developer). Las imágenes de Mapillary tienen licencia CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). No se incluye ninguna foto en el juego. Las caras de las señales se dibujan a mano en `src/streetprops.js`.

## Relieve de reserva

Rejilla de elevación obtenida de Terrain Tiles (Mapzen, alojadas en AWS Open Data: https://registry.opendata.aws/terrain-tiles/). Las teselas combinan varias fuentes públicas, entre ellas SRTM (NASA), GMTED2010 (USGS), ETOPO1 (NOAA) y otras. La lista completa y el texto de atribución están en https://github.com/tilezen/joerd/blob/master/docs/attribution.md.

## Texturas de detalle (`assets/tex`)

Materiales escaneados de Poly Haven (https://polyhaven.com), dominio público (CC0 1.0), adaptados con `tools/textures.py`:

| Capa | Material | Autores |
|---|---|---|
| asfalto | [asphalt_pit_lane](https://polyhaven.com/a/asphalt_pit_lane) | Dimitrios Savva |
| calle (tierra de los alcorques) | [dirt_floor](https://polyhaven.com/a/dirt_floor) | eye-candy.xyz |
| calle (hojas) | [dry_decay_leaves](https://polyhaven.com/a/dry_decay_leaves) | Amal Kumar |
| asfalto2 (agrietado) | [asphalt_02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel |
| enlucido | [plastered_wall](https://polyhaven.com/a/plastered_wall) | Amal Kumar |
| desconchado | [white_rough_plaster](https://polyhaven.com/a/white_rough_plaster) | Rob Tuytel |
| muro | [concrete_wall_008](https://polyhaven.com/a/concrete_wall_008) | Dario Barresi, Charlotte Baglioni |
| teja | [clay_roof_tiles_02](https://polyhaven.com/a/clay_roof_tiles_02) | Amal Kumar |
| ladrillo | [red_brick](https://polyhaven.com/a/red_brick) | Rob Tuytel |
| baldosa | [floor_pavement](https://polyhaven.com/a/floor_pavement) | Dario Barresi, Charlotte Baglioni |
| chapa | [painted_metal_shutter](https://polyhaven.com/a/painted_metal_shutter) | Dario Barresi, Rico Cilliers, Charlotte Baglioni |
| tierra | [brown_mud_dry](https://polyhaven.com/a/brown_mud_dry) | Rob Tuytel |
| arena | [sand_01](https://polyhaven.com/a/sand_01) | Rob Tuytel |
| cesped | [grass_ground](https://polyhaven.com/a/grass_ground) | Charlotte Baglioni |
| seco | [withered_grass](https://polyhaven.com/a/withered_grass) | Charlotte Baglioni |

El hormigón (desgaste genérico) lo calcula `tools/textures.py`, sin recursos de terceros.

## Cielos (`assets/sky`)

Cielos fotografiados de Poly Haven, dominio público (CC0 1.0), convertidos con `tools/cielos.py`: kloofendal_48d_partly_cloudy_puresky, kloofendal_38d_partly_cloudy_puresky, kloppenheim_06_puresky, qwantani_sunrise_puresky, qwantani_dusk_2_puresky, kloofendal_overcast_puresky y overcast_soil_puresky. Autores: Greg Zaal, Jarod Guest y Sergej Majboroda.

## Modelos 3D (`assets/models`)

Modelados y horneados con Blender mediante los scripts de `tools/blender`. Materiales de partida de Poly Haven, dominio público (CC0 1.0):

- Camión y contenedores: [rusty_metal_02](https://polyhaven.com/a/rusty_metal_02), [green_metal_rust](https://polyhaven.com/a/green_metal_rust) y [brown_mud_dry](https://polyhaven.com/a/brown_mud_dry) (Rob Tuytel); [rusty_metal_04](https://polyhaven.com/a/rusty_metal_04) y [weathered_pvc_tank](https://polyhaven.com/a/weathered_pvc_tank) (Amal Kumar).
- Coches, moto y bicicleta: propios, sin recursos de terceros.
- Árboles y matas: [island_tree_01](https://polyhaven.com/a/island_tree_01), [weed_plant_02](https://polyhaven.com/a/weed_plant_02) (Rob Tuytel y Rico Cilliers); [shrub_01](https://polyhaven.com/a/shrub_01) (Rico Cilliers); [palm_tree_bark](https://polyhaven.com/a/palm_tree_bark) (Dimitrios Savva y Rico Cilliers); [pine_bark](https://polyhaven.com/a/pine_bark) (Dimitrios Savva); [sakura_bark](https://polyhaven.com/a/sakura_bark), [bark_willow_02](https://polyhaven.com/a/bark_willow_02), [palm_bark](https://polyhaven.com/a/palm_bark) (Charlotte Baglioni).
- Mobiliario: [exterior_aircon_unit](https://polyhaven.com/a/exterior_aircon_unit) (Monsta3D); [fire_hydrant](https://polyhaven.com/a/fire_hydrant) (Gonçalo Felício); [outdoor_table_chair_set_01](https://polyhaven.com/a/outdoor_table_chair_set_01), [planter_box_01](https://polyhaven.com/a/planter_box_01) (James Ray Cock); [modular_street_seating](https://polyhaven.com/a/modular_street_seating) (Stuart Attenborrow).
- Edificios singulares: [old_stone_wall](https://polyhaven.com/a/old_stone_wall) (Charlotte Baglioni); [medieval_red_brick](https://polyhaven.com/a/medieval_red_brick) (Rob Tuytel); [painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall), [marble_rock_02](https://polyhaven.com/a/marble_rock_02) y [clay_roof_tiles_02](https://polyhaven.com/a/clay_roof_tiles_02) (Amal Kumar); [marble_01](https://polyhaven.com/a/marble_01), [distressed_painted_planks](https://polyhaven.com/a/distressed_painted_planks) y [grey_roof_tiles_02](https://polyhaven.com/a/grey_roof_tiles_02) (Rob Tuytel); [roof_tiles](https://polyhaven.com/a/roof_tiles) (Stephan Seeliger).

## Fotos de referencia

Consultadas solo para tomar proporciones, materiales y colores; ninguna se incluye en el proyecto ni se usa como textura. La lista completa está en `docs/REALIDAD.md`.

- Panoramax (https://panoramax.xyz), CC BY-SA 4.0: fotos de Đuro Jiří y antoniovr.
- Wikimedia Commons: P4K1T0 (CC BY-SA 4.0) y Ricardo Ricote Rodríguez (CC BY 2.0).
  - Iglesia de San Pedro Apóstol, San Pedro del Pinatar: [Anidae, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Iglesia_de_San_Pedro_Ap%C3%B3stol_%28San_Pedro_del_Pinatar%29.jpg)
  - San Pedro del Pinatar (Ayuntamiento, Palacio del Barón de Benifayó, Casa del Reloj, Santísima Trinidad, Teatro Cine Moderno, plaza y calles del centro): fotos de la web municipal, https://www.sanpedrodelpinatar.es, con derechos reservados; solo se han mirado. Datos históricos: [BOE, 24 de octubre de 1988](https://www.boe.es/boe/dias/1988/10/24/pdfs/A30651-30651.pdf) (Casa del Reloj)
  - Iglesia de San Francisco Javier, San Javier: [Nurialsl, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Iglesia_San_Francisco_Javier.jpg); [Joanbanjo, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:San_Javier,_esgl%C3%A9sia_de_sant_Francesc_Xavier_per_darrere.jpg)
  - Ayuntamiento de Los Alcázares: [Keith Williamson, CC BY 2.0](https://commons.wikimedia.org/wiki/File:Ayuntamiento,_Los_Alc%C3%A1zares.jpg)
  - Iglesia de Nuestra Señora del Rosario, Torre-Pacheco: [Anidae, CC BY 4.0](https://commons.wikimedia.org/wiki/File:Iglesia_de_Nuestra_Se%C3%B1ora_del_Rosario,_Torre-Pacheco_01.jpg); [Anidae, CC BY 4.0](https://commons.wikimedia.org/wiki/File:Iglesia_de_Nuestra_Se%C3%B1ora_del_Rosario,_Torre-Pacheco_02.jpg); [Anidae, CC BY 4.0](https://commons.wikimedia.org/wiki/File:Iglesia_de_Nuestra_Se%C3%B1ora_del_Rosario,_Torre-Pacheco_03.jpg); [Anidae, CC BY 4.0](https://commons.wikimedia.org/wiki/File:Iglesia_de_Nuestra_Se%C3%B1ora_del_Rosario,_Torre-Pacheco_04.jpg); [Anidae, CC BY 4.0](https://commons.wikimedia.org/wiki/File:Iglesia_de_Nuestra_Se%C3%B1ora_del_Rosario,_Torre-Pacheco_05.jpg); [Anidae, CC BY 4.0](https://commons.wikimedia.org/wiki/File:Iglesia_de_Nuestra_Se%C3%B1ora_del_Rosario,_Torre-Pacheco_06.jpg)
  - Mercado Público, La Unión: [Nanosanchez, dominio público](https://commons.wikimedia.org/wiki/File:La_Union_mercado.jpg); [Juan Sáez, CC BY-SA 2.0](https://commons.wikimedia.org/wiki/File:Interior_del_Mercado_de_La_Uni%C3%B3n.jpg)
  - Palacio Consistorial, Cartagena: [amaianos, CC BY 2.0](https://commons.wikimedia.org/wiki/File:Palacio_Consistorial_de_Cartagena_%286347686715%29.jpg); [Robert Bovington, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Palacio_consistorial_de_Cartagena.jpg); [Rafa Esteve, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Cartagena_-_Palacio_Consistorial_04_2017-05-28.jpg); [Manuel Ramallo, CC BY-SA 3.0](https://commons.wikimedia.org/wiki/File:Palacio_Consistorial_de_Cartagena_-_Murcia_2.jpg); [Manuel Ramallo, CC BY-SA 3.0](https://commons.wikimedia.org/wiki/File:Palacio_Consistorial_de_Cartagena_-_Murcia_6.jpg); [Manuel Ramallo, CC BY-SA 3.0](https://commons.wikimedia.org/wiki/File:Palacio_Consistorial_de_Cartagena_-_Murcia_7.jpg)
  - La Manga: P4K1T0 (CC0), Валерий Дед (CC BY 3.0), Ximonic / Simo Räsänen (CC BY-SA 4.0), V & A (CC BY 3.0) y Manfred66 (Mapillary, CC BY-SA 4.0), en Wikimedia Commons; enlaces en `docs/pueblos/lamanga.md` y `docs/pueblos/lamangasur.md`. Plaza Bohemia: fotos del Ayuntamiento de Cartagena, con derechos reservados; solo se han mirado
- Colores de los camiones de recogida, observados en fotos de prensa e institucionales (solo referencia; no se incluye ninguna foto ni logotipo): San Pedro del Pinatar (https://www.sanpedrodelpinatar.es, octubre de 2025), Torre-Pacheco (https://theleader.info, 2019), Cartagena (https://www.cartagenaactualidad.com, marzo de 2024) y Los Alcázares (foto del Ayuntamiento en https://murciaplaza.com). La franja de color de Los Alcázares y todos los rótulos son inventados.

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
