# Inventario de recursos gráficos

Estado a 9 de diciembre de 2026 (rama `remaster/cabo-de-palos`). Todo lo que hay en el repositorio es propio, generado por código o de licencia libre compatible. **Ningún recurso procede de GTA ni de otros juegos comerciales. No se ha comprado nada.**

## Incluidos en el juego

| Recurso | Ruta | Origen | Licencia | Atribución | Tamaño en disco | Memoria de GPU (medida o calculada) |
|---|---|---|---|---|---|---|
| 12 materiales PBR (24 JPG) | `assets/tex/*_a.jpg`, `*_n.jpg` | Poly Haven, 1K, reprocesados | CC0 1.0 | No exigida; registrada en `assets/tex/README.md` | 3,3 MB | 64 MB calculados (2 matrices de 4×1024² + 2 de 8×512², RGBA8 con mipmaps); 32 MB en perfil «baja» (todo a 512) |
| HDRI Blue Lagoon 1K | `assets/tex/blue_lagoon_1k.hdr` | Poly Haven | CC0 1.0 | Ídem | 1,5 MB | Semiflotante 1024×512, sin mipmaps (~4 MB) más el PMREM que ya existía |
| Kit de mobiliario (mesa, silla, banco, salvavidas) | `assets/models/kit_cabo.glb`, `kit_a.jpg`, `kit_n.jpg` | Poly Haven, glTF 1K, reprocesados con `tools/buildkit.mjs` | CC0 1.0 | No exigida; autores en `assets/models/README.md` | 0,98 MB | Atlas 1536×1024 ×2 con mipmaps: ~16,8 MB calculados |
| Mistral GT (fase 2) | `assets/models/concept-car.glb` | Khronos glTF Sample Assets («Car Concept») | CC BY 4.0 | **Obligatoria**: `ATTRIBUTION.md` | 2,6 MB | Solo si se elige el coche |
| Ortofoto, relieve, mapa, catastro, Mapillary | `data/` | IGN, OSM, Catastro, Mapillary | CC BY 4.0 / ODbL / CC BY-SA 4.0 (detecciones) | `ATTRIBUTION.md` | — | — |
| RGBELoader (three r170) | `vendor/three/examples/jsm/loaders/RGBELoader.js` | three.js | MIT | `ATTRIBUTION.md` (three.js) | — | — |

## Solo como referencia (no incluidas)

- 49 fotografías de Wikimedia Commons de Cabo de Palos: `docs/REFERENCIAS_CABO_DE_PALOS.md`. Licencias: dominio público, CC0, CC BY 2.0–4.0 y CC BY-SA 2.0–4.0, leídas una a una de los metadatos.

## Descargados y no usados (fuera del repositorio)

- Poly Haven CC0: Ocean Buoy, Planter Pot Clay, Street Lamp 01 y 02. La farola victoriana no corresponde a Cabo de Palos según las referencias (nº 36 del catálogo), y la boya y la maceta quedan para el puerto y las terrazas en una tanda posterior.

## Bloqueados

| Recurso | Motivo | Qué haría falta |
|---|---|---|
| Coches de tráfico y aparcados realistas (*Generic passenger car pack*, *Milano '95*, *Lasley '67*, *Asti Stradale '89*, CC BY 4.0, Sketchfab) | Sketchfab exige iniciar sesión para descargar y el navegador no tiene sesión. No puedo crear la cuenta ni escribir contraseñas | Que inicies sesión en Sketchfab en Chrome (cuenta gratuita) y autorices la descarga; después, procesado con un `buildkit` equivalente y LOD |
| Fachada de la iglesia de Santa María del Mar | No hay ninguna foto libre del exterior | Una foto propia o con licencia libre |
| Palmeras, pinos y agaves de calidad | Poly Haven no tiene palmeras ni agaves; los árboles que tiene superan el millón de triángulos | Modelado propio (tarjetas con texturas CC0) en una tanda posterior |
