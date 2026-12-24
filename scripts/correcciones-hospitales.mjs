/**
 * Correcciones revisadas a mano sobre RENIPRESS y OpenStreetMap (ADR-113). Las aplica
 * `generar-hospitales.mjs` antes de unir las dos fuentes, para que un error ya corregido no
 * vuelva al regenerar. Cada entrada dice por qué está aquí y con qué fuente se comprobó.
 *
 * Quitar una entrada es una decisión: antes hay que comprobar que la fuente ya la corrigió.
 */
import { TELEFONOS } from "./telefonos-hospitales.mjs";

/** Fichas que no pueden aparecer en «hospitales cercanos». */
export const EXCLUIDOS = {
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
  // Especialidades Quirúrgicas San Juan de Miraflores: borde del contorno hacia la Av. Canevaro (no hay
  // entrada marcada); el centro estaba casi a igual distancia de tres calles.
  // https://www.openstreetmap.org/way/1525966280 · Confirmar en el lugar.
  "osm-way-1525966280": { lat: -12.163486, lon: -76.96919 },
  // Rehabilitación del Callao: puerta del contorno a 10 m del Jr. Vigil, su dirección; el centro salía
  // hacia el Jr. Apurímac. https://www.openstreetmap.org/node/11123954042
  "osm-way-428111371": { lat: -12.063255, lon: -77.133631 },
  // Municipal de Surco (Jr. Grau 309): puerta de acceso permitido a 11 m del Jr. Grau; el centro quedaba
  // más cerca de la calle Monitor Huáscar. https://www.openstreetmap.org/node/11006379026
  // Confirmar en el lugar que sea la del hospital.
  "osm-way-185197319": { lat: -12.144468, lon: -77.005495 },
  // Complejo Hospitalario Arenales: puerta de acceso permitido a 13 m de la Av. Arenales; el centro estaba
  // a 68 m de Arenales y a 69 m del Jr. Mariscal Miller. https://www.openstreetmap.org/node/10938648741
  // Confirmar en el lugar: hay varios servicios y no se comprobó que atienda emergencias.
  "osm-way-450128393": { lat: -12.078054, lon: -77.03671 },
  // SISOL San Juan de Lurigancho: entrada principal marcada a 12 m de la Av. Próceres; el centro estaba
  // igual de cerca de una vía interna privada. https://www.openstreetmap.org/node/8711384260
  "osm-way-169309866": { lat: -12.008531, lon: -77.00396 },
  // Policlínico Francisco Pizarro: entrada marcada a 10 m de la Av. Pizarro; el centro quedaba más cerca
  // de un pasaje privado. https://www.openstreetmap.org/node/8032990059
  "osm-way-391908588": { lat: -12.036912, lon: -77.034891 },
};

/** Datos mal cargados o ausentes en RENIPRESS, sin contar los teléfonos de TELEFONOS. */
const OTROS_DATOS = {
  ...PUNTOS_DE_ENTRADA,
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
