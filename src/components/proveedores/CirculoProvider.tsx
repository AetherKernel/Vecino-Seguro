"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSession } from "next-auth/react";
import { useApp } from "@/components/proveedores/AppProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { useVecesQueSeSupoLaHora } from "@/components/circulo/useHoraDelServidor";
import { obtenerCategoria } from "@/lib/categorias";
import { CONFIG } from "@/lib/config";
import { derivarIdentidadDeCuenta } from "@/lib/identidad";
import {
  mostrarNotificacion,
  pedirPermisoNotificaciones,
  permisoNotificaciones,
  type PermisoNotificacion,
} from "@/lib/notificaciones";
import {
  RADIO_AVISO_POR_DEFECTO_M,
  aplicarLectura,
  avisosConPunto,
  avisosParaElTelefono,
  borrarPuntosVencidos,
  evaluarAvisos,
  hayQuienComparte,
  perdioFrescura,
  proximoVencimiento,
  type AvisoCercania,
  type ContactoCirculo,
} from "@/lib/circulo";
import {
  cifrarSobre,
  contextoDePosicion,
  descifrarSobre,
  generarClave,
  generarVinculoId,
} from "@/lib/circulo-cifrado";
import {
  aplicarCambiosDeVinculos,
  invitacionPendiente,
  registrarCodigoNuevo,
  type DatosDeInvitado,
} from "@/lib/circulo-invitacion";
import {
  BASES_DEMO,
  DUENO_SIN_LOGIN,
  dejarContactosSinCuenta,
  alBorrarContactosEnOtraVentana,
  alUnirContactosEnOtraVentana,
  alCambiarEnOtraPestana,
  borrarPuntosInventados,
  cargarAvisados,
  cargarContactos,
  cargarOtorgamientos,
  contactosBorrados,
  contactosSembrados,
  cortadoEnOtraPestana,
  guardarAvisados,
  guardarContactos,
  guardarOtorgamientos,
  hayContactosAjenos,
  hayContactosSinCuenta,
  limpiarCirculo,
  olvidarPermisosSinCuenta,
  permisosSinCuentaActivos,
  revisarContactosSinCuenta,
  unirContactosSinCuenta,
} from "@/lib/circulo-repositorio";
import {
  INTERVALO_SIMULACION_MS,
  moverContactos,
  posicionSimulada,
  semillaDeTexto,
} from "@/lib/circulo-simulacion";
import { distanciaAproximada } from "@/lib/mapa/orden";
import { fraseDeMargen } from "@/lib/margen-ubicacion";
import { INTERVALO_OCULTO_MS, sondearALaVista } from "@/lib/sondeo";
import {
  anotarEnvio,
  claveDePrimerEnvio,
  pendientesDePrimerEnvio,
  puntoVigente,
  sinEnviosBuenos,
  type EnvioAlCirculo,
} from "@/lib/circulo-compartir";
import { anotarCodigo, tomarCodigo, type CodigoPorCrear } from "@/lib/codigo-por-crear";
import { crearCortes, type CortePendiente } from "@/lib/circulo-corte";
import { crearPublicador } from "@/lib/circulo-publicador";
import { horaDelServidor, pedirHora, relojDelServidor } from "@/lib/hora-servidor";
import {
  leerSobre,
  publicarSobre,
  registrarInvitacion,
  revocarSobre,
} from "@/lib/circulo-transporte";
import {
  duracionPorId,
  enlaceDeInvitacion,
  esPosicionCompartida,
  invitacionVencida,
  plazoDeInvitacion,
  vigenciaDe,
  marcarInservible,
  permisosTrasAceptar,
  type InvitacionCirculo,
  type OtorgamientoCirculo,
  type PosicionCompartida,
} from "@/lib/circulo-vinculos";
import type { Coordenada } from "@/lib/tipos";

/**
 * Estado del circulo de cuidado (ADR-101).
 *
 * Cada 20 segundos mueve a los contactos que estan compartiendo y vuelve a evaluar si
 * algun reporte reciente cayo cerca de alguno. Los avisos no se repiten: la clave
 * contacto+reporte se recuerda entre recargas.
 *
 * REQUIERE SESION (ADR-102). A diferencia del resto de la app, el circulo solo funciona
 * con la cuenta de Google iniciada. La razon no es tecnica: aqui se guardan los telefonos
 * de tu familia y las posiciones que te comparten, que es el dato mas sensible que maneja
 * el producto. Atarlo a una cuenta es lo que permite revocarlo y no dejarlo suelto en un
 * telefono prestado. Sin sesion no se cargan contactos, no corre el latido y no se emite
 * ningun aviso.
 */

export type { PermisoNotificacion };

/**
 * "vencida": paso el plazo del codigo. "cortada": ya se habia dejado de compartir con el. "sin_conexion": no se
 * sabe la hora del servidor, y sin ella no hay desde cuando contar el plazo.
 */
export type ResultadoAceptar = "ok" | "vencida" | "cortada" | "otra_clave" | "sin_conexion";

/** `reemplazaId` solo cuenta al crear una invitación: el contacto que la recibe (ADR-158). */
export type NuevoContacto = DatosDeInvitado;

type ContactosSinCuenta = "por_responder" | "ajenos" | null;

interface EstadoCirculo {
  /** Hay sesion de Google iniciada. Sin esto el circulo no existe (ADR-102). */
  habilitado: boolean;
  contactos: ContactoCirculo[];
  avisos: AvisoCercania[];
  permiso: PermisoNotificacion;
  listo: boolean;
  /** Con quien compartes TU ubicacion (ADR-046). Solo los que acepto la cuenta que entro (ADR-139). */
  otorgamientos: OtorgamientoCirculo[];
  /** Quedan permisos aceptados antes de guardarlos por cuenta: no se envia nada con ellos. */
  permisosSinCuenta: boolean;
  /** Quita y corta esos permisos viejos: la persona ya leyo que tiene que aceptar otra vez. */
  olvidarPermisosSinCuenta: () => void;
  /**
   * Contactos guardados sin cuenta: falta que esta persona diga si son suyos ("por_responder"), o ya
   * dijo que no y siguen en el telefono ("ajenos"). null si no hay.
   */
  contactosSinCuenta: ContactosSinCuenta;
  /** Vuelve a preguntar a quien dijo que no eran suyos. */
  revisarContactos: () => void;
  /** Devuelve false si dijo que si y no cupieron: siguen donde estaban. */
  responderContactosSinCuenta: (sonMios: boolean) => boolean;
  /** Último envío a cada vínculo, para no decir que se comparte cuando no sale. */
  envios: Readonly<Record<string, EnvioAlCirculo>>;
  /** Desde cuando se espera una lectura del GPS para volver a enviar; null si se esta enviando. */
  sinEnviarDesde: number | null;
  /** Cortes que el canal no confirmo: el ultimo punto puede seguir viendose un rato. */
  cortesPendientes: readonly CortePendiente[];
  agregarContacto: (datos: NuevoContacto) => void;
  eliminarContacto: (id: string) => void;
  alternarCompartir: (id: string) => void;
  cambiarRadio: (id: string, radioM: number) => void;
  descartarAviso: (clave: string) => void;
  solicitarPermiso: () => Promise<void>;
  reiniciarCirculo: () => void;
  /** Olvida el Círculo de este teléfono sin volver a sembrar nada: lo usa el borrado de la cuenta. */
  vaciarCirculo: () => void;
  /** Corta todo lo que se comparte ahora, para que quien mira vea que se dejó de compartir. */
  revocarTodo: () => Promise<void>;
  /**
   * Crea el vinculo del lado de quien quiere VER (ADR-046): genera id y clave, registra el
   * plazo en el canal (ADR-107), agrega el contacto en estado "esperando" y devuelve el
   * enlace para QR o mensaje. Con `fallo`, `sin_red` o `sin_sesion` no crea nada: un codigo sin
   * registrar no serviria.
   */
  crearInvitacion: (
    datos: NuevoContacto,
  ) => Promise<
    | { canal: "ok" | "no_disponible"; enlace: string; vinculoId: string }
    | { canal: "fallo" | "sin_red" | "sin_sesion" }
  >;
  /** La sesion se cerro al crear un codigo: lo escrito espera, para esta cuenta, a que vuelva a entrar. */
  anotarCodigoPorCrear: (datos: CodigoPorCrear) => void;
  /** Lo que quedo anotado, una sola vez. */
  tomarCodigoPorCrear: () => CodigoPorCrear | null;
  /** El enlace que ya se generó para alguien que todavía no lo acepta; null si no sirve (ADR-158). */
  codigoVigente: (contactoId: string) => { enlace: string; vinculoId: string } | null;
  /** Acepta una invitacion leida de un QR o enlace: desde ahora TU compartes con esa persona. */
  aceptarInvitacion: (invitacion: InvitacionCirculo, duracionId: string) => Promise<ResultadoAceptar>;
  /**
   * Deja de compartir sin esperar el plazo. Decision unilateral de quien comparte: el
   * telefono deja de enviar al momento. Si el canal no lo confirma, queda en `cortesPendientes`.
   */
  revocarOtorgamiento: (vinculoId: string) => void;
  /** Quita de la lista un código que ya no sirve. No hay nada que cortar. */
  olvidarInservible: (vinculoId: string) => void;
}

const Contexto = createContext<EstadoCirculo | null>(null);

/** Un temporizador muy largo se desborda y corre enseguida: se vuelve a mirar al menos cada hora. */
const REVISION_MAXIMA_MS = 3_600_000;

/** Punto de partida para un contacto nuevo: alrededor del centro de Lima. */
const CENTRO_LIMA: Coordenada = { lat: -12.05, lng: -77.03 };

/**
 * Pide al canal que borre el punto. Si el servidor no conoce el vinculo no hay nada que borrar, salvo
 * que un envio de final desconocido pueda llegar despues. Un 404 sin backend detras ("no_disponible")
 * no confirma nada: el sobre puede seguir guardado.
 */
async function cortarEnElCanal(o: OtorgamientoCirculo, dudoso: boolean): Promise<boolean> {
  const resultado = await revocarSobre(o.vinculoId, o.clave);
  // Con "token_invalido" el buzón es de otro teléfono: ahí nunca hubo nada de este.
  return resultado === "ok" || resultado === "token_invalido" || (resultado === "sin_vinculo" && !dudoso);
}

function preguntaPorContactos(dueno: string): ContactosSinCuenta {
  if (hayContactosSinCuenta(dueno)) return "por_responder";
  return hayContactosAjenos(dueno) ? "ajenos" : null;
}

export function CirculoProvider({ children }: { children: ReactNode }) {
  const { reportes, cuenta, identidad, recargarReportes } = useApp();
  const ubicacion = useUbicacion();
  const googleDisponible = useGoogleDisponible();
  // La misma valvula que la puerta y el canal (ADR-035/046): sin login configurado no
  // puede existir sesion, y exigirla dejaria el circulo muerto en local y en despliegues
  // sin variables. Con login configurado, la cuenta sigue siendo obligatoria (ADR-102).
  const habilitado = cuenta !== null || !googleDisponible;

  // De quien es lo guardado (ADR-139). Si cambia la cuenta queda en null hasta derivar la nueva, y
  // mientras tanto no hay contactos, permisos ni envios: nada de una persona pasa a la otra.
  const { data: sesion } = useSession();
  const idCuenta = sesion?.user?.id ?? null;
  const [derivada, setDerivada] = useState<{ id: string; direccion: string } | null>(null);
  useEffect(() => {
    if (idCuenta === null) return;
    let vigente = true;
    void derivarIdentidadDeCuenta(idCuenta, 0).then(({ direccion }) => {
      if (vigente) setDerivada({ id: idCuenta, direccion });
    });
    return () => {
      vigente = false;
    };
  }, [idCuenta]);
  let dueno: string | null = googleDisponible ? null : DUENO_SIN_LOGIN;
  if (cuenta !== null) dueno = derivada?.id === idCuenta ? derivada.direccion : null;
  const duenoRef = useRef(dueno);
  duenoRef.current = dueno;

  const [contactos, setContactos] = useState<ContactoCirculo[]>([]);
  const [avisos, setAvisos] = useState<AvisoCercania[]>([]);
  const [permiso, setPermiso] = useState<PermisoNotificacion>("default");
  const [listo, setListo] = useState(false);
  const [otorgamientos, setOtorgamientos] = useState<OtorgamientoCirculo[]>([]);
  const [permisosSinCuenta, setPermisosSinCuenta] = useState(false);
  const [contactosSinCuenta, setContactosSinCuenta] = useState<ContactosSinCuenta>(null);
  const [envios, setEnvios] = useState<Record<string, EnvioAlCirculo>>({});
  const [sinEnviarDesde, setSinEnviarDesde] = useState<number | null>(null);
  const [cortesPendientes, setCortesPendientes] = useState<readonly CortePendiente[]>([]);
  const ultimaRevision = useRef<number | null>(null);
  const vecesConHora = useVecesQueSeSupoLaHora();

  /** Punto alrededor del cual vagabundea cada contacto. No se persiste: se recalcula. */
  const bases = useRef<Map<string, Coordenada>>(new Map());
  const avisados = useRef<Set<string>>(new Set());

  const registrarBase = useCallback((id: string, base: Coordenada) => {
    bases.current.set(id, base);
  }, []);

  // Arranque: contactos guardados o los sembrados de demo. Solo con sesion iniciada.
  useEffect(() => {
    if (dueno === null) {
      setContactos([]);
      setAvisos([]);
      setOtorgamientos([]);
      setEnvios({});
      setPermisosSinCuenta(false);
      setContactosSinCuenta(null);
      setListo(false);
      return;
    }

    const ahora = horaDelServidor() ?? Date.now();
    borrarPuntosInventados(dueno);
    const guardados = cargarContactos(dueno);
    // Sin datos de demo (ADR-040) el circulo arranca vacio: los contactos los agrega
    // la persona. En una prueba real, contactos inventados solo confunden los avisos.
    // Los contactos de demo que quedaron persistidos de una version anterior se
    // purgan aqui (ADR-054), igual que las semillas de reportes.
    const depurados =
      guardados && !CONFIG.datosDemo ? guardados.filter((c) => c.origen !== "demo") : guardados;
    const iniciales = depurados ?? (CONFIG.datosDemo ? contactosSembrados(ahora) : []);

    if (CONFIG.datosDemo) {
      for (const { id, base } of BASES_DEMO) registrarBase(id, base);
    }
    // Un contacto de demo conserva su ultima posicion como punto base.
    for (const c of iniciales) {
      if (!bases.current.has(c.id) && c.coordenada) registrarBase(c.id, c.coordenada);
    }

    avisados.current = cargarAvisados(dueno);
    setContactos(iniciales);
    setOtorgamientos(cargarOtorgamientos(dueno));
    setPermisosSinCuenta(permisosSinCuentaActivos(ahora).length > 0);
    setContactosSinCuenta(preguntaPorContactos(dueno));
    setPermiso(permisoNotificaciones());
    setListo(true);
    // Sin nada que guardar no se escribe: una lista vacia podria tapar algo que no se pudo leer.
    if (!guardados ? iniciales.length > 0 : iniciales.length !== guardados.length) {
      guardarContactos(dueno, iniciales);
    }
  }, [dueno, registrarBase]);

  // Latido simulado: SOLO mueve a los contactos de demo (ADR-046). A una persona real
  // no se le inventa movimiento — su posicion llega cifrada por el canal o no llega.
  useEffect(() => {
    if (!listo || dueno === null) return;

    const latir = () => {
      setContactos((previos) => {
        const demo = previos.filter((c) => c.origen === "demo");
        if (demo.length === 0) return previos;
        if (contactosBorrados(dueno)) return [];
        const movidos = moverContactos(demo, bases.current, horaDelServidor() ?? Date.now());
        const porId = new Map(movidos.map((c) => [c.id, c]));
        const siguientes = previos.map((c) => porId.get(c.id) ?? c);
        guardarContactos(dueno, siguientes);
        return siguientes;
      });
    };

    const id = window.setInterval(latir, INTERVALO_SIMULACION_MS);
    return () => window.clearInterval(id);
  }, [dueno, listo]);

  /*
   * Los dos latidos de red (observar y publicar) leen el estado desde refs y sus efectos
   * dependen solo de BOOLEANOS. La version anterior dependia de `contactos`, `miPosicion`
   * y `otorgamientos` directamente, y eso creaba dos bugs reales detectados en auditoria:
   *
   *  1. Bucle de fetch: cada sobre recibido actualizaba `contactos`, el cambio reiniciaba
   *     el efecto y el reinicio consultaba DE INMEDIATO — el latido de 20 s se convertia
   *     en una consulta continua limitada solo por la latencia.
   *  2. Tormenta de publicaciones: cada tick del GPS (watchPosition puede emitir por
   *     segundo) reiniciaba el efecto publicador con publicacion inmediata, quemando el
   *     limite de escrituras por minuto del canal con 429.
   */
  const contactosRef = useRef<ContactoCirculo[]>([]);
  const otorgamientosRef = useRef<OtorgamientoCirculo[]>([]);
  const ubicacionRef = useRef(ubicacion);
  const aliasRef = useRef("vecino");
  const recargarReportesRef = useRef(recargarReportes);

  contactosRef.current = contactos;
  otorgamientosRef.current = otorgamientos;
  ubicacionRef.current = ubicacion;
  aliasRef.current = identidad?.seudonimo ?? "vecino";
  recargarReportesRef.current = recargarReportes;

  // El unico reintento del corte. Vaciar el circulo no lo cancela: solo volver a aceptar. Borrar la
  // cuenta (`revocarTodo`) lo pide una vez, porque despues la pagina se recarga.
  const [pedirCorte] = useState(() =>
    crearCortes({
      cortar: cortarEnElCanal,
      aceptadoDeNuevo: (o) =>
        // Tambien lo guardado: pudo aceptarlo en otra pestaña, y este corte apagaria ese permiso.
        [
          ...otorgamientosRef.current,
          ...(duenoRef.current === null ? [] : cargarOtorgamientos(duenoRef.current)),
        ].some(
          (x) => x.vinculoId === o.vinculoId && x.revocadoEn === null && x.otorgadoEn > o.otorgadoEn,
        ),
      alCambiar: setCortesPendientes,
    }),
  );

  // Lo que se corta o se acepta en otra pestaña vale aqui tambien. Sin esto, esta seguiria mostrando la
  // lista vieja y, al guardar, devolveria como activo un permiso ya cortado.
  useEffect(() => {
    if (!listo || dueno === null) return;
    return alCambiarEnOtraPestana(dueno, () => {
      otorgamientosRef.current = cargarOtorgamientos(dueno);
      setOtorgamientos(otorgamientosRef.current);
    });
  }, [dueno, listo]);

  // Otra ventana vacio el Circulo o borro lo de este telefono: aqui se suelta tambien de la memoria,
  // con sus avisos. Los permisos van en el efecto de arriba. Solo se borra; las listas no se mezclan.
  useEffect(() => {
    if (!listo || dueno === null) return;
    return alBorrarContactosEnOtraVentana(dueno, () => {
      avisados.current = cargarAvisados(dueno);
      bases.current = new Map();
      contactosRef.current = cargarContactos(dueno) ?? [];
      setContactos(contactosRef.current);
      setAvisos([]);
    });
  }, [dueno, listo]);

  // Otra ventana de esta cuenta dijo que los contactos de antes son suyos: aqui se leen tambien.
  useEffect(() => {
    if (!listo || dueno === null || dueno === DUENO_SIN_LOGIN) return;
    return alUnirContactosEnOtraVentana(() => {
      avisados.current = cargarAvisados(dueno);
      contactosRef.current = cargarContactos(dueno) ?? [];
      setContactos(contactosRef.current);
      setContactosSinCuenta(preguntaPorContactos(dueno));
    });
  }, [dueno, listo]);

  /** Borra los puntos con el plazo terminado y reparte otra lista: la ficha, el mapa y los avisos vuelven a mirar. */
  const revisarPlazos = useCallback(() => {
    if (dueno === null) return;
    const hora = horaDelServidor();
    setContactos((previos) => {
      if (contactosBorrados(dueno)) return [];
      const siguientes = borrarPuntosVencidos(previos, hora);
      if (siguientes !== previos) guardarContactos(dueno, siguientes);
      return [...siguientes];
    });
  }, [dueno]);

  // El plazo se mide con la hora del servidor (ADR-173): se pregunta en cuanto hay a quien medirselo, y al
  // saberla se revisa todo lo guardado.
  const hayPlazos = contactos.length > 0 || otorgamientos.length > 0;
  useEffect(() => {
    if (!listo || !hayPlazos) return;
    if (horaDelServidor() === null) void pedirHora();
    else revisarPlazos();
  }, [hayPlazos, listo, revisarPlazos, vecesConHora]);

  // A la hora justa y sin red.
  useEffect(() => {
    const ahora = horaDelServidor();
    const hora = proximoVencimiento(contactos, ahora);
    if (ahora === null || hora === null) return;
    const espera = window.setTimeout(revisarPlazos, Math.min(REVISION_MAXIMA_MS, Math.max(0, hora - ahora)));
    return () => window.clearTimeout(espera);
  }, [contactos, revisarPlazos]);

  const hayVinculados = contactos.some((c) => c.origen === "vinculo" && c.vinculoId && c.clave);
  const hayOtorgamientosActivos = otorgamientos.some(
    // Sin saber la hora cuentan todos: el latido la pregunta, y `crearPublicador` no envia sin ella.
    (o) => vigenciaDe(o, horaDelServidor() ?? -Infinity) === "activo" && o.inservible === undefined,
  );

  // Observar vinculos (ADR-046): baja los sobres de quienes te comparten y los descifra
  // con la clave que trajo la invitacion. El servidor nunca ve una posicion en claro.
  // Con la app oculta no se pregunta, salvo que haya de quien avisar y permiso para notificar: ahi
  // se leen tambien los reportes, que estan en pausa, para no comparar con una lista vieja (ADR-134).
  useEffect(() => {
    if (!listo || dueno === null || !hayVinculados) return;
    let vigente = true;

    const consultar = async () => {
      // Un vinculo cortado no se reabre: ya no hace falta consultarlo.
      const vinculados = contactosRef.current.filter(
        (c) => c.origen === "vinculo" && c.vinculoId && c.clave && !c.dejoDeCompartir,
      );
      if (vinculados.length === 0) return;

      const ahora = horaDelServidor();
      const cambios = new Map<string, Partial<ContactoCirculo>>();

      // Antes de esperar la red: al volver a la app, un punto vencido no puede seguir en el mapa.
      const caduco = perdioFrescura(contactosRef.current, ultimaRevision.current, ahora);
      ultimaRevision.current = ahora;
      if (caduco) revisarPlazos();

      await Promise.all(
        vinculados.map(async (contacto) => {
          const lectura = await leerSobre(contacto.vinculoId ?? "");
          if (!lectura) return;
          const abierta = lectura.sobre
            ? await descifrarSobre<PosicionCompartida>(
                contacto.clave ?? "",
                lectura.sobre,
                contextoDePosicion(contacto.vinculoId ?? ""),
              )
            : null;
          const cambio = aplicarLectura(
            contacto,
            {
              revocado: lectura.revocado,
              posicion: abierta && esPosicionCompartida(abierta) ? abierta : null,
            },
            // La de despues de leer: la misma respuesta la trae.
            horaDelServidor(),
          );
          // Por vínculo: si mientras tanto recibió un código nuevo, esta lectura ya no es suya.
          if (cambio && contacto.vinculoId) cambios.set(contacto.vinculoId, cambio);
        }),
      );

      if (!vigente || cambios.size === 0) return;
      setContactos((previos) => {
        // Otra ventana los borro mientras esta lectura venia en camino: no se devuelven.
        if (contactosBorrados(dueno)) return [];
        const siguientes = aplicarCambiosDeVinculos(previos, cambios);
        guardarContactos(dueno, siguientes);
        return siguientes;
      });
    };

    const parar = sondearALaVista(() => void consultar(), INTERVALO_SIMULACION_MS, {
      intervaloMs: INTERVALO_OCULTO_MS,
      haceFalta: () =>
        permisoNotificaciones() === "granted" && hayQuienComparte(contactosRef.current, horaDelServidor()),
      consultar: () => {
        void recargarReportesRef.current();
        void consultar();
      },
    });
    return () => {
      vigente = false;
      parar();
    };
  }, [dueno, hayVinculados, listo, revisarPlazos]);

  // Publicar mi posicion (ADR-046): un sobre cifrado por cada otorgamiento activo. Cuando sale y cuando
  // no lo decide `crearPublicador`, que lee todo al llamarlo: una revocacion corta desde la publicacion
  // siguiente, sin closure viejo de por medio.
  const [publicador] = useState(() =>
    crearPublicador({
      hora: horaDelServidor,
      pedirHora,
      horaAproximada: relojDelServidor.aproximada,
      ubicacion: () => ubicacionRef.current,
      visible: () => document.visibilityState === "visible",
      dueno: () => duenoRef.current,
      permisos: () => otorgamientosRef.current,
      cortadoEnOtraPestana,
      enviar: async (otorgamiento, punto, hora) => {
        try {
          const contenido: PosicionCompartida = {
            ...punto,
            timestamp: hora,
            alias: aliasRef.current,
            expiraEn: otorgamiento.expiraEn,
          };
          const sobre = await cifrarSobre(
            otorgamiento.clave,
            contenido,
            contextoDePosicion(otorgamiento.vinculoId),
          );
          return await publicarSobre(otorgamiento.vinculoId, otorgamiento.clave, sobre, 300);
        } catch {
          // No se pudo ni cifrar: para quien comparte es lo mismo que no haber enviado.
          return "fallo";
        }
      },
      // Lo que pasó con cada envío se muestra, no se adivina.
      anotar: (vinculoId, envio) => setEnvios((previos) => anotarEnvio(previos, vinculoId, envio)),
      alPausar: (desde) => {
        setSinEnviarDesde(desde);
        // Al retomar se vera «Enviando…» y no una falla de conexion que no hubo.
        if (desde !== null) setEnvios(sinEnviosBuenos);
      },
      inservible: (o, motivo) => {
        const deQuien = duenoRef.current;
        if (deQuien === null) return;
        otorgamientosRef.current = marcarInservible(otorgamientosRef.current, o, motivo);
        setOtorgamientos(otorgamientosRef.current);
        guardarOtorgamientos(deQuien, otorgamientosRef.current, horaDelServidor() ?? Date.now());
      },
      cortar: (o, dudoso) => void pedirCorte(o, dudoso),
    }),
  );

  // La primera posicion sale en cuanto hay GPS y permiso, sin esperar al latido. Depende de un
  // booleano y de la lista de permisos, no de la coordenada: moverse no vuelve a publicar aqui.
  const primerosEnvios = useRef<Set<string>>(new Set());
  const hayPosicion = puntoVigente(ubicacion, Date.now());
  useEffect(() => {
    if (!listo || dueno === null) {
      primerosEnvios.current.clear();
      return;
    }
    const pendientes = pendientesDePrimerEnvio(
      otorgamientos,
      primerosEnvios.current,
      hayPosicion,
      horaDelServidor(),
    );
    if (pendientes.length === 0) return;
    for (const o of pendientes) primerosEnvios.current.add(claveDePrimerEnvio(o));
    void publicador.publicar(pendientes);
  }, [dueno, hayPosicion, listo, otorgamientos, publicador, vecesConHora]);

  // Este latido sigue con la app oculta, pero ahi solo sale lo que el GPS acaba de leer (ADR-138). Al
  // volver a la pantalla se pide otra lectura y sale en cuanto llega.
  useEffect(() => {
    if (!listo || dueno === null || !hayOtorgamientosActivos) return;
    const id = window.setInterval(
      () => void publicador.publicar(otorgamientosRef.current),
      INTERVALO_SIMULACION_MS,
    );
    const alCambiar = () => {
      if (document.visibilityState === "visible") publicador.alVolver();
    };
    document.addEventListener("visibilitychange", alCambiar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", alCambiar);
      publicador.detener();
    };
  }, [dueno, hayOtorgamientosActivos, listo, publicador]);

  useEffect(() => {
    if (listo && dueno !== null) void publicador.alLeer();
  }, [dueno, listo, publicador, ubicacion.actualizadoEn]);

  // El aviso abierto dice a que distancia estaba: se va con su punto.
  useEffect(() => {
    setAvisos((previos) => {
      const siguientes = avisosConPunto(previos, contactos);
      return siguientes === previos ? previos : [...siguientes];
    });
  }, [contactos]);

  // Evaluacion de cercania: corre con cada latido y con cada reporte nuevo.
  useEffect(() => {
    // Sin contactos guardados no hay de quien avisar, aunque esta ventana aun no se haya enterado.
    if (!listo || dueno === null || contactos.length === 0 || contactosBorrados(dueno)) {
      return;
    }

    const nuevos = evaluarAvisos(contactos, reportes, horaDelServidor(), avisados.current);
    if (nuevos.length === 0) return;

    for (const aviso of nuevos) avisados.current.add(aviso.clave);
    guardarAvisados(dueno, avisados.current);
    setAvisos((previos) => [...nuevos, ...previos].slice(0, 20));

    // Por service worker en el celular, directo donde sirve; si no se puede mostrar, el aviso
    // sigue en el panel del circulo (ADR-112).
    for (const aviso of avisosParaElTelefono(nuevos, contactos)) {
      const categoria = obtenerCategoria(aviso.categoria);
      void mostrarNotificacion(`Aviso cerca de ${aviso.contactoNombre}`, {
        body: fraseDeMargen(aviso.precisionM)
          ? `${categoria.nombre} · ${aviso.zonaNombre}. Su ubicación ${fraseDeMargen(aviso.precisionM)}.`
          : `${categoria.nombre} ${distanciaAproximada(aviso.distanciaM)} · ${aviso.zonaNombre}`,
        icon: "/icono-192.png",
        // Reemplaza la notificacion anterior del mismo contacto en vez de apilarlas.
        tag: `circulo-${aviso.contactoId}`,
        data: { url: "/circulo" },
      });
    }
  }, [contactos, dueno, listo, reportes]);

  const persistir = useCallback(
    (siguiente: ContactoCirculo[]) => {
      if (dueno === null) return;
      setContactos(siguiente);
      guardarContactos(dueno, siguiente);
    },
    [dueno],
  );

  const agregarContacto = useCallback<EstadoCirculo["agregarContacto"]>(
    (datos) => {
      const id = `c-${Date.now().toString(36)}`;
      const nuevo: ContactoCirculo = {
        id,
        nombre: datos.nombre.trim(),
        telefono: datos.telefono.trim(),
        relacion: datos.relacion.trim() || "Contacto",
        alias: "sin vincular",
        // Solo nombre y telefono: la ubicacion llega cuando acepte un codigo.
        compartiendo: false,
        coordenada: null,
        actualizadoEn: 0,
        radioAvisoM: datos.radioAvisoM || RADIO_AVISO_POR_DEFECTO_M,
        origen: "manual",
      };

      persistir([...contactos, nuevo]);
    },
    [contactos, persistir],
  );

  const eliminarContacto = useCallback<EstadoCirculo["eliminarContacto"]>(
    (id) => {
      bases.current.delete(id);
      persistir(contactos.filter((c) => c.id !== id));
    },
    [contactos, persistir],
  );

  const alternarCompartir = useCallback<EstadoCirculo["alternarCompartir"]>(
    (id) => {
      const ahora = horaDelServidor() ?? Date.now();
      persistir(
        contactos.map((c) => {
          // El interruptor es solo de los contactos de demo: a una persona no se le inventa un punto.
          if (c.id !== id || c.origen !== "demo") return c;
          const activando = !c.compartiendo;
          if (!activando) return { ...c, compartiendo: false };

          const base = bases.current.get(id) ?? CENTRO_LIMA;
          return {
            ...c,
            compartiendo: true,
            coordenada: posicionSimulada(base, semillaDeTexto(id), ahora),
            actualizadoEn: ahora,
          };
        }),
      );
    },
    [contactos, persistir],
  );

  const cambiarRadio = useCallback<EstadoCirculo["cambiarRadio"]>(
    (id, radioM) => {
      persistir(contactos.map((c) => (c.id === id ? { ...c, radioAvisoM: radioM } : c)));
    },
    [contactos, persistir],
  );

  const descartarAviso = useCallback<EstadoCirculo["descartarAviso"]>((clave) => {
    setAvisos((previos) => previos.filter((a) => a.clave !== clave));
  }, []);

  const solicitarPermiso = useCallback(async () => {
    setPermiso(await pedirPermisoNotificaciones());
  }, []);

  /** El ultimo envio no tuvo respuesta: pudo quedar en camino y llegar despues del corte. */
  const envioPerdido = useCallback(
    (o: OtorgamientoCirculo) => envios[o.vinculoId]?.resultado === "fallo",
    [envios],
  );

  /** Los permisos sin cuenta tambien se cortan en el canal: el ultimo punto puede seguir ahi. */
  const quitarPermisosSinCuenta = useCallback(() => {
    const activos = permisosSinCuentaActivos(Date.now());
    // Primero en el telefono: una ventana de la version anterior los lee antes de enviar.
    olvidarPermisosSinCuenta();
    setPermisosSinCuenta(false);
    for (const o of activos) void pedirCorte(o);
  }, [pedirCorte]);

  const responderContactosSinCuenta = useCallback(
    (sonMios: boolean): boolean => {
      if (dueno === null) return false;
      if (!sonMios) {
        dejarContactosSinCuenta(dueno);
        setContactosSinCuenta("ajenos");
        return true;
      }
      const union = unirContactosSinCuenta(dueno, contactosRef.current);
      if (union === null) return false;
      avisados.current = cargarAvisados(dueno);
      contactosRef.current = union;
      setContactos(union);
      setContactosSinCuenta(null);
      return true;
    },
    [dueno],
  );

  const revisarContactos = useCallback(() => {
    if (dueno === null) return;
    revisarContactosSinCuenta(dueno);
    setContactosSinCuenta(preguntaPorContactos(dueno));
  }, [dueno]);

  const reiniciarCirculo = useCallback(() => {
    if (dueno === null) return;
    const ahora = horaDelServidor() ?? Date.now();
    quitarPermisosSinCuenta();
    // Vaciar tambien deja de compartir: sin el corte, el ultimo punto seguiria viendose.
    const activos = otorgamientosRef.current.filter(
      (o) => vigenciaDe(o, ahora) === "activo" && o.inservible === undefined,
    );
    otorgamientosRef.current = [];
    for (const o of activos) void pedirCorte(o, envioPerdido(o));
    limpiarCirculo(dueno);
    avisados.current = new Set();
    bases.current = new Map(BASES_DEMO.map(({ id, base }) => [id, base]));
    setAvisos([]);
    setOtorgamientos([]);
    // Sin datos de demo (ADR-040), reiniciar es simplemente vaciar el circulo.
    persistir(CONFIG.datosDemo ? contactosSembrados(ahora) : []);
  }, [dueno, envioPerdido, pedirCorte, persistir, quitarPermisosSinCuenta]);

  const vaciarCirculo = useCallback(() => {
    avisados.current = new Set();
    bases.current = new Map();
    // Los refs también: un latido en curso los lee antes de que React vuelva a pintar.
    contactosRef.current = [];
    otorgamientosRef.current = [];
    setContactos([]);
    setAvisos([]);
    setOtorgamientos([]);
    if (dueno !== null) limpiarCirculo(dueno);
  }, [dueno]);

  const persistirOtorgamientos = useCallback(
    (siguientes: OtorgamientoCirculo[]) => {
      if (dueno === null) return;
      setOtorgamientos(siguientes);
      guardarOtorgamientos(dueno, siguientes, horaDelServidor() ?? Date.now());
    },
    [dueno],
  );

  const crearInvitacion = useCallback<EstadoCirculo["crearInvitacion"]>(
    async (datos) => {
      const hora = await pedirHora();
      if (hora === null) return { canal: "sin_red" };
      const invitacion: InvitacionCirculo = {
        v: 2,
        id: generarVinculoId(),
        k: await generarClave(),
        alias: identidad?.seudonimo ?? "vecino",
        expiraEn: plazoDeInvitacion(hora),
      };

      const canal = await registrarCodigoNuevo({
        datos,
        invitacion,
        // Del ref: mientras respondia el canal, otra ventana pudo borrar la lista.
        contactos: () => contactosRef.current,
        ahora: horaDelServidor,
        // Quien observa registra el plazo: sin eso el canal no admite la primera escritura.
        registrar: () => registrarInvitacion(invitacion.id, invitacion.expiraEn),
        sigueLaCuenta: () => dueno !== null && duenoRef.current === dueno,
        guardar: persistir,
        // El mismo token con el que escribe quien acepta sale de la clave: el enlace viejo ya no publica.
        darDeBaja: (vinculoId, clave) => void revocarSobre(vinculoId, clave),
      });
      if (canal !== "ok" && canal !== "no_disponible") return { canal };

      return {
        canal,
        enlace: enlaceDeInvitacion(window.location.origin, invitacion),
        vinculoId: invitacion.id,
      };
    },
    [dueno, identidad, persistir],
  );

  const anotarCodigoPorCrear = useCallback<EstadoCirculo["anotarCodigoPorCrear"]>(
    (datos) => {
      if (dueno !== null) anotarCodigo(() => window.sessionStorage, dueno, datos, Date.now());
    },
    [dueno],
  );
  const tomarCodigoPorCrear = useCallback<EstadoCirculo["tomarCodigoPorCrear"]>(
    // Al abrir puede no saberse todavia si hay login: leerlo sin cuenta lo borraria antes de que llegue su dueño.
    () =>
      dueno === null || dueno === DUENO_SIN_LOGIN
        ? null
        : tomarCodigo(() => window.sessionStorage, dueno, Date.now()),
    [dueno],
  );

  const codigoVigente = useCallback<EstadoCirculo["codigoVigente"]>(
    (contactoId) => {
      const contacto = contactosRef.current.find((c) => c.id === contactoId);
      const invitacion = contacto
        ? invitacionPendiente(contacto, identidad?.seudonimo ?? "vecino", horaDelServidor())
        : null;
      return invitacion
        ? { enlace: enlaceDeInvitacion(window.location.origin, invitacion), vinculoId: invitacion.id }
        : null;
    },
    [identidad],
  );

  const aceptarInvitacion = useCallback<EstadoCirculo["aceptarInvitacion"]>(
    async (invitacion, duracionId) => {
      const duracion = duracionPorId(duracionId);
      const ahora = await pedirHora();
      if (ahora === null || duenoRef.current !== dueno) return "sin_conexion";
      // Del ref: mientras respondia el servidor la lista pudo cambiar.
      const otorgamientos = otorgamientosRef.current;
      // La pantalla de consentimiento pudo quedar abierta mas alla del plazo.
      if (!duracion || invitacionVencida(invitacion.expiraEn, ahora)) return "vencida";
      if (otorgamientos.some((o) => o.vinculoId === invitacion.id && o.revocadoEn !== null)) {
        return "cortada";
      }

      const nuevo: OtorgamientoCirculo = {
        vinculoId: invitacion.id,
        clave: invitacion.k,
        aliasObservador: invitacion.alias,
        otorgadoEn: ahora,
        expiraEn: duracion.ms === null ? null : ahora + duracion.ms,
        revocadoEn: null,
      };
      // Aceptar dos veces el mismo QR renueva el plazo en vez de duplicar la entrada.
      const desconocidos = new Set(
        Object.entries(envios)
          .filter(([, e]) => e.resultado === "sin_vinculo")
          .map(([id]) => id),
      );
      const siguientes = permisosTrasAceptar(otorgamientos, nuevo, desconocidos);
      if (siguientes === null) return "otra_clave";
      persistirOtorgamientos(siguientes);
      return "ok";
    },
    [dueno, envios, persistirOtorgamientos],
  );

  const olvidarInservible = useCallback<EstadoCirculo["olvidarInservible"]>(
    (vinculoId) =>
      persistirOtorgamientos(otorgamientos.filter((o) => o.vinculoId !== vinculoId || o.inservible === undefined)),
    [otorgamientos, persistirOtorgamientos],
  );

  const revocarOtorgamiento = useCallback<EstadoCirculo["revocarOtorgamiento"]>(
    (vinculoId) => {
      const ahora = horaDelServidor() ?? Date.now();
      const objetivo = otorgamientos.find((o) => o.vinculoId === vinculoId);
      // Primero en el telefono: el latido deja de publicar aunque el canal no responda.
      persistirOtorgamientos(
        otorgamientos.map((o) => (o.vinculoId === vinculoId ? { ...o, revocadoEn: ahora } : o)),
      );
      if (objetivo) void pedirCorte(objetivo, envioPerdido(objetivo));
    },
    [envioPerdido, otorgamientos, pedirCorte, persistirOtorgamientos],
  );

  const revocarTodo = useCallback(async () => {
    const ahora = horaDelServidor() ?? Date.now();
    const activos = otorgamientosRef.current.filter(
      (o) => vigenciaDe(o, ahora) === "activo" && o.inservible === undefined,
    );
    const sinCuenta = permisosSinCuentaActivos(ahora);
    if (activos.length + sinCuenta.length === 0) return;
    olvidarPermisosSinCuenta();
    setPermisosSinCuenta(false);
    const siguientes = otorgamientosRef.current.map((o) =>
      activos.includes(o) ? { ...o, revocadoEn: ahora } : o,
    );
    // El ref también: un latido en curso lo lee antes de que React vuelva a pintar.
    otorgamientosRef.current = siguientes;
    persistirOtorgamientos(siguientes);
    await Promise.all([...activos, ...sinCuenta].map((o) => revocarSobre(o.vinculoId, o.clave)));
  }, [persistirOtorgamientos]);

  const valor = useMemo<EstadoCirculo>(
    () => ({
      habilitado,
      contactos,
      avisos,
      permiso,
      listo,
      otorgamientos,
      permisosSinCuenta,
      olvidarPermisosSinCuenta: quitarPermisosSinCuenta,
      contactosSinCuenta,
      responderContactosSinCuenta,
      revisarContactos,
      envios,
      sinEnviarDesde,
      cortesPendientes,
      agregarContacto,
      eliminarContacto,
      alternarCompartir,
      cambiarRadio,
      descartarAviso,
      solicitarPermiso,
      reiniciarCirculo,
      vaciarCirculo,
      crearInvitacion,
      anotarCodigoPorCrear,
      tomarCodigoPorCrear,
      codigoVigente,
      aceptarInvitacion,
      revocarOtorgamiento,
      olvidarInservible,
      revocarTodo,
    }),
    [
      aceptarInvitacion,
      agregarContacto,
      alternarCompartir,
      avisos,
      cambiarRadio,
      contactos,
      cortesPendientes,
      crearInvitacion,
      anotarCodigoPorCrear,
      tomarCodigoPorCrear,
      codigoVigente,
      descartarAviso,
      eliminarContacto,
      envios,
      habilitado,
      listo,
      otorgamientos,
      permiso,
      permisosSinCuenta,
      quitarPermisosSinCuenta,
      contactosSinCuenta,
      responderContactosSinCuenta,
      revisarContactos,
      reiniciarCirculo,
      revocarOtorgamiento,
      olvidarInservible,
      revocarTodo,
      sinEnviarDesde,
      solicitarPermiso,
      vaciarCirculo,
    ],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useCirculo(): EstadoCirculo {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error("useCirculo debe usarse dentro de <CirculoProvider>");
  return ctx;
}
