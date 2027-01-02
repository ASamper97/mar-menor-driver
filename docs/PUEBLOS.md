# Cómo se hace reconocible un pueblo

El motor es el mismo para todos. Lo propio de cada pueblo vive en **una ficha**, `data/pueblos/<id>.json`, y en sus modelos de Blender. Añadir o mejorar un pueblo no toca el código.

## Pasos

1. **Mirar.** Fotos de calle y de los edificios que identifican al pueblo: web municipal, Wikimedia Commons, Panoramax, prensa. Son solo referencia: no se copian al repositorio ni se usan como textura. Se apunta página, fecha y, si consta, autoría y licencia. Nada de Google Street View.
2. **Situar.** `python3 tools/pueblo.py plano salida.jpg x z medio` dibuja la foto aérea oficial con los edificios numerados, las calles y las coordenadas del juego. `edificio <n>` da la planta y la altura; `coord` pasa de grados a metros.
3. **Alturas.** `python3 tools/lidar.py` mide los edificios de todo el mapa con el LIDAR del IGN y apunta en `data/alturas.json` los que el catastro da claramente más bajos: una planta entera en viviendas, dos metros en naves y edificios públicos. `--mira <id>` enseña los de un pueblo sin escribir.
4. **Foto fina.** `python3 tools/orto_fina.py <id>` baja la ortofoto del casco a 0,5 m por píxel y le quita las sombras. Da el suelo de patios, parques y solares, y las cubiertas.
   Lo primero, `python3 tools/anchos.py` mide cada calle de bordillo a bordillo (`data/anchos.json`) y `python3 tools/anchos.py aceras` recorta las aceras que quedan debajo; solo ensancha, respeta lo puesto a mano en las fichas, y deja el ancho del mapa donde la sombra o los árboles no dejan ver. Después, `python3 tools/real.py` lee la foto a 0,25 m y apunta lo que se ve: cada árbol con su copa, cada coche aparcado fuera de la calzada, las explanadas asfaltadas y qué edificios tienen teja y hacia dónde va la cumbrera. `python3 tools/real.py aceras` mide el color de la acera de cada calle, pegado a las casas, y le da su pavimento (`acerasVistas`). Por último, `python3 tools/realidad.py`.
   Y al final, la pintura: `node tools/rutas.js` apunta por dónde pasa el camión y `python3 tools/marcas.py <rutas.json>` baja el vuelo de 5 cm por píxel (IGN, agosto y septiembre de 2022), lo casa con la ortofoto cuadro a cuadro, encuentra los pasos de cebra y las hileras de palmeras, y suma lo leído a ojo en `tools/marcas_vistas.txt`: pasos elevados, líneas de detención, centrales, flechas, STOP, límites, carril bici, isletas, aparcamiento en batería, apartaderos de autobús, asfalto que el mapa no trae (`F`), y en qué lado aparca la gente y cuánto mide la calle (`N`). `marcas.py <rutas.json> hojas <id> carpeta` prepara las hojas para leer. Escribe `data/marcas.json` y recorta las aceras, así que después toca `pueblo.py plazas <id>`. En las calles que salen ahí el juego pinta **solo** lo que se ve; en el resto sigue la regla general.
5. **Plazas y calles.** Contorno, pavimento, color y dirección de cada plaza (`pavimentos`) y pavimento de las calles principales (`aceras`). El contorno se calca de la foto aérea, de bordillo a fachada, y `python3 tools/pueblo.py plazas <id>` construye la plaza enrasada con la acera: recorta calzadas y edificios. Se repite cada vez que cambian `pavimentos`.
6. **Árboles.** Los que se cuentan en la foto aérea, uno a uno (`arboles`: x, z, tipo; 0 copa redonda, 1 palmera). `python3 tools/pueblo.py copas <id>` mide después el diámetro de cada copa en esa foto y apunta el porte.
7. **Edificios singulares.** De cuatro a seis obras en Blender (`tools/blender/lugares_<id>.py`), sobre su planta catastral. `python3 tools/pueblo.py lugares <id>` las apunta en la ficha.
8. **Edificios corrientes de la ruta.** Los que se ven en foto llevan su estilo y color reales (`fotos`). Luego, `python3 tools/realidad.py`.
9. **Ruta.** `ruta.via` pasa por delante de todo lo anterior: puntos `[x, z]` sobre calles por las que cabe el camión.
10. **Comparar.** `node tools/captura.js libre <id> "x,z,alto,tx,talto,tz,fov"` desde el mismo punto de la foto, y `ruta` para verlo como en el móvil. Se corrige hasta que alguien del pueblo lo reconozca sin leer el nombre.
11. **Amueblar.** Con las fotos de cada plaza delante, los bancos, farolas antiguas, macetas, setos, terrazas y estatuas van en `adornos`. El sitio se lee en la foto aérea cuando se distingue; si no, se reparte como en la foto de calle y se dice que es estimado.
12. **Comprobar.** `python3 tools/pueblo.py revisa <id>`, el ciclo de mejora (`docs/CICLO.md`) y la tabla de dato y estimación en `docs/pueblos/<id>.md`.

## La ficha

| Clave | Qué es |
|---|---|
| `centro`, `radio` | centro del casco [x, z] y alcance en metros |
| `acera` | pavimento de las aceras: un tipo o un reparto por barrios `{tipo: peso}` |
| `aceras` | `[{tipo, calles: [nombres]}]`: calles con un pavimento propio |
| `acerasVistas` | `{tipo: [calles]}`: pavimento por el color medido en la ortofoto; lo escribe `tools/real.py aceras`. `aceras`, mirado en foto de calle, manda |
| `pinares` | `[x, z, radio]`: los árboles que la ortofoto enseña ahí son pinos |
| `suelo`, `angulo` | pavimento por defecto de plazas sin definir y su dirección en grados |
| `tipos` | pavimentos propios: `{a, b, c, pieza: [largo, ancho], patron, pulido, cada, ancho}`; `a`, `b` y `c` son el color visto al sol en la foto |
| `pavimentos` | `[{nombre, tipo, angulo, poly: [[x, z], …], dato, marca}]`; `marca: false` cambia el dibujo sin pavimentar de nuevo; `losa: false` la deja a ras de suelo (las de `terrizo` ya lo están) |
| `arboles`, `quitaArboles` | `[x, z, tipo, porte, especie]` (porte opcional: 1 es un árbol corriente, 2 un ficus o pino grande; especie opcional: ficus, naranjo, morera, datilera, washingtonia, pino, `ficusG` (monumental, de tronco múltiple: copa de 15 m con porte 1) o `ficusM` (de calle, podado en mesa: 4,4 m de ancho); para darla, el motor corre el árbol hasta 3,5 m) y zonas `[x, z, radio]` de las que se quitan los del mapa |
| `quitaMuros` | zonas `[x, z, radio]` sin la muralla genérica, porque allí hay una modelada |
| `derribos` | números de edificios que el catastro aún dibuja y ya no existen; los oculta el `quita` de una obra |
| `alturas` | `{número: metros}`: altura de un edificio que el catastro tiene mal |
| `choques` | `{obra: [[[x, z], …], …]}`: base de las obras sin edificio de catastro, para que el camión no las atraviese |
| `farolas` | `[x, z, rumbo]`: farolas de plazas y paseos; el rumbo del brazo, en grados, se puede omitir |
| `adornos` | `{pieza: [[x, z, rumbo, alto], …]}`: mobiliario y plantas (piezas, abajo); rumbo hacia donde mira, 0 norte y 90 este; `alto`, opcional, en metros sobre el suelo |
| `quitaFarolas` | `[x, z, radio]`: farolas del mapa que no existen, tapan un monumento o pisan el giro del camión |
| `modeloFarolas` | `[x, z, radio, pieza, rumbo]`: las farolas del mapa de esa zona toman ese modelo |
| `velas` | obras de toldos: la tela que queda entre la cámara y el camión se vuelve transparente |
| `margenes` | `{edificio: metros}`: pavimento alrededor de una obra (32 si no se dice) |
| `lugares` | obras de Blender; lo escribe `tools/pueblo.py lugares` |
| `fotos` | `{edificio: [estilo, color, zócalo, bajo, cubierta, fuente]}`; color por nombre (`PAL` en `tools/realidad.py`) o `#rrggbb`; bajo 0 vivienda, 1 portal y cochera, 2 comercio; cubierta 0 azotea, 1 a cuatro aguas, 2 y 3 a dos aguas |
| `ruta` | `{objetivo, hora, tiempo, cubos, texto, inicio, via, principal, servicio}`; `principal: true` deja recoger también en calles de primer orden y `servicio: true`, en vías de servicio de 3,5 m o más |
| `anchos` | `[x, z, metros]`: ancho medido en la ortofoto para la calle que pasa por ese punto |
| `filas` | `[x0, z0, x1, z1, rumbo, plazas]`: fila de coches aparcados en batería, de un extremo al otro |
| `orto` | trozos de foto fina; lo escribe `tools/orto_fina.py` |

Patrones: `damero`, `rompejunta`, `recto`, `bandas` (fondo `a` con cinta `b` de `ancho` metros cada `cada`), `tacos` (baldosa hidráulica) `plazas` (rayas de aparcamiento; `pieza[0]` es el ancho de la plaza), `hex` (hexágonos; `pieza[0]` es el ancho entre caras), `terrizo` y `cesped` (lo toma solo cualquier tipo que empiece por `cesped` o `jardin`). Tipos comunes: ver `TIPOS` en `src/pueblos.js`.

## Muebles de plaza

`python3 tools/blender/adornos.py` modela todas las piezas en un solo archivo, `assets/models/lugar_adornos.glb`, y `src/adornos.js` las junta por manzanas de 110 m: una llamada de dibujo por manzana, con las hojas solo de cerca. Las piezas grandes cuentan como obstáculo para el camión. `tools/pueblo.py revisa` avisa si alguna cae en la calzada.

- Farolas: `farola_villa`, `farola_brazos`, `farola_flores`, `farola_cuatro`, `farola_disco`, `farola_naranja`, `farola_gv`, `farola_globo`, `farola_parque`, `farol_pared`.
- Asientos y terrazas: `banco_forja`, `banco_piedra`, `banco_bloque`, `terraza`, `sombrilla_roja`, `sombrilla_blanca`, `toldo_rojo`, `toldo_azul`.
- Plantas: `maceta_boj`, `maceta_flores`, `tiesto_flores`, `macetero_madera`, `macetero_cubo`, `macetero_cajon`, `jardinera_ladrillo`, `seto`, `seto_alto`, `flores_rojas`, `flores_mixtas`, `lantana`, `mata`, `agave`, `palmito`, `yuca`.
- Lo demás: `quiosco`, `buzon`, `bolardo_f`, `baranda`, `ancla`, `minero`, `banderas`, `parasol_luz`, `marquesina_coches`, `semaforo_arco`, `aparcabicis`.

Para una pieza nueva, una función con `@pieza` en `adornos.py`; si es un obstáculo, su radio en la tabla `CHOCA` de `src/adornos.js`.

## De dónde sale cada dato

| Dato | Fuente | Qué da |
|---|---|---|
| Calles, usos, nombres | OpenStreetMap (ODbL) | trazado, sentido, ancho, parques, comercios |
| Planta de edificios | Catastro | contorno y número de plantas |
| Altura de edificios | PNOA-LiDAR, edificación a 2,5 m (`wcs-mds.idee.es`, CC BY 4.0 scne.es) | altura medida; vuelo de la primera cobertura, hacia 2009 |
| Relieve | MDT05 del IGN | comparado con el LIDAR de terreno a 2 m en seis cascos: diferencia típica de 0,14 m o menos, no hace falta cambiarlo |
| Árboles, coches aparcados, asfalto fuera de la calzada, teja o azotea, color de la acera | ortofoto PNOA a 0,25 m, con `tools/real.py` (`data/real.json`, `data/tejados.json`) | lo que había el día del vuelo; la especie del árbol no se distingue |
| Ancho de las calles | ortofoto PNOA a 0,25 m, con `tools/anchos.py` | de bordillo a bordillo, ± 0,5 m; un coche claro aparcado puede acortarlo |
| Suelos y cubiertas | ortofoto PNOA | color y sitio |
| Bancos, papeleras, especie de árboles | OpenStreetMap, con `tools/osm.py` | sitio real; lo que cae en calzada o dentro de una casa se descarta |
| Planta de residuos | resolución ambiental de la CARM y OpenStreetMap | sitio real de la descarga |

Por la fecha del vuelo, el LIDAR solo se usa para subir alturas: si da menos que el catastro, lo normal es que la casa sea posterior. La nube de puntos de la tercera cobertura (2022-2025) es más densa y reciente, pero el Centro de Descargas del CNIG pide una verificación humana: hay que bajarla a mano.

## La descarga

Cartagena y La Manga, que es término suyo, descargan en la planta de El Gorguel. San Pedro, San Javier, Los Alcázares, Torre-Pacheco y La Unión, en el Centro de Gestión de Residuos de San Javier. `tools/viajes.js` calcula el camino y lo guarda en `data/viajes.json`; hay que repetirlo si cambia la última parada de una ruta o el trazado de las calles. Un pueblo sin camino guardado descarga en la zona industrial más cercana.

El sitio es real. El camino es el más corto apto para camión, no el itinerario del servicio, que no es público. Tampoco lo son las calles que recoge cada camión: las rutas del juego son inventadas sobre calles reales. Como el viaje es de 9 a 31 km, el juego deja saltar hasta los últimos 700 m.

### Las dos plantas

Cada planta tiene su ficha, como un pueblo (`data/pueblos/planta_*.json`), con tres claves propias:

- `trozos`: lista de trozos `"i,j"` con ortofoto fina, cuando no se quieren todos los del radio.
- `firme: true` en un pavimento: solera continua. Se pinta encima del suelo del mapa y ahí no crecen matas.
- `tipos`: pavimentos propios (`hormigon`, `zahorra`).

Las naves se hacen en `tools/blender/lugares_plantas.py`. Las balas, montones, cribas, palas, focos y vallas son piezas de `tools/blender/adornos.py`, con su obstáculo en `src/adornos.js`.

Situación, planta y altura de las naves salen de la ortofoto y del LIDAR. Colores de fachada, puertas, interiores y maquinaria son estimación: no hay foto de calle con licencia libre.

## La carretera entre pueblos

- Tendidos eléctricos: `tools/lineas.py` saca torres y cables de OpenStreetMap a `data/lineas.json`. El sitio es el real; la forma y la altura de la torre, las corrientes para su tensión.
- Quitamiedos e hitos de arista: `src/carretera.js` los deduce. Hay quitamiedos donde la cuneta cae más de 1,25 m y en la mediana de las autovías, e hitos cada 50 m. Son un criterio, no un inventario.
- Aceras: `tools/aceras_campo.py` quita las que no tienen un núcleo de casas cerca. Hay que repetirlo si se vuelve a generar `data/sidewalks.json`.

## La noche

`src/noche.js` da a los sombreadores las ocho farolas más cercanas, para que alumbren suelo, aceras, árboles y lluvia, y pinta un halo en las demás hasta 230 m. El resplandor del cielo depende de cuántas farolas hay alrededor.

## Regla de honradez

Lo que sale de una foto o de un dato oficial se marca como tal. Lo que se deduce se dice que es estimación. No se copian marcas ni logotipos reales, ni caras, ni matrículas.
