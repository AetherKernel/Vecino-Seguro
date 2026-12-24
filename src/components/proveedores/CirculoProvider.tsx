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
  evaluarAvisos,
  hayQuienComparte,
  perdioFrescura,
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
  BASES_DEMO,
  DUENO_SIN_LOGIN,
  alBorrarContactosEnOtraVentana,
  alCambiarEnOtraPestana,
  cargarAvisados,
  cargarContactos,
  cargarOtorgamientos,
  contactosBorrados,
  contactosSembrados,
  cortadoEnOtraPestana,
  guardarAvisados,
  guardarContactos,
  guardarOtorgamientos,
  hayPermisosSinCuenta,
  heredarContactosSinCuenta,
  limpiarCirculo,
  olvidarPermisosSinCuenta,
} from "@/lib/circulo-repositorio";
import {
  INTERVALO_SIMULACION_MS,
  moverContactos,
  posicionSimulada,
  semillaDeTexto,
} from "@/lib/circulo-simulacion";
import { INTERVALO_OCULTO_MS, sondearALaVista } from "@/lib/sondeo";
import {
  anotarEnvio,
  claveDePrimerEnvio,
  pendientesDePrimerEnvio,
  puntoVigente,
  type EnvioAlCirculo,
} from "@/lib/circulo-compartir";
import { crearCortes, type CortePendiente } from "@/lib/circulo-corte";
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

/** "vencida": paso el plazo del codigo. "cortada": ya se habia dejado de compartir con el. */
export type ResultadoAceptar = "ok" | "vencida" | "cortada";

export interface NuevoContacto {
  nombre: string;
  telefono: string;
  relacion: string;
  radioAvisoM: number;
}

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
  /** Quita esos permisos viejos: la persona ya leyo que tiene que aceptar otra vez. */
  olvidarPermisosSinCuenta: () => void;
  /** Último envío a cada vínculo, para no decir que se comparte cuando no sale. */
  envios: Readonly<Record<string, EnvioAlCirculo>>;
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
   * enlace para QR o mensaje. Con `canal: "fallo"` no crea nada: un codigo sin registrar
   * no serviria.
   */
  crearInvitacion: (
    datos: NuevoContacto,
  ) => Promise<
    { canal: "ok" | "no_disponible"; enlace: string; vinculoId: string } | { canal: "fallo" }
  >;
  /** Acepta una invitacion leida de un QR o enlace: desde ahora TU compartes con esa persona. */
  aceptarInvitacion: (invitacion: InvitacionCirculo, duracionId: string) => ResultadoAceptar;
  /**
   * Deja de compartir sin esperar el plazo. Decision unilateral de quien comparte: el
   * telefono deja de enviar al momento. Si el canal no lo confirma, queda en `cortesPendientes`.
   */
  revocarOtorgamiento: (vinculoId: string) => void;
}

const Contexto = createContext<EstadoCirculo | null>(null);

/** Punto de partida para un contacto nuevo: alrededor del centro de Lima. */
const CENTRO_LIMA: Coordenada = { lat: -12.05, lng: -77.03 };

/**
 * Pide al canal que borre el punto. Si el servidor no conoce el vinculo no hay nada que borrar, salvo
 * que un envio de final desconocido pueda llegar despues. Un 404 sin backend detras ("no_disponible")
 * no confirma nada: el sobre puede seguir guardado.
 */
async function cortarEnElCanal(o: OtorgamientoCirculo, dudoso: boolean): Promise<boolean> {
  const resultado = await revocarSobre(o.vinculoId, o.clave);
  return resultado === "ok" || (resultado === "sin_vinculo" && !dudoso);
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
  const [envios, setEnvios] = useState<Record<string, EnvioAlCirculo>>({});
  const [cortesPendientes, setCortesPendientes] = useState<readonly CortePendiente[]>([]);
  const ultimaRevision = useRef(0);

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
      setListo(false);
      return;
    }

    const ahora = Date.now();
    heredarContactosSinCuenta(dueno);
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
    // Un contacto agregado a mano conserva su ultima posicion como punto base.
    for (const c of iniciales) {
      if (!bases.current.has(c.id) && c.coordenada) registrarBase(c.id, c.coordenada);
    }

    avisados.current = cargarAvisados(dueno);
    setContactos(iniciales);
    setOtorgamientos(cargarOtorgamientos(dueno));
    setPermisosSinCuenta(hayPermisosSinCuenta(ahora));
    setPermiso(permisoNotificaciones());
    setListo(true);
    if (!guardados) guardarContactos(dueno, iniciales);
    else if (depurados && depurados.length !== guardados.length) guardarContactos(dueno, depurados);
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
        const movidos = moverContactos(demo, bases.current, Date.now());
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
   *     limite de 12 escrituras/minuto del canal con 429.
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

  const hayVinculados = contactos.some((c) => c.origen === "vinculo" && c.vinculoId && c.clave);
  const hayOtorgamientosActivos = otorgamientos.some(
    (o) => vigenciaDe(o, Date.now()) === "activo",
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

      const ahora = Date.now();
      const cambios = new Map<string, Partial<ContactoCirculo>>();

      // Antes de esperar la red: al volver a la app, un punto vencido no puede seguir en el mapa.
      const caduco = perdioFrescura(contactosRef.current, ultimaRevision.current, ahora);
      ultimaRevision.current = ahora;
      if (caduco) setContactos((previos) => [...previos]);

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
            ahora,
          );
          if (cambio) cambios.set(contacto.id, cambio);
        }),
      );

      if (!vigente || cambios.size === 0) return;
      setContactos((previos) => {
        // Otra ventana los borro mientras esta lectura venia en camino: no se devuelven.
        if (contactosBorrados(dueno)) return [];
        const siguientes = previos.map((c) =>
          cambios.has(c.id) ? { ...c, ...cambios.get(c.id) } : c,
        );
        guardarContactos(dueno, siguientes);
        return siguientes;
      });
    };

    const parar = sondearALaVista(() => void consultar(), INTERVALO_SIMULACION_MS, {
      intervaloMs: INTERVALO_OCULTO_MS,
      haceFalta: () =>
        permisoNotificaciones() === "granted" && hayQuienComparte(contactosRef.current, Date.now()),
      consultar: () => {
        void recargarReportesRef.current();
        void consultar();
      },
    });
    return () => {
      vigente = false;
      parar();
    };
  }, [dueno, hayVinculados, listo]);

  // Publicar mi posicion (ADR-046): un sobre cifrado por cada otorgamiento activo.
  // La vigencia se verifica en cada publicacion, con la lista que se lee del ref al llamar:
  // una revocacion corta desde la publicacion siguiente, sin closure viejo de por medio.
  const publicar = useCallback(
    async (destinatarios: readonly OtorgamientoCirculo[]) => {
      const { coordenada, precisionM, sinLecturaDesde, comprobar } = ubicacionRef.current;
      const ahora = Date.now();
      const deQuien = duenoRef.current;
      if (deQuien === null) return;
      if (sinLecturaDesde !== null) comprobar();
      // Con el GPS apagado, el ultimo punto saldria con la hora de ahora y la familia creeria que
      // sigue ahi (ADR-138).
      if (!coordenada || !puntoVigente(ubicacionRef.current, ahora)) return;

      const enviar = async (otorgamiento: OtorgamientoCirculo) => {
        try {
          const contenido: PosicionCompartida = {
            coordenada,
            precisionM,
            timestamp: ahora,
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
      };

      // Lo que pasó con cada envío se muestra, no se adivina.
      await Promise.all(
        destinatarios
          .filter(
            (o) => vigenciaDe(o, ahora) === "activo" && !cortadoEnOtraPestana(deQuien, o.vinculoId),
          )
          .map(async (o) => {
            const resultado = await enviar(o);
            // Entro otra cuenta: este permiso no es suyo, y que no este en su lista no es un corte.
            if (duenoRef.current !== deQuien) return;
            // Cada uno se anota al terminar: uno colgado no esconde lo que paso con los demas.
            setEnvios((previos) => anotarEnvio(previos, o.vinculoId, { resultado, en: ahora }));
            // Si se corto mientras este envio iba en camino, pudo llegar despues del corte: se repite.
            const sigueVigente =
              !cortadoEnOtraPestana(deQuien, o.vinculoId) &&
              otorgamientosRef.current.some(
                (x) => x.vinculoId === o.vinculoId && x.revocadoEn === null,
              );
            if (!sigueVigente) void pedirCorte(o, resultado === "fallo");
          }),
      );
    },
    [pedirCorte],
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
      Date.now(),
    );
    if (pendientes.length === 0) return;
    for (const o of pendientes) primerosEnvios.current.add(claveDePrimerEnvio(o));
    void publicar(pendientes);
  }, [dueno, hayPosicion, listo, otorgamientos, publicar]);

  // Este latido NO se pausa con la app oculta: quien comparte sigue contando con que lo vean.
  useEffect(() => {
    if (!listo || dueno === null || !hayOtorgamientosActivos) return;
    const id = window.setInterval(
      () => void publicar(otorgamientosRef.current),
      INTERVALO_SIMULACION_MS,
    );
    return () => window.clearInterval(id);
  }, [dueno, hayOtorgamientosActivos, listo, publicar]);

  // Evaluacion de cercania: corre con cada latido y con cada reporte nuevo.
  useEffect(() => {
    // Sin contactos guardados no hay de quien avisar, aunque esta ventana aun no se haya enterado.
    if (!listo || dueno === null || contactos.length === 0 || contactosBorrados(dueno)) {
      return;
    }

    const nuevos = evaluarAvisos(contactos, reportes, Date.now(), avisados.current);
    if (nuevos.length === 0) return;

    for (const aviso of nuevos) avisados.current.add(aviso.clave);
    guardarAvisados(dueno, avisados.current);
    setAvisos((previos) => [...nuevos, ...previos].slice(0, 20));

    // Por service worker en el celular, directo donde sirve; si no se puede mostrar, el aviso
    // sigue en el panel del circulo (ADR-112).
    for (const aviso of nuevos) {
      const categoria = obtenerCategoria(aviso.categoria);
      void mostrarNotificacion(`Reporte cerca de ${aviso.contactoNombre}`, {
        body: `${categoria.nombre} a ${aviso.distanciaM} m · ${aviso.zonaNombre}`,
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
      // El punto base se dispersa de forma determinista para que dos contactos
      // nuevos no queden exactamente encima uno del otro en el mapa.
      const semilla = semillaDeTexto(id);
      registrarBase(id, {
        lat: CENTRO_LIMA.lat + (semilla - 0.5) * 0.08,
        lng: CENTRO_LIMA.lng + (semilla - 0.5) * 0.06,
      });

      const nuevo: ContactoCirculo = {
        id,
        nombre: datos.nombre.trim(),
        telefono: datos.telefono.trim(),
        relacion: datos.relacion.trim() || "Contacto",
        alias: "sin vincular",
        // Compartir es decision del contacto, no tuya: nace como invitacion pendiente.
        compartiendo: false,
        coordenada: null,
        actualizadoEn: 0,
        radioAvisoM: datos.radioAvisoM || RADIO_AVISO_POR_DEFECTO_M,
      };

      persistir([...contactos, nuevo]);
    },
    [contactos, persistir, registrarBase],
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
      const ahora = Date.now();
      persistir(
        contactos.map((c) => {
          if (c.id !== id) return c;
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

  const reiniciarCirculo = useCallback(() => {
    if (dueno === null) return;
    const ahora = Date.now();
    // Vaciar tambien deja de compartir: sin el corte, el ultimo punto seguiria viendose.
    const activos = otorgamientosRef.current.filter((o) => vigenciaDe(o, ahora) === "activo");
    otorgamientosRef.current = [];
    for (const o of activos) void pedirCorte(o, envioPerdido(o));
    limpiarCirculo(dueno);
    avisados.current = new Set();
    bases.current = new Map(BASES_DEMO.map(({ id, base }) => [id, base]));
    setAvisos([]);
    setOtorgamientos([]);
    // Sin datos de demo (ADR-040), reiniciar es simplemente vaciar el circulo.
    persistir(CONFIG.datosDemo ? contactosSembrados(ahora) : []);
  }, [dueno, envioPerdido, pedirCorte, persistir]);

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
      guardarOtorgamientos(dueno, siguientes);
    },
    [dueno],
  );

  const quitarPermisosSinCuenta = useCallback(() => {
    olvidarPermisosSinCuenta();
    setPermisosSinCuenta(false);
  }, []);

  const crearInvitacion = useCallback<EstadoCirculo["crearInvitacion"]>(
    async (datos) => {
      const invitacion: InvitacionCirculo = {
        v: 2,
        id: generarVinculoId(),
        k: await generarClave(),
        alias: identidad?.seudonimo ?? "vecino",
        expiraEn: plazoDeInvitacion(Date.now()),
      };

      // Quien observa registra el plazo: sin eso el canal no admite la primera escritura.
      const canal = await registrarInvitacion(invitacion.id, invitacion.expiraEn);
      if (canal === "fallo" || canal === "sin_vinculo") return { canal: "fallo" };
      // Mientras respondia entro otra cuenta: el contacto no es suyo.
      if (dueno === null || duenoRef.current !== dueno) return { canal: "fallo" };

      const contacto: ContactoCirculo = {
        id: `v-${invitacion.id}`,
        nombre: datos.nombre.trim() || "Sin nombre",
        telefono: datos.telefono.trim(),
        relacion: datos.relacion.trim() || "Contacto",
        alias: "esperando aceptación",
        compartiendo: false,
        coordenada: null,
        actualizadoEn: 0,
        radioAvisoM: datos.radioAvisoM || RADIO_AVISO_POR_DEFECTO_M,
        origen: "vinculo",
        vinculoId: invitacion.id,
        clave: invitacion.k,
        invitacionExpiraEn: invitacion.expiraEn,
      };
      // Del ref: mientras respondia el canal, otra ventana pudo borrar la lista.
      persistir([...contactosRef.current, contacto]);

      return {
        canal,
        enlace: enlaceDeInvitacion(window.location.origin, invitacion),
        vinculoId: invitacion.id,
      };
    },
    [dueno, identidad, persistir],
  );

  const aceptarInvitacion = useCallback<EstadoCirculo["aceptarInvitacion"]>(
    (invitacion, duracionId) => {
      const duracion = duracionPorId(duracionId);
      const ahora = Date.now();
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
      persistirOtorgamientos([
        nuevo,
        ...otorgamientos.filter((o) => o.vinculoId !== invitacion.id),
      ]);
      return "ok";
    },
    [otorgamientos, persistirOtorgamientos],
  );

  const revocarOtorgamiento = useCallback<EstadoCirculo["revocarOtorgamiento"]>(
    (vinculoId) => {
      const ahora = Date.now();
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
    const ahora = Date.now();
    const activos = otorgamientosRef.current.filter((o) => vigenciaDe(o, ahora) === "activo");
    if (activos.length === 0) return;
    const siguientes = otorgamientosRef.current.map((o) =>
      activos.includes(o) ? { ...o, revocadoEn: ahora } : o,
    );
    // El ref también: un latido en curso lo lee antes de que React vuelva a pintar.
    otorgamientosRef.current = siguientes;
    persistirOtorgamientos(siguientes);
    await Promise.all(activos.map((o) => revocarSobre(o.vinculoId, o.clave)));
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
      envios,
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
      aceptarInvitacion,
      revocarOtorgamiento,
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
      descartarAviso,
      eliminarContacto,
      envios,
      habilitado,
      listo,
      otorgamientos,
      permiso,
      permisosSinCuenta,
      quitarPermisosSinCuenta,
      reiniciarCirculo,
      revocarOtorgamiento,
      revocarTodo,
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
