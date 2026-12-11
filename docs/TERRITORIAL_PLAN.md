# Plan territorial de Mar Menor Driver

Inventario de todo el territorio incluido en el mapa actual. Es la base de la extensión de la fase 3 (bloques 3.7 a 3.12). Se actualiza con cada intervención.

**Límites del mapa:** latitud 37,55–37,86 y longitud −1,03 a −0,68, es decir unos 30,8 × 34,3 km. El origen del juego está en 37,705 N, 0,855 O, con x hacia el este y z hacia el sur, en metros. Los límites no se han ampliado.

**Fuentes:**
- `data/world.json`: OpenStreetMap y Catastro; 449 lugares con nombre, 179.604 edificios, áreas y puntos de interés.
- Extracto de OpenStreetMap de la Región de Murcia: límites municipales (`admin_level=8`), patrimonio, mobiliario y espacios protegidos.
- Capturas reales del juego.

No se afirma la presencia de ninguna localidad sin haberla comprobado en estos datos.

## 0. Fase 3, cierre territorial y validación (11/12)

Herramientas: `tools/plazas.py` → `data/plazas.json` → `src/plazas.js` (lugares prioritarios y núcleos prioritarios) y
`tools/nucleos.py` (inventario). Las fuentes y la confianza de cada pieza están en `data/plazas.json` (`conf`).

### Los cinco lugares prioritarios

| Lugar | Qué se ha hecho | Fuente | Limitaciones |
|---|---|---|---|
| Calle Mayor de Cartagena | Pavimento propio en toda la calle peatonal y la Plaza del Ayuntamiento: losas claras pulidas a matajunta con bandas transversales oscuras; ancho medido hasta las fachadas | OSM 61494371 y 1563212384 (peatonal, losas); fotos de Commons de la calle | El dibujo exacto de las bandas es estimado. Sigue siendo peatonal: no se conduce por ella |
| Plaza de San Francisco | Pavimento de losas grandes con retícula; arboleda de seis Ficus macrophylla con copas unidas y troncos múltiples; bancos-jardinera de azulejo azul y blanco; estatua de Isidoro Máiquez (1927) a un lado y Augusto en sus nodos | OSM 359184916, 2815864439/41, 2797855146, 6095916593; Región de Murcia Turismo; fotos de Commons | Seis ficus es un número estimado de las fotos (OSM solo tiene dos); las figuras son volúmenes sin rasgos, no reproducciones |
| Paseo de Alfonso XII | Losas en las áreas peatonales del muelle y en los paseos; las dos filas de árboles junto a la calzada pasan a Washingtonia; Colón (mármol) y busto de Carlos III en sus nodos | OSM 1468605903, 1563440218, 370572920, 338459042, 626073913, 2797855141; itrem.carm.es (Washingtonia de la Muralla del Mar); foto CC0 | Especie por fila, no árbol a árbol |
| Zoco de La Manga | 22 edificios comerciales encalados con teja, arcos de medio punto en los 43 lados exteriores y torre blanca almenada | edificios de world.json junto a la Plaza del Zoco (OSM 552463532) y las paradas «Zoco»; foto «Alcazaba Zoco» de Commons | Posición exacta y altura de la torre (24 m) estimadas |
| Puerto Tomás Maestre | Diez boyas laterales IALA A (rojas a babor, verdes a estribor) del canal del Estacio y de la bocana, con su grupo de destellos de noche; el puerto, los pantalanes y el Estacio ya existían | OSM (seamark), avisos a navegantes | La luz verde del morro del dique no está cartografiada: no se coloca |

Restricciones respetadas: la Calle Mayor, la Plaza de San Francisco y el muelle siguen siendo peatonales (sin tráfico).
Capturas: `docs/img/f3g_lugares_prioritarios.jpg`.

### Núcleos prioritarios

| Núcleo | Intervención | Fuente |
|---|---|---|
| Playa Honda | Paseo marítimo enlosado (637 m) con farolas de farol negras | OSM 194986657; carta de servicios municipal; foto «Amanecer en el Mar Menor» |
| Playa Paraíso | Paseo marítimo enlosado (637 m) con farolas | OSM 240050725 |
| El Mojón (San Pedro del Pinatar) | «Paseo Marítimo Mojón» enlosado en claro con farolas negras | OSM 212723453; fotos «MOJON001-005» |
| Balsicas | Andén de la estación de Balsicas-Mar Menor (0,55 m, borde de seguridad amarillo) | OSM 1116618492; Wikipedia |

No se ha usado ningún templo genérico como identidad. En Balsicas quedan sin hacer, por falta de datos verificables, la
locomotora monumento (modelo sin verificar), el Castillo de Ros (casona con torre almenada en la C/ Clemente Canto: sin
planta identificable) y el busto de la Plaza Párroco Andrés Cánovas (sin posición).

### Inventario final de los 72 núcleos

| Estado | Núcleos | Qué significa |
|---|---|---|
| intervención específica | 28 | al menos un elemento propio con fotos o fuentes citadas |
| aproximación | 10 | solo elementos genéricos de OSM (templo con alzado sencillo, fuente); no cuentan como identidad |
| identidad paisajística | 20 | su carácter es el paisaje ya representado; justificación por núcleo y captura |
| bloqueo | 14 | sin datos: representación rural genérica y anotado lo que falta |

Antes de esta tanda: 24 documentados, 10 aproximados, 24 de paisaje y 14 bloqueados. Pasan a intervención específica
Playa Honda, Playa Paraíso, El Mojón (San Pedro del Pinatar) y Balsicas. No se han inventado elementos para mover la
estadística: las 38 restantes siguen como estaban.

**Identidad paisajística (por qué basta):** cada fila de la tabla da la razón. Son frentes litorales con playa, paseo,
pantalanes o balnearios ya representados y casas de veraneo, o pedanías del campo de casas bajas entre cultivos, a veces
junto a la vía del tren. Evidencia visual: `docs/img/f3g_paisaje_nucleos.jpg` (una vista por núcleo, capturas del juego).

**Bloqueo (qué falta):** El Mirador, Los Piñuelas, Los Topares, Roche Alto, Atamaría, Vereda de Roche, Los Marines, Los Paredes, La Gloria, Valle del Sol, Los Ingleses, Los Benzales, Beal, El Lugarico. En los 14 falta lo mismo: OSM no tiene en ellos templo,
plaza ni equipamiento con nombre, y no hay una fotografía libre y localizada de un elemento singular. Se mantienen con la
representación rural genérica (casas bajas, cultivos, caminos).

| Núcleo | Municipio | Edificios | Estado | Elementos propios (documentados) | Aproximados (confianza baja) | Rasgos de OSM ya representados | Justificación o lo que falta |
|---|---|---|---|---|---|---|---|
| Cartagena | Cartagena | 29404 | intervención específica | Gran Hotel, Palacio de Aguirre, Casa Cervantes, Palacio Consistorial (cúpulas), Teatro Romano, murallas, Sala Isaac Peral - Museo Naval, banderas del ayuntamiento, Calle Mayor (pavimento), Plaza de San Francisco (ficus, bancos de azulejo, Máiquez), Paseo de Alfonso XII (losas, Washingtonia, Colón, Carlos III) | 23 fuentes de OSM | ayuntamiento 1, fuente 23, mercado 3, molino 1, monumento 46, museo 9, pantalan 2, parque 36, paseo 2, patrimonio 36, plaza 98, templo 24, vía del tren 1 | — |
| San Pedro del Pinatar | San Pedro del Pinatar | 11952 | intervención específica | Palacio del Barón de Benifayó, molinos salineros, Iglesia de San Pedro Apóstol, banderas del ayuntamiento | Parroquia Santísima Trinidad (alzado sencillo) | ayuntamiento 1, mercado 1, monumento 2, museo 2, parque 4, paseo 2, patrimonio 1, playa 1, plaza 2, templo 2; entradas señalizadas | — |
| Torre-Pacheco | Torre Pacheco | 7184 | intervención específica | Iglesia de Nuestra Señora del Rosario, banderas del ayuntamiento, 1 molino | 2 fuentes de OSM | ayuntamiento 1, fuente 2, molino 1, monumento 6, museo 2, parque 56, paseo 8, patrimonio 1, plaza 9, templo 1; entradas señalizadas | — |
| Los Alcázares | Los Alcázares | 6682 | intervención específica | Balneario La Encarnación, Hotel Balneario La Encarnación, banderas del ayuntamiento | Iglésia Nuestra Señora de la Asunción (alzado sencillo), Iglesia Virgen de la Caridad (alzado sencillo), Virgen de la Asunción (alzado sencillo), Templo (alzado sencillo), 3 fuentes de OSM | ayuntamiento 1, balneario 1, fuente 3, monumento 5, museo 1, pantalan 5, parque 6, paseo 7, plaza 10, puerto 1, templo 4; entradas señalizadas | — |
| San Javier | San Javier | 6280 | intervención específica | Iglesia de San Francisco Javier, banderas del ayuntamiento | 3 fuentes de OSM | ayuntamiento 1, fuente 3, mercado 1, molino 2, monumento 2, museo 1, parque 3, templo 2; entradas señalizadas | — |
| La Unión | La Unión | 5689 | intervención específica | Casa del Piñón, Mercado Público, banderas del ayuntamiento | Templo (alzado sencillo) | ayuntamiento 1, monumento 1, museo 2, parque 1, patrimonio 6, plaza 24, templo 1, vía del tren 1; entradas señalizadas | — |
| El Algar | Cartagena | 2456 | intervención específica | Parroquia de Nuestra Señora de los Llanos | — | patrimonio 1, plaza 3, templo 1 | — |
| Roldán | Torre Pacheco | 2234 | intervención específica | Iglesia de San José | — | parque 3, templo 1 | — |
| Pozo Estrecho | Cartagena | 2005 | intervención específica | Parroquia de San Fulgencio | — | monumento 4, parque 19, plaza 2, templo 1 | — |
| La Palma | Cartagena | 1741 | intervención específica | Parroquia de Santa Florentina, 1 molino | — | molino 1, parque 2, plaza 4, templo 1 | — |
| Santiago de la Ribera | San Javier | 1676 | intervención específica | Parroquia Castrense de Nuestra Señora de Loreto | Parroquia Santiago Apóstol (alzado sencillo), Capilla de la Virgen del Carmen (alzado sencillo), Capilla de la Virgen del Carmen (alzado sencillo), 2 fuentes de OSM | fuente 2, mercado 1, monumento 2, pantalan 8, parque 5, paseo 3, patrimonio 1, playa 2, plaza 1, templo 4; entradas señalizadas | — |
| Punta Calera | Los Alcázares | 1459 | aproximación | — | Iglesia Los Narejos (alzado sencillo) | mercado 1, parque 2, paseo 4, plaza 2, templo 1 | solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular |
| Islas Menores | Cartagena | 1364 | aproximación | — | Iglesia de Nuestra Señora de las Nieves (alzado sencillo), Iglesia de Nuestra Señora de la Asunción (alzado sencillo) | pantalan 4, parque 1, paseo 4, patrimonio 1, playa 3, puerto 2, templo 2; entradas señalizadas | solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular |
| Los Belones | Cartagena | 1322 | intervención específica | Parroquia de San Isidro Labrador | — | templo 1; entradas señalizadas | — |
| Colonia Julio Ruiz de Alda | San Javier | 1278 | identidad paisajística | — | — | balneario 2, pantalan 6, paseo 3, playa 1, templo 1 | frente litoral: playa, paseo, pantalan, balneario ya representados; casas bajas y bloques de veraneo genéricos |
| Los Narejos | Los Alcázares | 1245 | intervención específica | C-101 (silueta) | — | monumento 1, parque 3, templo 1; entradas señalizadas | — |
| Cabo de Palos | Cartagena | 1235 | intervención específica | faro, puerto y pantalanes, roca del cabo | — | mercado 1, pantalan 10, parque 1, paseo 10, patrimonio 1, playa 6, plaza 2, puerto 1, templo 2; entradas señalizadas | — |
| Punta Brava | Cartagena | 1189 | identidad paisajística | — | — | balneario 1, paseo 3, playa 1 | frente litoral: playa, paseo, balneario ya representados; casas bajas y bloques de veraneo genéricos |
| Balsicas | Torre Pacheco | 1113 | intervención específica | andén de la estación de Balsicas-Mar Menor | — | monumento 1, parque 2, plaza 1, vía del tren 1 | — |
| Los Nietos | Cartagena | 1104 | intervención específica | Iglesia de Los Nietos | — | pantalan 4, parque 3, paseo 1, playa 1, plaza 2, puerto 1, templo 1, vía del tren 1; entradas señalizadas | — |
| Los Urrutias | Cartagena | 1085 | intervención específica | Iglesia de Nuestra Señora del Carmen | 1 fuente de OSM | fuente 1, pantalan 5, parque 1, paseo 5, playa 2, plaza 4, puerto 1, templo 1; entradas señalizadas | — |
| Dolores | Torre Pacheco | 1062 | intervención específica | Iglesia de Dolores de Pacheco | — | templo 1 | — |
| El Mojón | San Pedro del Pinatar | 1055 | intervención específica | paseo marítimo (pavimento y farolas) | — | parque 1, paseo 1, playa 2; entradas señalizadas | — |
| Alumbres | Cartagena | 1030 | intervención específica | Iglesia de San Roque, 1 molino | — | molino 1, parque 2, paseo 1, plaza 2, templo 1, vía del tren 1; entradas señalizadas | — |
| Llano del Beal | Cartagena | 1024 | intervención específica | Casa del Pueblo | — | parque 1, plaza 2, vía del tren 1; entradas señalizadas | — |
| El Palmeral | Los Alcázares | 1013 | aproximación | — | vagoneta de la escultura de OSM (forma genérica) | monumento 1, paseo 2 | solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular |
| El Bohío | Cartagena | 992 | intervención específica | Torre Llagostera (villa), Torre Llagostera | Iglesia de San Cristóbal (alzado sencillo) | parque 3, paseo 4, patrimonio 1, plaza 2, templo 1 | — |
| Ventorrillos | Cartagena | 910 | identidad paisajística | — | — | parque 1 | núcleo del campo: casas bajas entre cultivos, con parque de OSM |
| Playa Honda | Cartagena | 897 | intervención específica | paseo marítimo (pavimento y farolas) | — | playa 1; entradas señalizadas | — |
| El Carmolí | Cartagena | 812 | identidad paisajística | — | — | —; entradas señalizadas | núcleo del campo: casas bajas entre cultivos |
| Vista Alegre | Cartagena | 799 | aproximación | — | Parroquia Nuestra Señora de Belén (alzado sencillo) | parque 2, templo 1, vía del tren 1 | solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular |
| Ventaríquez | Cartagena | 792 | identidad paisajística | — | — | parque 1 | núcleo del campo: casas bajas entre cultivos, con parque de OSM |
| Portmán | La Unión | 765 | aproximación | — | Templo (alzado sencillo), Templo (alzado sencillo), 1 fuente de OSM | fuente 1, museo 1, parque 1, paseo 2, patrimonio 2, plaza 2, templo 2; entradas señalizadas | solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular |
| Cala Flores | Cartagena | 707 | identidad paisajística | — | — | paseo 2, playa 2; entradas señalizadas | frente litoral: playa, paseo ya representados; casas bajas y bloques de veraneo genéricos |
| Roda | San Javier | 697 | aproximación | — | Parroquia de Nuestra Señora de los Remedios (alzado sencillo) | paseo 2, patrimonio 1, plaza 1, templo 1 | solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular |
| San Cayetano | Torre Pacheco | 674 | identidad paisajística | — | — | parque 1 | núcleo del campo: casas bajas entre cultivos, con parque de OSM |
| Cala Reona | Cartagena | 646 | identidad paisajística | — | — | playa 2 | frente litoral: playa ya representados; casas bajas y bloques de veraneo genéricos |
| La Aparecida | Cartagena | 618 | intervención específica | Iglesia de Nuestra Señora de los Dolores | — | molino 4, parque 5, templo 1 | — |
| Santa Ana | Cartagena | 618 | intervención específica | 1 molino | Templo (alzado sencillo) | molino 1, parque 3, templo 1 | — |
| El Mirador | San Javier | 612 | bloqueo | — | — | templo 1 | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| Los Piñuelas | Cartagena | 607 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| Playa Paraíso | Cartagena | 590 | intervención específica | paseo marítimo (pavimento y farolas) | — | playa 1; entradas señalizadas | — |
| La Puebla | Cartagena | 587 | intervención específica | 1 molino | Parroquia del Sagrado Corazón de Jesús (alzado sencillo) | molino 1, parque 3, plaza 4, templo 1 | — |
| Los Topares | La Unión | 577 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| El Mojón | Cartagena | 531 | identidad paisajística | — | — | —; entradas señalizadas | núcleo del campo: casas bajas entre cultivos |
| Roche Alto | La Unión | 512 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| Barriada de Santiago | Cartagena | 498 | identidad paisajística | — | — | parque 3, plaza 1 | núcleo del campo: casas bajas entre cultivos, con parque, plaza de OSM |
| Roche Bajo | La Unión | 495 | identidad paisajística | — | — | museo 1, plaza 2 | núcleo del campo: casas bajas entre cultivos, con plaza, museo de OSM |
| Avileses | Murcia | 491 | aproximación | — | Templo (alzado sencillo) | templo 1, vía del tren 1 | solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular |
| Punta el Pedruchillo | San Javier | 485 | identidad paisajística | — | — | pantalan 1, playa 2 | frente litoral: playa, pantalan ya representados; casas bajas y bloques de veraneo genéricos |
| Lo Ferro | Torre Pacheco | 479 | identidad paisajística | — | — | parque 1 | núcleo del campo: casas bajas entre cultivos, con parque de OSM |
| Los Valencianos | San Javier | 471 | identidad paisajística | — | — | paseo 3 | frente litoral: paseo ya representados; casas bajas y bloques de veraneo genéricos |
| El Estrecho de San Ginés | Cartagena | 461 | identidad paisajística | — | — | vía del tren 1; entrada señalizada | núcleo del campo: casas bajas entre cultivos, junto a la vía del tren |
| Lo Llerena | San Javier | 431 | identidad paisajística | — | — | plaza 1 | núcleo del campo: casas bajas entre cultivos, con plaza de OSM |
| Atamaría | Cartagena | 420 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| Punta del Galán | Cartagena / San Javier (sin comprobar) | 414 | identidad paisajística | — | — | playa 1 | frente litoral: playa ya representados; casas bajas y bloques de veraneo genéricos |
| Vereda de Roche | Cartagena | 402 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| Los Marines | Cartagena | 401 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| La Manga del Mar Menor | Cartagena | 396 | intervención específica | Puente del Estacio, bancos de la Plaza Bohemia, Zoco (encalado, arcos, torre), boyas del canal del Estacio y bocana de Tomás Maestre | — | pantalan 3, parque 1, playa 3, plaza 1, puerto 2 | — |
| Los Paredes | La Unión | 396 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| Los Huertas | La Unión | 392 | identidad paisajística | — | — | vía del tren 1 | núcleo del campo: casas bajas entre cultivos, junto a la vía del tren |
| Las Casicas | Cartagena | 384 | identidad paisajística | — | — | parque 1 | núcleo del campo: casas bajas entre cultivos, con parque de OSM |
| La Gloria | Cartagena | 378 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| Valle del Sol | Murcia | 332 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| Los Ingleses | Cartagena | 327 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| La Embestida | Cartagena / San Javier (sin comprobar) | 320 | aproximación | — | Iglesia Santa María Reina de Los Apóstoles (alzado sencillo) | parque 3, playa 2, templo 1 | solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular |
| Los Benzales | Cartagena | 317 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| Beal | Cartagena | 311 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| El Lugarico | San Javier | 305 | bloqueo | — | — | — | falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada |
| Colonia San Francisco | Torre Pacheco | 304 | aproximación | — | Templo (alzado sencillo) | parque 1, templo 1 | solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular |
| Los Sotos Nuevos | Torre Pacheco | 95 | aproximación | — | Ermita de la Virgen del Pasico (alzado sencillo), 1 fuente de OSM | fuente 1, molino 1, templo 1 | solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular |
| Los Partidarios | Cartagena | 56 | identidad paisajística | — | — | vía del tren 1 | núcleo del campo: casas bajas entre cultivos, junto a la vía del tren |


## 0-bis. Fase 3, cierre (10/12, noche): revisión individual de los 72 núcleos (sustituida por la sección 0)

Herramientas permanentes: `tools/localfeatures.py` (qué hay en OSM dentro de cada núcleo: templos, plazas, fuentes, ayuntamientos, pantalanes, paseos, monumentos, museos, molinos… → `data/localfeatures.json`), `tools/localkit.py` (piezas pequeñas documentadas → `data/localkit.json`, dibujadas por `src/localkit.js`), `tools/landmarks.py` (iglesias y edificios singulares) y `tools/nucleos.py`, que junta todo y asigna un estado a cada núcleo (`data/nucleos.json`, tabla en `docs/nucleos.md`). La clasificación de la sección 0b sigue vigente (72 núcleos; no se han encontrado errores nuevos que cambien la cifra).

**Estados:** documentado = al menos un elemento propio modelado con fotos o fuentes citadas; aproximado = solo elementos de confianza baja (templo con la planta y el uso de OSM y alzado sencillo sin torre, fuentes de OSM con forma genérica) además de los rasgos ya representados; paisaje = sin edificio propio, su rasgo es el paisaje ya representado (costa, puerto, playa, vía del tren, campo); bloqueado = sin referencias ni elementos cartografiados que permitan intervenir sin inventar.

| Estado | Núcleos |
|---|---|
| documentado | 24 |
| aproximado | 10 |
| paisaje | 24 |
| bloqueado | 14 |

Revisión individual hecha en los 72 (cada uno tiene su fila con lo que hay y lo que se ha hecho). **Pendientes de una intervención propia: 38** (24 con el paisaje como único rasgo y 14 bloqueados: El Mirador, Los Piñuelas, Los Topares, Roche Alto, Atamaría, Vereda de Roche, Los Marines, Los Paredes, La Gloria, Valle del Sol, Los Ingleses, Los Benzales, Beal, El Lugarico). Los bloqueados son caseríos sin templo, plaza ni elemento cartografiado y sin fotos libres; El Mirador tiene un templo en OSM como punto que no cae dentro de ningún edificio del mapa.

Fuentes de las fotos (solo observación, ninguna se usa como textura): Wikimedia Commons, búsquedas por nombre de la localidad; cada ficha de `tools/landmarks.py` cita su archivo.

| Núcleo | Municipio | Edificios | Estado | Elementos propios (documentados) | Aproximados (confianza baja) | Rasgos de OSM ya representados |
|---|---|---|---|---|---|---|
| Cartagena | Cartagena | 29404 | documentado | Gran Hotel, Palacio de Aguirre, Casa Cervantes, Palacio Consistorial (cúpulas), Teatro Romano, murallas, Sala Isaac Peral - Museo Naval, banderas del ayuntamiento | 23 fuentes de OSM | ayuntamiento 1, fuente 23, mercado 3, molino 1, monumento 46, museo 9, pantalan 2, parque 36, paseo 2, patrimonio 36, plaza 98, templo 24, vía del tren 1 |
| San Pedro del Pinatar | San Pedro del Pinatar | 11952 | documentado | Palacio del Barón de Benifayó, molinos salineros, Iglesia de San Pedro Apóstol, banderas del ayuntamiento | Parroquia Santísima Trinidad (alzado sencillo) | ayuntamiento 1, mercado 1, monumento 2, museo 2, parque 4, paseo 2, patrimonio 1, playa 1, plaza 2, templo 2; entradas señalizadas |
| Torre-Pacheco | Torre Pacheco | 7184 | documentado | Iglesia de Nuestra Señora del Rosario, banderas del ayuntamiento, 1 molino | 2 fuentes de OSM | ayuntamiento 1, fuente 2, molino 1, monumento 6, museo 2, parque 56, paseo 8, patrimonio 1, plaza 9, templo 1; entradas señalizadas |
| Los Alcázares | Los Alcázares | 6682 | documentado | Balneario La Encarnación, Hotel Balneario La Encarnación, banderas del ayuntamiento | Iglésia Nuestra Señora de la Asunción (alzado sencillo), Iglesia Virgen de la Caridad (alzado sencillo), Virgen de la Asunción (alzado sencillo), Templo (alzado sencillo), 3 fuentes de OSM | ayuntamiento 1, balneario 1, fuente 3, monumento 5, museo 1, pantalan 5, parque 6, paseo 7, plaza 10, puerto 1, templo 4; entradas señalizadas |
| San Javier | San Javier | 6280 | documentado | Iglesia de San Francisco Javier, banderas del ayuntamiento | 3 fuentes de OSM | ayuntamiento 1, fuente 3, mercado 1, molino 2, monumento 2, museo 1, parque 3, templo 2; entradas señalizadas |
| La Unión | La Unión | 5689 | documentado | Casa del Piñón, Mercado Público, banderas del ayuntamiento | Templo (alzado sencillo) | ayuntamiento 1, monumento 1, museo 2, parque 1, patrimonio 6, plaza 24, templo 1, vía del tren 1; entradas señalizadas |
| El Algar | Cartagena | 2456 | documentado | Parroquia de Nuestra Señora de los Llanos | — | patrimonio 1, plaza 3, templo 1 |
| Roldán | Torre Pacheco | 2234 | documentado | Iglesia de San José | — | parque 3, templo 1 |
| Pozo Estrecho | Cartagena | 2005 | documentado | Parroquia de San Fulgencio | — | monumento 4, parque 19, plaza 2, templo 1 |
| La Palma | Cartagena | 1741 | documentado | Parroquia de Santa Florentina, 1 molino | — | molino 1, parque 2, plaza 4, templo 1 |
| Santiago de la Ribera | San Javier | 1676 | documentado | Parroquia Castrense de Nuestra Señora de Loreto | Parroquia Santiago Apóstol (alzado sencillo), Capilla de la Virgen del Carmen (alzado sencillo), Capilla de la Virgen del Carmen (alzado sencillo), 2 fuentes de OSM | fuente 2, mercado 1, monumento 2, pantalan 8, parque 5, paseo 3, patrimonio 1, playa 2, plaza 1, templo 4; entradas señalizadas |
| Punta Calera | Los Alcázares | 1459 | aproximado | — | Iglesia Los Narejos (alzado sencillo) | mercado 1, parque 2, paseo 4, plaza 2, templo 1 |
| Islas Menores | Cartagena | 1364 | aproximado | — | Iglesia de Nuestra Señora de las Nieves (alzado sencillo), Iglesia de Nuestra Señora de la Asunción (alzado sencillo) | pantalan 4, parque 1, paseo 4, patrimonio 1, playa 3, puerto 2, templo 2; entradas señalizadas |
| Los Belones | Cartagena | 1322 | documentado | Parroquia de San Isidro Labrador | — | templo 1; entradas señalizadas |
| Colonia Julio Ruiz de Alda | San Javier | 1278 | paisaje | — | — | balneario 2, pantalan 6, paseo 3, playa 1, templo 1 |
| Los Narejos | Los Alcázares | 1245 | documentado | C-101 (silueta) | — | monumento 1, parque 3, templo 1; entradas señalizadas |
| Cabo de Palos | Cartagena | 1235 | documentado | faro, puerto y pantalanes, roca del cabo | — | mercado 1, pantalan 10, parque 1, paseo 10, patrimonio 1, playa 6, plaza 2, puerto 1, templo 2; entradas señalizadas |
| Punta Brava | Cartagena | 1189 | paisaje | — | — | balneario 1, paseo 3, playa 1 |
| Balsicas | Torre Pacheco | 1113 | paisaje | — | — | monumento 1, parque 2, plaza 1, vía del tren 1 |
| Los Nietos | Cartagena | 1104 | documentado | Iglesia de Los Nietos | — | pantalan 4, parque 3, paseo 1, playa 1, plaza 2, puerto 1, templo 1, vía del tren 1; entradas señalizadas |
| Los Urrutias | Cartagena | 1085 | documentado | Iglesia de Nuestra Señora del Carmen | 1 fuente de OSM | fuente 1, pantalan 5, parque 1, paseo 5, playa 2, plaza 4, puerto 1, templo 1; entradas señalizadas |
| Dolores | Torre Pacheco | 1062 | documentado | Iglesia de Dolores de Pacheco | — | templo 1 |
| El Mojón | San Pedro del Pinatar | 1055 | paisaje | — | — | parque 1, paseo 1, playa 2; entradas señalizadas |
| Alumbres | Cartagena | 1030 | documentado | Iglesia de San Roque, 1 molino | — | molino 1, parque 2, paseo 1, plaza 2, templo 1, vía del tren 1; entradas señalizadas |
| Llano del Beal | Cartagena | 1024 | documentado | Casa del Pueblo | — | parque 1, plaza 2, vía del tren 1; entradas señalizadas |
| El Palmeral | Los Alcázares | 1013 | aproximado | — | vagoneta de la escultura de OSM (forma genérica) | monumento 1, paseo 2 |
| El Bohío | Cartagena | 992 | documentado | Torre Llagostera (villa), Torre Llagostera | Iglesia de San Cristóbal (alzado sencillo) | parque 3, paseo 4, patrimonio 1, plaza 2, templo 1 |
| Ventorrillos | Cartagena | 910 | paisaje | — | — | parque 1 |
| Playa Honda | Cartagena | 897 | paisaje | — | — | playa 1; entradas señalizadas |
| El Carmolí | Cartagena | 812 | paisaje | — | — | —; entradas señalizadas |
| Vista Alegre | Cartagena | 799 | aproximado | — | Parroquia Nuestra Señora de Belén (alzado sencillo) | parque 2, templo 1, vía del tren 1 |
| Ventaríquez | Cartagena | 792 | paisaje | — | — | parque 1 |
| Portmán | La Unión | 765 | aproximado | — | Templo (alzado sencillo), Templo (alzado sencillo), 1 fuente de OSM | fuente 1, museo 1, parque 1, paseo 2, patrimonio 2, plaza 2, templo 2; entradas señalizadas |
| Cala Flores | Cartagena | 707 | paisaje | — | — | paseo 2, playa 2; entradas señalizadas |
| Roda | San Javier | 697 | aproximado | — | Parroquia de Nuestra Señora de los Remedios (alzado sencillo) | paseo 2, patrimonio 1, plaza 1, templo 1 |
| San Cayetano | Torre Pacheco | 674 | paisaje | — | — | parque 1 |
| Cala Reona | Cartagena | 646 | paisaje | — | — | playa 2 |
| La Aparecida | Cartagena | 618 | documentado | Iglesia de Nuestra Señora de los Dolores | — | molino 4, parque 5, templo 1 |
| Santa Ana | Cartagena | 618 | documentado | 1 molino | Templo (alzado sencillo) | molino 1, parque 3, templo 1 |
| El Mirador | San Javier | 612 | bloqueado | — | — | templo 1 |
| Los Piñuelas | Cartagena | 607 | bloqueado | — | — | — |
| Playa Paraíso | Cartagena | 590 | paisaje | — | — | playa 1; entradas señalizadas |
| La Puebla | Cartagena | 587 | documentado | 1 molino | Parroquia del Sagrado Corazón de Jesús (alzado sencillo) | molino 1, parque 3, plaza 4, templo 1 |
| Los Topares | La Unión | 577 | bloqueado | — | — | — |
| El Mojón | Cartagena | 531 | paisaje | — | — | parque 1, paseo 1, playa 2; entradas señalizadas |
| Roche Alto | La Unión | 512 | bloqueado | — | — | — |
| Barriada de Santiago | Cartagena | 498 | paisaje | — | — | parque 3, plaza 1 |
| Roche Bajo | La Unión | 495 | paisaje | — | — | museo 1, plaza 2 |
| Avileses | Murcia | 491 | aproximado | — | Templo (alzado sencillo) | templo 1, vía del tren 1 |
| Punta el Pedruchillo | San Javier | 485 | paisaje | — | — | pantalan 1, playa 2 |
| Lo Ferro | Torre Pacheco | 479 | paisaje | — | — | parque 1 |
| Los Valencianos | San Javier | 471 | paisaje | — | — | paseo 3 |
| El Estrecho de San Ginés | Cartagena | 461 | paisaje | — | — | vía del tren 1; entrada señalizada |
| Lo Llerena | San Javier | 431 | paisaje | — | — | plaza 1 |
| Atamaría | Cartagena | 420 | bloqueado | — | — | — |
| Punta del Galán | Cartagena / San Javier (sin comprobar) | 414 | paisaje | — | — | playa 1 |
| Vereda de Roche | Cartagena | 402 | bloqueado | — | — | — |
| Los Marines | Cartagena | 401 | bloqueado | — | — | — |
| La Manga del Mar Menor | Cartagena | 396 | documentado | Puente del Estacio, bancos de la Plaza Bohemia | — | pantalan 3, parque 1, playa 3, plaza 1, puerto 2 |
| Los Paredes | La Unión | 396 | bloqueado | — | — | — |
| Los Huertas | La Unión | 392 | paisaje | — | — | vía del tren 1 |
| Las Casicas | Cartagena | 384 | paisaje | — | — | parque 1 |
| La Gloria | Cartagena | 378 | bloqueado | — | — | — |
| Valle del Sol | Murcia | 332 | bloqueado | — | — | — |
| Los Ingleses | Cartagena | 327 | bloqueado | — | — | — |
| La Embestida | Cartagena / San Javier (sin comprobar) | 320 | aproximado | — | Iglesia Santa María Reina de Los Apóstoles (alzado sencillo) | parque 3, playa 2, templo 1 |
| Los Benzales | Cartagena | 317 | bloqueado | — | — | — |
| Beal | Cartagena | 311 | bloqueado | — | — | — |
| El Lugarico | San Javier | 305 | bloqueado | — | — | — |
| Colonia San Francisco | Torre Pacheco | 304 | aproximado | — | Templo (alzado sencillo) | parque 1, templo 1 |
| Los Sotos Nuevos | Torre Pacheco | 95 | aproximado | — | Ermita de la Virgen del Pasico (alzado sencillo), 1 fuente de OSM | fuente 1, molino 1, templo 1 |
| Los Partidarios | Cartagena | 56 | paisaje | — | — | vía del tren 1 |


## 0a. Fase 3, consolidación (10/12, tarde): clasificación revisada y niveles por núcleo

La clasificación de los 449 nombres es ahora una herramienta del repositorio: `python3 tools/places.py` escribe `data/places.json` y `python3 tools/places.py --check` comprueba que no haya núcleos repetidos ni lugares que sean núcleo y barrio a la vez. Las reglas están en la cabecera del script. Cambios respecto a la clasificación del 10/12 por la mañana (sección siguiente, que se conserva como historial):

- **Municipio** desde los límites municipales de OSM (`data/place_municipality.json`), no desde la cabecera más cercana: La Manga salía como «Los Alcázares». La franja queda como «Cartagena / San Javier (sin comprobar)» cuando el punto cae fuera de los polígonos.
- **Barrios:** un suburb/neighbourhood/locality a menos de 4 km del centro de Cartagena o de 2 km de una villa del mismo municipio es barrio de ese núcleo. Antes Barriada San Cristóbal, Torre Mínguez, Los Cuarteros o Villa Nanitos salían como núcleos por tener más de 300 edificios en su radio.
- **Duplicados:** el mismo nombre a menos de 3 km se queda en el punto con más edificios (OSM tiene varios «La Manga del Mar Menor»). Hay cinco.
- **Emblemáticos:** cada uno en un solo núcleo (el que dice su ficha o el más cercano; los de la franja, en La Manga). Antes el Molino de Quintín aparecía en Lo Pagán, Los Cuarteros y Villa Nanitos, y La Encarnación también en La Manga.
- Casos que siguen siendo discutibles: Lo Pagán queda como barrio de San Pedro del Pinatar (está a menos de 2 km del centro; administrativamente es parte del municipio, pero se percibe como localidad propia); «Punta Calera», «Punta Brava» y «Punta el Pedruchillo» son núcleos por su edificación aunque el nombre sea de un accidente.

| Clase | Nombres |
|---|---|
| paraje o caserío | 193 |
| barrio de un núcleo | 98 |
| núcleo de población | 72 |
| urbanización | 23 |
| núcleo menor o barrio aislado | 22 |
| núcleo menor | 17 |
| espacio o accidente geográfico | 16 |
| duplicado | 5 |
| zona industrial, portuaria o militar | 3 |

**Niveles por núcleo (72).** A = solo calidad común; B = rasgo propio documentado con referencias (en esta tanda, su iglesia o parroquia); C = lugar emblemático modelado. Ningún núcleo se da por «reconocible» solo por tener una pieza: la tabla dice qué hay, no que esté terminado.

| Núcleo | Municipio | Edificios | Nivel | Elementos propios |
|---|---|---|---|---|
| Cartagena | Cartagena | 29404 | C | Gran Hotel, Palacio de Aguirre, Casa Cervantes |
| San Pedro del Pinatar | San Pedro del Pinatar | 11952 | B + C | Palacio del Barón de Benifayó (Museo Municipal), Iglesia de San Pedro Apóstol, Molino de Quintín |
| Torre-Pacheco | Torre Pacheco | 7184 | B + C | Iglesia de Nuestra Señora del Rosario, Molino del Tío Pacorro |
| Los Alcázares | Los Alcázares | 6682 | C | Hotel Balneario La Encarnación |
| San Javier | San Javier | 6280 | B | Iglesia de San Francisco Javier |
| La Unión | La Unión | 5689 | C | Casa del Piñón, Mercado Público de La Unión |
| El Algar | Cartagena | 2456 | A | — |
| Roldán | Torre Pacheco | 2234 | B | Iglesia de San José |
| Pozo Estrecho | Cartagena | 2005 | B | Parroquia de San Fulgencio |
| La Palma | Cartagena | 1741 | C | Molino de Bolea |
| Santiago de la Ribera | San Javier | 1676 | B | Parroquia Castrense de Nuestra Señora de Loreto |
| Punta Calera | Los Alcázares | 1459 | A | — |
| Islas Menores | Cartagena | 1364 | A | — |
| Los Belones | Cartagena | 1322 | A | — |
| Colonia Julio Ruiz de Alda | San Javier | 1278 | C | Molino de la Calcetera |
| Los Narejos | Los Alcázares | 1245 | A | — |
| Cabo de Palos | Cartagena | 1235 | C | Faro de Cabo de Palos |
| Punta Brava | Cartagena | 1189 | A | — |
| Balsicas | Torre Pacheco | 1113 | A | — |
| Los Nietos | Cartagena | 1104 | A | — |
| Los Urrutias | Cartagena | 1085 | A | — |
| Dolores | Torre Pacheco | 1062 | A | — |
| El Mojón | San Pedro del Pinatar | 1055 | A | — |
| Alumbres | Cartagena | 1030 | A | — |
| Llano del Beal | Cartagena | 1024 | A | — |
| El Palmeral | Los Alcázares | 1013 | A | — |
| El Bohío | Cartagena | 992 | A | — |
| Ventorrillos | Cartagena | 910 | A | — |
| Playa Honda | Cartagena | 897 | A | — |
| El Carmolí | Cartagena | 812 | A | — |
| Vista Alegre | Cartagena | 799 | A | — |
| Ventaríquez | Cartagena | 792 | A | — |
| Portmán | La Unión | 765 | A | — |
| Cala Flores | Cartagena | 707 | A | — |
| Roda | San Javier | 697 | A | — |
| San Cayetano | Torre Pacheco | 674 | A | — |
| Cala Reona | Cartagena | 646 | A | — |
| La Aparecida | Cartagena | 618 | A | — |
| Santa Ana | Cartagena | 618 | A | — |
| El Mirador | San Javier | 612 | A | — |
| Los Piñuelas | Cartagena | 607 | A | — |
| Playa Paraíso | Cartagena | 590 | A | — |
| La Puebla | Cartagena | 587 | C | Molino de las Casicas |
| Los Topares | La Unión | 577 | A | — |
| El Mojón | Cartagena | 531 | A | — |
| Roche Alto | La Unión | 512 | A | — |
| Barriada de Santiago | Cartagena | 498 | A | — |
| Roche Bajo | La Unión | 495 | A | — |
| Avileses | Murcia | 491 | A | — |
| Punta el Pedruchillo | San Javier | 485 | A | — |
| Lo Ferro | Torre Pacheco | 479 | A | — |
| Los Valencianos | San Javier | 471 | A | — |
| El Estrecho de San Ginés | Cartagena | 461 | A | — |
| Lo Llerena | San Javier | 431 | A | — |
| Atamaría | Cartagena | 420 | A | — |
| Punta del Galán | Cartagena / San Javier (sin comprobar) | 414 | A | — |
| Vereda de Roche | Cartagena | 402 | A | — |
| Los Marines | Cartagena | 401 | A | — |
| La Manga del Mar Menor | Cartagena | 396 | C | Molino Salinero, Puente del Estacio |
| Los Paredes | La Unión | 396 | A | — |
| Los Huertas | La Unión | 392 | A | — |
| Las Casicas | Cartagena | 384 | A | — |
| La Gloria | Cartagena | 378 | A | — |
| Valle del Sol | Murcia | 332 | A | — |
| Los Ingleses | Cartagena | 327 | A | — |
| La Embestida | Cartagena / San Javier (sin comprobar) | 320 | A | — |
| Los Benzales | Cartagena | 317 | A | — |
| Beal | Cartagena | 311 | A | — |
| El Lugarico | San Javier | 305 | A | — |
| Colonia San Francisco | Torre Pacheco | 304 | A | — |
| Los Sotos Nuevos | Torre Pacheco | 95 | A | — |
| Los Partidarios | Cartagena | 56 | A | — |

Resumen: 58 núcleos en nivel A, 4 en B, 8 en C y 2 en B + C. Los núcleos grandes sin nada propio son El Algar, Los Belones, Islas Menores, Los Narejos, Balsicas, Los Nietos, Los Urrutias, Dolores, Alumbres, Llano del Beal y Portmán.

## 0b. Fase 3, personalidad territorial (10/12, mañana): primera clasificación (sustituida por la sección 0)

Esta sección corrige la lectura del inventario: los 449 nombres de lugar **no son 449 localidades**. Se han clasificado con reglas explícitas (tipo `place` de OpenStreetMap, edificios dentro del radio, zona territorial y nombre); la clasificación es automática y **no está revisada a mano** caso por caso.

| Clase | Nombres |
|---|---|
| paraje o caserío | 227 |
| núcleo de población | 72 |
| barrio de un núcleo | 52 |
| núcleo menor (topónimo «locality» con edificación) | 31 |
| núcleo menor o barrio aislado | 30 |
| urbanización | 18 |
| espacio o accidente geográfico | 16 |
| zona industrial, portuaria o militar | 3 |

Reglas: «espacio o accidente geográfico» si el nombre es de sierra, cabezo, punta, playa, isla, salinas… y hay menos de 100 edificios; «zona industrial, portuaria o militar» por el nombre (Escombreras, polígono, arsenal…); «núcleo de población» si OSM lo marca como ciudad, villa, pueblo o aldea, si es el núcleo de su zona territorial o si tiene 300 edificios o más fuera de otra zona; «urbanización» por el nombre; «barrio de un núcleo» si cae dentro de la zona de otro núcleo; el resto, «paraje o caserío» o «núcleo menor». Casos dudosos conocidos: los recuentos de edificios incluyen los alrededores (un caserío junto a un pueblo puede contar de más) y varios barrios de Cartagena con nombre de pedanía quedan como «núcleo».

### Niveles de calidad

- **A, calidad común**: familia arquitectónica automática, mobiliario, rótulos, vegetación, comercios. Se aplica a todo el mapa. **No valida ninguna localidad por sí sola.**
- **B, identidad local**: revisión individual documentada con un rasgo diferenciador apoyado en referencias reales. **Ninguna localidad la tiene todavía**: las fichas de la sección 5 son de la fase anterior y no diferencian visualmente cada núcleo; no se han dado por buenas.
- **C, lugares emblemáticos**: modelo específico documentado (tabla siguiente).

| Núcleo | Edificios | Nivel | Elementos emblemáticos dentro del núcleo |
|---|---|---|---|
| Cartagena | 29404 | C | Casa Cervantes, Gran Hotel, Palacio de Aguirre |
| San Pedro del Pinatar | 11952 | C | Palacio del Barón de Benifayó (Museo Municipal) |
| Torre-Pacheco | 7184 | C | Molino del Tío Pacorro |
| Los Alcázares | 6682 | C | Hotel Balneario La Encarnación |
| San Javier | 6280 | A | — |
| La Unión | 5689 | C | Casa del Piñón, Mercado Público de La Unión |
| Lo Pagán | 3565 | C | Molino de Quintín |
| Los Cuarteros | 3358 | C | Molino de Quintín |
| Villa Nanitos | 2583 | C | Molino de Quintín |
| El Algar | 2456 | A | — |
| Roldán | 2234 | A | — |
| Pozo Estrecho | 2005 | A | — |
| Barriada San Cristóbal | 1936 | A | — |
| La Palma | 1741 | C | Molino de Bolea |
| Santiago de la Ribera | 1676 | A | — |
| Torre Mínguez | 1608 | A | — |
| Urbanización Mar Menor Golf | 1452 | A | — |
| Islas Menores | 1364 | A | — |
| Los Belones | 1322 | A | — |
| La Campana | 1319 | A | — |
| Colonia Julio Ruiz de Alda | 1278 | A | — |
| Cabo de Palos | 1235 | C | Faro de Cabo de Palos |
| Balsicas | 1113 | A | — |
| Los Nietos | 1104 | A | — |
| Los Urrutias | 1085 | A | — |
| Dolores | 1062 | A | — |
| Alumbres | 1030 | A | — |
| Llano del Beal | 1024 | A | — |
| Mar de Cristal | 1008 | A | — |
| El Bohío | 992 | A | — |
| Molino Tío Andrés | 914 | A | — |
| Ventorrillos | 910 | A | — |
| Playa Honda | 897 | A | — |
| Vista Alegre | 799 | A | — |
| Ventaríquez | 792 | C | Molino de Bolea |
| El Porche | 787 | A | — |
| Portmán | 765 | A | — |
| San Cayetano | 674 | A | — |
| La Aparecida | 618 | A | — |
| Santa Ana | 618 | A | — |
| El Mirador | 612 | A | — |
| Los Piñuelas | 607 | A | — |
| Playa Paraíso | 590 | A | — |
| La Puebla | 587 | C | Molino de las Casicas |
| Urbanización Estrella del Mar | 582 | A | — |
| Urbanización Bahía Bella | 513 | A | — |
| Barriada de Santiago | 498 | A | — |
| Avileses | 491 | A | — |
| Torreciega | 488 | A | — |
| Lo Ferro | 479 | A | — |
| Los Valencianos | 471 | A | — |
| El Estrecho de San Ginés | 461 | A | — |
| Lo Llerena | 431 | A | — |
| Barriada Santiago | 408 | A | — |
| Los Marines | 401 | C | Molino de Bolea |
| La Manga del Mar Menor | 396 | C | Faro de Cabo de Palos, Puente del Estacio |
| Las Casicas | 384 | A | — |
| La Gloria | 378 | A | — |
| El Zorra | 372 | A | — |
| Lo Campano | 346 | A | — |
| Los Colorados | 346 | A | — |
| Las Beatas | 336 | A | — |
| Valle del Sol | 332 | A | — |
| Los Ingleses | 327 | C | Molino de Bolea |
| Los Benzales | 317 | A | — |
| El Lugarico | 305 | A | — |
| Colonia San Francisco | 304 | A | — |
| Sierra Golf | 299 | A | — |
| Los Nietos Viejos | 279 | A | — |
| La Manga del Mar Menor | 118 | C | Hotel Balneario La Encarnación, Molino Salinero, Molino de Quintín, Molino de la Calcetera, Puente del Estacio |
| Los Sotos Nuevos | 95 | A | — |
| Los Partidarios | 56 | A | — |

### Lugares emblemáticos documentados (nivel C)

| Lugar | Localidad | Qué se ha modelado | Confianza | Fuentes |
|---|---|---|---|---|
| Gran Hotel | Cartagena | ladrillo visto, torreón de esquina con cúpula, 7 plantas, 24.2 m | pos: alta (OSM vía 56061902); h: media (7 plantas sobre rasante × 3,45 m); color: media (bicromía piedra artificial y ladrillo rojo visto); torre: alta (torreón con cúpula de cinc en el chaflán Jara-Aire) | https://es.wikipedia.org/wiki/Gran_Hotel_de_Cartagena; https://core.ac.uk/download/132572342.pdf (Serrano Hidalgo, ruta de Beltrí, ficha Gran Hotel) |
| Palacio de Aguirre | Cartagena | ladrillo visto, torreón de esquina con cúpula, friso cerámico, 5 plantas, 17.5 m | pos: alta (OSM vía 83250587); h: media (semisótano, entresuelo, planta noble, segunda y ático); color: alta para los materiales (ladrillo rojo, piedra blanca labrada, cerámica de colores); tono exacto estimado; torre: alta (torre en la esquina con cúpula de escamas de reflejos metálicos); color de las escamas estimado | https://core.ac.uk/download/132572342.pdf (ficha Palacio Aguirre); https://es.wikipedia.org/wiki/Palacio_de_Aguirre |
| Casa Cervantes | Cartagena | miradores blancos de madera, 4 plantas, 15.2 m | pos: media (centroide de OSM, el edificio de world.json más próximo a 2 m); h: media (planta baja comercial y tres alturas); color: baja (la fuente dice «piedra, madera y forja»; tono estimado); miradores: alta (miradores blancos de madera en los extremos de la fachada a la calle Mayor) | https://core.ac.uk/download/132572342.pdf (ficha Casa Cervantes); https://www.guiarepsol.com/es/viajar/vamos-de-excursion/ruta-modernista-cartagena-murcia/ |
| Casa del Piñón | La Unión | ladrillo visto, torreón de esquina con cúpula y aguja, balaustrada de terraza, balcón corrido de piedra, 3 plantas, 12.0 m | pos: media (planta en L de world.json, 46 × 44 m, a 10 m del centroide de la vía 216256722 de OSM, de 51 × 44 m); h: media (baja, dos alturas y terraza); color: media (planta baja de piedra labrada, pisos altos de ladrillo visto); torre: alta (torreón con cúpula de cinc y gran aguja sobre la terraza) | https://es.wikipedia.org/wiki/Casa_del_Piñón; https://core.ac.uk/download/132572342.pdf (ficha Casa del Piñón) |
| Mercado Público de La Unión | La Unión | pináculos, linterna octogonal acristalada con cúpula, 2 plantas, 9.2 m | pos: alta (edificio con nombre en world.json, OSM vía 216256725); h: media (nave de una altura con fachadas de mampostería); color: baja (las fuentes no lo dicen; tono neutro de piedra); cupula: alta (cúpula octogonal sobre muros acristalados en el crucero) | https://es.wikipedia.org/wiki/Mercado_público_de_La_Unión; https://core.ac.uk/download/132572342.pdf (ficha Antiguo Mercado) |
| Palacio del Barón de Benifayó (Museo Municipal) | San Pedro del Pinatar | ladrillo visto, almenas, torres en los extremos, 2 plantas, 8.4 m | pos: baja (nodo de OSM 13173349871 sin dirección, sobre una planta de world.json; la dirección publicada, avenida del Pilar 7, queda a unos 60 m: pendiente de comprobar con Catastro); h: media (dos alturas); color: media (ladrillo visto neomudéjar); torres: alta (dos torres almenadas en los extremos) | https://www.guiarepsol.com/es/fichas/museo/museo-municipal-palacio-del-baron-de-benifayo-14513; https://www.regmurcia.com/docs/nayades/N010/N10-007.pdf |
| Hotel Balneario La Encarnación | Los Alcázares | 2 plantas, 8.0 m | pos: alta (nodo de OSM 1509962841, calle Condesa 6, sobre la planta de world.json); h: media (planta baja y primera); color: baja (no documentado; encalado neutro); patio: documentado pero no modelado (patio interior) | https://itrem.carm.es/en/interesting_place/balneario-de-la-encarnacion-6878/; https://balneariolaencarnacion.com/ |
| Puente del Estacio | La Manga | pilas con cámara de contrapeso, vigas cajón de acero, junta de las dos hojas, barandillas | media: vanos y ancho documentados (30 + 53 + 30 m, 12,9 m); el tramo de OSM mide 60 m; gálibo del juego menor que los 7 m reales; los vanos de acceso con arcos no están modelados | structurae.net, mymurcia.com, megaconstrucciones.net |
| Molinos harineros (Tío Pacorro, Bolea, Las Casicas y los sin nombre) | Campo de Cartagena | torre encalada con andén, ocho velas latinas con distinto trapo | media: tipología documentada; medidas de cada molino no verificadas | Revista Murciana de Antropología (Martínez Martínez); itrem.carm.es |
| Molinos salineros (Quintín, La Calcetera, «Molino Salinero») | San Pedro del Pinatar, La Manga | mampostería de arenisca sin andén, canal de toma y compuerta | media: tipología documentada (tímpanos, sin andén); alturas no publicadas | Blanco Gago y Gracia Antolinos (Jornadas de Patrimonio); Guía Repsol |

## 1. Municipios

Porcentajes calculados con los límites municipales de OpenStreetMap:

| Municipio | Superficie del mapa | Parte del municipio dentro | Cobertura |
|---|---|---|---|
| Cartagena | 31,1 % | 59,0 % | Parcial: el oeste del término (La Aljorra, Isla Plana, El Portús, Galifa…) queda fuera |
| Torre Pacheco | 15,3 % | 85,5 % | Casi completa |
| San Javier | 6,8 % | 96,0 % | Casi completa |
| Murcia | 3,3 % | 4,0 % | Pequeña franja del sureste (Avileses y su entorno) |
| La Unión | 2,4 % | 100 % | Completa |
| San Pedro del Pinatar | 2,0 % | 95,8 % | Casi completa |
| Los Alcázares | 1,9 % | 100 % | Completa |
| Fuente Álamo de Murcia | 0 % | 0 % | Exterior |
| Pilar de la Horadada (Alicante) | — | — | No está en el extracto de Murcia; el borde norte del mapa (urbanización Las Palmeras, La Raya) linda con él. Sin comprobar |

El resto del mapa (alrededor del 37 %) es mar: el Mar Menor y el Mediterráneo. La franja de La Manga y las encañizadas no caen dentro de ningún polígono municipal del extracto. Pertenecen a Cartagena y San Javier, pero el lugar exacto del límite sobre la franja no está comprobado.

**Localidades de la lista inicial que quedan fuera del mapa:**
- Comprobadas sin datos dentro de los límites: El Albujón, La Aljorra, Los Martínez del Puerto, Sucina, Balsapintada, Fuente Álamo, Lobosillo, Hoya Morena, Isla Plana, El Portús, Galifa y Mazarrón.
- Pilar de la Horadada (Alicante), también fuera.
- Dentro del mapa: Balsicas, Roldán, Dolores, San Cayetano, Pozo Estrecho, La Palma, El Algar, La Puebla, Los Belones, El Beal, Llano del Beal, El Estrecho de San Ginés y Avileses.

## 2. Sistema de identidad territorial

`src/territory.js` asigna a cada edificio una **familia** según la zona más pequeña que lo contiene, con zonas definidas por centro y radio a partir de este inventario. Fuera de zona se aplica «pueblo costero» a menos de 700 m del mar y «pueblo del campo» tierra adentro. La familia cambia:
- las paletas de muro y de carpintería, toldos, barandillas y recercados;
- el tratamiento de la fachada en el sombreador;
- algunas piezas del kit 3D.

| Familia | Dónde | Rasgos |
|---|---|---|
| Pueblo costero | Cabo de Palos, Los Nietos, Los Urrutias, El Carmolí, Los Alcázares, Lo Pagán, y fuera de zona junto al mar | Encalado, carpintería azul y verde (la del piloto) |
| Casco histórico y modernista | Casco antiguo de Cartagena | Paleta de almagra, ocres y rosas; planta baja de sillería almohadillada, imposta clara por planta, pilastras, esquinas de piedra; miradores acristalados (45 % de los balcones bajos); forja negra |
| Barrio urbano | Ensanche y barrios de Cartagena, San Javier, San Pedro, Torre-Pacheco | 45 % de los bloques en ladrillo visto (rojo, ocre o tostado) con cantos de forjado; persianas de aluminio |
| Urbanización turística | La Manga, Playa Honda, Mar de Cristal, Islas Menores, Los Narejos, Santiago de la Ribera, urbanizaciones de golf | Blancos y salmón; canto de terraza blanco y franja de color por promoción; barandillas claras; toldos de colores |
| Pueblo del campo | Pedanías del Campo de Cartagena y todo lo que queda tierra adentro sin zona | Cal blanca con zócalo pintado (ocre, azul, gris o verde) y recercados de color |
| Pueblo minero | La Unión, Portmán, Llano del Beal, El Beal, El Estrecho, Alumbres, Roche | Tierras, almagra y mostaza; zócalo oscuro; esquinas de sillar; algún mirador |

Las naves industriales, iglesias e invernaderos conservan su tratamiento propio.

**Nivel mínimo común:** se aplica a todo el territorio de forma automática.
- PBR, KTX2, noche y coches glTF.
- Vegetación HD cercana.
- Familia territorial.
- Escaparates y carpintería.
- Mobiliario real de OSM y Mapillary.
- Marquesinas, contenedores y carteles de entrada.

**Nivel superior:** lugares emblemáticos con modelo propio, como el faro de Cabo de Palos, el Palacio Consistorial, el Teatro Romano, las murallas y los barcos de la Armada.

## 3. Elementos reales añadidos al territorio (`data/territory.json`)

Origen: OpenStreetMap, mediante `tools/territory.py`.

| Elemento | Número | Origen |
|---|---|---|
| Chimeneas mineras e industriales | 19 | `man_made=chimney` |
| Pozos mineros con brocal | 379 | `man_made=mineshaft` (contorno cartografiado) |
| Castillete minero | 1 | `historic` con nombre «Castillete minero» |
| Paradas de autobús (marquesina salvo `shelter=no`) | 744 | `highway=bus_stop` |
| Puntos de reciclaje (cuatro contenedores) | 208 | `amenity=recycling` |
| Carteles de entrada a población (S-500) | 133 | Cruce de carreteras principales con el borde de cada núcleo del inventario |

## 4. Tabla territorial

**Estados de implementación:**
- *Pendiente*.
- *Implementada (automática)*: tiene el nivel común y su familia, sin intervención específica.
- *Parcialmente completada*: tiene intervención específica, sin terminar.
- *Implementada*.
- *Bloqueada*.

**Estados de validación:**
- *Pendiente*.
- *Inspección documentada*: hay captura real revisada por mí.
- *Validada*: aprobada por el usuario.

Una mejora global aplicada de forma automática no equivale a una validación artística de la localidad.

| Localidad | Municipio | Familia | Prioridad | Implementación | Validación |
|---|---|---|---|---|---|
| Cabo de Palos | Cartagena | pueblo costero | alta | Implementada | Validada provisionalmente por el usuario (dirección artística) |
| Cartagena (casco antiguo) | Cartagena | casco histórico y modernista | alta | Parcialmente completada | Inspección documentada (captura); pendiente de revisión del usuario |
| Cartagena (Ensanche y barrios) | Cartagena | barrio urbano | alta | Parcialmente completada | Inspección documentada |
| La Unión | La Unión | pueblo minero | alta | Parcialmente completada | Inspección documentada |
| Portmán | La Unión | pueblo minero | media | Implementada (automática) | Pendiente |
| Llano del Beal | Cartagena | pueblo minero | media | Implementada (automática) | Pendiente |
| El Estrecho de San Ginés | Cartagena | pueblo minero | media | Implementada (automática) | Pendiente |
| El Beal | Cartagena | pueblo minero | media | Implementada (automática) | Pendiente |
| Alumbres | Cartagena | pueblo minero | media | Implementada (automática) | Pendiente |
| Roche | La Unión | pueblo minero | media | Implementada (automática) | Pendiente |
| La Manga del Mar Menor | Cartagena y San Javier (el límite atraviesa la franja) | urbanización turística | alta | Parcialmente completada | Inspección documentada |
| Playa Honda y Playa Paraíso | Cartagena | urbanización turística | media | Implementada (automática) | Pendiente |
| Mar de Cristal | Cartagena | urbanización turística | media | Implementada (automática) | Pendiente |
| Islas Menores | Cartagena | urbanización turística | media | Implementada (automática) | Pendiente |
| Los Nietos | Cartagena | pueblo costero | media | Implementada (automática) | Inspección documentada |
| Los Urrutias | Cartagena | pueblo costero | media | Implementada (automática) | Pendiente |
| El Carmolí y Punta Brava | Cartagena | pueblo costero | media | Implementada (automática) | Pendiente |
| Los Belones | Cartagena | pueblo del campo | media | Implementada (automática) | Pendiente |
| Atamaría y La Manga Club | Cartagena | urbanización turística | media | Implementada (automática) | Pendiente |
| El Algar | Cartagena | pueblo del campo | media | Implementada (automática) | Pendiente |
| Los Alcázares | Los Alcázares | pueblo costero (centro) y urbanización turística (Los Narejos, Bahía Bella) | alta | Parcialmente completada | Inspección documentada |
| Los Narejos | Los Alcázares | urbanización turística | media | Implementada (automática) | Pendiente |
| El Mojón (San Pedro) | San Pedro del Pinatar | urbanización turística | media | Implementada (automática) | Pendiente |
| San Javier | San Javier | barrio urbano | media | Implementada (automática) | Inspección documentada |
| Santiago de la Ribera | San Javier | urbanización turística | media | Implementada (automática) | Pendiente |
| San Pedro del Pinatar | San Pedro del Pinatar | barrio urbano | media | Implementada (automática) | Pendiente |
| Lo Pagán | San Pedro del Pinatar | pueblo costero | media | Implementada (automática) | Inspección documentada |
| Torre-Pacheco | Torre Pacheco | barrio urbano | media | Implementada (automática) | Inspección documentada |
| Roldán | Torre Pacheco | pueblo del campo | media | Implementada (automática) | Pendiente |
| Balsicas | Torre Pacheco | pueblo del campo | media | Implementada (automática) | Pendiente |
| Dolores | Torre Pacheco | pueblo del campo | baja | Implementada (automática) | Pendiente |
| San Cayetano | Torre Pacheco | pueblo del campo | baja | Implementada (automática) | Pendiente |
| Pozo Estrecho | Cartagena | pueblo del campo | media | Implementada (automática) | Inspección documentada |
| La Palma | Cartagena | pueblo del campo | media | Implementada (automática) | Pendiente |
| La Puebla | Cartagena | pueblo del campo | baja | Implementada (automática) | Pendiente |
| Avileses | Murcia | pueblo del campo | baja | Implementada (automática) | Pendiente |
| Lo Ferro | Torre Pacheco | pueblo del campo | baja | Implementada (automática) | Pendiente |
| El Mirador | San Javier | pueblo del campo | baja | Implementada (automática) | Pendiente |
| Pozo Aledo | San Javier | pueblo del campo | baja | Implementada (automática) | Pendiente |
| Los Camachos (Cartagena) | Cartagena | pueblo del campo | baja | Implementada (automática) | Pendiente |
| Santa Ana y El Plan | Cartagena | pueblo del campo | baja | Implementada (automática) | Pendiente |
| Miranda | Cartagena | pueblo del campo | baja | Implementada (automática) | Pendiente |
| La Aparecida | Cartagena | pueblo del campo | baja | Implementada (automática) | Pendiente |
| Escombreras | Cartagena | —(naves industriales) | baja | Pendiente | Pendiente |
| Calblanque, Monte de las Cenizas y Peña del Águila | Cartagena | espacio natural | alta | Implementada (automática: relieve y suelo) | Inspección documentada |
| Sierra Minera (La Unión–Portmán) | La Unión y Cartagena | espacio natural | alta | Implementada (automática: relieve y suelo) | Inspección documentada |
| Salinas y Arenales de San Pedro del Pinatar | San Pedro del Pinatar | espacio natural | media | Implementada (automática: relieve y suelo) | Inspección documentada |
| Espacios Abiertos e Islas del Mar Menor (incl. Marina del Carmolí) | varios | espacio natural | media | Implementada (automática: relieve y suelo) | Pendiente |
| Cabezo Gordo | Torre Pacheco | espacio natural | media | Implementada (automática: relieve y suelo) | Pendiente |
| Isla Grosa | Cartagena | espacio natural | media | Implementada (automática: relieve y suelo) | Pendiente |

## 5. Fichas de las localidades

Los monumentos, calles y comercios salen de OpenStreetMap dentro del radio indicado. El resto procede de los datos del mapa y de la observación de las capturas.

### Cabo de Palos
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 13442, z 7918 (radio 700 m)
- **Tipo de entorno:** pueblo pesquero y turístico · **Familia:** pueblo costero
- **Arquitectura característica:** casas bajas encaladas con carpintería azul y verde, algún bloque de 3–4 plantas frente al puerto
- **Monumentos y lugares (OSM):** Iglesia Santa María del Mar, Isla del Pato
- **Calles representativas (OSM, por longitud):** Subida al Faro, Calle Albahaca, Carretera a La Manga, Ronda de Poniente, Paseo de la Barra
- **Comercio (POI de OSM):** 22 restaurant, 11 bar, 5 cafe, 4 ice_cream, 2 bakery; árboles cartografiados: 307
- **Paisaje y vegetación:** promontorio de roca volcánica, calas, faro, pinar y palmeras en el paseo
- **Cultura y turismo:** faro (1865), puerto pesquero, iglesia de Santa María del Mar, buceo en Islas Hormigas
- **Estado gráfico:** piloto de la fase 3: PBR, coches glTF, palmeras HD, barcos detallados, faro modelado
- **Mejoras necesarias:** iglesia (sin referencias libres), rótulos reales de restaurantes del puerto
- **Recursos reutilizables:** todas las familias y kits · **Específicos:** iglesia de Santa María del Mar
- **Referencias:** docs/REFERENCIAS_CABO_DE_PALOS.md (49 fotos de Commons)
- **Prioridad:** alta · **Implementación:** Implementada · **Validación:** Validada provisionalmente por el usuario (dirección artística)
- **Limitaciones:** iglesia pendiente de fotos libres
- **Evidencia:** ![Cabo de Palos](img/f3b_ruta_puerto_faro.jpg)

### Cartagena (casco antiguo)
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -11346, z 11372 (radio 760 m)
- **Tipo de entorno:** casco histórico · **Familia:** casco histórico y modernista
- **Arquitectura característica:** edificios de 3–5 plantas, modernismo y eclecticismo (Palacio Aguirre, Casa del Piñón, Gran Hotel, Casa Cervantes), miradores acristalados, balcones de forja
- **Monumentos y lugares (OSM):** Ascensor panorámico, Augusteum, Ayuntamiento de Cartagena, Centro de Interpretación de la Historia de Cartagena y de la Cartagena Medieval, Iglesia Evangélica Española, Linterna, Maqueta Submarino Peral, Museo Naval
- **Calles representativas (OSM, por longitud):** Paseo de Alfonso XIII, Calle Real, Paseo de Alfonso XII, Calle Carlos III, Calle Ángel Bruna
- **Comercio (POI de OSM):** 97 restaurant, 41 bar, 39 cafe, 19 pharmacy, 14 fast_food; árboles cartografiados: 1285
- **Paisaje y vegetación:** cerros (Molinete, Concepción, Despeñaperros, Monte Sacro, San José), puerto y Muralla del Mar
- **Cultura y turismo:** Teatro Romano, Palacio Consistorial, Muralla del Mar, Museo Naval, submarino Peral, Augusteum, Semana Santa
- **Estado gráfico:** sillería en plantas bajas, imposta y pilastras, miradores en el kit; Palacio Consistorial y Teatro Romano ya modelados
- **Mejoras necesarias:** ornamentación modernista específica de los edificios con nombre; pavimento de piedra en la Calle Mayor (peatonal); Plaza de San Francisco
- **Recursos reutilizables:** familia histórica, miradores, kit de fachada, murallas de OSM · **Específicos:** fachadas singulares modernistas (requieren fotos con licencia libre)
- **Referencias:** OpenStreetMap (edificios con nombre e historic=*), Catastro
- **Prioridad:** alta · **Implementación:** Parcialmente completada · **Validación:** Inspección documentada (captura); pendiente de revisión del usuario
- **Limitaciones:** Calle Mayor peatonal: no se puede recorrer en coche
- **Evidencia:** ![Cartagena (casco antiguo)](img/f3c_cartagena_casco.jpg)

### Cartagena (Ensanche y barrios)
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -12300, z 9400 (radio 1800 m)
- **Tipo de entorno:** ciudad: ensanche y barrios residenciales · **Familia:** barrio urbano
- **Arquitectura característica:** bloques de 4–10 plantas de los años 60–80, ladrillo visto y enfoscados, torres en el Ensanche y en la Alameda de San Antón
- **Monumentos y lugares (OSM):** Iglesia Evangélica Española, Parroquia San Antonio Abad, Parroquia de Santa Florentina
- **Calles representativas (OSM, por longitud):** Ronda Transversal, Avenida Víctor Beltrí, Avenida Juan Carlos I, Carretera de La Palma, Calle Ángel Bruna
- **Comercio (POI de OSM):** 54 restaurant, 49 bar, 47 cafe, 39 pharmacy, 25 supermarket; árboles cartografiados: 7111
- **Paisaje y vegetación:** Alameda, parques urbanos, palmeras y ficus
- **Cultura y turismo:** Barrio de Peral, Los Dolores, San Antonio Abad, Santa Lucía
- **Estado gráfico:** ladrillo visto en parte de los bloques, carpintería de aluminio, escaparates nuevos
- **Mejoras necesarias:** variación de alturas reales ya viene del Catastro; más arbolado de alineación; mobiliario urbano
- **Recursos reutilizables:** familia urbana · **Específicos:** —
- **Referencias:** OpenStreetMap, Catastro
- **Prioridad:** alta · **Implementación:** Parcialmente completada · **Validación:** Inspección documentada
- **Limitaciones:** rendimiento exigente (zona más densa del mapa)
- **Evidencia:** ![Cartagena (Ensanche y barrios)](img/f3c_cartagena_barrio.jpg)

### La Unión
- **Municipio:** La Unión · **Cobertura:** completa (todo el municipio dentro del mapa) · **Sector:** x -2012, z 9710 (radio 1100 m)
- **Tipo de entorno:** ciudad minera · **Familia:** pueblo minero
- **Arquitectura característica:** casas de una y dos plantas en tonos tierra, almagra y mostaza; modernismo minero (Mercado Público, Casa del Piñón)
- **Monumentos y lugares (OSM):** Ayuntamiento de La Unión, Centro de Interpretación Parque Minero, Lavadero de Mina Remunerada, Museo Minero, Parque Minero de La Unión
- **Calles representativas (OSM, por longitud):** Camino del 33, Calle Murcia, Calle San Gil, Avenida Sierra Minera, Avenida de Mediterraneo
- **Comercio (POI de OSM):** 3 cafe, 2 pharmacy, 2 fast_food, 2 supermarket, 2 museum; árboles cartografiados: 1217
- **Paisaje y vegetación:** Sierra Minera: cabezos, terreras, balsas de estériles, chimeneas y castilletes
- **Cultura y turismo:** Parque Minero, Museo Minero, Festival del Cante de las Minas en el Mercado Público
- **Estado gráfico:** familia minera: paleta tierra, zócalo y esquinas de sillar; chimeneas y pozos reales de OSM en la sierra
- **Mejoras necesarias:** Mercado Público modelado (necesita referencias), terreras de colores en el relieve
- **Recursos reutilizables:** familia minera, territoryprops · **Específicos:** Mercado Público, castilletes reconocibles (Mina Las Matildes)
- **Referencias:** OpenStreetMap (man_made=chimney/mineshaft, historic)
- **Prioridad:** alta · **Implementación:** Parcialmente completada · **Validación:** Inspección documentada
- **Limitaciones:** los castilletes no están cartografiados en OSM salvo uno
- **Evidencia:** ![La Unión](img/f3c_launion.jpg)

### Portmán
- **Municipio:** La Unión · **Cobertura:** completa · **Sector:** x 199, z 12585 (radio 550 m)
- **Tipo de entorno:** pueblo minero y costero · **Familia:** pueblo minero
- **Arquitectura característica:** casas bajas, iglesia, puerto deportivo
- **Monumentos y lugares (OSM):** Museo Arqueológico de Portman
- **Calles representativas (OSM, por longitud):** Avenida de la Marina Española, Calle Sagasta, Paseo de Colon, Carretera Los Belones, Carretera de Los Belones
- **Comercio (POI de OSM):** 2 restaurant, 1 supermarket, 1 museum; árboles cartografiados: 118
- **Paisaje y vegetación:** bahía colmatada por estériles mineros, Sierra Minera
- **Cultura y turismo:** Museo Arqueológico, villa romana
- **Estado gráfico:** familia minera automática
- **Mejoras necesarias:** color de la playa de estériles, puerto
- **Recursos reutilizables:** familia minera, marina · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Llano del Beal
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 1648, z 8984 (radio 480 m)
- **Tipo de entorno:** pueblo minero · **Familia:** pueblo minero
- **Arquitectura característica:** casas de una planta en tonos tierra, plaza con iglesia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Calle Mayor, Calle General Vives, Calle Progreso, Calle José Rosique, Calle Campanada
- **Comercio (POI de OSM):** —; árboles cartografiados: 2
- **Paisaje y vegetación:** Sierra Minera
- **Cultura y turismo:** patrimonio minero
- **Estado gráfico:** familia minera automática, chimeneas y pozos de OSM cerca
- **Mejoras necesarias:** inspección específica
- **Recursos reutilizables:** familia minera · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### El Estrecho de San Ginés
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 2226, z 8298 (radio 380 m)
- **Tipo de entorno:** pueblo minero · **Familia:** pueblo minero
- **Arquitectura característica:** casas de una planta en tonos tierra, plaza con iglesia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Calle Mayor
- **Comercio (POI de OSM):** —; árboles cartografiados: 0
- **Paisaje y vegetación:** Sierra Minera
- **Cultura y turismo:** patrimonio minero
- **Estado gráfico:** familia minera automática, chimeneas y pozos de OSM cerca
- **Mejoras necesarias:** inspección específica
- **Recursos reutilizables:** familia minera · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### El Beal
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 1205, z 7652 (radio 380 m)
- **Tipo de entorno:** pueblo minero · **Familia:** pueblo minero
- **Arquitectura característica:** casas de una planta en tonos tierra, plaza con iglesia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** —
- **Comercio (POI de OSM):** —; árboles cartografiados: 13
- **Paisaje y vegetación:** Sierra Minera
- **Cultura y turismo:** patrimonio minero
- **Estado gráfico:** familia minera automática, chimeneas y pozos de OSM cerca
- **Mejoras necesarias:** inspección específica
- **Recursos reutilizables:** familia minera · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Alumbres
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -5255, z 10943 (radio 560 m)
- **Tipo de entorno:** pueblo minero e industrial · **Familia:** pueblo minero
- **Arquitectura característica:** casas de una planta en tonos tierra, plaza con iglesia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Acceso Dársena de Escombreras, Carretera a La Unión, Calle Mayor, Calle Bardizas, Calle Malecón
- **Comercio (POI de OSM):** 1 pharmacy; árboles cartografiados: 402
- **Paisaje y vegetación:** Sierra Minera
- **Cultura y turismo:** patrimonio minero
- **Estado gráfico:** familia minera automática, chimeneas y pozos de OSM cerca
- **Mejoras necesarias:** inspección específica
- **Recursos reutilizables:** familia minera · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Roche
- **Municipio:** La Unión · **Cobertura:** completa · **Sector:** x -6000, z 8700 (radio 700 m)
- **Tipo de entorno:** pueblo minero · **Familia:** pueblo minero
- **Arquitectura característica:** casas de una planta en tonos tierra, plaza con iglesia
- **Monumentos y lugares (OSM):** Museo Etnológico Municipal
- **Calles representativas (OSM, por longitud):** Calle Jacinto Benavente, Avenida de la Libertad, Calle Trovero Ambrosio Martínez, Avenida Francisco de Córdoba, Avenida Manuel Cano Vicedo
- **Comercio (POI de OSM):** 2 bar, 1 pharmacy, 1 museum; árboles cartografiados: 285
- **Paisaje y vegetación:** Sierra Minera
- **Cultura y turismo:** patrimonio minero
- **Estado gráfico:** familia minera automática, chimeneas y pozos de OSM cerca
- **Mejoras necesarias:** inspección específica
- **Recursos reutilizables:** familia minera · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### La Manga del Mar Menor
- **Municipio:** Cartagena y San Javier (el límite atraviesa la franja) · **Cobertura:** completa (del cabo de Palos a El Estacio) · **Sector:** —
- **Tipo de entorno:** franja turística entre dos mares · **Familia:** urbanización turística
- **Arquitectura característica:** torres de apartamentos de 10–20 plantas con terrazas corridas, bloques bajos, hoteles, centros comerciales (Zoco, Plaza Bohemia)
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** —
- **Comercio (POI de OSM):** —; árboles cartografiados: —
- **Paisaje y vegetación:** playas del Mediterráneo y del Mar Menor, dunas residuales, puerto Tomás Maestre, puente del Estacio
- **Cultura y turismo:** Gran Vía, Plaza Bohemia, Zoco, Puerto Tomás Maestre, Encañizadas
- **Estado gráfico:** torres con terrazas corridas, paleta turística, cantos blancos y franjas de color
- **Mejoras necesarias:** diferenciar más los dos mares desde la Gran Vía; puente del Estacio levadizo (datos en OSM)
- **Recursos reutilizables:** familia turística, marina · **Específicos:** puente del Estacio
- **Referencias:** OSM (Gran Vía, Plaza Bohemia, Zoco, puerto)
- **Prioridad:** alta · **Implementación:** Parcialmente completada · **Validación:** Inspección documentada
- **Limitaciones:** —
- **Evidencia:** ![La Manga del Mar Menor](img/f3c_lamanga.jpg)

### Playa Honda y Playa Paraíso
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 10850, z 8300 (radio 700 m)
- **Tipo de entorno:** urbanizaciones de playa · **Familia:** urbanización turística
- **Arquitectura característica:** según familia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida Julieta Orbaiceta, Avenida Playa Honda, Calle Río Segura, Calle Río Darro, Calle Río Jarama
- **Comercio (POI de OSM):** 3 restaurant, 2 bar, 1 cafe, 1 pharmacy, 1 supermarket; árboles cartografiados: 101
- **Paisaje y vegetación:** orilla sur del Mar Menor
- **Cultura y turismo:** —
- **Estado gráfico:** familia «urbanización turística» automática
- **Mejoras necesarias:** inspección específica y recorrido
- **Recursos reutilizables:** familia urbanización turística · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Mar de Cristal
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 8181, z 7270 (radio 480 m)
- **Tipo de entorno:** urbanización con puerto deportivo · **Familia:** urbanización turística
- **Arquitectura característica:** según familia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida Mar Menor, Carretera al Mar de Cristal, Calle Góngora, Calle Islas Canarias, Calle de Rembrandt
- **Comercio (POI de OSM):** 1 supermarket, 1 pharmacy; árboles cartografiados: 55
- **Paisaje y vegetación:** orilla sur del Mar Menor
- **Cultura y turismo:** —
- **Estado gráfico:** familia «urbanización turística» automática
- **Mejoras necesarias:** inspección específica y recorrido
- **Recursos reutilizables:** familia urbanización turística · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Islas Menores
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 7735, z 6788 (radio 480 m)
- **Tipo de entorno:** urbanización con puerto deportivo · **Familia:** urbanización turística
- **Arquitectura característica:** según familia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida Mar Menor, Calle Isla Espalmador, Calle Islas Canarias, Calle Islas Columbretes, Avenida Isla Cristina
- **Comercio (POI de OSM):** 2 supermarket, 1 pharmacy, 1 cafe; árboles cartografiados: 156
- **Paisaje y vegetación:** orilla sur del Mar Menor
- **Cultura y turismo:** —
- **Estado gráfico:** familia «urbanización turística» automática
- **Mejoras necesarias:** inspección específica y recorrido
- **Recursos reutilizables:** familia urbanización turística · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Los Nietos
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 5900, z 6350 (radio 600 m)
- **Tipo de entorno:** pueblo pesquero tradicional y club náutico · **Familia:** pueblo costero
- **Arquitectura característica:** según familia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Paseo Marítimo, Calle Galán, Avenida de España, Avenida del Progreso, Avenida de la Constitución
- **Comercio (POI de OSM):** 1 supermarket, 1 pharmacy; árboles cartografiados: 134
- **Paisaje y vegetación:** orilla sur del Mar Menor
- **Cultura y turismo:** —
- **Estado gráfico:** familia «pueblo costero» automática
- **Mejoras necesarias:** inspección específica y recorrido
- **Recursos reutilizables:** familia pueblo costero · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Inspección documentada
- **Limitaciones:** —
- **Evidencia:** ![Los Nietos](img/f3c_nietos.jpg)

### Los Urrutias
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 2217, z 2832 (radio 520 m)
- **Tipo de entorno:** pueblo costero tradicional · **Familia:** pueblo costero
- **Arquitectura característica:** según familia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Calle Antonio Reverte, Avenida Virgen del Mar, Avenida Mar y Tierra, Avenida de la Unificación, Paseo Marítimo Miguel Hernández Gómez
- **Comercio (POI de OSM):** 4 restaurant, 2 bar, 2 supermarket, 2 cafe, 1 pharmacy; árboles cartografiados: 122
- **Paisaje y vegetación:** orilla sur del Mar Menor
- **Cultura y turismo:** —
- **Estado gráfico:** familia «pueblo costero» automática
- **Mejoras necesarias:** inspección específica y recorrido
- **Recursos reutilizables:** familia pueblo costero · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### El Carmolí y Punta Brava
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 1050, z 1420 (radio 520 m)
- **Tipo de entorno:** pueblo costero junto al humedal · **Familia:** pueblo costero
- **Arquitectura característica:** según familia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Paseo de la Florida, Calle Laguna de Bañolas, Calle Laguna Grande de Quero, Calle Laguna Ruidera, Subida al Monte
- **Comercio (POI de OSM):** 1 restaurant; árboles cartografiados: 85
- **Paisaje y vegetación:** orilla sur del Mar Menor
- **Cultura y turismo:** —
- **Estado gráfico:** familia «pueblo costero» automática
- **Mejoras necesarias:** inspección específica y recorrido
- **Recursos reutilizables:** familia pueblo costero · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Los Belones
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 6775, z 9070 (radio 520 m)
- **Tipo de entorno:** pedanía agrícola · **Familia:** pueblo del campo
- **Arquitectura característica:** según familia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida de la Fuente, Calle Mayor, Calle Murillo, Calle Río Segre, Calle Mar Menor
- **Comercio (POI de OSM):** 5 restaurant, 1 fast_food; árboles cartografiados: 109
- **Paisaje y vegetación:** Campo de Cartagena
- **Cultura y turismo:** —
- **Estado gráfico:** familia «pueblo del campo» automática
- **Mejoras necesarias:** inspección específica y recorrido
- **Recursos reutilizables:** familia pueblo del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Atamaría y La Manga Club
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x 4500, z 11900 (radio 900 m)
- **Tipo de entorno:** complejo de golf y urbanización · **Familia:** urbanización turística
- **Arquitectura característica:** según familia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Las Brisas, Albatross
- **Comercio (POI de OSM):** 1 fuel, 1 restaurant, 1 cafe, 1 supermarket; árboles cartografiados: 1299
- **Paisaje y vegetación:** orilla sur del Mar Menor
- **Cultura y turismo:** —
- **Estado gráfico:** familia «urbanización turística» automática
- **Mejoras necesarias:** inspección específica y recorrido
- **Recursos reutilizables:** familia urbanización turística · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### El Algar
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -1088, z 6298 (radio 700 m)
- **Tipo de entorno:** pueblo agrícola · **Familia:** pueblo del campo
- **Arquitectura característica:** según familia
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Calle Piñero, Avenida La Unión, Calle Alzabara, Carretera de San Javier, Calle La Rambla
- **Comercio (POI de OSM):** 3 cafe, 2 restaurant, 2 bar, 2 supermarket, 1 fuel; árboles cartografiados: 101
- **Paisaje y vegetación:** Campo de Cartagena
- **Cultura y turismo:** —
- **Estado gráfico:** familia «pueblo del campo» automática
- **Mejoras necesarias:** inspección específica y recorrido
- **Recursos reutilizables:** familia pueblo del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Los Alcázares
- **Municipio:** Los Alcázares · **Cobertura:** completa · **Sector:** x 299, z -3760 (radio 1100 m)
- **Tipo de entorno:** pueblo costero turístico · **Familia:** pueblo costero (centro) y urbanización turística (Los Narejos, Bahía Bella)
- **Arquitectura característica:** casas bajas, bloques de apartamentos en primera línea, balnearios de madera sobre el agua
- **Monumentos y lugares (OSM):** Ayuntamiento de Los Alcázares, Fuente de los Pescadores, Iglesia Virgen de la Caridad, Iglésia Nuestra Señora de la Asunción, Museo Aeronáutico
- **Calles representativas (OSM, por longitud):** Avenida de la Libertad, Avenida Juan Pablo II, Avenida 13 de Octubre, Calle Jaén, Calle Manuel Acedo
- **Comercio (POI de OSM):** 17 restaurant, 10 fast_food, 7 cafe, 4 pharmacy, 3 fuel; árboles cartografiados: 608
- **Paisaje y vegetación:** playas del Mar Menor, paseo marítimo, palmeras
- **Cultura y turismo:** Museo Aeronáutico, Fuente de los Pescadores, balnearios
- **Estado gráfico:** familias automáticas, pantalanes y balnearios de madera existentes
- **Mejoras necesarias:** Balneario de La Encarnación (no figura en los datos de OSM del mapa)
- **Recursos reutilizables:** familias costera y turística · **Específicos:** Balneario de La Encarnación
- **Referencias:** OSM
- **Prioridad:** alta · **Implementación:** Parcialmente completada · **Validación:** Inspección documentada
- **Limitaciones:** —
- **Evidencia:** ![Los Alcázares](img/f3c_alcazares.jpg)

### Los Narejos
- **Municipio:** Los Alcázares · **Cobertura:** completa · **Sector:** x 1187, z -6289 (radio 700 m)
- **Tipo de entorno:** urbanización de costa · **Familia:** urbanización turística
- **Arquitectura característica:** chalés adosados y bloques bajos de apartamentos
- **Monumentos y lugares (OSM):** Iglesia de Jesucristo de los Santos de los últimos días
- **Calles representativas (OSM, por longitud):** Avenida Marqués de Rozalejo, Avenida de la Libertad, Avenida Justo Quesada, Calle Penélope, Avenida Radiobaliza Óscar
- **Comercio (POI de OSM):** 11 restaurant, 4 supermarket, 1 hotel, 1 pharmacy, 1 bar; árboles cartografiados: 499
- **Paisaje y vegetación:** playas del Mar Menor
- **Cultura y turismo:** —
- **Estado gráfico:** familia turística automática
- **Mejoras necesarias:** inspección específica
- **Recursos reutilizables:** familia turística · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### El Mojón (San Pedro)
- **Municipio:** San Pedro del Pinatar · **Cobertura:** completa · **Sector:** x 7889, z -15361 (radio 520 m)
- **Tipo de entorno:** urbanización de costa · **Familia:** urbanización turística
- **Arquitectura característica:** chalés adosados y bloques bajos de apartamentos
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Calle Valeta, Avenida del Mojón, Calle Mar Egeo, Calle Bergantín, Calle Clipper
- **Comercio (POI de OSM):** 2 bar, 2 restaurant, 1 pharmacy; árboles cartografiados: 339
- **Paisaje y vegetación:** playa del Mediterráneo y límite con Pilar de la Horadada
- **Cultura y turismo:** —
- **Estado gráfico:** familia turística automática
- **Mejoras necesarias:** inspección específica
- **Recursos reutilizables:** familia turística · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### San Javier
- **Municipio:** San Javier · **Cobertura:** completa · **Sector:** x 1801, z -11163 (radio 900 m)
- **Tipo de entorno:** cabecera municipal · **Familia:** barrio urbano
- **Arquitectura característica:** casas de dos plantas y bloques de 3–5
- **Monumentos y lugares (OSM):** Ayuntamiento de San Javier
- **Calles representativas (OSM, por longitud):** Avenida Aviación Española, Calle Neptuno, Avenida del Pinatar, Calle Maestre, Avenida de Miguel Ángel Blanco
- **Comercio (POI de OSM):** 6 restaurant, 4 fuel, 4 supermarket, 2 fast_food, 1 pharmacy; árboles cartografiados: 722
- **Paisaje y vegetación:** huerta y Mar Menor cercano
- **Cultura y turismo:** Ayuntamiento, Festival de Jazz
- **Estado gráfico:** familia urbana automática
- **Mejoras necesarias:** plaza y ayuntamiento
- **Recursos reutilizables:** familia urbana · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Inspección documentada
- **Limitaciones:** —
- **Evidencia:** ![San Javier](img/f3c_sanjavier.jpg)

### Santiago de la Ribera
- **Municipio:** San Javier · **Cobertura:** completa · **Sector:** x 4173, z -10963 (radio 750 m)
- **Tipo de entorno:** pueblo costero turístico · **Familia:** urbanización turística
- **Arquitectura característica:** bloques de apartamentos y chalés en el paseo, balnearios
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida Virgen de Loreto, Avenida Mar Menor, Avenida Academia General del Aire, Calle Virgen de la Caridad, Avenida Patrulla Acrobática Águila
- **Comercio (POI de OSM):** 7 restaurant, 3 bar, 3 fast_food, 3 hotel, 1 fuel; árboles cartografiados: 789
- **Paisaje y vegetación:** paseo marítimo, playas del Mar Menor
- **Cultura y turismo:** Academia General del Aire (base aérea), paseo Colón
- **Estado gráfico:** familia turística automática
- **Mejoras necesarias:** elementos aeronáuticos (monolito de la Academia General del Aire figura en OSM)
- **Recursos reutilizables:** familia turística · **Específicos:** Academia General del Aire (solo con referencias públicas)
- **Referencias:** OSM (Base Aérea, monolito)
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### San Pedro del Pinatar
- **Municipio:** San Pedro del Pinatar · **Cobertura:** casi completa (96 % del municipio) · **Sector:** x 5703, z -14252 (radio 1100 m)
- **Tipo de entorno:** cabecera municipal · **Familia:** barrio urbano
- **Arquitectura característica:** casas y bloques de 3–5 plantas, Palacio del Barón de Benifayó
- **Monumentos y lugares (OSM):** Ayuntamiento de San Pedro del Pinatar, Museo del Mar, Palacio barón de benifayó
- **Calles representativas (OSM, por longitud):** Avenida Doctor Artero Guirao, Calle Salvador Saura, Avenida Villa Alegría, Avenida de las Salinas, Calle Gabriel Cañadas
- **Comercio (POI de OSM):** 7 restaurant, 3 supermarket, 2 fuel, 2 pharmacy, 2 museum; árboles cartografiados: 947
- **Paisaje y vegetación:** salinas, pinar, molinos
- **Cultura y turismo:** Museo del Mar, Palacio del Barón de Benifayó
- **Estado gráfico:** familia urbana automática
- **Mejoras necesarias:** palacio con referencias
- **Recursos reutilizables:** familia urbana · **Específicos:** Palacio del Barón de Benifayó
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Lo Pagán
- **Municipio:** San Pedro del Pinatar · **Cobertura:** completa · **Sector:** x 5917, z -12600 (radio 650 m)
- **Tipo de entorno:** pueblo costero · **Familia:** pueblo costero
- **Arquitectura característica:** casas bajas, bloques de apartamentos en el paseo
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida de la Romería de la Virgen del Carmen, Calle Bilbao, Calle Marqués de Santillana, Calle Las Palmas, Calle José María Sanz Fargas
- **Comercio (POI de OSM):** 9 restaurant, 3 hotel, 1 fuel, 1 cafe, 1 bar; árboles cartografiados: 154
- **Paisaje y vegetación:** paseo, playa de La Puntica, salinas, baños de lodo
- **Cultura y turismo:** Baños de Lodo (en OSM), molinos de las salinas
- **Estado gráfico:** familia costera automática
- **Mejoras necesarias:** baños de lodo y pasarelas de madera
- **Recursos reutilizables:** familia costera · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Inspección documentada
- **Limitaciones:** —

### Torre-Pacheco
- **Municipio:** Torre Pacheco · **Cobertura:** completa · **Sector:** x -8699, z -4195 (radio 1000 m)
- **Tipo de entorno:** cabecera agrícola · **Familia:** barrio urbano
- **Arquitectura característica:** casas de dos plantas y bloques, ladrillo visto
- **Monumentos y lugares (OSM):** Ayuntamiento de Torre-Pacheco, Molino del Tío Pacorro
- **Calles representativas (OSM, por longitud):** Avenida Juan Carlos I, Calle Cartagena, Calle Víctor Pérez, Camino Molineta, Avenida Luis Manzanares
- **Comercio (POI de OSM):** 12 restaurant, 10 cafe, 7 bar, 5 pharmacy, 5 supermarket; árboles cartografiados: 1716
- **Paisaje y vegetación:** Campo de Cartagena: cultivos, invernaderos, molinos
- **Cultura y turismo:** Molino del Tío Pacorro, Ayuntamiento
- **Estado gráfico:** familia urbana automática
- **Mejoras necesarias:** molinos con referencias
- **Recursos reutilizables:** familia urbana · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Inspección documentada
- **Limitaciones:** —
- **Evidencia:** ![Torre-Pacheco](img/f3c_torrepacheco.jpg)

### Roldán
- **Municipio:** Torre Pacheco · **Cobertura:** completa · **Sector:** x -13344, z -10247 (radio 700 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Calle Murillo, Avenida de las Américas, Avenida de Balsicas, Calle Antonio Machado, Avenida de Torre Pacheco
- **Comercio (POI de OSM):** 2 restaurant, 1 fuel; árboles cartografiados: 445
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Balsicas
- **Municipio:** Torre Pacheco · **Cobertura:** completa · **Sector:** x -8880, z -12381 (radio 600 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida Ciudad de Murcia, Avenida Región de Murcia, Calle Poeta Madrid, Calle Infanta Elena, Avenida de los Cortaos
- **Comercio (POI de OSM):** 1 fuel, 1 police, 1 supermarket, 1 restaurant; árboles cartografiados: 38
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Dolores
- **Municipio:** Torre Pacheco · **Cobertura:** completa · **Sector:** x -1363, z -8005 (radio 600 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida Marqués de Rozalejo, Calle Ángel Sánchez Albadalejo, Calle Asturias, Calle Sevilla, Avenida de los Omeyas
- **Comercio (POI de OSM):** —; árboles cartografiados: 0
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### San Cayetano
- **Municipio:** Torre Pacheco · **Cobertura:** completa · **Sector:** x -3608, z -12337 (radio 500 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Calle Arce, Calle Albaricoque, Calle Joaquín Dicenta, Calle Sol, Calle Las Cortes
- **Comercio (POI de OSM):** 1 fuel; árboles cartografiados: 30
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Pozo Estrecho
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -12075, z -541 (radio 700 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida de la Estación, Carretera a Miranda, Avenida San Jerónimo, Calle Ruiseñor, Carretera a Albujón
- **Comercio (POI de OSM):** 2 police, 1 fuel, 1 supermarket; árboles cartografiados: 308
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Inspección documentada
- **Limitaciones:** —
- **Evidencia:** ![Pozo Estrecho](img/f3c_pozoestrecho.jpg)

### La Palma
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -9482, z 1741 (radio 700 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** Molino de Bolea
- **Calles representativas (OSM, por longitud):** Calle Antonio Serrano, Los Pérez de Abajo, Calle del Castaño, Calle Bonetero, Avenida Tomás Ferro
- **Comercio (POI de OSM):** 1 fuel; árboles cartografiados: 53
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** media · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### La Puebla
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -5754, z -1435 (radio 500 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** Molino de las Casicas
- **Calles representativas (OSM, por longitud):** Calle Marqués de la Ensenada, Camimo de Las Gilas, Calle Camino Romano, Calle Mandolina, Calle Doctor Marañón
- **Comercio (POI de OSM):** 2 bakery, 2 pharmacy, 1 fuel, 1 bar, 1 supermarket; árboles cartografiados: 41
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Avileses
- **Municipio:** Murcia · **Cobertura:** completa · **Sector:** x -7673, z -15906 (radio 500 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Calle Mariano Montesinos, Calle Mayor, Calle San Jerónimo, Calle Juventud, Calle Sol
- **Comercio (POI de OSM):** 1 pharmacy, 1 restaurant; árboles cartografiados: 0
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Lo Ferro
- **Municipio:** Torre Pacheco · **Cobertura:** completa · **Sector:** x -12387, z -10457 (radio 500 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida de Balsicas, Calle Núñez de Balboa, Calle Cristóbal Colón, Calle Murillo, Avenida Julián Romea
- **Comercio (POI de OSM):** —; árboles cartografiados: 41
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### El Mirador
- **Municipio:** San Javier · **Cobertura:** completa · **Sector:** x 66, z -15183 (radio 500 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** Iglesia de El Mirador
- **Calles representativas (OSM, por longitud):** Avenida Centramisa, Calle Laureados de España, Calle Principal, Calle Los Rosales, Calle del Sol
- **Comercio (POI de OSM):** 1 fuel, 1 church; árboles cartografiados: 19
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Pozo Aledo
- **Municipio:** San Javier · **Cobertura:** completa · **Sector:** x -93, z -11491 (radio 400 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Calle La Residencia, Avenida de Balsicas, Avenida Cartagena, Calle 15 de Mayo, Calle Marcelino Davó
- **Comercio (POI de OSM):** —; árboles cartografiados: 4
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Los Camachos (Cartagena)
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -5613, z 6538 (radio 400 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Acceso este a Cartagena, Calle Granizo, Calle Relámpago, Calle Tramontana, Calle Avena
- **Comercio (POI de OSM):** 1 restaurant; árboles cartografiados: 29
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Santa Ana y El Plan
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -13600, z 5300 (radio 900 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Camino XIV del Sifón, Camino de servicio, Avenida Venecia, Carretera de Murcia, Camino de Molino Derribao a La Capellanta
- **Comercio (POI de OSM):** 9 restaurant, 2 cafe, 2 supermarket, 1 fuel, 1 pharmacy; árboles cartografiados: 2593
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Miranda
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -14975, z 2400 (radio 500 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Calle Rodrigo de Caro, Calle de Tomelloso, Carretera de Los Piñuelas, Calle El Parnaso, Calle Diego de San Pedro
- **Comercio (POI de OSM):** —; árboles cartografiados: 21
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### La Aparecida
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -8789, z 4123 (radio 500 m)
- **Tipo de entorno:** pedanía del Campo de Cartagena · **Familia:** pueblo del campo
- **Arquitectura característica:** casas de una y dos plantas encaladas, zócalo pintado, iglesia y plaza
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Avenida San Javier, Carretera de La Unión, Calle Conde de Lemos, Calle de Francisco de Quevedo, Calle Aspas
- **Comercio (POI de OSM):** 1 pharmacy; árboles cartografiados: 1004
- **Paisaje y vegetación:** cultivos de regadío, invernaderos, caminos rurales
- **Cultura y turismo:** —
- **Estado gráfico:** familia del campo automática
- **Mejoras necesarias:** plaza e iglesia de cada pedanía
- **Recursos reutilizables:** familia del campo · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Implementada (automática) · **Validación:** Pendiente
- **Limitaciones:** —

### Escombreras
- **Municipio:** Cartagena · **Cobertura:** completa · **Sector:** x -7000, z 14000 (radio 1500 m)
- **Tipo de entorno:** valle industrial · **Familia:** —(naves industriales)
- **Arquitectura característica:** refinería, central térmica, depósitos
- **Monumentos y lugares (OSM):** —
- **Calles representativas (OSM, por longitud):** Acceso Dársena de Escombreras, Plaza Antonio Brufau
- **Comercio (POI de OSM):** —; árboles cartografiados: 345
- **Paisaje y vegetación:** valle entre sierras, puerto industrial
- **Cultura y turismo:** —
- **Estado gráfico:** edificios industriales del Catastro
- **Mejoras necesarias:** —
- **Recursos reutilizables:** — · **Específicos:** —
- **Referencias:** OSM
- **Prioridad:** baja · **Implementación:** Pendiente · **Validación:** Pendiente
- **Limitaciones:** —

## 6. Espacios naturales

Nombres y protección según `boundary=protected_area` y `leisure=nature_reserve` de OpenStreetMap.

| Espacio | Municipio | Figura | Rasgos | Representación actual | Evidencia |
|---|---|---|---|---|---|
| Calblanque, Monte de las Cenizas y Peña del Águila | Cartagena | parque regional | calas, dunas fósiles, salinas del Rasall, cabezos | relieve MDT05, matorral y pinos dispersos, playas | ![](img/f3c_calblanque.jpg) |
| Sierra Minera (La Unión–Portmán) | La Unión y Cartagena | paisaje minero | cabezos, terreras, balsas, chimeneas y pozos | relieve; chimeneas y pozos reales de OSM | ![](img/f3c_sierraminera.jpg) |
| Salinas y Arenales de San Pedro del Pinatar | San Pedro del Pinatar | parque regional y ZEPA | salinas, molinos, dunas, encañizadas | balsas salinas (landuse=salt_pond) ya pintadas en el suelo | ![](img/f3c_salinas.jpg) |
| Espacios Abiertos e Islas del Mar Menor (incl. Marina del Carmolí) | varios | paisaje protegido | humedales, islas (Mayor o del Barón, Perdiguera…) | humedal de OSM | — |
| Cabezo Gordo | Torre Pacheco | paisaje protegido | cerro aislado con cantera | relieve | — |
| Isla Grosa | Cartagena | ZEPA | isla frente a La Manga | relieve | — |

## 7. Apéndice: los 449 lugares con nombre del mapa

Cada nombre aparece con su tipo en OSM, el municipio según los límites de OSM (se marca «sin comprobar» cuando el punto cae fuera de los polígonos, como en La Manga o el mar), el número de edificios en su radio, la familia de su zona y la cobertura. Ninguno queda fuera de la lista.

| Lugar | Tipo | x | z | Municipio | Edificios | Familia de zona | Cobertura |
|---|---|---|---|---|---|---|---|
| Algameca Chica | suburb | -12783 | 12899 | Cartagena | 111 | costero o campo según distancia al mar | dentro |
| Alto del Villar | locality | 766 | -9228 | San Javier | 31 | costero o campo según distancia al mar | dentro |
| Alumbres | neighbourhood | -5255 | 10943 | Cartagena | 1030 | minero | dentro |
| Atamaría | neighbourhood | 3988 | 11541 | Cartagena | 420 | urb. turística | dentro |
| Avileses | neighbourhood | -7673 | -15906 | Murcia | 491 | costero o campo según distancia al mar | dentro |
| Balsicas | neighbourhood | -8880 | -12381 | Torre Pacheco | 1113 | costero o campo según distancia al mar | dentro |
| Balsicas de Arriba | locality | -10806 | -16541 | Murcia | 1 | costero o campo según distancia al mar | dentro |
| Barranco del Moro | locality | 1546 | 12239 | Cartagena | 14 | costero o campo según distancia al mar | dentro |
| Barriada California | neighbourhood | -14248 | 7549 | Cartagena | 493 | barrio urbano | dentro |
| Barriada Cuatro Santos | neighbourhood | -12308 | 9092 | Cartagena | 3472 | barrio urbano | dentro |
| Barriada Hispanoamérica | neighbourhood | -13643 | 7895 | Cartagena | 2789 | barrio urbano | dentro |
| Barriada San Cristóbal | neighbourhood | -12956 | 6424 | Cartagena | 1936 | costero o campo según distancia al mar | dentro |
| Barriada San Ginés | neighbourhood | -10524 | 10473 | Cartagena | 884 | barrio urbano | dentro |
| Barriada Santiago | neighbourhood | -9530 | 12104 | Cartagena | 408 | costero o campo según distancia al mar | dentro |
| Barriada Virgen de la Caridad | neighbourhood | -10904 | 9921 | Cartagena | 1166 | barrio urbano | dentro |
| Barriada de San José Obrero | neighbourhood | -14364 | 9387 | Cartagena | 935 | barrio urbano | dentro |
| Barriada de Santiago | neighbourhood | -14791 | 3027 | Cartagena | 498 | costero o campo según distancia al mar | dentro |
| Barriada de Villalba | neighbourhood | -13686 | 10418 | Cartagena | 312 | barrio urbano | dentro |
| Barrio de Peral | neighbourhood | -11584 | 8996 | Cartagena | 2963 | barrio urbano | dentro |
| Barrio de la Concepción | neighbourhood | -12496 | 11148 | Cartagena | 2547 | barrio urbano | dentro |
| Barrio del Carmen | neighbourhood | 6310 | -14482 | San Pedro del Pinatar | 1742 | barrio urbano | dentro |
| Base Aérea | neighbourhood | 4072 | -9170 | San Javier | 13 | costero o campo según distancia al mar | dentro |
| Beal | neighbourhood | 1205 | 7652 | Cartagena | 311 | minero | dentro |
| Boca Rambla | locality | -1033 | -1009 | Cartagena | 213 | costero o campo según distancia al mar | dentro |
| Borricén | neighbourhood | -5255 | 9889 | Cartagena | 9 | costero o campo según distancia al mar | dentro |
| Cabo de Palos | neighbourhood | 13442 | 7918 | Cartagena | 1235 | pueblo costero | dentro |
| Cala Flores | neighbourhood | 13077 | 8761 | Cartagena | 707 | urb. turística | dentro |
| Cala Reona | neighbourhood | 12763 | 9120 | Cartagena | 646 | urb. turística | dentro |
| Calblanque | locality | 9534 | 10877 | Cartagena | 2 | costero o campo según distancia al mar | dentro |
| Campobajo | locality | -7773 | 3702 | Cartagena | 12 | costero o campo según distancia al mar | dentro |
| Cartagena | city | -11671 | 9896 | Cartagena | 29404 | barrio urbano | dentro |
| Casa Blanca | locality | 3290 | -8148 | San Javier | 22 | costero o campo según distancia al mar | dentro |
| Casa del Cura | neighbourhood | -15032 | -14889 | Murcia | 135 | costero o campo según distancia al mar | dentro |
| Casas Lo Tacón | locality | 3663 | -15248 | San Pedro del Pinatar | 26 | costero o campo según distancia al mar | dentro |
| Casas de Chacón | locality | -13093 | -2975 | Torre Pacheco | 3 | costero o campo según distancia al mar | dentro |
| Casas de Sevilla | neighbourhood | -13112 | 10609 | Cartagena | 356 | barrio urbano | dentro |
| Casas de Ventura | locality | -6170 | 7056 | Cartagena | 21 | costero o campo según distancia al mar | dentro |
| Casas de las Cenizas | locality | 2776 | 13858 | Cartagena | 15 | costero o campo según distancia al mar | dentro |
| Casas del Faro | locality | 1480 | 13977 | Cartagena | 31 | costero o campo según distancia al mar | dentro |
| Casco Antiguo | neighbourhood | -11346 | 11372 | Cartagena | 2706 | casco histórico | dentro |
| Cañada de Marín | locality | -3668 | -16153 | Murcia | 111 | costero o campo según distancia al mar | dentro |
| Cañada de los Guirao | locality | -690 | -16070 | San Javier | 28 | costero o campo según distancia al mar | dentro |
| Central Térmica | neighbourhood | -8169 | 15148 | Cartagena | 79 | costero o campo según distancia al mar | dentro |
| Charcas calentadoras | locality | 7411 | -13591 | San Pedro del Pinatar | 27 | costero o campo según distancia al mar | dentro |
| Charcas cristalizadoras | locality | 7826 | -13032 | San Pedro del Pinatar | 32 | costero o campo según distancia al mar | dentro |
| Cimarros | locality | 6077 | 11722 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Colonia Julio Ruiz de Alda | neighbourhood | 4934 | -11756 | San Javier | 1278 | pueblo costero | dentro |
| Colonia San Francisco | neighbourhood | -6627 | -3465 | Torre Pacheco | 304 | costero o campo según distancia al mar | dentro |
| Coto del Sabinar | locality | 4216 | 8804 | Cartagena | 2 | costero o campo según distancia al mar | dentro |
| Cuesta de los Morenos | locality | -1402 | 9847 | La Unión | 800 | minero | dentro |
| Curva de la Culebra | locality | 7765 | -14195 | San Pedro del Pinatar | 1 | costero o campo según distancia al mar | dentro |
| Diente la Vieja | locality | -3325 | 12067 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Dolores | neighbourhood | -1363 | -8005 | Torre Pacheco | 1062 | costero o campo según distancia al mar | dentro |
| El Albardinal | neighbourhood | -8118 | -2630 | Torre Pacheco | 249 | costero o campo según distancia al mar | dentro |
| El Algar | neighbourhood | -1088 | 6298 | Cartagena | 2456 | costero o campo según distancia al mar | dentro |
| El Almidón | locality | -7072 | 5680 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| El Bohío | locality | -12953 | 5913 | Cartagena | 992 | costero o campo según distancia al mar | dentro |
| El Calvario | locality | -8710 | 13190 | Cartagena | 93 | costero o campo según distancia al mar | dentro |
| El Campamento | locality | -14219 | 8549 | Cartagena | 34 | barrio urbano | dentro |
| El Campo | locality | -11514 | -3057 | Torre Pacheco | 5 | costero o campo según distancia al mar | dentro |
| El Caperucho | locality | -6195 | 6914 | Cartagena | 24 | costero o campo según distancia al mar | dentro |
| El Carmolí | neighbourhood | 823 | 1439 | Cartagena | 812 | pueblo costero | dentro |
| El Cementerio | locality | -8370 | 12990 | Cartagena | 41 | costero o campo según distancia al mar | dentro |
| El Chichas | locality | -4932 | 6127 | Cartagena | 4 | costero o campo según distancia al mar | dentro |
| El Comadrón | locality | -12235 | 5129 | Cartagena | 104 | costero o campo según distancia al mar | dentro |
| El Cordonero | locality | -6390 | 5279 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| El Corralón | locality | 5989 | 10518 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| El Cucarell | locality | -10813 | 9539 | Cartagena | 858 | barrio urbano | dentro |
| El Descargador | locality | -1138 | 9339 | La Unión | 187 | minero | dentro |
| El Estrecho de San Ginés | neighbourhood | 2226 | 8298 | Cartagena | 461 | minero | dentro |
| El Gallo | locality | -7541 | 12154 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| El Garbanzal | locality | -3825 | 8896 | La Unión | 139 | costero o campo según distancia al mar | dentro |
| El Geringal | locality | -6665 | 4536 | Cartagena | 54 | costero o campo según distancia al mar | dentro |
| El Gorguel | locality | -2473 | 13688 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| El Hondo | locality | 3504 | -14427 | San Javier | 45 | costero o campo según distancia al mar | dentro |
| El Hondón | locality | -9811 | 10737 | Cartagena | 157 | costero o campo según distancia al mar | dentro |
| El Jarape | locality | -9865 | 7432 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| El Laberinto | locality | -1571 | 13270 | La Unión | 0 | costero o campo según distancia al mar | dentro |
| El Lazareto | neighbourhood | -2560 | 10160 | La Unión | 201 | minero | dentro |
| El Llano | locality | -3690 | -13980 | San Javier | 46 | costero o campo según distancia al mar | dentro |
| El Llano | locality | 825 | 9313 | Cartagena | 18 | costero o campo según distancia al mar | dentro |
| El Lugarico | neighbourhood | -786 | -7616 | San Javier | 305 | costero o campo según distancia al mar | dentro |
| El Mataperros | locality | -8415 | 11023 | Cartagena | 93 | costero o campo según distancia al mar | dentro |
| El Mirador | neighbourhood | 66 | -15183 | San Javier | 612 | costero o campo según distancia al mar | dentro |
| El Mojón | locality | 4516 | 12666 | Cartagena | 531 | urb. turística | dentro |
| El Mojón | neighbourhood | 7889 | -15361 | San Pedro del Pinatar | 1055 | urb. turística | dentro |
| El Nido | locality | -11657 | -15768 | Murcia | 0 | costero o campo según distancia al mar | dentro |
| El Olivar del Llano | locality | -7283 | -4314 | Torre Pacheco | 81 | costero o campo según distancia al mar | dentro |
| El Palmeral | locality | 2043 | -6394 | Los Alcázares | 1013 | urb. turística | dentro |
| El Palomar | locality | 2665 | -11816 | San Javier | 140 | costero o campo según distancia al mar | dentro |
| El Periñán | locality | -4692 | 4841 | Cartagena | 3 | costero o campo según distancia al mar | dentro |
| El Peñón | locality | -8610 | -16899 | Murcia | 0 | costero o campo según distancia al mar | en el borde |
| El Pino | locality | -1471 | 12475 | La Unión | 0 | costero o campo según distancia al mar | dentro |
| El Plameral | locality | 1066 | 2463 | Cartagena | 15 | costero o campo según distancia al mar | dentro |
| El Plan | neighbourhood | -14841 | 6281 | Cartagena | 296 | costero o campo según distancia al mar | dentro |
| El Porche | neighbourhood | -7996 | 10566 | Cartagena | 787 | costero o campo según distancia al mar | dentro |
| El Prior | locality | -14322 | -6558 | Torre Pacheco | 11 | costero o campo según distancia al mar | dentro |
| El Puerto | neighbourhood | -5 | 13158 | La Unión | 124 | costero o campo según distancia al mar | dentro |
| El Puntal | locality | 4878 | 10060 | Cartagena | 136 | costero o campo según distancia al mar | dentro |
| El Racilla | locality | -1778 | 6291 | Cartagena | 146 | costero o campo según distancia al mar | dentro |
| El Retiro | locality | -12294 | 6969 | Cartagena | 65 | barrio urbano | dentro |
| El Rosalar | neighbourhood | -13940 | 10245 | Cartagena | 249 | barrio urbano | dentro |
| El Salero | neighbourhood | 6414 | -14714 | San Pedro del Pinatar | 1366 | barrio urbano | dentro |
| El Seco Grande | locality | 9770 | -5813 | San Javier | 84 | urb. turística | dentro |
| El Tejar | locality | -11256 | 6856 | Cartagena | 31 | barrio urbano | dentro |
| El Toyo | locality | 8753 | -8502 | sin comprobar | 101 | urb. turística | dentro |
| El Zorra | locality | -9851 | 9435 | Cartagena | 372 | costero o campo según distancia al mar | dentro |
| Ensanche | neighbourhood | -11624 | 10241 | Cartagena | 1690 | barrio urbano | dentro |
| Escombreras | neighbourhood | -8778 | 14384 | Cartagena | 17 | costero o campo según distancia al mar | dentro |
| Esparragueral | neighbourhood | -15308 | -307 | Cartagena | 57 | costero o campo según distancia al mar | en el borde |
| Espines | locality | -7345 | 3037 | Cartagena | 20 | costero o campo según distancia al mar | dentro |
| Fatares | locality | -15386 | 13785 | Cartagena | 0 | costero o campo según distancia al mar | en el borde |
| Filo de Caballo | locality | 8600 | 8252 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Fontes | locality | -9870 | -2375 | Torre Pacheco | 15 | costero o campo según distancia al mar | dentro |
| Fuente y Horno | locality | 7263 | 10818 | Cartagena | 13 | costero o campo según distancia al mar | dentro |
| Galeria | locality | -4766 | -10865 | Torre Pacheco | 1 | costero o campo según distancia al mar | dentro |
| Garci-Pérez | locality | 9990 | 9423 | Cartagena | 2 | costero o campo según distancia al mar | dentro |
| Gollerón | locality | 10398 | 4570 | sin comprobar | 130 | urb. turística | dentro |
| Hortichuela | locality | -10109 | -8622 | Torre Pacheco | 15 | costero o campo según distancia al mar | dentro |
| Hoyamorena | locality | -4813 | -3175 | Torre Pacheco | 6 | costero o campo según distancia al mar | dentro |
| Huerto de las Calesas | locality | 2321 | 11265 | Cartagena | 4 | costero o campo según distancia al mar | dentro |
| Huncos | locality | 6279 | 11094 | Cartagena | 3 | costero o campo según distancia al mar | dentro |
| Isla de la Torrosa | locality | -14334 | 14558 | Cartagena | 4 | costero o campo según distancia al mar | dentro |
| Islas Menores | neighbourhood | 7735 | 6788 | Cartagena | 1364 | urb. turística | dentro |
| Jerónimo y Avileses | locality | -6539 | -15082 | Murcia | 1 | costero o campo según distancia al mar | dentro |
| Jimenado | locality | -13255 | -5353 | Torre Pacheco | 10 | costero o campo según distancia al mar | dentro |
| Juan Marcos | locality | 3788 | -11377 | San Javier | 654 | urb. turística | dentro |
| La Alberca | locality | -8126 | 14879 | Cartagena | 54 | costero o campo según distancia al mar | dentro |
| La Aparecida | neighbourhood | -8789 | 4123 | Cartagena | 618 | costero o campo según distancia al mar | dentro |
| La Atalaya | locality | 1767 | -15673 | San Javier | 154 | costero o campo según distancia al mar | dentro |
| La Batería | locality | -9343 | 9926 | Cartagena | 56 | costero o campo según distancia al mar | dentro |
| La Bobila | locality | -11478 | 4833 | Cartagena | 13 | costero o campo según distancia al mar | dentro |
| La Bodega | locality | -13935 | -15962 | Murcia | 12 | costero o campo según distancia al mar | dentro |
| La Campana | locality | -13802 | 6611 | Cartagena | 1319 | costero o campo según distancia al mar | dentro |
| La Campana | locality | -7948 | -3188 | Torre Pacheco | 185 | costero o campo según distancia al mar | dentro |
| La Capellanía | locality | -800 | 4333 | Cartagena | 24 | costero o campo según distancia al mar | dentro |
| La Cañada | locality | -10576 | -6097 | Torre Pacheco | 13 | costero o campo según distancia al mar | dentro |
| La Cerca | locality | -11153 | -397 | Cartagena | 27 | costero o campo según distancia al mar | dentro |
| La Chanca | locality | 9042 | -6871 | sin comprobar | 104 | urb. turística | dentro |
| La Clara | locality | -10125 | 4734 | Cartagena | 7 | costero o campo según distancia al mar | dentro |
| La Condesa | locality | -5258 | -14806 | Torre Pacheco | 40 | costero o campo según distancia al mar | dentro |
| La Cueva | locality | -4197 | -15910 | Murcia | 19 | costero o campo según distancia al mar | dentro |
| La Embestida | locality | 11080 | 3229 | sin comprobar | 320 | urb. turística | dentro |
| La Encañizada Nueva | locality | 8248 | -7715 | sin comprobar | 0 | costero o campo según distancia al mar | dentro |
| La Encañizada Vieja | locality | 7736 | -8627 | sin comprobar | 0 | costero o campo según distancia al mar | dentro |
| La Escucha | locality | -8106 | 9959 | Cartagena | 14 | costero o campo según distancia al mar | dentro |
| La Fausilla | locality | -4436 | 14928 | Cartagena | 7 | costero o campo según distancia al mar | dentro |
| La Fonseca | locality | -5591 | 9607 | Cartagena | 230 | costero o campo según distancia al mar | dentro |
| La Fontana | locality | -13151 | 11966 | Cartagena | 51 | costero o campo según distancia al mar | dentro |
| La Fortuna | locality | -821 | 10817 | La Unión | 4 | costero o campo según distancia al mar | dentro |
| La Galera | locality | -388 | 13771 | La Unión | 0 | costero o campo según distancia al mar | dentro |
| La Gloria | locality | 6472 | 9549 | Cartagena | 378 | costero o campo según distancia al mar | dentro |
| La Gori | locality | -14908 | 4900 | Cartagena | 11 | costero o campo según distancia al mar | dentro |
| La Grajuela | locality | 1815 | -14772 | San Javier | 108 | costero o campo según distancia al mar | dentro |
| La Hoya | locality | -4196 | -15353 | San Javier | 10 | costero o campo según distancia al mar | dentro |
| La Leona | locality | -6358 | 9573 | Cartagena | 45 | costero o campo según distancia al mar | dentro |
| La Llana | locality | 8819 | -9000 | sin comprobar | 3 | urb. turística | dentro |
| La Manga del Mar Menor | neighbourhood | 11885 | 5668 | Cartagena | 396 | urb. turística | dentro |
| La Manga del Mar Menor | neighbourhood | 10256 | -3460 | San Javier | 118 | urb. turística | dentro |
| La Marina | locality | 6910 | -14423 | San Pedro del Pinatar | 492 | barrio urbano | dentro |
| La Media Sala | locality | -1699 | -16887 | San Javier | 29 | costero o campo según distancia al mar | en el borde |
| La Molina | locality | 3228 | -14281 | San Javier | 91 | costero o campo según distancia al mar | dentro |
| La Palma | neighbourhood | -9482 | 1741 | Cartagena | 1741 | costero o campo según distancia al mar | dentro |
| La Parajola | locality | -14440 | 13617 | Cartagena | 25 | costero o campo según distancia al mar | dentro |
| La Parreta | locality | -6089 | 10619 | Cartagena | 48 | costero o campo según distancia al mar | dentro |
| La Patria | locality | -5153 | 9650 | Cartagena | 4 | costero o campo según distancia al mar | dentro |
| La Peraleja | locality | -3527 | 10832 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| La Peseta | locality | -3191 | 5038 | Cartagena | 2 | costero o campo según distancia al mar | dentro |
| La Petra | locality | -8278 | 6957 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| La Primavera | locality | 3485 | 9477 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| La Puebla | neighbourhood | -5754 | -1435 | Cartagena | 587 | costero o campo según distancia al mar | dentro |
| La Raya | locality | 5690 | -15991 | sin comprobar | 103 | costero o campo según distancia al mar | dentro |
| La Raya | locality | 6276 | -15753 | sin comprobar | 118 | costero o campo según distancia al mar | dentro |
| La Regente | locality | -3840 | 12958 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| La Roma | locality | -1407 | -3999 | Los Alcázares | 45 | costero o campo según distancia al mar | dentro |
| La Tejera | locality | -7611 | -15402 | Murcia | 187 | costero o campo según distancia al mar | dentro |
| La Tintorería | locality | 3603 | -14823 | San Pedro del Pinatar | 22 | costero o campo según distancia al mar | dentro |
| La Tira | locality | 8816 | 9862 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| La Torrecica | locality | -628 | -14554 | San Javier | 68 | costero o campo según distancia al mar | dentro |
| La Torrosa | locality | -15024 | 14206 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| La Unión | town | -2012 | 9710 | La Unión | 5689 | minero | dentro |
| La Vaguada | neighbourhood | -14806 | 9743 | Cartagena | 1247 | barrio urbano | dentro |
| La Venta | locality | -3474 | -16991 | Murcia | 77 | costero o campo según distancia al mar | en el borde |
| La Vereda | neighbourhood | -11590 | 8142 | Cartagena | 2242 | barrio urbano | dentro |
| Las Barracas | neighbourhood | 6867 | 9973 | Cartagena | 283 | costero o campo según distancia al mar | dentro |
| Las Beatas | neighbourhood | 4151 | -13482 | San Pedro del Pinatar | 336 | costero o campo según distancia al mar | dentro |
| Las Bodegas | locality | -6806 | 8097 | Cartagena | 148 | costero o campo según distancia al mar | dentro |
| Las Campillas | locality | 3462 | -11680 | San Javier | 152 | costero o campo según distancia al mar | dentro |
| Las Canas | locality | -6109 | -15400 | Murcia | 3 | costero o campo según distancia al mar | dentro |
| Las Carretillas | locality | -10364 | -15869 | Murcia | 0 | costero o campo según distancia al mar | dentro |
| Las Casicas | locality | -13060 | 5747 | Cartagena | 384 | costero o campo según distancia al mar | dentro |
| Las Cañadas | locality | -12294 | 6018 | Cartagena | 126 | costero o campo según distancia al mar | dentro |
| Las Cañas | locality | -7653 | 2831 | Cartagena | 41 | costero o campo según distancia al mar | dentro |
| Las Charcas | locality | 7420 | -11988 | San Pedro del Pinatar | 0 | costero o campo según distancia al mar | dentro |
| Las Cuevas | locality | -6672 | 9015 | Cartagena | 85 | costero o campo según distancia al mar | dentro |
| Las Esperanzas | neighbourhood | 5666 | -15716 | San Pedro del Pinatar | 238 | costero o campo según distancia al mar | dentro |
| Las Galeras | locality | -12420 | 13021 | Cartagena | 20 | costero o campo según distancia al mar | dentro |
| Las Lajas | locality | -2010 | 11082 | La Unión | 0 | costero o campo según distancia al mar | dentro |
| Las Lomas | locality | 7717 | 11696 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Las Lomas | neighbourhood | -128 | 6087 | Cartagena | 595 | costero o campo según distancia al mar | dentro |
| Las Lomas | neighbourhood | -12122 | 993 | Cartagena | 94 | costero o campo según distancia al mar | dentro |
| Las Lomas del Rame | neighbourhood | -1861 | -2300 | Los Alcázares | 354 | costero o campo según distancia al mar | dentro |
| Las Minas | locality | 12143 | 9424 | Cartagena | 17 | costero o campo según distancia al mar | dentro |
| Las Monarcas | locality | -881 | -9078 | Torre Pacheco | 37 | costero o campo según distancia al mar | dentro |
| Las Oliveras | neighbourhood | -3077 | 8562 | La Unión | 730 | minero | dentro |
| Las Palomas | locality | 7028 | -15076 | San Pedro del Pinatar | 121 | costero o campo según distancia al mar | dentro |
| Las Pocilgas | locality | -2688 | 10848 | La Unión | 0 | minero | dentro |
| Las Ratoneras | locality | 10429 | 9965 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Las Rocas | locality | -13731 | -2409 | Torre Pacheco | 3 | costero o campo según distancia al mar | dentro |
| Las Rochas | locality | -10325 | 6871 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Las Salinas | neighbourhood | 8176 | -12813 | San Pedro del Pinatar | 82 | costero o campo según distancia al mar | dentro |
| Llano Conejero | locality | -9854 | -14906 | Murcia | 2 | costero o campo según distancia al mar | dentro |
| Llano de Avileses | locality | -6685 | -16944 | Murcia | 0 | costero o campo según distancia al mar | en el borde |
| Llano de Murcia | locality | -1116 | -15785 | San Javier | 7 | costero o campo según distancia al mar | dentro |
| Llano de los Cegarras | locality | -11573 | -14942 | Murcia | 1 | costero o campo según distancia al mar | dentro |
| Llano del Beal | neighbourhood | 1648 | 8984 | Cartagena | 1024 | minero | dentro |
| Llanos del Sabinar | locality | 5355 | 9298 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Lo Campano | neighbourhood | -9146 | 12294 | Cartagena | 346 | costero o campo según distancia al mar | dentro |
| Lo Duro | locality | -13857 | -9059 | Torre Pacheco | 5 | costero o campo según distancia al mar | dentro |
| Lo Ferro | neighbourhood | -12387 | -10457 | Torre Pacheco | 479 | costero o campo según distancia al mar | dentro |
| Lo Gallego | locality | -10263 | 8870 | Cartagena | 36 | barrio urbano | dentro |
| Lo Guirao | locality | 239 | -16086 | San Javier | 217 | costero o campo según distancia al mar | dentro |
| Lo José | locality | -1351 | 7210 | Cartagena | 151 | costero o campo según distancia al mar | dentro |
| Lo Llerena | neighbourhood | -3253 | -12429 | San Javier | 431 | costero o campo según distancia al mar | dentro |
| Lo Luengo | locality | -1743 | 4795 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Lo Mayor | locality | -8885 | 7353 | Cartagena | 4 | costero o campo según distancia al mar | dentro |
| Lo Mitre | locality | 1742 | 5887 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Lo Moloy | locality | 1352 | 5136 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Lo Pagán | neighbourhood | 5917 | -12600 | San Pedro del Pinatar | 3565 | pueblo costero | dentro |
| Lo Pequeño | locality | -11999 | 7099 | Cartagena | 62 | barrio urbano | dentro |
| Lo Poyo | locality | 2954 | 5792 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Lo Salgado | locality | -10428 | 2962 | Cartagena | 58 | costero o campo según distancia al mar | dentro |
| Lo Subiela | locality | 239 | 5035 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Lo Tacón | locality | 3074 | -15600 | San Pedro del Pinatar | 56 | costero o campo según distancia al mar | dentro |
| Lo Tejero | locality | -3770 | 6194 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Lo Triviño | locality | -11680 | 4661 | Cartagena | 2 | costero o campo según distancia al mar | dentro |
| Lo Triviño | locality | -11489 | 4718 | Cartagena | 10 | costero o campo según distancia al mar | dentro |
| Loma de Abajo | neighbourhood | 5683 | -13502 | San Pedro del Pinatar | 1869 | barrio urbano | dentro |
| Loma de Arriba | neighbourhood | 4869 | -15687 | San Pedro del Pinatar | 134 | costero o campo según distancia al mar | dentro |
| Los Aguilones | locality | -7875 | 16057 | Cartagena | 11 | costero o campo según distancia al mar | dentro |
| Los Alcaraces | locality | -5992 | -7048 | Torre Pacheco | 21 | costero o campo según distancia al mar | dentro |
| Los Alcaraz | locality | -9917 | 5026 | Cartagena | 6 | costero o campo según distancia al mar | dentro |
| Los Alcázares | town | 299 | -3760 | Los Alcázares | 6682 | pueblo costero | dentro |
| Los Antolinos | neighbourhood | 4197 | -14355 | San Pedro del Pinatar | 197 | costero o campo según distancia al mar | dentro |
| Los Aparicios | locality | -6503 | 4822 | Cartagena | 13 | costero o campo según distancia al mar | dentro |
| Los Aragoneses | locality | 989 | 3704 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Los Arocas | locality | -625 | -14292 | San Javier | 58 | costero o campo según distancia al mar | dentro |
| Los Balanzas | neighbourhood | -9452 | 2775 | Cartagena | 207 | costero o campo según distancia al mar | dentro |
| Los Barreros | neighbourhood | -12684 | 8406 | Cartagena | 2781 | barrio urbano | dentro |
| Los Bartolomés | locality | -2210 | 4516 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Los Bastidas | locality | -8234 | -6026 | Torre Pacheco | 131 | costero o campo según distancia al mar | dentro |
| Los Beatos | neighbourhood | -4169 | 4604 | Cartagena | 108 | costero o campo según distancia al mar | dentro |
| Los Belones | neighbourhood | 6775 | 9070 | Cartagena | 1322 | campo | dentro |
| Los Benzales | locality | -337 | 6821 | Cartagena | 317 | costero o campo según distancia al mar | dentro |
| Los Buenos | locality | 2109 | -8664 | San Javier | 19 | costero o campo según distancia al mar | dentro |
| Los Cachimanes | locality | -12356 | -9085 | Torre Pacheco | 154 | costero o campo según distancia al mar | dentro |
| Los Camachos | locality | -4876 | -9721 | Torre Pacheco | 11 | costero o campo según distancia al mar | dentro |
| Los Camachos | neighbourhood | -5613 | 6538 | Cartagena | 171 | costero o campo según distancia al mar | dentro |
| Los Camachos | neighbourhood | -5475 | -9020 | Torre Pacheco | 98 | costero o campo según distancia al mar | dentro |
| Los Capellanes | locality | -12995 | 5003 | Cartagena | 86 | costero o campo según distancia al mar | dentro |
| Los Casanovas | locality | -6728 | -14542 | Murcia | 4 | costero o campo según distancia al mar | dentro |
| Los Castejones | locality | -12247 | -9480 | Torre Pacheco | 92 | costero o campo según distancia al mar | dentro |
| Los Caños | locality | -6530 | 5587 | Cartagena | 7 | costero o campo según distancia al mar | dentro |
| Los Ceballos | locality | -14272 | -14682 | Torre Pacheco | 33 | costero o campo según distancia al mar | dentro |
| Los Cegarras | locality | -11015 | -13256 | Murcia | 6 | costero o campo según distancia al mar | dentro |
| Los Celdranes | locality | -11646 | 739 | Cartagena | 2 | costero o campo según distancia al mar | dentro |
| Los Celdranes | locality | -9701 | 2735 | Cartagena | 236 | costero o campo según distancia al mar | dentro |
| Los Chalos | locality | 8938 | 7844 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Los Chandos | locality | -13803 | -4747 | Torre Pacheco | 32 | costero o campo según distancia al mar | dentro |
| Los Chaparros | locality | -11401 | 6374 | Cartagena | 50 | costero o campo según distancia al mar | dentro |
| Los Charcos | locality | -14092 | -906 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Los Colorados | locality | -1113 | -3022 | Los Alcázares | 346 | costero o campo según distancia al mar | dentro |
| Los Conejeros | locality | -9767 | -16769 | Murcia | 0 | costero o campo según distancia al mar | dentro |
| Los Conesas | locality | -12737 | 4367 | Cartagena | 143 | costero o campo según distancia al mar | dentro |
| Los Conesas | neighbourhood | -10842 | 1354 | Cartagena | 3 | costero o campo según distancia al mar | dentro |
| Los Cortijos | locality | -9217 | 3194 | Cartagena | 55 | costero o campo según distancia al mar | dentro |
| Los Cuarteros | neighbourhood | 6553 | -13294 | San Pedro del Pinatar | 3358 | costero o campo según distancia al mar | dentro |
| Los Cuencas | locality | -12173 | 4856 | Cartagena | 18 | costero o campo según distancia al mar | dentro |
| Los Curros | locality | -10666 | 5819 | Cartagena | 37 | costero o campo según distancia al mar | dentro |
| Los Cándidos | locality | -12761 | -14901 | Torre Pacheco | 5 | costero o campo según distancia al mar | dentro |
| Los Derramadores | locality | 1538 | 6576 | Cartagena | 6 | costero o campo según distancia al mar | dentro |
| Los Dolores | neighbourhood | -12913 | 7364 | Cartagena | 3124 | barrio urbano | dentro |
| Los Escribanos | locality | -5259 | 4488 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Los Gabatos | neighbourhood | -13474 | 7199 | Cartagena | 4382 | barrio urbano | dentro |
| Los Gallegos | locality | 3101 | -9779 | San Javier | 45 | costero o campo según distancia al mar | dentro |
| Los Garneses | locality | -652 | -16793 | San Javier | 24 | costero o campo según distancia al mar | dentro |
| Los Garridos | locality | 7898 | 8231 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Los Gómez | neighbourhood | 6066 | -14943 | San Pedro del Pinatar | 1499 | barrio urbano | dentro |
| Los Hernández | locality | 1505 | -14001 | San Javier | 26 | costero o campo según distancia al mar | dentro |
| Los Huertas | neighbourhood | -5799 | 9303 | La Unión | 392 | minero | dentro |
| Los Imbernones | neighbourhood | 6678 | -14676 | San Pedro del Pinatar | 930 | barrio urbano | dentro |
| Los Infiernos | locality | -7328 | -14678 | Murcia | 17 | costero o campo según distancia al mar | dentro |
| Los Infiernos | neighbourhood | -5610 | -13222 | Torre Pacheco | 71 | costero o campo según distancia al mar | dentro |
| Los Ingleses | locality | -9944 | 2447 | Cartagena | 327 | costero o campo según distancia al mar | dentro |
| Los Jorqueras | neighbourhood | -6747 | 9499 | Cartagena | 3 | costero o campo según distancia al mar | dentro |
| Los Llanos | locality | -819 | 5190 | Cartagena | 34 | costero o campo según distancia al mar | dentro |
| Los Lobos | locality | -5503 | 4750 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Los Lorenzos | locality | -1178 | -5419 | Los Alcázares | 4 | costero o campo según distancia al mar | dentro |
| Los Lucones | locality | -10890 | 3952 | Cartagena | 159 | costero o campo según distancia al mar | dentro |
| Los López | locality | -8843 | 6518 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Los López | locality | -9943 | 2980 | Cartagena | 136 | costero o campo según distancia al mar | dentro |
| Los Macocas | locality | -2788 | 4689 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Los Maestres | locality | -8022 | 9435 | Cartagena | 12 | costero o campo según distancia al mar | dentro |
| Los Manzanares | locality | -8298 | 2997 | Cartagena | 79 | costero o campo según distancia al mar | dentro |
| Los Marines | locality | -9776 | 2552 | Cartagena | 401 | costero o campo según distancia al mar | dentro |
| Los Martínez | locality | -10577 | 4707 | Cartagena | 3 | costero o campo según distancia al mar | dentro |
| Los Martínez | locality | -12751 | -11116 | Torre Pacheco | 190 | costero o campo según distancia al mar | dentro |
| Los Mateos | neighbourhood | -10251 | 11371 | Cartagena | 1978 | barrio urbano | dentro |
| Los Modestos | locality | -10691 | -15224 | Murcia | 0 | costero o campo según distancia al mar | dentro |
| Los Montanaros | locality | -5830 | -16171 | Murcia | 8 | costero o campo según distancia al mar | dentro |
| Los Montesinos | locality | 837 | -12975 | San Javier | 48 | costero o campo según distancia al mar | dentro |
| Los Mulas | locality | -6457 | 10002 | Cartagena | 21 | costero o campo según distancia al mar | dentro |
| Los Murcianos | locality | -15325 | 7369 | Cartagena | 1 | costero o campo según distancia al mar | en el borde |
| Los Narejos | neighbourhood | 1187 | -6289 | Los Alcázares | 1245 | urb. turística | dentro |
| Los Navarros | locality | -15292 | -15094 | Murcia | 159 | costero o campo según distancia al mar | en el borde |
| Los Negretes | locality | -10692 | 5168 | Cartagena | 9 | costero o campo según distancia al mar | dentro |
| Los Nietos | neighbourhood | 6028 | 6150 | Cartagena | 1104 | pueblo costero | dentro |
| Los Nietos Viejos | neighbourhood | 5662 | 6664 | Cartagena | 279 | pueblo costero | dentro |
| Los Pajares | locality | -3182 | 13844 | Cartagena | 4 | costero o campo según distancia al mar | dentro |
| Los Palomares | locality | -12972 | -15406 | Torre Pacheco | 0 | costero o campo según distancia al mar | dentro |
| Los Paredes | neighbourhood | -5489 | 9059 | La Unión | 396 | minero | dentro |
| Los Partidarios | hamlet | -4497 | 10395 | Cartagena | 56 | costero o campo según distancia al mar | dentro |
| Los Patojos | neighbourhood | -13964 | 9473 | Cartagena | 879 | barrio urbano | dentro |
| Los Pavos | locality | -3262 | 5738 | Cartagena | 5 | costero o campo según distancia al mar | dentro |
| Los Peñascos | neighbourhood | 6633 | -13897 | San Pedro del Pinatar | 1184 | barrio urbano | dentro |
| Los Pinochos | locality | -13866 | 10922 | Cartagena | 45 | barrio urbano | dentro |
| Los Pinos | neighbourhood | 728 | -16099 | San Javier | 246 | costero o campo según distancia al mar | dentro |
| Los Piñuelas | neighbourhood | -14273 | 4321 | Cartagena | 607 | costero o campo según distancia al mar | dentro |
| Los Plazas | neighbourhood | 6271 | -15228 | San Pedro del Pinatar | 783 | barrio urbano | dentro |
| Los Popos | locality | -14471 | 10233 | Cartagena | 521 | barrio urbano | dentro |
| Los Popos | locality | -8115 | 5277 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Los Rangos | locality | -444 | 5563 | Cartagena | 259 | costero o campo según distancia al mar | dentro |
| Los Ratos | locality | -11057 | -5677 | Torre Pacheco | 34 | costero o campo según distancia al mar | dentro |
| Los Riscales | locality | -6254 | 6024 | Cartagena | 44 | costero o campo según distancia al mar | dentro |
| Los Rocas | locality | 2168 | -16679 | San Javier | 103 | costero o campo según distancia al mar | dentro |
| Los Roches | locality | -5904 | 8195 | La Unión | 252 | minero | dentro |
| Los Rodríguez | locality | -7702 | 5935 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Los Rosiques | neighbourhood | -7089 | 4707 | Cartagena | 85 | costero o campo según distancia al mar | dentro |
| Los Ruices | locality | 2389 | -14722 | San Javier | 158 | costero o campo según distancia al mar | dentro |
| Los Salazares | neighbourhood | -10719 | 3659 | Cartagena | 185 | costero o campo según distancia al mar | dentro |
| Los Saurines | locality | -10569 | -10134 | Torre Pacheco | 156 | costero o campo según distancia al mar | dentro |
| Los Simones | locality | -3433 | 13250 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Los Solanos | locality | -9750 | 6641 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Los Sotos Nuevos | hamlet | -9527 | -6295 | Torre Pacheco | 95 | costero o campo según distancia al mar | dentro |
| Los Sáez | neighbourhood | 4430 | -13121 | San Pedro del Pinatar | 269 | costero o campo según distancia al mar | dentro |
| Los Sáez | neighbourhood | -1569 | -14385 | San Javier | 143 | costero o campo según distancia al mar | dentro |
| Los Sánchez | neighbourhood | -11836 | 2003 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Los Teodoros | locality | -14072 | 2223 | Cartagena | 5 | costero o campo según distancia al mar | dentro |
| Los Tomases | locality | -10256 | -14468 | Murcia | 2 | costero o campo según distancia al mar | dentro |
| Los Topares | neighbourhood | -5732 | 8871 | La Unión | 577 | minero | dentro |
| Los Triolas | locality | 12198 | 8079 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Los Tárragas | neighbourhood | 4757 | -15115 | San Pedro del Pinatar | 203 | costero o campo según distancia al mar | dentro |
| Los Ulloas | locality | -11619 | -5000 | Torre Pacheco | 51 | costero o campo según distancia al mar | dentro |
| Los Urrutias | neighbourhood | 2217 | 2832 | Cartagena | 1085 | pueblo costero | dentro |
| Los Valencianos | locality | 399 | -7998 | San Javier | 471 | costero o campo según distancia al mar | dentro |
| Los Veras | neighbourhood | 5775 | -15120 | San Pedro del Pinatar | 816 | barrio urbano | dentro |
| Los Ángeles | neighbourhood | 5012 | -15260 | San Pedro del Pinatar | 230 | costero o campo según distancia al mar | dentro |
| Lugar Nuevo | locality | -4995 | -7139 | Torre Pacheco | 18 | costero o campo según distancia al mar | dentro |
| Mar de Cristal | neighbourhood | 8181 | 7270 | Cartagena | 1008 | urb. turística | dentro |
| Marquesita e Hiti | locality | 1736 | 7582 | Cartagena | 82 | costero o campo según distancia al mar | dentro |
| Martínez del Huerto | locality | -5955 | -5153 | Torre Pacheco | 167 | costero o campo según distancia al mar | dentro |
| Matas Gordas | locality | 9668 | -3346 | sin comprobar | 3 | urb. turística | dentro |
| Media Legua | neighbourhood | -8731 | 10655 | Cartagena | 177 | costero o campo según distancia al mar | dentro |
| Mina Blanca | locality | 711 | 8127 | Cartagena | 49 | costero o campo según distancia al mar | dentro |
| Miranda | neighbourhood | -14975 | 2400 | Cartagena | 253 | costero o campo según distancia al mar | dentro |
| Molino Chirrete | neighbourhood | 5483 | -12857 | San Pedro del Pinatar | 2277 | pueblo costero | dentro |
| Molino Colorado | locality | -4257 | 5473 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Molino Derribado | neighbourhood | -12449 | 5511 | Cartagena | 149 | costero o campo según distancia al mar | dentro |
| Molino Tío Andrés | neighbourhood | 3036 | -10904 | San Javier | 914 | costero o campo según distancia al mar | dentro |
| Molinos Gallegos | neighbourhood | -10245 | 8522 | Cartagena | 58 | barrio urbano | dentro |
| Monte de las Cenizas | locality | 2769 | 13336 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Montes Franci | locality | -618 | 8301 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Ochande | locality | -13965 | -5732 | Torre Pacheco | 16 | costero o campo según distancia al mar | dentro |
| Ochando | locality | -15379 | -5288 | Torre Pacheco | 40 | costero o campo según distancia al mar | en el borde |
| Pachecas de Abajo | locality | 3471 | -16511 | San Pedro del Pinatar | 108 | costero o campo según distancia al mar | dentro |
| Pachequín | locality | -6510 | -16125 | Murcia | 1 | costero o campo según distancia al mar | dentro |
| Pedreras Altas | locality | -4692 | 9921 | Cartagena | 22 | costero o campo según distancia al mar | dentro |
| Perín | locality | -1246 | 8674 | La Unión | 4 | minero | dentro |
| Peñarroya | locality | -7469 | 15744 | Cartagena | 1 | costero o campo según distancia al mar | dentro |
| Playa Honda | neighbourhood | 10648 | 8451 | Cartagena | 897 | urb. turística | dentro |
| Playa Paraíso | neighbourhood | 11124 | 8191 | Cartagena | 590 | urb. turística | dentro |
| Poblado de Marina | neighbourhood | -14470 | 10560 | Cartagena | 213 | barrio urbano | dentro |
| Polígono de Santa Ana | neighbourhood | -13914 | 5766 | Cartagena | 1023 | costero o campo según distancia al mar | dentro |
| Ponce | locality | 2262 | 10237 | Cartagena | 7 | costero o campo según distancia al mar | dentro |
| Portmán | neighbourhood | 199 | 12585 | La Unión | 765 | minero | dentro |
| Pozo Aledo | neighbourhood | -93 | -11491 | San Javier | 242 | costero o campo según distancia al mar | dentro |
| Pozo Estrecho | neighbourhood | -12075 | -541 | Cartagena | 2005 | costero o campo según distancia al mar | dentro |
| Puerto de San Pedro | locality | 8523 | -12913 | San Pedro del Pinatar | 93 | costero o campo según distancia al mar | dentro |
| Punta Brava | neighbourhood | 1246 | 1406 | Cartagena | 1189 | pueblo costero | dentro |
| Punta Calera | neighbourhood | 1884 | -5862 | Los Alcázares | 1459 | urb. turística | dentro |
| Punta Negrete | locality | 7790 | 11999 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Punta de Algas | locality | 9363 | -9516 | sin comprobar | 0 | urb. turística | dentro |
| Punta del Cocedor | locality | 11169 | -4971 | San Javier | 91 | urb. turística | dentro |
| Punta del Galán | locality | 9895 | 1651 | sin comprobar | 414 | urb. turística | dentro |
| Punta del Hacho | locality | 6900 | 12285 | Cartagena | 0 | costero o campo según distancia al mar | dentro |
| Punta el Pedruchillo | locality | 9628 | -118 | San Javier | 485 | urb. turística | dentro |
| Rastrojera | locality | -6500 | 6470 | Cartagena | 22 | costero o campo según distancia al mar | dentro |
| Roche Alto | neighbourhood | -6034 | 8793 | La Unión | 512 | minero | dentro |
| Roche Bajo | neighbourhood | -6037 | 8602 | La Unión | 495 | minero | dentro |
| Roda | neighbourhood | -342 | -7206 | San Javier | 697 | urb. turística | dentro |
| Roldán | neighbourhood | -13344 | -10247 | Torre Pacheco | 2234 | costero o campo según distancia al mar | dentro |
| San Antonio Abad | neighbourhood | -12623 | 9722 | Cartagena | 2646 | barrio urbano | dentro |
| San Cayetano | neighbourhood | -3608 | -12337 | Torre Pacheco | 674 | costero o campo según distancia al mar | dentro |
| San Javier | town | 1801 | -11163 | San Javier | 6280 | barrio urbano | dentro |
| San Juan | neighbourhood | 6382 | -14881 | San Pedro del Pinatar | 1066 | barrio urbano | dentro |
| San Pedro del Pinatar | town | 5703 | -14252 | San Pedro del Pinatar | 11952 | barrio urbano | dentro |
| Sancti Spíritus | locality | 356 | 10593 | Cartagena | 2 | costero o campo según distancia al mar | dentro |
| Santa Ana | neighbourhood | -13264 | 4466 | Cartagena | 618 | costero o campo según distancia al mar | dentro |
| Santa Lucía | neighbourhood | -10166 | 11743 | Cartagena | 2037 | barrio urbano | dentro |
| Santa Rosalía | neighbourhood | -3728 | -5027 | Torre Pacheco | 146 | costero o campo según distancia al mar | dentro |
| Santiago de la Ribera | neighbourhood | 4173 | -10963 | San Javier | 1676 | urb. turística | dentro |
| Sierra Golf | neighbourhood | -11494 | -16878 | Murcia | 299 | urb. turística | en el borde |
| Soto de Miralles | locality | -453 | 840 | Cartagena | 4 | costero o campo según distancia al mar | dentro |
| Tajos Quebrados | locality | 11573 | 10404 | Cartagena | 4 | costero o campo según distancia al mar | dentro |
| Tiro de Pichón | locality | -2303 | 7334 | Cartagena | 7 | costero o campo según distancia al mar | dentro |
| Torre Abellán | locality | -8789 | -14831 | Murcia | 5 | costero o campo según distancia al mar | dentro |
| Torre Mínguez | locality | 2531 | -10583 | San Javier | 1608 | costero o campo según distancia al mar | dentro |
| Torre-Pacheco | town | -8699 | -4195 | Torre Pacheco | 7184 | barrio urbano | dentro |
| Torreblanca | neighbourhood | -3038 | 7754 | La Unión | 94 | costero o campo según distancia al mar | dentro |
| Torrecica | locality | 423 | -14729 | San Javier | 194 | costero o campo según distancia al mar | dentro |
| Torreciega | neighbourhood | -9966 | 9878 | Cartagena | 488 | costero o campo según distancia al mar | dentro |
| Tres Molinos | neighbourhood | -13980 | -15402 | Murcia | 78 | costero o campo según distancia al mar | dentro |
| Urbanización Alcalde de Cartagena | neighbourhood | -14953 | 10164 | Cartagena | 1008 | costero o campo según distancia al mar | dentro |
| Urbanización Bahía Bella | neighbourhood | -894 | -1450 | Cartagena | 513 | urb. turística | dentro |
| Urbanización Campo de Golf | neighbourhood | 4913 | 12097 | Cartagena | 1316 | urb. turística | dentro |
| Urbanización Castillitos | neighbourhood | -13138 | 7869 | Cartagena | 2399 | barrio urbano | dentro |
| Urbanización Estrella del Mar | neighbourhood | 2460 | 3806 | Cartagena | 582 | urb. turística | dentro |
| Urbanización Las Palmeras | locality | 7444 | -16070 | sin comprobar | 328 | costero o campo según distancia al mar | dentro |
| Urbanización Los Miradores del Puerto | neighbourhood | 10090 | -4834 | San Javier | 267 | urb. turística | dentro |
| Urbanización Mar Menor Golf | neighbourhood | -5197 | -4285 | Torre Pacheco | 1452 | urb. turística | dentro |
| Urbanización Media Sala | neighbourhood | -13014 | 8767 | Cartagena | 2060 | barrio urbano | dentro |
| Urbanización Mediterráneo | neighbourhood | -12856 | 9239 | Cartagena | 2730 | barrio urbano | dentro |
| Urbanización Nueva Cartagena | neighbourhood | -13378 | 9300 | Cartagena | 628 | barrio urbano | dentro |
| Urbanización Roche Alto | neighbourhood | -6650 | 8453 | Cartagena | 273 | minero | dentro |
| Urbanización Veneziola | neighbourhood | 9298 | -7553 | San Javier | 475 | urb. turística | dentro |
| Urbanización la Fuensanta | neighbourhood | -2372 | -1614 | Cartagena | 105 | costero o campo según distancia al mar | dentro |
| Urbanización la Torre Golf | neighbourhood | -13184 | -12753 | Torre Pacheco | 675 | urb. turística | dentro |
| Urbanización las Terrazas de la Torre | neighbourhood | -10533 | -9609 | Torre Pacheco | 333 | costero o campo según distancia al mar | dentro |
| Valle de Escombreras | locality | -6005 | 13762 | Cartagena | 55 | costero o campo según distancia al mar | dentro |
| Valle del Sol | neighbourhood | -15374 | -16353 | Murcia | 332 | costero o campo según distancia al mar | en el borde |
| Ventarique | locality | -9149 | 2844 | Cartagena | 73 | costero o campo según distancia al mar | dentro |
| Ventaríquez | locality | -9166 | 2239 | Cartagena | 792 | costero o campo según distancia al mar | dentro |
| Ventorrillos | neighbourhood | -13812 | 4510 | Cartagena | 910 | costero o campo según distancia al mar | dentro |
| Vereda de Roche | neighbourhood | -6399 | 8845 | Cartagena | 402 | minero | dentro |
| Veta de Magnetica | locality | -4839 | -10810 | Torre Pacheco | 1 | costero o campo según distancia al mar | dentro |
| Villa Nanitos | neighbourhood | 6684 | -12853 | San Pedro del Pinatar | 2583 | urb. turística | dentro |
| Villa Pilar | locality | -3644 | 4472 | Cartagena | 28 | costero o campo según distancia al mar | dentro |
| Vista Alegre | neighbourhood | -7767 | 10772 | Cartagena | 799 | costero o campo según distancia al mar | dentro |
| Zabalas | locality | -7659 | 3150 | Cartagena | 27 | costero o campo según distancia al mar | dentro |
