# Banco de pruebas reproducible

Herramienta integrada en el juego (`src/bench.js`) para medir el rendimiento en un equipo real, siempre con las
mismas condiciones, y comparar versiones. No forma parte de la partida normal: solo aparece con `?bench` en la
dirección (o con el marcador de más abajo en versiones antiguas). No cambia ningún ajuste guardado del juego ni del
equipo.

## Cómo medir (5 pasos)

1. Enchufa o no el portátil, como prefieras, pero **igual en todas las versiones que compares**. No cambies el plan de
   energía: la herramienta anota si el equipo está cargando (cuando el navegador lo dice).
2. Abre en Chrome, en una ventana normal y sin cambiar luego su tamaño:

   `https://raw.githack.com/ASamper97/mar-menor-driver/<COMMIT>/index.html?bench&q=equilibrada`

   `q=equilibrada` fija el perfil gráfico **solo para esa carga** (no se guarda). Quítalo para medir con tu perfil.
3. Cuando cargue, aparece el panel «Banco de pruebas» arriba a la izquierda. Elige **Ruta: Todas** y pulsa **Iniciar**.
   Son 10 mediciones (5 rutas × recorrido y cámara fija) y tardan unos 15 minutos.
4. Durante la prueba **no toques el teclado ni el ratón, no cambies de ventana ni de pestaña y no dejes que la pantalla
   se bloquee**. Si pasa, esa medición sale marcada como NO VÁLIDA con la causa; las demás siguen valiendo.
5. Al terminar pulsa **JSON** (o **CSV**) y envía el archivo descargado (`mmd-bench-<commit>-<fecha>.json`).

### Versiones anteriores (sin `?bench`)

Abre la versión antigua (`…/<COMMIT_ANTIGUO>/index.html`), espera al menú y pega en la barra de direcciones este
marcador (o guárdalo como favorito y púlsalo), con el commit del último candidato en `<NUEVO>`:

`javascript:import('https://raw.githack.com/ASamper97/mar-menor-driver/<NUEVO>/src/bench.js').then(m=>m.openBench())`

En esas versiones el perfil gráfico es el que tengas guardado (el informe lo registra en `quality`); compara siempre
mediciones con el mismo perfil. Si una versión no tiene alguna función que necesita la herramienta, la medición sale
NO VÁLIDA con «falta API del juego». Si el bucle del juego no pasa por `game.loop`, los FPS siguen valiendo pero sin
llamadas de dibujo, triángulos ni tiempo de GPU (`loop_hooked: false`).

## Versiones de referencia

| Referencia | Commit | Notas |
| --- | --- | --- |
| Fase 2 | `245e8d1` | herramienta probada por marcador (headless) |
| Piloto | `f853ab6` | |
| Candidato medido | `31eb987` | último dato válido en la Iris Xe: `docs/bench/irisxe_fase3e.txt` (con la herramienta anterior) |
| Último candidato | `63ec961` | cierre de la fase 3 (los commits posteriores solo cambian documentación) |

Cada medición lleva su `commit` (de la dirección de raw.githack, o `?commit=` si se abre desde otro sitio). Un resultado
solo vale para el commit que figura en él.

## Qué hace cada medición

- **Rutas** (`ROUTES` en `src/bench.js`): Cabo de Palos (puerto → RM-12), Cartagena (Ensanche → San Antón),
  La Manga (Gran Vía hacia el norte), Campo de Cartagena (Torre-Pacheco → Balsicas) y una costa secundaria
  (Los Alcázares → Los Narejos). Cada una tiene un **recorrido** (piloto automático a 50 km/h por la red de calles,
  avanzando por tiempo real: mismo tramo en el mismo tiempo en cualquier equipo) y una **cámara fija**.
- **Condiciones**: hora 12:00, despejado (configurables en el panel); la hora y el tiempo se devuelven al terminar.
- **Carga y calentamiento**: espera a que el mundo termine de cargar (máx. 30 s; queda en `load_wait_s` y
  `pending_after_load`) y luego calienta 8 s antes de medir 60 s.
- **Datos**: FPS medios, tiempo de fotograma medio, p50/p95/p99 y máximo, fotogramas de más de 33/50/100 ms; tiempo de
  GPU por fotograma con `EXT_disjoint_timer_query_webgl2` si el navegador lo da (si no, `gpu_timer: no disponible`);
  llamadas de dibujo y triángulos por fotograma; memoria JS (inicio, máximo, final) y geometrías/texturas de WebGL;
  errores de la consola; resolución, escala de píxeles, búfer de dibujo, perfil y su configuración, nombre de la gráfica,
  navegador, núcleos y memoria del equipo.
- **Medición NO VÁLIDA** (con la causa en `invalid`): pestaña oculta o en segundo plano; congelación de la página;
  hueco entre fotogramas de más de 1 s **y** de más de 5 veces la mediana de la propia medición (suspensión, bloqueo de
  pantalla, cambio de pestaña); pérdida del contexto WebGL; cambio de tamaño de la ventana o de la escala de píxeles;
  ruta inexistente o demasiado corta; falta de API del juego; error de la herramienta.
- **Unos FPS bajos no invalidan nada**: un equipo lento con todos los fotogramas largos da una medición válida.

## Pruebas de la herramienta (aquí, sin GPU física)

Comprobado en Chrome sin pantalla con SwiftShader (renderizado por software: **las cifras no son comparables con una
GPU física y no se publican como mediciones**): las cinco rutas tienen camino, el perfil `q=equilibrada` se aplica sin
guardarse, el temporizador de GPU responde, un bloqueo de 9 s en mitad de la medición la marca NO VÁLIDA, un equipo
lento (≈1 FPS) no se marca, y el marcador funciona en `31eb987`, `f853ab6` y `245e8d1`.
