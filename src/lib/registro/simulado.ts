import {
  LIMITES_ANTISYBIL,
  evaluarCorroboracion,
  evaluarReporte,
  type ReporteEvaluable,
} from "../antisybil";
import {
  LIMITES_API,
  MODERACION_API,
  MOTIVOS_DENUNCIA,
  VERSION_TERMINOS,
  type Consentimiento,
  type ReportePublico,
} from "../api/contrato";
import { distanciaMetros, truncarCoordenada, zonaIdDe } from "../geo";
import { calcularContentHash } from "../hash";
import { seudonimoDeDireccion } from "../identidad";
import type { Reporte } from "../tipos";
import { nombreDeZona } from "../zonas";
import { fallo, type AdaptadorRegistro, type SolicitudRegistro } from "./adaptador";
import { CABEZA_INICIAL, cabezaDe, sellarEntrada } from "./cadena-local";
import type { AlmacenLocal, EstadoLocal, ReporteLocal } from "./local";

/**
 * Implementacion `simulado`: todo queda en este dispositivo.
 *
 * Aplica las mismas reglas que el servidor (anti-Sybil, distancia para confirmar,
 * denuncias que ocultan, borrado del autor) con las mismas funciones puras de `src/lib`, y entrega
 * comprobantes con la forma real pero `simulado: true`, que la interfaz etiqueta.
 * Sirve para desarrollar y para la demo sin backend.
 */

export interface OpcionesAdaptadorSimulado {
  almacen: AlmacenLocal;
  ahora?: () => number;
  /**
   * Reportes de demostracion (ADR-040). Solo se piden si `permitirSemillas` y el
   * dispositivo todavia no guardo nada.
   */
  sembrar?: (ahora: number) => Promise<ReporteLocal[]>;
  permitirSemillas?: boolean;
}

const aEvaluable = (r: ReporteLocal): ReporteEvaluable => ({
  autorDireccion: r.autorDireccion,
  zonaId: r.zonaId,
  categoria: r.categoria,
  coordenada: r.coordenada,
  creadoEn: r.creadoEn,
});

const mismaDireccion = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Cabeza de la cadena a partir de lo sembrado: la entrada con la secuencia mas alta. */
function cabezaDeSemillas(reportes: readonly ReporteLocal[]) {
  const ultima = reportes.reduce<ReporteLocal | null>(
    (mejor, r) => (!mejor || r.registro.secuencia > mejor.registro.secuencia ? r : mejor),
    null,
  );
  return ultima ? cabezaDe(ultima.registro) : CABEZA_INICIAL;
}

const estaOculto = (denuncias: ReporteLocal["denuncias"]) =>
  (denuncias?.length ?? 0) >= MODERACION_API.umbralOcultar;

/** Misma forma que devuelve la API, para la exportacion de "mis datos". */
const comoPublico = (r: ReporteLocal): ReportePublico => ({
  id: r.id,
  categoria: r.categoria,
  descripcion: r.descripcion,
  coordenada: r.coordenada,
  zonaId: r.zonaId,
  zonaNombre: r.zonaNombre,
  creadoEn: r.creadoEn,
  autorSeudonimo: seudonimoDeDireccion(r.autorDireccion),
  contentHash: r.contentHash,
  evidenciaCid: r.evidencia?.cid ?? null,
  corroboraciones: r.corroboradores.length,
  oculto: estaOculto(r.denuncias),
  registro: r.registro,
  esMio: true,
  corroboradoPorMi: false,
});

export function crearAdaptadorSimulado(opciones: OpcionesAdaptadorSimulado): AdaptadorRegistro {
  const { almacen, sembrar, permitirSemillas = false } = opciones;
  const ahora = opciones.ahora ?? (() => Date.now());

  /**
   * Estado vigente. Se carga una vez por instancia y se escribe en cada cambio: asi no se
   * relee y reparsea localStorage en cada pantalla.
   */
  let estado: EstadoLocal | null = null;

  async function cargar(): Promise<EstadoLocal> {
    if (estado) return estado;

    const guardado = almacen.cargar();
    if (!guardado) {
      // Primer arranque: la red empieza vacia, o poblada si los datos de demo estan
      // encendidos (ADR-040).
      const semillas = permitirSemillas && sembrar ? await sembrar(ahora()) : [];
      estado = { reportes: semillas, cabeza: cabezaDeSemillas(semillas) };
      almacen.guardar(estado);
      return estado;
    }

    // Sin datos de demo, las semillas que un dispositivo persistio cuando venian
    // encendidas se purgan (ADR-054): solo sobrevive lo reportado por personas.
    const depurados = permitirSemillas
      ? guardado.reportes
      : guardado.reportes.filter((r) => !r.esSemilla);
    estado = {
      reportes: depurados,
      cabeza: guardado.cabeza,
      consentimientos: guardado.consentimientos ?? {},
    };
    if (depurados.length !== guardado.reportes.length) almacen.guardar(estado);
    return estado;
  }

  function guardar(
    reportes: ReporteLocal[],
    cabeza = estado?.cabeza ?? CABEZA_INICIAL,
    consentimientos = estado?.consentimientos ?? {},
  ) {
    estado = { reportes, cabeza, consentimientos };
    almacen.guardar(estado);
  }

  /** Lo que la pantalla ve: sin direcciones, con `esMio` y `corroboradoPorMi` ya resueltos. */
  const vistaDe = (r: ReporteLocal, direccion: string | null): Reporte => {
    const { autorDireccion, corroboradores, denuncias, ...publico } = r;
    return {
      ...publico,
      // El alias sale siempre de la direccion, aunque se guardara con otro formato.
      autorSeudonimo: seudonimoDeDireccion(autorDireccion),
      corroboraciones: corroboradores.length,
      oculto: estaOculto(denuncias),
      esMio: direccion !== null && mismaDireccion(autorDireccion, direccion),
      corroboradoPorMi: direccion !== null && corroboradores.some((d) => mismaDireccion(d, direccion)),
    };
  };

  return {
    id: "simulado",
    simulado: true,
    explicacion:
      "Tus reportes se guardan solo en este teléfono. Aún no se comparten con otros vecinos.",

    async listarReportes(identidad) {
      const { reportes } = await cargar();
      const direccion = identidad?.direccion ?? null;
      return {
        ok: true,
        // Como el listado publico: un aviso oculto solo lo ve su autor (ADR-108).
        reportes: reportes
          .filter(
            (r) =>
              !estaOculto(r.denuncias) ||
              (direccion !== null && mismaDireccion(r.autorDireccion, direccion)),
          )
          .sort((a, b) => b.creadoEn - a.creadoEn)
          .map((r) => vistaDe(r, direccion)),
      };
    },

    async publicarReporte(solicitud: SolicitudRegistro, identidad) {
      const actual = await cargar();
      const t = ahora();

      const descripcion = solicitud.descripcion.trim();
      // Vacia es valida: solo la categoria y la ubicacion son obligatorias (ADR-011).
      if (descripcion.length > LIMITES_API.descripcionMax) {
        return fallo(
          "entrada_invalida",
          `La descripción admite hasta ${LIMITES_API.descripcionMax} caracteres.`,
        );
      }

      const coordenada = truncarCoordenada(solicitud.coordenada);
      const zonaId = zonaIdDe(coordenada);

      const evaluacion = evaluarReporte({
        autorDireccion: identidad.direccion,
        zonaId,
        categoria: solicitud.categoria,
        coordenada,
        ahora: t,
        reportesPrevios: actual.reportes.map(aEvaluable),
      });
      if (!evaluacion.permitido) {
        return fallo(
          evaluacion.codigo === "ok" ? "entrada_invalida" : evaluacion.codigo,
          evaluacion.mensaje,
          evaluacion.proximoPermitidoEn,
        );
      }

      const contentHash = await calcularContentHash({
        cid: solicitud.evidencia?.cid ?? null,
        coordenada,
        categoria: solicitud.categoria,
        creadoEnSegundos: Math.floor(t / 1000),
        autor: identidad.direccion,
      });
      const registro = await sellarEntrada(actual.cabeza, "reporte", contentHash, t);

      const nuevo: ReporteLocal = {
        id: `${t.toString(36)}-${contentHash.slice(2, 10)}`,
        categoria: solicitud.categoria,
        descripcion,
        coordenada,
        zonaId,
        zonaNombre:
          solicitud.zonaNombreManual?.trim().slice(0, LIMITES_API.zonaNombreMax) ||
          nombreDeZona(coordenada),
        creadoEn: t,
        autorSeudonimo: identidad.seudonimo,
        autorDireccion: identidad.direccion,
        contentHash,
        evidencia: solicitud.evidencia
          ? {
              cid: solicitud.evidencia.cid,
              miniatura: solicitud.miniatura ?? null,
              bytes: solicitud.evidencia.bytes,
              simulado: true,
            }
          : null,
        registro,
        corroboradores: evaluacion.corroboraciones,
        escalamiento: null,
        esSemilla: false,
      };

      // El reporte nuevo tambien confirma a los que ya estaban: la senal va en los dos
      // sentidos (mismo hecho, cerca y a tiempo, de otra persona).
      const corroboro: string[] = [];
      const previos = actual.reportes.map((previo) => {
        if (mismaDireccion(previo.autorDireccion, identidad.direccion)) return previo;
        if (previo.categoria !== nuevo.categoria) return previo;
        if (t - previo.creadoEn > LIMITES_ANTISYBIL.ventanaCorroboracionMs) return previo;
        if (distanciaMetros(previo.coordenada, coordenada) > LIMITES_ANTISYBIL.radioCorroboracionM) {
          return previo;
        }
        if (previo.corroboradores.some((d) => mismaDireccion(d, identidad.direccion))) return previo;
        corroboro.push(previo.id);
        const corroboradores = [...previo.corroboradores, identidad.direccion.toLowerCase()];
        return { ...previo, corroboradores };
      });

      guardar([nuevo, ...previos], cabezaDe(registro));
      return { ok: true, reporte: vistaDe(nuevo, identidad.direccion), corroboro };
    },

    async corroborar(idReporte, ubicacion, identidad) {
      const actual = await cargar();
      const reporte = actual.reportes.find((r) => r.id === idReporte);
      if (!reporte) return fallo("no_encontrado", "Ese reporte ya no está disponible.");

      const veredicto = evaluarCorroboracion({
        corroborador: identidad.direccion,
        ubicacionCorroborador: ubicacion,
        reporte: {
          autorDireccion: reporte.autorDireccion,
          coordenada: reporte.coordenada,
          corroboraciones: reporte.corroboradores,
        },
      });
      if (!veredicto.permitido) {
        return fallo(
          veredicto.codigo === "ok" ? "entrada_invalida" : veredicto.codigo,
          veredicto.mensaje,
        );
      }

      const registro = await sellarEntrada(actual.cabeza, "corroboracion", reporte.contentHash, ahora());
      const corroboradores = [...reporte.corroboradores, identidad.direccion.toLowerCase()];
      const actualizado: ReporteLocal = { ...reporte, corroboradores };
      guardar(
        actual.reportes.map((r) => (r.id === idReporte ? actualizado : r)),
        cabezaDe(registro),
      );
      return { ok: true, reporte: vistaDe(actualizado, identidad.direccion) };
    },

    async borrarReporte(idReporte, identidad) {
      const actual = await cargar();
      const reporte = actual.reportes.find((r) => r.id === idReporte);
      if (!reporte) return fallo("no_encontrado", "Ese reporte ya no está disponible.");
      if (!mismaDireccion(reporte.autorDireccion, identidad.direccion)) {
        return fallo("prohibido", "Solo quien publicó un reporte puede borrarlo.");
      }

      const registro = await sellarEntrada(actual.cabeza, "supresion", reporte.contentHash, ahora());
      guardar(
        actual.reportes.filter((r) => r.id !== idReporte),
        cabezaDe(registro),
      );
      return { ok: true };
    },

    async denunciar(idReporte, solicitud, identidad) {
      const actual = await cargar();
      const reporte = actual.reportes.find((r) => r.id === idReporte);
      if (!reporte) return fallo("no_encontrado", "Ese reporte ya no está disponible.");

      const detalle = solicitud.detalle?.trim() || null;
      if (
        !MOTIVOS_DENUNCIA.includes(solicitud.motivo) ||
        (detalle?.length ?? 0) > MODERACION_API.detalleMax
      ) {
        return fallo(
          "entrada_invalida",
          `Elige un motivo y escribe como máximo ${MODERACION_API.detalleMax} caracteres.`,
        );
      }
      if (mismaDireccion(reporte.autorDireccion, identidad.direccion)) {
        return fallo("denuncia_repetida", "No puedes reportar tu propio aviso. Si quieres, bórralo.");
      }
      const denuncias = reporte.denuncias ?? [];
      if (denuncias.some((d) => mismaDireccion(d.direccion, identidad.direccion))) {
        return fallo("denuncia_repetida", "Ya reportaste este aviso.");
      }

      const siguientes = [
        ...denuncias,
        {
          direccion: identidad.direccion.toLowerCase(),
          motivo: solicitud.motivo,
          detalle,
          creadoEn: ahora(),
        },
      ];
      guardar(
        actual.reportes.map((r) => (r.id === idReporte ? { ...r, denuncias: siguientes } : r)),
      );
      return { ok: true, oculto: estaOculto(siguientes) };
    },

    async consentimiento(identidad) {
      const { consentimientos } = await cargar();
      return {
        ok: true,
        consentimiento: consentimientos?.[identidad.direccion.toLowerCase()] ?? null,
      };
    },

    async guardarConsentimiento(solicitud, identidad) {
      const actual = await cargar();
      if (solicitud.versionTerminos !== VERSION_TERMINOS) {
        return fallo("entrada_invalida", "Esa versión de los términos ya no es la vigente.");
      }

      const clave = identidad.direccion.toLowerCase();
      const previo = actual.consentimientos?.[clave];
      const consentimiento: Consentimiento = {
        versionTerminos: solicitud.versionTerminos,
        notificaciones: solicitud.notificaciones,
        correoNovedades: solicitud.correoNovedades,
        // La fecha es la de cuando se acepto ESA version, como en el servidor.
        aceptadoEn:
          previo?.versionTerminos === solicitud.versionTerminos ? previo.aceptadoEn : ahora(),
      };
      guardar(actual.reportes, actual.cabeza, {
        ...actual.consentimientos,
        [clave]: consentimiento,
      });
      return { ok: true, consentimiento };
    },

    async misDatos(identidad) {
      const { reportes, consentimientos } = await cargar();
      const mia = (direccion: string) => mismaDireccion(direccion, identidad.direccion);

      return {
        ok: true,
        datos: {
          ok: true,
          autorSeudonimo: identidad.seudonimo,
          reportes: reportes.filter((r) => mia(r.autorDireccion)).map(comoPublico),
          // El dispositivo no guarda cuando se confirmo cada uno: se informa la fecha del aviso.
          corroboraciones: reportes
            .filter((r) => r.corroboradores.some(mia))
            .map((r) => ({ reporteId: r.id, creadoEn: r.creadoEn })),
          denuncias: reportes.flatMap((r) =>
            (r.denuncias ?? [])
              .filter((d) => mia(d.direccion))
              .map(({ motivo, detalle, creadoEn }) => ({
                reporteId: r.id,
                motivo,
                detalle,
                creadoEn,
              })),
          ),
          consentimiento: consentimientos?.[identidad.direccion.toLowerCase()] ?? null,
        },
      };
    },

    async borrarMisDatos(identidad) {
      const actual = await cargar();
      const mia = (direccion: string) => mismaDireccion(direccion, identidad.direccion);

      let cabeza = actual.cabeza;
      let reportesBorrados = 0;
      let corroboracionesBorradas = 0;
      const quedan: ReporteLocal[] = [];

      for (const r of actual.reportes) {
        if (mia(r.autorDireccion)) {
          cabeza = cabezaDe(await sellarEntrada(cabeza, "supresion", r.contentHash, ahora()));
          reportesBorrados++;
          continue;
        }
        const corroboradores = r.corroboradores.filter((d) => !mia(d));
        corroboracionesBorradas += r.corroboradores.length - corroboradores.length;
        quedan.push({
          ...r,
          corroboradores,
          denuncias: r.denuncias?.filter((d) => !mia(d.direccion)),
        });
      }

      const consentimientos = { ...actual.consentimientos };
      delete consentimientos[identidad.direccion.toLowerCase()];
      guardar(quedan, cabeza, consentimientos);
      return { ok: true, reportesBorrados, corroboracionesBorradas };
    },

    olvidarMemoria() {
      estado = null;
    },

    async reiniciarDemo() {
      almacen.limpiar();
      estado = null;
      await cargar();
    },
  };
}
