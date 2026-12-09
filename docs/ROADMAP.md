# Hoja de ruta de Mar Menor Driver

Planificación general, estado de cada fase y registro de progreso. Este documento sirve para retomar el desarrollo entre conversaciones. El detalle técnico de la remasterización está en [REMASTER.md](REMASTER.md).

## Fases

| # | Fase | Estado |
|---|---|---|
| 1 | Auditoría técnica y primeras mejoras | Completada: fusionada en `main` y publicada con autorización (commit `070c0b9`) |
| 2 | Remasterización gráfica (zona piloto: Cabo de Palos) | Cerrada en desarrollo (`245e8d1`, referencia estable); validación en Iris Xe parcial (ver bloque 2.8) |
| 3 | Transformación visual (dirección artística aprobada, estrategia híbrida) | **En curso** en `remaster/cabo-de-palos`: bloques 3.1–3.6 sobre la zona piloto de Cabo de Palos. 3.7 y 3.8 esperan a la aprobación del piloto |
| 4 | Mundo abierto y libertad de movimiento | Pendiente (no empezar sin autorización) |
| 5 | Mundo vivo: tráfico, peatones y eventos dinámicos | Pendiente (no empezar sin autorización) |
| 6 | Misiones, economía y progresión | Pendiente (no empezar sin autorización) |
| 7 | Optimización y acabado profesional | Pendiente (no empezar sin autorización) |
| 8 | Lanzamiento y promoción regional | Pendiente (no empezar sin autorización) |
| 9 | Multijugador | Opcional |

Son requisitos transversales de todas las fases: la optimización, las pruebas y evitar regresiones. No se eliminan funcionalidades existentes. No se fusiona con `main` ni se despliega sin autorización expresa.

## Fase 2: bloques

Estados posibles: pendiente, en curso, completado, parcialmente completado, bloqueado.

| Bloque | Estado | Evidencias / notas |
|---|---|---|
| 2.1 Optimización gráfica y memoria | Desarrollo finalizado; validación parcial | **Validado en Iris Xe:** tareas largas en el recorrido de Cartagena 14–21 → 2 por minuto (`5683377`, `39f7abd`). **Validado en SwiftShader:** memoria tras `gc()` −68 MB (`380ffe3`). **Pendiente:** p95 de Cartagena en ~50 ms (lo limita la GPU); 30 fps en Cartagena sin verificar; segundo equipo. |
| 2.2 Vehículos y materiales | Desarrollo finalizado | Mistral GT y coches del jugador (`fbd7cb4`, `01511fa`). Tráfico y aparcados (`53a8719`, `efa6e70`): <ul><li>tres tipos nuevos;</li><li>llantas;</li><li>cristales;</li><li>sombras de contacto;</li><li>frenos;</li><li>descarte por vista y modelo ligero.</li></ul> Física sin cambios. |
| 2.3 Arquitectura mediterránea y monumentos piloto | Desarrollo finalizado (iglesia trasladada a la fase 3) | Faro y kit de fachadas. Iglesia de Santa María del Mar: referencias contradictorias, documentadas en REMASTER.md. |
| 2.4 Puerto y embarcaciones | Desarrollo finalizado en esta fase | Barcos, pantalanes de tablas y reflejo en doble destino. La integración de los barcos con el agua pasa a la fase 3. |
| 2.5 Carreteras, terreno y vegetación | Desarrollo finalizado | <ul><li>Asfalto;</li><li>monte bajo;</li><li>borde y arcén;</li><li>aparcamientos de tierra;</li><li>orillas;</li><li>caminos de tierra con rodadas (`6ed1e85`);</li><li>bordillos de las aceras.</li></ul> |
| 2.6 Agua, iluminación y reflejos | Completado | Sin cambios en esta tanda, salvo el doble destino del reflejo. |
| 2.7 Cámara y presentación cinematográfica | Completado | Sin cambios. |
| 2.8 Validación integral y comparativas | Validación parcial | **Hecho:** <ul><li>capturas de las 5 versiones en 8 temas (SwiftShader);</li><li>regresiones del candidato;</li><li>recorridos de Cartagena en Iris Xe.</li></ul> **Pendiente:** <ul><li>recorridos del candidato en Cabo y La Manga y 30 fps en Cartagena con la pantalla encendida;</li><li>segundo equipo.</li></ul> |

Leyenda de validación: «implementación completada» (código subido), «validado en el equipo disponible» (Iris Xe) y «pendiente en otros dispositivos». El detalle por bloque está en REMASTER.md, en la sección «Fase 2: continuación y cierre».

**¿Se puede cerrar la fase 2?** (situación en `04e2b4a`; ver la entrada del registro del 08/12 por la noche) Todavía no. Quedan requisitos esenciales sin cumplir:
- el p95 de los tirones;
- 30 fps en Cartagena;
- los coches de tráfico;
- la validación en otro equipo.

A esto se suma la iglesia, bloqueada. Propuesta: una tanda de datos del mapa en arrays tipados, una pasada a los coches de tráfico y una prueba en un segundo equipo.

## Registro

- **2026-12-08** — Fase 1 fusionada y publicada con autorización. Empieza la fase 2 en `remaster/cabo-de-palos`.
- **2026-12-08** — Medidas formales en Iris Xe de `main`, fase 1 y fase 2. Optimizaciones medidas con consultas de tiempo de GPU: pase final fusionado y sombras alternas. Reflejo suavizado. Documentación de la fase 2 en REMASTER.md. Nada fusionado ni desplegado.
- **2026-12-08 (tarde)** — Continuación de la fase 2 desde `6f13785` hasta `5b9af8e`: kit de fachadas, coches del jugador, monte bajo, orillas, pantalanes, tirones, memoria, calidad adaptativa, capturas de 4 versiones y choques reales. Nada fusionado ni desplegado; fases 3 a 8 sin empezar.
- **2026-12-08 (noche)** — Consolidación de la fase 2, de `04e2b4a` a `efa6e70`:
  - datos del mapa compactos (−68 MB de heap);
  - causa principal de los tirones de Cartagena corregida (cierre de la malla de edificios: 270 ms) y aceras;
  - tráfico con descarte por vista y modelo ligero;
  - coches del entorno: tres tipos nuevos, ruedas, cristales, sombras de contacto y frenos;
  - caminos de tierra;
  - iglesia trasladada a la fase 3;
  - capturas de cinco versiones y regresiones.
  Pendiente: verificar los 30 fps de Cartagena y los recorridos de Cabo y La Manga en la Iris Xe con la pantalla encendida, y probar en un segundo equipo. Detalle en REMASTER.md, en la sección «Fase 2: consolidación final».
- **2026-12-08 (cierre técnico)** — Mediciones de la Iris Xe aplazadas: la pantalla estuvo apagada o bloqueada durante toda la sesión (ver REMASTER.md). Investigadas las sombras de Cartagena: partir los edificios ahorraría ~1 % de triángulos, así que no se aplica. Creado `docs/ART_DIRECTION.md`: diagnóstico, estándares, estrategia híbrida, recursos CC0/CC BY verificados y propuesta de vehículos glTF y PBR. **Fase 3 no iniciada.**
- **2026-12-09** — Fase 3 (bloques 3.1–3.6) sobre `remaster/cabo-de-palos`, de `b185711` a `d81ea89`: iluminación con HDRI, materiales PBR, pantalanes, mobiliario glTF, referencias de Cabo de Palos y roca del cabo. Vehículos glTF bloqueados (Sketchfab exige sesión). Nada fusionado ni desplegado; fases 4 a 8 sin empezar.

- **2026-12-09 (tarde)** — Finalización del piloto de Cabo de Palos, de `fdea6f2` a `f853ab6`: coches del jugador, tráfico y aparcados en glTF CC BY; materiales de fachada, playa y transiciones; noche; KTX2 (64 → 16 MB); palmeras, pino, chumbera y palmito; barcos detallados y agua; puertas y carpintería. Las mediciones en la Iris Xe no pudieron completarse: la pestaña pasaba a segundo plano. Nada fusionado ni desplegado; 3.7, 3.8 y fases 4 a 8 sin empezar. Detalle en REMASTER.md, «Fase 3: finalización del piloto».

## Fase 3: bloques

Referencia estable de la fase 2: commit `245e8d1` (se mide por su hash en `rawcdn.githack.com`; las pruebas de cada fase van por separado). Estados: pendiente, en curso, completado, parcialmente completado, bloqueado.

| Bloque | Estado | Evidencias / notas |
|---|---|---|
| 3.1 Referencias | Completado para Cabo de Palos | `docs/REFERENCIAS_CABO_DE_PALOS.md`: 49 fotos de Commons con licencia y autor verificados uno a uno; solo referencia. Cartagena y La Manga, con 3.7 y 3.8. |
| 3.2 Iluminación | Completado (día); noche revisada | `b185711`: HDRI CC0 alineado con el sol, ambiente desde el entorno (sin el ×2,4), tono neutro, gradación contenida. Ciclo de día, noche y tiempo intacto. Comparativas en REMASTER.md. |
| 3.3 Materiales PBR | Completado en suelo, aceras, fachadas, cubiertas y pantalanes; KTX2 (16 MB) en `e6f80cd` y correcciones en `0f208fd` | `f8dddcd`, `3ae29c7`, `20afac8`: 12 materiales CC0 en dos `Texture2DArray`, mismas llamadas de dibujo; antialias de persianas, escaparates y celosías; pantalanes con tablazón (corregido un fallo que los pintaba lisos). Memoria: 64 MB de GPU calculados, +3,6 MB de heap medidos. Sin compresión KTX2 todavía. |
| 3.4 Vehículos glTF | Completado (pendiente de revisión) | `dc0fb51`, `c8c4cdd`: seis coches del jugador y nueve de tráfico y aparcados, de un mismo autor (CC BY 4.0), con LOD procedural de lejos. Física, daños y mandos sin cambios. Pendientes menores: matrícula de la furgoneta y faros escamoteables del Flamenco. |
| 3.5 Vegetación y mobiliario | Completado en Cabo de Palos (pendiente de revisión) | `64b73f7`, `d248b16`: terrazas y bancos CC0; palmeras canaria, datilera y washingtonia, pino piñonero, chumbera y palmito CC BY 4.0 como detalle cercano. Barcos, cabos, defensas y boyas generados por código (`ab1440e`). |
| 3.6 Cabo de Palos piloto | Listo para revisión; **no aprobado** | Materiales, noche, KTX2, vegetación, barcos, agua y arquitectura cercana (`0f208fd`…`f853ab6`). Iglesia sin modelar: sigue sin foto libre del exterior. |
| 3.7 Cartagena · 3.8 resto del mapa | Pendiente (requiere aprobación del piloto) | Los materiales y la luz ya se aplican en todo el mapa; la fidelidad local no. |
| 3.9 Validación | Parcialmente completado | SwiftShader: regresiones, perfiles, memoria y capturas de fase 2 frente al candidato. **Iris Xe sin medidas válidas**: la pestaña pasaba a segundo plano (ver REMASTER.md). |

## Fase 3: propuesta original (aprobada el 08/12)

Orden propuesto, de mayor a menor impacto visual por coste:
1. Iluminación: entorno HDRI CC0 mezclado con el cielo, ambiente con rebote cálido y relación sol/ambiente de unos 6:1.
2. Suelo PBR: asfalto, acera y tierra repetibles en un `Texture2DArray`, con la ortofoto como tinte.
3. Fachadas PBR: revoco, piedra y azulejo en un atlas y patrones filtrados.
4. Vehículos glTF según el contrato de `ART_DIRECTION.md`: un protagonista de prueba y después el tráfico por tipos.
5. Vegetación, mobiliario y barca: modelado propio con texturas CC0 o recursos CC BY verificados.
6. Extensión de la calidad y de la fidelidad geográfica al resto del mapa.
