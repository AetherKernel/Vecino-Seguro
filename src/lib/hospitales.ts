import datos from "@/data/hospitales.json";
import { distanciaMetros } from "./geo";
import type { Coordenada } from "./tipos";

/**
 * Establecimientos que pueden atender una urgencia en Lima y Callao (ADR-113).
 *
 * El archivo `src/data/hospitales.json` se genera con `scripts/generar-hospitales.mjs` a
 * partir de RENIPRESS (SUSALUD) y OpenStreetMap. Todo es estatico: la distancia se calcula
 * en el telefono y la ubicacion de la persona no sale de el.
 */

export interface Establecimiento {
  id: string;
  nombre: string;
  clasificacion: string;
  institucion: string | null;
  categoria: string | null;
  distrito: string | null;
  direccion: string | null;
  telefono: string | null;
  horario: string | null;
  horario24h: boolean | null;
  lat: number;
  lon: number;
  fuentes: string[];
}

export interface FuenteHospitales {
  id: string;
  nombre: string;
  url: string;
  fecha: string;
  licencia: string;
}

export interface ArchivoHospitales {
  generado: string;
  aviso: string;
  fuentes: FuenteHospitales[];
  establecimientos: Establecimiento[];
}

export const HOSPITALES = datos as ArchivoHospitales;

export interface Cercano {
  establecimiento: Establecimiento;
  distanciaM: number;
}

/** Los `n` mas cercanos a `desde`, de menor a mayor distancia. Funcion pura. */
export function hospitalesCercanos(
  desde: Coordenada,
  lista: readonly Establecimiento[] = HOSPITALES.establecimientos,
  n = 5,
): Cercano[] {
  return lista
    .map((establecimiento) => ({
      establecimiento,
      distanciaM: distanciaMetros(desde, { lat: establecimiento.lat, lng: establecimiento.lon }),
    }))
    .sort((a, b) => a.distanciaM - b.distanciaM)
    .slice(0, Math.max(0, n));
}

/** Con más margen que esto, ordenar desde el punto puede mandar a alguien lejos: se ordena desde el distrito (ADR-175). */
export const MARGEN_MAXIMO_HOSPITALES_M = 5_000;

export const puntoDemasiadoImpreciso = (precisionM: number | null): boolean =>
  precisionM !== null && precisionM > MARGEN_MAXIMO_HOSPITALES_M;

/** Cuando se mide desde el centro de un distrito, la distancia no es la de la persona: se dice redondeada y desde dónde. */
export const distanciaDesdeElCentro = (metros: number): string =>
  `A ${metros < 1000 ? "menos de 1" : `cerca de ${Math.round(metros / 1000).toString()}`} km del centro del distrito`;

/** "850 m" por debajo de 1 km; "2.4 km" desde ahi. */
export function formatearDistancia(metros: number): string {
  if (metros < 1000) return `${Math.max(10, Math.round(metros / 10) * 10)} m`;
  return `${(metros / 1000).toFixed(1)} km`;
}

const ANEXO = /\s*\banexo\s*(\d{2,5})\s*$/i;

/** El registro a veces trae varios telefonos en el mismo campo: se usa solo el primero. */
const primerTelefono = (telefono: string | null): string =>
  telefono?.split(/[/;,y]|\bo\b/i)[0] ?? "";

/** El anexo del numero que marca «Llamar» ("7435835 Anexo 3094" -> "3094"), o null. */
export function anexoDe(telefono: string | null): string | null {
  return ANEXO.exec(primerTelefono(telefono))?.[1] ?? null;
}

/**
 * Convierte el telefono tal como lo trae el registro en un numero marcable (+51...).
 * Devuelve null si no se puede estar seguro: es mejor no ofrecer un boton que marcar mal.
 */
export function numeroMarcable(telefono: string | null): string | null {
  const primero = primerTelefono(telefono).replace(ANEXO, "").trim();
  // "(51) 330-0066" y "1-324-2983" traen el codigo del pais o el de Lima a la vista. Sin esa
  // forma exacta no se adivina: "051-2016500" o "51 2016500" siguen sin boton.
  const conCodigo = /^(?:\(51\)\s*|1-)([2-7]\d{2})[\s-]?(\d{4})$/.exec(primero);
  if (conCodigo) return `+511${conCodigo[1]}${conCodigo[2]}`;
  const digitos = primero.replace(/\D/g, "");
  if (/^51\d{9}$/.test(digitos) && !digitos.startsWith("510")) return `+${digitos}`;
  if (/^511\d{7}$/.test(digitos)) return `+${digitos}`;
  if (/^9\d{8}$/.test(digitos)) return `+51${digitos}`;
  if (/^01\d{7}$/.test(digitos)) return `+51${digitos.slice(1)}`;
  if (/^0{1,2}1\d{7}$/.test(digitos)) return `+51${digitos.replace(/^0+/, "")}`;
  if (/^[2-7]\d{6}$/.test(digitos)) return `+511${digitos}`;
  return null;
}

const HORARIO_POR_CONFIRMAR = "Horario por confirmar";

/**
 * Texto de horario para mostrar, sin prometer mas de lo que dice el registro.
 *
 * En los hospitales y clinicas de categoria II y III, un horario parcial suele ser el de
 * consultorios o uno mal cargado ("8:00 - 8:00"): mostrarlo haria creer que la emergencia esta
 * cerrada. Se dice que falta confirmarlo, sin afirmar tampoco que atienden las 24 horas.
 */
export function textoHorario(
  e: Pick<Establecimiento, "horario" | "horario24h" | "categoria">,
): string {
  if (e.horario24h) return "Atiende las 24 horas (según el registro)";
  if (/^I{2,3}-/.test(e.categoria ?? "")) {
    return HORARIO_POR_CONFIRMAR;
  }
  if (e.horario) return `Horario según el registro: ${e.horario}`;
  return "Horario no registrado: llama antes de ir";
}

/**
 * Lo que la tarjeta dice del horario y lo que falta confirmar. Si falta algo, la tarjeta ofrece el
 * 106 una sola vez. Sin un numero que marcar no se puede pedir «llama antes de ir».
 */
export function avisosDeFicha(
  e: Pick<Establecimiento, "horario" | "horario24h" | "categoria" | "telefono">,
): { horario: string | null; porConfirmar: string | null } {
  const sinTelefono = numeroMarcable(e.telefono) === null;
  const texto = textoHorario(e);
  const sinHorario =
    texto === HORARIO_POR_CONFIRMAR || (sinTelefono && !e.horario && !e.horario24h);
  const horario = sinHorario ? null : texto;
  if (sinHorario && sinTelefono) return { horario, porConfirmar: "Horario y teléfono por confirmar." };
  if (sinHorario) return { horario, porConfirmar: "Horario por confirmar." };
  return { horario, porConfirmar: sinTelefono ? "Teléfono por confirmar." : null };
}

/** Enlace de Google Maps para llegar: solo viaja el destino; el origen lo pone Google en su pagina. */
export function urlComoLlegar(e: Pick<Establecimiento, "lat" | "lon">): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lon}`;
}

type DatosParaTipo = Pick<Establecimiento, "nombre" | "clasificacion" | "institucion">;

/** Los datos traen tildes unas veces sí y otras no: se compara sin ellas. */
const paraComparar = (texto: string) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** El tipo que entiende un vecino: «Hospital», «Clínica», «Centro de salud»… sin siglas. */
function tipoParaVecino(e: DatosParaTipo): string {
  const clasif = paraComparar(e.clasificacion);
  const nombre = paraComparar(e.nombre);
  // El registro llama «instituto» a hospitales de EsSalud (Rebagliati, Almenara) y a alguna clínica.
  if (clasif.includes("instituto") && !/\b(hospital|clinica)\b/.test(nombre)) {
    return e.institucion === "EsSalud" ? "Hospital" : "Instituto de salud";
  }
  if (clasif.includes("centros de salud")) return "Centro de salud";
  if (clasif.includes("centros medicos")) return "Centro médico";
  if (/\bclinica\b/.test(nombre)) return "Clínica";
  if (/\bhospital\b/.test(nombre)) return "Hospital";
  if (/\bcentro medico\b/.test(nombre)) return "Centro médico";
  if (/\bpoliclinico\b/.test(nombre)) return "Policlínico";
  if (clasif === "clinica") return "Clínica";
  if (clasif.includes("hospital")) return e.institucion === "Privado" ? "Clínica" : "Hospital";
  return "Establecimiento de salud";
}

/**
 * Lo que dice la tarjeta de un establecimiento: «Clínica privada · Surquillo», «Hospital de
 * EsSalud · Miraflores». La clasificación oficial (RENIPRESS: «II-E», «Atención Especializada»)
 * no la entiende un vecino y no se muestra; sigue en los datos y los nombres propios no cambian.
 */
export function descripcionParaVecino(
  e: DatosParaTipo & Pick<Establecimiento, "distrito">,
): string {
  const tipo = tipoParaVecino(e);
  const institucion = e.institucion;
  let quien: string;
  switch (institucion) {
    case "Privado":
      quien = `${tipo} privad${tipo === "Clínica" ? "a" : "o"}`;
      break;
    case "MINSA":
      quien = `${tipo} del MINSA`;
      break;
    case "EsSalud":
      quien = `${tipo} de EsSalud`;
      break;
    case "Gobierno Regional":
      quien = `${tipo} del Gobierno Regional`;
      break;
    case "Municipalidad Distrital":
      quien = `${tipo} de la municipalidad`;
      break;
    case "Sanidad del Ejército":
      quien = `${tipo} del Ejército`;
      break;
    case "Sanidad de la Marina":
      quien = `${tipo} de la Marina`;
      break;
    case "Sanidad de la FAP":
      quien = `${tipo} de la Fuerza Aérea`;
      break;
    case "Sanidad PNP":
      quien = `${tipo} de la Policía`;
      break;
    default:
      quien = tipo;
  }
  return [quien, e.distrito].filter(Boolean).join(" · ");
}
