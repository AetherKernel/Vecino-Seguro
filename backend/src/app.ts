import { Hono, type Context } from "hono";
import { routePath } from "hono/route";
import {
  LIMITES_API,
  type EntradaRegistro,
  type RespuestaBorrar,
  type RespuestaBorrarMisDatos,
  type RespuestaCorroborar,
  type RespuestaListarReportes,
  type RespuestaMisDatos,
  type RespuestaPublicarReporte,
  type RespuestaRegistro,
  type RespuestaSalud,
} from "../../src/lib/api/contrato";
import {
  buscarCorroboraciones,
  evaluarCorroboracion,
  evaluarReporte,
  POLITICA_RECOMPENSA,
  type ReporteEvaluable,
} from "../../src/lib/antisybil";
import { bytesAHex } from "../../src/lib/codificacion";
import { truncarCoordenada, zonaIdDe } from "../../src/lib/geo";
import { calcularContentHash } from "../../src/lib/hash";
import { nombreDeZona } from "../../src/lib/zonas";
import { LIMITES_TASA, TOPES_CUERPO, type Config } from "./config";
import { leerJson, leerTexto } from "./http/cuerpo";
import { escalar, validarEscalamiento } from "./http/escalamiento";
import { ErrorHttp } from "./http/errores";
import { aReportePublico } from "./http/publico";
import { leerSesion, type Sesion } from "./http/sesion";
import { crearConsultaSismos } from "./http/sismos";
import {
  B64URL,
  enteroDeQuery,
  ID_REPORTE_VALIDO,
  validarSolicitudCorroborar,
  validarSolicitudPublicar,
  VINCULO_VALIDO,
} from "./http/validacion";
import type { FilaReporte, Repositorio, SobreGuardado } from "./puertos";

/**
 * API de Vecino Seguro (ADR-105): la capa HTTP del backend.
 *
 * Solo traduce HTTP <-> reglas. Las reglas de negocio son las funciones puras de
 * `../../src/lib` (sin copias aqui) y la persistencia es el puerto `Repositorio`.
 * El servidor fija la hora, el autor, la zona y el hash: el cliente no elige ninguno.
 */

export type RegistroLog = Record<string, unknown>;

export interface DependenciasApp {
  repo: Repositorio;
  /** Reloj del servidor, epoch ms. Se inyecta para poder probar con horas fijas. */
  ahora: () => number;
  config: Config;
  /** `fetch` para el IGP y el webhook de escalamiento. Por defecto el global. */
  peticion?: typeof fetch;
  /** Destino de los logs JSON. Por defecto stdout. */
  log?: (registro: RegistroLog) => void;
}

interface Variables {
  sesion: Sesion | null;
  /** Rutas mudadas desde Next.js: sus errores conservan ademas el campo `error`. */
  legacy: boolean;
}

type Contexto = Context<{ Variables: Variables }>;

const MENSAJE_SIN_SESION = "Necesitas iniciar sesion para hacer esto.";
const MENSAJE_LIMITE = "Demasiadas solicitudes. Espera un momento.";

/** Ventana de reportes que alimenta la politica: cubre la hora por wallet y los 30 min. */
const VENTANA_POLITICA_MS = Math.max(
  POLITICA_RECOMPENSA.ventanaMs,
  POLITICA_RECOMPENSA.ventanaCorroboracionMs,
);

const LISTADO_POR_DEFECTO = 200;
const REGISTRO_POR_DEFECTO = 100;

const aEvaluable = (f: FilaReporte): ReporteEvaluable => ({
  autorDireccion: f.autorDireccion,
  zonaId: f.zonaId,
  categoria: f.categoria,
  coordenada: f.coordenada,
  creadoEn: f.creadoEn,
});

const logPorDefecto = (registro: RegistroLog) => {
  process.stdout.write(`${JSON.stringify(registro)}\n`);
};

export function crearApp(deps: DependenciasApp): Hono<{ Variables: Variables }> {
  const { repo, ahora, config } = deps;
  const peticion = deps.peticion ?? fetch;
  const log = deps.log ?? logPorDefecto;
  const app = new Hono<{ Variables: Variables }>();

  const consultarSismos = crearConsultaSismos(ahora, (...args) => peticion(...args), (mensaje) =>
    log({ nivel: "warn", evento: "igp", mensaje }),
  );

  /* --- Utilidades por peticion ------------------------------------------------------ */

  /** Primer salto de x-forwarded-for (el que pone Vercel con la IP del cliente). */
  const ipDe = (c: Contexto): string => {
    const reenviada = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
    return reenviada && reenviada.length <= 64 ? reenviada : "sin-ip";
  };

  /**
   * La IP es dato personal (Ley 29733): a la tabla de cuotas solo llega una huella con
   * secreto, que sirve para contar y no para volver a la IP.
   */
  const huellaIp = async (ip: string): Promise<string> => {
    const datos = new TextEncoder().encode(`${config.authSecret ?? "local"}|ip|${ip}`);
    return bytesAHex(await crypto.subtle.digest("SHA-256", datos)).slice(0, 32);
  };

  const cobrar = async (
    clave: string,
    maximo: number,
    mensaje = MENSAJE_LIMITE,
  ): Promise<void> => {
    const t = ahora();
    const cuota = await repo.consumirCuota(clave, LIMITES_TASA.ventanaMs, maximo, t);
    if (!cuota.permitido) {
      throw new ErrorHttp("limite_tasa", mensaje, { proximoPermitidoEn: cuota.reintentarEn });
    }
  };

  const cuotaIp = async (c: Contexto, grupo: string, maximo: number, mensaje?: string) =>
    cobrar(`ip:${await huellaIp(ipDe(c))}:${grupo}`, maximo, mensaje);

  const cuotaSesion = async (sesion: Sesion, grupo: string, maximo: number, mensaje?: string) =>
    cobrar(`ses:${sesion.direccion}:${grupo}`, maximo, mensaje);

  const exigirSesion = (c: Contexto, mensaje = MENSAJE_SIN_SESION): Sesion => {
    const sesion = c.get("sesion");
    if (!sesion) throw new ErrorHttp("no_autenticado", mensaje);
    return sesion;
  };

  const idDeRuta = (c: Contexto): string => {
    const id = c.req.param("id") ?? "";
    if (!ID_REPORTE_VALIDO.test(id)) throw new ErrorHttp("entrada_invalida", "Id de reporte invalido.");
    return id;
  };

  /* --- Middleware ------------------------------------------------------------------- */

  app.use("*", async (c, next) => {
    const inicio = performance.now();
    c.set("legacy", false);
    c.set("sesion", null);
    await next();

    // Cabeceras de seguridad. No hay CORS: todo llega por el mismo origen via Vercel.
    const cabeceras: Record<string, string> = {
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
      "Permissions-Policy": "geolocation=(), camera=(), microphone=()",
    };
    for (const [nombre, valor] of Object.entries(cabeceras)) c.header(nombre, valor);
    // Respuestas que dependen de la cookie no se guardan en ninguna cache intermedia.
    if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");

    // Sin IP, sin cookies, sin query: solo la forma de la ruta y el resultado.
    log({
      nivel: "info",
      evento: "peticion",
      metodo: c.req.method,
      ruta: routePath(c, -1),
      status: c.res.status,
      ms: Math.round(performance.now() - inicio),
      ts: new Date(ahora()).toISOString(),
    });
  });

  const marcarLegacy = async (c: Contexto, next: () => Promise<void>) => {
    c.set("legacy", true);
    await next();
  };
  app.use("/api/sismos", marcarLegacy);
  app.use("/api/escalamiento", marcarLegacy);
  app.use("/api/circulo/*", marcarLegacy);

  // La sesion se lee en todas las rutas salvo la salud (que Cloud Run llama sin cookie).
  app.use("/api/*", async (c, next) => {
    if (c.req.path !== "/api/salud") c.set("sesion", await leerSesion(c.req.raw.headers, config, ahora()));
    await next();
  });

  app.onError((error, c) => {
    if (error instanceof ErrorHttp) {
      return c.json(error.cuerpo(c.get("legacy")), error.status as 400);
    }
    // Solo el tipo y el codigo del error: el mensaje puede traer datos de la fila.
    const codigo = (error as { code?: unknown }).code;
    log({
      nivel: "error",
      evento: "error_interno",
      ruta: routePath(c, -1),
      error: error.name,
      codigo: typeof codigo === "string" ? codigo : null,
    });
    const interno = new ErrorHttp("error_interno", "Algo salio mal de nuestro lado. Intenta de nuevo.");
    return c.json(interno.cuerpo(c.get("legacy")), 500);
  });

  app.notFound((c) =>
    c.json(new ErrorHttp("no_encontrado", "Ruta no encontrada.").cuerpo(c.get("legacy")), 404),
  );

  /* --- Salud ------------------------------------------------------------------------ */

  app.get("/api/salud", async (c) => {
    let baseDeDatos = false;
    try {
      baseDeDatos = await repo.salud();
    } catch {
      baseDeDatos = false;
    }
    const cuerpo: RespuestaSalud = { ok: baseDeDatos, baseDeDatos, version: config.version };
    return c.json(cuerpo, baseDeDatos ? 200 : 503);
  });

  /* --- Reportes --------------------------------------------------------------------- */

  app.get("/api/reportes", async (c) => {
    await cuotaIp(c, "lectura", LIMITES_TASA.lectura.ip);
    const t = ahora();
    const minimo = t - LIMITES_API.ventanaListadoMaxMs;
    const desde = Math.max(
      minimo,
      enteroDeQuery(c.req.query("desde"), "desde", { porDefecto: minimo, minimo: 0, maximo: Number.MAX_SAFE_INTEGER }),
    );
    const limite = enteroDeQuery(c.req.query("limite"), "limite", {
      porDefecto: LISTADO_POR_DEFECTO,
      minimo: 1,
      maximo: LIMITES_API.listadoMax,
    });

    const filas = await repo.listarReportes({ desde, limite });
    const mi = c.get("sesion")?.direccion ?? null;
    const cuerpo: RespuestaListarReportes = {
      ok: true,
      reportes: filas.map((f) => aReportePublico(f, mi)),
    };
    return c.json(cuerpo);
  });

  app.post("/api/reportes", async (c) => {
    const sesion = exigirSesion(c);
    await cuotaIp(c, "publicar", LIMITES_TASA.publicar.ip);
    await cuotaSesion(sesion, "publicar", LIMITES_TASA.publicar.sesion);

    const solicitud = validarSolicitudPublicar(await leerJson(c, TOPES_CUERPO.json));

    // El servidor fija todo lo que el cliente podria falsear.
    const t = ahora();
    const coordenada = truncarCoordenada(solicitud.coordenada);
    const zonaId = zonaIdDe(coordenada);
    const previos = await repo.reportesDesde(t - VENTANA_POLITICA_MS);

    const evaluacion = evaluarReporte({
      autorDireccion: sesion.direccion,
      zonaId,
      categoria: solicitud.categoria,
      coordenada,
      ahora: t,
      reportesPrevios: previos.map(aEvaluable),
    });
    if (!evaluacion.permitido) {
      throw new ErrorHttp(evaluacion.codigo as "limite_horario", evaluacion.mensaje, {
        proximoPermitidoEn: evaluacion.proximoPermitidoEn,
      });
    }

    const contentHash = await calcularContentHash({
      cid: solicitud.evidencia?.cid ?? null,
      coordenada,
      categoria: solicitud.categoria,
      creadoEnSegundos: Math.floor(t / 1000),
      autor: sesion.direccion,
    });

    const nuevo = await repo.insertarReporte(
      {
        id: crypto.randomUUID(),
        categoria: solicitud.categoria,
        descripcion: solicitud.descripcion,
        coordenada,
        zonaId,
        zonaNombre: solicitud.zonaNombreManual ?? nombreDeZona(coordenada),
        creadoEn: t,
        autorDireccion: sesion.direccion,
        autorSeudonimo: sesion.seudonimo,
        contentHash,
        evidenciaCid: solicitud.evidencia?.cid ?? null,
        evidenciaBytes: solicitud.evidencia?.bytes ?? null,
      },
      t,
    );

    // Corroboracion automatica (ADR-014): coincidir en el espacio y el minuto con otros
    // vecinos es la senal de presencia. Es mutua, como en la politica: el reporte nuevo
    // confirma a los previos cercanos (su autor es el corroborador) y esos autores
    // confirman al nuevo, que es lo que le da la recompensa completa.
    const corroboro: string[] = [];
    for (const previo of previos) {
      const coincide =
        buscarCorroboraciones({
          autorDireccion: sesion.direccion,
          zonaId,
          categoria: solicitud.categoria,
          coordenada,
          ahora: t,
          reportesPrevios: [aEvaluable(previo)],
        }).length > 0;
      if (!coincide) continue;

      const sobrePrevio = await repo.agregarCorroboracion(previo.id, sesion.direccion, t);
      if (sobrePrevio?.insertada) corroboro.push(previo.id);
      await repo.agregarCorroboracion(nuevo.id, previo.autorDireccion, t);
    }

    const final = corroboro.length > 0 ? ((await repo.obtenerReporte(nuevo.id)) ?? nuevo) : nuevo;
    const cuerpo: RespuestaPublicarReporte = {
      ok: true,
      reporte: aReportePublico(final, sesion.direccion),
      corroboro,
    };
    return c.json(cuerpo, 201);
  });

  app.post("/api/reportes/:id/corroboraciones", async (c) => {
    const sesion = exigirSesion(c);
    const id = idDeRuta(c);
    await cuotaIp(c, "corroborar", LIMITES_TASA.corroborar.ip);
    await cuotaSesion(sesion, "corroborar", LIMITES_TASA.corroborar.sesion);

    const solicitud = validarSolicitudCorroborar(await leerJson(c, TOPES_CUERPO.json));
    const fila = await repo.obtenerReporte(id);
    if (!fila) throw new ErrorHttp("no_encontrado", "Ese reporte no existe o ya fue borrado.");

    const evaluacion = evaluarCorroboracion({
      corroborador: sesion.direccion,
      ubicacionCorroborador: solicitud.ubicacion,
      reporte: {
        autorDireccion: fila.autorDireccion,
        coordenada: fila.coordenada,
        corroboraciones: fila.corroboradores,
      },
    });
    if (!evaluacion.permitido) {
      throw new ErrorHttp(evaluacion.codigo as "es_tuyo", evaluacion.mensaje);
    }

    const guardada = await repo.agregarCorroboracion(id, sesion.direccion, ahora());
    if (!guardada) throw new ErrorHttp("no_encontrado", "Ese reporte no existe o ya fue borrado.");
    // Otra peticion del mismo vecino llego primero: no se duplica.
    if (!guardada.insertada) throw new ErrorHttp("ya_corroboraste", "Ya confirmaste este reporte.");

    const cuerpo: RespuestaCorroborar = {
      ok: true,
      reporte: aReportePublico(guardada.reporte, sesion.direccion),
    };
    return c.json(cuerpo);
  });

  app.delete("/api/reportes/:id", async (c) => {
    const sesion = exigirSesion(c);
    const id = idDeRuta(c);
    await cuotaIp(c, "borrar", LIMITES_TASA.borrar.ip);
    await cuotaSesion(sesion, "borrar", LIMITES_TASA.borrar.sesion);

    const fila = await repo.obtenerReporte(id);
    if (!fila) throw new ErrorHttp("no_encontrado", "Ese reporte no existe o ya fue borrado.");
    if (fila.autorDireccion.toLowerCase() !== sesion.direccion.toLowerCase()) {
      throw new ErrorHttp("prohibido", "Solo quien publico un reporte puede borrarlo.");
    }

    // El repositorio vuelve a comprobar la autoria dentro de la transaccion de borrado.
    const borrado = await repo.borrarReporte(id, sesion.direccion, ahora());
    if (!borrado) throw new ErrorHttp("no_encontrado", "Ese reporte no existe o ya fue borrado.");

    const cuerpo: RespuestaBorrar = { ok: true };
    return c.json(cuerpo);
  });

  /* --- Derechos ARCO ---------------------------------------------------------------- */

  app.get("/api/mis-datos", async (c) => {
    const sesion = exigirSesion(c);
    await cuotaIp(c, "mis-datos", LIMITES_TASA.misDatos.ip);
    await cuotaSesion(sesion, "mis-datos", LIMITES_TASA.misDatos.sesion);

    const datos = await repo.exportarDatosDeAutor(sesion.direccion);
    const cuerpo: RespuestaMisDatos = {
      ok: true,
      autorSeudonimo: sesion.seudonimo,
      reportes: datos.reportes.map((f) => aReportePublico(f, sesion.direccion)),
      corroboraciones: datos.corroboraciones.map((x) => ({ reporteId: x.reporteId, creadoEn: x.creadoEn })),
    };
    return c.json(cuerpo);
  });

  app.delete("/api/mis-datos", async (c) => {
    const sesion = exigirSesion(c);
    await cuotaIp(c, "mis-datos", LIMITES_TASA.misDatos.ip);
    await cuotaSesion(sesion, "mis-datos", LIMITES_TASA.misDatos.sesion);

    const borrados = await repo.borrarDatosDeAutor(sesion.direccion, ahora());
    const cuerpo: RespuestaBorrarMisDatos = {
      ok: true,
      reportesBorrados: borrados.reportes,
      corroboracionesBorradas: borrados.corroboraciones,
    };
    return c.json(cuerpo);
  });

  /* --- Registro encadenado ---------------------------------------------------------- */

  app.get("/api/registro", async (c) => {
    await cuotaIp(c, "lectura", LIMITES_TASA.lectura.ip);
    const desde = enteroDeQuery(c.req.query("desde"), "desde", {
      porDefecto: 1,
      minimo: 1,
      maximo: Number.MAX_SAFE_INTEGER,
    });
    const limite = enteroDeQuery(c.req.query("limite"), "limite", {
      porDefecto: REGISTRO_POR_DEFECTO,
      minimo: 1,
      maximo: LIMITES_API.registroMax,
    });

    const [entradas, cabeza]: [EntradaRegistro[], number] = await Promise.all([
      repo.listarRegistro({ desde, limite }),
      repo.cabezaRegistro(),
    ]);
    const cuerpo: RespuestaRegistro = { ok: true, entradas, cabeza };
    return c.json(cuerpo);
  });

  /* --- Sismos (mudado desde Next.js) ------------------------------------------------ */

  app.get("/api/sismos", async (c) => {
    await cuotaIp(c, "lectura", LIMITES_TASA.lectura.ip);
    const respuesta = await consultarSismos();
    return c.json(respuesta, 200, {
      // El IGP tarda minutos en publicar: 60 s de frescura y 5 min sirviendo el anterior.
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    });
  });

  /* --- Escalamiento (mudado desde Next.js) ------------------------------------------ */

  app.post("/api/escalamiento", async (c) => {
    await cuotaIp(c, "escalamiento", LIMITES_TASA.escalamiento.ip);

    let datos: unknown;
    try {
      datos = await leerJson(c, TOPES_CUERPO.json);
    } catch (error) {
      if (error instanceof ErrorHttp && error.status === 413) throw error;
      throw new ErrorHttp("entrada_invalida", "Cuerpo invalido");
    }

    const cuerpo = validarEscalamiento(datos);
    if (!cuerpo) {
      throw new ErrorHttp("entrada_invalida", "Faltan campos o el hash del reporte no es valido", {
        status: 422,
      });
    }

    const respuesta = await escalar(cuerpo, {
      ahora: ahora(),
      webhook: config.escalamientoWebhookUrl,
      peticion: (...args) => peticion(...args),
    });
    return c.json(respuesta);
  });

  /* --- Circulo de cuidado (mudado desde Next.js, ADR-046) --------------------------- */

  /**
   * Buzon efimero de sobres cifrados. El servidor ve un id inadivinable y un blob
   * {iv, datos}; la clave viaja en el fragmento del enlace, que el navegador nunca envia.
   * Ahora vive en Postgres con caducidad (antes en Upstash). Exige sesion (ADR-102).
   */
  const TTL_MAX_SEGUNDOS = 900;
  const TTL_MIN_SEGUNDOS = 60;

  const accesoCirculo = (c: Contexto): { sesion: Sesion; vinculoId: string } => {
    const sesion = exigirSesion(c, "El circulo pide una cuenta.");
    const vinculoId = c.req.param("vinculoId") ?? "";
    if (!VINCULO_VALIDO.test(vinculoId)) throw new ErrorHttp("entrada_invalida", "Vinculo invalido.");
    return { sesion, vinculoId };
  };

  app.put("/api/circulo/:vinculoId", async (c) => {
    const { sesion, vinculoId } = accesoCirculo(c);
    await cuotaIp(c, "circulo-escribir", LIMITES_TASA.circuloEscribir.ip, "Demasiadas publicaciones. Espera un momento.");
    await cuotaSesion(sesion, "circulo-escribir", LIMITES_TASA.circuloEscribir.sesion, "Demasiadas publicaciones. Espera un momento.");

    let cuerpo: unknown;
    try {
      cuerpo = JSON.parse(await leerTexto(c, TOPES_CUERPO.sobreCirculo));
    } catch (error) {
      if (error instanceof ErrorHttp) {
        throw error.status === 413 ? new ErrorHttp("entrada_invalida", "Sobre demasiado grande.", { status: 413 }) : error;
      }
      throw new ErrorHttp("entrada_invalida", "Cuerpo ilegible.");
    }

    const s = (typeof cuerpo === "object" && cuerpo !== null ? cuerpo : {}) as {
      iv?: unknown;
      datos?: unknown;
      ttlSegundos?: unknown;
    };
    if (
      typeof s.iv !== "string" ||
      !B64URL.test(s.iv) ||
      s.iv.length > 24 ||
      typeof s.datos !== "string" ||
      !B64URL.test(s.datos) ||
      s.datos.length > TOPES_CUERPO.sobreCirculo
    ) {
      throw new ErrorHttp("entrada_invalida", "Sobre malformado.");
    }

    const ttl = Math.min(
      TTL_MAX_SEGUNDOS,
      Math.max(TTL_MIN_SEGUNDOS, typeof s.ttlSegundos === "number" && Number.isFinite(s.ttlSegundos) ? Math.floor(s.ttlSegundos) : 300),
    );
    const t = ahora();
    const sobre: SobreGuardado = { iv: s.iv, datos: s.datos, publicadoEn: t, expiraEn: t + ttl * 1000 };
    await repo.guardarSobre(vinculoId, sobre);

    // `efimero` solo avisaba de que el respaldo era memoria sin KV: aqui siempre es la base.
    return c.json({ ok: true, efimero: false });
  });

  app.get("/api/circulo/:vinculoId", async (c) => {
    const { sesion, vinculoId } = accesoCirculo(c);
    await cuotaIp(c, "circulo-leer", LIMITES_TASA.circuloLeer.ip);
    await cuotaSesion(sesion, "circulo-leer", LIMITES_TASA.circuloLeer.sesion);

    const sobre = await repo.leerSobre(vinculoId, ahora());
    return c.json(
      sobre
        ? { sobre: { iv: sobre.iv, datos: sobre.datos }, publicadoEn: sobre.publicadoEn }
        : { sobre: null, publicadoEn: null },
      200,
      // El observador re-consulta cada 20 s; nada de caches intermedios.
      { "Cache-Control": "no-store" },
    );
  });

  app.delete("/api/circulo/:vinculoId", async (c) => {
    const { sesion, vinculoId } = accesoCirculo(c);
    await cuotaIp(c, "circulo-escribir", LIMITES_TASA.circuloEscribir.ip, "Demasiadas publicaciones. Espera un momento.");
    await cuotaSesion(sesion, "circulo-escribir", LIMITES_TASA.circuloEscribir.sesion, "Demasiadas publicaciones. Espera un momento.");
    await repo.borrarSobre(vinculoId);
    return c.json({ ok: true });
  });

  return app;
}
