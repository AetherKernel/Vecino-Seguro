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

/** Datos mal cargados o ausentes en RENIPRESS, sin contar los teléfonos de TELEFONOS. */
const OTROS_DATOS = {
  // RENIPRESS lo ubica en Av. Rímac, San Juan de Lurigancho, pero su dirección es el pasaje San
  // Germán (Rímac). El edificio está en OpenStreetMap (way 391950856, operador: Policía Nacional
  // del Perú) y el Centro Materno Infantil Rímac, de la misma calle, queda a 95 m de ese punto.
  "renipress-00016094": { lat: -12.035178, lon: -77.033827 },
  // Hospitales nacionales cuya fila no trae un punto útil: es el de OpenStreetMap (ways 122554771
  // y 777346012). Sin esto quedaban sin distrito, horario ni institución.
  "renipress-00006206": { lat: -12.055883, lon: -77.015414 }, // Dos de Mayo
  "renipress-00006218": { lat: -12.063268, lon: -77.124118 }, // Daniel A. Carrión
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
