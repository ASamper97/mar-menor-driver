# Remasterización gráfica — fase 1 (zona piloto: Cabo de Palos)

Rama: `remaster/cabo-de-palos`. No está publicada en `main` ni en GitHub Pages.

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
| `src/people.js` | Solo se dibujan los peatones que caen en pantalla; a más de 26 m se usa un modelo de unos 300 triángulos. |
| `src/main.js` | Cámara con anticipación de curvas según la velocidad de giro, campo de visión suavizado y sin reservas de memoria en cada fotograma. |

Pruebas de regresión ejecutadas (navegador sin gráfica): conducción recta de 4 s en tres puntos (Cabo de Palos, Cartagena), sin `NaN` y sin hundirse en el suelo (desviación de −0,02 a +0,16 m); la ruta del GPS se calcula (46 puntos hasta el faro); una misión arranca, está activa y tiene ruta (108 puntos); la consola queda limpia en las cinco vistas.

## Recursos incorporados

No se añade ningún recurso externo nuevo en esta fase. Todo es procedimental o sale de datos de OpenStreetMap (ODbL), igual que antes. Las tipografías Antonio y Overpass (SIL OFL 1.1) ya estaban incluidas.

## Limitaciones pendientes

- Sin reflejos planos reales: el agua refleja el cielo y una aproximación de la orilla, no los barcos ni las fachadas.
- La cuña estrecha de la dársena es una rampa de varada mapeada como costa en OSM; ahora se ve como un espigón de hormigón.
- El faro sigue siendo un modelo genérico. La explanada junto al faro (aparcamiento de tierra mapeado en OSM) es de color plano.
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
