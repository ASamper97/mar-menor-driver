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
| 2.1 Optimización gráfica y memoria | En curso | Hecho: terreno lejano dividido en teselas que se descartan fuera de cámara (y las que están enteras bajo el agua no se crean); bañistas según la hora y la distancia. Pendiente: medir en Iris Xe, revisar el crecimiento de memoria y la calidad adaptativa |
| 2.2 Vehículos y materiales | Pendiente | |
| 2.3 Arquitectura mediterránea y monumentos piloto | En curso | Faro de Cabo de Palos propio, de sillería (commit `21b5b50`) |
| 2.4 Puerto y embarcaciones | En curso | Barcos amarrados en pantalanes y muelles (commit `21b5b50`) |
| 2.5 Carreteras, terreno y vegetación | Pendiente | |
| 2.6 Agua, iluminación y reflejos | En curso | Reflejos a baja resolución, experimentales y desactivables por perfil (commit `7e752f5`); falta medir su coste |
| 2.7 Cámara y presentación cinematográfica | Pendiente | La anticipación de curvas se hizo en la fase 1 |
| 2.8 Validación integral y comparativas | Pendiente | |

## Registro

- **2026-12-08** — Fase 1 fusionada y publicada con autorización. Empieza la fase 2 en `remaster/cabo-de-palos`.
