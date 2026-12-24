/**
 * RENIPRESS publica los nombres en mayúsculas y sin tildes («CENTRO DE SALUD MILITAR RIMAC»).
 * Un vecino lee «Rímac»: este módulo devuelve la tilde a las palabras de la lista. Solo cambia
 * palabras completas que están en la lista, así que un nombre que no conoce queda como llegó.
 * Lo usan `generar-hospitales.mjs` (al generar) y `arreglar-tildes-hospitales.mjs` (una vez, sobre
 * el archivo ya generado).
 */
const PALABRAS = {
  atencion: "atención", clinica: "clínica", clinicas: "clínicas", policlinico: "policlínico",
  medico: "médico", medica: "médica", medicos: "médicos", medicas: "médicas", geriatrico: "geriátrico",
  odontologico: "odontológico", oncologia: "oncología", oftalmologia: "oftalmología",
  ingenieria: "ingeniería", rehabilitacion: "rehabilitación", asociacion: "asociación",
  urbanizacion: "urbanización", prolongacion: "prolongación", quirurgica: "quirúrgica",
  quirurgicas: "quirúrgicas", pediatricas: "pediátricas", neurologicas: "neurológicas",
  neoplasicas: "neoplásicas", republica: "república", ejercito: "ejército", aerea: "aérea",
  satelite: "satélite", malecon: "malecón", jardin: "jardín", ovalo: "óvalo", jiron: "jirón",
  maria: "maría", jesus: "jesús", jose: "josé", peru: "perú", rimac: "rímac", lurin: "lurín",
  ancon: "ancón", martin: "martín", pachacutec: "pachacútec", pachacamac: "pachacámac",
  carrion: "carrión", bolivar: "bolívar", ramon: "ramón", hipolito: "hipólito", tomas: "tomás",
  cesar: "césar", galvez: "gálvez", marquez: "márquez", valdizan: "valdizán",
  mariategui: "mariátegui", beltran: "beltrán", panama: "panamá", gonzalez: "gonzález",
  lopez: "lópez", rodriguez: "rodríguez", fernandez: "fernández", martinez: "martínez",
  sanchez: "sánchez", diaz: "díaz", suarez: "suárez", saenz: "sáenz", mexico: "méxico",
  cardenas: "cárdenas", viru: "virú", asuncion: "asunción", apurimac: "apurímac",
  latinoamerica: "latinoamérica", olguin: "olguín", aguilas: "águilas", alamos: "álamos",
  arcangel: "arcángel", crisostomo: "crisóstomo", nicolas: "nicolás", andres: "andrés",
  bartolome: "bartolomé", victor: "víctor", tupac: "túpac", capac: "cápac", leguia: "leguía",
  maximo: "máximo", chavez: "chávez", huaycan: "huaycán", cirujano: "cirujano",
};

const conMayuscula = (original, nueva) =>
  original === original.toUpperCase() && original.length > 1
    ? nueva.toUpperCase()
    : original[0] === original[0].toUpperCase()
      ? nueva[0].toUpperCase() + nueva.slice(1)
      : nueva;

export function restaurarTildes(texto) {
  if (typeof texto !== "string") return texto;
  return texto.replace(/(?<![\p{L}\d])[\p{L}]+(?![\p{L}\d])/gu, (palabra) => {
    const nueva = PALABRAS[palabra.toLowerCase()];
    return nueva ? conMayuscula(palabra, nueva) : palabra;
  });
}
