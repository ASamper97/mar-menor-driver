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

## Limitaciones pendientes (en `6f13785`)

- Arquitectura mediterránea de cerca: balcones con vuelo, persianas, toldos en fachada, barandillas, aparatos de aire acondicionado en relieve y desgaste. Sin hacer.
- Iglesia: bloqueada. Formaciones rocosas de las calas: solo por sombreador, sin geometría. Pantalanes con tablazón detallada: sin hacer.
- Bordillos detallados, caminos de tierra con transición, vegetación baja y piedras sueltas: sin hacer.
- Mejora del modelo procedural de los coches: sin hacer. El glTF es una alternativa, no un sustituto.
- Revisión de la clasificación de la orilla fuera de Cabo de Palos y Cartagena: sin hacer.
- Tirones en la calle con la cámara de conducción (p95 de 57 ms con la configuración por defecto).
- Heap de JavaScript alto, de 0,5 a 0,8 GB, igual que en `main`.
- Solo se ha medido en una máquina.

## Recomendación sobre la publicación (versión `6f13785`; superada por la sección «Fase 2: continuación y cierre»)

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

# Fase 2: continuación y cierre (08/12, tarde)

Punto de partida: `6f13785`. Candidato: `5b9af8e` (rama `remaster/cabo-de-palos`). Las medidas de rendimiento son de `733fa21`: el único commit posterior (`5b9af8e`) solo quita alguna mata del monte bajo en plazas urbanas sin cartografiar. **No se ha fusionado con `main` ni desplegado nada.** No se han empezado las fases 3 a 8.

Cómo leer los estados:
- **Implementación completada:** el código está hecho y subido.
- **Validado en el equipo disponible:** probado y medido en el portátil con Iris Xe (Chrome, Windows). Es el único equipo disponible.
- **Pendiente en otros dispositivos:** gráfica dedicada, móviles, otros navegadores. Nada de esta tanda se ha probado fuera de la Iris Xe, salvo la memoria, medida con SwiftShader.

| Bloque | Implementación | Validación en Iris Xe | Otros dispositivos |
|---|---|---|---|
| 1. Fachadas cercanas (2.3) | Completada para los elementos pedidos, salvo bajantes, cableado, rótulos reales y remates de cubierta inclinada | Capturas reales y coste de GPU medido | Pendiente |
| 2. Vehículos (2.2) | Completada para el coche del jugador. Tráfico y aparcados sin cambios | Probados los 7 coches, conduciendo y con choques | Pendiente |
| 3. Terreno y vegetación (2.5) | Parcial: monte bajo, piedras, borde del asfalto, arcén y aparcamientos de tierra hechos. Bordillos y caminos rurales sin cambios | Capturas y coste medido | Pendiente |
| 4. Puerto (2.4) | Parcial: pantalanes de tablas hechos. Barcos y muelle sin cambios | Capturas | Pendiente |
| 5. Tirones | Causas medidas y corregidas una a una | El objetivo de p95 ≈ 33 ms **no** se alcanza | Pendiente |
| 6. Memoria | Analizada; sin cambios de código | Sin fugas en ciclos de teletransporte (SwiftShader) | Pendiente en GPU real |
| 7. Rendimiento | Calidad adaptativa por radios | ≥ 30 fps de media en 5 de 6 escenas; Cartagena, 27,7 | Pendiente |
| 8. Validación | Comparativa de 4 versiones, capturas, regresiones y choques | Hecha | Pendiente |

## Cambios

| Bloque | Commits | Archivos | Cambio |
|---|---|---|---|
| Fachadas | `ff339f1`, `1e47758`, `a97a081`, `2201eb2`, `4e54141` | `src/facades.js` (nuevo), `src/materials.js`, `src/world.js`, `src/sky.js` | Kit modular de fachadas (ver abajo). |
| Vehículos | `01511fa` | `src/car.js` | Coches procedurales del jugador (ver abajo). |
| Terreno | `7ff02ee`, `733fa21`, `5b9af8e` | `src/scatter.js` (nuevo), `src/materials.js`, `src/world.js` | Monte bajo, borde del asfalto y aparcamientos de tierra. |
| Orillas | `d499204` | `tools/shores.py`, `data/shore.png`, `data/quays.json` | Revisión de la orilla en 15 localidades. |
| Puerto | `3b88c3f` | `src/world.js` | Pantalanes de tablas sobre pilotes. |
| Tirones | `496425b`, `17b2fd1`, `59281fb`, `9cea26c`, `6db045f`, `27b8aa1`, `42806aa`, `9bae36b`, `777641c`, `df38865` | `src/world.js`, `src/sidewalks.js`, `src/waterrefl.js` | Trabajo repartido entre fotogramas y en un hilo de trabajo (ver «Tirones»). |
| Rendimiento | `5894798`, `55c6af9` | `src/main.js`, `src/facades.js`, `src/scatter.js` | Radios por perfil y calidad adaptativa. |

### Kit de fachadas (`src/facades.js`)

**Piezas en relieve:**
- **Balcones:** losa, ménsulas, barandilla de barrotes y, a veces, toldo inclinado.
- **Ventanas:** recercado y alféizar de piedra; contraventanas de lamas o persianas.
- **Aire acondicionado:** aparatos sobre ménsula metálica.
- **Puertas de casa:** marco, escalón y hoja de madera.
- **Planta baja:** ventanas con reja; en los comercios, pilastras de azulejo o piedra e imposta.
- **Remates:** cornisas o aleros.
- **Bloques altos:** terrazas con antepecho de obra y pasamanos.

**Cómo funciona:**
- Las decisiones (qué hueco lleva balcón, color de la contraventana, si hay aire acondicionado…) salen de un *hash* entero idéntico en JavaScript y en GLSL. Así, las piezas 3D de cerca coinciden con las que el sombreador pinta más allá del radio del kit: no hay saltos al cambiar de una a otra.
- Las paredes medianeras (el 45 % de las aristas) se detectan con una rejilla de vecinos y no reciben piezas. Antes aparecían piezas flotando dentro de los edificios contiguos.

**Sombreador de fachadas:**
- Las ventanas solo aparecen donde caben en la pared.
- Puertas balconeras y profundidad de 16 cm por paralaje (el hueco se ve rehundido).
- Sombras de contacto bajo alféizares y losas.
- Zócalo de sillería, de azulejo o pintado.
- Enfoscado, desconchones y churretes calculados solo de cerca.

**Coste de dibujado:**
- Todo va en tres lotes instanciados globales, con celdas de 50 m: con sombra, sin sombra, y recortado (barandillas y rejas, los únicos con `discard`).
- Son 3 llamadas de dibujo más las de sombra, sea cual sea el número de piezas.
- Las piezas se recortan por distancia en el vértice. Se dibujan antes que las fachadas para aprovechar el test de profundidad temprano.
- La construcción va por partes (generador con pausas) para no causar tirones.

**Radios del kit por perfil:** baja, sin kit; equilibrada, 100 m (piezas pequeñas hasta 60 m); media, 200 m; alta, 260 m.

### Coches del jugador (`src/car.js`)

- **Ruedas:** llantas según el estilo del coche (deportiva, familiar o utilitaria), con tuercas, disco y pinza de freno. Neumático con dibujo.
- **Interior:** habitáculo visible (asientos, salpicadero, volante y consola) tras lunas tintadas transparentes.
- **Materiales:** pintura metalizada salvo en los colores lisos. Lentes de faros y pilotos brillantes.
- **Sombra de contacto:** bajo la carrocería y bajo cada rueda.
- **Mistral GT (glTF):** sin cambios. Su pinza procedural se oculta porque el modelo trae la suya.
- **Física:** no se ha tocado: suspensión, colisiones y abolladuras siguen igual.
- **Tráfico y aparcados:** usan el modelo ligero instanciado y no han cambiado. No se ha incorporado ningún glTF nuevo: no encontré modelos de turismos de licencia compatible con un coste razonable para decenas de coches simultáneos.

### Terreno, vegetación y orillas

- **Monte bajo mediterráneo (`src/scatter.js`):** cuatro lotes instanciados (matas, esparto, pitas y piedras).
  - La densidad depende del tipo de suelo de OSM, y en las laderas hay más piedra.
  - Evita el asfalto, las aceras, la arena, el agua y los edificios.
  - En los trozos urbanos solo aparece dentro de las zonas verdes cartografiadas.
  - Radio: 130 m en «equilibrada».
- **Borde del asfalto:** desconchado irregular con arcén de grava.
- **Aparcamientos de tierra:** se detectan por el color ocre de la ortofoto y se dejan de tierra.
- **Orillas:** el suelo industrial, militar o ferroviario ya no convierte en muelle la orilla del Mar Menor. Revisadas 15 localidades: 1.215 celdas pasan de muelle a arena (corregido sobre todo el tramo de Santiago de la Ribera).

### Puerto

- **Pantalanes:** los estrechos (anchura media < 5 m) son ahora pantalanes de tablas sobre pilotes. Tienen tablazón atravesada con juntas, vetas y tonos, canto de remate, y pilotes con franja mojada. El agua se ve por debajo.
- **Reflejo:** usa dos destinos alternos para no esperar a la GPU. El coste no ha subido.
- **Sin cambios:** posición y sombras de los barcos, y el muro del muelle.

## Capturas comparativas (Iris Xe, Chrome, 1536 × 770, misma cámara y misma hora)

**Calle de Cabo de Palos con la cámara de conducción en las cuatro versiones:** `main` original, fase 1, `6f13785` y candidato.

![Cuatro versiones](img/f2c_cmp_4versiones.jpg)

**`6f13785` frente al candidato.** El encuadre es casi idéntico. Los coches de tráfico cambian entre tomas.

| Vista | Comparación |
|---|---|
| Cámara de conducción | ![Calle, conducción](img/f2c_cmp_calle_conduccion.jpg) |
| Modo foto, a 1,6 m del suelo | ![Calle, modo foto](img/f2c_cmp_calle_foto.jpg) |
| Puerto, 12:00 | ![Puerto](img/f2c_cmp_puerto.jpg) |
| Calle de noche, 22:30 | ![Noche](img/f2c_cmp_noche.jpg) |

Capturas sueltas en `docs/img/f2c_*.jpg`.

## Rendimiento

**Condiciones de medida:**
- Portátil **cargando**, ventana de 1536 × 770 (1,18 Mpx, por debajo del tope de píxeles).
- Perfil «equilibrada», mismas cámaras.
- En batería los relojes de la GPU bajan a la mitad y las dos versiones caen a 21–27 fps. Por eso solo se comparan medidas tomadas en el mismo estado.

### Tiempo de GPU por fotograma

Mediana de 4 muestras de 80 fotogramas, sin tope de píxeles (pxBudget = 0), en ms.

| Escena | 6f13785 | Candidato | Diferencia |
|---|---|---|---|
| Calle del paseo | 15,16 | 17,95 | +18 % |
| Puerto | 16,14 | 17,63 | +9 % |
| Cartagena | 18,44 | 22,36 | +21 % |
| La Manga | 13,02 | 13,95 | +7 % |
| Aérea al atardecer | 13,22 | 14,54 | +10 % |
| Calle de noche | 13,63 | 15,19 | +11 % |

**Reparto del aumento:**
- El kit de fachadas cuesta 1,5–2,2 ms en la calle del paseo y unos 2 ms en Cartagena.
- El resto sale de los sombreadores de fachada y suelo, ya recortados en `4e54141` y `733fa21`.
- El monte bajo cuesta unos 0,2 ms.

**Qué se descartó:**
- La barandilla recortada de las terrazas de Cartagena costaba unos 4 ms; se sustituyó por un antepecho macizo.
- El `discard` en todas las piezas del kit costaba unos 2 ms; ahora solo lo usan barandillas y rejas.

### fps con la configuración por defecto

1 tanda de 20 s por escena.

| Escena | 6f13785: fps / p95 / p99 (ms) | Candidato: fps / p95 / p99 (ms) |
|---|---|---|
| Calle del paseo | 34,4 / 50,2 / 65,0 | 33,4 / 50,6 / 75,9 |
| Puerto | 34,4 / 77,1 / 84,9 | 32,3 / 65,1 / 88,8 |
| Cartagena | 29,8 / 82,0 / 89,3 | 27,7 / 80,8 / 90,5 |
| La Manga | 37,9 / 47,3 / 58,4 | 35,2 / 53,0 / 64,4 |
| Aérea al atardecer | 37,3 / 44,0 / 56,8 | 36,9 / 43,6 / 53,4 |
| Calle de noche | 35,2 / 58,9 / 72,1 | 36,7 / 46,7 / 60,3 |

**Valoración:**
- El objetivo de **30 fps de media** se cumple en 5 de 6 escenas. **Cartagena se queda en 27,7 fps**, pero `6f13785` tampoco llegaba (29,8).
- Con una sola tanda por escena, las diferencias de 1–3 fps están dentro del ruido entre tandas visto en sesiones anteriores.
- Con GPU de 14–22 ms por fotograma, la tarjeta no es el límite de la media. Lo es el tiempo de CPU y la cadencia de presentación del navegador.
- **Calidad adaptativa** (`55c6af9`): si la resolución dinámica ya está en su suelo (0,8) y el juego baja de 28 fps, el kit y el monte bajo acortan su alcance en pasos de 15 m, hasta la mitad. Lo recuperan por encima de 36 fps.

## Tirones (p95)

Se midió cada fotograma con un perfilador por subsistema (CPU) y consultas de tiempo de GPU. Cuando el navegador limitaba `requestAnimationFrame` se forzaron los fotogramas a mano.

| Causa encontrada | Pico medido | Corrección | Commit |
|---|---|---|---|
| Malla de edificios de un trozo, hecha de golpe | 70 ms | Por partes, ≤ 3 ms por fotograma | `496425b` |
| Pintado del terreno al cambiar de nivel de detalle | 50 ms | Por partes, conservando el terreno visible | `17b2fd1`, `9cea26c` |
| Malla del terreno | 19 ms | Por partes | `17b2fd1` |
| Trozos lejanos: filtro de lienzo y lectura de la máscara (`getImageData` sobre lienzo de GPU) | 13–46 ms | Sin filtro ni lectura en nivel 2; máscara en lienzo de CPU | `6db045f`, `27b8aa1` |
| Filtro de color de la ortofoto | Variable | Una vez por hoja, en un hilo de trabajo (OffscreenCanvas) | `42806aa` |
| Aceras | 61 ms | Por partes | `9bae36b` |
| Marcas viales | 25 ms | Por partes | `59281fb`, `9bae36b` |
| Lectura de la ortofoto para los aparcamientos de tierra | 68 ms | Copia pequeña preparada en el hilo de trabajo | `777641c` |
| Construcción del kit de fachadas | Hasta 205 ms | Generador con pausas y empaquetado incremental | `ff339f1` |
| Reflejo esperando a la GPU | 5–8 ms de CPU | Dos destinos alternos (sin cambio medible) | `df38865` |

**Lo que queda:**
- Picos de 50–70 ms en `World.update` en algunos puntos concretos.
- Fotogramas de 96–176 ms con tiempos pequeños en todos los subsistemas. Coinciden con pausas del recolector de basura (ver «Memoria»).
- **El p95 sigue en 47–81 ms. El objetivo de ≈ 33 ms no se alcanza.**
- La siguiente palanca es estructural: pasar los datos estáticos del mapa (más de un millón de arrays JS pequeños) a arrays tipados, para abaratar el marcado del recolector. No se ha hecho en esta fase porque toca el formato de datos de todo el mapa.

## Memoria

**Montaje:**
- SwiftShader, Chrome con `--expose-gc` y `gc()` antes de cada lectura.
- Dos ciclos de teletransportes: Cabo, Cartagena y La Manga.

**Lecturas:**

| Momento | Heap de JS |
|---|---|
| Menú | 337 MB |
| Cabo de Palos (ciclo 1 / ciclo 2) | 352 / 359 MB |
| Cartagena (ciclo 1 / ciclo 2) | 481 / 481 MB |
| La Manga (ciclo 1 / ciclo 2) | 351 / 351 MB |

- Recursos de GPU: entre 197 y 242 geometrías y entre 67 y 87 texturas.
- **No hay crecimiento entre ciclos.** Al descargar los trozos se liberan.

**Qué ocupa la memoria** (instantánea del heap tras los ciclos, 356 MB):

| Contenido | Tamaño |
|---|---|
| Datos de arrays tipados (malla, rejillas, terreno) | 163 MB |
| 1,1 millones de arrays JS (polígonos y vías del mapa) | 103 MB |
| 450.000 objetos | 20 MB |
| Cabeceras de 290.000 Float32Array | 17 MB |

**Clasificación:**
- **Memoria temporal:** muy probablemente es la diferencia entre los 350–480 MB tras `gc()` y los picos de 0,5–0,8 GB vistos jugando sin forzarlo. Es basura de la construcción de trozos que el recolector acaba recogiendo, porque tras `gc()` desaparece.
- **Cachés justificadas:** la ortofoto y las texturas de los trozos.
- **Objetos retenidos:** los datos estáticos del mapa, unos 300 MB.
- **Fugas:** ninguna detectada. La estabilidad de geometrías y texturas no se ha tomado como prueba: la prueba es el heap tras `gc()`.

**Pendiente:** repetir con GPU real y sesiones de más de 30 minutos.

## Pruebas de regresión

Hechas en Chrome con la Iris Xe.

**Conducción y sistemas, en `733fa21`:** 0 errores de consola.
- Los 7 coches conducen.
- El Mistral GT carga con sus 20 nodos de rueda.
- GPS: 1.191 puntos.
- Misiones: las 8 están disponibles; la primera arranca con una ruta de 108 puntos.
- Tráfico: 55 coches, y los 5 de muestra se mueven.
- El modo foto oculta el HUD y vuelve al juego.

**Choques reales contra una fachada, en `5b9af8e`:**
- Montaje: el coche se coloca a 7 m de la fachada, de frente, con un recorrido libre comprobado. Acelerador a fondo durante 3,5 s.
- En todos los casos el coche se detiene a unos 2,0 m de su centro, con el paragolpes contra el muro, y el daño sube unas 0,05.
- La prueba de Cartagena, que en la tanda anterior no produjo impacto (el coche no se movía), ahora sí lo produce.

| Lugar | Velocidad | Parada | Daño |
|---|---|---|---|
| Cartagena | 22 km/h | 2,03 m | +0,06 |
| Cartagena (otra fachada) | 22 km/h | 2,03 m | +0,05 |
| Cabo de Palos | 17 km/h | 2,02 m | +0,05 |
| La Manga | 20 km/h | 2,02 m | +0,05 |

**No probado:**
- Otros equipos y navegadores.
- Los perfiles «media» y «alta» con medida formal.
- Tráfico y peatones durante una sesión larga.

## Licencias

- No se ha añadido ningún recurso externo en esta tanda: todo es procedural.
- Se mantienen el «Car Concept» (CC BY 4.0, atribuido en `ATTRIBUTION.md`) y los datos de OpenStreetMap (ODbL).
- Ningún recurso procede de GTA ni de otros juegos comerciales.

## Evaluación artística crítica

Evaluada sobre las capturas de arriba.

**Mejoras reales:**
- **Puertas y ventanas:** a pie de calle, las puertas tienen marco y hoja de color (verde, azul…), y las ventanas tienen recercado, alféizar y hueco rehundido. En `6f13785` eran rectángulos oscuros o marrones planos, a veces de tamaño absurdo (la gran ventana negra en la planta baja del edificio de la derecha).
- **Calle:** hay balcones con barandilla, contraventanas de colores y algún aparato de aire acondicionado. La calle gana la escala y la textura de un pueblo costero.
- **Puerto:** el frente de casas pasa de huecos grises a puertas de colores enmarcadas.
- **Noche:** los huecos ya no son manchas blancas saturadas.
- **Coche del jugador:** se ve el interior y las llantas tienen detalle.

**Lo que sigue delatando el juego:**
- **Volumetría:** los edificios siguen siendo prismas de aristas limpias.
  - Faltan bajantes, cableado, rótulos reales y remates de cubierta inclinada.
  - Las paredes son planos grandes y uniformes entre hueco y hueco.
  - Más allá de 100 m, las piezas vuelven a ser pintura (aunque coherente con la de cerca).
- **Tráfico y aparcados:** son coches de pocos polígonos, mucho más simples que el del jugador. En la misma captura se nota la diferencia.
- **Muelle:** sigue pareciendo el borde de una piscina.
- **Calle:** le faltan elementos (contenedores, maceteros, señales de comercio).
- **Fidelidad local:** no se ha hecho una comparación sistemática con fotos de calles concretas de Cabo de Palos. El kit reproduce rasgos genéricos del pueblo (casas bajas encaladas o en colores pastel, carpintería de color y bloques de apartamentos con balcones), no fachadas reales.
- **Lejos de un acabado tipo GTA V:** aunque se haya quitado el aspecto de maqueta de cerca.

## Pendientes y bloqueos

- **Iglesia de Santa María del Mar:** **bloqueada**. Las fuentes consultadas se contradicen (iglesia moderna frente a barroca del siglo XIV) y no hay planos ni fotos utilizables. No se ha modelado para no inventar su arquitectura.
- **Tirones:** el p95 sigue por encima del objetivo. Requiere migrar los datos del mapa a arrays tipados.
- **Cartagena:** 27,7 fps de media en «equilibrada», por debajo de 30.
- **Coches de tráfico y aparcados:** sin mejorar.
- **Calle:** bordillos, caminos rurales con transición, bajantes, cableado y mobiliario urbano.
- **Puerto:** integración de los barcos con el agua (sombras y estela) y desgaste del muelle.
- **Validación:** otros equipos (gráfica dedicada, móviles), otros navegadores, perfiles «media» y «alta».

## Recomendación sobre el cierre de la fase 2

**No cerraría todavía la fase 2.** La implementación de las fachadas cercanas, que era la prioridad, está hecha y medida. Su coste en GPU (+7 % a +21 %) cabe en la Iris Xe sin bajar de los 30 fps salvo en Cartagena. Pero quedan requisitos esenciales del encargo sin cumplir:
1. El p95 de unos 33 ms.
2. Los 30 fps en Cartagena.
3. La calidad coherente de todos los coches.
4. La validación en otro dispositivo.

A esto se suma la iglesia, bloqueada.

**Propuesta para cerrarla:**
- Una tanda corta centrada en la conversión de los datos del mapa a arrays tipados, que ataca tirones y memoria a la vez.
- Una pasada a los coches de tráfico.
- La prueba en un segundo equipo.

La decisión de fusionar y desplegar sigue siendo tuya: no he fusionado ni desplegado nada.
