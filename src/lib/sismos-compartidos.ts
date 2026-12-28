import type { SismoOficial } from "./sismos-oficiales";
import { sondearALaVista } from "./sondeo";

/**
 * Los sismos del IGP, pedidos una sola vez para todos los que los muestran. Inicio tiene la alarma y
 * «Último sismo»: cada uno preguntaba por su cuenta y todo salía dos veces.
 *
 * Empieza con el primer componente que los usa y para cuando ya no queda ninguno. Al parar se olvida lo
 * leído: si no, volver a Inicio una hora después mostraría un sismo que ya no es reciente.
 */
export interface EstadoSismos {
  sismos: readonly SismoOficial[];
  cargando: boolean;
  degradado: boolean;
  /** El servicio no existe en esta versión (sin backend): no tiene sentido reintentar. */
  noDisponible: boolean;
  /**
   * La hora de la última lectura, y NO la de cada render: si cambiara sin parar, la lista se
   * reordenaría sola y las alertas parpadearían.
   */
  ahora: number;
}

interface RespuestaApi {
  sismos: SismoOficial[];
  consultadoEn: number;
  degradado: boolean;
}

/** 2 minutos: el IGP tarda en publicar; pedirlo más seguido no adelanta nada y castiga a un servicio público. */
export const INTERVALO_REFRESCO_MS = 2 * 60 * 1000;

const alEmpezar = (): EstadoSismos => ({
  sismos: [],
  cargando: true,
  degradado: false,
  noDisponible: false,
  ahora: Date.now(),
});

export function crearSismosCompartidos() {
  let estado = alEmpezar();
  let parar: (() => void) | null = null;
  /** Una respuesta que llega después de parar no puede pisar lo que se pidió al volver a empezar. */
  let turno = 0;
  const oyentes = new Set<() => void>();

  const cambiar = (parte: Partial<EstadoSismos>) => {
    estado = { ...estado, ...parte };
    for (const avisar of oyentes) avisar();
  };

  const consultar = async (miTurno: number) => {
    const vigente = () => miTurno === turno;
    try {
      const r = await fetch("/api/sismos");
      if (r.status === 404 && vigente()) cambiar({ noDisponible: true });
      if (!r.ok) throw new Error(`HTTP ${r.status.toString()}`);
      const datos = (await r.json()) as RespuestaApi;
      if (!vigente()) return;
      cambiar({
        sismos: datos.sismos,
        degradado: datos.degradado,
        noDisponible: false,
        cargando: false,
        ahora: Date.now(),
      });
    } catch (error) {
      if (!vigente()) return;
      // Sin datos del IGP la app sigue: se marca degradado y la interfaz lo dice.
      cambiar({ degradado: true, cargando: false });
      console.warn("[vecino-seguro] no se pudieron cargar los sismos oficiales", error);
    }
  };

  const pararSiNadieQueda = () => {
    if (oyentes.size > 0 || parar === null) return;
    parar();
    parar = null;
    turno += 1;
    estado = alEmpezar();
  };

  return {
    leer: (): EstadoSismos => estado,
    /** Quien se suma cuando ya hay datos los recibe con `leer()`, sin otra petición. */
    suscribir(avisar: () => void): () => void {
      oyentes.add(avisar);
      if (parar === null) {
        const miTurno = ++turno;
        parar = sondearALaVista(() => void consultar(miTurno), INTERVALO_REFRESCO_MS);
      }
      return () => {
        oyentes.delete(avisar);
        // Al cambiar de pantalla, React da de baja a la que se va justo antes de sumar a la que llega.
        // Se decide cuando las dos ya pasaron: así la nueva hereda lo leído, sin parpadeo ni otra petición.
        queueMicrotask(pararSiNadieQueda);
      };
    },
  };
}

export const sismosCompartidos = crearSismosCompartidos();

/** Lo que se dibuja en el servidor y al hidratar: nada leído todavía. Tiene que ser siempre el mismo objeto. */
const EN_EL_SERVIDOR = alEmpezar();
export const sismosEnElServidor = (): EstadoSismos => EN_EL_SERVIDOR;
