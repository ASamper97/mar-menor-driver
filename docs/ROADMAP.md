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
| 2.1 Optimización gráfica y memoria | Parcialmente completado | **Hecho:** <ul><li>teselas lejanas;</li><li>bañistas por hora y distancia;</li><li>oclusión a 1/3;</li><li>pase final fusionado;</li><li>sombras alternas en «equilibrada»;</li><li>tope de píxeles y resolución dinámica.</li></ul> **Medido en Iris Xe:** <ul><li>a igual resolución, entre un 19 y un 31 % menos de GPU que `main`;</li><li>con la configuración por defecto, 33,9–39,9 fps de media en 6 escenas;</li><li>sin fuga de recursos de GPU tras 9 teletransportes.</li></ul> **Pendiente:** <ul><li>tirones en la calle con la cámara de conducción (p95 de 57 ms);</li><li>heap de JS alto (0,5–0,8 GB);</li><li>medir en otro equipo.</li></ul> Commits `2535962`, `3de08d2`, `87d862b`, `b317ba3`. |
| 2.2 Vehículos y materiales | Parcialmente completado | **Hecho:** Mistral GT en glTF CC BY 4.0 con física, ruedas, abolladuras y alternativa procedural (`fbd7cb4`); probado en Chrome. **Pendiente:** mejorar los coches procedurales. |
| 2.3 Arquitectura mediterránea y monumentos piloto | Parcialmente completado | **Hecho:** faro propio de sillería (`21b5b50`). **Bloqueado:** iglesia de Santa María del Mar, sin referencia arquitectónica. **Sin hacer:** arquitectura de cerca (balcones con vuelo, persianas, barandillas, aparatos de aire acondicionado, desgaste). |
| 2.4 Puerto y embarcaciones | Parcialmente completado | **Hecho:** <ul><li>unos 1.969 barcos con cabeceo;</li><li>amarras, defensas, boyas, cornamusas y torretas;</li><li>aparejos de pesca con colisión;</li><li>todo instanciado (`21b5b50`, `232ea05`).</li></ul> **Sin hacer:** tablazón detallada de los pantalanes. |
| 2.5 Carreteras, terreno y vegetación | Parcialmente completado | **Hecho:** <ul><li>asfalto con árido, parches, grietas, alcantarillas y marcas de neumáticos (`37f0812`);</li><li>calas de canto rodado;</li><li>rampas de varada de OSM;</li><li>corregida la malla lejana que asomaba (`137038d`).</li></ul> **Sin hacer:** bordillos, transiciones de caminos de tierra, vegetación baja y piedras; revisión de la orilla en otras zonas. |
| 2.6 Agua, iluminación y reflejos | Completado | Reflejo plano real por perfil, con coste medido de 1,4–2,3 ms de GPU de media en Iris Xe (`7e752f5`). Cuatro muestras y rizo fino (`d6fe8b0`), sin coste apreciable. **Queda:** algo de escalera de noche en bordes de alto contraste. |
| 2.7 Cámara y presentación cinematográfica | Completado | Anticipación de curvas (fase 1) y modo foto con cámara libre, sin HUD, hora, tiempo y captura PNG (`4c28292`); probado en Chrome. |
| 2.8 Validación integral y comparativas | Parcialmente completado | **Hecho:** 3 versiones × 6 escenas × 3 tandas de 30 s, más tiempo de GPU, recorrido rápido, conducción y regresiones funcionales en Iris Xe (detalle en REMASTER.md). **Pendiente:** otro hardware, móviles, otros navegadores y los perfiles distintos de «equilibrada» en GPU real. |

**¿Se puede cerrar la fase 2?** No. Rendimiento, agua, cámara, puerto y el coche glTF tienen evidencia suficiente. Pero la arquitectura mediterránea cercana (2.3), parte del terreno (2.5) y la validación en más equipos (2.8) siguen pendientes.

## Registro

- **2026-12-08** — Fase 1 fusionada y publicada con autorización. Empieza la fase 2 en `remaster/cabo-de-palos`.
- **2026-12-08** — Medidas formales en Iris Xe de `main`, fase 1 y fase 2. Optimizaciones medidas con consultas de tiempo de GPU: pase final fusionado y sombras alternas. Reflejo suavizado. Documentación de la fase 2 en REMASTER.md. Nada fusionado ni desplegado.
