import { createHash } from "node:crypto";
import { Hono, type Context } from "hono";
import { compress } from "hono/compress";
import { routePath } from "hono/route";
import {
  CABECERA_ENVIO,
  CIRCULO_API,
  LIMITES_API,
  MODERACION_API,
  PROXY_API,
  VERSION_TERMINOS,
  type EntradaRegistro,
  type RespuestaBorrar,
  type RespuestaBorrarMisDatos,
  type RespuestaConsentimiento,
  type RespuestaDenunciar,
  type RespuestaCorroborar,
  type RespuestaLeerSobre,
  type RespuestaListarReportes,
  type RespuestaListaSinCambios,
  type RespuestaMisDatos,
  type RespuestaPublicarReporte,
  type RespuestaRegistro,
  type RespuestaSalud,
} from "../../src/lib/api/contrato";
import {
  buscarCorroboraciones,
  evaluarCorroboracion,
  evaluarReporte,
  LIMITES_ANTISYBIL,
  type ReporteEvaluable,
} from "../../src/lib/antisybil";
import { bytesAHex, desdeBase64url } from "../../src/lib/codificacion";
import { truncarCoordenada, zonaIdDe } from "../../src/lib/geo";
import { calcularContentHash } from "../../src/lib/hash";
import { nombreDeZona } from "../../src/lib/zonas";
import { LIMITES_TASA, MAX_EN_CURSO, MEMORIA_AVISOS_MS, TOPES_CUERPO, type Config } from "./config";
import { leerJson, leerTexto } from "./http/cuerpo";
import { crearCuposEnMemoria } from "./http/cupos";
import { idDeEnvio } from "./http/envio";
import { AVISO_A_AUTORIDAD_ACTIVO, escalar, validarEscalamiento } from "./http/escalamiento";
import { ErrorHttp, esBaseSaturada } from "./http/errores";
import { errorDeBuzon } from "./http/circulo";
import { crearMemoriaCorta } from "./http/memoria-corta";
import { aReportePublico } from "./http/publico";
import { crearComprobadorDeProxy, ipValida } from "./http/proxy";
import { leerSesion, type Sesion } from "./http/sesion";
import { crearConsultaSismos } from "./http/sismos";
import {
  B64URL,
  enteroDeQuery,
  ID_REPORTE_VALIDO,
  validarEnvio,
  validarSolicitudConsentimiento,
  validarSolicitudCorroborar,
  validarSolicitudDenunciar,
  validarSolicitudInvitacion,
  validarSolicitudPublicar,
  VINCULO_VALIDO,
} from "./http/validacion";
import {
  ReporteRepetido,
  type FilaReporte,
  type NuevoReporte,
  type ReporteInsertado,
  type Repositorio,
  type SobreGuardado,
} from "./puertos";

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
  /** Solo para probar el contrato del aviso con el interruptor encendido. Por defecto, el de ADR-116. */
  avisoAAutoridadActivo?: boolean;
  /** Comprime la lista de avisos para quien lo acepte (ADR-164). En Ensayo no: ahi ya lo hace Vercel. */
  comprimirLista?: boolean;
  /** Destino de los logs JSON. Por defecto stdout. */
  log?: (registro: RegistroLog) => void;
}

interface Variables {
  sesion: Sesion | null;
  /** Rutas mudadas desde Next.js: sus errores conservan ademas el campo `error`. */
  legacy: boolean;
}

type Contexto = Context<{ Variables: Variables }>;

const MENSAJE_SIN_SESION = "Necesitas iniciar sesión para hacer esto.";
const MENSAJE_LIMITE = "Demasiadas solicitudes. Espera un momento.";
const MENSAJE_OCUPADO = "Hay muchos vecinos conectados a la vez. Intenta de nuevo en un momento.";

/** Ventana de reportes que alimenta la politica: cubre la hora por wallet y los 30 min. */
const VENTANA_POLITICA_MS = Math.max(
  LIMITES_ANTISYBIL.ventanaMs,
  LIMITES_ANTISYBIL.ventanaCorroboracionMs,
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

  /** Los avisos de los ultimos 30 dias, sin saber quien mira: cada respuesta se arma aparte. */
  let ultimaLista: { version: string; filas: FilaReporte[] } | null = null;
  const avisos = crearMemoriaCorta(
    async () => {
      const opciones = { desde: ahora() - LIMITES_API.ventanaListadoMaxMs, limite: LIMITES_API.listadoMax };
      // La version, siempre antes que la lista (ADR-164): si algo cambia entre las dos, la siguiente vez se relee.
      const version = await repo.versionDeReportes(opciones);
      if (ultimaLista?.version !== version) ultimaLista = { version, filas: await repo.listarReportes(opciones) };
      return ultimaLista.filas;
    },
    MEMORIA_AVISOS_MS,
    ahora,
  );
  const gastarEnMemoria = crearCuposEnMemoria(LIMITES_TASA.ventanaMs);

  /* --- Utilidades por peticion ------------------------------------------------------ */

  const vieneDeVercel = config.proxySecret === null ? null : crearComprobadorDeProxy(config.proxySecret);
  let avisadoSinProxy = false;

  /**
   * Con PROXY_SECRET (ADR-132) solo vale la IP que manda Vercel junto al secreto. Sin el secreto
   * correcto la peticion no paso por Vercel: no se cree en ninguna cabecera suya y todas esas
   * comparten un cupo.
   *
   * Sin PROXY_SECRET, el primer salto de x-forwarded-for, que Vercel sobrescribe.
   */
  const ipDe = (c: Contexto): string => {
    if (vieneDeVercel === null) return ipValida(c.req.header("x-forwarded-for")?.split(",")[0]);
    if (vieneDeVercel(c.req.header(PROXY_API.cabeceraSecreto))) {
      return ipValida(c.req.header(PROXY_API.cabeceraIp));
    }
    if (!avisadoSinProxy) {
      // Una vez por instancia: si Vercel no tiene el mismo secreto, esto es lo que lo delata.
      avisadoSinProxy = true;
      log({ nivel: "warn", evento: "proxy_no_verificado", ts: new Date(ahora()).toISOString() });
    }
    return "sin-ip";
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

  const cobrarEnMemoria = (clave: string, maximo: number): void => {
    const reintentarEn = gastarEnMemoria(clave, maximo, ahora());
    if (reintentarEn !== null) {
      throw new ErrorHttp("limite_tasa", MENSAJE_LIMITE, { proximoPermitidoEn: reintentarEn });
    }
  };

  /** Despues del cupo de la sesion, para que quien ya se paso no gaste el de quienes comparten su IP. */
  const cuotaIpConSesion = (c: Contexto) => cobrarEnMemoria(`ip:${ipDe(c)}:con-sesion`, LIMITES_TASA.conSesion.ip);

  /** Avisos y sismos: con sesion cuenta la persona; sin ella, la IP (ADR-155). */
  const cuotaLectura = (c: Contexto): void => {
    const sesion = c.get("sesion");
    if (!sesion) return cobrarEnMemoria(`ip:${ipDe(c)}:lectura`, LIMITES_TASA.lectura.ip);
    cobrarEnMemoria(`ses:${sesion.direccion}:lectura`, LIMITES_TASA.lectura.sesion);
    cuotaIpConSesion(c);
  };

  const exigirSesion = (c: Contexto, mensaje = MENSAJE_SIN_SESION): Sesion => {
    const sesion = c.get("sesion");
    if (!sesion) throw new ErrorHttp("no_autenticado", mensaje);
    return sesion;
  };

  /** Publicar, corroborar y denunciar exigen la version vigente de los Terminos (ADR-108). */
  const exigirConsentimiento = async (sesion: Sesion): Promise<void> => {
    const consentimiento = await repo.obtenerConsentimiento(sesion.direccion);
    if (consentimiento?.versionTerminos !== VERSION_TERMINOS) {
      throw new ErrorHttp(
        "sin_consentimiento",
        "Acepta los Términos y la Política de Privacidad vigentes para continuar.",
      );
    }
  };

  const idDeRuta = (c: Contexto): string => {
    const id = c.req.param("id") ?? "";
    if (!ID_REPORTE_VALIDO.test(id)) throw new ErrorHttp("entrada_invalida", "Id de aviso inválido.");
    return id;
  };

  const responderOcupado = (c: Contexto) =>
    c.json(new ErrorHttp("servicio_ocupado", MENSAJE_OCUPADO).cuerpo(c.get("legacy")), 503, { "Retry-After": "10" });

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

  // Lo que no se alcanza a atender se rechaza ya, antes de gastar base o descifrar la sesion (ADR-153). Pasan siempre la
  // salud, que la consulta Cloud Run, y los avisos y los sismos, que salen de la memoria (ADR-155).
  let enCurso = 0;
  const pasaSiempre = (c: Contexto) =>
    c.req.method === "GET" && ["/api/salud", "/api/reportes", "/api/sismos"].includes(c.req.path);
  app.use("/api/*", async (c, next) => {
    enCurso += 1;
    try {
      if (enCurso > MAX_EN_CURSO && !pasaSiempre(c)) return responderOcupado(c);
      await next();
    } finally {
      enCurso -= 1;
    }
  });

  // Lo que esta instancia acaba de cambiar se ve en la lectura siguiente (ADR-155).
  const olvidarAvisos = async (c: Contexto, next: () => Promise<void>) => {
    await next();
    if (c.req.method !== "GET" && c.res.ok) avisos.olvidar();
  };
  app.use("/api/reportes/*", olvidarAvisos);
  app.use("/api/mis-datos", olvidarAvisos);

  if (deps.comprimirLista) app.use("/api/reportes", compress({ encoding: "gzip" }));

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
    if (esBaseSaturada(error)) {
      log({
        nivel: "warn",
        evento: "base_saturada",
        ruta: routePath(c, -1),
        codigo: typeof codigo === "string" ? codigo : "sin_conexion_libre",
      });
      return responderOcupado(c);
    }
    log({
      nivel: "error",
      evento: "error_interno",
      ruta: routePath(c, -1),
      error: error.name,
      codigo: typeof codigo === "string" ? codigo : null,
    });
    const interno = new ErrorHttp("error_interno", "Algo salió mal de nuestro lado. Intenta de nuevo.");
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
    cuotaLectura(c);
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

    const mi = c.get("sesion")?.direccion ?? null;
    // Quien acaba de publicar, confirmar o borrar no puede recibir una lista de antes, y su cambio pudo entrar por
    // otra instancia. Gasta su propio cupo de lectura, asi que no sirve para forzar la base sin fin.
    if (mi !== null && c.req.query("reciente") === "1") avisos.olvidar();
    const filas = (await avisos.leer()).filter((f) => f.creadoEn >= desde).slice(0, limite);
    // Un aviso oculto por denuncias (ADR-108) solo se devuelve a su autor.
    const reportes = filas.map((f) => aReportePublico(f, mi)).filter((r) => !r.oculto || r.esMio);
    // De lo que ve esta persona, no de la base: la version de una cuenta nunca da por buena la lista de otra.
    const version = createHash("sha256").update(JSON.stringify(reportes)).digest("base64url").slice(0, 22);
    if (c.req.query("version") === version) {
      return c.json({ ok: true, sinCambios: true } satisfies RespuestaListaSinCambios);
    }
    return c.json({ ok: true, version, reportes } satisfies RespuestaListarReportes);
  });

  const yaPublicado = (fila: FilaReporte, sesion: Sesion): RespuestaPublicarReporte => ({
    ok: true,
    reporte: aReportePublico(fila, sesion.direccion),
    corroboro: [],
  });

  app.post("/api/reportes", async (c) => {
    const sesion = exigirSesion(c);
    await cuotaSesion(sesion, "publicar", LIMITES_TASA.publicar.sesion);
    await cuotaIp(c, "publicar", LIMITES_TASA.publicar.ip);
    await exigirConsentimiento(sesion);

    const solicitud = validarSolicitudPublicar(await leerJson(c, TOPES_CUERPO.json));
    const envio = validarEnvio(c.req.header(CABECERA_ENVIO));
    const id = envio === null ? crypto.randomUUID() : idDeEnvio(sesion.direccion, envio, solicitud);

    // El servidor fija todo lo que el cliente podria falsear.
    const t = ahora();
    const coordenada = truncarCoordenada(solicitud.coordenada);
    const zonaId = zonaIdDe(coordenada);
    const previos = await repo.reportesDesde(t - VENTANA_POLITICA_MS);

    // Es un reintento: el aviso se guardo y la respuesta no llego (ADR-157). No es un aviso nuevo, no hay que limitarlo.
    const publicado = previos.find((p) => p.id === id);
    if (publicado) return c.json(yaPublicado(publicado, sesion), 200);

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

    const aGuardar: NuevoReporte = {
      id,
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
    };
    // Corroboracion automatica (ADR-014): coincidir en el espacio y el minuto con otros
    // vecinos es la senal de presencia. Es mutua, como en la politica: el reporte nuevo
    // confirma a los previos cercanos (su autor es el corroborador) y esos autores
    // confirman al nuevo. Se guarda junto con el aviso, en una sola escritura (ADR-163).
    // Un aviso en revision ni se confirma ni confirma (pero si cuenta para los limites).
    const coinciden = previos.filter(
      (previo) =>
        !previo.oculto &&
        buscarCorroboraciones({
          autorDireccion: sesion.direccion,
          zonaId,
          categoria: solicitud.categoria,
          coordenada,
          ahora: t,
          reportesPrevios: [aEvaluable(previo)],
        }).length > 0,
    );

    let nuevo: ReporteInsertado;
    try {
      nuevo = await repo.insertarReporte(
        aGuardar,
        t,
        coinciden.map((previo) => previo.id),
      );
    } catch (error) {
      if (!(error instanceof ReporteRepetido)) throw error;
      // El mismo envio llego dos veces a la vez y el otro entro primero.
      return c.json(yaPublicado(error.publicado, sesion), 200);
    }

    const cuerpo: RespuestaPublicarReporte = {
      ok: true,
      reporte: aReportePublico(nuevo, sesion.direccion),
      corroboro: nuevo.corroboro,
    };
    return c.json(cuerpo, 201);
  });

  app.post("/api/reportes/:id/corroboraciones", async (c) => {
    const sesion = exigirSesion(c);
    const id = idDeRuta(c);
    await cuotaSesion(sesion, "corroborar", LIMITES_TASA.corroborar.sesion);
    await cuotaIp(c, "corroborar", LIMITES_TASA.corroborar.ip);
    await exigirConsentimiento(sesion);

    const solicitud = validarSolicitudCorroborar(await leerJson(c, TOPES_CUERPO.json));
    const fila = await repo.obtenerReporte(id);
    // Un aviso oculto no existe para quien no es su autor: corroborarlo lo mostraria.
    const oculto = fila?.oculto && fila.autorDireccion.toLowerCase() !== sesion.direccion.toLowerCase();
    if (!fila || oculto) throw new ErrorHttp("no_encontrado", "Ese aviso no existe o ya fue borrado.");

    const evaluacion = evaluarCorroboracion({
      corroborador: sesion.direccion,
      // ADR-115: la ubicacion de quien confirma se redondea al entrar, igual que la del aviso.
      ubicacionCorroborador: solicitud.ubicacion ? truncarCoordenada(solicitud.ubicacion) : null,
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
    if (!guardada) throw new ErrorHttp("no_encontrado", "Ese aviso no existe o ya fue borrado.");
    // Otra peticion del mismo vecino llego primero: no se duplica.
    if (!guardada.insertada) throw new ErrorHttp("ya_corroboraste", "Ya confirmaste este aviso.");

    const cuerpo: RespuestaCorroborar = {
      ok: true,
      reporte: aReportePublico(guardada.reporte, sesion.direccion),
    };
    return c.json(cuerpo);
  });

  app.post("/api/reportes/:id/denuncias", async (c) => {
    const sesion = exigirSesion(c);
    const id = idDeRuta(c);
    await cuotaSesion(sesion, "denunciar", LIMITES_TASA.denunciar.sesion);
    await cuotaIp(c, "denunciar", LIMITES_TASA.denunciar.ip);
    await exigirConsentimiento(sesion);

    const solicitud = validarSolicitudDenunciar(await leerJson(c, TOPES_CUERPO.json));
    const fila = await repo.obtenerReporte(id);
    if (!fila) throw new ErrorHttp("no_encontrado", "Ese aviso no existe o ya fue borrado.");
    if (fila.autorDireccion.toLowerCase() === sesion.direccion.toLowerCase()) {
      throw new ErrorHttp("denuncia_repetida", "No puedes denunciar tu propio aviso. Si quieres, bórralo.");
    }

    const resultado = await repo.registrarDenuncia(
      id,
      sesion.direccion,
      solicitud.motivo,
      solicitud.detalle,
      MODERACION_API.umbralOcultar,
      ahora(),
    );
    if (resultado.estado === "no_existe") {
      throw new ErrorHttp("no_encontrado", "Ese aviso no existe o ya fue borrado.");
    }
    if (resultado.estado === "repetida") {
      throw new ErrorHttp("denuncia_repetida", "Ya denunciaste este aviso.");
    }

    const cuerpo: RespuestaDenunciar = { ok: true, oculto: resultado.oculto };
    return c.json(cuerpo, 201);
  });

  app.delete("/api/reportes/:id", async (c) => {
    const sesion = exigirSesion(c);
    const id = idDeRuta(c);
    await cuotaSesion(sesion, "borrar", LIMITES_TASA.borrar.sesion);
    await cuotaIp(c, "borrar", LIMITES_TASA.borrar.ip);

    const fila = await repo.obtenerReporte(id);
    if (!fila) throw new ErrorHttp("no_encontrado", "Ese aviso no existe o ya fue borrado.");
    if (fila.autorDireccion.toLowerCase() !== sesion.direccion.toLowerCase()) {
      throw new ErrorHttp("prohibido", "Solo quien publicó un aviso puede borrarlo.");
    }

    // El repositorio vuelve a comprobar la autoria dentro de la transaccion de borrado.
    const borrado = await repo.borrarReporte(id, sesion.direccion, ahora());
    if (!borrado) throw new ErrorHttp("no_encontrado", "Ese aviso no existe o ya fue borrado.");

    const cuerpo: RespuestaBorrar = { ok: true };
    return c.json(cuerpo);
  });

  /* --- Consentimiento (ADR-108) ----------------------------------------------------- */

  const cuotaConsentimiento = async (c: Contexto, sesion: Sesion) => {
    await cuotaSesion(sesion, "consentimiento", LIMITES_TASA.consentimiento.sesion);
    cuotaIpConSesion(c);
  };

  app.get("/api/consentimiento", async (c) => {
    const sesion = exigirSesion(c);
    await cuotaConsentimiento(c, sesion);
    const cuerpo: RespuestaConsentimiento = {
      ok: true,
      consentimiento: await repo.obtenerConsentimiento(sesion.direccion),
      versionVigente: VERSION_TERMINOS,
    };
    return c.json(cuerpo);
  });

  app.put("/api/consentimiento", async (c) => {
    const sesion = exigirSesion(c);
    await cuotaConsentimiento(c, sesion);
    const solicitud = validarSolicitudConsentimiento(await leerJson(c, TOPES_CUERPO.json));

    // La fecha la pone el servidor y es la de cuando se acepto ESA version: cambiar las
    // casillas opcionales despues no la mueve.
    const previo = await repo.obtenerConsentimiento(sesion.direccion);
    const consentimiento = {
      ...solicitud,
      aceptadoEn: previo?.versionTerminos === solicitud.versionTerminos ? previo.aceptadoEn : ahora(),
    };
    await repo.guardarConsentimiento(sesion.direccion, consentimiento);

    const cuerpo: RespuestaConsentimiento = { ok: true, consentimiento, versionVigente: VERSION_TERMINOS };
    return c.json(cuerpo);
  });

  /* --- Derechos ARCO ---------------------------------------------------------------- */

  app.get("/api/mis-datos", async (c) => {
    const sesion = exigirSesion(c);
    await cuotaSesion(sesion, "mis-datos", LIMITES_TASA.misDatos.sesion);
    await cuotaIp(c, "mis-datos", LIMITES_TASA.misDatos.ip);

    const datos = await repo.exportarDatosDeAutor(sesion.direccion);
    const cuerpo: RespuestaMisDatos = {
      ok: true,
      autorSeudonimo: sesion.seudonimo,
      reportes: datos.reportes.map((f) => aReportePublico(f, sesion.direccion)),
      corroboraciones: datos.corroboraciones.map((x) => ({ reporteId: x.reporteId, creadoEn: x.creadoEn })),
      denuncias: datos.denuncias.map((x) => ({
        reporteId: x.reporteId,
        motivo: x.motivo,
        detalle: x.detalle,
        creadoEn: x.creadoEn,
      })),
      consentimiento: datos.consentimiento,
    };
    return c.json(cuerpo);
  });

  app.delete("/api/mis-datos", async (c) => {
    const sesion = exigirSesion(c);
    await cuotaSesion(sesion, "mis-datos", LIMITES_TASA.misDatos.sesion);
    await cuotaIp(c, "mis-datos", LIMITES_TASA.misDatos.ip);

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
    await cuotaIp(c, "registro", LIMITES_TASA.registro.ip);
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
    // La respuesta y el cupo salen de la memoria: con la base llena (tras un sismo, por ejemplo) se entrega igual.
    cuotaLectura(c);
    const respuesta = await consultarSismos();
    return c.json(respuesta, 200, {
      // El IGP tarda minutos en publicar: 60 s de frescura y 5 min sirviendo el anterior. Si la fuente
      // fallo, la respuesta vacia no se guarda en la CDN: se veria hasta 6 minutos con el IGP ya de vuelta.
      "Cache-Control": respuesta.degradado ? "no-store" : "public, s-maxage=60, stale-while-revalidate=300",
    });
  });

  /* --- Escalamiento (mudado desde Next.js) ------------------------------------------ */

  app.post("/api/escalamiento", async (c) => {
    if (!(deps.avisoAAutoridadActivo ?? AVISO_A_AUTORIDAD_ACTIVO)) {
      throw new ErrorHttp(
        "prohibido",
        "El aviso desde la app todavía no está disponible. Si es urgente, llama al 105, 116 o 106.",
        { status: 410 },
      );
    }
    await cuotaIp(c, "escalamiento", LIMITES_TASA.escalamiento.ip);

    let datos: unknown;
    try {
      datos = await leerJson(c, TOPES_CUERPO.json);
    } catch (error) {
      if (error instanceof ErrorHttp && error.status === 413) throw error;
      throw new ErrorHttp("entrada_invalida", "Cuerpo inválido");
    }

    const cuerpo = validarEscalamiento(datos);
    if (!cuerpo) {
      throw new ErrorHttp("entrada_invalida", "Faltan campos o el hash del aviso no es válido", {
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

  /* --- Circulo de cuidado (ADR-046, ADR-107) ---------------------------------------- */

  /*
   * Buzon efimero de sobres cifrados. El servidor ve un id inadivinable y un blob
   * {iv, datos}; la clave viaja en el fragmento del enlace, que el navegador nunca envia.
   * Quien observa registra la invitacion; la primera escritura reclama el buzon con el
   * hash del token de escritura y solo ese token puede volver a escribir o revocar.
   * Exige sesion siempre (la unica excepcion es la demo local, que no arranca en Cloud Run).
   */

  const accesoCirculo = (c: Contexto): { sesion: Sesion; vinculoId: string } => {
    const sesion = exigirSesion(c, "El círculo pide una cuenta.");
    const vinculoId = c.req.param("vinculoId") ?? "";
    if (!VINCULO_VALIDO.test(vinculoId)) throw new ErrorHttp("entrada_invalida", "Vínculo inválido.");
    return { sesion, vinculoId };
  };

  const cuotaCirculo = async (c: Contexto, sesion: Sesion, tipo: "escribir" | "leer") => {
    const limite = tipo === "escribir" ? LIMITES_TASA.circuloEscribir : LIMITES_TASA.circuloLeer;
    const mensaje = tipo === "escribir" ? "Demasiadas publicaciones. Espera un momento." : MENSAJE_LIMITE;
    await cuotaSesion(sesion, `circulo-${tipo}`, limite.sesion, mensaje);
    cuotaIpConSesion(c);
  };

  /**
   * SHA-256 (hex) del token de escritura. Es lo unico que ve el repositorio: el token en
   * claro no se guarda ni se registra en ningun log.
   */
  const hashDeToken = async (c: Contexto): Promise<string> => {
    const crudo = c.req.header(CIRCULO_API.cabeceraEscritura) ?? "";
    const bytes = crudo.length <= 64 && B64URL.test(crudo) ? desdeBase64url(crudo) : null;
    if (bytes?.length !== 32) {
      throw new ErrorHttp("entrada_invalida", "Falta el token de escritura del vínculo o no es válido.");
    }
    return bytesAHex(await crypto.subtle.digest("SHA-256", new Uint8Array(bytes)));
  };

  app.post("/api/circulo/:vinculoId/invitacion", async (c) => {
    const { sesion, vinculoId } = accesoCirculo(c);
    await cuotaCirculo(c, sesion, "escribir");

    const solicitud = validarSolicitudInvitacion(await leerJson(c, TOPES_CUERPO.json));
    const t = ahora();
    if (solicitud.expiraEn <= t || solicitud.expiraEn > t + CIRCULO_API.invitacionTtlMaxMs) {
      throw new ErrorHttp("entrada_invalida", "La invitación debe vencer en el futuro y como máximo en 24 horas.");
    }

    // Repetir el registro no es un error (reintento de red), pero tampoco cambia el plazo.
    const nueva = await repo.registrarInvitacion(vinculoId, solicitud.expiraEn, t);
    return c.json({ ok: true }, nueva ? 201 : 200);
  });

  app.put("/api/circulo/:vinculoId", async (c) => {
    const { sesion, vinculoId } = accesoCirculo(c);
    await cuotaCirculo(c, sesion, "escribir");
    const tokenHash = await hashDeToken(c);

    let cuerpo: unknown;
    try {
      cuerpo = JSON.parse(await leerTexto(c, CIRCULO_API.maxBytesSobre));
    } catch (error) {
      if (error instanceof ErrorHttp) {
        throw error.status === 413
          ? new ErrorHttp("entrada_invalida", "Sobre demasiado grande.", { status: 413 })
          : error;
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
      !B64URL.test(s.datos)
    ) {
      throw new ErrorHttp("entrada_invalida", "Sobre malformado.");
    }

    const pedido =
      typeof s.ttlSegundos === "number" && Number.isFinite(s.ttlSegundos) ? Math.floor(s.ttlSegundos) : 300;
    const ttl = Math.min(CIRCULO_API.ttlMaxSegundos, Math.max(CIRCULO_API.ttlMinSegundos, pedido));
    const t = ahora();
    const sobre: SobreGuardado = { iv: s.iv, datos: s.datos, publicadoEn: t, expiraEn: t + ttl * 1000 };

    const resultado = await repo.guardarSobre(vinculoId, sobre, tokenHash, t);
    if (resultado !== "ok") throw errorDeBuzon(resultado);

    // `efimero` solo avisaba de que el respaldo era memoria sin KV: aqui siempre es la base.
    return c.json({ ok: true, efimero: false });
  });

  app.get("/api/circulo/:vinculoId", async (c) => {
    const { sesion, vinculoId } = accesoCirculo(c);
    await cuotaCirculo(c, sesion, "leer");

    const { sobre, revocado } = await repo.leerSobre(vinculoId, ahora());
    const cuerpo: RespuestaLeerSobre = {
      ok: true,
      sobre: sobre ? { iv: sobre.iv, datos: sobre.datos } : null,
      revocado,
      efimero: false,
    };
    // El observador re-consulta cada 20 s; nada de caches intermedios.
    return c.json(cuerpo, 200, { "Cache-Control": "no-store" });
  });

  app.delete("/api/circulo/:vinculoId", async (c) => {
    const { sesion, vinculoId } = accesoCirculo(c);
    await cuotaCirculo(c, sesion, "escribir");
    const tokenHash = await hashDeToken(c);

    const resultado = await repo.revocarBuzon(vinculoId, tokenHash, ahora());
    if (resultado === "token_invalido") throw errorDeBuzon("token_invalido");
    if (resultado === "no_existe") {
      throw new ErrorHttp("no_encontrado", "No hay nada compartido en ese vínculo.");
    }
    return c.json({ ok: true });
  });

  return app;
}
