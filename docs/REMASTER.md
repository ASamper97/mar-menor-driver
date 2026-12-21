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

# Fase 2: consolidación final (08/12, tarde y noche)

Punto de partida: `04e2b4a`. Candidato: `efa6e70` en la rama `remaster/cabo-de-palos`.

**Sin publicar.** No se ha fusionado con `main` ni desplegado. Las fases 3 a 8 no se han empezado.

**Cómo leer los estados:**
- **Desarrollo finalizado:** código subido a la rama.
- **Validación técnica:** pruebas ejecutadas. Se indica en qué equipo se hicieron: el portátil con Iris Xe, o Chrome sin interfaz con SwiftShader en la nube.
- **Autorización para publicar:** solo la puede dar el responsable del proyecto. Exige además una prueba en un segundo equipo, que sigue pendiente.

**Limitación de esta sesión:** a partir de las 21:00 la pantalla del portátil se apagaba o bloqueaba. Chrome bajó a 1–3 fotogramas por segundo sin que la pestaña dejara de figurar como visible. Lo comprobé con una medición de `requestAnimationFrame` sin depurador: 51 fotogramas en 15 s, 11 en 10 s y 9 en 8 s.

Por eso los recorridos de Cabo de Palos y La Manga del candidato en el portátil **no son válidos**. Además, no se pudieron medir en el portátil:
- los tiempos de GPU por categoría;
- la comparativa de rendimiento de las cinco versiones.

Las comparativas visuales y las pruebas funcionales se hicieron en Chrome sin interfaz con SwiftShader. Es el juego real renderizado por software: idéntico para todas las versiones, pero no sirve para medir el rendimiento de la Iris Xe.

## 1. Datos del mapa

### Qué ocupa la memoria

Instantánea del heap en el menú, en `04e2b4a`: 338 MB tras `gc()`.

| Estructura | Tamaño | Observaciones |
|---|---|---|
| Edificios (179.604) | Unos 52 MB | Por cada uno: un `Float32Array` propio con su `ArrayBuffer`, un objeto, un array `bbox` y la altura como número en el heap. Solo unos 11 MB son coordenadas. |
| Copia en CPU de la textura de costa | 40 MB | Retenida por three.js tras subirla a la GPU. |
| `elev` (Int16) | 20 MB | Necesaria. |
| `sd`, `lagoon` y `shore` (Uint8) | 10 MB cada uno | Repetían la información de la copia de la textura de costa. |
| Arrays en bruto de `world.json` | Unos 22 MB | `buildings.p` (2,8 millones de números), calles, áreas, árboles… Seguían vivos después de decodificarlos, porque el ámbito de las funciones devueltas por `buildWorld` los retenía. |
| Mallas de los trozos cargados (copias en CPU de los atributos) | Unos 25 MB | Dinámico, según los trozos cargados. |

Las cadenas de texto ya iban en un diccionario compartido (`names`) y no pesaban.

### ¿Tienen relación con los tirones?

Lo comprobé antes de tocar nada, con dos pruebas:
1. **Prueba causal en el portátil.** Añadí un millón de objetos con la forma de los edificios, que subieron el heap a 976–1.139 MB, y repetí el recorrido de Cartagena:

   | Recorrido de Cartagena | fps | p95 | p99 | Fotogramas > 100 ms |
   |---|---|---|---|---|
   | Con el lastre | 31,3 | 49,9 ms | 100 ms | 18 |
   | Sin el lastre (dos tandas) | 25,4–28,7 | 50 ms | 116–133 ms | 20–26 |

   **Más datos estáticos no empeoran los tirones.**
2. **Traza de V8** (SwiftShader, recorrido de 45 s por Cartagena): el recolector ocupó unos 250 ms del hilo principal en total. La pausa más larga fue de 35 ms (recolección completa) y las menores no pasaron de 5,6 ms.

Conclusión: reducir los datos ahorra memoria, pero **no** resuelve los tirones. Los causaba otra cosa (punto 2).

### Alternativas evaluadas

| Alternativa | Decisión | Motivo |
|---|---|---|
| Arrays tipados para las coordenadas | **Hecho** | Un único `Float32Array` por categoría, con una vista (`subarray`) por entidad. |
| Costa en un solo búfer | **Hecho** | Un único búfer RGBA compartido con la textura de la GPU. |
| Liberar los arrays en bruto | **Hecho** | Ya estaban decodificados y no se usaban. |
| Formato binario | No hecho | Abarataría la descarga y el análisis inicial, pero apenas el heap en juego. Sin relación medida con los tirones. |
| Tablas de índices | No hecho | Ya existen: `buildingsBy`, `roadsBy`, rejilla de colisión. |
| Diccionarios compartidos | No hecho | Ya existen para los nombres. |
| Carga de datos por sectores | Propuesta para la fase 3 | Es la que más memoria ahorraría. Pero GPS, misiones, tráfico y minimapa usan la red de calles completa: obliga a reestructurar esos sistemas. |

### Resultado

Commit `380ffe3`. Heap tras `gc()` en SwiftShader:

| Momento | Antes | Después | Diferencia |
|---|---|---|---|
| Menú | 337 MB | 269 MB | −20 % |
| Cabo de Palos (ciclo 1 / ciclo 2) | 352 / 358 MB | 284 / 290 MB | |
| Cartagena (ciclo 1 / ciclo 2) | 479 / 480 MB | 412 / 412 MB | −14 % |
| La Manga (ciclo 1 / ciclo 2) | 350 / 350 MB | 282 / 282 MB | |

**Comprobaciones:**
- **Datos:** valores idénticos en 200.000 puntos aleatorios: altura, distancia a la costa, Mar Menor, tipo de orilla y suma ponderada de todas las coordenadas de edificios y calles.
- **Originales:** `data/*.json` y los scripts de `tools/` no cambian. La compactación se hace al cargar.
- **Sin servidor:** el juego sigue sin necesitar servidor propio.
- **Candidato `efa6e70`:** 275, 289/295, 400/401 y 288/288 MB. Sin crecimiento entre ciclos.

## 2. Estabilidad durante la conducción

### Método

**Recorridos reproducibles:**
- Un piloto automático sigue la ruta del GPS a 50 km/h durante 60 s, en Cartagena, Cabo de Palos y La Manga.
- Mide cada fotograma, las tareas largas (`PerformanceObserver`), las llamadas de dibujo y los triángulos.
- Además, el tiempo de cada tarea por partes del mundo, envuelta una a una.

**Perfilado opcional en el código** (`globalThis.__mmdProf`, desactivado por defecto): cronometra cada paso de los trabajos de terreno, edificios y aceras.

### Causas encontradas y corregidas

| Causa | Pico medido en el portátil | Corrección | Commit |
|---|---|---|---|
| Cierre de la malla de edificios de un trozo: conversión de arrays JS enormes a arrays tipados, inversión de normales, índice | 148–181 ms (cargando), 271 ms (batería) | Búferes tipados que crecen por duplicación y cierre repartido en cinco pasos. Geometría idéntica comprobada. | `5683377` |
| Cierre de las aceras | Hasta 40 ms | Búferes tipados sin índice y rejilla leída por bandas | `39f7abd` |
| Tráfico dibujado entero: sin descarte por vista y con el modelo completo, en la pasada principal y en la de sombras | Coste de GPU continuo | Descarte por vista a más de 28 m y modelo ligero a más de 60 m | `efa6e70` |

### Recorrido de Cartagena en el portátil, cargando

| Medida | `04e2b4a` / `380ffe3` | Candidato `efa6e70` |
|---|---|---|
| Tareas largas por minuto | 14–21 | **2** |
| Tiempo total en tareas largas | 1,6–2,2 s | **0,28 s** |
| Tarea larga más larga | 153–247 ms | 147 ms |
| Tiempo medio de `world.update` | 1,4–2,1 ms | 0,72 ms |
| p50 | 33,3 ms | 33,4 ms |
| p95 | 50 ms | 50,2 ms |
| p99 | 116–133 ms | 116,9 ms* |

\* El recorrido del candidato tuvo huecos de 400 ms que coinciden con el apagado de la pantalla.

**Dónde está el límite ahora:**
- El p95 de Cartagena sigue en unos 50 ms. Ya no se debe a tirones del mundo: el 5 % más lento son fotogramas que ocupan tres refrescos de pantalla (50 ms), porque la tarjeta va al límite en esa escena.
- En Cabo de Palos y La Manga, `04e2b4a` ya daba un p95 de 33,6 ms (36,3 y 31,4 fps).

**Medido después de las correcciones:**
- Paso más largo del mundo en Cartagena (en batería): 40 ms en las azoteas, frente a 270 ms antes.
- Los pasos de edificios no pasan de 24 ms.
- Peatones, tráfico y cielo suman menos de 2 ms de media.

**Sin cambios:** no hice falta pasar nada más a un Web Worker. El único caso que lo justificaba, el filtro de la ortofoto, ya se movió en la tanda anterior.

## 3. Cartagena

### Comparación con Cabo y La Manga

En el portátil, por fotograma: Cartagena dibuja 2,0–2,1 millones de triángulos; Cabo, 1,27–1,35 millones; La Manga, 1,16–1,18 millones. Las llamadas de dibujo son parecidas (unas 280).

### Reparto de triángulos por fotograma

SwiftShader, cámara fija; pasada principal y de sombras juntas.

| Categoría | Cartagena | Cabo de Palos |
|---|---|---|
| Edificios | ~430.000 | ~54.000 |
| Tráfico (antes de `efa6e70`) | ~220.000 | ~230.000 |
| Kit de fachadas | ~165.000 | ~67.000 |
| Árboles | ~145.000 | ~99.000 |
| Azoteas | ~118.000 | — |
| Aparcados | ~117.000 | — |
| Terreno lejano (incluido el reflejo) | — | ~228.000 |

**Primera optimización** (`efa6e70`): descarte por vista y modelo ligero para el tráfico. El tráfico de Cartagena pasa de ~220.000 a ~7.000 triángulos por fotograma. En la prueba se dibujan 16 coches con el modelo completo y 14 con el ligero, y se descartan 39 de 55.

**Resultado en el portátil:** 26,3 fps de media en el recorrido, en una tanda con interferencias de la pantalla. Con `04e2b4a` fueron 25,4–28,7 fps en tandas limpias. **No he podido verificar que se alcancen los 30 fps:** la medición fiable con la pantalla encendida queda pendiente.

**Siguiente palanca medida y no aplicada:** las mallas de edificios son de 500 m. En la pasada de sombras se dibuja el trozo entero aunque la sombra solo cubra 75 m. Partirlas en celdas más pequeñas (como el kit) reduciría ese coste. Es un cambio de estructura que queda propuesto.

## 4. Coches del tráfico y aparcados

Commits `53a8719` y `efa6e70`.

**Carrocerías:**
- Tres tipos nuevos: urbano pequeño (`mini`), familiar (`wagon`) y furgoneta pequeña (`combi`). Los perfiles de carrocería nuevos están en `carbody.js`.
- En total: utilitario, urbano, berlina, familiar, SUV, furgoneta pequeña y grande, autobús, moto y bici.
- El reparto en el tráfico y en los aparcados es nuevo.

**Ruedas:** neumático con perfil y llanta según el tipo: cinco radios, multirradio o de chapa con tapacubos, con el tambor oscuro detrás. Antes los aparcados tenían cilindros de 8 lados.

**Cristales:** casi espejo, con rugosidad 0,05.

**Sombras de contacto:** una malla instanciada para todo el tráfico y una por trozo para los aparcados.

**Luces:** pilotos de freno por coche en el tráfico, al frenar o parado. Los faros y pilotos nocturnos ya existían.

**Colores:** reparto parecido al parque español, donde dominan blancos, grises y negros.

**Coste:**

| Modelo | Antes | Ahora |
|---|---|---|
| Coche de tráfico, cerca | 1.784 triángulos | ~2.650 |
| Coche de tráfico a más de 60 m y aparcados | 896 triángulos | ~1.320 |

Con el descarte por vista, el tráfico dibuja ahora muchos menos triángulos que antes (punto 3).

**Física y comportamiento:** el tráfico, sus colisiones y la física no cambian. `collide.js` y `car.js` no se han tocado desde `5b9af8e`, cuyos choques reales se comprobaron en el portátil.

**Licencias:** sin recursos nuevos. Todo es geometría procedural.

**Comparativas:**

| Vista | Captura |
|---|---|
| Aparcados (SwiftShader) | ![Aparcados](img/f2z_aparcados_antes_despues.jpg) |
| Tráfico (SwiftShader) | ![Tráfico](img/f2z_trafico_antes_despues.jpg) |

## 5. Cierre artístico

- **Bloque 2.5:**
  - **Caminos de tierra y calles sin asfaltar** (`6ed1e85`): borde difuso hacia el terreno y rodadas de cerca. ![Camino](img/f2z_camino_antes_despues.jpg)
  - **Bordillos:** se mantienen los de las aceras: cara vertical con bloque de piedra y losa a 14 cm.
  - **Costas:** se mantiene la revisión de 15 localidades de `d499204`.
- **Iglesia de Santa María del Mar:** **trasladada a la fase 3.** Las referencias se contradicen:
  - [mymurcia.com](https://mymurcia.com/en/cartagena/info/3806-christian-cartagena/church-of-saint-mary-of-the-sea) la describe como barroca, empezada en el siglo XIV y terminada en 1751. Parece confundir el templo con otro.
  - [camposoltoday.com](https://camposoltoday.com/the-church-of-cabo-de-palos_26922-a.html) la presenta como una iglesia moderna en el Paseo del Puerto, al oeste del puerto deportivo, junto al centro de visitantes.
  - No hay planos ni fotografías con licencia que permitan modelarla sin inventar. Se resolverá con fotos propias o con licencia en la fase 3.
- **Sin sistemas gráficos nuevos:** todo lo añadido usa los materiales y lotes existentes.

## 6. Validación

### Capturas de las cinco versiones

**Condiciones:**
- Chrome sin interfaz con SwiftShader, 1600 × 900.
- Perfil «equilibrada» (o el equivalente que cada versión elige para SwiftShader).
- Misma cámara, misma hora, cielo despejado y coche Calima.

Las cinco versiones son el `main` original `d39dd87`, la fase 1 `070c0b9`, `6f13785`, `04e2b4a` y el candidato.

**Comparativas de las cinco versiones:**

| Tema | Captura |
|---|---|
| Calle con la cámara de conducción | ![](img/f2z_cmp5_calle.jpg) |
| Puerto de Cabo de Palos | ![](img/f2z_cmp5_puerto.jpg) |
| Faro | ![](img/f2z_cmp5_faro.jpg) |
| Coche del jugador | ![](img/f2z_cmp5_vehiculo.jpg) |
| Aparcados y tráfico | ![](img/f2z_cmp5_aparcados.jpg) |
| Cartagena | ![](img/f2z_cmp5_cartagena.jpg) |
| La Manga | ![](img/f2z_cmp5_lamanga.jpg) |
| Calle de noche | ![](img/f2z_cmp5_noche.jpg) |

**Capturas del candidato a tamaño completo** (para material promocional): `docs/img/f2z_{calle,puerto,faro,vehiculo,aparcados,cartagena,lamanga,noche}.jpg`.

### Pruebas de regresión del candidato `efa6e70`

Hechas en SwiftShader.

| Prueba | Resultado |
|---|---|
| Los 7 coches aceleran | Sí; el Mistral GT carga con 24 nodos de rueda y pinza |
| Choque contra una fachada en Cabo de Palos | Se para a 2,02 m del muro, daño +0,038 |
| Choque contra una fachada en La Manga | Se para a 2,09 m del muro, daño +0,033 |
| Choque contra una fachada en Cartagena | El coche se para en el bordillo de una acera de unos 2,4 m, sin daño (tres fachadas distintas). Con SwiftShader el juego va a 5–6 fps y la física avanza a pasos cortos: el coche no sube el bordillo. En el portátil, con la misma física, sí hubo impacto (2,03 m, +0,06 en `5b9af8e`). |
| GPS | Rutas de 39, 237 y 593 puntos en las tres localidades |
| Misiones | Las 8 arrancan con su objetivo |
| Tráfico | 55 coches; los 55 se mueven |
| Modo foto | Oculta el HUD y vuelve al juego |
| Teletransportes (2 ciclos) | Heap 303/412/299 → 306/412/299 MB; geometrías 535–577; texturas 84–88 |
| Errores de consola y pérdidas de contexto WebGL | 0 |
| Perfiles «baja», «equilibrada», «media» y «alta» | Cargan y dibujan Cartagena sin errores ni pérdidas de contexto |

**Error introducido y corregido:** `8d8e862` rompió las marcas viales: la tarea pasó a ser una función normal y perdió `this`. Lo detecté en el portátil a los pocos minutos y lo corregí en `3302c16`. Desde entonces cada cambio pasa una prueba de humo en las tres localidades antes de subirse.

## Estado de los bloques y recomendación

| Bloque | Desarrollo | Validación técnica | Pendiente |
|---|---|---|---|
| 2.1 Optimización y memoria | Finalizado | Memoria −68 MB tras `gc()`. Tareas largas en Cartagena 14–21 → 2 (Iris Xe). | p95 de Cartagena en 50 ms (limitado por la GPU). Segundo equipo. |
| 2.2 Vehículos | Finalizado | Capturas, triángulos y regresiones | Medir en la Iris Xe el coste de las sombras de contacto. Segundo equipo. |
| 2.3 Arquitectura | Finalizado, salvo la iglesia | Capturas de cinco versiones | Iglesia trasladada a la fase 3 |
| 2.4 Puerto | Finalizado en esta fase | Capturas | Integración de los barcos con el agua (fase 3) |
| 2.5 Terreno y vegetación | Finalizado | Capturas | — |
| 2.6 Agua, luz y reflejos | Sin cambios | Capturas de noche | — |
| 2.7 Cámara | Sin cambios | Modo foto | — |
| 2.8 Validación | Comparativas, regresiones y capturas hechas | Iris Xe: recorridos de Cartagena; resto en SwiftShader | Recorridos del candidato en Cabo y La Manga y 30 fps en Cartagena con la pantalla encendida. Segundo equipo. |

### Recomendación

**Considero la fase 2 técnicamente preparada para revisión, pero no para publicar.**

**Lo conseguido:**
- Los requisitos gráficos esenciales están implementados, salvo la iglesia, trasladada con motivo.
- Los coches del jugador y del tráfico tienen ya una calidad coherente.
- Los tirones del mundo están reducidos de forma verificable: de 14–21 a 2 tareas largas por minuto en Cartagena. La causa principal (270 ms) está identificada y corregida.
- La memoria baja un 14–20 %.
- No hay regresiones críticas en las pruebas ejecutadas, y todo lo usado tiene licencia compatible o es procedural.

**Lo que falta:**
1. Confirmar en la Iris Xe, con la pantalla encendida, si Cartagena llega a 30 fps tras el descarte del tráfico. Si no llega, la siguiente medida es partir las mallas de edificios para la pasada de sombras.
2. Repetir los recorridos de Cabo y La Manga con el candidato.
3. Probar en un segundo equipo.

La decisión de fusionar y desplegar sigue siendo tuya.

# Fase 2: cierre técnico y revisión artística (08/12, noche)

Referencia: `2183871`. **No se ha fusionado con `main` ni desplegado.** No se ha empezado la fase 3.

## Mediciones en la Iris Xe: pendientes por estado del equipo

Antes de cada tanda comprobé, **sin el depurador conectado**, a qué ritmo dibujaba Chrome. Resultados de esta sesión:

| Hora (aprox.) | Fotogramas por segundo | Estado |
|---|---|---|
| 23:30 | ~1 | Limitado |
| 23:45 | ~1,2 | Limitado |
| 00:10 | ~10 | Limitado |
| 00:25 | ~9 | Limitado |

El portátil estaba cargando y la pestaña figuraba como «visible», pero la pantalla estaba apagada, bloqueada u ocultada. Con el depurador conectado el ritmo sube de forma artificial (36 fps). Por eso esas medidas tampoco valen.

**No he tomado ninguna medición como válida en estas condiciones.**

Siguen pendientes en la Iris Xe, con la pantalla encendida y sin bloqueo:
- recorridos de Cartagena, Cabo de Palos y La Manga del candidato `2183871` (fps, p50, p95, p99, tareas largas);
- tiempo de GPU por categoría (ablaciones);
- memoria durante el juego;
- choques reales;
- estabilidad de WebGL.

El procedimiento está listo:
- **Ayudas en el navegador:** `localStorage.__h6` (piloto automático y perfil) y `work/h7.js` (GPU por categoría).
- **Comprobación previa de `requestAnimationFrame` sin depurador:** solo se acepta una tanda si da ≥ 25 fotogramas/s en reposo.

**Última medición válida en la Iris Xe:** candidato `efa6e70` en Cartagena, cargando. Tareas largas 2 por minuto (antes 14–21), 26,3 fps, p95 50 ms y p99 117 ms. Ese recorrido tuvo huecos de pantalla. Es la tanda de la sección anterior.

## Sombras en Cartagena: ¿partir los edificios?

Medido en SwiftShader con la cámara fija de Cartagena, contando triángulos por pasada:
- **Pasada de sombras:** unos 372.000 triángulos.

  | Categoría | Triángulos |
  |---|---|
  | Varios (incluye el coche del jugador) | ~136.000 |
  | Aparcados | ~78.000 |
  | Kit de fachadas | ~55.000 |
  | Edificios | ~50.000 (un trozo) |
  | Árboles | ~33.000 |
  | Peatones | ~10.000 |
  | Monte bajo | ~6.000 |
  | Tráfico | ~4.500 |

  El coche del jugador cuesta ~59.000 triángulos por pasada de sombras.
- **Edificios:** solo un trozo proyecta sombra y, de sus 49.676 triángulos, **solo 2.601 (5 %) caen dentro de la caja de la cámara de sombras**. Partir las mallas en bloques ahorraría unos 47.000 triángulos por pasada de sombras. Como las sombras se rehacen en fotogramas alternos, son ~24.000 por fotograma: **~1 % de los ~2 millones de triángulos de Cartagena**. Esos triángulos ya se recortan antes de rasterizar, así que el ahorro sería solo de vértices.
- **Decisión:** **no lo implemento.** La mejora estimada es pequeña y no verificable sin la Iris Xe, y exige reestructurar el kit y las colisiones por trozo, que el encargo pide evitar.

  Si la medición de GPU en la Iris Xe lo justifica, hay medidas más baratas con un efecto parecido o mayor:
  1. Un coche-sombra simplificado para el jugador (−57.000 triángulos por pasada).
  2. Aparcados sin sombra a más de 30 m.

## Revisión artística

Está en `docs/ART_DIRECTION.md`. Incluye:
- el diagnóstico de los diez problemas, con su causa en el código y su origen (modelo, materiales, texturas, iluminación o posprocesado), con capturas de prueba en `img/ad_causas.jpg` e `img/ad_diag_luz_*.jpg`;
- los estándares mínimos de calidad;
- la estrategia híbrida y el inventario de recursos CC0/CC BY verificados (Poly Haven, ambientCG, Sketchfab CC BY y Khronos);
- la propuesta técnica para los vehículos glTF y los materiales PBR.

**Hallazgos principales:**
- **Asfalto:** es la ortofoto a ~0,78 m/px sin normales ni rugosidad.
- **Coches:** carrocería extruida de 9 puntos por media sección.
- **Sombras:** azuladas, porque el ambiente (0,27) es muy bajo frente al sol (4,4) y no hay rebote cálido.
- **Reflejos:** salen de un degradado de cielo sin escena.
- **Patrones de fachada:** sin antialias.

**No se ha implementado ningún cambio artístico en esta tanda.** Las propuestas son para la fase 3 y esperan tu aprobación.

## Recomendación

- **Desarrollo de la fase 2:** finalizado.
- **Validación técnica:** completa en SwiftShader (regresiones, memoria, capturas). En la Iris Xe, parcial: faltan los recorridos válidos del candidato.
- **Publicación:** **no recomendada todavía.** Antes hace falta:
  1. medir en la Iris Xe con la pantalla encendida;
  2. probar en un segundo equipo.
- **Calidad gráfica:** el juego **no** alcanza una calidad equivalente a GTA V. La fase 3 debe empezar por la base de materiales e iluminación (PBR repetibles en suelo y fachadas, entorno HDRI, rebote ambiental), que es lo que más cambia la imagen. Los modelos profesionales de vehículos van después.

# Fase 3: transformación visual (09/12)

Rama `remaster/cabo-de-palos`, de `b185711` a `0935566`. Referencia estable de la fase 2: `245e8d1`. Nada fusionado con `main` ni desplegado.

## Cambios

| Bloque | Commit | Qué cambia |
|---|---|---|
| 3.2 Luz | `b185711` | HDRI CC0 (Blue Lagoon) alineado con el sol y mezclado en el entorno PMREM según la hora; el ambiente sale del entorno (hasta 0,8 de día) y la hemisférica baja a 0,1; mapeo de tono neutro (`NeutralToneMapping`); gradación con saturación y contraste 1,04 y viñeta 0,28; sin el tinte frío de las sombras. No se usa el multiplicador ×2,4. Noche, ocaso y tiempo siguen con el ciclo. |
| 3.3 PBR | `f8dddcd` | 12 materiales CC0 en dos `Texture2DArray` (1024 px ×4 y 512 px ×8), color con AO y normal+rugosidad. Asfalto con antirrepetición de dos muestras, aceras, bordillo, tierra, arena, roca, muelle, revoco, teja, azotea y zócalo. Detalle hasta 45–110 m; la ortofoto queda como color de gran escala. Antialias (`fwidth`) en persianas, escaparates, celosías, barandillas y toldos. |
| 3.3 Pantalanes | `3ae29c7` | Corregido un fallo previo: las coordenadas absolutas de la tablazón caían por debajo de −40 y el tablero entero se pintaba con el color liso del canto. Tablazón con «Weathered Planks» y tono curtido; los balnearios anchos del Mar Menor también son de tablas. |
| 3.3 Ajustes | `20afac8` | Bordillo sin rayas (la cara vertical se trataba como losa); revoco más contenido; las matrices liberan su copia en JavaScript tras subirse (heap −73 MB). |
| 3.5 Mobiliario | `64b73f7` | Mesa y silla de terraza y banco de listones de Poly Haven (CC0): un atlas y un material, LOD0 completo en 24 m alrededor de la cámara y LOD1 simplificado en los trozos (deja de dibujarse a 230 m). Respaldo procedural si falla la carga. |
| 3.1 / 3.6 | `d81ea89` | 49 referencias de Commons; roca del cabo de gris volcánico a ocre con líquenes. |
| 3.3 Corrección | `0935566` | En la Iris Xe (servida desde githack) el lienzo quedaba contaminado por origen cruzado y **el PBR no se cargaba**: se piden las imágenes con `crossOrigin`. Inventario (`docs/ASSETS.md`) y atribuciones. |

## Capturas (SwiftShader, mismas cámaras y hora; de izquierda a derecha: `main` 070c0b9, fase 2 245e8d1, candidato)

![calle](img/f3_cmp_calle.jpg)
![puerto](img/f3_cmp_puerto.jpg)
![faro](img/f3_cmp_faro.jpg)
![vehículo](img/f3_cmp_vehiculo.jpg)
![noche](img/f3_cmp_noche.jpg)
![pantalán](img/f3_cmp_pantalan.jpg)
![rocas](img/f3_cmp_rocas.jpg)

Cerca: ![terraza](img/f3_terraza.jpg) ![pantalán antes y después](img/f3_pantalan_antes_despues.jpg) ![PBR en la calle](img/f3_pbr_calle_antes_despues.jpg)

## Mediciones

**Iris Xe (Chrome, 1536×770, DPR 1,25, «equilibrada», cargando).** Durante la sesión la pantalla se apagó varias veces: la tasa de `requestAnimationFrame` pasó de 40–46 Hz a 0. Por eso:
- **Válido:** recorrido de Cabo de Palos de la fase 2 (`245e8d1`) con la pantalla encendida antes y después: 30,1 fps, p50 33,1 ms, p95 33,5 ms, p99 50 ms, 287 llamadas, 1.244k triángulos, heap 354–378 MB.
- **No válidos** (descartados): Cartagena de la fase 2; Cabo y Cartagena del candidato con PBR; el recorrido de `d81ea89` (34,8 fps en Cabo) no cuenta porque en esa versión el PBR no se llegaba a cargar.
- **Coste de GPU con fotogramas forzados** (consultas de tiempo alrededor de todo el fotograma; mediana de 4 tandas de 80). Las dos versiones se midieron igual y seguidas, pero la pantalla se apagó en mitad de ambas pruebas, así que la frecuencia de la GPU pudo cambiar: sirve como comparación relativa, **no como resultado absoluto**.

| Escena | Fase 2 (`245e8d1`) | Candidato (`0935566`) |
|---|---|---|
| Cabo de Palos | 13,1 / 13,5 / 12,9 / 13,1 ms | 15,8 / 15,6 / 15,5 / 15,5 ms (**+2,4 ms, +18 %**) |
| Cartagena | 18,4 / 20,8 / 18,9 / 21,9 ms | 20,5 / 20,1 / 19,9 / 19,5 ms (dentro del ruido) |

**Los 30 fps del candidato en la Iris Xe no se han podido medir** con la pantalla encendida; el coste de GPU sugiere margen (15,5 ms frente a 33 ms), pero no lo demuestra porque la CPU y los tirones también cuentan.

**SwiftShader (función y memoria):**
- Cabo de Palos, mismo encuadre: llamadas 151/163 (alternas) en fase 2 y candidato; triángulos 813k/977k → 837k/1.060k (+83k del mobiliario: 191 piezas).
- Heap: 342 MB (fase 2) → 352,9 MB (candidato). Memoria de GPU calculada: +64 MB de PBR, +16,8 MB del kit, ~4 MB del HDRI.
- Regresiones del candidato: 8/8 misiones, choques que se detienen en Cabo (2,02 m), La Manga (2,71 m) y Cartagena (5,31 m, el bordillo; igual que en la fase 2), GPS, foto, teletransportes sin crecimiento de memoria, 0 pérdidas de contexto y 0 errores. Los cuatro perfiles de calidad arrancan sin errores.

## Evaluación crítica

- **Mejora evidente:** suelo, aceras, fachadas, pantalanes y terrazas tienen ahora grano, relieve y escala reales; el cielo y el ambiente son más naturales y se corrige el gris lavado de `main`.
- **No es «calidad GTA»** ni se afirma. Siguen siendo procedurales y simples: coches de tráfico, palmeras, personas de playa, toldos, barcos y la mayoría de los volúmenes de edificio.
- **Revoco:** con texturas fotográficas hay riesgo de aspecto «corcho» o «mármol». Se ha rebajado dos veces el contraste, pero el revoco envejecido sigue viéndose manchado en algunas fachadas.
- **La noche** apenas cambia y las farolas iluminan algo menos que en la fase 2 (tono neutro).
- **Arena:** algunas playas se leen como empedrado gris.
- **Coste:** +2,4 ms de GPU en Cabo (comparación relativa). Sin compresión KTX2 todavía: 64 MB de GPU en texturas PBR.

## Pendiente y recomendaciones

1. Repetir los recorridos de Cabo, Cartagena y La Manga en la Iris Xe con la pantalla encendida (fase 2 y candidato, por separado). El procedimiento está en `docs/bench`.
2. Vehículos glTF (3.4): requiere iniciar sesión en Sketchfab para descargar los candidatos CC BY ya verificados.
3. Palmeras y vegetación propias; boyas, salvavidas y farolas del puerto; fachada de la iglesia (falta una foto libre).
4. KTX2/Basis para bajar la memoria de GPU de las texturas a la cuarta parte.
5. Tras aprobar el piloto: 3.7 Cartagena y 3.8 resto del mapa.

# Fase 3: finalización del piloto de Cabo de Palos (09/12, tarde)

Rama `remaster/cabo-de-palos`, de `fdea6f2` a `f853ab6`. Referencia estable de la fase 2: `245e8d1`. Nada fusionado con `main` ni desplegado. Sin gastos. Los bloques 3.7 y 3.8 y las fases 4 a 8 no se han empezado.

## Cambios

| Tema | Commit | Qué cambia |
|---|---|---|
| Vehículos del jugador | `dc0fb51`, `55744a8`, `c8c4cdd` | Los seis coches del garaje pasan a modelos glTF de un mismo autor (Daniel Zhabotinsky, CC BY 4.0): Calima (Milano '95), Salitre (Kiri '94), Levante (Libeccio V6 '91), Calblanque (Urban '10), Caldero (furgoneta de reparto) y Flamenco (Lolita '91). Se mantienen la física, la suspensión, las colisiones, los daños, los mandos y las características de cada coche; solo cambia la carrocería visible. Matrículas españolas, metalizado contenido, ruedas separadas y adhesivos retirados (`tools/buildcar.mjs`). |
| Tráfico y aparcados | `c8c4cdd` | Nueve modelos del mismo autor, simplificados a 5.000 triángulos con el color horneado en los vértices (`tools/buildfleet.mjs`, 382 KB): instanciados a menos de 60 m (tráfico) y 45 m (aparcados); de lejos sigue el modelo procedural ligero. |
| Materiales | `0f208fd` | Fachadas en tres estados (nueva, antigua y deteriorada); el revoco envejecido deja de verse manchado; los desconchones solo en zócalo y bajo cornisa de las deterioradas. Arena a escala real (`coast_sand_05` mide 25 m); los cantos solo en una franja de ~10 m de la orilla; la roca no invade la playa; borde del asfalto irregular. |
| Noche | `7d72041` | El coche glTF vuelve a encender sus faros (el foco quedaba oculto al montar el modelo); pilotos ×2,6; charcos de luz de farola en el suelo de 1,5 a 2,6 y en las fachadas de 0,55 a 0,95, hasta 10 m de altura; ambiente nocturno 0,3 → 0,4. |
| Memoria de texturas | `e6f80cd` | PBR en KTX2 (UASTC + Zstandard): **16 MB medidos** frente a 64 MB. Comprobado en la Iris Xe: se transcodifica a BC7 (formato 36492). Los JPG quedan como reserva. |
| Vegetación | `d248b16` | Palmera canaria, datilera y washingtonia, pino piñonero, chumbera y palmito (PlantCatalog y rhcreations, CC BY 4.0) como detalle cercano instanciado a 50–80 m; estípites adultos generados; matas de lentisco con lóbulos suavizados y tono variable. |
| Barcos y agua | `ab1440e` | Velero, lancha y llaüt detallados en los trozos cercanos (casco liso, franjas, regala, cabinas con ventanas, candeleros, aparejo, bimini, radar, red, neumáticos). Agua: rizado sin cuadrícula y espuma por series de olas, sin rompiente en las dársenas. |
| Arquitectura | `f853ab6` | Puertas de cuarterones de dos hojas, de una hoja con montante y reja, o de tablas; la misma elección en el kit 3D cercano y en el sombreador lejano. Carpintería de ventanas: marco y montante central de dos hojas en aluminio, madera o lacado. |

## Por qué la estimación de 12–16 MB se convirtió en 64 MB

La estimación de `ART_DIRECTION.md` suponía texturas comprimidas en GPU (BC7 o ASTC, 1 byte por píxel). La implementación de `f8dddcd` subió JPG descomprimidos a RGBA8 (4 bytes por píxel) con mipmaps (+33 %): 4 capas de 1024² y 8 de 512², color y normal. Son 64 MB. Con KTX2 transcodificado a BC7 se vuelve a 1 byte por píxel: **16 MB medidos**. Lo demás quedó evaluado y descartado por ahora:
- **Empaquetado de canales:** ya se hace (normal XY + rugosidad en una textura; AO multiplicado en el color).
- **Atlas:** las matrices de texturas ya hacen de atlas sin problemas de sangrado.
- **Resolución por perfil:** «baja» usa 512 en todo (8 MB medidos en la Iris Xe).
- **Carga progresiva:** no compensa con 16 MB.
No se ha bajado la resolución de ninguna textura.

## Capturas (SwiftShader, mismas cámaras y hora)

Fase 2 (`245e8d1`) a la izquierda y candidato (`f853ab6`) a la derecha:

![puerto](img/f3b_cmp_puerto.jpg)
![faro](img/f3b_cmp_faro.jpg)
![atardecer](img/f3b_cmp_atardecer.jpg)
![noche](img/f3b_cmp_noche.jpg)
![noche en el puerto](img/f3b_cmp_nochepuerto.jpg)

Candidato:

![calle](img/f3b_calle.jpg) ![coche](img/f3b_vehiculo.jpg) ![coche de cerca](img/f3b_coche.jpg) ![aparcados](img/f3b_aparcados.jpg)
![barcos](img/f3b_barcos.jpg) ![velero](img/f3b_barcos2.jpg) ![llaüt](img/f3b_llaut.jpg) ![orilla](img/f3b_rocas.jpg) ![coche de noche](img/f3b_cochenoche.jpg)

Recorrido representativo del puerto al faro (`13700,8110` → `14440,7850`, 905 m por la red viaria del juego) con la cámara de conducción habitual, a las 11:00, en seis puntos (60, 220, 400, 580, 760 y 880 m):

![recorrido del puerto al faro](img/f3b_ruta_puerto_faro.jpg)

Grabación corta: 22,5 s a 12 fotogramas por segundo y 960×540. Son 270 fotogramas reales renderizados por el juego en SwiftShader, con la cámara de conducción y el coche avanzando 1,2 m por fotograma (unos 52 km/h). Cubre los primeros 400 m del recorrido. Se entregó aparte y no está en el repositorio, por su tamaño (4,8 MB). SwiftShader no renderiza a tiempo real, así que no se pudo grabar en directo.

Todas son capturas reales del juego (Chrome sin interfaz con SwiftShader); ninguna imagen es generada.

## Mediciones

**SwiftShader, Cabo de Palos, mismo encuadre (función y memoria, no rendimiento):**

| | Fase 2 `245e8d1` | `c8c4cdd` (coches) | Candidato `f853ab6` |
|---|---|---|---|
| Llamadas de dibujo (fotogramas alternos) | 151 / 163 | 166 / 195 | 182 / 213 |
| Triángulos | 813k / 977k | 847k / 1.079k | 871k / 1.152k |
| Heap tras recolectar basura | 289 MB | 302 MB | 306 MB |
| Texturas / geometrías vivas | 69 / 164 | 87 / 189 | 90 / 196 |

**Regresiones del candidato (SwiftShader):** 8/8 misiones; choques que se detienen en Cabo (2,99 m), Cartagena (5,62 m, el bordillo) y La Manga (3,47 m); GPS; modo foto; seis teletransportes sin crecimiento de memoria; 0 pérdidas de contexto; 0 errores. Los cuatro perfiles de calidad arrancan sin errores.

**Iris Xe: pendiente, sin resultados válidos.** La pestaña del juego pasó a segundo plano a los pocos segundos de cada intento. Chrome la congelaba o la descartaba, y al volver la recargaba. Un recorrido se descartó por ocultación: 1,2 fps, 16 huecos de más de 1 s y la pestaña oculta. En otro momento hubo una pérdida de contexto WebGL de causa desconocida. El juego bajó solo la calidad a «baja». Por eso esta tanda **no aporta fps, p95, p99 ni tiempo de GPU válidos de la Iris Xe**, ni de la fase 2 ni del candidato. No se presentan estimaciones como medidas.
- Sí se comprobó en la Iris Xe que KTX2 se carga y se transcodifica a BC7.
- Procedimiento preparado: recorrido de 40 s con piloto automático a 50 km/h; resolución dinámica bloqueada; tiempo de GPU con consultas de temporizador; registro de visibilidad, huecos de más de 1 s y pérdidas de contexto. Los resultados se guardan en `localStorage` del origen de githack. Una ejecución solo vale si la pestaña está visible todo el tiempo y no hay huecos de más de 1 s. No se exige un mínimo de fps.

## Evaluación crítica

- **Mejora clara:** los coches del jugador y de la calle dejan de ser cajas procedurales; las palmeras cercanas, el puerto y las puertas tienen ahora forma y detalle creíbles; el agua del puerto pierde la cuadrícula; las playas ya no parecen empedrado gris.
- **No es «calidad GTA»** ni se afirma.
- **Saltos de detalle:** las palmeras y los coches cambian de modelo a 45–80 m; desde la cámara de conducción se ve en algunos encuadres (palmeras procedurales de fondo).
- **Pendientes visibles:** la furgoneta Caldero no lleva matrícula; los faros escamoteables del Flamenco se ven levantados; los barcos lejanos y la vegetación lejana siguen siendo sencillos.
- **Coste:** en el encuadre de Cabo, frente a `c8c4cdd`, +3–7 % de triángulos, +16–18 llamadas y +4 MB de heap. Frente a la fase 2, +7–18 % de triángulos, +31–50 llamadas y +17 MB de heap. Sin medida válida en la Iris Xe.

## Pendiente

1. Repetir en la Iris Xe, con la pestaña delante, el portátil enchufado y la pantalla encendida, los recorridos de Cabo, Cartagena y La Manga de la fase 2 y del candidato, por separado.
2. Revisar el piloto: si se aprueba, 3.7 (Cartagena) y 3.8 (resto del mapa).
3. Iglesia de Santa María del Mar: sigue sin modelar. Una búsqueda adicional el 09/12 no encontró ninguna foto libre del exterior ni planos. Una ficha turística la describe como barroca del siglo XIV, lo que contradice a las demás fuentes, que hablan de una iglesia moderna en el Paseo del Puerto. No se inventa su arquitectura.

# Fase 3: correcciones del piloto y extensión al territorio (09/12, noche)

Rama `remaster/cabo-de-palos`, de `3172aed` (piloto aprobado provisionalmente) a la punta actual. Nada fusionado con `main` ni desplegado. Sin gastos. Las fases 4 a 8 no se han empezado.

## Correcciones del piloto (`71db058`)

| Defecto | Causa encontrada | Corrección |
|---|---|---|
| Pilotos traseros poco visibles de noche | **Fallo real:** `dedup()` de `tools/buildcar.mjs` fundía los materiales de faros y pilotos, idénticos salvo el nombre. Los pilotos de los seis coches del jugador y de los nueve de tráfico y aparcados se encendían en blanco, como faros, y en `fleet_cars.glb` no había ningún vértice de piloto (`_AEMIT = 2`) | Factor emisivo distinto para que no se fundan. Coches y flota reconstruidos: ahora la flota tiene 16–100 vértices de piloto por modelo, y de noche se ven rojos |
| Furgoneta Caldero sin matrícula ni luces | El modelo tiene todas las luces en una sola malla y no trae placas | Las luces se parten por la posición de cada triángulo (72 de faros y 48 de pilotos); se añaden placas en los paragolpes a los modelos que no las traen |
| Faros escamoteables del Flamenco siempre levantados | El modelo viene con los faros abiertos | De día se ocultan y una tapa de carrocería, colocada con un rayo sobre el capó, cubre cada hueco. De noche se ven levantados y encendidos |
| Carrocería y lunas mates de noche | Las pinturas del glTF llevan textura y quedaban fuera del reflejo cúbico del coche | Pintura con barniz (clearcoat) y lunas pulidas que reciben ese reflejo |
| Cambios bruscos de nivel de detalle | Un único umbral sin margen | Histéresis: el detalle cercano entra en el radio R y sale a 1,12 R; en el tráfico entra a 70 m y sale a 82 m. El detalle cercano aparece tramado en unos 0,4 s mientras el lejano sigue debajo. Coste: un atributo por instancia y una prueba de descarte, solo en las mallas cercanas |
| Muelle uniforme | Losa de un solo tono | Losas reparadas, manchas de aceite y óxido, y franja de salitre junto al borde |
| Peatones por la calzada | Al llegar a un cruce cambiaban de acera en diagonal por el centro (40 %) | Solo cruces cortos y perpendiculares (25 %). El comportamiento completo (semáforos y pasos de cebra para todos) queda para la fase 5 |

Revisadas y sin cambios:
- **Escala y posición de los modelos nuevos:** la flota se reconstruyó con las mismas longitudes que antes (2,68–4,60 m).
- **Proximidad entre coches de tráfico:** no se reprodujo un fallo concreto en las capturas. Las mejoras de comportamiento (distancias de seguridad y adelantamientos) quedan para la fase 5.
- **Peatones:** su modelo y su animación se renuevan en las fases 4 y 5.

## Inventario territorial

Está en `docs/TERRITORIAL_PLAN.md`:
- municipios con los límites de OSM y el porcentaje de cada uno dentro del mapa;
- localidades de la lista inicial que quedan fuera;
- 44 fichas de localidades y 6 espacios naturales;
- tabla de estados;
- apéndice con los 449 lugares con nombre.

## Sistema de identidad territorial (`5baaf7d`)

- `src/territory.js` define seis familias (pueblo costero, casco histórico y modernista, barrio urbano, urbanización turística, pueblo del campo y pueblo minero). Cada edificio toma la de su zona.
- La familia viaja en el atributo del tipo de edificio (tipo + 16 × familia), sin atributos nuevos en la GPU.
- Diferencias por familia: paletas de muro y de carpintería, el tratamiento de la fachada en el sombreador y miradores en el kit 3D.
- Escaparates nuevos en todo el mapa: de día ya no se ve la cuadrícula clara de las estanterías, que parecía una textura pixelada en todas las plantas bajas comerciales.
- Elementos reales de OSM (`data/territory.json`):
  - 19 chimeneas y 379 pozos de la Sierra Minera;
  - el castillete minero cartografiado;
  - marquesinas en las paradas de autobús;
  - 208 puntos de reciclaje;
  - 133 carteles S-500 de entrada a población.

## Campo de Cartagena (`8eb055b`)

- Huertos en hileras sobre las parcelas `landuse=orchard`.
- Surcos multiplicados sobre la ortofoto, que conserva su color.
- Invernaderos con plástico translúcido, montantes y cubierta multicapilla.

## Estabilidad: pérdida de contexto WebGL (`09052f7`)

La pérdida de contexto que se vio en el portátil coincidió con la pestaña en segundo plano. Chrome la congelaba o la descartaba y la recargaba al volver. **No se presupone la causa**, pero el juego bajaba la calidad guardada cada vez, aunque la gráfica no hubiera fallado. Ahora:
- con la pestaña oculta, o vuelta hace menos de 5 s, no se baja la calidad y se avisa de que hay que recargar;
- cada pérdida queda registrada en `localStorage` («mmd-gllog»), con visibilidad, perfil, memoria, texturas, posición y trozos pendientes, para diagnosticar la siguiente.

Comprobado en SwiftShader, sin ninguna pérdida de contexto:
- carga simultánea de modelos;
- cambio de perfil (cuatro perfiles);
- teletransportes (seis, sin crecimiento de memoria);
- generación de trozos en Cabo de Palos, Cartagena, La Manga y Torre-Pacheco.

Sin comprobar en la Iris Xe: KTX2 frente a JPG durante mucho rato, y la presión de memoria de la GPU con la pestaña oculta.

## Mediciones (SwiftShader: función y memoria, no rendimiento)

Llamadas de dibujo y triángulos en dos fotogramas alternos del mismo encuadre; heap tras recolectar basura.

| Zona | Fase 2 `245e8d1` | Piloto `3172aed` | Actual |
|---|---|---|---|
| Cabo de Palos | 151–163 llamadas, 0,81–0,98 M tri., 289 MB | 182–213, 0,87–1,15 M, 306 MB | 183–215, 0,87–1,15 M, 307 MB |
| Cartagena | 308–330, 1,53–1,95 M, 400 MB | 395–413, 1,73–2,08 M, 417 MB | 400–419, 1,74–2,08 M, 418 MB |
| La Manga | 226–245, 0,95–1,01 M, 277 MB | — | 251–283, 1,03–1,07 M, 295 MB |
| Torre-Pacheco | 243–259, 1,25–1,32 M, 332 MB | 304–350, 1,39–1,46 M, 347 MB | 307–355, 1,40–1,46 M, 348 MB |

- **Extensión territorial frente al piloto:** +3 a +6 llamadas y +1 MB. Los elementos de OSM suponen unas 10 llamadas en Cartagena.
- **Coste acumulado frente a la fase 2:** en Cartagena, +90 llamadas (de 308–330 a 400–419). Procede sobre todo de la flota glTF por modelo, del detalle cercano y de la vegetación. Es el principal riesgo para los 30 fps de la Iris Xe.
- **Optimización candidata, medible cuando haya acceso al portátil:** fundir las parejas pintura y resto de la flota en una sola malla por modelo, con el color por instancia.

**Iris Xe: no hay medidas válidas en esta tanda.** No se presentan estimaciones como medidas.

Segundo intento, al final de la tanda:
- La pestaña estuvo visible 20 s seguidos y el portátil, enchufado al 100 %.
- La fase 2 (`245e8d1`) tardó unos 4,5 minutos en cargar desde githack.
- En el primer recorrido (Cabo de Palos), la pestaña pasó a segundo plano: 1 cambio de visibilidad y 4 huecos de más de 1 s. Se descartó por esa condición externa, no por sus fps.
- No hubo pérdida de contexto.
- Se interrumpió la tanda y se restauraron los ajustes del usuario («baja», volumen 0,6). Las regresiones del candidato están en el apartado siguiente.

## Capturas (reales, SwiftShader, misma cámara y hora en ambas versiones)

Fase 2 (`245e8d1`) a la izquierda y fase 3 actual a la derecha, con la cámara de conducción habitual:

![Cartagena, casco](img/f3c_cartagena_casco.jpg)
![Cartagena, barrio](img/f3c_cartagena_barrio.jpg)
![Cartagena al atardecer](img/f3c_cartagena_tarde.jpg)
![Cartagena de noche](img/f3c_cartagena_noche.jpg)
![La Manga](img/f3c_lamanga.jpg)
![La Manga al atardecer](img/f3c_lamanga_tarde.jpg)
![La Manga de noche](img/f3c_lamanga_noche.jpg)
![La Unión](img/f3c_launion.jpg)
![Torre-Pacheco](img/f3c_torrepacheco.jpg)
![Pozo Estrecho](img/f3c_pozoestrecho.jpg)
![Los Alcázares](img/f3c_alcazares.jpg)
![Los Nietos](img/f3c_nietos.jpg)
![San Javier](img/f3c_sanjavier.jpg)

Elementos nuevos y paisajes (solo la versión actual):

![Flamenco de día y de noche](img/f3c_flamenco.jpg) ![Caldero con matrícula y pilotos rojos en los aparcados](img/f3c_caldero_pilotos.jpg)
![Chimenea minera](img/f3c_chimenea.jpg) ![Castillete](img/f3c_castillete.jpg) ![Entrada a La Unión](img/f3c_entrada.jpg)
![Huerto en hileras](img/f3c_huerto.jpg) ![Invernaderos](img/f3c_invernaderos.jpg) ![Calblanque](img/f3c_calblanque.jpg)
![Los dos mares desde La Manga](img/f3c_dosmares.jpg) ![Salinas de San Pedro](img/f3c_salinas.jpg) ![Sierra Minera](img/f3c_sierraminera.jpg)

Ninguna imagen es generada.

## Valoración crítica

- **Diferenciación entre localidades:**
  - Ya es perceptible: Cartagena (sillería, miradores, ladrillo), La Unión (tierras, zócalos), Torre-Pacheco (ladrillo visto) y las pedanías (zócalos de color) dejan de ser la misma fachada encalada.
  - La Manga se reconoce por sus torres y los dos mares.
  - Sigue siendo una diferenciación de familia, no de lugar. Ninguna plaza ni ningún monumento nuevo es reconocible como tal, salvo los que ya estaban modelados.
- **Lo más visible desde la cámara de conducción:**
  - los escaparates: antes, cuadrícula clara en todas las plantas bajas comerciales;
  - el ladrillo de los barrios;
  - los miradores del casco;
  - los pilotos rojos de noche.
- **Paisaje rural:**
  - los huertos en hileras y los invernaderos dan carácter;
  - las parcelas de secano sin cultivo cartografiado siguen pareciendo un páramo beige;
  - las piedras del monte se ven claras y angulosas.
- **No es calidad GTA V:**
  - volúmenes de edificio simples, sin rótulos reales;
  - peatones de la fase 1;
  - sin densidad de detalle de mundo abierto comercial.
- **Rendimiento:** la extensión apenas cuesta (unas 10 llamadas). El riesgo es el acumulado de la fase 3 en Cartagena, sin medir en la Iris Xe.

## Recomendación sobre el cierre de la fase 3

**No se recomienda cerrarla todavía.** Desarrollo:
- ya hay inventario completo, familias aplicadas a todo el territorio y correcciones del piloto;
- faltan los lugares emblemáticos de cada municipio (Balneario de La Encarnación, Mercado Público de La Unión, puente del Estacio, plazas mayores de las pedanías), que necesitan referencias y modelos propios;
- faltan las terreras de la Sierra Minera.

Validación:
- falta la artística por parte del usuario de las familias y de cada localidad;
- falta la técnica en la Iris Xe (30 fps de media en «equilibrada»), que es la que decide si el coste acumulado en Cartagena es aceptable.

Propuesta: una tanda con el portátil disponible para las medidas y, si Cartagena no llega, fundir las mallas de la flota; después, los emblemas municipales con referencias.

## Regresiones (SwiftShader)

- 8/8 misiones.
- Choques que se detienen en Cabo de Palos, Cartagena y La Manga.
- GPS.
- Modo foto.
- Seis teletransportes con el heap estable (327–413 MB).
- 0 pérdidas de contexto y 0 errores.
- Los cuatro perfiles arrancan sin errores.

## Fase 3: personalidad territorial (10/12)

Encargo del 10/12: identificar visualmente cada localidad concreta, no solo el tipo de localidad. Rama `remaster/cabo-de-palos`, desde `c8d99ce`. Sin fusionar, sin desplegar, sin gastos y sin empezar las fases 4 a 8.

### Cambios y commits

| Commit | Cambio |
|---|---|
| `965abac` | Sistema de lugares emblemáticos: `tools/landmarks.py` (fichas con fuentes y confianza) → `data/landmarks.json` → `src/landmarks.js`. El sombreador de fachadas usa las plantas reales del edificio (familia 6 en `materials.js`, `facadeGrid` en `facades.js`) y pinta ladrillo visto cuando la ficha lo documenta. Siete edificios. |
| `02faac6` | Puente del Estacio; molinos harineros (torre encalada con andén) y salineros (mampostería sin andén, canal de toma y compuerta), con distinto trapo en las velas. |
| `0216d70` | Noche: `src/nightlight.js` pinta los charcos de luz de las farolas reales en una textura que sigue a la cámara; coches del jugador, tráfico y aparcados reciben esa luz con la misma tinta que las fachadas. Los reflejos nocturnos tienen el resplandor cálido del alumbrado. No es una luz nueva. |
| `a5bf5a8` | Comercios: interior iluminado también de día, persianas bajadas 10 % de día y 30 % de noche, rótulos con 32 nombres genéricos inventados (`src/shopnames.js`) y fondos de rótulo habituales. **Error previo encontrado**: el rótulo del sombreador estaba dentro de un bloque `v < 3,0` y nunca se pintaba; además, la familia histórica lo repintaba de piedra. Las cadenas comerciales de OSM (Mercadona, Burger King, McDonald's, Lidl, Spar…) se muestran con el tipo de comercio, sin marca ni colores corporativos; los negocios locales conservan su nombre real de OSM. |
| `d6b7386` | Huertos: copas de cuatro o cinco lóbulos con ramas (dos variantes por especie), sombreado de follaje, marras y desvíos; alcorques alineados con los árboles; sin monte dentro de las parcelas cultivadas, solo en la linde (2,2 m del borde). |
| `537bdf4` | El mobiliario, los carteles y los rótulos de los trozos cuyo borde queda a más de 260 m no se dibujan. |

### Lugares emblemáticos

Fichas completas, fuentes y confianza en [TERRITORIAL_PLAN.md](TERRITORIAL_PLAN.md), sección 0. Se han usado solo fuentes de texto (Wikipedia, fichas de patrimonio, el estudio de Serrano Hidalgo sobre Beltrí en core.ac.uk, Guía Repsol, itrem.carm.es, structurae) y la geometría de OpenStreetMap. Ninguna foto se ha usado como textura.

| Lugar | Hecho | Aproximaciones declaradas |
|---|---|---|
| Gran Hotel (Cartagena) | 7 plantas (24 m), ladrillo y piedra, torreón en el chaflán Jara–Aire con cúpula de cinc | altura por plantas × 3,45 m |
| Palacio de Aguirre | 5 niveles, ladrillo rojo y piedra blanca, banda cerámica, torre de esquina con cúpula de escamas | color de las escamas estimado |
| Casa Cervantes | 4 plantas, miradores blancos en los extremos de la fachada a la calle Mayor | tono de la piedra estimado |
| Casa del Piñón (La Unión) | ladrillo visto, torreón con cúpula de cinc y aguja, balcón corrido de piedra, balaustrada | planta tomada de un edificio de world.json a 10 m del centroide de OSM |
| Mercado Público de La Unión | pináculos en las cornisas, linterna octogonal acristalada con cúpula | color de los muros estimado; la linterna mide 12 m de diámetro, sin medida publicada |
| Palacio del Barón de Benifayó (San Pedro) | ladrillo neomudéjar, almenas, dos torres en los extremos | **ubicación de confianza baja**: el nodo de OSM no coincide con la dirección publicada (avenida del Pilar 7); hay que comprobarlo con Catastro |
| Balneario La Encarnación (Los Alcázares) | ubicación (nodo de OSM en la calle Condesa 6), dos plantas, cornisa | color y fachada sin documentar; patio interior no modelado |
| Puente del Estacio | pilas, vigas cajón, junta de las hojas, barandillas | gálibo menor que el real; vanos de acceso con arcos sin modelar |
| Molinos | dos tipologías documentadas | medidas de cada molino no verificadas |

Capturas: `docs/img/f3d_pinon_antes.jpg` y `f3d_pinon.jpg` (misma cámara), `f3d_granhotel.jpg`, `f3d_aguirre.jpg`, `f3d_mercado_union.jpg`, `f3d_benifayo.jpg`, `f3d_encarnacion.jpg`, `f3d_estacio.jpg`, `f3d_molino_pacorro.jpg`, `f3d_molino_quintin.jpg`.

### Noche, comercios y campo

Capturas: `f3d_noche_coche_antes.jpg` y `f3d_noche_coche.jpg` (misma cámara, 22:30), `f3d_comercios_antes_rotulo.jpg`, `f3d_comercios_dia.jpg`, `f3d_comercios_noche.jpg`, `f3d_huerto.jpg` (compárese con `f3c_huerto.jpg`).

### Llamadas de dibujo en Cartagena (investigación)

Medido en SwiftShader con un contador por objeto (`onBeforeRender` y `onBeforeShadow`), dos fotogramas, punto de aparición del casco antiguo. **Son llamadas y triángulos, no tiempos de GPU.**

| Categoría (pase principal) | Cartagena | Cabo de Palos |
|---|---|---|
| Mallas instanciadas sin etiqueta (mobiliario, farolas, carteles, toldos… una por tipo y trozo) | 86,5 | 55 |
| Suelo de los trozos cercanos | 28,5 | 31,5 |
| Edificios (una malla por trozo y nivel de detalle) | 27 | 6 |
| Terreno lejano | 24 | 4,5 |
| Aparcados, modelo ligero y cercano | 37,5 | 13,5 |
| Mallas sueltas (monumentos, lugares emblemáticos, faros, molinos…) | 37,5 | 7 |
| Árboles | 14 | 6 |
| Tráfico (pintura y resto) | 13 | 2 |
| Pase de sombras (total) | 73,5 | 58 |

Conclusión: no hay un único cuello de botella. Cartagena suma más trozos con edificios, aparcados y mobiliario, y el terreno lejano visible; cada tipo de objeto de cada trozo es una llamada. El recorte del mobiliario a 260 m apenas ahorra (3 objetos ocultos en el punto medido): los trozos son de 500 m y casi todos los cercanos quedan dentro del radio. Lo que sí reduciría llamadas, por orden de rendimiento esperado: (1) fusionar por tipo el mobiliario de todos los trozos cercanos en una sola malla instanciada; (2) agrupar los aparcados por modelo en todo el radio cercano, como ya hace el tráfico; (3) fusionar las mallas sueltas de monumentos y lugares emblemáticos cercanos en una por material. No se ha hecho en esta sesión.

Comparación con el inicio de la sesión (`c8d99ce`, mismas herramientas `m_ct.js` y `m_tp.js`):

| Zona | `c8d99ce` | Ahora |
|---|---|---|
| Cartagena | 400 llamadas, 2,08 M triángulos, 418 MB | 404 llamadas, 2,09 M triángulos, 421 MB |
| Torre-Pacheco | 351–355 llamadas, 1,40 M triángulos, 348 MB | 305–355 llamadas, 1,41–1,46 M triángulos, 351 MB |
| La Manga | 251–283 llamadas (09/12), 295 MB | 251–283 llamadas, 1,02–1,07 M triángulos, 297 MB |

Los huertos nuevos tienen más triángulos por árbol (unos 110 frente a 90) y el límite por trozo sube de 3.000 a 7.000 árboles para no dejar parcelas vacías: en las zonas de huerta habrá más triángulos que en Torre-Pacheco. Hay que medirlo en la Iris Xe.

**Iris Xe**: no hay medición nueva. El objetivo de 30 fps de media en «equilibrada» sigue sin verificarse con el portátil y la pestaña visible.

### Regresiones (SwiftShader)

8/8 misiones completadas, los choques frenan el coche, GPS, modo foto, seis teletransportes (montón de 331–445 MB; antes 327–413 MB), 0 pérdidas de contexto, 0 errores de página. Prueba de humo en tres zonas sin errores.

### Valoración crítica

- Las localidades con lugar emblemático (Cartagena, La Unión, Los Alcázares, San Pedro, Lo Pagán, Torre-Pacheco, La Manga, Cabo de Palos) ya tienen algo reconocible. El resto, unos 60 núcleos, siguen siendo nivel A: se distinguen por familia, no por localidad.
- Los torreones son cuerpos de color liso: el ladrillo visto solo lo pinta el sombreador de fachadas. A poca distancia se nota la diferencia de textura.
- La Casa Cervantes no se ha podido comprobar bien en captura (calle muy estrecha para la cámara automática).
- El Puente del Estacio sigue pareciendo un puente bajo genérico: le falta el perfil elevado y los arcos de los accesos.
- Las parcelas de cultivo sin árboles siguen viéndose como tierra desnuda: los cultivos hortícolas en hilera no se han hecho, porque habría que leer la ortofoto para no inventarlos.
- Faltan de la lista del encargo: Muralla del Mar, Museo Naval, Submarino Peral, plazas pavimentadas de Cartagena, Tomás Maestre, Plaza Bohemia, Zoco, Fuente de los Pescadores, Ayuntamientos de San Javier y Torre-Pacheco, monumentos aeronáuticos, Museo del Mar, baños de lodo, Museo y Parque Minero, terreras, Portmán, Calblanque, Escombreras, islas.

### Recomendación sobre el cierre de la fase 3

**No cerrar.** Se ha avanzado en lugares emblemáticos, noche, comercios y campo, y el inventario ya distingue núcleos, barrios, urbanizaciones y parajes. Pero el criterio del encargo (identificar cada localidad concreta) solo se cumple en ocho núcleos, ninguno tiene la revisión individual de nivel B, falta la mitad de los lugares emblemáticos pedidos y no hay medición en la Iris Xe. Siguiente paso propuesto: completar los lugares emblemáticos que faltan de Cartagena, La Manga y la ribera; hacer el nivel B de las pedanías con iglesias y plazas propias documentadas; fusionar llamadas de dibujo; y medir en el portátil.

# Fase 3: consolidación de la identidad territorial (10/12, tarde)

Encargo del 10/12 (10:47). Rama `remaster/cabo-de-palos`, desde `073e829` hasta `4df582b` y los documentos. Nada fusionado con `main` ni desplegado, sin gastos y sin empezar las fases 4 a 8. Los commits se han subido a la rama (no despliega).

## Cambios y commits

| Commit | Cambio |
|---|---|
| `f776825` | **Torreones** de los emblemáticos como edificios con el mismo sombreador de fachada (ladrillo, piedra, huecos, balcones), en la esquina documentada; **cúpulas** con tambor octogonal, óculos, nervios, linterna y aguja. Codificación de plantas hasta 15 con una familia para el ladrillo: el Gran Hotel desbordaba y salía gris. |
| `12700d4` | **Puente del Estacio** con el gálibo real de 7 m: tablero a 8 m, rampas del 5,5 % para calzada, carril bici y acera, pilas con las cámaras de las hojas, vigas cajón, junta central, muros de los accesos con arco y barandillas. |
| `9f62938` | **Nivel B:** seis iglesias por observación de fotos públicas (Roldán, San Javier, San Pedro del Pinatar, Torre-Pacheco, Santiago de la Ribera y Pozo Estrecho): campanario, espadaña, cúpula o cubierta de tienda, portada, óculo y colores. **Benifayó:** ubicación contrastada con tres fuentes (confianza media-alta). |
| `899659f` | **Campo:** hileras de cultivo solo donde la ortofoto se ve verde (`tools/agri.py` → `data/agri.json`, bloques de 16 m por parcela), con moteado de matas; huertos cercanos con racimos de hojas y lóbulos a distancia (cambio a 170 m). |
| `605496a` | **Noche:** charcos de farola de 13 m con valle entre farolas, respuesta al color del suelo en lugar de amarillo plano, y también sobre las aceras (antes oscuras junto a la calzada iluminada). |
| `ac4c06b` | **Optimización 2:** aparcados agrupados por modelo y material en cada trozo. |
| `a3e57b2` | **Optimización 1:** mobiliario, placas y rótulos de los trozos visibles juntos en una malla por geometría y material (`src/proppool.js`). |
| `3b85894` | **Optimización 3:** piezas fijas de faros, molinos y emblemáticos fundidas por material (`src/staticmerge.js`). |
| `87bb61d` | **Fuga de memoria corregida** (existía ya en `073e829`): los huertos rehacían sus geometrías, materiales y atlas en cada trozo. |
| `31eb987` | Estacio: rellano de 5 m en lo alto de cada rampa (había un escalón de 28 cm). |
| `601d4ae` | Rótulos genéricos solo con el oficio: «Carnicería Pepe» o «Calzados Ginés» se leían como negocios reales que no existen. |
| `4df582b` | Clasificación de los 449 nombres como herramienta permanente (`tools/places.py`). Ver `TERRITORIAL_PLAN.md`, sección 0. |

## Optimizaciones: medidas por separado

Medidas en Chrome sin interfaz con SwiftShader (función y recuento; no es rendimiento de GPU), mismo punto, hora y perfil «equilibrada». Cada optimización se puede desactivar (`q.propPool = false`, `q.mergeStatic = false`) y se ha comparado con y sin ella.

| Optimización | Qué se mide | Antes | Después |
|---|---|---|---|
| 2. Aparcados por modelo y material | llamadas de aparcados (pasada principal) | Cartagena 24, Torre-Pacheco 61 | 6 y 12 |
| | llamadas del fotograma | 404 y 402 | 386 y 337 |
| 1. Mobiliario entre trozos | llamadas de mobiliario, placas y rótulos | Cartagena 33, Torre-Pacheco 21 | 18 y 13 |
| | llamadas del fotograma | 386 y 337 | 371 y 304* |
| 3. Piezas fijas | mallas por objeto | faro de Cabo de Palos 164; faros 213; molinos 73; emblemáticos 25 | 7; 42; 46; 21 |
| | llamadas del fotograma en Cartagena (faros del puerto a la vista) | 373 | 365 |

\* En Torre-Pacheco el total varía ±10 entre tomas por el tráfico y los peatones.

Comprobaciones: capturas con y sin cada optimización sin diferencias (`docs/img/f3e_fusion_estatica.jpg`; la diferencia media de píxel es 0,15–1,7 salvo el agua animada). Las colisiones no cambian (los obstáculos siguen siendo por trozo); el derribo de mobiliario marca el conjunto para rehacerlo; las sombras del conjunto se activan si algún trozo las proyecta; la distancia de dibujo del mobiliario (260 m) y la de los aparcados no cambian. Contrapartida: el conjunto de mobiliario no se descarta por trozo fuera de la vista (unas 1.000 instancias pequeñas en Cartagena).

## Memoria tras teletransportes (413 → 445 MB)

Se midió con recolección forzada (`gc()`) después de cada parada, en tres ciclos Cartagena → La Manga → Torre-Pacheco → San Pedro:

- **Había una fuga real**, ya presente en `073e829`: cada trozo con huertos creaba otra vez 12 geometrías y 2 texturas (la guarda comprobaba `orchGeo` y se asignaba `orchGeos`). Geometrías en GPU en Cartagena: 287 → 324 → 336 en tres ciclos; texturas +2 por ciclo. Corregida en `87bb61d`: 287 → 318 → 317 y 95 → 95 → 95.
- **Después de la corrección**, el heap tras GC crece en la primera vuelta (Cartagena 425,5 → 440,2 MB; Torre-Pacheco 351,1 → 363,5 MB) y en la segunda ya no (440,2 → 440,7; 363,5 → 363,3; San Pedro 407,8 → 407,7). Lo atribuyo a cachés que se llenan en la primera visita (ortofotos, programas de sombreado: 88 → 90), no a una fuga, con la reserva de que solo se han hecho tres ciclos.
- En la batería de regresiones los teletransportes quedan en 332–372 MB (antes 331–445 MB).

## Rendimiento en la Iris Xe (válido)

Portátil con Intel Iris Xe, Chrome 158, enchufado (`getBattery`: cargando), pestaña visible y con foco, 1536 × 770, «equilibrada», resolución dinámica fijada (lienzo 1536 × 770 en las tres versiones), 11:00 despejado, coche parado con la cámara de conducción. Datos completos y protocolo en `docs/bench/irisxe_fase3e.txt`.

| Escena | Fase 2 `245e8d1` | Piloto `f853ab6` | Candidato `31eb987` |
|---|---|---|---|
| **GPU por fotograma (mediana, ms)** | | | |
| Cabo de Palos | 15,5 / 15,8 | 21,8 / 18,4 | 16,7 / 16,6 |
| Cartagena | 25,3 / 22,6 | 25,1 / 24,7 | 20,2 / 22,0 |
| La Manga | 16,6 / 17,7 | 23,0 / 24,7 | 19,4 / 18,7 |
| **fps (tandas de 15 s)** | | | |
| Cabo de Palos | 42,6 / 28,8 | 23,5 / no válida | 34,9 / 37,1 |
| Cartagena | 26,6 / 28,3 | 24,5 / 21,2 | 29,0 / 22,6 |
| La Manga | 37,2 / 35,8 | 25,6 / 22,2 | 29,1 / 26,6 |
| **p95 / p99 (ms), peor tanda** | | | |
| Cabo de Palos | 39,6 / 912,6 | 60,1 / 110,1 | 42,4 / 111,7 |
| Cartagena | 61,7 / 185,7 | 68,9 / 131,2 | 95,1 / 148,6 |
| La Manga | 41,8 / 111,2 | 79,5 / 150,2 | 76,3 / 247,2 |
| **Llamadas / triángulos** | | | |
| Cabo de Palos | 165 / 0,88 M | 209 / 1,03 M | 213 / 1,36 M |
| Cartagena | 357 / 1,73 M | 439 / 1,77 M | 386 / 1,92 M |
| La Manga | 268 / 0,97 M | 306 / 1,10 M | 302 / 1,46 M |
| Heap (MB) | 339–471 | 351–488 | 366–550 |

- **Frente al piloto**, el candidato es más barato en GPU en las tres escenas (−17 % en Cabo, −15 % en Cartagena, −20 % en La Manga) y hace menos llamadas en Cartagena (−12 %), con más triángulos (edificios singulares, hileras de cultivo, huertos cercanos).
- **Frente a la fase 2**, el candidato cuesta +6 % de GPU en Cabo y +11 % en La Manga, y −12 % en Cartagena.
- **Objetivo de 30 fps de media en «equilibrada»:** se cumple en Cabo de Palos (35–37). **No se cumple** en Cartagena (22,6–29,0) ni en La Manga (26,6–29,1). La GPU (19–22 ms) no lo explica sola: hay tirones de CPU (17–71 fotogramas de más de 50 ms por tanda y p99 de 95–250 ms) en las tres versiones.
- **Incidencia:** en la primera tanda del candidato hubo **una pérdida de contexto WebGL real** a los 45 s de cargar, en Cabo de Palos, con la pestaña visible y 0 trozos pendientes. Esa tanda se descartó. Al recargar no se repitió (90 s de juego normal, fijar la resolución y medir la GPU, y la tanda completa). No se ha identificado la causa y **no se puede descartar que la provoque el código nuevo**: es un riesgo abierto.
- Una tanda del piloto no es válida (47,8 s sin fotogramas). Varias tandas de las tres versiones tienen huecos de 250–1.000 ms que coinciden con las consultas de la herramienta de medida; no se han descartado, pero inflan el p99.

## Estacio (conducción)

Recorrido del perfil cada 0,5 m por las dos rampas y el tablero: altura máxima 8,0 m, mayor salto entre muestras 0,03 m (antes 0,28 m en el arranque del tablero) y pendiente máxima del 6 %. Conduciendo a fondo desde los dos lados, el coche sube pegado a la rampa (0,00–0,02 m sobre el suelo calculado) sin choques.

## Regresiones (SwiftShader)

8/8 misiones; choques que se detienen en Cabo (3,64 m), Cartagena (5,31 m, el bordillo, igual que antes) y La Manga (3,94 m); GPS; modo foto; tráfico 55/55; teletransportes 332–372 MB; 0 pérdidas de contexto y 0 errores. Prueba de humo en Cabo, Cartagena y La Manga sin errores. Tras la última corrección del Estacio se repitió solo la conducción por el puente.

## Estructuras beige de las capturas

Con un rayo desde la cámara de las capturas de la Casa del Piñón y del Gran Hotel, lo primero que se encuentra son paredes de edificios vecinos (`bld4-pbr`, a 4–6,5 m) y cornisas y balcones del kit de fachadas (`kit3`, a 1,6–6 m). Aparecen igual en `073e829`. No es geometría defectuosa: la cámara automática se colocaba a 9 m de altura pegada o dentro de las fachadas de calles estrechas. No se ha borrado nada; las capturas nuevas usan cámaras a pie de calle.

## Capturas antes y después (SwiftShader, misma cámara y hora; izquierda `073e829`, derecha candidato)

![antes y después](img/f3e_antes_despues_1.jpg)

Gran Hotel, Palacio de Aguirre, Casa del Piñón, canal del Estacio y campo de cultivo. Las barras beige de las tres primeras son fachadas vecinas delante de la cámara (ver arriba).

![antes y después](img/f3e_antes_despues_2.jpg)

Iglesias de Roldán, San Javier y Torre-Pacheco; calle de Cartagena y La Manga de noche.

Lectura crítica de las capturas: los torreones ya se integran en el edificio. Las iglesias se reconocen por la silueta, pero sus muros son planos y con poco relieve (la de Roldán es un paño amarillo casi liso) y la cubierta de tienda de Torre-Pacheco es un plano gris sin teja. Las hileras de cultivo son demasiado regulares y saturadas vistas de cerca: parecen un patrón repetido. La noche de Cartagena sigue con la calzada clara bajo farolas muy juntas; en La Manga la calzada ha quedado quizá demasiado oscura.

Más: `f3e_estacio_canal_antes.jpg` / `f3e_estacio_canal.jpg`, `f3e_noche_antes_despues.jpg`, `f3e_iglesia_*.jpg`, `f3e_cultivo_hileras.jpg`, `f3e_huerto.jpg`.

## Lugares emblemáticos pendientes o bloqueados

| Lugar | Estado | Motivo |
|---|---|---|
| Museo Naval (antiguo CIM) | Pendiente | Documentado: Cuartel de Presidiarios y Esclavos (s. XVIII), blanco, frente a la dársena de botes; la Sala Isaac Peral está en el antiguo taller de fundición contiguo. Falta modelarlo. |
| Submarino Peral | Bloqueado | El original está dentro del museo y no se ve desde fuera; en la glorieta (OSM 3498037679) hay una maqueta a escala reducida sin medidas publicadas. No se inventa su tamaño. |
| Muralla del Mar, calle Mayor, plaza de San Francisco, Teatro Romano, paseo de Alfonso XII | Pendiente | Necesitan referencias de pavimento y alzados. |
| Plaza Bohemia (La Manga) | Pendiente | Documentada (bulevar peatonal de 1.200 m² renovado en 2023, mercadillo de verano). Es el área 2606 de los datos; falta el mobiliario. |
| Fuente de los Pescadores (Los Alcázares) | Bloqueado | No hay ninguna referencia con ese nombre. El «Monumento al Pescador» (grupo de bronce en la playa del Espejo) es figurativo y no se modela. |
| Puerto Tomás Maestre, Zoco, ayuntamientos, Museo del Mar, baños de lodo, Parque y Museo Minero, terreras, Portmán, Calblanque, Escombreras | Pendiente | Sin trabajo nuevo en esta tanda. |
| Palacio de Benifayó | Resuelto a nivel de manzana | Tres fuentes coinciden (agenda municipal, Guía Repsol, ruta de itrem). Catastro no es accesible desde aquí. |

## Comercios

Se mantienen las mejoras anteriores. Corregido: rótulos con nombres propios inventados. **Pendiente:** interiores que se leen como cuadrícula de colores, escaparates demasiado uniformes y comercios en edificios donde no corresponden (naves, viviendas aisladas). No se han tocado en esta tanda.

## Valoración crítica

- **Mejor:** silueta de los torreones y cúpulas; el Estacio ya no es un puente genérico; seis pueblos tienen por fin su iglesia; el campo verde tiene hileras donde la ortofoto lo justifica; la noche ya no pinta la calzada de amarillo plano ni deja las aceras a oscuras; tres optimizaciones medidas; una fuga real corregida; clasificación reproducible.
- **Sigue mal:** 58 de 72 núcleos solo tienen la calidad común; faltan casi todos los emblemáticos de Cartagena y La Manga del encargo; Cartagena y La Manga no llegan a 30 fps en la Iris Xe; hay tirones de CPU en todas las versiones; una pérdida de contexto sin explicar; los comercios conservan interiores cuadriculados.
- **No es «calidad GTA»** ni se afirma.

## Recomendación sobre el cierre de la fase 3

**No cerraría todavía la fase 3.** Están hechos y medidos los sistemas comunes, las tres optimizaciones, la corrección de memoria, el Estacio, la noche y el campo. Pero siguen sin cumplirse requisitos esenciales del encargo, que no deben pasar a la fase 7 solo para cerrar:

1. Los emblemáticos prioritarios de Cartagena (Muralla del Mar, Museo Naval, calle Mayor, plaza de San Francisco) y de La Manga (Plaza Bohemia, Tomás Maestre, Zoco).
2. Nivel B en los núcleos grandes que no tienen nada propio (El Algar, Los Belones, Los Narejos, Los Nietos, Los Urrutias, Balsicas, Dolores, Portmán…).
3. 30 fps de media en Cartagena y La Manga en la Iris Xe, y explicar la pérdida de contexto.

**Propuesta para la fase 7** (detalle secundario, justificado): pavimentos singulares de cada plaza, interiores de comercio con más variedad, terreras de colores de la Sierra Minera, maqueta del Peral cuando haya medidas, Catastro para Benifayó.

**Estados por separado:** desarrollo — parcialmente completado; validación técnica — hecha en SwiftShader (regresiones, memoria, recuentos) y en la Iris Xe (tres versiones, condiciones válidas, con la incidencia anotada); autorización de publicación — no solicitada ni concedida.

# Fase 3: finalización de compromisos territoriales y estabilidad (10/12, noche)

Encargo del 10/12 (16:25). Rama `remaster/cabo-de-palos`, de `793416d` a `6f892ce` y los documentos. Nada fusionado con `main` ni desplegado, sin gastos, fases 4 a 8 sin empezar. Commits subidos a la rama.

## Cambios

| Commit | Cambio |
|---|---|
| `a31e5ef` | Iglesias documentadas con fotos de Commons en ocho núcleos más (El Algar, Los Urrutias, Los Belones, Los Nietos, Dolores, Alumbres, La Aparecida, La Palma). **Acabado de iglesias:** teja árabe en el sombreador (canales, hiladas, tono por pieza) en faldones, chapiteles y cúpulas; revoco con variación; pilastras de esquina, contrafuertes, ventanales y portada con jambas y dintel que sobresalen; escalones; acera perimetral que asienta el edificio; campanarios con pilastras y vanos enmarcados; ahora proyectan sombra (antes no). Inventario de rasgos de OSM por núcleo (`tools/localfeatures.py`). Kit local (`tools/localkit.py`, `src/localkit.js`): 36 fuentes de OSM, banderas en los seis ayuntamientos, CASA C-101 de Los Narejos y Torre Llagostera. Muralla del Mar con talud, cordón y parapeto en lugar de almenas genéricas. |
| `7043a90` | Templos de OSM sin foto con alzado sencillo (nave, teja y portada, **sin torre**: no documentada) en 18 núcleos; Museo Naval (Sala Isaac Peral) con la sillería del conjunto del antiguo CIM; villa de la Torre Llagostera; bancos de la Plaza Bohemia; perfil Carlos III en los 11 tramos con ese nombre en OSM. |
| `5ae3a2c` | Revisión por núcleo (`tools/nucleos.py`), templos de OSM dados como punto, Casa del Pueblo del Llano del Beal, vagoneta de El Palmeral. |
| `cb1448f` | Cultivos: menos saturados (tres verdes apagados sin elegir especie), marco y altura por parcela, tramos de 4 m con altura propia y marras, matas desplazadas en su celda, vigor por zonas, 1,5 m de tierra en el borde de la parcela; a más de 260 m no se dibujan (la ortofoto da el verde). |
| `fef6eef` | Escaparates solo donde corresponden (`tools/shopfronts.py`): lados a la calle y, fuera del casco y los barrios urbanos, solo con comercio de OSM a menos de 15 m. Baldas sin cuadrícula. |
| `6f892ce` | Recuperación tras perder el contexto WebGL sin tocar los ajustes guardados (ver abajo). |

Capturas: `docs/img/f3f_iglesias_acabado.jpg`, `f3f_kit_local.jpg`, `f3f_templos_museo_llagostera.jpg`, `f3f_cultivos_antes_despues.jpg`, `f3f_escaparates.jpg`.

## Identidad local de los núcleos

Los 72 núcleos tienen su revisión individual en `docs/TERRITORIAL_PLAN.md` (sección 0) y `docs/nucleos.md`: 24 documentados, 10 aproximados (confianza baja), 24 cuyo rasgo es el paisaje ya representado y 14 bloqueados (caseríos sin nada cartografiado ni fotos libres). **Siguen pendientes de una intervención propia 38**; de ellos, los mayores son Balsicas (fotos de calles y plaza, pero la «Locomotora» de OSM no tiene referencia), Playa Honda, Playa Paraíso, El Mojón y las calas de Cabo de Palos.

## Lugares emblemáticos

| Lugar | Estado |
|---|---|
| Museo Naval | Representado: edificio de la Sala Isaac Peral (OSM) con la sillería y cubierta gris del conjunto del antiguo CIM (foto «CIM Cartagena.jpg»). Confianza media en el color; la sala concreta no tiene foto propia. |
| Muralla del Mar y tramos de Carlos III | Representados con talud, cordón y parapeto (fotos de Commons). |
| Plaza Bohemia | Bancos a lo largo del bulevar (documentado: renovación de 2023). Las gradas y el mercadillo de verano no se modelan. |
| Calle Mayor, plaza de San Francisco, paseo de Alfonso XII, Zoco, Puerto Tomás Maestre, Gran Vía | **Pendientes.** No hay trabajo nuevo; los pavimentos de plazas secundarias pasan a la fase 7, pero estos son principales y no deberían pasar sin más. |
| Ayuntamientos (San Javier, Los Alcázares, Torre-Pacheco, La Unión, San Pedro, Cartagena) | Banderas en el balcón de la fachada a la calle. Las fachadas siguen siendo las genéricas salvo La Unión (Casa del Piñón). |
| Monumento C-101 (Los Narejos) | Silueta a escala real (12,25 × 10,6 m) en la posición de OSM; peana, orientación y librea supuestas (no hay foto). |
| Torre Llagostera (El Bohío) | Villa y torre-mirador almenada (fotos de Commons, confianza media). |
| Parque Minero, castilletes, bahía de Portmán, Calblanque, Cabezo Gordo, Marina del Carmolí, salinas, Escombreras, baños de lodo | Sin trabajo nuevo; el paisaje existente se mantiene. |

**Bloqueados** (sin cambios en las búsquedas; no se repiten): iglesia de Santa María del Mar (Cabo de Palos), maqueta exterior del Submarino Peral (sin medidas), Fuente de los Pescadores (sin identificación; el Monumento al Pescador es figurativo), Locomotora de Balsicas (sin foto), Iglesia de El Mirador (punto de OSM fuera de cualquier edificio). **Benifayó:** se mantiene la manzana entre la avenida de Orihuela y la calle Escultor Sánchez Lozán (tres fuentes); precisión de manzana, sin comprobación catastral.

## Encuadre de la cámara

Las estructuras beige de capturas anteriores son elementos reales de fachadas vecinas: se conservan. Prueba nueva: rayo de la cámara de conducción al coche cada 0,25 s en cuatro recorridos urbanos a 30 km/h (Cartagena, La Unión, San Pedro, casco de Cartagena): 2 de 183 muestras tapadas (1,1 %), las dos en Cartagena al doblar una esquina, por una pared de edificio. No es recurrente.

## Rendimiento: CPU y GPU

- **Medido en SwiftShader** (solo para repartir el tiempo de JavaScript; no es GPU real): conduciendo por Cartagena, el JavaScript del fotograma reparte 7,6 ms en `renderer.render` (envío de ~350 llamadas, principal y sombras), 0,85 ms mundo, 0,52 tráfico, 0,33 peatones, 0,29 HUD; la actualización de matrices del grafo (1.070 objetos) cuesta 0,1 ms. La carga de trozos no ha empeorado: Cartagena 38,9 s hasta 0 pendientes (antes 39,1), La Manga 6,7 (9,1), campo 16,3 (20,8).
- **Llamadas y memoria frente a `31eb987`** (SwiftShader, mismo punto): Cartagena 361 → 371 llamadas, Torre-Pacheco 300 → 323 (fuentes, banderas e iglesia), El Algar 247 → 249, campo 222 → 220; triángulos −1 a −2 % salvo el campo (+3 %, hileras nuevas); heap +4 a +21 MB (tabla de escaparates y kit).
- **Iris Xe:** el portátil estuvo disponible al principio. La sesión **no dio mediciones válidas**: la ventana cambió de 1920 × 945 a 1920 × 889 y la página se recargó sola una vez (navegación «back_forward», sin pérdida de contexto registrada), el juego iba a 10–20 fps con la carga de trozos sin terminar durante minutos en Cartagena y La Manga y, a los 20 minutos, la extensión de Chrome se desconectó (equipo dormido o cerrado) antes de terminar la primera versión. No se publican cifras de esa sesión. Las últimas mediciones válidas siguen siendo las de `docs/bench/irisxe_fase3e.txt` (31eb987: Cabo 35–37 fps; Cartagena 23–29; La Manga 27–29).
- **Hipótesis con datos, no comprobada en la Iris Xe:** con 20–22 ms de GPU en Cartagena, la cadencia de 60 Hz deja muchos fotogramas en 33 ms (30 fps) y los tirones de CPU bajan la media; para llegar a 30 fps estables haría falta bajar la GPU de Cartagena por debajo de ~16,7 ms o quitar los tirones. No se ha implementado una optimización nueva para esto en esta tanda: sin la Iris Xe no se puede comprobar su efecto.

## Pérdida de contexto WebGL

- **Causa:** sin determinar. La pérdida real de `31eb987` ocurrió a los 45 s de cargar, con la pestaña visible y 0 trozos pendientes. Memoria de GPU estimada en Cartagena (equilibrada): geometría ~128 MB, texturas ~200–250 MB (ortofotos de 2048² sin comprimir, ~21 MB cada una, y el relieve), objetivos de render ~30 MB: unos 400 MB en memoria compartida, no extremo para una Iris Xe. La fuga de memoria de los huertos ya se corrigió en `87bb61d`. Otras candidatas sin descartar: tiempo de espera del controlador (TDR) en un pico de carga, el controlador y el estado del equipo. No se ha podido reproducir.
- **Prevención:** ninguna medida nueva específica (no hay causa identificada); siguen la carga repartida por trozos y la liberación de recursos de cada trozo.
- **Recuperación (`6f892ce`):** antes se bajaba la calidad guardada del usuario y había que recargar a mano. Ahora se guarda la posición, el rumbo y la hora en la sesión de la pestaña, la página se recarga sola y el jugador sigue en el mismo sitio; la calidad guardada no cambia. A la segunda pérdida en la misma sesión se usa un nivel menos **solo en esa pestaña**. Probado en SwiftShader con `WEBGL_lose_context` tres veces seguidas: vuelve a jugar en 11–13 s en la misma posición, ajustes guardados intactos, la tercera con «baja» de sesión, sin errores. Una prueba de recuperación no demuestra que la causa esté resuelta.

## Regresiones (SwiftShader, `6f892ce`)

8/8 misiones; choques que se detienen (Cabo 2,28 m, Cartagena 4,57 m, La Manga 2,71 m); GPS; modo foto; tráfico 55/54; teletransportes 340–453 MB; 0 pérdidas de contexto; 0 errores. Prueba de humo en Cabo, Cartagena y La Manga sin errores.

## Valoración crítica

- **Mejor:** 14 iglesias con referencia y 23 templos de OSM marcan por fin el centro de muchos pueblos; las iglesias ya no son volúmenes lisos; las fuentes, banderas y algunos monumentos dan pistas locales; el campo es menos artificial; los escaparates ya no salen en patios ni en urbanizaciones sin comercio; la recuperación tras perder el contexto no castiga los ajustes del usuario.
- **Sigue mal:** 38 núcleos sin intervención propia; los templos aproximados son todos iguales (nave encalada sin torre); faltan Calle Mayor, plaza de San Francisco, paseo de Alfonso XII, Zoco, Tomás Maestre y casi todo el patrimonio minero y natural pedido; las fachadas de los ayuntamientos siguen siendo genéricas; no hay mediciones válidas nuevas en la Iris Xe; el objetivo de 30 fps sigue sin cumplirse en Cartagena y La Manga con los últimos datos válidos; la causa de la pérdida de contexto sigue abierta.

## Recomendación

**No declarar cerrada la fase 3 todavía.** Está hecha la revisión individual de los 72 núcleos y una parte grande de la identidad local, el acabado de iglesias, los cultivos, los escaparates y la recuperación. Faltan requisitos esenciales que no deben pasar a la fase 7: los emblemáticos principales de Cartagena y La Manga citados, una intervención en los núcleos mayores aún sin nada propio, y una sesión válida en la Iris Xe con las cuatro versiones (fase 2, piloto, `31eb987` y la candidata) con los recorridos entre municipios.

**Propuesto para la fase 7:** variedad de alzados en los templos aproximados (cuando haya fotos), pavimentos de plazas secundarias, ornamentación, terreras, interiores de comercio, Catastro para Benifayó, maqueta del Peral cuando haya medidas.

**Estados por separado:** desarrollo — parcialmente completado; revisión artística — pendiente del usuario; validación técnica — SwiftShader hecha, Iris Xe pendiente; incidencias abiertas — pérdida de contexto (causa), 30 fps en Cartagena y La Manga; autorización de publicación — no solicitada.

# Fase 3: cierre territorial y validación (11/12)

Intervención de cierre de la fase 3, de alcance limitado, sobre `remaster/cabo-de-palos` desde `9c98bdc`. Commits:
`ab3464d` (lugares y núcleos prioritarios), `8051115` (banco de pruebas), `f0f28a5` (recuperación WebGL), `871080a`
(inventario, vegetación fuera de los pavimentos, fase 7 y documentación), `f202ecd` y `63ec961` (vías del tren) y el
commit de documentación final. **Último candidato de código: `63ec961`** (los commits posteriores solo cambian
documentación). Nada fusionado con `main`, nada desplegado, sin gastos; fases 4 a 8 sin empezar.

## Lugares prioritarios

Detalle, fuentes y limitaciones en TERRITORIAL_PLAN.md, sección 0. Resumen:

- **Calle Mayor**: pavimento propio (losa clara pulida, bandas transversales oscuras) en toda la calle y en la Plaza del
  Ayuntamiento, con el ancho medido hasta las fachadas.
- **Plaza de San Francisco**: losas con retícula, arboleda de seis ficus con copas unidas, bancos-jardinera de azulejo,
  Isidoro Máiquez y Augusto en sus nodos de OSM. El número de ficus es estimado (OSM solo tiene dos).
- **Paseo de Alfonso XII**: losas en el muelle y los paseos, Washingtonia en las filas junto a la calzada, Colón y Carlos III.
- **Zoco de La Manga**: conjunto encalado con teja, arcos en los lados exteriores y torre blanca (posición y altura estimadas).
- **Puerto Tomás Maestre**: boyas laterales del canal del Estacio y de la bocana con su destello nocturno. La luz del dique
  no está cartografiada y no se coloca.

Capturas reales (SwiftShader, `871080a`): `docs/img/f3g_lugares_prioritarios.jpg`.

## Núcleos

- Playa Honda, Playa Paraíso y El Mojón (San Pedro del Pinatar): paseo marítimo enlosado y farolas de farol en el
  trazado de OSM. Balsicas: andén de la estación sobre la vía. Capturas: `docs/img/f3g_nucleos_prioritarios.jpg`
  (Balsicas y El Estrecho en `63ec961`; el resto en `871080a`).
- Inventario final de los 72: **28 intervención específica, 10 aproximación, 20 identidad paisajística, 14 bloqueo**
  (antes 24/10/24/14). Sin templos genéricos como identidad y sin elementos inventados. Justificación por núcleo en
  `docs/nucleos.md`; evidencia visual de los 20 de identidad paisajística en `docs/img/f3g_paisaje_nucleos.jpg`.

## Correcciones artísticas limitadas

- **Vías del tren**: `data.rails` (89 km: Chinchilla–Cartagena y la línea métrica a Los Nietos) no se dibujaba y el
  inventario daba la vía como rasgo representado. Ahora: balasto, traviesas y carriles en el sombreador, una malla por
  celda de 1 km (+2-3 llamadas de dibujo; las cajas de carril de la primera versión costaban unos 40 MB y se quitaron).
- Sin vegetación dispersa sobre los pavimentos nuevos ni sobre las vías.
- Pavimentos de polígono invisibles: la fusión estática borraba su atributo de dibujo; ahora no se funden.
- Pavimento por debajo de la malla de suelo en plazas en cuesta: sigue la malla del trozo cercano y el bordillo.
- Dos núcleos homónimos (El Mojón) compartían rasgos de OSM en el inventario; corregido.
- Andén de Balsicas con la cara superior hacia abajo; corregido.

## Banco de pruebas

`src/bench.js` y `docs/BENCHMARK.md`. Se abre con `?bench` (y `&q=equilibrada` para fijar el perfil solo en esa carga) o
con un marcador en versiones antiguas. Cinco rutas (Cabo de Palos, Cartagena, La Manga, Campo de Cartagena y Los Alcázares)
con recorrido y cámara fija, hora y tiempo fijos, espera de carga y calentamiento, FPS y p50/p95/p99, tiempo de GPU si hay
`EXT_disjoint_timer_query_webgl2`, llamadas, triángulos, memoria, errores, resolución y perfil, y exportación JSON/CSV.
Invalida por pestaña oculta, congelación, hueco de suspensión (más de 1 s y de 5 veces la mediana), pérdida de contexto,
cambio de tamaño o de escala; **nunca por FPS bajos**. Probado aquí sin GPU (SwiftShader, sin publicar cifras): las cinco
rutas tienen camino, un bloqueo de 9 s invalida, un equipo a 1 FPS no, y el marcador funciona en `245e8d1`, `f853ab6` y
`31eb987`.

## WebGL

- Se mantiene la recarga con reanudación y los ajustes guardados intactos.
- **Freno anti-bucle**: con 3 pérdidas en primer plano en 5 minutos ya no recarga sola; para el bucle de dibujo y ofrece
  «Recargar en calidad baja (solo esta pestaña)» o «Recargar igual». Las pérdidas en segundo plano ya no bajan la calidad
  de la sesión (antes sí, al segundo aviso).
- **Alternativa segura** si WebGL no arranca: botón «Reintentar en calidad baja» (solo la pestaña).
- Cada pérdida queda en `mmd-gllog` con la acción tomada (`recarga`, `recarga al volver`, `freno`).
- **La causa de la pérdida de contexto del portátil sigue sin determinar**: la validación de la recuperación no la explica
  y sigue como riesgo antes de publicar.

## Validación final (SwiftShader, renderizado por software: no equivale a una GPU física)

Entorno: Chrome sin pantalla con ANGLE/SwiftShader, perfil equilibrado, servidor local, `63ec961`.

- Regresiones: 8/8 misiones arrancan con ruta; choques contra fachada en Cabo de Palos, Cartagena y La Manga (se detiene a
  1,98 / 4,57 / 2,44 m); GPS con ruta en las tres zonas; tráfico 55 coches, 53 en movimiento; modo foto entra y sale y
  oculta el HUD; seis teletransportes (montón JS 357–470 MB; antes `871080a` 348–461, `6f892ce` 340–453); 0 pérdidas de
  contexto; 0 errores.
- Carga y descarga de sectores: Cabo de Palos → Cartagena → La Manga, 52–54 trozos cargados en cada zona, sin errores;
  volver a Cabo de Palos deja el mismo número de trozos y la memoria vuelve a valores parecidos. Peatones: 90.
- Perfiles gráficos (cámara fija en Cabo de Palos): baja 159 llamadas, equilibrada 262, media 380, alta 451; ninguno con
  errores.
- Recuperación WebGL (tres pérdidas simuladas seguidas): 1.ª reanuda en el mismo sitio con la calidad guardada; 2.ª reanuda
  con «baja» solo en la pestaña; 3.ª activa el freno (sin recarga, botones); el botón seguro recarga y reanuda. El ajuste
  guardado no cambia en ningún paso. Sin errores. Sin WebGL: mensaje y botón de reintento.
- Puente del Estacio, teletransportes y modo foto: sin cambios de comportamiento (capturas y regresiones).
- Coste en los lugares tocados frente a `6f892ce` (mismo método, perfil equilibrado): Calle Mayor 391 → 403 llamadas
  (+3 % triángulos), San Francisco 350 → 360, Alfonso XII 373 → 387 (+9 % triángulos por las palmeras), Zoco 331 → 326,
  Tomás Maestre 262 → 263, Playa Honda 265 → 273. La memoria de estas mediciones sube y baja con la recolección de basura;
  la referencia estable son los teletransportes (+9 MB frente a `871080a`).

**Sin medición nueva en la Iris Xe.** El objetivo de 30 FPS medios en perfil equilibrado **no está verificado**: los
últimos datos válidos (`31eb987`, `docs/bench/irisxe_fase3e.txt`) daban 35–37 en Cabo, 23–29 en Cartagena y 27–29 en
La Manga. Ninguna cifra de este informe sale del portátil ni se atribuye al último candidato.

## Ajustes del portátil

Restaurados en raw.githack.com solo los valores cambiados por las pruebas: calidad «baja» y volumen 0,6
(`{"v":3,"quality":"baja","car":"calima","volume":0.6,"cycle":false}`), y borrado el progreso del banco anterior. No se
tocó nada más. La pestaña de pruebas antigua («Mar Menor Driver», commit `6f892ce`) está en un grupo de pestañas que
esta sesión no controla: hay que cerrarla a mano. La pestaña de Commons abierta para consultar fotos se quedó sin responder.

## Fase 7

Lista con la justificación en ROADMAP.md, «Fase 7: elementos aplazados desde la fase 3».

## Valoración crítica

- **Mejor:** los cinco lugares que se pedían ya se reconocen (pavimento de la Calle Mayor, la sombra de los ficus de San
  Francisco, las palmeras del muelle, la torre del Zoco, las boyas del Estacio); cuatro núcleos más con algo propio; la vía
  del tren existe por fin; hay una herramienta para medir en el portátil sin depender de mí; la recuperación WebGL no puede
  entrar en bucle.
- **Sigue mal o sin verificar:** 30 FPS en Cartagena y La Manga; la causa de las pérdidas de contexto; 44 núcleos sin
  elemento propio (20 de ellos justificados por el paisaje, 14 sin datos y 10 solo con templos genéricos); las figuras de
  las estatuas son volúmenes; los ficus son copas escaladas del árbol genérico; la torre del Zoco tiene posición estimada.

## Recomendación sobre el cierre de la fase 3

**Desarrollo de la fase 3: finalizado.** Lo que queda (fase 7) es acabado y no bloquea la fase 4.

**Revisión artística:** pendiente del usuario, con las capturas de esta sección y de las anteriores.

**Validación técnica:** completa en SwiftShader; **pendiente en GPU física**. Basta una sesión con el banco de pruebas
(`docs/BENCHMARK.md`) en la Iris Xe sobre `63ec961` y, para comparar, `31eb987`.

**Paso a la fase 4:** recomendado, sin esperar a la medición, porque la fase 4 (mundo abierto y libertad de movimiento)
no depende de esos números y el banco de pruebas permite detectar cualquier regresión en cuanto haya datos. La medición en
la Iris Xe y la causa de la pérdida de contexto quedan como **requisitos antes de publicar**, no antes de seguir
desarrollando.

**Autorización para publicar:** no solicitada. No se recomienda publicar hasta tener la medición válida en la Iris Xe.

# Fase 4, bloque 4.1: bajar del coche y andar (20/12)

Autorizada por el usuario el 20/12 («avances»). Sin fusión con `main` ni despliegue.

- `src/onfoot.js`: el protagonista usa el cuerpo articulado de los peatones con su propio aspecto; anda (1,75 m/s) y corre
  con Mayús o el freno de mano (5,6 m/s), con zancada, braceo e inclinación de carrera. Choca con edificios, árboles,
  farolas, coches aparcados, su coche y el tráfico; no entra en el agua; sube los bordillos sin saltos.
- **E** (o el botón «Bajar»/«Subir» sobre el velocímetro, que también sirve en pantallas táctiles; botón X del mando):
  baja con el coche casi parado por la puerta del conductor (si no cabe, por la otra o por detrás) y sube a menos de
  1,6 m del coche. Durante una misión no se puede bajar, para no romper sus etapas.
- Cámara al hombro que no atraviesa fachadas; el minimapa, la zona, la calle, los peatones, las sombras y la generación
  de tráfico siguen al jugador a pie; el tráfico frena ante él; el motor del coche aparcado se oye según la distancia.
- Pruebas (SwiftShader, sin GPU): 5 s andando = 8,4 m; 3 s corriendo = 16,5 m; 1.200 pasos corriendo contra fachadas en
  cuatro direcciones sin quedar nunca dentro de un edificio; subir lejos del coche se rechaza y junto a él funciona;
  regresiones del coche sin cambios (8/8 misiones, choques, GPS, tráfico 55/55, modo foto, teletransportes, 0 errores).
  Captura: `docs/img/f4a_a_pie.jpg`.
- Limitaciones: el cuerpo es el mismo modelo sencillo de los peatones; no se puede subir a otros coches; los coches no
  atropellan (el jugador se aparta); a pie no hay misiones. Son los bloques 4.2 a 4.4 de ROADMAP.md.

# Fase 4, bloques 4.2 y 4.3: subir a otros coches y atropellos (20/12, tarde)

- **Subir a otros coches** (E junto al coche, a menos de 1,6 m de su carrocería; el botón «Subir» aparece solo si se
  puede): coches aparcados (desaparecen de la fila: modelo lejano, glTF cercano, sombra y choque) y del tráfico, parados o
  a menos de 14 km/h. Se conduce un coche del mismo tipo y color (utilitario → Calima, berlina o familiar → Salitre,
  todocamino → Calblanque, monovolumen o furgoneta → Caldero). No se puede con la policía, coches de misión, autobuses,
  motos ni bicis; el aviso dice por qué. Coger un coche no cambia el coche guardado en tus ajustes.
- **El coche anterior se queda aparcado** donde lo dejaste, choca y el tráfico frena ante él; puedes volver a subir
  (conserva sus daños). Se guardan hasta tres; los que quedan a más de 400 m se retiran.
- **Atropellos**: un coche que llega al jugador a más de 9 km/h lo tira: sale despedido en la dirección del coche, rueda,
  queda tumbado y se levanta (2,2–4,4 s según el golpe); pierde salud (8 + 4,5 por m/s) y el coche se para 7 s. La barra
  de daños pasa a «Golpes» a pie y la salud se recupera despacio. Sin salud, vuelve junto a su coche.
- Pruebas (SwiftShader): coger un aparcado a 3,6 m (desaparece y sus choques también), volver al coche original, coger un
  utilitario del tráfico (sale del tráfico), atropello a 43 km/h (cae, −62 de salud, el coche se para, sale despedido
  12,6 m, se levanta) y caída sin salud con reaparición. Regresiones del coche sin cambios (8/8 misiones, choques, GPS, tráfico 55/55, modo foto,
  teletransportes 357–449 MB, 0 errores). Captura: `docs/img/f4b_atropello.jpg`.
- Limitaciones: no hay animación de abrir la puerta ni conductor que sale del coche robado; la policía no reacciona aún
  (fase 5); el cuerpo sigue siendo el modelo sencillo de los peatones (bloque 4.4).

# Fase 4, bloque 4.4: protagonista hecho en Blender (20/12, tarde)

- `tools/blender/protagonist.py` (Blender 5.3 por script, `pip install bpy`): cuerpo con modificador Piel sobre un
  esqueleto de vértices y subdivisión; cabeza, mandíbula, nariz, orejas, ojos, cejas, pelo, manos, cuello del polo,
  cinturón y zapatillas aparte; ropa por zonas (polo azul marino de manga corta, chinos, zapatillas blancas). Esqueleto
  propio de 17 huesos con pesos automáticos (cabeza, manos y pies con pesos fijos). Animaciones por fotogramas clave:
  reposo, andar, correr y caído. Exporta `assets/models/protagonist.glb` (6.060 caras, 397 KB). Sin recursos de terceros.
- En el juego (`src/onfoot.js`): se carga con GLTFLoader y AnimationMixer; reposo, andar y correr se mezclan según la
  velocidad y la cadencia sigue a la velocidad real (andar ≈ 1,4 m/s, correr ≈ 3,7 m/s por ciclo normal); en el suelo,
  «caído». Si el modelo no carga, se usa el cuerpo articulado anterior.
- Revisión en Blender (Cycles, render de comprobación) y en el juego: se corrigieron la rodilla que doblaba hacia delante,
  la inclinación de la carrera y la cara que se quedaba atrás por los pesos automáticos. Captura: `docs/img/f4c_protagonista.jpg`.
- Limitaciones: estilo sencillo de volúmenes suaves (no fotorrealista); manos sin dedos; no hay animación de levantarse
  (se endereza en 0,7 s), ni de abrir la puerta; los peatones siguen con el modelo antiguo.

# Fase 4 y 5: coche propio, conductor que huye, policía, caídas al agua y radio (20/12, tarde)

- **Brisa, coche propio en Blender** (`tools/blender/car_brisa.py` → `assets/models/car_brisa.glb`, unas 24.000 caras,
  ~860 KB): utilitario de cinco puertas inventado (sin marca ni logotipos), carrocería de subdivisión a partir de 15
  secciones, pasos de rueda recortados, ópticas, rejilla, retrovisores, tiradores, matrículas y ruedas con los nombres
  que espera `car.js` (giran y viran). Se elige en el garaje como un coche más. **Comparado en el juego con los modelos
  CC BY que ya había, el Brisa tiene menos detalle** (volúmenes más blandos, sin interior): se añade como coche extra y
  no sustituye a ninguno. Capturas: `docs/img/f4d_brisa_blender.jpg` y `docs/img/f4d_brisa_juego.jpg`.
- **El conductor sale y huye** al llevarte un coche del tráfico: aparece por la puerta del conductor, corre unos
  segundos alejándose (sin atravesar edificios) y después se va andando. **No hay animación de puerta**: los modelos
  CC BY son de una sola pieza, sin puertas separadas.
- **Policía que reacciona** (`src/wanted.js`), fuera de las misiones: llevarse un coche del tráfico o embestir a una
  patrulla suma una estrella (hasta tres). Por estrella aparece una patrulla más (estrellas + 1) a 140–220 m que te
  persigue con sirena, también a pie. Si te quedas parado o a pie con una patrulla a menos de 8 m durante 3 s, te
  detienen (multa de 300 € como aviso; no hay economía todavía). Si pasas 15 s + 5 s por estrella sin patrullas a menos
  de 250 m, las despistas. Durante una misión no se suman delitos.
- **Caídas al agua**: a pie, si pasas del muelle o la orilla al agua, caes y nadas (más despacio, sin correr) y sales
  por donde el borde queda a menos de 0,9 m. Captura: `docs/img/f4e_agua.jpg`. Siguen sin existir caídas desde azoteas
  o balcones: no hay sitios altos transitables.
- **Radio** (`src/radio.js`, tecla N o botón 📻): tres emisoras inventadas (Calima FM, house tranquilo; Onda Salinera,
  rumba con guitarra a ventilador y palmas; Faro 88, synthwave). **La música la compone y sintetiza el propio juego**
  en tiempo real con Web Audio: cada canción sale de una semilla (orden de acordes, motivo y variaciones) y cambia cada
  32 compases con un título inventado. Ninguna grabación ni canción de terceros. A pie suena lejos y apagada.
  Comprobación: render sin conexión de 20 s por emisora sin saturar (pico 0,29–0,33). Es música sencilla de
  sintetizador, no comparable a canciones comerciales actuales; esas solo se podrían usar con licencia.

# Fase 6, primer bloque: misiones «Encuentra a…» (20/12, noche)

- Tres misiones nuevas en el menú: **Encuentra a Lucía** (Cabo de Palos → un hotel de La Manga), **Encuentra al abuelo
  Paco** (Los Alcázares → San Javier) y **El turista despistado** (Cartagena → el puerto). Pasos: llegar en coche a la
  zona; bajarse (E) y buscar a pie, con 5 minutos, a la persona descrita por su ropa y su pelo dentro de unos 70 m;
  hay otras tres personas parecidas (comparten una o dos prendas) que, si les hablas, te dan una pista; al encontrarla,
  te sigue andando (o corriendo si se queda atrás) hasta el coche, se sube y la llevas a su destino.
- Hablar = acercarse a menos de 2,2 m a pie. Durante estas fases sí se puede bajar del coche; en el resto de cada
  misión, no. Las personas de la misión no desaparecen por distancia y se retiran al acabar o abandonar.
- Comprobado sin GPU (SwiftShader): las tres misiones colocan a las 4 personas en la acera (ninguna dentro de un
  edificio ni en el agua); la de Lucía, completa de principio a fin (pista de la persona equivocada, encuentro,
  seguimiento, subida al coche y llegada). Con SwiftShader el juego va más lento que el reloj real (1,1 s de juego en
  6 s), así que las pruebas de seguimiento se miden en tiempo de juego. Captura: `docs/img/f6a_encuentra.jpg`.
- Limitaciones: la persona buscada usa el cuerpo sencillo de los peatones (no el del protagonista); no hay diálogos
  hablados ni animación de subir al coche (desaparece junto a la puerta); la zona de búsqueda no se dibuja en el minimapa.

# Garaje y pruebas previas a la fase 5 (20/12)

En `cf32f12`, empezar «Encuentra a Lucía» cambiaba el favorito de Calima a Brisa incluso al abandonar la misión.
Ahora solo el botón de selección del garaje escribe la preferencia. El coche que se conduce puede seguir siendo el
de la misión hasta cambiar de vehículo. No se puede deducir ni restaurar una elección sobrescrita en versiones anteriores.

- Chromium con SwiftShader, sin fuentes externas y con perfiles de prueba aislados. El escenario 03 en calidad baja
  eligió el Brisa, tomó un Calima aparcado, volvió al propio y tomó un Calima del tráfico. El favorito se mantuvo.
  La reaparición se comprobó dejando el último paso de la caída al bucle de juego.
- Regresión equilibrada en `tools/tests/results/regresion_2026-12-20_garaje.json`. Arrancaron 11/11 misiones sin cambiar
  el favorito, GPS de 39/237/593 puntos, 53 de 55 vehículos en movimiento, modo foto correcto, 324–361 MB de memoria JS
  tras los teletransportes, sin errores ni pérdidas de contexto. No se ejecutó la aceleración opcional de toda la flota.
- Con W durante 6 s de reloj el coche no alcanzó la pared. La comprobación complementaria con 6 s simulados de física
  contra edificios sí registró tres impactos, a 1,97 m del centro del coche a la fachada, sin cruzarla.
  Esta segunda prueba aísla los muros de los demás obstáculos. Queda pendiente medir en la Iris Xe.

# Fase 5.1 — Autobuses y paradas (21/12)

El autobús circulaba 45 segundos y frenaba durante nueve en cualquier punto. Ahora `src/busstops.js` relaciona las
paradas de `data/territory.json` con las calles y su sentido de marcha. Usa la orientación hacia la calzada, el ancho
de vía y el espacio para la puerta delantera. El cálculo se hace al construir el tráfico. El autobús anticipa el siguiente
tramo, frena, espera detenido con las puertas abiertas y continúa. Solo se conserva el temporizador antiguo si no hay
paradas asociadas. Al generar el tráfico inicial se busca una aproximación próxima dentro del cupo de vehículos.

- `src/traffic.js` deja más separación delante y detrás de un autobús. `src/parked.js` reserva el bordillo en las filas
  de coches de la calle. Coches y jugador a pie chocan con el poste, el banco y los paneles de la marquesina.
- `src/fleet.js` aporta cabina, parabrisas, conductor, lunas, parrilla, retrovisores, letrero ámbar y luces.
  Las cuatro hojas correderas comparten una malla instanciada. El parabrisas comparte las matrices de la carrocería.
- `src/territoryprops.js` añade el banco de listones, cristales con franjas, cubierta, poste y planos de entorno con la
  posición marcada. Se usan nombres de calles o lugares reconocidos y un rótulo genérico para las demás paradas.
  Los paneles comparten una textura por trozo, liberada al descargarlo.

## Comparación en Cala Flores

Capturas del juego con SwiftShader en calidad equilibrada. La primera pareja tiene la misma cámara y hora.
Para ver el autobús se preparó la circulación y se usó el modo foto.

| Antes | Después |
|---|---|
| ![Marquesina anterior](img/f5a_cala_antes.jpg) | ![Marquesina y plano](img/f5a_cala_despues.jpg) |
| ![Cabina de día](img/f5a_bus.jpg) | ![Puertas abiertas desde la acera](img/f5a_bus_lado.jpg) |

[Frontal e iluminación de noche](img/f5a_bus_tarde.jpg)

## Pruebas y límites

El escenario 12 comprobó en Chromium la generación a 236 m del punto de prueba de Cabo de Palos y el choque a pie
contra el banco de Cala Flores. En ambos sentidos de la calle, con el autobús y el turismo de prueba, el error longitudinal
respecto al punto de parada fue de 0,19 m, la separación mínima aproximada entre vehículos fue de 2,98 m y el hueco
entre hojas de 0,83 m. En pasos de 0,05 s transcurrieron 9,1 s desde la parada hasta el arranque, con las puertas ya cerradas.
Se comprobó también que no se detiene por la parada del sentido opuesto.

Se asociaron 588 de 744 paradas. Las 156 restantes se representan sin parada automática. La asociación indica
compatibilidad geométrica, sin garantizar que cada punto reciba tráfico. No hay itinerarios ni horarios de línea.
La posición y el aspecto son aproximados. El autobús se detiene dentro del carril, sin apartarse en una dársena.
El conductor es sencillo y fijo, las puertas dan a un hueco simulado y todavía no hay pasajeros ni interior transitable.
Los edificios del fondo siguen teniendo un nivel de detalle desigual. La comparación visual no acredita rendimiento en una GPU.

La [regresión de autobuses](../tools/tests/results/regresion_2026-12-21_autobuses.json) en Chromium con SwiftShader
en perfil equilibrado conservó el Brisa y los 39, 237 y 593 puntos de las rutas. Arrancaron 11 de 11 misiones.
Circularon 53 de 55 vehículos, igual que en la prueba anterior. La memoria JS osciló entre 323 y 362 MB frente a 324–361 MB.
El modo foto volvió a la conducción. Hubo tres impactos con pasos de física controlados y ninguno en los seis segundos
de reloj. Sin errores ni pérdidas de contexto. No se ejecutó el barrido opcional de aceleración de todos los coches.

# Fase 5.2 — Señalización local y pasajeros

## Qué cambia en la calle

Al acercarse a una parada se ve el pictograma de autobús y el topónimo de la zona. La relación entre los nombres
de OSM y las [líneas 43](https://www.transportesurbanoscartagena.es/tiempos-de-espera/linea/43) y
[44](https://www.transportesurbanoscartagena.es/tiempos-de-espera/linea/44) se define en `src/busstops.js`.
Son 26 puntos del mapa, incluidas las dos aceras cuando existen. El juego comprueba también la zona para evitar
rotular una plaza homónima de otro municipio. Algunos servicios tienen variantes, así que los números identifican
líneas que pasan por la zona y no indican la frecuencia ni la dirección de la siguiente expedición.

| En el mapa | Líneas representadas |
|---|---|
| Playa Honda, Playa Paraíso y Cala Flores | 43 |
| Cabo de Palos, Los Geranios, La Gola, Plaza Cavanna, Plaza Bohemia, Zoco y Pedruchillo | 43 y 44 |
| Playa Príncipe, Puerto Tomás Maestre, Puente del Estacio y Veneziola | 44 |

Las marquesinas de La Manga tienen bandas azules en los cristales. El plano indica el norte y la posición de la parada.
En las zonas identificadas, el plano usa la costa del juego y dos colores para las aguas de la laguna y del Mediterráneo.
La textura por parada pasa de 384 × 192 a 512 × 256 píxeles. Se mantiene una textura compartida por trozo.
Los autobuses generados en La Manga llevan carrocería verde durante todo su recorrido. El frontal muestra «BUS»
porque el tráfico escoge los giros dinámicamente. Véanse las [referencias visuales y limitaciones](ASSETS.md#fase-52--señalización-local-y-pasajeros-2112).

| Cala Flores, misma cámara y luz que en el bloque 5.1 | Plaza Bohemia |
|---|---|
| ![Placa de la línea 43 y plano de Cabo de Palos](img/f5b_cala.jpg) | ![Líneas 43 y 44 y plano de La Manga](img/f5b_bohemia.jpg) |
| ![Poste en la acera opuesta de Cala Flores](img/f5b_poste.jpg) | ![Pasajera que se acerca a la puerta mientras otra espera](img/f5b_pasajeros.jpg) |

## Comportamiento y prueba

Los pasajeros ocupan plazas del cupo de peatones. Pueden esperar en un máximo de cuatro paradas cercanas.
La densidad depende de la hora del juego y de si hay cubierta documentada. Cada persona comprueba el sentido,
la parada atendida y la apertura de puertas antes de caminar. Si se interrumpe la maniobra, intenta volver a su sitio.
Tras el embarque se deja pasar un minuto de simulación antes de formar una nueva cola en esa parada.

El escenario 13 se ejecutó en Chromium con SwiftShader, perfil equilibrado, en pasos de 0,05 s. En Cala Flores
subieron dos personas a los 2,25 y 3,40 s desde la detención. La de la acera opuesta siguió esperando.
No reapareció la cola de inmediato. Se comprobó el color de un autobús creado en Plaza Bohemia, las tres combinaciones
de líneas y dos casos sin número. Las capturas son de escenas preparadas en modo foto.

La subida termina al alcanzar el peldaño y el personaje se retira de la escena. El autobús no tiene interior
transitable, bajada de pasajeros ni opción de viaje para el jugador. Los peatones conservan los cuerpos sencillos
del juego. La forma de las marquesinas, las franjas y la disposición de los rótulos son interpretaciones.
El nivel de detalle de edificios y aceras del fondo sigue siendo desigual.

## Regresión antes de ajustar la acera

En la [prueba en calidad equilibrada](../tools/tests/results/regresion_2026-12-21_pasajeros.json) con Chromium
y SwiftShader arrancaron 11 de 11 misiones, el Brisa siguió guardado y se movieron 53 de 55 vehículos.
Se mantuvieron las rutas de 39, 237 y 593 puntos. El modo foto ocultó la interfaz y volvió a la conducción.
Se registraron cero errores y cero pérdidas de contexto. La prueba opcional de aceleración de cada coche quedó fuera.

El ensayo de seis segundos de reloj no produjo impactos. En Cartagena la velocidad máxima registrada fue 0 km/h.
El ensayo independiente con pasos de física controlados sí registró los tres impactos, con 1,97 m de distancia
mínima del centro del coche a la fachada en cada caso. El ensayo de reloj por sí solo resulta inconcluyente.

En seis teletransportes, la memoria JS osciló entre 324 y 362 MB frente a 323–362 MB en 5.1. El máximo observado
de geometrías pasó de 536 a 562 y el de texturas de 144 a 163. Las muestras dependen de la carga de cada zona.
Falta medir en la Iris Xe con `?bench&q=equilibrada` antes de publicar.

## Ajuste de la acera en Plaza Bohemia

En la primera revisión de Plaza Bohemia la losa ocultaba los zapatos.
Dos rayos verticales en los puntos de espera midieron la superficie visible 21,8 y 21,5 cm por encima del
suelo usado por los personajes. La triangulación original unía puntos alejados del contorno sin seguir el relieve.
Ahora `src/sidewalks.js` divide las aristas de más de 4 m que pasan a menos de 5 m de una parada y calcula
la altura de los nuevos vértices. La base de hormigón sigue la pendiente y comparte la malla de los rótulos.
La rejilla de colisión, la altura del bordillo y la posición de las paradas se conservan.

Se contó la geometría de las aceras de los 258 trozos que tienen paradas y polígonos de acera. La generación
aislada en Node con el mapa local, sin dibujar ni calcular la rejilla, pasó de 3.920.316 a 4.032.849 triángulos
en el conjunto de esos trozos (+2,87 %). La cifra incluye trozos que están muy alejados entre sí.
La carga real depende de los trozos activos. El ajuste es local y no garantiza que todas las aceras del mundo
coincidan con el terreno, especialmente en límites de trozos o junto al bordillo.

El escenario 14 mide el centro de la parada, los dos puestos de la cola y dos puntos hacia el bordillo.
Con la corrección, la mayor diferencia absoluta fue de 0,3 mm entre acera y suelo en esos cinco puntos.
El límite de 4 cm de la prueba sirve para detectar si vuelven a ocultarse los zapatos. No mide la precisión
de los datos geográficos respecto al terreno real. Al preparar la [captura del autobús de La Manga](img/f5b_manga_bus.jpg)
se comprobó también que los dos viajeros subían y el vehículo reanudaba la marcha.

## Regresión final con aceras y base adaptadas

Se repitieron los escenarios 12, 13 y 14 y la [batería de regresión](../tools/tests/results/regresion_2026-12-21_aceras.json)
en Chromium con SwiftShader y calidad equilibrada. Arrancaron las 11 misiones, sin cambios de favorito.
Circularon 53 de 55 vehículos. Se conservaron las tres rutas GPS y el modo foto. El ensayo corto avanzó en las
tres ciudades sin alcanzar la pared y el de física registró tres impactos, a 1,97–1,98 m del centro del coche.
La memoria JS registrada fue de 323–363 MB frente a 324–362 MB antes del ajuste. Los máximos de geometrías
y texturas fueron 557 y 154. Sin errores de página ni pérdidas de contexto. No se midió la GPU física.
