# Cómo colaborar

Gracias por querer mejorar Mar Menor Driver. El proyecto no necesita compilación: edita los ficheros de `src/`, recarga el navegador y listo.

## Primeros pasos

```bash
git clone <este repositorio>
cd mar-menor-driver
python3 -m http.server 8000
```

Abre http://localhost:8000. En la consola del navegador tienes el juego en `window.__game` para depurar (por ejemplo `__game.player.place(x, z, rumbo)` o `__game.sky.hour = 21`).

## Ideas, de más fácil a más difícil

**Sin programar mucho**
- Misiones nuevas en `src/missions.js`: cada misión es una lista de etapas (`goto`, `checkpoints`, `collect`, `chase`, `escape`, `taxi`). Usa lugares reales de OpenStreetMap con la función `near()`.
- Más colores de fachada por pueblo en `WALL_PALETTES` (`src/world.js`).
- Más coches en `CARS` (`src/car.js`): dimensiones, potencia, tracción y color.
- Corregir el mapa en OpenStreetMap: cada edificio, calle o playa que se añade en openstreetmap.org aparece en el juego al regenerar los datos.

**Intermedio**
- Monumentos con modelo propio: Teatro Romano, Ayuntamiento y muralla de Cartagena, Castillo de la Concepción, Puente de la Risa, las encañizadas… (ver `makeLighthouse` y `makeWindmill` en `src/props.js`).
- Alturas reales de los edificios con el Catastro (INSPIRE Buildings) en `tools/build_data.py`.
- Puentes a varios niveles: ahora los puentes se calculan en `World.buildDecks()` con una rampa simple.
- Música y radio con emisoras de la zona.
- Mejor modelo de los coches (cargar glTF con licencia libre).

**Avanzado**
- Repartir la construcción de cada trozo del mundo en varios fotogramas o en un Web Worker para evitar tirones.
- Reflejos en pantalla sobre el asfalto mojado y el agua.
- Multijugador.
- Ampliar el mapa a toda la Región de Murcia con carga de datos por zonas.

## Normas

- Código en español en comentarios y textos de la interfaz.
- Sin dependencias nuevas salvo que hagan un trabajo real; three.js va en `vendor/`.
- Comprueba que el juego sigue cargando en calidad baja (portátiles y móviles).
- Los datos derivados de OpenStreetMap siguen la ODbL: cita la fuente.
