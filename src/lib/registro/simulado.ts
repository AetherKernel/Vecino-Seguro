import {
  POLITICA_RECOMPENSA,
  evaluarCorroboracion,
  evaluarReporte,
  recompensaTrasCorroborar,
  type ReporteEvaluable,
} from "../antisybil";
import { LIMITES_API } from "../api/contrato";
import { distanciaMetros, truncarCoordenada, zonaIdDe } from "../geo";
import { calcularContentHash } from "../hash";
import type { Reporte } from "../tipos";
import { nombreDeZona } from "../zonas";
import { fallo, type AdaptadorRegistro, type SolicitudRegistro } from "./adaptador";
import { CABEZA_INICIAL, cabezaDe, sellarEntrada } from "./cadena-local";
import type { AlmacenLocal, EstadoLocal, ReporteLocal } from "./local";

/**
 * Implementacion `simulado`: todo queda en este dispositivo.
 *
 * Aplica las mismas reglas que el servidor (anti-Sybil, distancia para confirmar,
 * borrado del autor) con las mismas funciones puras de `src/lib`, y entrega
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
    estado = { reportes: depurados, cabeza: guardado.cabeza };
    if (depurados.length !== guardado.reportes.length) almacen.guardar(estado);
    return estado;
  }

  function guardar(reportes: ReporteLocal[], cabeza = estado?.cabeza ?? CABEZA_INICIAL) {
    estado = { reportes, cabeza };
    almacen.guardar(estado);
  }

  /** Lo que la pantalla ve: sin direcciones, con `esMio` y `corroboradoPorMi` ya resueltos. */
  const vistaDe = (r: ReporteLocal, direccion: string | null): Reporte => {
    const { autorDireccion, corroboradores, ...publico } = r;
    return {
      ...publico,
      corroboraciones: corroboradores.length,
      esMio: direccion !== null && mismaDireccion(autorDireccion, direccion),
      corroboradoPorMi: direccion !== null && corroboradores.some((d) => mismaDireccion(d, direccion)),
    };
  };

  return {
    id: "simulado",
    simulado: true,
    explicacion:
      "Tus reportes se guardan solo en este telefono. Aun no se comparten con otros vecinos.",
    ofreceDerechosArco: false,

    async listarReportes(identidad) {
      const { reportes } = await cargar();
      const direccion = identidad?.direccion ?? null;
      return {
        ok: true,
        reportes: [...reportes]
          .sort((a, b) => b.creadoEn - a.creadoEn)
          .map((r) => vistaDe(r, direccion)),
      };
    },

    async publicarReporte(solicitud: SolicitudRegistro, identidad) {
      const actual = await cargar();
      const t = ahora();

      const descripcion = solicitud.descripcion.trim();
      if (descripcion.length === 0 || descripcion.length > LIMITES_API.descripcionMax) {
        return fallo(
          "entrada_invalida",
          `Cuentanos que paso en menos de ${LIMITES_API.descripcionMax} caracteres.`,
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
        recompensa: evaluacion.recompensa,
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
        if (t - previo.creadoEn > POLITICA_RECOMPENSA.ventanaCorroboracionMs) return previo;
        if (distanciaMetros(previo.coordenada, coordenada) > POLITICA_RECOMPENSA.radioCorroboracionM) {
          return previo;
        }
        if (previo.corroboradores.some((d) => mismaDireccion(d, identidad.direccion))) return previo;
        corroboro.push(previo.id);
        const corroboradores = [...previo.corroboradores, identidad.direccion.toLowerCase()];
        return { ...previo, corroboradores, recompensa: recompensaTrasCorroborar(corroboradores.length) };
      });

      guardar([nuevo, ...previos], cabezaDe(registro));
      return { ok: true, reporte: vistaDe(nuevo, identidad.direccion), corroboro };
    },

    async corroborar(idReporte, ubicacion, identidad) {
      const actual = await cargar();
      const reporte = actual.reportes.find((r) => r.id === idReporte);
      if (!reporte) return fallo("no_encontrado", "Ese reporte ya no esta disponible.");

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
      const actualizado: ReporteLocal = {
        ...reporte,
        corroboradores,
        recompensa: recompensaTrasCorroborar(corroboradores.length),
      };
      guardar(
        actual.reportes.map((r) => (r.id === idReporte ? actualizado : r)),
        cabezaDe(registro),
      );
      return { ok: true, reporte: vistaDe(actualizado, identidad.direccion) };
    },

    async borrarReporte(idReporte, identidad) {
      const actual = await cargar();
      const reporte = actual.reportes.find((r) => r.id === idReporte);
      if (!reporte) return fallo("no_encontrado", "Ese reporte ya no esta disponible.");
      if (!mismaDireccion(reporte.autorDireccion, identidad.direccion)) {
        return fallo("prohibido", "Solo quien publico un reporte puede borrarlo.");
      }

      const registro = await sellarEntrada(actual.cabeza, "supresion", reporte.contentHash, ahora());
      guardar(
        actual.reportes.filter((r) => r.id !== idReporte),
        cabezaDe(registro),
      );
      return { ok: true };
    },

    async misDatos() {
      return fallo(
        "no_disponible",
        "Tus reportes viven solo en este telefono: puedes borrarlos uno por uno desde su detalle.",
      );
    },

    async borrarMisDatos() {
      return fallo(
        "no_disponible",
        "Tus reportes viven solo en este telefono: puedes borrarlos uno por uno desde su detalle.",
      );
    },

    async reiniciarDemo() {
      almacen.limpiar();
      estado = null;
      await cargar();
    },
  };
}
