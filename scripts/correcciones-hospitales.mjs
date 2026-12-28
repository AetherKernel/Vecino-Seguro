/**
 * Correcciones revisadas a mano sobre RENIPRESS y OpenStreetMap (ADR-113). Las aplica
 * `generar-hospitales.mjs` antes de unir las dos fuentes, para que un error ya corregido no
 * vuelva al regenerar. Cada entrada dice por qué está aquí y con qué fuente se comprobó.
 *
 * Quitar una entrada es una decisión: antes hay que comprobar que la fuente ya la corrigió.
 */
import { TELEFONOS } from "./telefonos-hospitales.mjs";

/**
 * Fichas que venían solo de OpenStreetMap (marcadas como hospital, sin ficha propia de RENIPRESS) y que
 * hoy son consulta, policlínico u oficinas sin emergencia confirmada (revisión del 2026-12-24). Ninguna
 * fuente dice que no atiendan emergencias: se quitan porque ninguna lo confirma y todas tienen cerca
 * otro lugar que el registro da como de 24 horas. Se excluyen por id para que no vuelvan al regenerar
 * aunque OpenStreetMap les cambie el nombre. «Espejo» es establecimientosdesalud.info, copia no oficial
 * del registro, sin fecha: indicio, no prueba.
 */
const SIN_EMERGENCIA_CONFIRMADA = {
  "osm-way-450128393":
    "Complejo Hospitalario Arenales: oficinas de EsSalud, un centro de diabetes e hipertensión y atención a " +
    "domicilio; sin emergencia confirmada. https://www.essalud.gob.pe/centro-especializado-en-atencion-integral-en-diabetes-e-hipertension-cedhi/ (2026-12-24).",
  "osm-way-439895202":
    "Hospital Chalaco: es el policlínico municipal MuniSalud Callao I, con horario de consulta; sin emergencia " +
    "confirmada. https://www.municallao.gob.pe/index.php/locales-municipales/142-hospital-chalaco (2026-12-24).",
  "osm-way-399741679":
    "Hospital Chalaco II: policlínico municipal de Ventanilla (probablemente Qura Sur, misma dirección), con " +
    "horario de consulta; sin emergencia confirmada. " +
    "https://web.muniventanilla.gob.pe/mdv-content/CODISEC/2023/PLAN_DE_ACCION_DISTRITAL_DE_SEGURIDAD_CIUDADANA2023.pdf (2026-12-24).",
  "osm-way-405698392":
    "Hospital Chalaco III: policlínico municipal de Ventanilla (probablemente Qura Norte, misma dirección); sin " +
    "emergencia confirmada. " +
    "https://web.muniventanilla.gob.pe/mdv-content/CODISEC/2023/PLAN_DE_ACCION_DISTRITAL_DE_SEGURIDAD_CIUDADANA2023.pdf (2026-12-24).",
  "osm-way-554971747":
    "Hospital Municipal de San Juan de Lurigancho: no se encontró información actual y en 2012 la emergencia se " +
    "anunció como futura; sin emergencia confirmada. " +
    "https://andina.pe/agencia/noticia-inauguran-hospital-municipal-san-juan-lurigancho-416563.aspx (2026-12-24).",
  "osm-way-185197319":
    "Hospital Municipal de Surco: es el policlínico Surco Salud, sede Pueblo (I-3, sin internamiento, de lunes a " +
    "sábado de 7:00 a 19:00); sin emergencia confirmada. " +
    "https://www.munisurco.gob.pe/wp-content/uploads/2020/07/Publicacion-El-Peruano-IP-GESTION-SALUD-240226.pdf (2026-12-24).",
  "osm-way-391969601":
    "Hospital Municipal Surco Salud: es el policlínico Surco Salud, sede central (I-3, sin internamiento); sin " +
    "emergencia confirmada. " +
    "https://www.munisurco.gob.pe/wp-content/uploads/2020/07/Publicacion-El-Peruano-IP-GESTION-SALUD-240226.pdf (2026-12-24).",
  "osm-way-391908588":
    "Policlínico Francisco Pizarro (EsSalud): en 2014 atendía urgencias y derivaba; su ficha actual no lo menciona. " +
    "Sin emergencia confirmada; es la primera que conviene confirmar. " +
    "https://www.essalud.gob.pe/nuestras-redes-asistenciales/rimac/ (2026-12-24).",
  "osm-node-2703608474":
    "Hospital de la Solidaridad (San Martín de Porres): sede de SISOL con atención ambulatoria, de lunes a sábado " +
    "de 8:00 a 20:00; sin emergencia confirmada. " +
    "https://www.deperu.com/salud-nacional/hospital-centro-medico-municipal/hospital-de-la-solidaridad-san-martin-de-porres-8774 (2026-12-24).",
  "osm-node-5082616122":
    "«Hospitalidad de la Solidaridad» (La Victoria): es el policlínico SISOL Salud La Victoria (I-3, sin " +
    "internamiento, de lunes a sábado de 8:00 a 18:00, según el espejo); sin emergencia confirmada. " +
    "https://www.establecimientosdesalud.info/lima-centro/policlinico-sisol-salud-la-victoria-la-victoria/ (2026-12-24).",
  "osm-node-6571247132":
    "SISOL Salud Centro Médico Trabajadores Hospital del Niño: centro médico con tópico, de lunes a sábado de 8:00 " +
    "a 17:00; sin emergencia confirmada. " +
    "https://web.sisol.gob.pe/establecimientos/centro-medico-trabajadores-hospital-del-nino (2026-12-24).",
  "osm-way-169309866":
    "SISOL Salud San Juan de Lurigancho: policlínico (I-3, sin internamiento, de lunes a sábado de 7:00 a 19:00, " +
    "según el espejo); en 2013 se anunció una emergencia y no hay prueba de que abriera. Sin emergencia confirmada. " +
    "https://www.establecimientosdesalud.info/lima-centro/policlinico-sisol-salud-san-juan-de-lurigancho-san-juan-de-lurigancho/ (2026-12-24).",
  "osm-way-437642241":
    "Centro de Atención Primaria EsSalud (San Juan de Miraflores): CAP III (I-3, sin internamiento, de 8:00 a " +
    "20:00, según el espejo); sin emergencia confirmada. " +
    "https://www.establecimientosdesalud.info/lima-sur/policlinico-centro-de-atencion-primaria-iii-san-juan-de-miraflores-san-juan-de-miraflores/ (2026-12-24).",
  "osm-way-439055671":
    "Policlínico Laura Caller I (Los Olivos): policlínico privado sin internamiento, quizá ya cerrado; sin " +
    "emergencia confirmada. " +
    "https://www.deperu.com/salud-nacional/establecimientos-de-salud-privados-y-mixtos/policlinico-laura-caller-iberico-e-i-r-l-los-olivos-11369 (2026-12-24).",
  "osm-way-1569285459":
    "Policlínico Parroquial Nuestra Señora de los Ángeles: I-3, sin internamiento, de lunes a viernes de 7:00 a " +
    "19:00 y sábados de 7:00 a 13:00; sin emergencia confirmada. https://policlinicolosangeles.com/ (2026-12-24).",
  "osm-node-5008524121":
    "Policlínico Peruano Japonés: I-3, sin internamiento; su web lo presenta como atención ambulatoria. Sin " +
    "emergencia confirmada. https://www.policlinicoperuanojapones.org/ (2026-12-24).",
  "osm-node-1943486021":
    "Centro Médico PUCP: servicio de salud de la universidad, con tópico para su comunidad; sin emergencia " +
    "confirmada para el público. https://daes.pucp.edu.pe/servicios/atencion-medica (2026-12-24).",
};

/**
 * También solo de OpenStreetMap, pero con fuentes que se contradicen o que ya no están al día: se ocultan
 * hasta que alguien confirme que reciben emergencias. Una por línea: para reponer una, se borra su línea.
 */
const POR_CONFIRMAR = {
  "osm-way-428111371": "Hospital de Rehabilitación del Callao (II-E): fuentes contradictorias, un directorio dice emergencias 24 h y otro de 8:00 a 20:00; sin emergencia confirmada. https://www.diresacallao.gob.pe/wdiresa/documentos/estadistica/Anu-ID_1261-FILE0001462026.pdf (2026-12-24).",
  "osm-way-1525966280": "Hospital de Especialidades Quirúrgicas San Juan de Miraflores (EsSalud, II-E): las notas hablan de cirugías programadas, no de emergencia; sin emergencia confirmada. https://andina.pe/agencia/noticia-essalud-hospital-especialidades-implementara-cirugias-cataratas-1075042.aspx (2026-12-24).",
  "osm-node-5569642261": "Clínica María Huarhua (Villa María del Triunfo): su web hoy lleva a un dominio ajeno y no hay señales de actividad reciente; sin emergencia confirmada. https://www.establecimientosdesalud.info/lima-sur/hospital-clinica-maria-huarhua-eirl-villa-maria-del-triunfo/ (2026-12-24).",
};

/**
 * Centros sin camas y de categoría I-3 que la regla general deja fuera y sí reciben urgencias, revisados uno por
 * uno: ficha y prueba (elegidos por José el 2026-12-28).
 */
export const INCLUIDOS = {
  "renipress-00008438":
    "Policlínico Juan José Rodríguez Lazo (EsSalud, Chorrillos): 24 horas en RENIPRESS; atendió heridos de noche. " +
    "https://caretas.pe/nacional/essalud-brinda-atencion-de-emergencia-a-heridos-tras-balacera-en-concierto-de-agua-marina/ (2026-12-25).",
  "renipress-00008146":
    "Centro de Atención Primaria Donrose (EsSalud, Ventanilla): 24 horas en RENIPRESS y emergencia según EsSalud. " +
    "https://www.essalud.gob.pe/centro-asistencial-de-essalud-de-ventanilla-cumplio-15-anos-de-creacion/ (2026-12-25).",
};

/** Fichas que no pueden aparecer en «hospitales cercanos». */
export const EXCLUIDOS = {
  ...SIN_EMERGENCIA_CONFIRMADA,
  ...POR_CONFIRMAR,
  "renipress-00027929":
    "Instituto de Medicina Legal y Ciencias Forenses: es la morgue, no atiende urgencias.",
  "osm-node-7844298286": "Centro Odontológico Americano: solo odontología.",
  "renipress-00034335":
    "Clínica Camino Real: el registro dice San Isidro (Calle Los Olivos), pero su punto cae en Breña, a unos 5 km. " +
    "Ninguna fuente pública confirma el punto y se presenta como clínica de cirugía ambulatoria.",
  "osm-way-442795790": "Instituto Nacional de Salud: laboratorio de salud pública, no atiende pacientes.",
  "osm-way-780628452": "Instituto de Salud Oral FAP: solo odontología.",
  "osm-way-433817288":
    "Centro Médico Naval repetido: es la ficha renipress-00008266, a unos 340 m. Traía el 207-1600, " +
    "que es de la Dirección de Salud de la Marina y no del hospital (disamar.mil.pe, 2026-12-24).",
  "osm-way-468780933":
    "Policlínico Hna. María Donrose Sutmoller (Ventanilla), repetido: es la ficha renipress-00008146 (2026-12-28).",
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
  "renipress-00034355":
    "Clínica San Felipe, sede La Molina: anuncia urgencias de 24 horas, pero Pacífico la marca como ambulatoria y de " +
    "cirugías de corta estancia (lista de prestadores SCTR, octubre de 2026): un caso grave puede necesitar traslado. " +
    "Se decidió no mostrarla (2026-12-28).",
};

/** Lo mismo por nombre, por si la fuente publica la ficha con otro código. */
export const NO_ATIENDE_URGENCIAS = /medicina legal|morgue|forense|odontolog|salud oral/i;

/**
 * Puntos movidos a la entrada que da a la calle de la dirección (revisión del 2026-12-24 sobre
 * OpenStreetMap). El punto anterior era el centro del contorno del edificio y la vía más cercana no
 * era la de la dirección, o estaba casi a la misma distancia que otra: «Cómo llegar» podía dejar a la
 * persona en la calle equivocada. Se usó la entrada marcada en OpenStreetMap y, si no había, el borde
 * del contorno que da a la dirección. Las distancias se midieron con OpenStreetMap; no se probó la
 * ruta en Google Maps.
 *
 * El punto es para llegar a la calle correcta: la app no dice en ningún lado que sea la puerta de
 * emergencia, y no debe decirlo. «Confirmar en el lugar» marca lo que nadie ha visto en persona.
 */
const PUNTOS_DE_ENTRADA = {
  // Dos de Mayo: puerta marcada como ingreso de emergencia, a 6 m de la Av. Grau; el centro estaba a
  // 95 m del Jr. Puno y a 96 m de Grau. https://www.openstreetmap.org/node/8784335131
  // Confirmar en el lugar: figura como acceso privado y puede ser solo para ambulancias.
  "renipress-00006206": { lat: -12.05655, lon: -77.014911 },
  // Daniel A. Carrión: puerta marcada como ingreso de emergencia, a 14 m de la Av. Guardia Chalaca; el
  // centro quedaba junto al Jr. Los Heros. https://www.openstreetmap.org/node/4041994520
  // Confirmar en el lugar que siga siendo esa puerta.
  "renipress-00006218": { lat: -12.06285, lon: -77.123034 },
};

/** Datos mal cargados o ausentes en RENIPRESS, sin contar los teléfonos de TELEFONOS. */
const OTROS_DATOS = {
  ...PUNTOS_DE_ENTRADA,
  // Hay dos Clínica Limatambo en la lista: la de San Isidro (renipress-00009437) y esta, en la Av. Próceres
  // 2701. El nombre dice la sede para que no se confundan (revisión del 2026-12-24, OpenStreetMap y la lista
  // de prestadores SCTR de Pacífico, octubre de 2026).
  "renipress-00009090": { nombre: "Clínica Limatambo San Juan de Lurigancho", lat: -11.98641, lon: -77.008074 },
  // Maison de Santé: el punto es el de OpenStreetMap (way 476226205). El del registro cae junto al Centro Médico
  // Naval, a unos 6 km de la clínica (revisión del 2026-12-24).
  "renipress-00008281": { nombre: "Clínica Maison de Santé de Lima", lat: -12.057463, lon: -77.033902 },
  // La Luz: el registro no trae punto; es el de OpenStreetMap (node 6652462590).
  "renipress-00011087": { nombre: "Clínica La Luz", lat: -12.076278, lon: -77.035938 },
  // Cinco centros agregados el 2026-12-28, con emergencia confirmada por otra fuente. Providencia: su web, Mapfre 2026
  // y Rímac 2025; el registro no trae punto y su teléfono es otro: el de aquí es el de la lista de Pacífico.
  "renipress-00012666": { telefono: "01-6606000", lat: -12.075037, lon: -77.091435 },
  // San Bernardo: su web y Rímac 2025; el registro no trae punto ni número de calle, y le pone 051 al teléfono.
  "renipress-00008351": {
    nombre: "Clínica San Bernardo",
    direccion: "Jr. San José 161",
    telefono: "01-4600437",
    lat: -12.085126,
    lon: -77.062421,
  },
  // Monteluz: red de accidentes de Chubb, mayo de 2024. El registro junta dos teléfonos: queda el primero.
  "renipress-00016353": { telefono: "01-5502947" },
  "renipress-00008438": { nombre: "Policlínico Juan José Rodríguez Lazo" },
  "renipress-00008146": { nombre: "Centro de Atención Primaria Hna. María Donrose" },
  // RENIPRESS lo ubica en Av. Rímac, San Juan de Lurigancho, pero su dirección es el pasaje San
  // Germán (Rímac). El edificio está en OpenStreetMap (way 391950856, operador: Policía Nacional
  // del Perú) y el Centro Materno Infantil Rímac, de la misma calle, queda a 95 m de ese punto.
  "renipress-00016094": { lat: -12.035178, lon: -77.033827 },
  // Dos de Mayo (renipress-00006206) y Carrión (renipress-00006218) no traen un punto útil en RENIPRESS:
  // el suyo está en PUNTOS_DE_ENTRADA. Sin él quedaban sin distrito, horario ni institución. Siguen unidas
  // a su ficha de OpenStreetMap (ways 122554771 y 777346012) por nombre, a 92 y 127 m, dentro de los 300 m.
  // INEN: el registro dice «051-2016500». La central es (01) 201-6500, según
  // https://www.gob.pe/institucion/inen/contacto-y-numeros-de-emergencias (2026-12-24).
  "renipress-00006210": { telefono: "01-2016500" },
  // Almenara: el registro dice «8.00 - 18.00», un horario parcial que no puede ser el de la
  // emergencia de un hospital nacional (III-2). Se guarda sin horario hasta confirmarlo.
  "renipress-00009251": { horario: null },
  // Hospital de Ventanilla: el registro dice «ACTUALIZAR». Los números que publican el hospital y
  // la DIRESA Callao no coinciden y ninguno es de emergencia: sin teléfono hasta confirmarlo.
  "renipress-00007126": { telefono: null },
};

/** Puntos revisados a mano, por ficha: lo que se compara con src/data/hospitales.json en las pruebas. */
export const PUNTOS_REVISADOS = PUNTOS_DE_ENTRADA;

/** Todo lo corregido, por ficha: manda lo de aquí. */
export const CORREGIDOS = Object.fromEntries(
  [...new Set([...Object.keys(OTROS_DATOS), ...Object.keys(TELEFONOS)])].map((id) => [
    id,
    { ...OTROS_DATOS[id], ...(id in TELEFONOS ? { telefono: TELEFONOS[id].telefono } : {}) },
  ]),
);

const sinTildes = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Quita lo excluido y corrige los datos. No modifica la lista que recibe. Se aplica también después
 *  de unir las fuentes: si no, OpenStreetMap rellenaría un dato que aquí se dejó vacío. */
export function corregirHospitales(lista) {
  return lista
    .filter((h) => !(h.id in EXCLUIDOS) && !NO_ATIENDE_URGENCIAS.test(sinTildes(h.nombre)))
    .map((h) => ({ ...h, ...CORREGIDOS[h.id] }));
}

const clave = (nombre) => sinTildes(nombre).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Da a las fichas de RENIPRESS sin punto (`lat` null) el de la única ficha de OpenStreetMap con el
 * mismo nombre, para no perder su teléfono, distrito y horario. Si el nombre se repite en alguna
 * de las dos fuentes no se adivina, y la ficha que se queda sin punto no entra.
 */
export function ubicarConOsm(renipress, osm) {
  const conNombre = (lista, nombre) => lista.filter((h) => clave(h.nombre) === clave(nombre));
  return renipress.flatMap((h) => {
    if (h.lat !== null && h.lon !== null) return [h];
    const enOsm = conNombre(osm, h.nombre);
    if (enOsm.length !== 1 || conNombre(renipress, h.nombre).length !== 1) return [];
    return [{ ...h, lat: enOsm[0].lat, lon: enOsm[0].lon }];
  });
}
