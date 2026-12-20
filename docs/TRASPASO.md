# Traspaso del proyecto (20/12/2026)

Resumen para quien continúe el desarrollo (persona o asistente). Estado al commit en el que se añadió este archivo,
rama `remaster/cabo-de-palos`. `main` no se ha tocado: nada de esta rama está fusionado ni desplegado.

## Qué es y cómo se ejecuta

- Juego de conducción en el navegador por el Campo de Cartagena y el Mar Menor. three.js r170 con import map
  (`vendor/three/`), sin paso de compilación: se sirve la carpeta tal cual (GitHub Pages en `main`).
- Local: `python3 -m http.server 8766 --bind 127.0.0.1` y abrir `http://127.0.0.1:8766/index.html`.
- Objeto del juego en la consola: `window.__game`. Coordenadas: x este, z sur;
  lat = 37.705 − z/110574 ; lon = −0.855 + x/88077. Trozos de mundo de 500 m.

## Dónde mirar

| Archivo | Para qué |
| --- | --- |
| `docs/ROADMAP.md` | fases 1–7, estado de cada bloque y registro por fechas |
| `docs/REMASTER.md` | qué se hizo en cada bloque, cómo se comprobó y sus limitaciones |
| `docs/ASSETS.md`, `ATTRIBUTION.md` | origen y licencia de cada recurso |
| `docs/BENCHMARK.md` | banco de pruebas de rendimiento (`?bench`) |
| `tools/tests/README.md` | pruebas automáticas (regresión y escenarios) y su último resultado |
| `tools/blender/` | scripts que generan el protagonista y el coche Brisa |

Código principal: `src/main.js` (bucle, entradas, a pie/coche), `src/car.js` (física y catálogo `CARS`),
`src/onfoot.js` (jugador a pie), `src/people.js` (peatones y personajes de misión), `src/traffic.js`,
`src/parked.js`, `src/missions.js` (catálogo y lógica de misiones), `src/wanted.js` (policía), `src/radio.js`,
`src/world.js` (trozos, terreno, edificios), `src/hud.js`, `src/audio.js`, `src/bench.js`.

## Estado

- Fases 1–3: cerradas (mundo, cinco lugares emblemáticos, pueblos prioritarios, inventario de 72 núcleos).
- Fase 4 (libertad de movimiento): bajar y andar, subir a otros coches, atropellos, protagonista y coche Brisa hechos en
  Blender, conductor que huye, caídas al agua y nado. Pendiente: 4.5 interiores y zonas peatonales.
- Fase 5 (mundo vivo): policía con estrellas y radio con música compuesta por código. Resto pendiente.
- Fase 6 (misiones): tres misiones «Encuentra a…». Economía y progresión pendientes.
- Fase 7 (optimización y acabado): pendiente; lista de tareas en `docs/REMASTER.md` («Fase 7»).

## Antes de publicar

1. **Medición en el portátil real (Intel Iris Xe)** con `?bench&q=equilibrada`, enchufado y sin tocarlo unos 15 min.
   No sirve ninguna medición hecha con renderizado por software (SwiftShader) ni afectada por suspensión o bloqueo.
2. Pasar `tools/tests/run_regression.py` y comparar con `tools/tests/results/`.
3. Decidir la fusión con `main` (despliega en GitHub Pages).

## Reglas que ha puesto el dueño del proyecto

- Nada extraído de GTA ni de otros videojuegos comerciales; no afirmar calidad «tipo GTA».
- No inventar resultados ni dar por superada una prueba que no se ha ejecutado.
- No presentar resultados de renderizado por software como mediciones de una GPU física, ni usar un mínimo de FPS
  como condición de validez de una prueba.
- Sin imágenes generadas artificialmente; sin logotipos ni marcas protegidas; las fotos reales solo como referencia.
- Música comercial solo con licencia.
- El token de Mapillary nunca en el repositorio público.
- No cambiar la configuración de energía ni personal del portátil.
- Coger otro coche en el juego no debe cambiar el coche guardado en los ajustes del jugador.
- Sin fusionar con `main`, desplegar, migrar de motor ni quitar funciones sin autorización expresa.
