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
