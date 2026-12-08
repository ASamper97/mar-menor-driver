# Remasterización gráfica (zona piloto: Cabo de Palos)

Rama de trabajo: `remaster/cabo-de-palos`. La fase 1 está fusionada en `main` y publicada (commit `070c0b9`, con autorización). La fase 2 está solo en la rama: ni fusionada ni desplegada. Estado por bloques en [ROADMAP.md](ROADMAP.md).

- [Fase 1](#fase-1)
- [Fase 2](#fase-2)

# Fase 1

## Referencia inicial (versión `d39dd87`, la de `main`)

Vistas fijas reproducibles en Cabo de Palos: calle con la cámara del juego (Calle Marín), dársena del puerto, faro, vista aérea al atardecer (19:30) y calle de noche (22:30).

**Hardware de medida:** portátil con Intel Iris Xe (ANGLE / Direct3D 11), Chrome, ventana de 1536 × 770 px, perfil gráfico «equilibrada» (el automático para gráficas integradas), resolución dinámica bloqueada al 100 % durante la medida y 6 s de fotogramas por vista. Las medidas de las dos versiones se tomaron seguidas, en la misma sesión.

| Vista | Antes: fps (p99 ms) | Después: fps (p99 ms) | Triángulos antes → después |
|---|---|---|---|
| Calle | 24,0 (66) | 25,7 (44) | 1,55 M → 1,29 M |
| Puerto | 23,3 (54) | 26,0 (45) | 1,50 M → 1,30 M |
| Aérea al atardecer | 25,2 (57) | 29,6 (51) | 1,13 M → 0,92 M |
| Calle de noche | 27,1 (103) | 26,1 (48) | 1,24 M → 1,02 M |

Variabilidad: la misma versión de partida dio entre 24 y 31 fps en dos sesiones distintas del mismo día (estado térmico y energético del portátil). Por eso solo se comparan medidas tomadas seguidas. En este equipo no se alcanza el objetivo de 30 fps de los equipos modestos: la diferencia queda documentada aquí. No se ha medido en una gráfica dedicada.

Para regresiones también hay un banco automático sin gráfica (`SwiftShader`, solo sirve para comparar triángulos, llamadas y errores de consola). No se ha registrado ningún error de consola en ninguna vista.

## Diagnóstico (con evidencias)

1. **El puerto era una piscina con playa.** La costa se modelaba siempre como playa tendida de unos 15 m (`Terrain.heightAt`) con espuma blanca. En la dársena de Cabo de Palos eso producía un borde de arena borroso alrededor del agua, sin muelles, y un agua turquesa de poca profundidad en la que se veía el fondo de arena (captura «Dársena desde arriba — antes»).
2. **Toda la costa era igual.** Las calas rocosas del cabo, las de canto rodado y los muelles de Cartagena compartían el mismo perfil y la misma espuma.
3. **Bandas en el mar.** Las cuatro ondas del sombreador del agua tienen direcciones y frecuencias fijas. Desde lejos formaban un muaré de franjas paralelas (vista aérea).
4. **Noche plana.** Las fachadas quedaban casi negras y las ventanas encendidas eran rectángulos de color uniforme, sin interior. Las farolas no iluminaban las paredes.
5. **Comercios genéricos.** El rótulo de planta baja era un patrón aleatorio, aunque OpenStreetMap tiene el nombre real de 1.227 locales (solo en el puerto de Cabo de Palos: La Tana, La Bocana del Puerto, Busquets, etc.).
6. **Suelo sin detalle.** A ras de suelo la ortofoto es borrosa y en las laderas no había roca (colina del faro).
7. **Presupuesto de geometría mal repartido.** De 1,24 M triángulos visibles en la calle de Cabo de Palos, unos 180 k eran peatones (unos 1.500 triángulos por persona y 14 mallas dibujadas siempre, sin descartar los que quedan detrás de la cámara), 125 k eran bañistas y 212 k el terreno lejano de toda la región, dibujado siempre en una sola malla.
8. **Cámara.** El punto de mira miraba siempre recto al frente, sin anticipar las curvas. El campo de visión saltaba con la velocidad y había reservas de memoria en cada fotograma (`new Vector3`).
9. **Memoria.** Con cada teletransporte la memoria de JavaScript sube de 372 a 450 MB, mientras que el número de geometrías y texturas en la GPU se mantiene estable (entre 119 y 155 y entre 66 y 114). No parece una fuga de recursos gráficos, pero queda pendiente perfilarla.

## Cambios (todos reversibles, sin tocar la geografía)

| Archivo | Cambio |
|---|---|
| `tools/shores.py` (nuevo) | Clasifica cada celda de costa de 10 m en arena, muelle, roca o canto rodado, a partir de OSM (`leisure=marina`, `landuse=harbour/industrial/military`, `man_made=quay/breakwater`, `natural=beach` con su `surface`, `bare_rock`/`cliff`) y de la pendiente del MDT. Escribe `data/shore.png` y `data/quays.json` (96 tramos de muelle, 44 km de muelles en total). |
| `src/data.js` | `Terrain.shoreAt()` y perfil de orilla por tipo: muelle vertical con 3–7 m de calado, roca que cae deprisa, playa como antes. La malla visible se hunde detrás de la losa del muelle; la física sigue usando la cota del muelle (comprobado: 1,20 m frente a −3,00 m en la malla). |
| `src/harbour.js` (nuevo) | Muros de muelle de hormigón por bloques, con franja mojada y algas en la línea de flotación, albardilla, losa de borde y norays. |
| `src/materials.js` (agua) | Profundidad aparente según el tipo de orilla; dársenas más oscuras y en calma; espuma de rompiente en la roca y chapoteo fino en el muelle; reflejo aproximado de la orilla; fase deformada para eliminar las bandas. |
| `src/materials.js` (suelo) | Roca en la costa rocosa y en laderas de más de unos 25°; losa de hormigón en los muelles; matas de monte bajo y piedras sobre la ortofoto; orilla mojada. |
| `src/materials.js` (edificios) | Noche: las farolas bañan las plantas bajas en manchas; interiores con lámpara de techo, muebles, tonos cálidos y fríos, alguna televisión; escaparates con estanterías. |
| `tools/signage.py`, `src/signage.js` | 1.023 rótulos con el nombre real del local (OSM) en la fachada que da a la calle, con estilo por tipo de negocio y retroiluminados de noche, y cruz verde de farmacia en bandera. 332 terrazas con toldo de rayas, mesas, sillas y sombrillas cuando hay acera suficiente. |
| `src/people.js` | Solo se dibujan los peatones que caen en pantalla; a más de 55 m se usa un modelo de unos 60 triángulos. |
| `src/main.js` | Cámara con anticipación de curvas según la velocidad de giro, campo de visión suavizado y sin reservas de memoria en cada fotograma. |

Pruebas de regresión ejecutadas (navegador sin gráfica): conducción recta de 4 s en tres puntos (Cabo de Palos, Cartagena), sin `NaN` y sin hundirse en el suelo (desviación de −0,02 a +0,16 m); la ruta del GPS se calcula (46 puntos hasta el faro); una misión arranca, está activa y tiene ruta (108 puntos); la consola queda limpia en las cinco vistas.

## Recursos incorporados

No se añade ningún recurso externo nuevo en esta fase. Todo es procedimental o sale de datos de OpenStreetMap (ODbL), igual que antes. Las tipografías Antonio y Overpass (SIL OFL 1.1) ya estaban incluidas.

## Limitaciones pendientes

- Sin reflejos planos reales: el agua refleja el cielo y una aproximación de la orilla, no los barcos ni las fachadas. *(Resuelto en la fase 2.)*
- ~~La cuña estrecha de la dársena es una rampa de varada mapeada como costa en OSM.~~ **Corrección (fase 2):** esa afirmación era errónea. En OSM no hay ninguna rampa de varada (`leisure=slipway`) en Cabo de Palos; la cuña es un espigón estrecho que la línea de costa de OSM dibuja como tierra, y por eso se representa con muros de muelle.
- El faro sigue siendo un modelo genérico. La explanada junto al faro es de color plano. *(Resuelto en la fase 2: faro propio; la «explanada» era la malla del terreno lejano asomando sobre el relieve.)*
- Las calles sin playa del Mediterráneo con pendiente se clasifican como roca. Puede haber algún tramo mal asignado fuera de Cabo de Palos y Cartagena.
- Los rendimientos están medidos solo en Iris Xe.

## Próximas mejoras (impacto ÷ esfuerzo)

1. Reflejos planos a media resolución solo en las dársenas cercanas (alto impacto, esfuerzo medio, coste acotado por distancia).
2. Modelo propio del faro de Cabo de Palos y de la iglesia de Santa María del Mar (alto impacto local, esfuerzo bajo).
3. Barcas de pesca y veleros amarrados en los pantalanes de la dársena (alto impacto, esfuerzo bajo, instanciado).
4. Terreno lejano por teselas con descarte por cámara (212 k triángulos menos fuera de vista, esfuerzo bajo).
5. Bañistas con nivel de detalle y según la hora (alto impacto en rendimiento, esfuerzo bajo).
6. Vehículo principal en glTF con licencia CC0/CC-BY, conservando el modelo procedural como alternativa (alto impacto, esfuerzo medio).
7. Perfil de memoria con instantáneas del heap (riesgo medio, esfuerzo bajo).

# Fase 2

Commits de la fase 2, todos en la rama, del `21b5b50` al `d6fe8b0`. Cada uno es pequeño y se puede revertir por separado.

## Cambios

| Bloque | Archivos | Cambio |
|---|---|---|
| 2.1 | `src/world.js` | Terreno lejano en teselas de 6,4 km con descarte por cámara. Las teselas que quedan enteras bajo el agua no se crean. Bajo la cámara la malla lejana se descarta donde ya hay trozos detallados. |
| 2.1 | `src/world.js` | Bañistas según la hora (ocupación) y la distancia: tumbados y toallas hasta 320 m, el resto hasta 200 m. |
| 2.1 | `src/main.js` | Oclusión ambiental a 1/3 de resolución en «equilibrada». Tope de 1,45 Mpx dibujados en ese perfil y resolución dinámica con pasos del 5 % y suelo en 0,8. |
| 2.1 | `src/main.js` | La oclusión, la salida (tonemapping y sRGB) y la gradación de color van en un único pase de pantalla completa (`FinalPass`). Antes eran tres pases. Con bloom (perfiles media y alta) la oclusión sigue en su propio pase. |
| 2.1 | `src/main.js`, `src/waterrefl.js` | En «equilibrada», el mapa de sombras se rehace en fotogramas alternos y nunca en el mismo fotograma que el reflejo del agua. |
| 2.2 | `src/car.js`, `assets/models/concept-car.glb`, `vendor/three/examples/jsm/loaders/GLTFLoader.js`, `vendor/three/examples/jsm/libs/meshopt_decoder.module.js` | Nuevo coche «Mistral GT» con modelo glTF (CC BY 4.0), con interior, llantas, frenos y luces. Detalle técnico: <ul><li>Las ruedas del modelo se montan en los pivotes de la física.</li><li>Las abolladuras se aplican sobre la chapa del modelo.</li><li>Color de pintura elegible.</li><li>Si la carga falla, o en calidad «baja», usa el modelo procedural.</li><li>Carga diferida: solo al elegir el coche.</li></ul> |
| 2.3 | `src/props.js`, `src/world.js` | Faro de Cabo de Palos propio, en lugar del genérico: torre troncocónica de sillería de 44,5 m, cornisa con 16 ménsulas, galería, linterna de 16 lados y casa de los fareros de dos alturas. Los edificios OSM genéricos que se solapan con él se ocultan. |
| 2.4 | `src/marina.js` (nuevo), `src/main.js` | Barcos amarrados en pantalanes (zonas `pier` de OSM) y muelles, unos 1.969 en todo el mapa: veleros, lanchas y dos variantes de barca de pesca tradicional. Cabecean por sombreador. <br>Detalles por trozo: cornamusas, torretas de agua y luz, amarras de popa y muerto, defensas, boyas que se mecen, y redes, cajas y nasas en los muelles. Todo instanciado; los aparejos tienen colisión. |
| 2.5 | `src/materials.js` | Asfalto con árido visible de cerca, parches de reparación, red de grietas finas, tapas de alcantarilla y marcas de neumáticos. Calas de canto rodado con cantos en lugar de arena. |
| 2.5 | `src/world.js`, `src/harbour.js`, `tools/shores.py` | Corregida la «explanada» beige plana junto al faro, un fallo de todo el mapa: era la malla del terreno lejano asomando sobre el relieve cercano. Las rampas de varada de OSM (7) se dibujan como rampas. |
| 2.6 | `src/waterrefl.js` (nuevo), `src/materials.js`, `src/main.js` | Reflejo plano real en el agua, solo cerca de ella y por debajo de 140 m de altura: cámara espejo con plano de recorte oblicuo, capa 2, a 1/4 de resolución cada 2 fotogramas en «equilibrada». Se desactiva por perfil (en «baja» no se usa). <br>Se muestrea con cuatro tomas en rejilla girada y con un rizo fino mínimo en aguas de dársena. |
| 2.7 | `src/main.js`, `index.html`, `README.md` | Modo foto (tecla F): cámara libre sin HUD, cambio de hora (T) y de tiempo (Y), campo de visión con la rueda y captura PNG con Intro. |

## Rendimiento: comparativa de las tres versiones

**Montaje:**
- Portátil con Intel Iris Xe (ANGLE / Direct3D 11), Chrome 158, enchufado a la corriente.
- Ventana de 1920 × 889 px y perfil «equilibrada» (el automático en esta gráfica).
- Resolución dinámica fijada al 100 % durante las medidas.
- Tiempo despejado y hora fija.
- Las versiones se cargaron por commit con raw.githack / rawcdn.githack. Es un proxy de solo lectura, no un despliegue.

**Protocolo por escena:**
1. Teletransporte y espera a que no queden trozos pendientes.
2. 10 s de calentamiento.
3. Tres tandas de 30 s.

Escenas (Cabo de Palos, salvo las dos últimas):
- calle con la cámara de conducción (Calle Marín);
- puerto (cámara fija a 5,5 m sobre la dársena);
- vista aérea al atardecer (95 m);
- calle de noche (22:30);
- Cartagena (puerto);
- La Manga (Gran Vía).

Se midieron dos cosas:

1. **Tiempo de GPU por fotograma** con consultas `EXT_disjoint_timer_query_webgl2`: tres muestras de 9 s, cubriendo todos los pases y el reflejo. Es la medida más estable: las tres muestras difieren menos de un 3 % y una repetición de control al final de la sesión dio lo mismo (puerto 22,5 → 22,8 ms). Es la que sirve para comparar versiones.
2. **fps y percentiles del intervalo entre fotogramas** con `requestAnimationFrame`. Varían bastante de una tanda a otra porque, con unos 30 ms por fotograma, la presentación salta entre 30 y 20 fps.

### Tiempo de GPU por fotograma a la misma resolución (1920 × 889), en ms

| Escena | `main` original `d39dd87` | Fase 1 `070c0b9` | Fase 2 `b317ba3` | Fase 2 frente a `main` |
|---|---|---|---|---|
| Calle | 30,0 | 34,0 | 22,8 | −24 % |
| Puerto | 27,8 | 33,0 | 22,5 | −19 % |
| Aérea al atardecer | 26,4 | 30,0 | 19,0 | −28 % |
| Calle de noche | 28,4 | 30,2 | 19,6 | −31 % |
| Cartagena | 30,7 | 33,3 | 22,9 | −25 % |
| La Manga | 26,6 | 28,9 | 18,3 | −31 % |

**Por qué baja el tiempo:**
- Pase final fusionado: de 3 pases de unos 2,7 ms cada uno a 1 de unos 3,5 ms. No cambia la imagen: la diferencia media en una captura es de 0,25/255.
- Sombras en fotogramas alternos: el pase de sombras cuesta unos 4,2 ms y ahora se paga uno de cada dos fotogramas.
- Oclusión a 1/3 de resolución en lugar de 1/2.
- Teselas lejanas: de 91 a unas 25 llamadas de dibujo en el puerto.

**Costes que sí añade la fase 2:**
- Reflejo del agua: unos 1,4–2,3 ms de media.
- Barcos y aparejos.
- Asfalto detallado.

La fase 1 era más cara en GPU que `main`, entre un 6 y un 19 % según la escena. Esto no se vio en las medidas de la fase 1, que se hicieron con 6 s por vista y en otra sesión. La fase 2 lo compensa de sobra.

### fps a 1920 × 889 (media de 3 × 30 s; p95 y p99 del intervalo entre fotogramas en ms)

| Escena | `d39dd87` | `070c0b9` | `b317ba3` | `b317ba3` con su configuración por defecto (lienzo 1769 × 819) |
|---|---|---|---|---|
| Calle | 21,4 (59 / 78) | 25,0 (48 / 58) | 28,6 (48 / 61) | **33,9** (57 / 74) |
| Puerto | 25,2 (58 / 79) | 24,7 (55 / 91) | 28,9 (44 / 56) | **38,5** (31 / 33) |
| Aérea al atardecer | 27,3 (51 / 75) | 24,5 (66 / 90) | 30,2 (47 / 54) | **39,9** (35 / 38) |
| Calle de noche | 27,8 (45 / 61) | 25,7 (50 / 61) | 30,4 (49 / 65) | **39,7** (31 / 34) |
| Cartagena | 25,1 (50 / 62) | 23,9 (48 / 52) | 23,7 (52 / 57) | **34,2** (37 / 39) |
| La Manga | 29,9 (39 / 50) | 25,6 (44 / 49) | 38,3 (35 / 39) | **34,8** (37 / 40) |

La última columna es lo que verá un usuario con Iris Xe: «equilibrada» con su tope de 1,45 Mpx, que deja el lienzo a 1769 × 819. No es una comparación a igual resolución con las demás columnas; para eso está la tabla de tiempos de GPU.

**Objetivo de 30 fps estables en Iris Xe:**
- La media supera los 30 fps en las 6 escenas; ninguna tanda bajó de 32,7.
- El p99 queda por debajo de 41 ms en cinco escenas.
- La excepción es la calle con la cámara de conducción, que tiene tirones: p95 de 57 ms y mediana de 24 ms, con fotogramas que se alternan entre rápidos y lentos. Ahí el objetivo solo se cumple en media, no en estabilidad.

Otros datos de la sesión:
- **CPU:** el bucle de JavaScript tarda unos 9,3 ms por fotograma en el puerto (5,7 ms preparando el dibujo) y 9,7 ms en Cartagena. No es el cuello de botella.
- **Llamadas de dibujo:** suben de unas 170–270 en `main` a 230–490 en la fase 2, por el reflejo, los barcos y los aparejos.
- **Triángulos:** bajan, por ejemplo de 1,57 M a 1,02 M en la calle.

### Recorrido rápido y conducción

| Prueba | `d39dd87` | `070c0b9` | `b317ba3` (1920 × 889) |
|---|---|---|---|
| Vuelo a 30 m/s y 25 m de altura de Cabo de Palos hacia La Manga, 30 s, carga continua de trozos | 24,4 fps, p99 176 ms (pestaña nueva) | 24,9 fps, p99 158 ms | 37,7 fps, p99 103 ms |
| Acelerador a fondo 30 s desde la Gran Vía de La Manga | (otro punto de salida: 25,7 fps) | 24,6 fps | 37,8 fps |

**Incidencia en `d39dd87`:** tras las 6 escenas en la misma pestaña, el primer vuelo provocó una **pérdida del contexto WebGL**. El juego mostró su aviso de reinicio de la gráfica y Chrome bloqueó WebGL en ese dominio. No se reprodujo en una pestaña nueva, y no ocurrió con la fase 1 ni con la fase 2 con la misma secuencia. Es un único caso: no permite atribuir la causa.

**Limitación de la prueba de conducción:** el punto de salida apunta a una calle sin salida. El coche recorre 74–81 m a un máximo de 61–66 km/h y se detiene, así que mide sobre todo la carga de escena con el coche, no un recorrido largo.

## Pruebas de regresión

Ejecutadas en Chrome con la Iris Xe sobre `b317ba3`, salvo indicación. No hubo ningún error de consola ni rechazo de promesa en toda la sesión de medidas y pruebas.

| Prueba | Resultado |
|---|---|
| Cambio de coche: los 7 (calima, salitre, levante, calblanque, caldero, mistral, flamenco), acelerando 2,2 s cada uno | Todos arrancan y avanzan: 20–41 km/h, 6–13 m. |
| Mistral GT (glTF) | Modelo cargado con 20 nodos de rueda, frenos e interior (126,6 k triángulos). Conduce a 72 km/h. |
| Colisiones | En Cartagena, contra un obstáculo, el coche se para (1 km/h) y el daño sube de 0,06 a 0,09. En Cabo de Palos y La Manga el obstáculo más cercano era una farola fina que el coche esquivó: esos dos intentos no prueban nada. |
| GPS | Ruta de Cabo de Palos a Cartagena con 1.191 puntos; `routeOff()` es falso sobre la ruta. |
| Misiones | Hay 8 en el catálogo. La primera («Un asiático para el capitán») arranca con su etapa y una ruta de 108 puntos. |
| Tráfico | 50 coches; los 5 muestreados se mueven en 3 s. |
| Teletransportes y memoria | 9 saltos entre Cartagena, La Manga y Cabo de Palos: <ul><li>geometrías en GPU estables, entre 555 y 576;</li><li>texturas de 99 a 117;</li><li>heap de JS oscilando entre 530 y 794 MB (en Chrome normal no se puede forzar la recolección).</li></ul> En la fase 1 se midió sin fuga con `--expose-gc`, pero el heap es alto (ver limitaciones). |
| Modo foto | Entra y sale, oculta el HUD y no da errores. La descarga PNG se probó en el banco sin gráfica, para no descargar archivos en el equipo del usuario. |
| Pase final fusionado | Compila sin errores en «equilibrada» (sin bloom) y en «media» (con bloom) en el banco sin gráfica. La captura es igual a la anterior (diferencia media de 0,25/255 en «equilibrada»). |
| Muestreo del reflejo en 4 tomas (`d6fe8b0`) | Tiempo de GPU en el puerto: 22,6 ms a 1920 × 945, frente a 22,5 ms de `b317ba3` a 1920 × 889. Sin coste apreciable. |

**No probado:**
- Otras gráficas, incluida una dedicada.
- Móviles.
- Firefox y Safari.
- Los perfiles «baja», «media» y «alta» en la Iris Xe (solo se compilaron en el banco sin gráfica).
- Sesiones de más de 45 minutos.

Datos en bruto: [bench/irisxe_fase2.txt](bench/irisxe_fase2.txt).

## Capturas (Iris Xe, Chrome)

| | |
|---|---|
| ![Reflejo antes](img/f2_puerto_reflejo_antes.jpg) | ![Reflejo después](img/f2_puerto_reflejo_despues.jpg) |
| Dársena con el reflejo de una sola muestra: bordes en escalera. | Con cuatro muestras y rizo fino. |
| ![Faro al atardecer](img/f2_faro_atardecer.jpg) | ![Puerto de noche](img/f2_puerto_noche.jpg) |
| Faro propio sobre la colina; ya no aparece la explanada beige. | Puerto a las 22:30 con reflejos. |
| ![Fachadas de cerca](img/f2_fachadas_cerca.jpg) | ![Conducción en La Manga](img/f2_conduccion_lamanga.jpg) |
| Fachadas a 2 m: los balcones y las persianas siguen siendo pintura plana. | Conducción a 59 km/h con sombras en fotogramas alternos: la sombra del coche no se despega. |

## Evaluación artística (sobre las capturas reales)

La referencia pedida es un mundo abierto mediterráneo de acabado tipo GTA V. Estamos lejos.

**Qué ha mejorado de verdad:**
- El puerto tiene vida: barcos, amarras, boyas y aparejos.
- El agua refleja fachadas y palmeras.
- El faro es reconocible.
- El asfalto tiene textura de cerca.
- Ha desaparecido el defecto de la explanada beige, que afectaba a todo el mapa.

**Qué sigue delatando el juego:**
- **Fachadas cercanas planas** (bloque 2.3, sin hacer):
  - los balcones son franjas pintadas;
  - las persianas, rectángulos;
  - no hay vuelo de balcón, barandillas en relieve, desgaste ni bajantes.
  
  Es lo que más se nota a pie de calle.
- **Ventanas de noche:** rectángulos blancos saturados a media distancia.
- **Reflejo de noche:** algo de escalera en los bordes de alto contraste (edificio iluminado contra el cielo negro).
- **Colina del faro:** lisa y marrón, sin afloramientos rocosos ni matorral.
- **Aparcamiento:** una hilera uniforme de coches iguales.
- **Muelle del puerto:** parece el borde de una piscina; la albardilla y el muro son demasiado limpios.
- **Coches procedurales:** de pocos polígonos. Solo el Mistral GT tiene calidad de modelo profesional.

## Licencias y recursos

- **«Car Concept»**, de Eric Chadwick / Darmstadt Graphics Group: CC BY 4.0, de los modelos de ejemplo de Khronos, derivado de un modelo CC0 de «Unity Fan». Atribución en `ATTRIBUTION.md`. No se usa ningún recurso de GTA ni de otros juegos comerciales.
- Datos de OpenStreetMap (ODbL), como en la fase 1.
- `GLTFLoader` y el decodificador Meshopt vienen de three.js r170 (MIT).

## Mejoras descartadas o bloqueadas, con el motivo

- **Iglesia de Santa María del Mar:** bloqueada. No conseguí una referencia arquitectónica utilizable: las fuentes de texto solo dicen que es una iglesia moderna en el Paseo del Puerto, en el lado oeste de la dársena. Modelarla a ciegas daría un edificio inventado con nombre real.
- **Sombras a cada fotograma en «equilibrada»:** descartadas en ese perfil por su coste (unos 4,2 ms). Los demás perfiles no cambian.
- **Reflejo a más resolución en «equilibrada»:** no se ha probado. A 1/4 con cuatro muestras ya no se ve escalera de día; de noche queda algo en los bordes de alto contraste.
- **Bajar la calidad de los barcos:** se midió su coste, pero no se separó del de los coches aparcados (comparten el sombreador de la flota), así que no se tocó sin una medida limpia.

## Limitaciones pendientes

- Arquitectura mediterránea de cerca: balcones con vuelo, persianas, toldos en fachada, barandillas, aparatos de aire acondicionado en relieve y desgaste. Sin hacer.
- Iglesia: bloqueada. Formaciones rocosas de las calas: solo por sombreador, sin geometría. Pantalanes con tablazón detallada: sin hacer.
- Bordillos detallados, caminos de tierra con transición, vegetación baja y piedras sueltas: sin hacer.
- Mejora del modelo procedural de los coches: sin hacer. El glTF es una alternativa, no un sustituto.
- Revisión de la clasificación de la orilla fuera de Cabo de Palos y Cartagena: sin hacer.
- Tirones en la calle con la cámara de conducción (p95 de 57 ms con la configuración por defecto).
- Heap de JavaScript alto, de 0,5 a 0,8 GB, igual que en `main`.
- Solo se ha medido en una máquina.

## Recomendación sobre la publicación

**Argumentos a favor de publicar el estado actual como versión intermedia:**
- En la Iris Xe la fase 2 es entre un 19 y un 31 % más barata en GPU que el `main` original, y entre un 31 y un 37 % más que la fase 1 publicada, a igual resolución.
- Con su configuración por defecto supera los 30 fps de media en todas las escenas medidas.
- Añade contenido visible: puerto, faro, reflejos, Mistral GT y modo foto.
- No se ha detectado ninguna regresión funcional ni ningún error de consola.

**Argumentos en contra, o para esperar:**
- Solo se ha medido en un equipo.
- Los tirones de la calle no están resueltos.
- La fase 2 no está terminada: falta el bloque de arquitectura, que es el más visible a pie de calle.

**Mi recomendación:** la mejora de rendimiento justificaría publicarla como intermedia, pero **sin dar la fase 2 por cerrada**. Lo prudente es probarla antes en al menos otro equipo (gráfica dedicada o móvil). La decisión de fusionar y desplegar es tuya: no he fusionado ni desplegado nada.
