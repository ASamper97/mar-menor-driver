# El ciclo de mejora

Jugar, medir, comparar con las fotos, arreglar lo peor y volver a medir. Lo que empeora una nota no entra.

```bash
node tools/ciclo.js --semillas 1,2
```

Tarda unos ocho minutos con los siete pueblos. Mientras se trabaja en uno, mejor solo ese y solo la prueba que interesa:

```bash
FOTOS=~/fotos SAL=/tmp/ciclo node tools/ciclo.js launion --solo vistas
```

## Qué mide

| Prueba | Cómo | Nota |
|---|---|---|
| `conduce` | Un piloto automático hace la ruta entera con tráfico, recoge todos los cubos y vuelve. Cada semilla es un tráfico distinto | `puntos` de 0 a 100 (cubos, tiempo, golpes, atascos), `alineacion` del camión con el cubo, `golpes`, `atascos` |
| `peatones` | Sigue a cada peatón fotograma a fotograma y mira si pisa un coche, una pared, un árbol o a otro | `atraviesan`: fotogramas con cruce. `entre`: dos personas a menos de 0,28 m; `rozan`: a menos de 0,40 m |
| `peso` | Recorre la ruta con la calidad de un móvil y apunta el momento más cargado | `triangulos`, `llamadas` de dibujo |
| `vistas` | Captura desde el mismo punto que cada foto real y las pone juntas en una hoja | `parecido` de 0 a 10, puesto a mano |

Aparte, `node tools/ciclo/ritmo.mjs` prueba con aparatos simulados el control que ajusta la calidad sobre la marcha (`src/ritmo.js`).

Los fotogramas de un móvil de verdad se miden en el propio móvil: menú, «Rendimiento», «Empezar la prueba». El camión recorre solo San Pedro, Cartagena, La Manga y La Manga sur (`src/prueba.js`), sin chocar ni recoger, y al final da la media, el 5 % más flojo, los tirones de más de una décima y la nitidez a la que se ha quedado. En este entorno no hay gráfica, así que aquí solo se comprueba que la prueba acaba.

## Una vuelta

1. Medir. La orden acaba con una lista de lo peor, ordenada.
2. Arreglar lo primero de la lista. Antes de tocar un edificio, comprobar con la ortofoto a qué lado da cada fachada: el Mercado de La Unión estuvo girado hasta que se hizo esta comparación.
3. Si el camión se atasca, ver primero qué tiene delante: puede ser un fallo del conductor automático y no del juego. Si se cambia el conductor, hay que volver a medir también la versión antigua.
4. Repetir la misma prueba en ese pueblo.
5. Mirar la hoja y corregir `parecido` y `falta` en `tools/ciclo/miradas.json`. La nota dice lo que se ve, no lo que se pretendía.
6. Con todo medido, apuntar la vuelta: `--guarda "qué ha cambiado"`. Si algo ha empeorado, la orden no la apunta y acaba con error. Cuando se acepta a sabiendas, `--acepta "motivo"`, y el motivo queda escrito. Para no jugar otra vez, `--repasa` lee lo último medido en la carpeta `SAL`:

   ```bash
   SAL=/tmp/ciclo node tools/ciclo.js --repasa --guarda "qué ha cambiado"
   ```

El historial está en `tools/ciclo/historial.json`, una línea por vuelta.

## Añadir una vista

En `miradas.json`, dentro del pueblo: `{"nombre", "v": [x, z, alto, tx, talto, tz, campo], "foto", "parecido", "falta"}`. `v` es dónde está la cámara, a dónde mira y el ángulo. Si la captura sale con una pared delante o con balcones flotando, la cámara ha caído dentro de un edificio. Las fotos no se guardan en el proyecto por sus derechos; se ponen en la carpeta `FOTOS` con ese nombre.

## Lo que no mide

- Los fotogramas por segundo de un móvil de verdad: aquí no hay tarjeta gráfica. Se miden los triángulos y las llamadas, que es lo que los frena; la cifra final hay que verla en el teléfono.
- El parecido lo puntúa una persona (o quien haga la vuelta) mirando las dos imágenes. No es una medida automática.
- Una sola vuelta de tráfico varía por azar: con menos de dos semillas, una diferencia de tres puntos no significa nada. Los márgenes están en `LIM`, en `tools/ciclo.js`.
- `peatones` usa siempre el mismo tráfico, así que cualquier cambio en los coches lo altera entero. Con seis tráficos al azar en San Javier, la misma versión da entre 0 y 28 fotogramas de unos 34.000: una sola medida no demuestra que haya empeorado.
