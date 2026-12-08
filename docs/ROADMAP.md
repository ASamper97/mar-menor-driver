# Hoja de ruta de Mar Menor Driver

Planificación general, estado de cada fase y registro de progreso. Este documento sirve para retomar el desarrollo entre conversaciones. El detalle técnico de la remasterización está en [REMASTER.md](REMASTER.md).

## Fases

| # | Fase | Estado |
|---|---|---|
| 1 | Auditoría técnica y primeras mejoras | Completada: fusionada en `main` y publicada con autorización (commit `070c0b9`) |
| 2 | Remasterización gráfica (zona piloto: Cabo de Palos) | **En curso** en la rama `remaster/cabo-de-palos` |
| 3 | Fidelidad geográfica e identidad local | Pendiente. Se adelantan actuaciones en Cabo de Palos (faro, puerto, comercios reales) para validar la dirección artística |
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
| 2.1 Optimización gráfica y memoria | Parcialmente completado | **Hecho:** <ul><li>todo lo de `6f13785`;</li><li>diez causas de tirones medidas y repartidas entre fotogramas o llevadas a un hilo de trabajo (`496425b`…`777641c`);</li><li>calidad adaptativa por radios (`55c6af9`);</li><li>memoria analizada: sin fugas tras `gc()` en ciclos de teletransporte; unos 300 MB son datos estáticos del mapa.</li></ul> **Validado en Iris Xe:** ≥ 30 fps de media en 5 de 6 escenas. **Sin cumplir:** <ul><li>p95 de 47–81 ms (objetivo ≈ 33 ms);</li><li>Cartagena a 27,7 fps.</li></ul> **Pendiente:** <ul><li>pasar los datos del mapa a arrays tipados;</li><li>otros equipos.</li></ul> |
| 2.2 Vehículos y materiales | Parcialmente completado | **Hecho:** <ul><li>Mistral GT glTF (`fbd7cb4`);</li><li>coches procedurales del jugador con llantas por estilo, frenos, neumático con dibujo, interior, lunas tintadas, pintura metalizada y sombra de contacto (`01511fa`).</li></ul> Física y daños intactos; los 7 coches probados. **Pendiente:** coches de tráfico y aparcados (modelo ligero sin cambios). |
| 2.3 Arquitectura mediterránea y monumentos piloto | Parcialmente completado | **Hecho:** <ul><li>faro (`21b5b50`);</li><li>kit modular de fachadas: balcones, contraventanas, recercados, puertas, rejas, toldos, aire acondicionado, pilastras de azulejo, cornisas, terrazas, zócalos, desgaste y sombras de contacto. Instanciado en 3 lotes (`ff339f1`…`4e54141`), con capturas comparativas.</li></ul> **Bloqueado:** iglesia de Santa María del Mar (fuentes contradictorias). **Sin hacer:** bajantes, cableado, rótulos y cubiertas inclinadas. |
| 2.4 Puerto y embarcaciones | Parcialmente completado | **Hecho:** <ul><li>barcos y detalles (`21b5b50`, `232ea05`);</li><li>pantalanes de tablas sobre pilotes (`3b88c3f`);</li><li>reflejo en doble destino sin más coste (`df38865`).</li></ul> **Sin hacer:** integración de los barcos con el agua y desgaste del muelle. |
| 2.5 Carreteras, terreno y vegetación | Parcialmente completado | **Hecho:** <ul><li>asfalto (`37f0812`);</li><li>monte bajo mediterráneo y piedras;</li><li>borde del asfalto con arcén de grava;</li><li>aparcamientos de tierra (`7ff02ee`, `5b9af8e`);</li><li>orillas revisadas en 15 localidades (`d499204`).</li></ul> **Sin hacer:** bordillos detallados y caminos rurales con transición. |
| 2.6 Agua, iluminación y reflejos | Completado | Sin cambios en esta tanda, salvo el doble destino del reflejo. |
| 2.7 Cámara y presentación cinematográfica | Completado | Sin cambios. |
| 2.8 Validación integral y comparativas | Parcialmente completado | **Hecho en Iris Xe:** <ul><li>capturas de las 4 versiones con la misma cámara;</li><li>modo foto, puerto y noche;</li><li>GPU y fps de `6f13785` frente al candidato;</li><li>regresiones;</li><li>choques reales en Cabo de Palos, Cartagena y La Manga.</li></ul> **Pendiente:** otros equipos, móviles, navegadores y perfiles. |

Leyenda de validación: «implementación completada» (código subido), «validado en el equipo disponible» (Iris Xe) y «pendiente en otros dispositivos». El detalle por bloque está en REMASTER.md, en la sección «Fase 2: continuación y cierre».

**¿Se puede cerrar la fase 2?** Todavía no. Quedan requisitos esenciales sin cumplir:
- el p95 de los tirones;
- 30 fps en Cartagena;
- los coches de tráfico;
- la validación en otro equipo.

A esto se suma la iglesia, bloqueada. Propuesta: una tanda de datos del mapa en arrays tipados, una pasada a los coches de tráfico y una prueba en un segundo equipo.

## Registro

- **2026-12-08** — Fase 1 fusionada y publicada con autorización. Empieza la fase 2 en `remaster/cabo-de-palos`.
- **2026-12-08** — Medidas formales en Iris Xe de `main`, fase 1 y fase 2. Optimizaciones medidas con consultas de tiempo de GPU: pase final fusionado y sombras alternas. Reflejo suavizado. Documentación de la fase 2 en REMASTER.md. Nada fusionado ni desplegado.
- **2026-12-08 (tarde)** — Continuación de la fase 2 desde `6f13785` hasta `5b9af8e`: kit de fachadas, coches del jugador, monte bajo, orillas, pantalanes, tirones, memoria, calidad adaptativa, capturas de 4 versiones y choques reales. Nada fusionado ni desplegado; fases 3 a 8 sin empezar.
