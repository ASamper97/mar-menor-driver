# Modelos 3D

## kit_cabo.glb, kit_a.jpg, kit_n.jpg (fase 3)

Mobiliario urbano generado con `tools/buildkit.mjs` a partir de modelos de [Poly Haven](https://polyhaven.com) con licencia **CC0 1.0** (versiones glTF 1K):

| Pieza | Modelo original | Autor | LOD0 / LOD1 (triángulos) |
|---|---|---|---|
| silla de terraza | https://polyhaven.com/a/outdoor_table_chair_set_01 | James Ray Cock | 3.752 / 457 |
| mesa de terraza | https://polyhaven.com/a/outdoor_table_chair_set_01 | James Ray Cock | 2.324 / 282 |
| banco de listones | https://polyhaven.com/a/modular_street_seating | GurJas Studios | 2.900 / 630 |
| salvavidas | https://polyhaven.com/a/lifebuoy | Hank Kaamura | 1.325 / 211 |

Procesado: se seleccionan los nodos de cada pieza, se hornean las transformaciones, se centra en el suelo, se simplifica con meshoptimizer y se reúnen las texturas en un atlas de 3×2 celdas de 512 px: `kit_a.jpg` = color × oclusión; `kit_n.jpg` = normal (R, G) y rugosidad (B). Convenio glTF (v = 0 arriba).

Nota: los autores se han tomado de la ficha de cada modelo en la API de Poly Haven; CC0 no exige atribución, se registra por trazabilidad.
