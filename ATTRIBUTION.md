# Atribuciones

## Mapa

`data/world.json`, `data/elevation.png` y `data/coast.png` contienen una base de datos derivada de OpenStreetMap:

© colaboradores de OpenStreetMap — https://www.openstreetmap.org/copyright  
Licencia: Open Database License 1.0 (ODbL) — https://opendatacommons.org/licenses/odbl/1-0/

El extracto de partida es `murcia-latest.osm.pbf` de Geofabrik (https://download.geofabrik.de/europe/spain/murcia.html).

Una parte de los edificios (los que llevan `proc = 1` en los datos) no está en OpenStreetMap: el script los genera a lo largo de las calles residenciales donde el mapa aún no tiene edificios. Son una aproximación para el juego, no datos reales.

## Relieve

Rejilla de elevación obtenida de Terrain Tiles (Mapzen, alojadas en AWS Open Data: https://registry.opendata.aws/terrain-tiles/). Las teselas combinan varias fuentes públicas, entre ellas SRTM (NASA), GMTED2010 (USGS), ETOPO1 (NOAA) y otras. La lista completa y el texto de atribución están en https://github.com/tilezen/joerd/blob/master/docs/attribution.md.

## Software

- three.js r170 — MIT — https://github.com/mrdoob/three.js
- Fuente Archivo (Google Fonts) — SIL Open Font License

## Inspiración

Murcia Driver, de dperezcabrera (https://dperezcabrera.github.io/murcia-driver/). Este proyecto no contiene código ni recursos de aquel.
