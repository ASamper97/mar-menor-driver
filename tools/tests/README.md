# Pruebas automáticas de Mar Menor Driver

Scripts con los que se comprobó cada bloque de las fases 3 a 6. Abren el juego en un Chromium sin pantalla, ejecutan
acciones dentro de la página (`window.__game`) y devuelven resultados en JSON.

**Importante: corren con SwiftShader (renderizado por software, sin GPU).** Sirven para comprobar que las cosas
funcionan y que no se rompe nada, no para medir rendimiento: los FPS y tiempos de aquí no equivalen a una GPU física.
Para rendimiento está el banco de pruebas del propio juego (`?bench`, ver `docs/BENCHMARK.md`), que debe ejecutarse en
el equipo real. Además, con SwiftShader el juego avanza más lento que el reloj (p. ej. 1,1 s de juego en 6 s reales):
los escenarios que miden movimiento lo hacen en tiempo de juego o mueven al jugador directamente.

## Requisitos

```bash
pip install playwright
python3 -m playwright install chromium      # o usa tu Chrome con la variable CHROME=/ruta/a/chrome
```

Servir la carpeta raíz del repositorio (los escenarios importan `/src/...` con ruta absoluta):

```bash
python3 -m http.server 8766 --bind 127.0.0.1
```

## Batería de regresión (≈ 15 min)

```bash
python3 tools/tests/run_regression.py http://127.0.0.1:8766/index.html equilibrada
python3 tools/tests/run_regression.py http://127.0.0.1:8766/index.html equilibrada --coches   # + aceleración de cada coche
```

Comprueba (`regress.js`) y devuelve en la línea `RESULT`:

| Clave | Qué es | Resultado esperado |
| --- | --- | --- |
| `cars` | velocidad (km/h) tras 3 s acelerando y nº de ruedas, por coche (solo con `--coches`) | todos aceleran y tienen 4 ruedas |
| `crash` | aceleración con W durante 6 s de reloj hacia una fachada en Cabo de Palos, Cartagena y La Manga | distancia > 0. Con SwiftShader puede agotarse el tiempo antes del choque |
| `wall` | misma aproximación con 6 s de física del coche y colisión con edificios, sin tráfico ni obstáculos puntuales | 3 localidades, distancia mínima > 0 e intensidad de impacto > 0 |
| `garage` | se elige el Brisa en el garaje y se comprueba la preferencia en memoria y en el almacenamiento del perfil de prueba | `chosen` y `after` son `brisa`, `changedBy` está vacío |
| `gps` | nº de puntos de tres rutas | > 0 |
| `missions` | cada misión arranca con objetivo (`true`) y puntos de ruta | todas `true` |
| `traffic` | coches de tráfico y cuántos se mueven | casi todos se mueven |
| `photo` | modo foto oculta el HUD y vuelve a `play` | `["photo", true, "play"]` |
| `tele` | memoria JS (MB), geometrías y texturas tras dos ciclos de teletransportes | estable entre ciclos |
| `lost`, `errs` | pérdidas de contexto WebGL y errores de la página | 0 y `[]` |

La [regresión de paradas, viajeros y aceras del 21/12](results/regresion_2026-12-21_aceras.json) registró 11/11 arranques
de misión, 53/55 vehículos en movimiento, 323–363 MB de memoria JS y cero errores. Tres impactos en `wall` y ninguno en `crash`.

Referencia anterior (commit `d154d0c`, 20/12/2026): `results/regresion_2026-12-20_d154d0c.json` — 11/11 misiones,
tráfico 55/55, sin atravesar fachadas, memoria 360–449 MB estable, 0 errores.
Repetida con estos mismos scripts del repositorio: `results/regresion_2026-12-20_runner_repo.json` (11/11 misiones,
tráfico 55/53 en movimiento, memoria 360–469 MB, 0 errores).

## Escenarios sueltos (1–3 min cada uno)

```bash
python3 tools/tests/run_scenario.py scenarios/07_caida_al_agua.js [URL] [captura.png]
```

| Escenario | Comprueba | Resultado obtenido el 20/12 |
| --- | --- | --- |
| `01_a_pie_basico.js` | bajar (E), andar, correr, no entrar en edificios, no subir lejos, volver al coche | anda 8,4 m en 5 s, corre 16,5 m en 3 s, nunca dentro |
| `02_a_pie_paredes.js` | 1.200 pasos corriendo contra fachadas | 0 fotogramas dentro de edificios |
| `03_subir_a_otros_coches.js` | coche aparcado, del tráfico, vuelta al propio, favorito y reaparición tras perder toda la salud | comprobar `favoriteParked` y `favoriteTraffic` iguales a `brisa`, y `koHandled` verdadero |
| `04_atropello_caida.js` | caída y postura en el suelo | cae y se levanta |
| `05_conductor_huye.js` | el conductor sale y huye al llevarte su coche | corre 24 m en 7 s sin entrar en edificios |
| `06_policia_busqueda.js` | estrellas al robar, patrullas que persiguen, detención y despiste | 1 estrella, patrulla con sirena, detención y despiste |
| `07_caida_al_agua.js` | caer al agua desde la orilla, nadar y salir | cae, nada (y −1,15) y sale |
| `08_radio_render.js` | render sin conexión de 20 s por emisora + tecla N | sin saturar (pico 0,29–0,33), ciclo de emisoras correcto |
| `09_mision_lucia_completa.js` | misión «Encuentra a Lucía» de principio a fin | pista, encuentro, seguimiento, sube al coche, completada |
| `10_npc_seguir.js` | modo «seguir» de un personaje | avanza hacia el objetivo |
| `11_misiones_encuentra_colocacion.js` | las personas de una misión «Encuentra a…» caen en la acera | ninguna dentro de edificios ni en el agua |
| `12_paradas_autobus.js` (21/12) | generación cerca de Cabo de Palos y colisión con el banco en Cala Flores. En ambos sentidos comprueba frenada, apertura, separación, cierre y salida, además de descartar el sentido contrario | dos maniobras con pasos de simulación de 0,05 s. Devuelve distancias en metros y espera en segundos. La foto final muestra una parada preparada para la prueba |
| `13_pasajeros.js` (21/12) | números de línea según nombre y lugar, color de un autobús generado en La Manga, colas en ambas aceras de Cala Flores y subida escalonada con las puertas abiertas | dos subidas en el sentido correcto, una persona que espera en la acera opuesta y sin regeneración inmediata. La captura final recrea el embarque en modo foto. |
| `14_acera_bohemia.js` (21/12) | lanza cinco rayos verticales sobre la malla de acera de Plaza Bohemia y compara la altura con la de los peatones | `gaps` en metros. Se admite una diferencia absoluta de hasta 4 cm en cada punto, frente a los 22 cm observados antes de corregir las diagonales. |

Nota: los escenarios usan coordenadas internas del juego (x este, z sur; ver `docs/REMASTER.md`) y algunos asumen
datos concretos del mapa (p. ej. Cabo de Palos en 13700, 8110). Si cambia el mapa, hay que ajustar esas coordenadas.

## Capturas

```bash
python3 tools/tests/capturas_protagonista.py [URL]   # w_back.png, w_side.png, w_run.png, w_front.png
python3 tools/tests/comparar_brisa.py [URL]          # brisa_g1.png, brisa_g2.png
```

## Modelos de Blender

Se regeneran con `tools/blender/protagonist.py` y `tools/blender/car_brisa.py` (Blender 5.x, o `pip install bpy`):

```bash
python3 tools/blender/protagonist.py               # escribe assets/models/protagonist.glb
python3 tools/blender/protagonist.py --render prot.png --side --anim walk --frame 6
python3 tools/blender/car_brisa.py                 # escribe assets/models/car_brisa.glb
```
