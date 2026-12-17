import pg from "pg";
import type { EntradaRegistro, TipoEntradaRegistro } from "../../../src/lib/api/contrato";
import { aMicrogrados, desdeMicrogrados } from "../../../src/lib/geo";
import type { IdCategoria } from "../../../src/lib/tipos";
import type {
  DatosDeAutor,
  FilaReporte,
  NuevoReporte,
  Repositorio,
  ResultadoCorroboracionGuardada,
  ResultadoCuota,
  EstadoBuzon,
  ResultadoEscrituraBuzon,
} from "../puertos";
import {
  calcularCompromiso,
  compromisoDeSupresion,
  construirEntrada,
  contenidoCorroboracion,
  generarSal,
} from "./registro";

/**
 * Implementacion del puerto `Repositorio` con Postgres 16 (SQL estandar: corre igual en Neon y en
 * Cloud SQL). No decide reglas de negocio (anti-Sybil, distancias): eso lo aplica la capa HTTP.
 *
 * ## Escrituras del registro
 * Cada escritura (insertar reporte, corroborar, borrar) corre en UNA transaccion que empieza tomando
 * un candado de transaccion (`pg_advisory_xact_lock`). Asi las instancias de Cloud Run que comparten la
 * base anexan una a la vez: la secuencia no tiene huecos ni bifurcaciones. Todas las escrituras toman
 * el candado PRIMERO, en el mismo orden, por lo que no hay interbloqueos con las filas de `reportes`.
 * El costo es que las escrituras se serializan; para el volumen de la Fase 1 sobra.
 * (El candado es de transaccion, asi que tambien funciona detras de pgbouncer en modo transaccion.)
 */

/** Clave del candado del registro. Distinta de la de migraciones (migraciones.ts). */
const CANDADO_REGISTRO = 7_405_190_002;

/** Cada cuanto, como maximo, esta instancia purga cuotas y sobres vencidos. */
const INTERVALO_LIMPIEZA_MS = 60_000;

/** Una fila del buzon (invitacion, reclamo, revocacion) se conserva 30 dias desde su ultima actividad (ADR-107). */
export const RETENCION_BUZON_MS = 30 * 24 * 60 * 60 * 1000;

export interface OpcionesPostgres {
  urlConexion: string;
  /** Conexiones maximas del pool. Con Cloud Run: concurrencia por instancia, no mas. Por defecto 10. */
  maxConexiones?: number;
}

interface Consultable {
  query<R extends pg.QueryResultRow>(texto: string, valores?: unknown[]): Promise<pg.QueryResult<R>>;
}

interface FilaSqlReporte {
  id: string;
  categoria: string;
  descripcion: string;
  lat_micro: number;
  lng_micro: number;
  zona_id: string;
  zona_nombre: string;
  creado_en: string;
  autor_direccion: string;
  autor_seudonimo: string;
  content_hash: string;
  evidencia_cid: string | null;
  evidencia_bytes: string | null;
  secuencia: string;
  hash_anterior: string;
  hash_entrada: string;
  registrado_en: string;
  corroboradores: string[];
}

interface FilaSqlRegistro {
  secuencia: string;
  tipo: string;
  compromiso: string;
  hash_anterior: string;
  hash_entrada: string;
  registrado_en: string;
}

const COLUMNAS_REPORTE = `
  r.id, r.categoria, r.descripcion, r.lat_micro, r.lng_micro, r.zona_id, r.zona_nombre, r.creado_en,
  r.autor_direccion, r.autor_seudonimo, r.content_hash, r.evidencia_cid, r.evidencia_bytes, r.secuencia,
  h.hash_anterior, h.hash_entrada, h.registrado_en,
  ARRAY(SELECT c.corroborador FROM corroboraciones c WHERE c.reporte_id = r.id ORDER BY c.secuencia) AS corroboradores
`;
const DESDE_REPORTES = "FROM reportes r JOIN registro_hashes h ON h.secuencia = r.secuencia";

function aFilaReporte(fila: FilaSqlReporte): FilaReporte {
  return {
    id: fila.id,
    categoria: fila.categoria as IdCategoria,
    descripcion: fila.descripcion,
    coordenada: { lat: desdeMicrogrados(fila.lat_micro), lng: desdeMicrogrados(fila.lng_micro) },
    zonaId: fila.zona_id,
    zonaNombre: fila.zona_nombre,
    creadoEn: Number(fila.creado_en),
    autorDireccion: fila.autor_direccion,
    autorSeudonimo: fila.autor_seudonimo,
    contentHash: fila.content_hash,
    evidenciaCid: fila.evidencia_cid,
    evidenciaBytes: fila.evidencia_bytes === null ? null : Number(fila.evidencia_bytes),
    corroboradores: fila.corroboradores,
    registro: {
      secuencia: Number(fila.secuencia),
      hashEntrada: fila.hash_entrada,
      hashAnterior: fila.hash_anterior,
      registradoEn: Number(fila.registrado_en),
      simulado: false,
    },
  };
}

function aEntradaRegistro(fila: FilaSqlRegistro): EntradaRegistro {
  return {
    secuencia: Number(fila.secuencia),
    tipo: fila.tipo as TipoEntradaRegistro,
    compromiso: fila.compromiso,
    hashAnterior: fila.hash_anterior,
    hashEntrada: fila.hash_entrada,
    registradoEn: Number(fila.registrado_en),
  };
}

async function leerReporte(db: Consultable, id: string): Promise<FilaReporte | null> {
  const { rows } = await db.query<FilaSqlReporte>(
    `SELECT ${COLUMNAS_REPORTE} ${DESDE_REPORTES} WHERE r.id = $1`,
    [id],
  );
  const fila = rows[0];
  return fila ? aFilaReporte(fila) : null;
}

/** Anexa una entrada al registro. Exige tener ya el candado de la transaccion. */
async function anexar(
  db: Consultable,
  tipo: TipoEntradaRegistro,
  compromiso: string,
  registradoEn: number,
): Promise<EntradaRegistro> {
  const { rows } = await db.query<{ secuencia: string; hash_entrada: string }>(
    "SELECT secuencia, hash_entrada FROM registro_hashes ORDER BY secuencia DESC LIMIT 1",
  );
  const ultima = rows[0];
  const entrada = construirEntrada(
    ultima ? { secuencia: Number(ultima.secuencia), hashEntrada: ultima.hash_entrada } : null,
    tipo,
    compromiso,
    registradoEn,
  );
  await db.query(
    `INSERT INTO registro_hashes (secuencia, tipo, compromiso, hash_anterior, hash_entrada, registrado_en)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [entrada.secuencia, entrada.tipo, entrada.compromiso, entrada.hashAnterior, entrada.hashEntrada, entrada.registradoEn],
  );
  return entrada;
}

function enteroNoNegativo(valor: number): number {
  return Number.isFinite(valor) ? Math.max(0, Math.floor(valor)) : 0;
}

export function crearRepositorioPostgres(opciones: OpcionesPostgres): Repositorio {
  const pool = new pg.Pool({
    connectionString: opciones.urlConexion,
    max: opciones.maxConexiones ?? 10,
  });
  // Un error de un cliente ocioso (corte de red, reinicio de la base) no debe tumbar el proceso.
  pool.on("error", (error) => {
    console.error("[postgres] error en una conexion ociosa:", error.message);
  });

  /** Ejecuta `trabajo` en una transaccion; `alInicio` (opcional) corre justo tras el BEGIN. */
  async function transaccion<T>(
    trabajo: (db: pg.PoolClient) => Promise<T>,
    alInicio?: (db: pg.PoolClient) => Promise<void>,
  ): Promise<T> {
    const cliente = await pool.connect();
    try {
      await cliente.query("BEGIN");
      if (alInicio) await alInicio(cliente);
      const resultado = await trabajo(cliente);
      await cliente.query("COMMIT");
      return resultado;
    } catch (error) {
      await cliente.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      cliente.release();
    }
  }

  /** Transaccion que empieza tomando el candado del registro (ver el comentario del modulo). */
  function transaccionConRegistro<T>(trabajo: (db: pg.PoolClient) => Promise<T>): Promise<T> {
    return transaccion(trabajo, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock($1::bigint)", [CANDADO_REGISTRO]);
    });
  }

  let ultimaLimpieza = Number.NEGATIVE_INFINITY;

  /**
   * Mantenimiento, como mucho una vez por minuto por instancia: cuotas vencidas, sobres del circulo que ya
   * caducaron (se borra su contenido, no su reclamo ni su revocacion) y buzones con 30 dias sin actividad.
   */
  async function limpiarSiToca(ahora: number): Promise<void> {
    if (Math.abs(ahora - ultimaLimpieza) < INTERVALO_LIMPIEZA_MS) return;
    ultimaLimpieza = ahora;
    try {
      await pool.query("DELETE FROM limites_tasa WHERE expira_en <= $1", [ahora]);
      await pool.query(
        `UPDATE buzon_circulo SET iv = NULL, datos = NULL, publicado_en = NULL, sobre_expira_en = NULL
         WHERE sobre_expira_en <= $1`,
        [ahora],
      );
      await pool.query("DELETE FROM buzon_circulo WHERE ultima_actividad <= $1", [ahora - RETENCION_BUZON_MS]);
    } catch (error) {
      // La limpieza es de mantenimiento: si falla, la operacion del vecino no debe fallar con ella.
      console.error("[postgres] no se pudo limpiar lo vencido:", error instanceof Error ? error.message : error);
    }
  }

  return {
    /* --- Reportes ------------------------------------------------------------------ */

    async listarReportes({ desde, limite }) {
      const { rows } = await pool.query<FilaSqlReporte>(
        `SELECT ${COLUMNAS_REPORTE} ${DESDE_REPORTES}
         WHERE r.creado_en >= $1 ORDER BY r.creado_en DESC, r.id LIMIT $2`,
        [desde, enteroNoNegativo(limite)],
      );
      return rows.map(aFilaReporte);
    },

    obtenerReporte(id) {
      return leerReporte(pool, id);
    },

    async reportesDesde(desde) {
      const { rows } = await pool.query<FilaSqlReporte>(
        `SELECT ${COLUMNAS_REPORTE} ${DESDE_REPORTES}
         WHERE r.creado_en >= $1 ORDER BY r.creado_en, r.id`,
        [desde],
      );
      return rows.map(aFilaReporte);
    },

    async insertarReporte(nuevo: NuevoReporte, ahora) {
      return transaccionConRegistro(async (db) => {
        const sal = generarSal();
        const compromiso = calcularCompromiso(sal, nuevo.contentHash);
        const entrada = await anexar(db, "reporte", compromiso, ahora);
        await db.query(
          `INSERT INTO reportes (id, categoria, descripcion, lat_micro, lng_micro, zona_id, zona_nombre, creado_en,
                                 autor_direccion, autor_seudonimo, content_hash, evidencia_cid, evidencia_bytes,
                                 sal, secuencia)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [
            nuevo.id,
            nuevo.categoria,
            nuevo.descripcion,
            aMicrogrados(nuevo.coordenada.lat),
            aMicrogrados(nuevo.coordenada.lng),
            nuevo.zonaId,
            nuevo.zonaNombre,
            nuevo.creadoEn,
            nuevo.autorDireccion,
            nuevo.autorSeudonimo,
            nuevo.contentHash,
            nuevo.evidenciaCid,
            nuevo.evidenciaBytes,
            sal,
            entrada.secuencia,
          ],
        );
        const reporte = await leerReporte(db, nuevo.id);
        if (!reporte) throw new Error("El reporte recien insertado no se pudo leer");
        return reporte;
      });
    },

    async agregarCorroboracion(reporteId, corroborador, ahora): Promise<ResultadoCorroboracionGuardada | null> {
      return transaccionConRegistro(async (db) => {
        const existente = await leerReporte(db, reporteId);
        if (!existente) return null;
        if (existente.corroboradores.includes(corroborador)) {
          return { insertada: false, reporte: existente };
        }

        const sal = generarSal();
        const compromiso = calcularCompromiso(
          sal,
          contenidoCorroboracion(existente.contentHash, corroborador, ahora),
        );
        const entrada = await anexar(db, "corroboracion", compromiso, ahora);
        await db.query(
          `INSERT INTO corroboraciones (reporte_id, corroborador, creado_en, sal, secuencia)
           VALUES ($1, $2, $3, $4, $5)`,
          [reporteId, corroborador, ahora, sal, entrada.secuencia],
        );
        const reporte = await leerReporte(db, reporteId);
        if (!reporte) throw new Error("El reporte corroborado desaparecio durante la transaccion");
        return { insertada: true, reporte };
      });
    },

    async borrarReporte(id, autorDireccion, ahora) {
      return transaccionConRegistro(async (db) => {
        // Borrar la fila arrastra sus corroboraciones (ON DELETE CASCADE) y, con ellas, todas las sales.
        const { rowCount } = await db.query("DELETE FROM reportes WHERE id = $1 AND autor_direccion = $2", [
          id,
          autorDireccion,
        ]);
        if (!rowCount) return false;
        await anexar(db, "supresion", compromisoDeSupresion(), ahora);
        return true;
      });
    },

    /* --- Derechos ARCO ------------------------------------------------------------- */

    async exportarDatosDeAutor(autorDireccion): Promise<DatosDeAutor> {
      const [reportes, corroboraciones] = await Promise.all([
        pool.query<FilaSqlReporte>(
          `SELECT ${COLUMNAS_REPORTE} ${DESDE_REPORTES} WHERE r.autor_direccion = $1 ORDER BY r.creado_en, r.id`,
          [autorDireccion],
        ),
        pool.query<{ reporte_id: string; creado_en: string }>(
          "SELECT reporte_id, creado_en FROM corroboraciones WHERE corroborador = $1 ORDER BY creado_en, reporte_id",
          [autorDireccion],
        ),
      ]);
      return {
        reportes: reportes.rows.map(aFilaReporte),
        corroboraciones: corroboraciones.rows.map((fila) => ({
          reporteId: fila.reporte_id,
          creadoEn: Number(fila.creado_en),
        })),
      };
    },

    async borrarDatosDeAutor(autorDireccion, ahora) {
      return transaccionConRegistro(async (db) => {
        // Primero lo que esa persona corroboro en reportes ajenos (y en los suyos), despues sus reportes.
        const corroboraciones = await db.query("DELETE FROM corroboraciones WHERE corroborador = $1", [
          autorDireccion,
        ]);
        const reportes = await db.query("DELETE FROM reportes WHERE autor_direccion = $1", [autorDireccion]);
        const resultado = { reportes: reportes.rowCount ?? 0, corroboraciones: corroboraciones.rowCount ?? 0 };
        // Una sola constancia por solicitud: no revela cuantos hechos eran ni que estaban relacionados.
        if (resultado.reportes + resultado.corroboraciones > 0) {
          await anexar(db, "supresion", compromisoDeSupresion(), ahora);
        }
        return resultado;
      });
    },

    /* --- Registro ------------------------------------------------------------------ */

    async listarRegistro({ desde, limite }) {
      const { rows } = await pool.query<FilaSqlRegistro>(
        `SELECT secuencia, tipo, compromiso, hash_anterior, hash_entrada, registrado_en
         FROM registro_hashes WHERE secuencia >= $1 ORDER BY secuencia LIMIT $2`,
        [enteroNoNegativo(desde), enteroNoNegativo(limite)],
      );
      return rows.map(aEntradaRegistro);
    },

    async cabezaRegistro() {
      const { rows } = await pool.query<{ cabeza: string }>(
        "SELECT COALESCE(MAX(secuencia), 0) AS cabeza FROM registro_hashes",
      );
      return Number(rows[0]?.cabeza ?? 0);
    },

    /* --- Cuotas -------------------------------------------------------------------- */

    /**
     * Ventana fija por clave: la primera peticion abre una ventana de `ventanaMs` y se permiten hasta `maximo`
     * dentro de ella. Un solo INSERT ... ON CONFLICT DO UPDATE: Postgres bloquea la fila, asi que es atomico
     * entre todas las instancias. Los intentos denegados tambien cuentan (con tope en maximo + 1).
     */
    async consumirCuota(clave, ventanaMs, maximo, ahora): Promise<ResultadoCuota> {
      await limpiarSiToca(ahora);
      const { rows } = await pool.query<{ conteo: number; expira_en: string }>(
        `INSERT INTO limites_tasa AS l (clave, ventana_inicio, expira_en, conteo)
         VALUES ($1, $2::bigint, $2::bigint + $3::bigint, 1)
         ON CONFLICT (clave) DO UPDATE SET
           ventana_inicio = CASE WHEN l.expira_en <= $2::bigint THEN $2::bigint ELSE l.ventana_inicio END,
           expira_en      = CASE WHEN l.expira_en <= $2::bigint THEN $2::bigint + $3::bigint ELSE l.expira_en END,
           conteo         = CASE WHEN l.expira_en <= $2::bigint THEN 1 ELSE LEAST(l.conteo + 1, $4::integer + 1) END
         RETURNING l.conteo, l.expira_en`,
        [clave, ahora, ventanaMs, maximo],
      );
      const fila = rows[0];
      if (!fila) throw new Error("consumirCuota no devolvio fila");
      const permitido = fila.conteo <= maximo;
      return { permitido, reintentarEn: permitido ? null : Number(fila.expira_en) };
    },

    /* --- Buzon del circulo --------------------------------------------------------- */

    async registrarInvitacion(vinculoId, expiraEn, ahora) {
      await limpiarSiToca(ahora);
      // Una fila inactiva mas de 30 dias ya no existe para nadie, aunque la limpieza periodica aun no pase.
      await pool.query("DELETE FROM buzon_circulo WHERE vinculo_id = $1 AND ultima_actividad <= $2", [
        vinculoId,
        ahora - RETENCION_BUZON_MS,
      ]);
      const { rowCount } = await pool.query(
        `INSERT INTO buzon_circulo (vinculo_id, invitacion_expira_en, ultima_actividad)
         VALUES ($1, $2, $3) ON CONFLICT (vinculo_id) DO NOTHING`,
        [vinculoId, expiraEn, ahora],
      );
      return rowCount === 1;
    },

    async leerSobre(vinculoId, ahora): Promise<EstadoBuzon> {
      const { rows } = await pool.query<{
        revocado: boolean;
        iv: string | null;
        datos: string | null;
        publicado_en: string | null;
        sobre_expira_vigente: string | null;
      }>(
        `SELECT revocado, iv, datos, publicado_en,
                CASE WHEN sobre_expira_en > $2 THEN sobre_expira_en END AS sobre_expira_vigente
         FROM buzon_circulo WHERE vinculo_id = $1 AND ultima_actividad > $3`,
        [vinculoId, ahora, ahora - RETENCION_BUZON_MS],
      );
      const fila = rows[0];
      if (!fila) return { sobre: null, revocado: false };
      // Un sobre vencido sale como null; la marca de revocado sobrevive a su caducidad.
      const vigente = fila.iv !== null && fila.datos !== null && fila.publicado_en !== null && fila.sobre_expira_vigente !== null;
      return {
        revocado: fila.revocado,
        sobre: vigente
          ? {
              iv: fila.iv as string,
              datos: fila.datos as string,
              publicadoEn: Number(fila.publicado_en),
              expiraEn: Number(fila.sobre_expira_vigente),
            }
          : null,
      };
    },

    /**
     * Escribe el sobre. El `SELECT ... FOR UPDATE` bloquea la fila: si dos escrituras llegan a la vez con tokens
     * distintos para un buzon sin reclamar, la segunda espera, ve el hash de la primera y recibe "token_invalido".
     */
    async guardarSobre(vinculoId, sobre, tokenEscrituraHash, ahora): Promise<ResultadoEscrituraBuzon> {
      await limpiarSiToca(ahora);
      return transaccion(async (db) => {
        const { rows } = await db.query<{ token_hash: string | null; invitacion_expira_en: string; revocado: boolean }>(
          `SELECT token_hash, invitacion_expira_en, revocado FROM buzon_circulo
           WHERE vinculo_id = $1 AND ultima_actividad > $2 FOR UPDATE`,
          [vinculoId, ahora - RETENCION_BUZON_MS],
        );
        const fila = rows[0];
        if (!fila) return "sin_invitacion";
        if (fila.revocado) return "revocado";
        if (fila.token_hash === null) {
          if (Number(fila.invitacion_expira_en) <= ahora) return "invitacion_vencida";
        } else if (fila.token_hash !== tokenEscrituraHash) {
          return "token_invalido";
        }
        await db.query(
          `UPDATE buzon_circulo SET token_hash = $2, iv = $3, datos = $4, publicado_en = $5, sobre_expira_en = $6,
                                    ultima_actividad = $7
           WHERE vinculo_id = $1`,
          [vinculoId, tokenEscrituraHash, sobre.iv, sobre.datos, sobre.publicadoEn, sobre.expiraEn, ahora],
        );
        return "ok";
      });
    },

    /** Borra el sobre y deja `revocado = true`. Idempotente con el mismo token; un buzon sin reclamar no tiene que revocar. */
    async revocarBuzon(vinculoId, tokenEscrituraHash, ahora) {
      await limpiarSiToca(ahora);
      return transaccion(async (db): Promise<"ok" | "token_invalido" | "no_existe"> => {
        const { rows } = await db.query<{ token_hash: string | null }>(
          "SELECT token_hash FROM buzon_circulo WHERE vinculo_id = $1 AND ultima_actividad > $2 FOR UPDATE",
          [vinculoId, ahora - RETENCION_BUZON_MS],
        );
        const fila = rows[0];
        if (!fila || fila.token_hash === null) return "no_existe";
        if (fila.token_hash !== tokenEscrituraHash) return "token_invalido";
        await db.query(
          `UPDATE buzon_circulo SET revocado = true, iv = NULL, datos = NULL, publicado_en = NULL, sobre_expira_en = NULL,
                                    ultima_actividad = $2
           WHERE vinculo_id = $1`,
          [vinculoId, ahora],
        );
        return "ok";
      });
    },

    /* --- Operacion ----------------------------------------------------------------- */

    async salud() {
      try {
        await pool.query("SELECT 1");
        return true;
      } catch {
        return false;
      }
    },

    async cerrar() {
      await pool.end();
    },
  };
}
