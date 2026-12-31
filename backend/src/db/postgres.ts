import pg from "pg";
import type {
  Consentimiento,
  EntradaRegistro,
  MotivoDenuncia,
  TipoEntradaRegistro,
} from "../../../src/lib/api/contrato";
import { CATEGORIAS } from "../../../src/lib/categorias";
import { aMicrogrados, cajaAlrededor, desdeMicrogrados } from "../../../src/lib/geo";
import type { IdCategoria } from "../../../src/lib/tipos";
import { ReporteRepetido } from "../puertos";
import type {
  DatosDeAutor,
  FilaDeLista,
  FilaReporte,
  NuevoReporte,
  PoliticaAlGuardar,
  ReportePrevio,
  Repositorio,
  ResultadoCorroboracionGuardada,
  ResultadoCuota,
  ResultadoDenuncia,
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
  /** Conexiones maximas del pool. Por defecto 10. En produccion lo fija `POOL_CONTENEDOR`. */
  maxConexiones?: number;
  /** Tiempo maximo para obtener una conexion, en ms. Sin definir: sin limite, el valor de pg. */
  esperaConexionMs?: number;
  /** Tiempo que una conexion ociosa sigue abierta, en ms. Sin definir: el valor de pg. */
  ociosaMs?: number;
  /**
   * Tope de una consulta, incluida la espera de un candado, en ms. Se manda al abrir la conexion: solo para la
   * direccion directa, porque PgBouncer (Neon) la rechaza. Sin definir: sin limite.
   */
  esperaConsultaMs?: number;
  /** Recibe el pool recien creado; lo usan las funciones para cerrar lo ocioso al suspenderse (ADR-124). */
  alCrearPool?: (pool: pg.Pool) => void;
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
  oculto: boolean;
}

interface FilaSqlRegistro {
  secuencia: string;
  tipo: string;
  compromiso: string;
  hash_anterior: string;
  hash_entrada: string;
  registrado_en: string;
}

const COLUMNAS_DE_LISTA = `
  r.id, r.categoria, r.descripcion, r.lat_micro, r.lng_micro, r.zona_id, r.zona_nombre, r.creado_en,
  r.autor_direccion, r.autor_seudonimo, r.content_hash, r.evidencia_cid, r.evidencia_bytes, r.secuencia, r.oculto,
  h.registrado_en,
  ARRAY(SELECT c.corroborador FROM corroboraciones c WHERE c.reporte_id = r.id ORDER BY c.secuencia) AS corroboradores
`;
const COLUMNAS_REPORTE = `${COLUMNAS_DE_LISTA}, h.hash_anterior, h.hash_entrada`;
/** Los $2 mas nuevos de cada categoria $3 desde $1: lo que cabe en la lista (ADR-170). */
const EN_LA_LISTA = `
  SELECT m.* FROM unnest($3::text[]) AS k(categoria) CROSS JOIN LATERAL (
    SELECT id, creado_en, xmin::text AS marca FROM reportes
    WHERE creado_en >= $1 AND categoria = k.categoria ORDER BY creado_en DESC, id LIMIT $2
  ) m
`;
/** El grupo de un aviso de `EN_LA_LISTA`: lo mismo que `grupoDe` en lista.ts. */
const GRUPO = "left(md5(l.id), 2)";
const IDS_CATEGORIAS = CATEGORIAS.map((c) => c.id);
const DESDE_REPORTES = "FROM reportes r JOIN registro_hashes h ON h.secuencia = r.secuencia";

function aFilaReporte(fila: FilaSqlReporte): FilaReporte {
  const { registro, ...lista } = aFilaDeLista(fila);
  return {
    ...lista,
    registro: { ...registro, hashEntrada: fila.hash_entrada, hashAnterior: fila.hash_anterior },
  };
}

function aFilaDeLista(fila: Omit<FilaSqlReporte, "hash_anterior" | "hash_entrada">): FilaDeLista {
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
    oculto: fila.oculto,
    registro: {
      secuencia: Number(fila.secuencia),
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

/** Solo lo que mira la politica: se lee con el candado tomado, y ahi cada milisegundo lo esperan todos. */
async function leerPrevios(
  db: Consultable,
  { autorDireccion, coordenada }: NuevoReporte,
  { desde, radioM }: PoliticaAlGuardar,
): Promise<ReportePrevio[]> {
  const caja = radioM === undefined ? null : cajaAlrededor(coordenada, radioM);
  const { rows } = await db.query<
    Pick<FilaSqlReporte, "id" | "categoria" | "lat_micro" | "lng_micro" | "zona_id" | "creado_en" | "autor_direccion" | "oculto">
  >(
    `SELECT id, categoria, lat_micro, lng_micro, zona_id, creado_en, autor_direccion, oculto
     FROM reportes
     WHERE creado_en >= $1
       AND ($2::text IS NULL OR autor_direccion = $2 OR (lat_micro BETWEEN $3 AND $4 AND lng_micro BETWEEN $5 AND $6))
     ORDER BY creado_en, id`,
    caja
      ? [desde, autorDireccion, ...[caja.min.lat, caja.max.lat, caja.min.lng, caja.max.lng].map(aMicrogrados)]
      : [desde, null, 0, 0, 0, 0],
  );
  return rows.map((fila) => ({
    id: fila.id,
    categoria: fila.categoria as IdCategoria,
    coordenada: { lat: desdeMicrogrados(fila.lat_micro), lng: desdeMicrogrados(fila.lng_micro) },
    zonaId: fila.zona_id,
    creadoEn: Number(fila.creado_en),
    autorDireccion: fila.autor_direccion,
    oculto: fila.oculto,
  }));
}

/** La ultima entrada del registro, a la que se engancha la siguiente. Exige tener ya el candado de la transaccion. */
async function leerUltima(db: Consultable): Promise<Pick<EntradaRegistro, "secuencia" | "hashEntrada"> | null> {
  const { rows } = await db.query<{ secuencia: string; hash_entrada: string }>(
    "SELECT secuencia, hash_entrada FROM registro_hashes ORDER BY secuencia DESC LIMIT 1",
  );
  const ultima = rows[0];
  return ultima ? { secuencia: Number(ultima.secuencia), hashEntrada: ultima.hash_entrada } : null;
}

/** Anexa una entrada al registro. Exige tener ya el candado de la transaccion. */
async function anexar(
  db: Consultable,
  tipo: TipoEntradaRegistro,
  compromiso: string,
  registradoEn: number,
): Promise<EntradaRegistro> {
  const entrada = construirEntrada(await leerUltima(db), tipo, compromiso, registradoEn);
  await db.query(
    `INSERT INTO registro_hashes (secuencia, tipo, compromiso, hash_anterior, hash_entrada, registrado_en)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [entrada.secuencia, entrada.tipo, entrada.compromiso, entrada.hashAnterior, entrada.hashEntrada, entrada.registradoEn],
  );
  return entrada;
}

/**
 * Confirmaciones mutuas entre un reporte recien insertado y los que coinciden con el (ADR-163). Tres consultas, sean
 * dos vecinos o doscientos: una por confirmacion dejaba a los demas esperando el candado. Exige tener ya el candado.
 * Devuelve los reportes que el nuevo confirmo.
 */
async function confirmarEntreSi(
  db: Consultable,
  nuevo: NuevoReporte,
  coinciden: readonly string[],
  ahora: number,
): Promise<string[]> {
  if (coinciden.length === 0) return [];
  const { rows: previos } = await db.query<{ id: string; autor: string; content_hash: string; ya: boolean }>(
    `SELECT r.id, r.autor_direccion AS autor, r.content_hash,
            EXISTS (SELECT 1 FROM corroboraciones c WHERE c.reporte_id = r.id AND c.corroborador = $2) AS ya
     FROM unnest($1::text[]) WITH ORDINALITY AS pedido (id, orden)
     JOIN reportes r ON r.id = pedido.id
     WHERE NOT r.oculto
     ORDER BY pedido.orden`,
    [[...new Set(coinciden)], nuevo.autorDireccion],
  );

  const corroboro: string[] = [];
  const confirmaronElNuevo = new Set<string>();
  const nuevas: Array<{ reporteId: string; corroborador: string; contentHash: string }> = [];
  for (const previo of previos) {
    if (!previo.ya) {
      corroboro.push(previo.id);
      nuevas.push({ reporteId: previo.id, corroborador: nuevo.autorDireccion, contentHash: previo.content_hash });
    }
    if (confirmaronElNuevo.has(previo.autor)) continue;
    confirmaronElNuevo.add(previo.autor);
    nuevas.push({ reporteId: nuevo.id, corroborador: previo.autor, contentHash: nuevo.contentHash });
  }
  if (nuevas.length === 0) return corroboro;

  let ultima = await leerUltima(db);
  const filas = nuevas.map(({ reporteId, corroborador, contentHash }) => {
    const sal = generarSal();
    const compromiso = calcularCompromiso(sal, contenidoCorroboracion(contentHash, corroborador, ahora));
    const entrada = construirEntrada(ultima, "corroboracion", compromiso, ahora);
    ultima = entrada;
    return { reporteId, corroborador, sal, entrada };
  });
  await db.query(
    `INSERT INTO registro_hashes (secuencia, tipo, compromiso, hash_anterior, hash_entrada, registrado_en)
     SELECT f.secuencia, 'corroboracion', f.compromiso, f.hash_anterior, f.hash_entrada, $5
     FROM unnest($1::bigint[], $2::text[], $3::text[], $4::text[])
       AS f (secuencia, compromiso, hash_anterior, hash_entrada)
     ORDER BY f.secuencia`,
    [
      filas.map((f) => f.entrada.secuencia),
      filas.map((f) => f.entrada.compromiso),
      filas.map((f) => f.entrada.hashAnterior),
      filas.map((f) => f.entrada.hashEntrada),
      ahora,
    ],
  );
  await db.query(
    `INSERT INTO corroboraciones (reporte_id, corroborador, creado_en, sal, secuencia)
     SELECT f.reporte_id, f.corroborador, $5, f.sal, f.secuencia
     FROM unnest($1::text[], $2::text[], $3::bytea[], $4::bigint[]) AS f (reporte_id, corroborador, sal, secuencia)`,
    [
      filas.map((f) => f.reporteId),
      filas.map((f) => f.corroborador),
      filas.map((f) => f.sal),
      filas.map((f) => f.entrada.secuencia),
      ahora,
    ],
  );
  return corroboro;
}

async function leerConsentimiento(db: Consultable, autorDireccion: string): Promise<Consentimiento | null> {
  const { rows } = await db.query<{
    version_terminos: string;
    aceptado_en: string;
    notificaciones: boolean;
    correo_novedades: boolean;
  }>(
    `SELECT version_terminos, aceptado_en, notificaciones, correo_novedades
     FROM consentimientos WHERE autor_direccion = $1`,
    [autorDireccion],
  );
  const fila = rows[0];
  if (!fila) return null;
  return {
    versionTerminos: fila.version_terminos,
    aceptadoEn: Number(fila.aceptado_en),
    notificaciones: fila.notificaciones,
    correoNovedades: fila.correo_novedades,
  };
}

function enteroNoNegativo(valor: number): number {
  return Number.isFinite(valor) ? Math.max(0, Math.floor(valor)) : 0;
}

/**
 * Pool del contenedor (ADR-153). db-g1-small admite 50 conexiones y 3 son de superusuarios: quedan 47. Al
 * desplegar conviven dos revisiones completas, asi que caben 2 x instancias x `maxConexiones`; lo comprueba
 * `conexiones.test.ts` contra Terraform. La app se rinde a los 10 s: estas esperas son para que la respuesta salga antes.
 */
export const POOL_CONTENEDOR = {
  maxConexiones: 5,
  esperaConexionMs: 3_000,
  esperaConsultaMs: 5_000,
} as const;

export function crearRepositorioPostgres(opciones: OpcionesPostgres): Repositorio {
  const pool = new pg.Pool({
    connectionString: opciones.urlConexion,
    max: opciones.maxConexiones ?? 10,
    ...(opciones.esperaConexionMs === undefined ? {} : { connectionTimeoutMillis: opciones.esperaConexionMs }),
    ...(opciones.ociosaMs === undefined ? {} : { idleTimeoutMillis: opciones.ociosaMs }),
    ...(opciones.esperaConsultaMs === undefined
      ? {}
      : {
          statement_timeout: opciones.esperaConsultaMs,
          // Una instancia congelada a mitad de una transaccion no puede retener el candado del registro.
          idle_in_transaction_session_timeout: opciones.esperaConsultaMs,
        }),
  });
  // Un error de un cliente ocioso (corte de red, reinicio de la base) no debe tumbar el proceso.
  pool.on("error", (error) => {
    console.error("[postgres] error en una conexion ociosa:", error.message);
  });
  opciones.alCrearPool?.(pool);

  /** Ejecuta `trabajo` en una transaccion; `alInicio` (opcional) corre justo tras el BEGIN. */
  async function transaccion<T>(
    trabajo: (db: pg.PoolClient) => Promise<T>,
    alInicio?: (db: pg.PoolClient) => Promise<void>,
  ): Promise<T> {
    const cliente = await pool.connect();
    // El pool quita su manejador de `error` mientras presta la conexion. Sin este, un corte a mitad de la
    // transaccion seria una excepcion sin atrapar y tumbaria la instancia. Una conexion rota no vuelve al pool.
    let rota: Error | undefined;
    const alFallar = (error: Error) => {
      rota = error;
    };
    cliente.on("error", alFallar);
    try {
      await cliente.query("BEGIN");
      if (alInicio) await alInicio(cliente);
      const resultado = await trabajo(cliente);
      await cliente.query("COMMIT");
      return resultado;
    } catch (error) {
      await cliente.query("ROLLBACK").catch(alFallar);
      throw error;
    } finally {
      cliente.release(rota);
      // La rota conserva el manejador: puede avisar otra vez mientras se cierra.
      if (!rota) cliente.off("error", alFallar);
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

    async listarReportes({ desde, limite, grupos }) {
      const { rows } = await pool.query<FilaSqlReporte>(
        `SELECT ${COLUMNAS_DE_LISTA} ${DESDE_REPORTES} JOIN (${EN_LA_LISTA}) l ON l.id = r.id
         WHERE $4::text[] IS NULL OR ${GRUPO} = ANY($4)
         ORDER BY r.creado_en DESC, r.id`,
        [desde, enteroNoNegativo(limite), IDS_CATEGORIAS, grupos ?? null],
      );
      return rows.map(aFilaDeLista);
    },

    /**
     * Publicar, confirmar y borrar anexan al registro, asi que mueven su cabeza. Ocultar no: eso, y lo que el equipo
     * cambie a mano en un aviso, mueve el `xmin` de la fila, que Postgres renueva en cada escritura.
     */
    async versionDeReportes({ desde, limite }) {
      const { rows } = await pool.query<{ version: string }>(
        `SELECT concat_ws(':', (SELECT MAX(secuencia) FROM registro_hashes),
                md5(string_agg(id || ' ' || marca, ',' ORDER BY creado_en DESC, id))) AS version
         FROM (${EN_LA_LISTA}) l`,
        [desde, enteroNoNegativo(limite), IDS_CATEGORIAS],
      );
      return rows[0]?.version ?? "";
    },

    /** Confirmar no reescribe la fila del aviso: por eso la huella mira tambien sus confirmaciones. */
    async huellasDeReportes({ desde, limite }) {
      const { rows } = await pool.query<{ grupo: string; huella: string }>(
        `SELECT ${GRUPO} AS grupo,
                left(md5(string_agg(concat_ws(' ', l.id, l.marca, k.cuantas, k.ultima), ',' ORDER BY l.id)), 12) AS huella
         FROM (${EN_LA_LISTA}) l CROSS JOIN LATERAL (
           SELECT count(*) AS cuantas, max(c.secuencia) AS ultima FROM corroboraciones c WHERE c.reporte_id = l.id
         ) k GROUP BY 1`,
        [desde, enteroNoNegativo(limite), IDS_CATEGORIAS],
      );
      return new Map(rows.map((fila) => [fila.grupo, fila.huella]));
    },

    obtenerReporte(id) {
      return leerReporte(pool, id);
    },

    async insertarReporte(nuevo: NuevoReporte, ahora, politica) {
      return transaccionConRegistro(async (db) => {
        // Con el candado tomado: nadie puede guardarlo ni borrarlo entre esta lectura y el INSERT.
        const publicado = await leerReporte(db, nuevo.id);
        if (publicado) throw new ReporteRepetido(publicado);
        const coinciden = politica ? politica.decidir(await leerPrevios(db, nuevo, politica)) : [];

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
        const corroboro = await confirmarEntreSi(db, nuevo, coinciden, ahora);
        const reporte = await leerReporte(db, nuevo.id);
        if (!reporte) throw new Error("El reporte recien insertado no se pudo leer");
        return { ...reporte, corroboro };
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

    /* --- Denuncias (ADR-108) ------------------------------------------------------- */

    /**
     * Bloquea la fila del reporte (`FOR NO KEY UPDATE`): las denuncias de un mismo reporte entran de una en una,
     * asi el conteo del umbral no se pierde si llegan a la vez. No toma el candado del registro (las denuncias no
     * entran en la cadena) y ese modo de bloqueo no estorba a las corroboraciones.
     */
    async registrarDenuncia(reporteId, denunciante, motivo, detalle, umbralOcultar, ahora): Promise<ResultadoDenuncia> {
      return transaccion(async (db): Promise<ResultadoDenuncia> => {
        const { rows } = await db.query<{ autor_direccion: string; oculto: boolean }>(
          "SELECT autor_direccion, oculto FROM reportes WHERE id = $1 FOR NO KEY UPDATE",
          [reporteId],
        );
        const reporte = rows[0];
        if (!reporte) return { estado: "no_existe" };
        // El contrato trata igual "es tuyo" y "ya lo denunciaste" (codigo denuncia_repetida).
        if (reporte.autor_direccion === denunciante) return { estado: "repetida" };

        const insercion = await db.query(
          `INSERT INTO denuncias (reporte_id, denunciante, motivo, detalle, creado_en)
           VALUES ($1, $2, $3, $4, $5) ON CONFLICT (reporte_id, denunciante) DO NOTHING`,
          [reporteId, denunciante, motivo, detalle, ahora],
        );
        if (!insercion.rowCount) return { estado: "repetida" };
        if (reporte.oculto) return { estado: "ok", oculto: true };

        const ocultado = await db.query(
          `UPDATE reportes SET oculto = true
           WHERE id = $1 AND (SELECT COUNT(*) FROM denuncias WHERE reporte_id = $1) >= $2`,
          [reporteId, umbralOcultar],
        );
        return { estado: "ok", oculto: ocultado.rowCount === 1 };
      });
    },

    /* --- Consentimiento (ADR-108) -------------------------------------------------- */

    obtenerConsentimiento(autorDireccion) {
      return leerConsentimiento(pool, autorDireccion);
    },

    async guardarConsentimiento(autorDireccion, consentimiento) {
      await pool.query(
        `INSERT INTO consentimientos (autor_direccion, version_terminos, aceptado_en, notificaciones, correo_novedades)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (autor_direccion) DO UPDATE SET
           version_terminos = EXCLUDED.version_terminos, aceptado_en = EXCLUDED.aceptado_en,
           notificaciones = EXCLUDED.notificaciones, correo_novedades = EXCLUDED.correo_novedades`,
        [
          autorDireccion,
          consentimiento.versionTerminos,
          consentimiento.aceptadoEn,
          consentimiento.notificaciones,
          consentimiento.correoNovedades,
        ],
      );
    },

    /* --- Derechos ARCO ------------------------------------------------------------- */

    async exportarDatosDeAutor(autorDireccion): Promise<DatosDeAutor> {
      const [reportes, corroboraciones, denuncias, consentimiento] = await Promise.all([
        pool.query<FilaSqlReporte>(
          `SELECT ${COLUMNAS_REPORTE} ${DESDE_REPORTES} WHERE r.autor_direccion = $1 ORDER BY r.creado_en, r.id`,
          [autorDireccion],
        ),
        pool.query<{ reporte_id: string; creado_en: string }>(
          "SELECT reporte_id, creado_en FROM corroboraciones WHERE corroborador = $1 ORDER BY creado_en, reporte_id",
          [autorDireccion],
        ),
        pool.query<{ reporte_id: string; motivo: string; detalle: string | null; creado_en: string }>(
          "SELECT reporte_id, motivo, detalle, creado_en FROM denuncias WHERE denunciante = $1 ORDER BY creado_en, reporte_id",
          [autorDireccion],
        ),
        leerConsentimiento(pool, autorDireccion),
      ]);
      return {
        reportes: reportes.rows.map(aFilaReporte),
        corroboraciones: corroboraciones.rows.map((fila) => ({
          reporteId: fila.reporte_id,
          creadoEn: Number(fila.creado_en),
        })),
        denuncias: denuncias.rows.map((fila) => ({
          reporteId: fila.reporte_id,
          motivo: fila.motivo as MotivoDenuncia,
          detalle: fila.detalle,
          creadoEn: Number(fila.creado_en),
        })),
        consentimiento,
      };
    },

    async borrarDatosDeAutor(autorDireccion, ahora) {
      return transaccionConRegistro(async (db) => {
        // Primero lo que esa persona corroboro en reportes ajenos (y en los suyos), despues sus reportes.
        const corroboraciones = await db.query("DELETE FROM corroboraciones WHERE corroborador = $1", [
          autorDireccion,
        ]);
        const reportes = await db.query("DELETE FROM reportes WHERE autor_direccion = $1", [autorDireccion]);
        // Las denuncias que hizo y su consentimiento tambien se borran; no entran en la cadena ni dejan constancia.
        // Un reporte ajeno que ya quedo oculto sigue oculto hasta que el equipo lo revise.
        await db.query("DELETE FROM denuncias WHERE denunciante = $1", [autorDireccion]);
        await db.query("DELETE FROM consentimientos WHERE autor_direccion = $1", [autorDireccion]);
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
