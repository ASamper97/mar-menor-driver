# Dirección artística de Mar Menor Driver

Este documento fija hacia dónde va el aspecto del juego. Incluye:
- por qué hoy no se ve como queremos, con las causas medidas en el código;
- qué estándar mínimo exigimos a cada recurso;
- la estrategia híbrida (generación procedural más recursos profesionales con licencia libre) para la fase 3.

Cada apartado distingue cuatro estados:
- **Mejora implementada:** el código está subido a la rama `remaster/cabo-de-palos`.
- **Mejora verificada:** comprobada con capturas o mediciones.
- **Prueba pendiente:** no ejecutada todavía.
- **Propuesta para la fase 3:** sin implementar.

> **Estado honesto (08/12/2026):** el juego **no** tiene una calidad gráfica equivalente a GTA V ni se acerca todavía. Las fases 1 y 2 han mejorado el rendimiento, la estabilidad y la fidelidad del trazado. Pero la imagen conserva una estética básica, de maqueta: vehículos geométricos, fachadas planas, materiales poco realistas, asfalto borroso y poca profundidad. Este documento parte de ese diagnóstico.

## 1. Objetivo visual

**Qué buscamos.** Un mundo abierto mediterráneo creíble a la altura de los ojos del conductor:
- luz dura de mediodía con sombras de color cálido y rebote del suelo claro;
- revoco con textura, persianas de lamas y desconchones;
- asfalto gastado y con brillo;
- coches con volúmenes y reflejos de coche real.

**Referencia de calidad.** El tratamiento de materiales y luz de los juegos de mundo abierto de consola, dentro de lo que permite WebGL2 en una gráfica integrada (Iris Xe a 30 fps en «equilibrada»).

**Referencias de lugar.** Cabo de Palos (casas bajas encaladas o en colores pastel, carpintería azul y verde, puerto pesquero), Cartagena (ensanche con miradores y bajos comerciales con persiana metálica) y La Manga (torres de apartamentos de los años 70 frente a dos mares).

**Fotos de referencia.** No hay todavía un banco de fotos propias. Se pide en el punto 7. La iglesia de Santa María del Mar pasa a la fase 3 por falta de referencias fiables (ver REMASTER.md).

**Identidad que se conserva:** la geografía real (OSM y ortofotos), la paleta mediterránea, la escala de calles estrechas y la variedad procedural de fachadas.

## 2. Diagnóstico de las capturas

Capturas analizadas: `img/f2z_cmp5_calle.jpg`, `img/f2z_cmp5_vehiculo.jpg` e `img/f2z_aparcados_antes_despues.jpg`. Pruebas de las causas: `img/ad_causas.jpg` e `img/ad_diag_luz_*.jpg`.

| # | Problema visible | Causa técnica comprobada en el código | Origen |
|---|---|---|---|
| 1 | **Carrocerías geométricas, «pastilla de jabón»** | `carbody.js` extruye una sección de **9 puntos por media sección** a lo largo de 64 tramos (24 en el tráfico, 18 en los aparcados). No hay piezas separadas: paragolpes, faros, retrovisores, pasos de rueda con volumen, juntas con profundidad. Las juntas, tiradores y la calandra se pintan en una textura de 1024 × 512 sobre una superficie lisa. Las proporciones salen de 6 a 12 puntos de perfil por estilo. | **Modelo 3D** |
| 2 | **Asfalto borroso y con píxeles** | El firme es la **ortofoto pintada en la textura del terreno**: 640 px por trozo de 500 m en «equilibrada» (**~0,78 m/px**; 0,49 m/px en «alta»). Encima solo hay ruido procedural multiplicativo: árido en celdas de 4,5 cm con `floor()`, grietas y parches. **No hay mapa de normales ni de rugosidad**: el asfalto no tiene relieve ni brillo y, de cerca, se ven los píxeles de la foto (`ad_causas`, 1). | **Texturas y materiales** |
| 3 | **Fachadas planas** | Las fachadas se dibujan en el sombreador `bld3` con colores lisos, manchas de ruido de baja frecuencia y huecos pintados. No hay textura de revoco, mapa de normales ni oclusión en las esquinas y la base. El relieve real (balcones, recercados, persianas) solo existe a menos de 100 m (kit). | **Materiales** |
| 4 | **Patrones con dientes de sierra** | Escaparates, rótulos, celosías y baldosas usan `step()`, `floor()` y `fract()` **sin filtrado por derivadas** (`fwidth`). De lejos parpadean y se ven en escalera (`ad_causas`, 2). | **Materiales (sombreador)** |
| 5 | **Sombras demasiado oscuras y azules** | Sol de 4,4 con luz ambiente hemisférica de solo **0,27** e intensidad del entorno de **0,34**. La relación sol/ambiente supera 10:1 y el cielo de la hemisférica es azul (0,55, 0,72, 1,0). Además, el posprocesado sube la saturación (1,1) y el contraste (1,07). Subir el ambiente (`ad_diag_luz_*`) aclara las sombras, pero las vuelve **más azules**: falta el rebote cálido del suelo y de las paredes claras, no solo intensidad. | **Iluminación** |
| 6 | **Sombras con bordes en escalera** | Mapa de sombras de 1024 px para un radio de 75 m (~0,15 m por texel) con PCF suave. Se rehace en fotogramas alternos. | **Iluminación (calidad o rendimiento)** |
| 7 | **Cristales y pintura sin reflejos creíbles** | El entorno de reflejos es un **degradado procedural de cielo** (`sky.js`, `envScene`): no contiene edificios, suelo ni horizonte. La pintura metalizada y los cristales «casi espejo» solo reflejan un gradiente: parecen plástico. | **Iluminación (entorno)** |
| 8 | **Vegetación de juguete** | Palmeras con tronco procedural y unas 16 frondas, con un atlas dibujado en canvas (`trees.js`). El monte bajo son mallas de pocos polígonos con color por vértice (`scatter.js`). No hay texturas fotográficas con alfa ni variación de tono por hoja. | **Modelo y texturas** |
| 9 | **Incoherencia entre recursos** | El Mistral GT (glTF con PBR) convive con coches procedurales, fachadas de sombreador y suelo de ortofoto. Cada sistema tiene su densidad de detalle y su respuesta a la luz: el ojo detecta las costuras. | **Dirección artística** |
| 10 | **Sensación general de maqueta** | Suma de lo anterior: aristas perfectas (sin biselado ni desgaste), superficies sin microdetalle, sombras de contacto débiles bajo objetos y en las esquinas pared-suelo, ausencia de cableado, bajantes, rótulos, suciedad y mobiliario. El oscurecimiento ambiental por pantalla (0,33 en «equilibrada») apenas compensa. | **Todo el conjunto** |

**Reparto de responsabilidad** (estimación cualitativa a partir del diagnóstico, no una medida):

| Fuente | Peso | Problemas |
|---|---|---|
| Modelo 3D | Alto | Coches, vegetación, mobiliario |
| Materiales y texturas | Muy alto | Asfalto, fachadas, aceras, patrones sin filtrar |
| Iluminación | Alto | Ambiente sin rebote, entorno sin escena, sombras duras |
| Posprocesado | Bajo | Solo agrava el contraste y la saturación; corregirlo solo no arregla nada |

## 3. Estándares mínimos de calidad para la fase 3

Todo recurso nuevo debe cumplirlos antes de integrarse.

**Escala y proporciones.** Medidas reales (m) y pivote en el suelo. Vehículos con la batalla y la vía reales de su segmento, con ruedas de 0,30–0,36 m de radio.

**Geometría:**
- Silueta reconocible a 50 m y biselado visible a 5 m.
- Pasos de rueda con volumen.
- Faros, pilotos, retrovisores y paragolpes como piezas.
- Sin caras internas sobrantes.

**Presupuesto de triángulos:**

| Recurso | Cerca | Medio | Lejos |
|---|---|---|---|
| Coche protagonista | 30.000–60.000 | — | — |
| Coche de tráfico | 8.000–15.000 | 3.000 | 800 |
| Palmera | 4.000–6.000 | — | — |
| Arbusto | 300–1.500 | — | — |
| Farola o banco | ≤ 1.500 | — | — |

**Materiales PBR** (flujo metal/rugosidad de glTF):
- Color base en sRGB.
- Normales en OpenGL (+Y).
- Rugosidad, metal y oclusión empaquetados en una sola textura ARM o ORM.
- Sin brillos ni sombras pintados en el color base.

**Texturas:**
- Densidad de detalle a la vista del conductor de **≥ 256 px/m en el suelo cercano**, mediante texturas repetibles con mezcla y nunca con la ortofoto sola.
- Atlas de 2048 px como máximo por tipo de vehículo.
- Compresión KTX2/Basis en la distribución.
- Mipmaps y filtrado anisótropo siempre.

**Patrones de sombreador:** todo patrón periódico debe filtrarse con derivadas (`fwidth`) o pasar a textura con mipmaps.

**Iluminación:**
- Contraste sol/sombra limitado, con rebote cálido del suelo.
- Entorno de reflejos con horizonte y edificios: HDRI real o captura de la escena.

**Rendimiento:**
- Ninguna incorporación puede costar más de 1 ms de GPU en la Iris Xe («equilibrada», 1536 × 770) sin una mejora visual que la justifique.
- Hay que medirla antes y después con los recorridos reproducibles.

**Licencias.** Solo CC0 o CC BY (con atribución en `ATTRIBUTION.md`). Nada de pago sin autorización, nada extraído de juegos comerciales y nada con marcas o logotipos de fabricantes reales.

## 4. Estrategia híbrida de recursos

| Qué | Procedural (se conserva) | Recurso profesional (fase 3) |
|---|---|---|
| Trazado | Calles, manzanas y huella de edificios (OSM), terreno (MDT), costa | — |
| Fachadas | Distribución de vanos, alturas, colores y kit de piezas, con el mismo *hash* JS⇄GLSL | **Materiales PBR** de revoco, estuco, piedra, azulejo y persiana en un atlas común, con el sombreador de fachadas eligiendo la capa |
| Suelo | Máscara de usos (asfalto, acera, tierra) y ortofoto como **color de baja frecuencia** | **Asfalto, acera, adoquín y tierra PBR repetibles** mezclados por la máscara, con microdetalle cercano y la ortofoto solo como tinte lejano |
| Vehículos | Física, suspensión, colisiones, daños, color e instanciado | **Modelos glTF** del coche protagonista y de 6–8 tipos de tráfico, con sus niveles de detalle |
| Vegetación | Distribución (OSM, pendiente, densidad) | **Modelos de palmera, pino y arbusto** con hojas en tarjetas con alfa e instanciados |
| Mobiliario y puerto | Colocación según OSM | **Modelos** de farola, banco, papelera, bolardo y barca |

## 5. Recursos candidatos con licencia compatible

Están verificados en las fuentes el 08/12/2026. Los tamaños son de descarga. «Impacto» es una estimación previa a medir.

**Licencias de las fuentes principales:**
- [Poly Haven](https://polyhaven.com/license): CC0, sin atribución obligatoria y con uso comercial permitido.
- [ambientCG](https://docs.ambientcg.com/license/): CC0 1.0, sin atribución y con uso comercial.

### 5.1 Materiales PBR

| Recurso | URL | Licencia | Formato | Resolución o tamaño | Compatibilidad | Impacto | Uso |
|---|---|---|---|---|---|---|---|
| Poly Haven *Clean Asphalt* | https://polyhaven.com/a/clean_asphalt | CC0 | JPG (color, normal GL, rugosidad, AO, ARM, desplazamiento) y glTF | Hasta 8K. En 1K: color 0,70 MB, normal 0,78 MB, ARM 0,76 MB. En 2K: 3,3 / 3,9 / 3,5 MB | Directa con `MeshStandardMaterial` o en el sombreador de suelo | 3 texturas de 1K, unos 12 MB de GPU sin comprimir (unos 3 MB en KTX2) | Calzada |
| Poly Haven *Worn Asphalt*, *Road Damaged*, *Asphalt 01–07* | https://polyhaven.com/a/worn_asphalt | CC0 | Ídem | Hasta 16K | Ídem | Ídem | Variantes gastadas y reparadas |
| ambientCG *Asphalt031*, *Asphalt033*, *Road007*, *Road012A* | https://ambientcg.com/view?id=Asphalt031 | CC0 | ZIP JPG/PNG (color, normal GL/DX, rugosidad, AO, desplazamiento) | 1K-JPG unos 8,7 MB por ZIP; 2K-JPG unos 31 MB | Ídem | Ídem | Alternativas y calzada con marcas (Road) |
| Poly Haven *White Stucco*, *White Stucco 02* | https://polyhaven.com/a/white_stucco | CC0 | Ídem | Hasta 8K | Capa del atlas de fachadas | Una capa de 1K en el atlas | Enfoscado encalado |
| Poly Haven *Yellow Plaster 02*, *Red Plaster Weathered*, *Blue Plaster Weathered*, *Worn Plaster Wall* | https://polyhaven.com/a/red_plaster_weathered | CC0 | Ídem | Hasta 16K | Ídem; el color se tiñe con la paleta procedural | Ídem | Revoco envejecido |
| ambientCG *Plaster001/002/007*, *PaintedPlaster017* | https://ambientcg.com/view?id=PaintedPlaster017 | CC0 | ZIP | 1K-JPG 4,7–8,1 MB | Ídem | Ídem | Variantes de revoco |
| Poly Haven *Concrete Wall 008*, *Cracked Concrete Wall*; ambientCG *Concrete034* | https://polyhaven.com/a/concrete_wall_008 · https://ambientcg.com/view?id=Concrete034 | CC0 | Ídem | Hasta 8K; *Concrete034* 1K-JPG 3,7 MB | Ídem | Ídem | Bloques de La Manga, muelle, bordillo |
| Poly Haven *Pavement 02*; ambientCG *PavingStones138/150/153* | https://polyhaven.com/a/pavement_02 · https://ambientcg.com/view?id=PavingStones150 | CC0 | Ídem | 1K-JPG 4,9–5,3 MB | Sombreador de aceras (ya repetible) | Una capa | Aceras y baldosa hidráulica |
| Poly Haven *Coast Sand Rocks 02*, *Coral Ground 02*, *Dry Riverbed Rock*, *Rocks Ground 05*, *Gravel Road* | https://polyhaven.com/a/coast_sand_rocks_02 | CC0 | Ídem | Hasta 16K | Sombreador de terreno (mezcla por máscara y pendiente) | 2–3 capas | Calas, monte, caminos |
| ambientCG *Rock051/058/063*, *Ground068/111* | https://ambientcg.com/view?id=Rock058 | CC0 | ZIP | 1K-JPG 5–10 MB | Ídem | Ídem | Roca caliza y suelo seco |
| Poly Haven HDRI *Blue Lagoon* (puerto con sol), *Bloem Olive House* (mediodía despejado) | https://polyhaven.com/a/blue_lagoon · https://polyhaven.com/a/bloem_olive_house | CC0 | HDR/EXR | 1K–16K | `PMREMGenerator`: entorno de reflejos | Un cubo PMREM de 256 px, coste casi nulo | **Reflejos de coches y cristales** (diagnóstico 7), mezclado con el cielo procedural según la hora |

### 5.2 Modelos

| Recurso | URL | Licencia | Formato | Polígonos | Compatibilidad | Impacto | Uso |
|---|---|---|---|---|---|---|---|
| *Milano '95 – Low poly model* (DanielZhabotinsky). Compacto europeo genérico de mediados de los 90, sin marca. | https://sketchfab.com/3d-models/122a22d210234596ad23623588d0d166 | CC BY 4.0 (atribución) | glTF por conversión de Sketchfab (requiere cuenta) | 18.064 caras, 20 texturas, 8 materiales | Hay que reorganizar nodos y materiales según el contrato del punto 6 | Con atlas y Meshopt: unas 3 llamadas de dibujo | Protagonista o tráfico cercano |
| *Lasley '67* y *Asti Stradale '89* (mismo autor) | https://sketchfab.com/3d-models/1269720ec7b84c899eac77c1d325141e · https://sketchfab.com/3d-models/97b15b067111443ebe05840137b49c65 | CC BY 4.0 | Ídem | 21.050 y 20.942 caras | Ídem | Ídem | Protagonistas clásicos. *Lasley* está inspirado en un compacto británico: revisar el parecido con la marca antes de usarlo. |
| *Generic passenger car pack* (comrade1280): 10 carrocerías genéricas | https://sketchfab.com/3d-models/20f9af9b8a404d5cb022ac6fe87f21f5 | CC BY 4.0 | Ídem | 69.312 caras en total (menos de 8.000 por coche), 57 texturas | Hay que unificar las texturas en un atlas | Instanciado: igual de llamadas que hoy | **Tráfico y aparcados** |
| Khronos *Car Concept* (ya en uso: Mistral GT) | https://github.com/KhronosGroup/glTF-Sample-Assets | CC BY 4.0 | GLB con Meshopt | 2,6 MB | Ya integrado | — | Protagonista |
| Khronos *ToyCar* | https://github.khronos.org/glTF-Assets/model/ToyCar | CC0 | GLB | — | Es un juguete: **no apto** | — | Descartado |
| Kenney *Car Kit* (más de 40 vehículos) | https://kenney-assets.itch.io/car-kit | CC0 | OBJ, FBX, glTF; 3,4 MB | Low-poly estilizado | Compatible, pero **estilo de dibujo animado incompatible** con la dirección realista | — | Solo maquetas de prueba |
| Poly Haven *Street Lamp 01* y *02* | https://polyhaven.com/a/street_lamp_01 | CC0 | glTF 1K/2K | 30.610 y 20.338 | Directa; hay que reducirlas a 1.500 triángulos | Instanciadas: 1–2 llamadas | Farolas |
| Poly Haven *Painted Wooden Bench*, *Modular Street Seating* | https://polyhaven.com/a/painted_wooden_bench | CC0 | glTF | 630 y 25.156 | Directa (la segunda, reducida) | Instanciado | Bancos del paseo |
| Poly Haven *Shrub 03*, *Shrub Sorrel 01*, *Fern 02*, *Potted Plant 04* | https://polyhaven.com/a/shrub_03 | CC0 | glTF | 16.955 / 3.319 / 6.232 / 6.097 | Hay que reducirlas | Instanciado | Arbustos, macetas de balcón |
| Poly Haven, plantas de escaneo (*Searsia Lucida*, *Quiver Tree*, *Island Tree*…) | https://polyhaven.com/models/plants | CC0 | glTF | 0,15–17 millones | **No aptas** sin rehacerlas: escaneos de cientos de miles a millones de polígonos | Inviable en tiempo real | Solo como fuente de texturas de hoja y corteza |
| Poly Haven *Boulder 01*, *Moon Rock 01–04* | https://polyhaven.com/a/boulder_01 | CC0 | glTF | 6.194–123.976 | Reducir a 500–2.000 | Instanciado | Rocas del monte y la costa |
| Poly Haven *Dutch Ship Medium*, *Ship Pinnace* | https://polyhaven.com/a/dutch_ship_medium | CC0 | glTF | 69.162 y 183.837 | Barcos históricos: **no aptos** para un puerto pesquero actual | — | Descartados |
| OpenGameArt *Fishing Boat – low poly* (crookedmouth) | https://opengameart.org/comment/56081 | CC0 | blend, OBJ, FBX, DAE; 1,1 MB | 772 | Convertir a glTF | Mínimo | Barca de base para rehacer |

### Huecos sin cubrir

No he encontrado con licencia CC0 o CC BY verificable:
- **palmeras realistas preparadas para tiempo real**;
- **barcas de pesca mediterráneas realistas**;
- **turismos actuales genéricos de calidad alta**.

Lo que hay es o de pago (CGTrader, Fab), o estilizado, o escaneos inviables. Opciones:
1. **Modelado propio en Blender** con texturas CC0 de Poly Haven y ambientCG. Es la vía recomendada para la palmera (*Phoenix canariensis* y *Washingtonia*), la barca de Cabo de Palos y la furgoneta típica.
2. **Encargo a un artista.** Requiere tu autorización de gasto.
3. **Modelos CC BY de Sketchfab revisados uno a uno.** Sin marcas ni logotipos, comprobando el permiso de modificación.

## 6. Propuesta técnica: vehículos protagonistas en glTF

**Punto de partida.** Ya existe en `car.js` (`attachGltf`, `dentGltf`), probado con el Mistral GT:
- El modelo glTF se carga con Meshopt y se escala a la longitud `L` de la ficha.
- Sus nodos de rueda pasan a los pivotes procedurales, así que la suspensión y el giro se conservan.
- La carrocería procedural se oculta. La física, la colisión y la sombra de contacto siguen saliendo de la ficha (`L`, `W`, `wb`, masa).
- Las abolladuras deforman las mallas de pintura del glTF.

### Contrato glTF del vehículo

1. **Ejes:** +Z hacia delante, +Y hacia arriba, metros. Origen en el suelo y en el centro de la batalla.
2. **Nodos:**
   - `Body` (chapa, con materiales `paint 1` y `paint 2`);
   - `Glass` (material `glass`);
   - `Interior`;
   - `WheelFrontL`, `WheelFrontR`, `WheelRearL` y `WheelRearR`, cada uno con el origen en el buje;
   - `Headlight` y `Brakelight` (materiales `headlight` y `brakelight`);
   - opcional: `Collider` (caja convexa simplificada, solo para comprobar la ficha).
3. **Materiales:**
   - un atlas de 2048 px para chapa, guarnecidos y luces, con textura ARM;
   - `paint 1` con color base blanco, que se tiñe por coche;
   - cristal con `KHR_materials_transmission` desactivado en «equilibrada» y alfa con reflejo en su lugar.
4. **Niveles de detalle:** `LOD0` (protagonista, 30.000–60.000 triángulos), `LOD1` (unos 8.000) y `LOD2` (unos 1.500, para el tráfico lejano y la sombra).
5. **Distribución:** GLB con Meshopt y texturas KTX2 (`KHR_texture_basisu`), de 1,5–3 MB por coche.

### Lo que no cambia

El modelo físico (`Vehicle`), la suspensión, las colisiones y el daño (salud y abolladuras) usan la **ficha** y los nodos estándar. Las colisiones siguen siendo círculos y cajas de la ficha, no la malla.

### Fases

1. Herramienta `tools/vehicle_import.py` con Blender sin interfaz. Normaliza ejes y escala, renombra nodos y materiales según el contrato, genera los niveles de detalle (decimate) y el atlas, y exporta GLB con Meshopt y KTX2.
2. Un protagonista nuevo (por ejemplo *Milano '95*) como prueba. Medir el coste de GPU y de carga y comparar capturas.
3. Sustituir el resto de protagonistas de uno en uno, manteniendo el procedural como respaldo si falla la carga (ya existe).
4. Tráfico: un GLB por tipo con `LOD1` y `LOD2`, instanciado por tipo como hoy, con 2 llamadas de dibujo por tipo y nivel.

## 7. Propuesta técnica: materiales PBR sin multiplicar llamadas ni memoria

1. **Atlas por familia de material** (`Texture2DArray` de WebGL2):
   - suelo: asfalto ×3, acera ×2, tierra, grava, arena;
   - fachadas: revoco ×4, piedra, azulejo, persiana.

   Cada familia ocupa 3 matrices de capas (color, normal y ARM) de 1024 px. Las mallas actuales (terreno por trozo, edificios por trozo) siguen siendo **una llamada de dibujo**: el sombreador elige la capa con la máscara de usos o con el *hash* de la fachada.
2. **La ortofoto pasa a ser tinte de baja frecuencia.** El detalle cercano sale de las texturas repetibles, con mezcla por altura y ruido para evitar repetición y tiles rotados (*stochastic tiling*). Así se resuelve el asfalto borroso sin subir la resolución de la ortofoto.
3. **Compresión KTX2/Basis UASTC** con `KTX2Loader` de three r170. Unas 8 capas de 1024 px por familia ocupan en GPU de 4 a 6 veces menos que en RGBA8.

   **Memoria estimada:** 2 familias × 3 matrices × 8 capas × 1 MB, que en BC7/ASTC queda en unos 12–16 MB de GPU.
4. **Filtrado:** mipmaps y anisotropía de 8 en todo. Los patrones que sigan en el sombreador, filtrados con `fwidth`.
5. **Luz:**
   - entorno PBR desde un HDRI CC0 mezclado con el cielo procedural según la hora;
   - ambiente con rebote cálido del suelo (sustituir la hemisférica azul por SH de 9 coeficientes calculados del entorno);
   - limitar la relación sol/ambiente a unos 6:1 de día;
   - revisar la saturación y el contraste del posprocesado.
6. **Medición obligatoria** con los recorridos reproducibles (`docs/bench`) antes de aceptar cada paso.

## 8. Estado

| Tema | Mejora implementada | Mejora verificada | Prueba pendiente | Propuesta para la fase 3 |
|---|---|---|---|---|
| Fachadas cercanas (kit 3D) | Sí (fase 2) | Capturas de 5 versiones | Coste de GPU en Iris Xe con el candidato | Materiales PBR de revoco y filtrado de patrones |
| Coches del tráfico y aparcados | Tipos, llantas, cristales, sombras de contacto, frenos | Capturas antes y después; triángulos | GPU en Iris Xe | Modelos glTF por tipo con niveles de detalle |
| Coche protagonista | Mistral GT en glTF; procedurales mejorados | Capturas | — | Contrato glTF y sustitución progresiva |
| Asfalto | Ruido procedural, borde y arcén | Capturas | — | PBR repetible con la ortofoto como tinte |
| Iluminación | — | Prueba de diagnóstico (`ad_diag_luz_*`) | — | HDRI, rebote cálido y relación sol/ambiente |
| Vegetación | Monte bajo procedural | Capturas | — | Palmeras y arbustos modelados con texturas CC0 |
| Puerto | Pantalanes | Capturas | — | Barca de pesca modelada e integración con el agua |
| Iglesia de Santa María del Mar | — | — | Referencias fiables | Fase 3, con fotos propias o con licencia |

**Pendiente antes de empezar la fase 3:**
1. Tu aprobación de esta dirección y de los recursos del punto 5.
2. Un banco de 30–50 fotos de referencia propias o CC (Cabo de Palos, Cartagena y La Manga: calle, puerto, fachada, suelo y coches) para calibrar color y materiales.
3. La decisión sobre el modelado propio o por encargo de palmeras, barca y furgoneta.

## 9. Estado tras la fase 3 (09/12)

| Tema | Implementado | Verificado | Pendiente |
|---|---|---|---|
| Iluminación | HDRI CC0, ambiente desde el entorno, tono neutro, gradación contenida (`b185711`) | Capturas de tres versiones | Noche: farolas algo más tenues |
| Materiales PBR | 12 materiales CC0 en `Texture2DArray`, mismas llamadas de dibujo (`f8dddcd`…`0935566`) | Capturas; +2,4 ms de GPU en Cabo (comparación relativa en Iris Xe) | KTX2; revoco envejecido aún manchado; arena de algunas playas |
| Patrones dentados | Antialias con `fwidth` en persianas, escaparates, celosías, barandillas y toldos | Capturas | — |
| Mobiliario | Terrazas y bancos glTF CC0 con LOD (`64b73f7`) | Capturas cercanas; +83k triángulos en Cabo | Farolas, boyas y salvavidas del puerto |
| Vehículos glTF | — | — | **Bloqueado**: Sketchfab exige sesión |
| Vegetación | Sin cambios | — | Palmeras, pinos y agaves propios |
| Roca del cabo | Paleta según las referencias (`d81ea89`) | Capturas | Forma de los acantilados |
| Iglesia | No se modela | Referencias contradictorias, sin foto libre del exterior | Foto propia o libre |

Inventario de recursos: `docs/ASSETS.md`. Referencias: `docs/REFERENCIAS_CABO_DE_PALOS.md`.

## 10. Estado tras la finalización del piloto (09/12, tarde)

| Tema | Implementado | Commit | Pendiente o riesgo |
|---|---|---|---|
| Coches del jugador | Seis modelos glTF de un mismo autor (Daniel Zhabotinsky, CC BY 4.0), estilo coherente de turismos europeos de los noventa y dos mil; matrículas españolas; física, daños y fichas de cada coche intactos | `dc0fb51`, `c8c4cdd` | Faros escamoteables del Flamenco siempre levantados; la furgoneta no lleva matrícula |
| Tráfico y aparcados | Nueve modelos del mismo autor, simplificados e instanciados; detalle glTF cerca y modelo procedural de lejos | `c8c4cdd` | El salto de modelo a 45–60 m se nota en algunos encuadres |
| Vegetación | Palmera canaria, datilera y washingtonia, pino piñonero, chumbera y palmito (CC BY 4.0) con detalle cercano instanciado; matas con lóbulos suavizados | `d248b16` | De lejos siguen las palmeras procedurales; los cocos de la palmera lejana no existen en la canaria |
| Barcos y puerto | Velero, lancha y llaüt detallados en los trozos cercanos (casco liso, cabinas con ventanas, candeleros, aparejo, neumáticos, red, radar); cabos, defensas y boyas ya existían | `ab1440e` | Sin nombres ni matrículas en los cascos; barcos lejanos sencillos |
| Agua | Rizado sin cuadrícula, rompiente por series y espuma en encaje; sin rompiente en las dársenas | `ab1440e` | La transparencia en la orilla sigue siendo uniforme |
| Fachadas | Estados nueva, vieja y deteriorada; revoco menos manchado; puertas de cuarterones o montante; carpintería de ventanas | `0f208fd`, `f853ab6` | Volúmenes de edificio todavía simples; sin rótulos reales de comercios |
| Suelo | Arena a escala real, cantos solo en la franja de orilla, roca fuera de la playa, borde de asfalto irregular | `0f208fd` | — |
| Noche | Faros del coche glTF recuperados, farolas más intensas en suelo y fachada | `7d72041` | Validar en la Iris Xe |
| Memoria de texturas | KTX2 (UASTC) 16 MB frente a 64 MB | `e6f80cd` | Validar visualmente en la Iris Xe |
| Iglesia | No se modela | — | Sigue sin foto libre del exterior |

El objetivo de esta tanda era que Cabo de Palos dejara de parecer una maqueta geográfica. No se afirma una calidad equivalente a GTA.

## 11. Identidad territorial (fase 3, del 3.7 al 3.11)

Fuera de Cabo de Palos, el criterio no es rehacer cada pueblo a mano. Hay un **nivel mínimo común** para todo el mapa y un **nivel superior** para los lugares emblemáticos. Dentro del nivel común, una **familia de arquitectura** distingue cada tipo de localidad. El sistema está en `src/territory.js`, con las zonas del inventario de `docs/TERRITORIAL_PLAN.md`.

| Familia | Referencia real | Decisiones |
|---|---|---|
| Pueblo costero | Cabo de Palos, Los Nietos, Los Urrutias, Lo Pagán | Cal y crema, carpintería azul y verde, persianas de lamas y rejas. Es la del piloto |
| Casco histórico y modernista | Casco de Cartagena (Calle Mayor, Puertas de Murcia) | Almagra, ocres, rosas y gris azulado. Planta baja de sillería almohadillada, imposta clara en cada forjado, pilastras entre huecos y esquinas de piedra. Miradores acristalados, forja negra, carpintería verde o marrón |
| Barrio urbano | Ensanche de Cartagena, San Javier, Torre-Pacheco, San Pedro | Bloques de los sesenta a los ochenta: ladrillo visto en casi la mitad, con cantos de forjado. Persianas de aluminio, aire acondicionado |
| Urbanización turística | La Manga, Playa Honda, Mar de Cristal, Los Narejos, Santiago de la Ribera | Blancos y salmón, canto de terraza blanco, franja de color por promoción, barandillas claras, toldos de colores. Torres con terrazas corridas |
| Pueblo del campo | Pedanías del Campo de Cartagena | Cal blanca con zócalo pintado (ocre, azul, gris o verde) y recercados de color; pocas plantas |
| Pueblo minero | La Unión, Portmán, El Llano del Beal, El Estrecho | Tierras, almagra y mostaza; zócalo oscuro, esquinas de sillar y algún mirador |

**Paisaje:**
- **Agrícola:** huertos en hileras sobre las parcelas de OSM, surcos sobre la ortofoto sin cambiar su color e invernaderos de plástico multicapilla.
- **Minero:** chimeneas, pozos y el castillete cartografiado, en su posición real.
- **Urbano:** marquesinas, contenedores de reciclaje y la señal S-500 de entrada a población, también en posición real.

**Lo que no se hace:**
- inventar monumentos o fachadas singulares sin referencias;
- saturar las calles de objetos: solo se añade lo que está cartografiado;
- usar las mismas paletas y piezas en todo el territorio.

**Riesgo pendiente:** las zonas son círculos alrededor de cada núcleo. En los bordes entre familias, un edificio puede tomar la de su vecino. Se corrige con zonas más pequeñas o, más adelante, con polígonos de barrio.

## 12. Personalidad territorial (fase 3, 10/12)

- **Lugares emblemáticos**: solo lo documentado. Plantas reales (altura por número de plantas), materiales citados (ladrillo visto, piedra, cinc), torreones y cúpulas, miradores, balaustradas. Si la fuente no dice el color, tono neutro y confianza baja en la ficha.
- **Molinos**: dos tipos, no un modelo pintado de otro color. Harinero del Campo: encalado, con andén. Salinero de San Pedro: arenisca vista, sin andén, con canal de toma.
- **Noche**: los vehículos reciben la misma luz cálida de farola que las fachadas; la carrocería se lee, pero la escena sigue siendo nocturna.
- **Comercios**: interior visible de día, rótulos legibles con nombres genéricos inventados, sin marcas ni colores corporativos. Los negocios locales de OSM conservan su nombre real.
- **Campo**: dentro de las parcelas cultivadas no hay monte; la vegetación silvestre va en las lindes. Árboles de huerto con copa irregular y marras.

## 13. Consolidación (fase 3, 10/12 tarde)

- **Silueta primero:** los torreones son edificios con la misma fachada que el cuerpo principal (no cajas de color liso) y las cúpulas llevan tambor, nervios y linterna; la proporción se toma de las plantas reales.
- **Iglesias de pueblo:** cada una con el rasgo que se ve en las fotos (torre centrada, en esquina o exenta; espadaña; cúpula de teja; cubierta de tienda). Colores medidos a ojo de fotos públicas: confianza media.
- **Noche:** la farola ilumina el color del suelo con caída suave y deja valles entre farolas; nada de manchas amarillas planas ni aceras negras junto a una calzada iluminada. No se busca una noche diurna.
- **Campo:** hileras solo donde la ortofoto muestra cultivo verde; el resto, parcela labrada o en seco con su textura. Cerca, racimos de hojas; lejos, volúmenes simples.
- **Rótulos:** solo el oficio. Un nombre propio inventado se lee como un negocio real que no existe.

## 14. Cierre de la fase 3 (10/12 noche)

- **Iglesias y templos:** teja árabe con canales e hiladas en toda cubierta inclinada; muros con revoco que varía, pilastras en las esquinas y contrafuertes; huecos con jambas, dintel o arco que sobresalen para que se lean hundidos; acera perimetral y escalones para asentarlos; proyectan sombra. Un templo sin foto lleva solo lo que dice OSM (planta y uso): nave encalada, teja y portada, **sin torre**.
- **Kit local:** piezas pequeñas y verificables antes que monumentos inventados: fuentes en su sitio de OSM, banderas en los ayuntamientos, siluetas a escala de lo que tiene medidas públicas (C-101). Lo figurativo (estatuas) no se modela.
- **Campo:** verdes apagados, sin elegir especie; variación de vigor y marras; tierra en los bordes de parcela.
- **Comercio:** escaparates solo en lados a la calle y donde hay comercio o es casco o barrio urbano; el resto de bajos son viviendas (puerta y ventanas).

## 15. Cierre territorial (fase 3, 11/12)

- **Pavimentos de los lugares prioritarios** (`src/plazas.js`): se dibujan en el sombreador con coordenadas de la calle o
  de la plaza, sin texturas nuevas. Cada tipo tiene su tamaño de losa, su aparejo a matajunta y sus bandas: Calle Mayor
  (losa clara pulida de 0,4 × 0,6 m, banda oscura transversal cada 7,5 m), plazas (losa de 0,8 m con retícula de 6,4 m),
  muelle de Alfonso XII (losa de 0,5 × 1 m) y paseos marítimos (losa clara de 0,4 m). Las juntas se apagan con la distancia
  para que no haya muaré y son más rugosas que la losa (la Calle Mayor brilla un poco, como en las fotos).
- **La malla del suelo manda**: el pavimento sigue la altura exacta de la malla del trozo cercano y sube el bordillo donde
  hay acera, porque en las plazas en cuesta la malla queda hasta 0,3 m por encima de la altura bilineal.
- **Ficus de San Francisco**: varias copas del árbol de alineación escaladas por ejemplar (copa ancha, troncos múltiples)
  y alcorque elevado con banco de azulejo azul y blanco. No es un modelo de especie; la silueta y la sombra sí lo son.
- **Figuras de monumentos**: volúmenes simples sobre peana (bronce o mármol), sin rasgos. Marcan la presencia y la escala del
  monumento sin reproducir la escultura.
- **Zoco**: encalado, alero de teja y arcos de medio punto adosados a los lados exteriores (relieve, no soportal
  transitable), torre almenada blanca. Los escaparates de los bajos se ven a través de los arcos.
- **Boyas del Estacio**: castillete IALA A con marca de tope (cilindro rojo, cono verde) y destello nocturno según el grupo
  de OSM.
