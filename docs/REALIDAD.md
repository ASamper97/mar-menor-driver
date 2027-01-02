# Cómo se decide el aspecto de cada edificio

`tools/realidad.py` genera `data/fachadas.json` (un carácter por edificio, ligado por índice a `data/world.json`) y `src/fachadas.js` lo dibuja. Si se regenera `world.json` hay que volver a ejecutar el script y revisar la lista `FOTO`, que va por índice. Si el archivo no casa, el juego usa un estilo de reserva por tipo y altura.

## Qué es dato y qué es estimación

- **Dato**: huella, plantas y uso (Catastro), color de tejado (ortofoto PNOA), comercios (OpenStreetMap) y qué pared da a la calle, a un patio o a un vecino (geometría).
- **Mirado en foto** (`src` = 1): estilo, color y zócalo de los edificios de `FOTO` y `GRUPOS`, y de los cuerpos traseros pegados a ellos. Se identificaron cruzando posición y rumbo de la foto con la planta; el color es aproximado, porque depende de la luz.
- **Estimación** (`src` = 0, casi todo lo demás): sorteo estable con pesos por pueblo, plantas, medianeras, huella y tejado. **No afirma cómo es esa casa en concreto.** No hay año de construcción: el servicio del Catastro no estuvo accesible.

- **Visto desde el aire**, en los trozos con foto fina de los ocho tramos: sitio y copa de cada árbol, coches aparcados, explanadas asfaltadas, teja o azotea, dirección de la cumbrera y color de la acera (`tools/real.py`). Es lectura automática: se le escapan palmeras pequeñas y árboles en sombra, y alguna sombra pasa por mata.
- **Leído en el vuelo de 5 cm (2022)**, en las calles de siete de las ocho rutas: pasos de cebra, líneas, flechas, rótulos y zonas amarillas de la calzada, palmeras de la Gran Vía de La Manga y del paseo de Alfonso XII, aparcamientos en batería, apartaderos de autobús, lado en el que aparca la gente y ancho de varias calles (`tools/marcas.py`). En esas calles no se pinta nada que no se vea. La Manga norte y el Arsenal de Cartagena no salen en ese vuelo.
- **Estimación**: fuera de esos trozos, el arbolado de alineación (`arbolado` en `src/data.js`) y el pavimento de cada barrio. Siguen el tipo de calle, no la posición real.

## Centros de los seis pueblos

El centro de cada pueblo se hace con su ficha (`data/pueblos/<id>.json`): obras modeladas, casas miradas en foto, suelos, árboles y ruta. El método está en [PUEBLOS.md](PUEBLOS.md), y las fuentes y lo que queda estimado, en `docs/pueblos/<id>.md`. Lo que sigue describe el resto del mapa.

## Guía por zona

| Zona | Estilo | Base |
|---|---|---|
| Cartagena, ruta | Casas de Corea y de Filipinas: 4 plantas, ocre o crema desconchado, teja a cuatro aguas, zócalo de piedra, miradores cerrados con aluminio, aires y cables | fotos |
| Cartagena, Ensanche y casco | Ladrillo pardo, anaranjado o arena de 6 a 10 plantas, con bandas claras o paños revocados y bajos aplacados; casas ocres con balcón de hierro; cuarteles de ladrillo y cantería | fotos |
| Torre-Pacheco | Bloques de 3 y 4 plantas de ladrillo rojizo con bandas blancas, crema y salmón; casas bajas | pocas fotos, y Dolores como tipo |
| Campo de Cartagena (Dolores de Pacheco) | Casas de 1 y 2 plantas entre medianeras: blanco, crema, ocre o rosa; zócalo de piedra careada o azulejo; visera de hormigón o teja; rejas y cocheras | fotos |
| San Pedro del Pinatar, casco | Bloques de 3 y 4 plantas de ladrillo ocre claro o rojo con balcones blancos y toldos; revocos salmón, arena y crema con bandas de ladrillo; casas crema o blancas de 2 plantas entre medianeras | fotos de la web municipal (2024 a 2026) |
| San Javier, fuera del centro | Como el Campo de Cartagena, más blanco; adosados crema con teja | casi sin fotos |
| Los Alcázares, fuera del centro | Más blanco y azul claro; zócalos claros o azules | **sin fotos de calle** |
| La Unión, fuera del centro | Casa baja con huecos altos y portón de madera, colores vivos, algo de modernismo | una foto y bibliografía |

### San Pedro del Pinatar, edificio a edificio

| Obra | Qué sale de las fotos | Qué está estimado |
|---|---|---|
| Ayuntamiento | Frente completo: pórtico, torre del reloj, escudo, marquesina, rampas, banderas, ancla y piedra | Trasera y laterales; medidas por proporción con la huella |
| Iglesia de San Pedro Apóstol | Frente y torre; color crema pálido de 2025 | Trasera |
| Palacio del Barón de Benifayó | Planta, alturas de torres y cuerpo, ritmo de huecos, almenas, rombos, crestería y rampa | Fachada trasera, testero noreste y final de la rampa |
| Teatro Cine Moderno | Fachada a la calle Barón de Benifayó (una sola foto) | Altura de cumbrera, fachada a la plaza, hastial y anexo |
| Casa del Reloj | Alturas, vuelos, plantas altas, arcos, frisos de azulejo y buhardillas | Planta baja, laterales, trasera, anexo y terraza |
| Santísima Trinidad | Frente, pórtico, puerta, linterna y campanario hasta unos 20 m | Remate del campanario, pendiente de la cubierta y trasera |

Los bloques de ladrillo rojo frente a la Trinidad y el bloque pegado a la iglesia están fijados por foto (`FOTO`). El resto de las casas sigue siendo un sorteo con los estilos y colores vistos: **no reproduce cada fachada**. Los árboles de la plaza de la Constitución están contados en la ortofoto (`PLAZA_SP` en `src/data.js`). La ruta de recogida (`via` en `garbageRoutes`) se ha trazado para pasar por delante de estos edificios; no es el recorrido real del servicio.

Bibliografía, leída solo en resúmenes: vivienda rural del Campo de Cartagena ([1](https://revistas.um.es/rmu/article/view/108601), [2](https://revistas.um.es/imafronte/article/view/200801)), [cubiertas de láguena](https://e-spacio.uned.es/entities/publication/ef844b22-cb9c-4010-8a05-50c6ac9ea397/full) y [modernismo en La Unión](https://www.coupdefouet.eu/en/city.php?id=166).

### Suelos

Las piezas del suelo (`src/calle.js`, atlas de `tools/calle.py`) imitan lo que se ve en las fotos de calles de San Pedro del Pinatar de la web municipal: árido pulido en las rodadas, grietas selladas con betún, zanjas reasfaltadas, bordillo claro de hormigón y adoquín ocre, salmón y rojizo.

| Suelo | Qué es dato | Qué es estimación |
|---|---|---|
| Plaza del ayuntamiento de San Pedro | damero claro y tostado: se ve en la ortofoto PNOA | tamaño de la pieza (60 cm, medido sobre la foto aérea) y orientación |
| Plaza de la iglesia de San Pedro | losa gris azulada con piezas ocres | despiece de 60 × 40 cm a rompejunta |
| Templo de la avenida El Pilar | pavimento rojizo pegado al edificio | formato del adoquín |
| Pasos de cebra | su sitio (OpenStreetMap y Mapillary) | la baldosa de botones y la franja de encaminamiento, que se ponen en todos |
| Tapas, arquetas, imbornales, parches, grietas y hojas | nada: no hay un censo público | todo; su sitio sale de un cálculo fijo, así que siempre están en el mismo lugar |
| Alcorques | el árbol, donde consta en los datos | el alcorque |

## Fotos consultadas

Solo como referencia de proporciones, materiales y color. Ninguna se ha copiado al repositorio ni se usa como textura.

Panoramax, todas CC BY-SA 4.0:

| Id | Autor | Edificios fijados |
|---|---|---|
| `27ded53b-4ddc-4b3f-90f6-58c5343eeeea` | Đuro Jiří | 5 |
| `d9dddec0-de34-4919-ae5f-dfd0893c6b47` | Đuro Jiří | 6 |
| `85104a8d-0942-44b3-8e00-dfd5f5dfc2c3` | Đuro Jiří | 8 |
| `69f8059b-c305-40c8-acd8-e8f8adf1e372` | Đuro Jiří | 3 |
| `b8d8e827-31a4-487f-a19a-19597e5cf45f` | Đuro Jiří | 1 |
| `e880cdea-4fa5-475d-b318-e1f80fa500d8` | Đuro Jiří | 1 |
| `06222029-a7e4-4233-b953-64728f86cc3a` | antoniovr | 2 |
| `c43de0d0-6abe-4ed3-947c-98cf83e63f4a` | antoniovr | 1 |
| `5504aaf5-55a3-405e-8658-f9b4f40b9b49` | antoniovr | 2 |
| `810f043e-0229-4704-b5c2-230e932b8c01` | antoniovr | 4 |
| `afd3c55e-ec9e-4e45-a955-2154eefe3a50` | antoniovr | 1 |
| `b263a977-dde1-4cf0-a6ad-9d0fe92dcd0c` | antoniovr | 3 |
| `d5cf9266-e986-476b-9836-96801e956e21` | antoniovr | 1 |
| `3e3d5dd6-7df8-42b9-83fb-de95d14d765a` | antoniovr | 3 |
| `38a8e65c-3ee8-45f1-9aab-6de8cc19a58c` | Đuro Jiří | 3 |
| `9e2e24a3-f994-4ef9-adfd-ea552fc9c41e` | Đuro Jiří | solo referencia |
| `a4bb9d1d-6f65-483d-a8fc-61a84ace4120` | Đuro Jiří | solo referencia |
| `65b0f750-6cd1-42d6-83bd-6d2bdb5a8609` | antoniovr | solo referencia |
| `52883d0d-b918-4a7b-9673-94ef2780b330` | antoniovr | solo referencia |
| `d0c252dc-5d15-4d08-a4ee-70248ca50817` | antoniovr | solo referencia |
| `a478a9a9-8a65-48ee-9802-031fb7c3b86c` | antoniovr | solo referencia |
| `8fcef5b7-c4c5-4f71-aed7-8973e2ffdac4` | antoniovr | solo referencia |
| `e7014b3d-a601-4bde-9f7b-d9a0cf26e46a` | Đuro Jiří | solo referencia |

Wikimedia Commons:

| Foto | Autor | Licencia |
|---|---|---|
| [Casas de Filipinas (20200728 082151).jpg](https://commons.wikimedia.org/wiki/File:Casas_de_Filipinas_(20200728_082151).jpg) | P4K1T0 | CC BY-SA 4.0 |
| [Casas de Filipinas (20200728 082314).jpg](https://commons.wikimedia.org/wiki/File:Casas_de_Filipinas_(20200728_082314).jpg) | P4K1T0 | CC BY-SA 4.0 |
| [Casas de Corea (20200728 081712).jpg](https://commons.wikimedia.org/wiki/File:Casas_de_Corea_(20200728_081712).jpg) | P4K1T0 | CC BY-SA 4.0 |
| [Estación de la Unión (22764038322).jpg](https://commons.wikimedia.org/wiki/File:Estaci%C3%B3n_de_la_Uni%C3%B3n_(22764038322).jpg) | Ricardo Ricote Rodríguez from Madrid, España | CC BY 2.0 |
