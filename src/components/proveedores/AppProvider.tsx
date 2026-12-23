"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useSession } from "next-auth/react";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import {
  VERSION_TERMINOS,
  type Consentimiento,
  type MotivoDenuncia,
  type RespuestaMisDatos,
} from "@/lib/api/contrato";
import {
  cargarEscalamientos,
  guardarEscalamientos,
  limpiarEscalamientos,
  type MapaEscalamientos,
} from "@/lib/escalamientos-repositorio";
import {
  crearReporte,
  type EtapaFlujo,
  type ResultadoFlujo,
  type SolicitudReporte,
} from "@/lib/flujo-reporte";
import { cargarOCrearIdentidad, derivarIdentidadDeCuenta } from "@/lib/identidad";
import { obtenerAdaptadorDeRegistro, type AdaptadorRegistro } from "@/lib/registro";
import { obtenerAdaptadorDeEvidencia } from "@/lib/storage";
import type { DestinoEscalamiento, Identidad, Reporte } from "@/lib/tipos";

/**
 * Estado de la aplicacion.
 *
 * Es deliberadamente delgado: guarda reportes e identidad y delega toda la logica a las
 * funciones puras de src/lib y al adaptador de registro (ADR-105). Sea que los reportes
 * vengan del servidor o del dispositivo, aqui llegan con la misma forma.
 */

type SolicitudUI = Omit<SolicitudReporte, "identidad" | "reportesPrevios">;

/** Con un servidor de por medio, la red de otros vecinos cambia sola: se refresca cada tanto. */
const INTERVALO_REFRESCO_MS = 60_000;

/**
 * Resultado del escalamiento. Se devuelve siempre un objeto, nunca null:
 * un boton que no dice nada cuando falla es el peor resultado posible en una demo
 * en vivo — el vecino no sabe si el aviso salio o no.
 */
export interface ResultadoEscalamiento {
  ok: boolean;
  folio: string | null;
  /** El canal de la autoridad acepto el aviso. */
  aceptado: boolean;
  simulado: boolean;
  mensaje: string;
}

/** Veredicto de una accion del vecino sobre un reporte, con un texto para mostrarle. */
export interface ResultadoAccion {
  ok: boolean;
  mensaje: string;
}

/** El servidor ya se corta a los 4 s; el cliente espera un poco mas por el arranque en frio. */
const TIMEOUT_ESCALAMIENTO_MS = 10_000;

/** Cuenta de Google vinculada. Privada: nunca se muestra a la red. */
export interface CuentaVinculada {
  nombre: string | null;
  correo: string | null;
  imagen: string | null;
}

/** Que registro esta en uso y que ofrece, para que las pantallas lo cuenten sin jerga. */
export interface InfoRegistro {
  simulado: boolean;
  explicacion: string;
  puedeReiniciarDemo: boolean;
}

interface EstadoApp {
  identidad: Identidad | null;
  /** null cuando el vecino usa solo su seudonimo local, sin haber entrado con Google. */
  cuenta: CuentaVinculada | null;
  reportes: Reporte[];
  cargando: boolean;
  /** Mensaje cuando no se pudo leer la red de vecinos; null si todo va bien. */
  errorRed: string | null;
  registro: InfoRegistro;
  misReportes: Reporte[];
  /** Lo que la persona con sesion acepto (ADR-108); null si nada o sin sesion. */
  consentimiento: Consentimiento | null;
  /** Hay sesion y no esta aceptada la version vigente: toca mostrar las casillas. */
  faltaConsentimiento: boolean;
  guardarConsentimiento: (opciones: {
    notificaciones: boolean;
    correoNovedades: boolean;
  }) => Promise<ResultadoAccion>;
  /** "Reportar este aviso" sobre el de otro vecino (ADR-108). */
  denunciar: (
    idReporte: string,
    motivo: MotivoDenuncia,
    detalle: string,
  ) => Promise<ResultadoAccion>;
  enviarReporte: (
    solicitud: SolicitudUI,
    onEtapa?: (etapa: EtapaFlujo) => void,
  ) => Promise<ResultadoFlujo>;
  /** Devuelve el veredicto: si no se permitio, dice por que (ADR-041). */
  corroborar: (idReporte: string) => Promise<ResultadoAccion>;
  borrarReporte: (idReporte: string) => Promise<ResultadoAccion>;
  escalar: (idReporte: string, destino: DestinoEscalamiento) => Promise<ResultadoEscalamiento>;
  /** Derechos ARCO: todo lo que se guarda de la persona. */
  descargarMisDatos: () => Promise<
    { ok: true; datos: RespuestaMisDatos } | { ok: false; mensaje: string }
  >;
  /** "Borrar mi cuenta" (ADR-108). Quien llama cierra la sesion despues. */
  borrarMisDatos: () => Promise<ResultadoAccion>;
  reiniciarDemo: () => Promise<void>;
}

const Contexto = createContext<EstadoApp | null>(null);

const infoDe = (registro: AdaptadorRegistro): InfoRegistro => ({
  simulado: registro.simulado,
  explicacion: registro.explicacion,
  puedeReiniciarDemo: registro.reiniciarDemo !== undefined,
});

export function AppProvider({ children }: { children: ReactNode }) {
  const { data: sesion, status } = useSession();
  const { restablecer: restablecerEstilo } = useEstilo();
  // AppProvider vive dentro de UbicacionProvider (ver layout.tsx), asi que puede leerla.
  const ubicacion = useUbicacion();
  const registro = obtenerAdaptadorDeRegistro();
  const [identidad, setIdentidad] = useState<Identidad | null>(null);
  const [base, setBase] = useState<Reporte[]>([]);
  const [escalamientos, setEscalamientos] = useState<MapaEscalamientos>({});
  const [cargando, setCargando] = useState(true);
  const [errorRed, setErrorRed] = useState<string | null>(null);
  /** Lo aceptado, junto a de quien es: con otra persona en la sesion no vale. */
  const [aceptado, setAceptado] = useState<{
    direccion: string;
    valor: Consentimiento | null;
  } | null>(null);

  const idCuenta = sesion?.user?.id ?? null;

  useEffect(() => {
    setEscalamientos(cargarEscalamientos());
  }, []);

  // Identidad: derivada de la cuenta si entro con Google, local si no (ADR-021).
  // Entrar desde otro telefono devuelve el mismo alias y los mismos reportes propios.
  useEffect(() => {
    if (status === "loading") return;
    let vigente = true;

    const resolver = async () => {
      const id = idCuenta
        ? await derivarIdentidadDeCuenta(idCuenta, Date.now())
        : cargarOCrearIdentidad();
      if (vigente) setIdentidad(id);
    };

    void resolver();
    return () => {
      vigente = false;
    };
  }, [idCuenta, status]);

  const direccion = identidad?.direccion ?? null;

  /** Lee los reportes del registro. Si falla, deja los que ya habia y dice por que. */
  const recargar = useCallback(async () => {
    const resultado = await registro.listarReportes(identidad);
    if (resultado.ok) {
      setBase(resultado.reportes);
      setErrorRed(null);
    } else {
      setErrorRed(resultado.mensaje);
    }
    setCargando(false);
  }, [identidad, registro]);

  // Primera lectura (y cada vez que cambia quien mira): hay que esperar la identidad,
  // porque la implementacion local la necesita para saber cuales reportes son tuyos.
  useEffect(() => {
    if (direccion === null) return;
    void recargar();
  }, [direccion, recargar]);

  // Con servidor, la red cambia sola: se vuelve a leer al volver a la app y cada minuto.
  useEffect(() => {
    if (registro.simulado) return;

    const alVolver = () => {
      if (document.visibilityState === "visible") void recargar();
    };
    document.addEventListener("visibilitychange", alVolver);
    const id = setInterval(alVolver, INTERVALO_REFRESCO_MS);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      clearInterval(id);
    };
  }, [recargar, registro.simulado]);

  // Con sesion, se consulta si ya acepto la version vigente. Si no se puede saber (sin
  // servidor), no se bloquea nada: el servidor vuelve a exigirlo al publicar.
  useEffect(() => {
    if (idCuenta === null || identidad === null) return;
    let vigente = true;
    void registro.consentimiento(identidad).then((r) => {
      if (vigente && r.ok) {
        setAceptado({ direccion: identidad.direccion, valor: r.consentimiento });
      }
    });
    return () => {
      vigente = false;
    };
  }, [idCuenta, identidad, registro]);

  const loMio = idCuenta !== null && aceptado?.direccion === direccion ? aceptado : null;
  const faltaConsentimiento = loMio !== null && loMio.valor?.versionTerminos !== VERSION_TERMINOS;
  const consentimiento = loMio?.valor ?? null;

  /** El servidor rechazo por falta de aceptacion: se vuelven a mostrar las casillas. */
  const pedirConsentimiento = useCallback(() => {
    if (direccion !== null) setAceptado({ direccion, valor: null });
  }, [direccion]);

  const guardarConsentimiento = useCallback<EstadoApp["guardarConsentimiento"]>(
    async (opciones) => {
      if (!identidad) {
        return { ok: false, mensaje: "Todavia estamos preparando tu cuenta. Intenta en un momento." };
      }
      const resultado = await registro.guardarConsentimiento(
        { versionTerminos: VERSION_TERMINOS, ...opciones },
        identidad,
      );
      if (!resultado.ok) return { ok: false, mensaje: resultado.mensaje };

      setAceptado({ direccion: identidad.direccion, valor: resultado.consentimiento });
      return { ok: true, mensaje: "Guardado." };
    },
    [identidad, registro],
  );

  const reportes = useMemo(
    () =>
      base.map((r) => {
        const aviso = escalamientos[r.id];
        return aviso ? { ...r, escalamiento: aviso } : r;
      }),
    [base, escalamientos],
  );

  const enviarReporte = useCallback<EstadoApp["enviarReporte"]>(
    async (solicitud, onEtapa) => {
      if (!identidad) {
        return {
          ok: false,
          codigo: "error",
          mensaje: "Todavia estamos preparando tu cuenta. Intenta en un momento.",
          proximoPermitidoEn: null,
        };
      }

      const resultado = await crearReporte(
        { ...solicitud, identidad, reportesPrevios: reportes },
        {
          registro,
          evidencia: obtenerAdaptadorDeEvidencia(),
          ahora: () => Date.now(),
        },
        onEtapa,
      );

      if (!resultado.ok && resultado.codigo === "sin_consentimiento") pedirConsentimiento();

      if (resultado.ok) {
        // El reporte nuevo tambien pudo confirmar otros: se vuelve a leer todo.
        // La miniatura de la foto solo existe aqui, asi que se pone en lo recien leido.
        const nuevo = resultado.reporte;
        const lectura = await registro.listarReportes(identidad);
        if (lectura.ok) {
          setBase(
            lectura.reportes.map((r) =>
              r.id === nuevo.id && nuevo.evidencia?.miniatura
                ? { ...r, evidencia: nuevo.evidencia }
                : r,
            ),
          );
          setErrorRed(null);
        } else {
          setBase((previos) => [nuevo, ...previos.filter((r) => r.id !== nuevo.id)]);
        }
      }
      return resultado;
    },
    [identidad, pedirConsentimiento, registro, reportes],
  );

  /**
   * Confirmar el reporte de otro exige estar a menos de 300 m del hecho (ADR-041).
   * La decision vive en `evaluarCorroboracion`, que es pura y tiene tests, y la toma
   * el registro; aqui solo se le pasa la ubicacion actual.
   */
  const corroborar = useCallback<EstadoApp["corroborar"]>(
    async (idReporte) => {
      if (!identidad) {
        return { ok: false, mensaje: "Todavia estamos preparando tu cuenta. Intenta en un momento." };
      }
      const resultado = await registro.corroborar(idReporte, ubicacion.coordenada, identidad);
      if (!resultado.ok) {
        if (resultado.codigo === "sin_consentimiento") pedirConsentimiento();
        return { ok: false, mensaje: resultado.mensaje };
      }

      const actualizado = resultado.reporte;
      setBase((previos) =>
        previos.map((r) =>
          r.id === actualizado.id ? { ...actualizado, evidencia: r.evidencia ?? actualizado.evidencia } : r,
        ),
      );
      return { ok: true, mensaje: "Listo, confirmaste este reporte." };
    },
    [identidad, pedirConsentimiento, registro, ubicacion.coordenada],
  );

  const denunciar = useCallback<EstadoApp["denunciar"]>(
    async (idReporte, motivo, detalle) => {
      if (!identidad) {
        return { ok: false, mensaje: "Todavia estamos preparando tu cuenta. Intenta en un momento." };
      }
      const resultado = await registro.denunciar(
        idReporte,
        { motivo, detalle: detalle.trim() || null },
        identidad,
      );
      if (!resultado.ok) {
        if (resultado.codigo === "sin_consentimiento") pedirConsentimiento();
        return { ok: false, mensaje: resultado.mensaje };
      }

      if (resultado.oculto) await recargar();
      if (registro.simulado) {
        return { ok: true, mensaje: "Quedo anotado solo en este telefono: aun no llega a nadie." };
      }
      return {
        ok: true,
        mensaje: resultado.oculto
          ? "Gracias. El aviso quedo oculto mientras el equipo lo revisa."
          : "Gracias. El equipo revisara este aviso.",
      };
    },
    [identidad, pedirConsentimiento, recargar, registro],
  );

  const borrarReporte = useCallback<EstadoApp["borrarReporte"]>(
    async (idReporte) => {
      if (!identidad) {
        return { ok: false, mensaje: "Todavia estamos preparando tu cuenta. Intenta en un momento." };
      }
      const resultado = await registro.borrarReporte(idReporte, identidad);
      if (!resultado.ok) return { ok: false, mensaje: resultado.mensaje };

      setBase((previos) => previos.filter((r) => r.id !== idReporte));
      return { ok: true, mensaje: "Tu reporte se borro." };
    },
    [identidad, registro],
  );

  const escalar = useCallback<EstadoApp["escalar"]>(
    async (idReporte, destino) => {
      const fallo = (mensaje: string): ResultadoEscalamiento => ({
        ok: false,
        folio: null,
        aceptado: false,
        simulado: true,
        mensaje,
      });

      const reporte = reportes.find((r) => r.id === idReporte);
      if (!reporte) return fallo("No se encontro el reporte en este dispositivo.");

      try {
        const respuesta = await fetch("/api/escalamiento", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            contentHash: reporte.contentHash,
            categoria: reporte.categoria,
            destino,
            coordenada: reporte.coordenada,
            zonaNombre: reporte.zonaNombre,
            cid: reporte.evidencia?.cid ?? null,
          }),
          signal: AbortSignal.timeout(TIMEOUT_ESCALAMIENTO_MS),
        });

        if (!respuesta.ok) {
          // Sin backend desplegado la ruta no existe: se dice tal cual, sin culpar al vecino.
          return fallo(
            respuesta.status === 404
              ? "El aviso a la autoridad todavia no esta activo en esta versión."
              : `El servicio de avisos respondio ${respuesta.status}.`,
          );
        }

        const datos: unknown = await respuesta.json();
        const cuerpo = datos as {
          folio?: string;
          simulado?: boolean;
          aceptado?: boolean;
          mensaje?: string;
        };
        if (!cuerpo.folio) {
          return fallo("La respuesta del servicio llego incompleta. Intenta de nuevo.");
        }

        const resultado: ResultadoEscalamiento = {
          ok: true,
          folio: cuerpo.folio,
          aceptado: cuerpo.aceptado !== false,
          simulado: cuerpo.simulado ?? true,
          mensaje: cuerpo.mensaje ?? "",
        };

        setEscalamientos((previos) => {
          const siguientes: MapaEscalamientos = {
            ...previos,
            [idReporte]: {
              folio: resultado.folio ?? "",
              destino,
              creadoEn: Date.now(),
              simulado: resultado.simulado,
              aceptado: resultado.aceptado,
              mensaje: resultado.mensaje,
            },
          };
          guardarEscalamientos(siguientes);
          return siguientes;
        });
        return resultado;
      } catch {
        // Incluye el corte por AbortSignal: red del movil caida o funcion sin responder.
        return fallo("No hubo respuesta del canal de la autoridad.");
      }
    },
    [reportes],
  );

  const descargarMisDatos = useCallback<EstadoApp["descargarMisDatos"]>(async () => {
    if (!identidad) {
      return { ok: false, mensaje: "Todavia estamos preparando tu cuenta. Intenta en un momento." };
    }
    const resultado = await registro.misDatos(identidad);
    return resultado.ok
      ? { ok: true, datos: resultado.datos }
      : { ok: false, mensaje: resultado.mensaje };
  }, [identidad, registro]);

  const borrarMisDatos = useCallback<EstadoApp["borrarMisDatos"]>(async () => {
    if (!identidad) {
      return { ok: false, mensaje: "Todavia estamos preparando tu cuenta. Intenta en un momento." };
    }
    const resultado = await registro.borrarMisDatos(identidad);
    if (!resultado.ok) return { ok: false, mensaje: resultado.mensaje };

    // Tambien se va lo que este telefono recordaba de esa persona.
    limpiarEscalamientos();
    setEscalamientos({});
    // Y el estilo elegido (ADR-118): vuelve a Noche.
    restablecerEstilo();
    // Sin esto las casillas volverian a salir justo antes de cerrar la sesion.
    setAceptado(null);
    await recargar();
    return {
      ok: true,
      mensaje: `Borramos ${resultado.reportesBorrados} reporte(s) y ${resultado.corroboracionesBorradas} confirmacion(es).`,
    };
  }, [identidad, recargar, registro, restablecerEstilo]);

  /**
   * Con datos de demo encendidos, vuelve a sembrar la red con reportes frescos.
   * Apagados (ADR-040), es simplemente "borrar todo lo de este dispositivo" — que es
   * justo lo que hace falta entre dos rondas de prueba con cuentas reales.
   */
  const reiniciarDemo = useCallback(async () => {
    if (!registro.reiniciarDemo) return;
    setCargando(true);
    limpiarEscalamientos();
    setEscalamientos({});
    await registro.reiniciarDemo();
    await recargar();
  }, [recargar, registro]);

  const valor = useMemo<EstadoApp>(() => {
    const mios = reportes.filter((r) => r.esMio);

    const cuenta: CuentaVinculada | null = sesion?.user
      ? {
          nombre: sesion.user.name ?? null,
          correo: sesion.user.email ?? null,
          imagen: sesion.user.image ?? null,
        }
      : null;

    return {
      identidad,
      cuenta,
      reportes,
      cargando,
      errorRed,
      registro: infoDe(registro),
      misReportes: mios,
      consentimiento,
      faltaConsentimiento,
      guardarConsentimiento,
      denunciar,
      enviarReporte,
      corroborar,
      borrarReporte,
      escalar,
      descargarMisDatos,
      borrarMisDatos,
      reiniciarDemo,
    };
  }, [
    borrarMisDatos,
    borrarReporte,
    cargando,
    consentimiento,
    corroborar,
    denunciar,
    descargarMisDatos,
    enviarReporte,
    errorRed,
    escalar,
    faltaConsentimiento,
    guardarConsentimiento,
    identidad,
    registro,
    reiniciarDemo,
    reportes,
    sesion,
  ]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useApp(): EstadoApp {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error("useApp debe usarse dentro de <AppProvider>");
  return ctx;
}
