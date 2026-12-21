# Hoja de ruta de Mar Menor Driver

Planificación general, estado de cada fase y registro de progreso. Este documento sirve para retomar el desarrollo entre conversaciones. El detalle técnico de la remasterización está en [REMASTER.md](REMASTER.md).

## Fases

| # | Fase | Estado |
|---|---|---|
| 1 | Auditoría técnica y primeras mejoras | Completada: fusionada en `main` y publicada con autorización (commit `070c0b9`) |
| 2 | Remasterización gráfica (zona piloto: Cabo de Palos) | Cerrada en desarrollo (`245e8d1`, referencia estable); validación en Iris Xe parcial (ver bloque 2.8) |
| 3 | Fidelidad geográfica y transformación artística | **Desarrollo finalizado** en `remaster/cabo-de-palos` (11/12). Pendiente: revisión artística del usuario y validación técnica en una GPU física (Iris Xe, perfil equilibrado). Sin autorización para publicar |
| 4 | Mundo abierto y libertad de movimiento | **En curso** desde el 20/12 (autorizada por el usuario: «avances»). Bloques 4.1 (bajar y andar), 4.2 (subir a otros coches) y 4.3 (atropellos y caídas) hechos en desarrollo |
| 5 | Mundo vivo: tráfico, peatones y eventos dinámicos | **En curso**. Policía, radio, autobuses, señalización de paradas y pasajeros en la acera. Pendientes más variedad de peatones y eventos de calle. |
| 6 | Misiones, economía y progresión | **Empezada** el 20/12 (pedida por el usuario): tres misiones «Encuentra a…» a pie. Economía y progresión pendientes |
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

- **2026-12-21 — Acera de las paradas.** En Plaza Bohemia la malla tapaba los pies de los viajeros. Se han subdividido diagonales largas a menos de 5 m de las paradas y adaptado la base a la pendiente. Comprobados cinco puntos en Plaza Bohemia. Aumenta la geometría y queda pendiente medir el coste en la Iris Xe.
- **2026-12-21 — Fase 5.2.** [Paradas y viajeros](REMASTER.md#fase-52--señalización-local-y-pasajeros). Se identifican 26 puntos de las líneas 43 y 44 por nombre y zona. Los viajeros esperan en su acera y suben por turnos. La subida acaba en el umbral. Faltan el interior, los recorridos completos y la comprobación visual de cada parada. Próximos bloques pequeños previstos para el mundo vivo: grupos y actividades en los paseos, eventos de calle y revisión de la señalización de cada zona.
- **2026-12-21 — Fase 5.1.** El autobús frena en paradas del sentido correcto, abre las dos puertas y reanuda la marcha. Se han asociado 588 de las 744 paradas de OSM a tramos de circulación. Las otras 156 tienen representación visual sin parada automática. Cabina y mobiliario renovados, con planos de las calles del entorno. Sin horarios, rutas de línea ni pasajeros todavía.

- **2026-12-20 — Garaje y pruebas previas a la fase 5.** Las misiones dejan intacto el coche elegido en el garaje. La regresión comprueba el favorito y añade choques por tiempo de simulación. El escenario 03 espera a los vehículos y deja que el juego gestione la reaparición. El vehículo de la partida puede seguir siendo distinto del favorito.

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

- **2026-12-09 (noche)** — Correcciones del piloto (`71db058`). Inventario territorial en `docs/TERRITORIAL_PLAN.md`. Familias territoriales, escaparates y elementos reales de OSM (`5baaf7d`). Campo de Cartagena (`8eb055b`). Bloques de la fase 3 reorganizados en 3.1–3.12. Nada fusionado ni desplegado.

- **2026-12-10** — Fase 3, personalidad territorial (de `965abac` a la cabeza de la rama): lugares emblemáticos documentados (Gran Hotel, Palacio de Aguirre, Casa Cervantes, Casa del Piñón, Mercado Público de La Unión, Palacio del Barón de Benifayó, Balneario La Encarnación, Puente del Estacio, molinos harineros y salineros), luz de las farolas sobre los vehículos de noche, comercios con interior y rótulos legibles, huertos nuevos y sin monte dentro de las parcelas, clasificación de los 449 topónimos y niveles A/B/C. Ninguna localidad tiene aún el nivel B. Detalle en REMASTER.md, sección «Fase 3: personalidad territorial».

- **2026-12-10 (tarde)** — Fase 3, consolidación de la identidad territorial (de `f776825` a `4df582b`): torreones y cúpulas rehechos, Puente del Estacio con su gálibo real y rampas, seis iglesias de pedanías y cabeceras (nivel B), cultivos en hileras según la ortofoto, noche con charcos de farola graduados, tres optimizaciones de llamadas medidas por separado, fuga de memoria de los huertos corregida, rótulos sin nombres inventados y clasificación de los 449 topónimos como herramienta (`tools/places.py`). Iris Xe medida en condiciones válidas: 30 fps en Cabo, no en Cartagena ni La Manga; una pérdida de contexto sin explicar. No se recomienda cerrar la fase 3. Nada fusionado ni desplegado. Detalle en REMASTER.md, «Fase 3: consolidación».

- **2026-12-10 (noche)** — Fase 3, finalización de compromisos territoriales y estabilidad (de `a31e5ef` a `6f892ce`): revisión individual de los 72 núcleos (24 documentados, 10 aproximados, 24 de paisaje, 14 bloqueados), iglesias con fotos en ocho núcleos más y 23 templos de OSM con alzado sencillo, acabado de iglesias (teja, relieve, huecos con profundidad, sombras), kit local (fuentes, banderas de ayuntamientos, C-101, Torre Llagostera), Museo Naval, Muralla del Mar, cultivos menos artificiales, escaparates solo donde corresponden y recuperación tras perder el contexto WebGL sin tocar los ajustes. Sin mediciones válidas nuevas en la Iris Xe (la sesión se interrumpió). No se recomienda cerrar la fase 3. Nada fusionado ni desplegado. Detalle en REMASTER.md.

- **2026-12-11** — Fase 3, cierre territorial y validación (de `ab3464d` a `63ec961`, último candidato de código; ver REMASTER.md): Calle Mayor, Plaza de San Francisco y Paseo de Alfonso XII con pavimento propio, ficus, estatuas y Washingtonia; Zoco de La Manga encalado con arcos y torre; boyas del canal del Estacio; paseos marítimos de Playa Honda, Playa Paraíso y El Mojón; andén de Balsicas; vías del tren dibujadas por primera vez. Inventario final de núcleos: 28 con intervención específica, 10 de aproximación, 20 de identidad paisajística y 14 bloqueados. Banco de pruebas integrado (`?bench`, docs/BENCHMARK.md). Recuperación WebGL con freno anti-bucle. Sin mediciones nuevas en la Iris Xe. Nada fusionado ni desplegado; fases 4 a 8 sin empezar.

## Fase 4: bloques

| Bloque | Estado |
|---|---|
| 4.1 Bajar del coche y andar (E / botón «Bajar»/«Subir»): marcha y carrera, choques con edificios, árboles, farolas y coches, sin entrar en el agua, el tráfico frena ante el jugador, cámara al hombro, minimapa y peatones siguen al jugador | Hecho en desarrollo (20/12). No se puede bajar durante una misión |
| 4.2 Subir a otros coches: aparcados y del tráfico (parados o a menos de 14 km/h), no a policía, autobuses, motos ni bicis; el coche anterior se queda aparcado (hasta tres, los lejanos se retiran) y se puede volver a él | Hecho en desarrollo (20/12) |
| 4.3 Atropellos y caídas: un coche a más de 9 km/h tira al jugador (sale despedido, rueda y se levanta), resta salud según la velocidad y se para; sin salud, reaparece junto a su coche | Hecho en desarrollo (20/12). Sin caídas desde altura (el terreno no tiene desniveles bruscos transitables) |
| 4.4 Protagonista y coches con modelo propio (Blender, sin recursos comerciales) | Hecho en desarrollo (20/12): protagonista (`tools/blender/protagonist.py`) con reposo, andar, correr y caído; coche Brisa (`tools/blender/car_brisa.py`), con menos detalle que los modelos CC BY, como coche extra |
| 4.6 Conductor que huye al llevarte su coche; caídas al agua desde muelles y orilla, y nado | Hecho en desarrollo (20/12). Sin animación de puertas (modelos de una pieza) |
| 4.5 Interiores y zonas peatonales accesibles (los cinco lugares de la fase 3) | Pendiente |

## Fase 7: elementos aplazados desde la fase 3

Se registran aquí para no perderlos; ninguno bloquea el paso a la fase 4. Los personajes pasan a las fases 4 y 5; los
interiores accesibles, el comercio y la economía, a sus fases propias (4 y 6).

| Elemento | Por qué se aplaza |
|---|---|
| Ornamentación secundaria (impostas, rejerías, remates de edificios no singulares) | Mucho trabajo de modelado repartido por miles de edificios con poca ganancia de reconocimiento; los edificios singulares ya están hechos |
| Mejora avanzada de materiales (mapas de detalle por fachada, desgaste, humedad) | Necesita presupuesto de GPU que hoy no está verificado en la Iris Xe |
| Pavimentos de plazas secundarias | Los cinco lugares prioritarios ya tienen pavimento propio; el resto necesita fotos plaza a plaza |
| Perfeccionamiento de vegetación y cultivos (especies por árbol, cultivos por parcela) | OSM no da la especie de la mayoría de los árboles ni el cultivo de cada parcela; inventarlo sería inventar |
| Terreras y detalles paisajísticos secundarios de la Sierra Minera | Requiere referencias de color y forma por terrera; el relieve y la familia minera ya están |
| Variedad adicional de templos aproximados | Los 10 núcleos de aproximación necesitan fotos de cada templo; repetir un templo genérico no da identidad |
| Comprobación catastral del Palacio del Barón de Benifayó | La ubicación es de confianza baja; hay que contrastarla con el catastro |
| Monumentos bloqueados (locomotora de Balsicas, Castillo de Ros, busto del párroco de Balsicas, luz del dique de Tomás Maestre) | Falta el modelo, la planta o la posición verificables |
| Mejora de escaparates e interiores | Los escaparates ya solo están donde hay comercio; su variedad interior es trabajo de acabado |
| Optimización avanzada | Primero hay que medir en la Iris Xe con el banco de pruebas; optimizar sin esos datos sería a ciegas |
| Compatibilidad y pruebas en más dispositivos | Necesita equipos reales distintos del portátil del usuario |

- **2026-12-20 (noche, 2)** — Traspaso: pruebas automáticas subidas a `tools/tests/` (regresión, 11 escenarios, capturas, últimos resultados) y resumen del proyecto en `docs/TRASPASO.md`. Nada fusionado ni desplegado.
- **2026-12-20 (noche)** — Fase 6 empezada: tres misiones «Encuentra a…» (buscar a pie entre gente parecida, acompañar al coche y llevar a destino). Probado sin GPU. Nada fusionado ni desplegado.
- **2026-12-20 (tarde, 3)** — Coche Brisa hecho en Blender (extra, menos detallado que los CC BY), conductor que huye, policía con estrellas, caídas al agua y nado, radio con tres emisoras de música compuesta por código. Probado sin GPU. Nada fusionado ni desplegado.
- **2026-12-20 (tarde, 2)** — Fase 4.4: protagonista modelado en Blender por código (cuerpo, cara, pelo, ropa, esqueleto y cuatro animaciones) y cargado en el juego con mezcla de animaciones. Nada fusionado ni desplegado.
- **2026-12-20 (tarde)** — Fase 4.2 y 4.3: subir a coches aparcados y del tráfico (el anterior se queda aparcado) y atropellos con caída, salud y reaparición. Probado sin GPU. Nada fusionado ni desplegado.
- **2026-12-20** — Fase 4 empezada (bloque 4.1): el jugador se baja del coche con E, anda y corre, choca con edificios, obstáculos y coches, el tráfico frena ante él y vuelve a subir junto a su coche (`src/onfoot.js`). Probado sin GPU (SwiftShader). Nada fusionado ni desplegado.

## Fase 3: bloques

Reorganización del 09/12 por la tarde, a petición del usuario. El historial y las evidencias anteriores se conservan: los bloques 3.1 a 3.6 son los mismos y el antiguo «3.7 Cartagena · 3.8 resto del mapa» se reparte entre 3.7 y 3.11. El antiguo «3.9 Validación» pasa a ser el 3.12.

Referencia estable de la fase 2: `245e8d1`. Piloto aprobado provisionalmente: `3172aed`.

Estados posibles: pendiente, en curso, completado, parcialmente completado y bloqueado. El estado de cada localidad está en [TERRITORIAL_PLAN.md](TERRITORIAL_PLAN.md).

| Bloque | Estado | Evidencias y notas |
|---|---|---|
| 3.1 Biblioteca de recursos y referencias | Completado para Cabo de Palos; inventario territorial hecho | `docs/REFERENCIAS_CABO_DE_PALOS.md` contiene 49 fotos de Commons. `docs/TERRITORIAL_PLAN.md` incluye los municipios con los límites de OSM, 44 fichas, espacios naturales y los 449 lugares con nombre. `docs/ASSETS.md` y `ATTRIBUTION.md` están al día. |
| 3.2 Iluminación y atmósfera | Completado; noche revisada | `b185711` (HDRI, ambiente y tono) y `7d72041` (noche). Pilotos de los coches glTF corregidos en `71db058`. |
| 3.3 Materiales PBR | Completado | `f8dddcd`, `3ae29c7`, `20afac8` (PBR); `e6f80cd` (KTX2, 16 MB); `0f208fd` (correcciones); `71db058` (muelle); `5baaf7d` (escaparates). |
| 3.4 Vehículos profesionales | Completado (pendiente de revisión) | `dc0fb51` y `c8c4cdd`. `71db058` corrige pilotos blancos, faros escamoteables, la matrícula de la furgoneta, la pintura y las lunas de noche, y añade histéresis de LOD. |
| 3.5 Vegetación y mobiliario urbano | Completado (pendiente de revisión) | `64b73f7` y `d248b16`. Transición tramada del detalle cercano en `71db058`. Marquesinas, contenedores y carteles reales en `5baaf7d`; huertos en hileras en `8eb055b`. |
| 3.6 Cabo de Palos y validación del piloto | Aprobado provisionalmente (dirección artística); correcciones hechas | `3172aed` y `71db058`. La iglesia sigue pendiente de referencias. |
| 3.7 Cartagena | Parcialmente completado | Familias «casco histórico» (sillería, imposta, pilastras, esquinas de piedra, miradores) y «barrio urbano» (ladrillo visto) en `5baaf7d`. Escaparates nuevos. Los monumentos ya existían. Pendiente: fachadas singulares modernistas (necesitan fotos libres), pavimento de la Calle Mayor peatonal y recorrido representativo propio. **10/12**: Gran Hotel, Palacio de Aguirre y Casa Cervantes con plantas reales, ladrillo visto, torreones con cúpula y miradores (`965abac`); comercios con interior y rótulos (`a5bf5a8`). Pendiente: Muralla del Mar, Museo Naval, Submarino Peral (réplica pequeña, sin medidas publicadas), pavimento de la plaza de San Francisco y la calle Mayor. **11/12**: Calle Mayor, Plaza del Ayuntamiento, Plaza de San Francisco (ficus, Máiquez, Augusto) y Paseo de Alfonso XII (losas, Washingtonia, Colón, Carlos III) en `ab3464d`. Completado en desarrollo. |
| 3.8 La Manga del Mar Menor | Parcialmente completado (10/12 tarde: Estacio con gálibo de 7 m y rampas, `12700d4`, `31eb987`) | Familia turística (paleta, cantos de terraza, franjas de color, barandillas claras, toldos) y torres con terrazas corridas. Los dos mares ya se distinguen por oleaje y color. Pendiente: puente del Estacio y Plaza Bohemia y Zoco con detalle propio. **10/12**: Puente del Estacio (`02faac6`). Pendiente: Puerto Tomás Maestre, Plaza Bohemia, Zoco, entrada de La Manga. **11/12**: Zoco (encalado, arcos, torre) y boyas del canal del Estacio y de la bocana de Tomás Maestre (`ab3464d`). Completado en desarrollo; luz del dique pendiente de posición. |
| 3.9 Municipios de la ribera del Mar Menor | Parcialmente completado (10/12 tarde: iglesias de San Javier, San Pedro y Santiago de la Ribera; Benifayó contrastado) | Familias costera y turística por zonas: Los Alcázares, Los Narejos, Santiago de la Ribera, Lo Pagán, San Pedro, Los Nietos, Los Urrutias, Mar de Cristal, Islas Menores, Playa Honda… Carteles de entrada. Pendiente: Balneario de La Encarnación (no está en los datos de OSM del mapa) y baños de lodo. **10/12**: Balneario La Encarnación (Los Alcázares), Palacio del Barón de Benifayó (ubicación de confianza baja) y molinos salineros de San Pedro (`965abac`, `02faac6`). Pendiente: Fuente de los Pescadores, balnearios diferenciados, ayuntamientos, Santiago de la Ribera. |
| 3.10 Campo de Cartagena y pedanías | Parcialmente completado (10/12 tarde: iglesias de Roldán, Torre-Pacheco y Pozo Estrecho; hileras de cultivo según la ortofoto, `9f62938`, `899659f`) | Familia «pueblo del campo» con zócalo pintado y recercados de color. Huertos en hileras, surcos sobre la ortofoto e invernaderos nuevos en `8eb055b`. Carteles de entrada. Pendiente: plazas e iglesias de las pedanías y molinos con referencias. **10/12**: molinos harineros con andén, Tío Pacorro incluido (`02faac6`); huertos nuevos y linderos (`d6b7386`). Pendiente: cultivos hortícolas sobre la ortofoto, iglesias y plazas propias de cada pedanía. |
| 3.11 Espacios naturales y Sierra Minera | Parcialmente completado | Familia minera (La Unión, Portmán, El Llano, El Beal, El Estrecho, Alumbres, Roche); 19 chimeneas, 379 pozos y un castillete reales de OSM en `5baaf7d`. Calblanque, las salinas y los humedales conservan el relieve, el suelo y la vegetación existentes. Pendiente: terreras de colores y castilletes sin cartografiar. **10/12**: Casa del Piñón y Mercado Público de La Unión (`965abac`). Pendiente: Museo y Parque Minero, terreras diferenciadas, bahía de Portmán, Calblanque, Escombreras. |
| 3.12 Validación integral | Desarrollo y regresiones completados (11/12); validación en GPU física pendiente (banco de pruebas listo: `docs/BENCHMARK.md`). Antes: En curso (10/12 noche: regresiones 8/8 y prueba de recuperación del contexto en SwiftShader; Iris Xe sin datos válidos nuevos. 10/12 tarde: Iris Xe medida en condiciones válidas para fase 2, piloto y candidato; 30 fps solo en Cabo; una pérdida de contexto sin explicar; regresiones 8/8) | SwiftShader: regresiones (8/8 misiones, choques, GPS, foto, teletransportes, 0 pérdidas de contexto), cuatro perfiles, llamadas, triángulos y memoria en cuatro zonas, y capturas comparativas en día, ocaso y noche. **Iris Xe: sin medidas válidas** (pestaña en segundo plano). **10/12**: regresiones repetidas (8/8 misiones, 0 pérdidas de contexto, 0 errores); desglose de llamadas de dibujo por categoría en Cartagena. Sin medición nueva en la Iris Xe. |

## Fase 3: propuesta original (aprobada el 08/12)

Orden propuesto, de mayor a menor impacto visual por coste:
1. Iluminación: entorno HDRI CC0 mezclado con el cielo, ambiente con rebote cálido y relación sol/ambiente de unos 6:1.
2. Suelo PBR: asfalto, acera y tierra repetibles en un `Texture2DArray`, con la ortofoto como tinte.
3. Fachadas PBR: revoco, piedra y azulejo en un atlas y patrones filtrados.
4. Vehículos glTF según el contrato de `ART_DIRECTION.md`: un protagonista de prueba y después el tráfico por tipos.
5. Vegetación, mobiliario y barca: modelado propio con texturas CC0 o recursos CC BY verificados.
6. Extensión de la calidad y de la fidelidad geográfica al resto del mapa.
