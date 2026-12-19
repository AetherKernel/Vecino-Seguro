import { FUENTE_SISMOS, normalizarSismosIgp, type SismoOficial } from "../../../src/lib/sismos-oficiales";

/**
 * Sismos oficiales del IGP (ADR-042), mudados desde la ruta de Next.js.
 *
 * Pasa por el servidor por tres razones que siguen valiendo: el IGP no declara CORS, la
 * CSP del frontend no tiene que abrirse a otro dominio, y el IGP devuelve el anio entero
 * (~0,5 MB) que aqui se recorta antes de llegar a ningun telefono.
 */

const URL_IGP = (anio: number) =>
  `https://ultimosismo.igp.gob.pe/api/ultimo-sismo/ajaxb/${anio.toString()}`;

const TIMEOUT_MS = 6000;
const MAX_SISMOS = 30;
/** El IGP tarda minutos en publicar un sismo: pedirselo mas seguido no adelanta nada. */
const FRESCURA_MS = 60_000;
/** Si la fuente fallo, se espera un poco antes de volver a golpearla. */
const FRESCURA_DEGRADADA_MS = 15_000;

export interface RespuestaSismos {
  sismos: SismoOficial[];
  fuente: typeof FUENTE_SISMOS;
  /** Epoch de cuando se consulto. El cliente lo usa para saber si el dato es viejo. */
  consultadoEn: number;
  /** true si la fuente fallo y esto es una respuesta vacia, no una ausencia de sismos. */
  degradado: boolean;
}

export function crearConsultaSismos(
  ahora: () => number,
  peticion: typeof fetch,
  avisar: (mensaje: string) => void,
): () => Promise<RespuestaSismos> {
  let cache: { anio: number; expira: number; respuesta: RespuestaSismos } | null = null;
  let enVuelo: Promise<RespuestaSismos> | null = null;

  async function consultar(consultadoEn: number, anio: number): Promise<RespuestaSismos> {
    const responder = (sismos: SismoOficial[], degradado: boolean): RespuestaSismos => ({
      sismos,
      fuente: FUENTE_SISMOS,
      consultadoEn,
      degradado,
    });

    try {
      const respuesta = await peticion(URL_IGP(anio), {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { accept: "application/json" },
      });
      if (!respuesta.ok) {
        avisar(`el IGP respondio ${respuesta.status.toString()}`);
        return responder([], true);
      }
      const crudos: unknown = await respuesta.json();
      const sismos = normalizarSismosIgp(crudos).slice(0, MAX_SISMOS);
      // Valida pero vacia tambien es sospechosa: que la interfaz no diga "no hay sismos"
      // cuando en realidad no lo sabe.
      return responder(sismos, sismos.length === 0);
    } catch {
      // Timeout, DNS o IGP caido. Nunca se propaga: la app tiene que seguir viva.
      avisar("no se pudo consultar el IGP");
      return responder([], true);
    }
  }

  return async () => {
    const t = ahora();
    const anio = new Date(t).getUTCFullYear();
    if (cache && cache.anio === anio && cache.expira > t) return cache.respuesta;

    // Varias peticiones simultaneas comparten una sola consulta al IGP.
    enVuelo ??= consultar(t, anio)
      .then((respuesta) => {
        cache = {
          anio,
          expira: t + (respuesta.degradado ? FRESCURA_DEGRADADA_MS : FRESCURA_MS),
          respuesta,
        };
        return respuesta;
      })
      .finally(() => {
        enVuelo = null;
      });
    return enVuelo;
  };
}
