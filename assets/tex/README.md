# Texturas y HDRI (fase 3)

Todas proceden de [Poly Haven](https://polyhaven.com) con licencia **CC0 1.0** (dominio público; no exige atribución, pero se registra por trazabilidad). Se descargaron en resolución 1K (JPG) y se reprocesaron en local:

- `*_a.jpg`: albedo sRGB con la oclusión ambiental (AO) horneada.
- `*_n.jpg`: canales R y G = normal (OpenGL) en espacio tangente; canal B = rugosidad.
- Las versiones de 1024 px se cargan en un `Texture2DArray` «hi» y las de 512 px en uno «lo» (ver `src/pbr.js`).

| Archivo | Recurso original | Uso en el juego |
|---|---|---|
| clean_asphalt | https://polyhaven.com/a/clean_asphalt | asfalto nuevo |
| asphalt_track | https://polyhaven.com/a/asphalt_track | asfalto gastado |
| concrete_tiles | https://polyhaven.com/a/concrete_tiles | aceras |
| white_stucco_02 | https://polyhaven.com/a/white_stucco_02 | revoco de fachadas |
| worn_plaster_wall | https://polyhaven.com/a/worn_plaster_wall | revoco envejecido |
| concrete_wall_008 | https://polyhaven.com/a/concrete_wall_008 | bordillos, muelles, azoteas |
| coral_stone_wall | https://polyhaven.com/a/coral_stone_wall | zócalos de piedra |
| clay_roof_tiles | https://polyhaven.com/a/clay_roof_tiles | cubiertas de teja árabe |
| gravel_road | https://polyhaven.com/a/gravel_road | tierra y caminos |
| coast_sand_05 | https://polyhaven.com/a/coast_sand_05 | arena de playa |
| dry_riverbed_rock | https://polyhaven.com/a/dry_riverbed_rock | roca costera |
| weathered_planks | https://polyhaven.com/a/weathered_planks | pantalanes de madera |
| blue_lagoon_1k.hdr | https://polyhaven.com/a/blue_lagoon | iluminación ambiental (IBL) diurna |
