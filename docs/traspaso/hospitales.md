# Hospitales: cambios preparados

Fuente: RENIPRESS al 30/11/2026 y OpenStreetMap. `hospitales-206.json` no necesita decisiones; `hospitales-212.json` añade seis centros y espera el visto bueno de José. Ninguna está en la app.

Para regenerar hace falta el CSV del registro, que trae nombres de personas: no se sube a este repositorio.

## 1. Las cuatro clínicas

| Código | Clínica | Categoría y horario en el registro | Dirección y teléfono en el registro | Qué hacer |
|---|---|---|---|---|
| 8281 | Maison de Santé de Lima | II-2, 24 horas | Jr. Miguel Aljovín 208-222; 01-6196000 | Se queda, como ficha oficial |
| 11087 | La Luz | II-1, 24 horas | Av. Arequipa 1148; 613 9292 | Se queda, como ficha oficial |
| 9090 | Limatambo San Juan de Lurigancho | II-1, 24 horas | Av. Próceres de la Independencia 2701; 415 1600 | Se queda, como ficha oficial |
| 17824 | María Huarhua | II-1, «8:00 - 22:00 / 24 HO» | Av. Latinoamérica 200, Villa María del Triunfo | Sigue oculta: no hay prueba de que funcione hoy. A 161 m la app ya muestra un materno infantil de 24 horas |

Con esto se cierra **R-25**: los teléfonos de Maison y Limatambo del registro son los mismos que dan las aseguradoras ([Pacífico, octubre de 2026](https://www.pacifico.com.pe/documents/28730/84069667/Listado+de+prestadores+SCTR+Salud.pdf/8e95b8a9-eb8c-0f1e-bca6-b89f39a559df)).


## 2. Qué centros añadir

La app enseña solo los cinco más cercanos. Por eso ordeno por la distancia a la opción más cercana que ya tiene: cuanto más lejos, más ayuda añadirlo.

### Mostrar (6)

| Código | Centro | Prueba de que recibe urgencias | Opción más cercana hoy | Cuidado |
|---|---|---|---|---|
| 34355 | Clínica San Felipe, sede La Molina | Urgencias 24 horas según [Pacífico, 07/2024](https://somoscorredores.pacifico.com.pe/en/blog/-/blogs/nueva-sede-de-clinica-san-felipe) y la [asociación de clínicas, 05/2023](https://acp.org.pe/noticlinicas/clinica-san-felipe-inaugura-nueva-sede-en-la-molina/) | 2,4 km | En octubre de 2026 Pacífico la marca «Ambulatorio y Cirugías de Corta Estancia»: un caso grave puede necesitar traslado |
| 8146 | Centro de Atención Primaria Hna. María Donrose (EsSalud, Ventanilla) | [EsSalud, 2015](https://www.essalud.gob.pe/centro-asistencial-de-essalud-de-ventanilla-cumplio-15-anos-de-creacion/): emergencia 24 horas. [Infobae, 17/03/2026](https://www.infobae.com/peru/2026/03/17/balean-a-colectivero-en-ventanilla-y-lo-dejan-gravemente-herido-en-ataque-ocurrido-a-plena-luz-del-dia/): un herido fue llevado allí primero | 1,5 km | No tiene camas. Teléfono por confirmar |
| 8438 | Policlínico Juan José Rodríguez Lazo (EsSalud, Chorrillos) | [Caretas, 09/10/2025](https://caretas.pe/nacional/essalud-brinda-atencion-de-emergencia-a-heridos-tras-balacera-en-concierto-de-agua-marina/): heridos atendidos de noche | 1,1 km | No tiene camas. Las 24 horas solo constan en el registro |
| 16353 | Clínica Monteluz (Puente Piedra) | [Su web](https://clinicamonteluz.com.pe/nuestros-servicios/emergencias/): emergencias en la sede principal, tópico de 24 horas. Está en la [red de accidentes de Chubb, 05/2024](https://www.lamolina.edu.pe/Academico/Bienestar/Seguro/RED_CLINICAS.pdf) | 1,0 km | No enlazar su web desde la app |
| 12666 | Clínica Providencia (San Miguel) | [Su web](https://www.clinicaprovidencia.pe/), 24 horas; [Mapfre 2026, p. 16](https://www.mapfre.com.pe/media/VIVA-SALUD_2026.pdf) y [Rímac 2025, p. 27](https://imagescdn.rimac.com/blt41dcdea93bc08302/Red%20clinicas%20flexible%201.pdf), en Emergencias | 0,5 km | Es la mejor probada de las seis |
| 8351 | Clínica San Bernardo (Pueblo Libre) | [Su web](https://clinica-sanbernardo.com/?page_id=363): urgencias 24 horas; [Rímac 2025, p. 27](https://imagescdn.rimac.com/blt41dcdea93bc08302/Red%20clinicas%20flexible%201.pdf), en Emergencias | 0,2 km, pero son los hospitales de la Policía y del Ejército; el primero abierto a todos, a 0,7 km | Perfil de traumatología |

### Falta que una persona lo confirme

| Código | Centro | Qué se sabe | Opción más cercana hoy | Cómo confirmarlo |
|---|---|---|---|---|
| **6092** | **Centro de Salud Portada de Manchay (Pachacámac)** | Registro: activo, 24 horas, sin camas. Funciona en diciembre de 2026, como punto de vacunación ([Infobae, 25/12/2026](https://infobae.com/peru/2026/12/25/vacunacion-contra-el-dengue-en-lima-conoce-los-59-centros-habilitados-para-inmunizar-a-ninos-y-adolescentes-del-26-al-28-de-diciembre)). [Plan municipal de 2017, p. 62 del PDF](https://munipachacamac.gob.pe/pag-informativa/plan-de-accion/plan2017.pdf): atención las 24 horas. Su [Facebook](https://www.facebook.com/csportada/) habla de urgencias y partos 24 horas (extracto, sin fecha). En contra, un [directorio](https://amlq.org.pe/centro-de-salud-portada-de-manchay/) sin fecha dice lunes a viernes de 8 a 17 | **7,0 km** (público, 7,3 km) | Llamar al (01) 743-3392 |
| 5999 | Centro de Salud Delicias de Villa (Chorrillos) | Registro: 24 horas, sin camas. Funciona en diciembre de 2026, como punto de vacunación ([RPP, 24/12/2026](https://rpp.pe/videos/la-rotativa-del-aire/chorrillos-continua-la-vacunacion-contra-el-dengue-para-personas-de-6-a-20-anos-en-el-centro-de-salud-delicias-de-villa-noticia-1724279)). Una lista de gob.pe da horario de día (extracto) | 1,3 km | Llamar |
| 8539 | Policlínico Chincha (EsSalud, Cercado) | El registro dice 07:00 a 20:00, pero EsSalud anunció el 28/08/2026 [urgencias las 24 horas](https://www.gob.pe/institucion/essalud/noticias/1436202-policlinico-chincha-de-essalud-fortalece-capacidad-resolutiva-con-prevencion-especialidades-y-urgencias-las-24-horas) (extracto) | 0,5 km | Abrir esa nota en el navegador |
| 8370 | Policlínico Chosica (EsSalud) | Registro: 24 horas. [Andina, 29/01/2020](https://andina.pe/agencia/noticia-essalud-refuerza-capacidad-para-atender-posibles-emergencias-desastres-naturales-783245.aspx) anunció urgencias de 24 horas. Nada posterior que lo confirme | 0,1 km | Llamar; aporta poco |

El buscador atribuye a Manchay la frase «Emergencia (urgencias y partos): 24 horas». Es un error: en el plan de 2017 esa línea es del centro de Pachacámac (p. 61), que ya está en la app.

### No añadir

- **Clínica Naranjal (13044) y Clínica Santa Lucía (10515).** Anuncian emergencias en su propia web, pero la app ya muestra otra clínica a 50 y 60 m. Añadirlas quitaría sitio a una opción distinta.
- **Sin prueba suficiente de emergencias:** Oncovida (26299), Miraflores S.A.C. (11849, cuyo punto en el registro está mal por unos 2,6 km), Álvarez (32409), Arthromeds (33237), Fleming (10467), Antonio Miroquesada (17392) y San Pedro Norte (21340).
- **No son para urgencias:** Euroclínica (38740, cirugía programada de lunes a sábado), Uniplast (9888, cirugía plástica), Señor de Nazareno (10332, casa de reposo) y Pinel (15938, centro psiquiátrico).

## 3. Por qué faltaban

1. **Sin coordenadas.** De los 317 establecimientos oficiales que cumplen la regla, 36 no las traen (anexo).
2. **Horarios que el generador no entiende.** No reconoce «0:00 - 24:00», «00:00 - 23:59», «24.00 HORAS» ni «24». Deja fuera siete clínicas y marca mal cuatro que ya se muestran: Miguel Grau, C.S. Márquez, Hospital CL y Kura.
3. **Centros de 24 horas sin camas.** La regla exige camas o categoría I-4, y deja fuera cinco centros públicos: Manchay, Donrose, Rodríguez Lazo, Delicias de Villa y Chosica.

El registro también puede estar equivocado, como en Chincha. No hay forma de detectar esos casos con el archivo solo.

## 4. Cambios exactos, para Base de datos

Probados en una copia, tomando el código de esta misma nota.

```js
// [1] correcciones-hospitales.mjs, en OTROS_DATOS: sustituye la línea "osm-way-437364307"
  "renipress-00009090": { nombre: "Clínica Limatambo San Juan de Lurigancho", lat: -11.98641, lon: -77.008074 },
  "renipress-00008281": { nombre: "Clínica Maison de Santé de Lima", lat: -12.057463, lon: -77.033902 },
  "renipress-00011087": { nombre: "Clínica La Luz", lat: -12.076278, lon: -77.035938 },
  "renipress-00012666": { telefono: "01-6606000", lat: -12.075037, lon: -77.091435 },
  "renipress-00008351": {
    nombre: "Clínica San Bernardo",
    direccion: "Jr. San José 161",
    telefono: "01-4600437",
    lat: -12.085126,
    lon: -77.062421,
  },
  "renipress-00016353": { telefono: "01-5502947" },
  "renipress-00034355": { nombre: "Clínica San Felipe, sede La Molina", direccion: "Calle El Sauce 231" },
  "renipress-00008438": { nombre: "Policlínico Juan José Rodríguez Lazo" },
  "renipress-00008146": { nombre: "Centro de Atención Primaria Hna. María Donrose" },
```

```js
// [2] correcciones-hospitales.mjs, en EXCLUIDOS
  "osm-way-438039050":
    "Hospital de la Solidaridad (San Martín de Porres), repetido: su código, 9242, está en BAJA DEFINITIVA. RENIPRESS (2026-11-30).",
  "renipress-00026299":
    "Clínica Oncovida (El Agustino): el registro dice 24 horas y los directorios, horario de día; sin emergencia " +
    "confirmada. https://www.facebook.com/policlinicooncovidasalud/ (2026-12-25).",
  "renipress-00011849":
    "Clínica Miraflores S.A.C.: ginecología y fertilidad, y su punto en el registro está a unos 2,6 km de su calle; " +
    "sin emergencia confirmada. https://www.clinicamiraflores.com.pe (2026-12-25).",
  "renipress-00032409":
    "Clínica Álvarez (Surco): su web nombra emergencias sin horario ni fecha; sin emergencia confirmada. " +
    "https://www.clinicaalvarez.com/ (2026-12-25).",
  "renipress-00038740":
    "Euroclínica (Miraflores): cirugía programada, de lunes a sábado de 7:00 a 18:00; sin emergencia confirmada. " +
    "https://euroclinica.pe/ (2026-12-25).",
  "renipress-00033237":
    "Arthromeds (Lince): traumatología; dice 24 horas, pero no que reciba urgencias sin cita; sin emergencia " +
    "confirmada. https://clinicarthromeds.pe/ (2026-12-25).",
```

```js
// [3] correcciones-hospitales.mjs, antes de EXCLUIDOS
/** Centros sin camas y de categoría I-3 que la regla general deja fuera y sí reciben urgencias, revisados uno por uno. */
export const INCLUIDOS = {
  "renipress-00008438":
    "Policlínico Juan José Rodríguez Lazo (EsSalud, Chorrillos): 24 horas en RENIPRESS; atendió heridos de noche. " +
    "https://caretas.pe/nacional/essalud-brinda-atencion-de-emergencia-a-heridos-tras-balacera-en-concierto-de-agua-marina/ (2026-12-25).",
  "renipress-00008146":
    "Centro de Atención Primaria Donrose (EsSalud, Ventanilla): 24 horas en RENIPRESS y emergencia según EsSalud. " +
    "https://www.essalud.gob.pe/centro-asistencial-de-essalud-de-ventanilla-cumplio-15-anos-de-creacion/ (2026-12-25).",
};
```

```js
// [4] generar-hospitales.mjs: la importación, la regla de camas y es24Horas
import { corregirHospitales, INCLUIDOS, ubicarConOsm } from "./correcciones-hospitales.mjs";
    const incluido = `renipress-${limpiar(f[c.codigo])}` in INCLUIDOS;
    if (!incluido && !conInternamiento && !/^(I-4|II-|III-)/.test(categoria)) continue;
  /24\s*(h|hr|hrs|horas)|todos los dias.*24|\b0?0[:.]00\s*(?:h|hrs?|horas)?\s*-\s*(?:24[:.]00|23[:.]59)|24\/7|^24(?:[:.]00)?(?:\s*(?:h|hrs?|horas))?\.?$/i
```

```js
// [5] telefonos-hospitales.mjs, en TELEFONOS
  "renipress-00008146": {
    // Donrose
    telefono: null,
    motivo: "El registro dice un celular; EsSalud publica 553-4230, sin otra fuente.",
    fuente: "https://www.essalud.gob.pe/nuestras-redes-asistenciales/ventanilla/",
    fecha: "2026-12-25",
  },
```

Cuando alguien confirme Manchay por teléfono, basta añadir esta línea a `INCLUIDOS`, con la fecha de la llamada:

```js
// [6] opcional
  "renipress-00006092": "Centro de Salud Portada de Manchay (MINSA, Pachacámac): 24 horas en RENIPRESS; confirmado por teléfono (AAAA-MM-DD).",
```

**El cambio de horario y las cinco exclusiones van juntos.** Si se corrige solo el horario, entran cinco clínicas sin prueba de emergencias.

### Resultado de la prueba

- **212 fichas.** Salen las tres que venían solo de OpenStreetMap y entran sus fichas oficiales, más las seis nuevas. Ya ninguna depende solo de OpenStreetMap.
- Miguel Grau, C.S. Márquez, Hospital CL y Kura pasan a decir «Atiende las 24 horas (según el registro)».
- No hay códigos repetidos. Con el código actual de la pantalla, las nueve fichas muestran bien el tipo, el distrito, el horario y el número que marca «Llamar». Donrose sale con «Teléfono por confirmar».
- Con la línea de Manchay, 213.

### Aplicar solo la parte sin decisiones pendientes

1. Del bloque [1], solo las tres primeras líneas.
2. El bloque [2] completo, más estas dos exclusiones. Sin ellas, el cambio de horario deja entrar a esas dos clínicas:

```js
  "renipress-00034355":
    "Clínica San Felipe, sede La Molina: ambulatoria y de corta estancia; pendiente de decidir si se muestra. " +
    "https://acp.org.pe/noticlinicas/clinica-san-felipe-inaugura-nueva-sede-en-la-molina/ (2026-12-25).",
  "renipress-00016353":
    "Clínica Monteluz (Puente Piedra): emergencias según su web; pendiente de decidir si se muestra. " +
    "https://www.lamolina.edu.pe/Academico/Bienestar/Seguro/RED_CLINICAS.pdf (2026-12-25).",
```

3. El bloque [3], vacío: `export const INCLUIDOS = {};`
4. El bloque [4] completo. El [5] no hace falta.

Probado así en una copia: 206 fichas, ninguna solo de OpenStreetMap. De las pruebas de abajo, no cambian la del total (256-257) ni la de teléfonos (431).

### Volver a generar la lista

Hace falta el registro y un archivo de OpenStreetMap, que es público. Esta es la consulta que se usó, en `https://overpass-api.de/api/interpreter`:

```
[out:json][timeout:40];(nwr["amenity"="hospital"](-12.55,-77.25,-11.7,-76.6);nwr["healthcare"="hospital"](-12.55,-77.25,-11.7,-76.6);nwr["amenity"="clinic"]["emergency"="yes"](-12.55,-77.25,-11.7,-76.6););out center tags;
```

```
node scripts/generar-hospitales.mjs --renipress RENIPRESS_30-11-2026.csv --osm osm.json --fecha-renipress 2026-11-30 --fecha-osm AAAA-MM-DD --salida otra-lista.json
```

Sin `--salida` escribe sobre la lista de la app.

### Al regenerar

- Con los datos de OpenStreetMap de hoy entra una ficha nueva, `osm-way-438039050`. El bloque [2] ya la quita.
- La columna `clasificacion` llega sin tildes. En la app no se nota.
- Se resuelve también **R-20**: Dos de Mayo y Carrión salen ya del archivo completo de noviembre de 2026.
- Estas pruebas hay que ajustarlas a mano: `src/lib/hospitales.test.ts` líneas 256-257 (total), 431 (teléfonos, de 23 a 24) y 488 (Limatambo pasa a `renipress-00009090`), y `src/lib/generar-hospitales.test.ts` línea 166. El validador de datos (`scripts/validate-data.mjs`) no encuentra problemas en ninguna de las dos listas.
- La ficha de OpenStreetMap de Donrose (`osm-way-468780933`) sigue excluida para que no salga repetida. Conviene que su motivo diga que la reemplaza `renipress-00008146`.

