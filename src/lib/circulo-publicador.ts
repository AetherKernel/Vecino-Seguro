import { puntoVigente, type EnvioAlCirculo } from "./circulo-compartir";
import type { UbicacionDelTelefono } from "./seguidor-ubicacion";
import type { MotivoVinculoInutil } from "./api/contrato";
import type { ResultadoCanal } from "./circulo-transporte";
import { esMotivoInutil, vigenciaDe, type OtorgamientoCirculo } from "./circulo-vinculos";
import type { Coordenada } from "./tipos";

/**
 * Cuándo sale la posición propia hacia el Círculo, y cuándo no (ADR-138). Cada envío lleva la hora del
 * momento, así que solo sale un punto que diga dónde está el teléfono ahora.
 *
 * Sin React ni red: recibe cómo leer, enviar y cortar, y se prueba con tiempos falsos.
 */

/** Pasado esto sin lecturas, se pide una para saber si la persona está quieta o el GPS se apagó. */
export const LECTURA_RECIENTE_MS = 60_000;

export interface PuntoAEnviar {
  coordenada: Coordenada;
  precisionM: number | null;
}

interface Dependencias {
  /** La hora del servidor, o null si no se sabe: con ella se mide el plazo (ADR-173). */
  hora: () => number | null;
  pedirHora: () => Promise<number | null>;
  /** La última cuenta de esa hora, aunque haya dudas; solo para ordenar los envíos. */
  horaAproximada: () => number | null;
  ubicacion: () => UbicacionDelTelefono & { comprobar: () => void };
  /** ¿La app está en pantalla? */
  visible: () => boolean;
  /** De qué cuenta es lo que hay en memoria; null si no hay ninguna. */
  dueno: () => string | null;
  permisos: () => readonly OtorgamientoCirculo[];
  cortadoEnOtraPestana: (dueno: string, vinculoId: string) => boolean;
  /** No debe lanzar. */
  enviar: (
    permiso: OtorgamientoCirculo,
    punto: PuntoAEnviar,
    hora: number,
  ) => Promise<ResultadoCanal>;
  anotar: (vinculoId: string, envio: EnvioAlCirculo) => void;
  /** El canal ya no admite este permiso: no se le vuelve a enviar. */
  inservible: (permiso: OtorgamientoCirculo, motivo: MotivoVinculoInutil) => void;
  /** Se dejó de enviar a propósito desde ese momento, o null si se volvió a enviar. */
  alPausar: (desde: number | null) => void;
  cortar: (permiso: OtorgamientoCirculo, dudoso: boolean) => void;
}

export function crearPublicador(d: Dependencias) {
  /** Desde cuándo se espera una lectura para volver a enviar. */
  let esperandoDesde: number | null = null;
  /** Una lectura anterior a esto pudo quedar vieja mientras la app no estaba en pantalla. */
  let enPantallaDesde = 0;
  let ultimoTurno = 0;

  const esperar = (desde: number) => {
    esperandoDesde = desde;
    d.alPausar(desde);
  };

  /** Un sobre por cada permiso vigente. Si se estaba esperando una lectura, sale para todos. */
  const publicar = async (destinatarios: readonly OtorgamientoCirculo[]): Promise<void> => {
    const deQuien = d.dueno();
    if (deQuien === null) return;
    const hora = d.hora() ?? (await d.pedirHora());
    if (d.dueno() !== deQuien) return;
    if (hora === null) {
      // Sin saber si el plazo sigue no sale nada, y quien comparte lo ve como cualquier falta de conexión.
      for (const o of destinatarios) {
        d.anotar(o.vinculoId, { resultado: "fallo", en: Math.max(o.otorgadoEn, d.horaAproximada() ?? 0) });
      }
      return;
    }
    const ahora = Date.now();
    const { coordenada, precisionM, actualizadoEn, sinLecturaDesde, comprobar } = d.ubicacion();
    const visible = d.visible();
    // El equipo pudo dormir sin que la app dejara de estar en pantalla: solo vale lo recién leído.
    if (visible && ahora - ultimoTurno > LECTURA_RECIENTE_MS) {
      enPantallaDesde = ahora - LECTURA_RECIENTE_MS;
    }
    ultimoTurno = ahora;

    const reciente = actualizadoEn !== null && ahora - actualizadoEn <= LECTURA_RECIENTE_MS;
    if (visible && (!reciente || sinLecturaDesde !== null)) comprobar();

    // En pantalla, un GPS callado puede ser alguien quieto: se sigue enviando mientras se comprueba.
    // Oculta, el navegador suele callarlo aunque la persona camine: ahí solo vale lo recién leído.
    const sirve =
      reciente || (visible && actualizadoEn !== null && actualizadoEn >= enPantallaDesde);
    if (!coordenada || !sirve || !puntoVigente({ coordenada, sinLecturaDesde }, ahora)) {
      esperar(esperandoDesde ?? ahora);
      return;
    }

    const aQuienes = esperandoDesde === null ? destinatarios : d.permisos();
    if (esperandoDesde !== null) {
      esperandoDesde = null;
      d.alPausar(null);
    }

    await Promise.all(
      aQuienes
        .filter(
          (o) =>
            vigenciaDe(o, hora) === "activo" &&
            o.inservible === undefined &&
            !d.cortadoEnOtraPestana(deQuien, o.vinculoId),
        )
        .map(async (o) => {
          const resultado = await d.enviar(o, { coordenada, precisionM }, hora);
          // Entró otra cuenta: este permiso no es suyo, y que no esté en su lista no es un corte.
          if (d.dueno() !== deQuien) return;
          // Nada llegó ni va a llegar con este permiso: tampoco hay qué cortar.
          if (esMotivoInutil(resultado)) return d.inservible(o, resultado);
          // Cada uno se anota al terminar: uno colgado no esconde lo que pasó con los demás.
          d.anotar(o.vinculoId, { resultado, en: hora });
          // Si se cortó mientras este envío iba en camino, pudo llegar después del corte: se repite.
          const sigueVigente =
            !d.cortadoEnOtraPestana(deQuien, o.vinculoId) &&
            d.permisos().some((x) => x.vinculoId === o.vinculoId && x.revocadoEn === null);
          if (!sigueVigente) d.cortar(o, resultado === "fallo");
        }),
    );
  };

  return {
    publicar,
    /** La app volvió a la pantalla: lo que se sabía puede ser de otro lugar, así que se lee de nuevo. */
    alVolver: (): void => {
      enPantallaDesde = Date.now();
      esperar(enPantallaDesde);
      d.ubicacion().comprobar();
    },
    /** Llegó una lectura: si se esperaba por ella, sale enseguida y no en el próximo turno. */
    alLeer: async (): Promise<void> => {
      if (esperandoDesde !== null) await publicar(d.permisos());
    },
    /** Ya no hay con quién compartir: lo que se esperaba no cuenta para el próximo permiso. */
    detener: (): void => {
      esperandoDesde = null;
      d.alPausar(null);
    },
  };
}
