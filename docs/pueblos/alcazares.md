# Los Alcázares

Ruta de noche de unos 1.300 m: iglesia de la Asunción, avenida de la Libertad, Ayuntamiento, avenida 13 de Octubre, Real de la Feria, iglesia de la Caridad y paseo de La Concha, con el balneario de madera al fondo.

## Qué es dato y qué es estimación

| Elemento | Dato | Estimación |
|---|---|---|
| Ayuntamiento (`alcazares`) | Planta del catastro. Fachadas a la avenida y a la plaza vistas en foto: muro de vidrio, reloj, marquesina «CASA CONSISTORIAL», seis columnas, gradas, letras de seto y mástiles | Medidas de huecos y molduras; interior del vestíbulo |
| Iglesia de la Asunción (`alcazares_asuncion`) | Planta; torre con dos óculos, hornacina, campanario y chapitel, vistos en la vista aérea municipal (colores actuales). Costados de la torre con arco ciego, óculos y ventana de medio punto, y laterales con pilastras, óculos y siete tramos, vistos en fotos antiguas de Región de Murcia Digital | Alturas (el catastro solo da una planta) |
| Paseo de la Feria (`alcazares_paseo`) | Plantas del catastro; soportal de arcos anaranjados, balcones corridos de chapa blanca, alero de madera, maceteros y farola de dos brazos, en una foto antigua de Región de Murcia Digital; toldos en rombo y sus colores, en la ortofoto | Número de vanos, altura exacta de las plantas, testeros y trasera; número de mesas y maceteros. Falta una foto actual |
| Letras de seto | Sitio y dirección en la ortofoto: siguen la avenida y miran a ella | Tamaño, por la foto municipal |
| Iglesia de la Caridad (`alcazares_caridad`) | Planta y fachada: albardilla ocre, cruz, reloj, rótulo y lamas | Altura y remate del campanario, que la foto corta; laterales y trasera |
| Real de la Feria (`alcazares_feria`) | Planta, gran arco con rótulo y reloj, galería corrida, alero y terrazas; blanco, como en la foto de 2025 | Número exacto de vanos en las otras tres fachadas; los toldos |
| Balneario de La Concha (`alcazares_balneario`) | Sitio, tamaño y tarima en la ortofoto; listas azules y blancas, linterna y rótulo en foto | Altura. La orilla del juego se ha corregido aquí con la ortofoto (ver «Orilla») |
| Toldos de colores (`alcazares_toldos`) | Situación, cuadrícula (celdas de 1,8 a 1,9 m), orden en diagonal de los tres colores (amarillo verdoso, verde y naranja), celdas sin tela y armazones vacíos: leídos celda a celda en la ortofoto | Altura (5,5 m en la avenida y 4,4 m en la plaza) y postes: no hay foto a pie de calle. Al estar en `velas`, el motor deshace la tela cercana a la cámara. Los toldos en rombo del paseo peatonal de la Feria no se han hecho |
| Plazas y paseos | Contornos calcados de la ortofoto; color, en foto | El suelo hexagonal gris se imita con piezas rectas; la greca del paseo de Carrión se simplifica en bandas; los seis marcos grises más al sur del paseo se repiten a igual paso |
| Árboles | Copas de la ortofoto una a una, corregido el desplome; las que caían en la calzada del juego se corren al bordillo (hasta 2,3 m) | Especie. Las seis palmeras del extremo sur y dos del Ayuntamiento, aproximadas. El juego añade árboles de alineación por su cuenta |
| Edificios corrientes | Los que citan una foto en `fotos`. En esta vuelta: cinco casas de la avenida de la Libertad, la casa de la calle de la iglesia (59509), el bloque al este del Ayuntamiento y dos casas junto al hotel | Los 25 que ponen «estimación»: no se ha encontrado foto de su fachada; en nueve, la cubierta de teja sí sale en la ortofoto. También las del paseo: el tipo de casa sale en foto, pero no el número exacto |
| Hotel Balneario La Encarnación (`alcazares_encarnacion`) | Planta del catastro (con el mirador, 59269); encalado, remates granate, balcones negros, persianas azules, zócalo de mampostería, pináculos, mirador y patio, vistos en seis fotos. Los balcones del lado del mar se han medido en la foto. Lonas blancas de la terraza: sitio en la ortofoto | Número de vanos al norte y al sur, alturas y alzado de la terraza, que en las fotos antiguas tiene toldo azul. El patio, simplificado |
| Farolas | Las del paseo de La Concha (una sola luz, entre palmeras, lado del mar) y las de dos brazos del paseo de la Feria salen en foto | El paso entre ellas y su número. La de la plaza del Ayuntamiento, por una sombra alargada en la ortofoto; la de la esquina norte, por una foto de noche, situación aproximada. El modelo de farola es el del juego |

La ruta no pasa por delante del hotel: está a unos 160 m, ya mide 1.299 m de los 1.300 previstos y llegar obligaría a callejear con giros en ángulo recto y a volver por el mismo sitio, o a dejar fuera La Concha. En la ortofoto actual no hay balneario de madera delante del hotel, solo un embarcadero liso (hacia x 531, z -3656); los de las fotos antiguas son otros y no se han hecho.

El antiguo aeródromo y los balnearios de la playa del Espejo no se ven desde la ruta y no se han hecho.

## Orilla

Línea de agua real en la ortofoto (x, z del juego), de norte a sur: (385,-3438) (372,-3421) (358.6,-3404) (348.8,-3390.4) (340.8,-3378.8) (330.4,-3363.8) (324.6,-3354.6) (317.1,-3343) (314.2,-3330.4) (306,-3327) (302.7,-3322) (298,-3314) (295.8,-3303.8) (293,-3293.5) (291,-3284) (287.7,-3273.8) (285.4,-3262.3).

Orilla que tenía el juego (`data/coast.png`) antes de corregirla, de sur a norte: (292.5,-3260) (295,-3270) (298,-3280) (302.5,-3290) (306.5,-3300) (312.5,-3310) (315,-3320) (318,-3330) (322.5,-3340) (328,-3350) (332.5,-3360) (341.5,-3370) (346.5,-3380) (352.5,-3390) (361.5,-3400) (368,-3410) (374.5,-3420) (382.5,-3430). Lo que queda entre las dos líneas ya es agua: 176 celdas cambiadas a mano. Si se regenera `coast.png`, hay que repetirlo.

## Peso de las obras

| Obra | Triángulos | Se ven de lejos | Modelo |
|---|---|---|---|
| Ayuntamiento | 19.433 | 10.810 (antes 14.572) | 1.200 KB |
| Hotel La Encarnación | 17.104 | 7.476 | 1.116 KB |
| Real de la Feria | 9.413 | 5.222 (antes 7.570) | 595 KB |
| Asunción | 5.907 | 5.359 | 317 KB |
| Balneario | 3.837 | 1.731 (antes 1.923) | 259 KB |
| Toldos | 2.592 | 2.592 | 178 KB |
| Caridad | 943 | 456 | 53 KB |

Frente al Ayuntamiento se dibujan entre 3,7 y 3,9 millones de triángulos y las obras ponen unos 68.000, el 2 %. Cerca de 1,5 millones eran coches aparcados; con el modelo ligero de lejos y en la sombra (`src/parked.js`) el total baja a unos 2,8 millones.

## Fuentes

Fotos solo como referencia; no se copian al repositorio. Las páginas municipales no indican licencia. Consulta: 30 de diciembre de 2026 y 1 de enero de 2027. Las rutas cuelgan de `https://losalcazares.es/wp-content/uploads/` y la carpeta indica año y mes de subida.

- Ayuntamiento: `2026/10/Fachada-Ayuntamiento-de-Los-Alcazares-scaled.jpg`, `2026/04/ayuntamiento-los-alcazares.webp`, `2025/12/aYTO-e1669328867271-1.jpg`.
- Real de la Feria: `2025/12/arbol-amistad3-1-e1670489124548-1.jpg`, `2025/12/POLICIA-LOCAL-LOS-ALCAZARES2-e1741782739467.jpg`.
- Iglesia de la Caridad: `2025/12/IMG_2032.jpg`.
- Iglesia de la Asunción: `2025/12/tour-virtual-e1679572869511-1.jpg`.
- Balneario: `2026/10/balneario-los-alcazares.webp`, `2025/12/Pres.-Astrapace.-e1654616351250-1.jpeg`.
- Paseo y casas del paseo: `2026/09/Diseno-sin-titulo-17.jpg`, `2026/06/Diseno-sin-titulo-1.jpg`, `2025/12/Paseo-maritimo-Los-Alcazares-e1757066598200.jpg`.
- Calles del centro: `2025/12/INCURSIONES-BERBERISCAS-BALANCE-1-…jpg`, `2026/08/WhatsApp-Image-2026-08-14-at-11.41.17.jpeg`, `2025/12/MANIFESTACION-1-….jpeg`.
- Casas de la avenida de la Libertad: `2025/12/MANIFESTACION-1-e1648757517183-1.jpeg`. Se sitúa por el orden de tienda con teja, tres plantas con balcones curvos, dos plantas y calle, frente a un bloque largo de piedra clara.
- Hotel La Encarnación: Región de Murcia Digital (`www.regmurcia.com`, reportaje ReP-17212, fotos 42614, 42641, 48282 y 49432, y aplicación ApP-402), `itrem.carm.es` (recurso 6878) y `www.turismoregiondemurcia.es` (recurso 377).
- Asunción, paseo de La Concha y paseo de la Feria: mismo reportaje, fotos 42572, 48041, 48045, 48046, 49248, 49433 y 49441, y la portada de la iglesia en `www.regmurcia.com`.
- Ortofoto PNOA máxima actualidad, Instituto Geográfico Nacional (CC BY 4.0).
- Doce edificios de la ficha anterior: Panoramax.
