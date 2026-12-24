/**
 * Correcciones revisadas a mano sobre RENIPRESS y OpenStreetMap (ADR-113). Las aplica
 * `generar-hospitales.mjs` antes de unir las dos fuentes, para que un error ya corregido no
 * vuelva al regenerar. Cada entrada dice por qué está aquí y con qué fuente se comprobó.
 *
 * Quitar una entrada es una decisión: antes hay que comprobar que la fuente ya la corrigió.
 */

/** Fichas que no pueden aparecer en «hospitales cercanos». */
export const EXCLUIDOS = {
  "renipress-00027929":
    "Instituto de Medicina Legal y Ciencias Forenses: es la morgue, no atiende urgencias.",
  "osm-node-7844298286": "Centro Odontológico Americano: solo odontología.",
  "renipress-00034335":
    "Clínica Camino Real: el registro dice San Isidro (Calle Los Olivos), pero su punto cae en Breña, a unos 5 km. " +
    "Ninguna fuente pública confirma el punto y se presenta como clínica de cirugía ambulatoria.",
};

/** Lo mismo por nombre, por si la fuente publica la ficha con otro código. */
export const NO_ATIENDE_URGENCIAS = /medicina legal|morgue|forense|odontolog/i;

/** Puntos mal cargados en la fuente: manda la coordenada de aquí. */
export const PUNTOS_CORREGIDOS = {
  // RENIPRESS lo ubica en Av. Rímac, San Juan de Lurigancho, pero su dirección es el pasaje San
  // Germán (Rímac). El edificio está en OpenStreetMap (way 391950856, operador: Policía Nacional
  // del Perú) y el Centro Materno Infantil Rímac, de la misma calle, queda a 95 m de ese punto.
  "renipress-00016094": { lat: -12.035178, lon: -77.033827 },
};

const sinTildes = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Quita lo excluido y corrige los puntos. No modifica la lista que recibe. */
export function corregirHospitales(lista) {
  return lista
    .filter((h) => !(h.id in EXCLUIDOS) && !NO_ATIENDE_URGENCIAS.test(sinTildes(h.nombre)))
    .map((h) => ({ ...h, ...PUNTOS_CORREGIDOS[h.id] }));
}
