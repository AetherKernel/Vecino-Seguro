import { describe, expect, it, vi } from "vitest";
import { CABECERA_ENVIO, LIMITES_API, VERSION_TERMINOS, type ReportePublico } from "../api/contrato";
import type { Identidad } from "../tipos";
import { crearAdaptadorApi, reporteDesdeApi } from "./api";

const AHORA = 1_754_500_000_000;
const IDENTIDAD: Identidad = {
  seudonimo: "vecino-0001",
  direccion: `0x${"a".repeat(40)}`,
  creadoEn: AHORA,
  simulado: true,
};

const publico = (over: Partial<ReportePublico> = {}): ReportePublico => ({
  id: "r1",
  categoria: "infraestructura",
  descripcion: "Poste sin luz",
  coordenada: { lat: -12.0464, lng: -77.0428 },
  zonaId: "z1",
  zonaNombre: "Cercado de Lima",
  creadoEn: AHORA - 1000,
  autorSeudonimo: "vecino-0002",
  contentHash: `0x${"1".repeat(64)}`,
  evidenciaCid: null,
  corroboraciones: 2,
  oculto: false,
  registro: {
    secuencia: 7,
    hashEntrada: `0x${"2".repeat(64)}`,
    hashAnterior: `0x${"3".repeat(64)}`,
    registradoEn: AHORA - 1000,
    simulado: false,
  },
  esMio: false,
  corroboradoPorMi: true,
  ...over,
});

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

function crear(respuesta: Response | Error) {
  const fetchFn = vi.fn<typeof fetch>(async () => {
    if (respuesta instanceof Error) throw respuesta;
    return respuesta.clone();
  });
  return { adaptador: crearAdaptadorApi({ fetchFn, ahora: () => AHORA }), fetchFn };
}

const llamada = (fetchFn: ReturnType<typeof crear>["fetchFn"]) => {
  const [url, init] = fetchFn.mock.calls[0] ?? [];
  return { url: String(url), init: init as RequestInit };
};

describe("adaptador api", () => {
  it("se declara real", () => {
    const { adaptador } = crear(json({}));
    expect(adaptador.id).toBe("api");
    expect(adaptador.simulado).toBe(false);
  });

  it("lista pidiendo la ventana maxima y el limite del contrato", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true, reportes: [publico()] }));
    const r = await adaptador.listarReportes(null);

    const { url, init } = llamada(fetchFn);
    expect(url).toBe(`/api/reportes?desde=${AHORA - LIMITES_API.ventanaListadoMaxMs}&limite=${LIMITES_API.listadoMax}`);
    expect(init.method).toBe("GET");
    expect(r.ok && r.reportes).toHaveLength(1);
  });

  it("convierte ReportePublico en Reporte sin inventar direcciones", () => {
    const r = reporteDesdeApi(publico({ evidenciaCid: "bafy123" }));
    expect(r.corroboraciones).toBe(2);
    expect(r.corroboradoPorMi).toBe(true);
    expect(r.registro.secuencia).toBe(7);
    expect(r.evidencia?.cid).toBe("bafy123");
    expect(r.evidencia?.miniatura).toBeNull();
    expect(r.esSemilla).toBe(false);
    expect("autorDireccion" in r).toBe(false);
  });

  it("ignora elementos del listado que no tienen forma de reporte", async () => {
    const { adaptador } = crear(json({ ok: true, reportes: [publico(), { x: 1 }, null] }));
    const r = await adaptador.listarReportes(null);
    expect(r.ok && r.reportes).toHaveLength(1);
  });

  it("publica solo lo que el contrato admite: nunca la miniatura ni la identidad", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true, reporte: publico({ esMio: true }), corroboro: ["a", 3, "b"] }));
    const r = await adaptador.publicarReporte(
      {
        categoria: "infraestructura",
        descripcion: "Poste sin luz",
        coordenada: { lat: -12.0464, lng: -77.0428 },
        zonaNombreManual: null,
        evidencia: { cid: "bafy", bytes: 10 },
        miniatura: "data:image/jpeg;base64,AAAA",
      },
      IDENTIDAD,
    );

    const { url, init } = llamada(fetchFn);
    expect(url).toBe("/api/reportes");
    expect(init.method).toBe("POST");
    const cuerpo = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(Object.keys(cuerpo).sort()).toEqual(
      ["categoria", "coordenada", "descripcion", "evidencia", "zonaNombreManual"].sort(),
    );
    expect(String(init.body)).not.toContain("AAAA");
    expect(String(init.body)).not.toContain(IDENTIDAD.direccion);
    expect(r.ok && r.corroboro).toEqual(["a", "b"]);
    expect(r.ok && r.reporte.esMio).toBe(true);
  });

  describe("reintento de un envio sin respuesta (ADR-157)", () => {
    const AVISO = {
      categoria: "infraestructura" as const,
      descripcion: "Poste sin luz",
      coordenada: { lat: -12.046, lng: -77.043 },
      zonaNombreManual: null,
      evidencia: null,
    };
    const PERDIDA = () => {
      throw new TypeError("Failed to fetch");
    };
    const PUBLICADO = () => json({ ok: true, reporte: publico({ esMio: true }), corroboro: [] });
    const rechazo = (codigo: string) => () =>
      json({ ok: false, codigo, mensaje: "No.", proximoPermitidoEn: null }, 429);

    /** Cada llamada gasta una respuesta; `envios` son los identificadores que salieron. */
    function conRespuestas(...respuestas: (() => Response)[]) {
      let t = AHORA;
      const fetchFn = vi.fn<typeof fetch>(async () => (respuestas.shift() ?? PERDIDA)());
      const adaptador = crearAdaptadorApi({ fetchFn, ahora: () => t });
      return {
        adaptador,
        avanzar: (ms: number) => (t += ms),
        envios: () => fetchFn.mock.calls.map(([, init]) => new Headers(init?.headers).get(CABECERA_ENVIO)),
      };
    }

    it("repite el identificador y, con la respuesta en la mano, lo suelta", async () => {
      const { adaptador, envios } = conRespuestas(PERDIDA, PUBLICADO, PUBLICADO);
      expect(adaptador.esReintento?.(AVISO, IDENTIDAD)).toBe(false);
      expect((await adaptador.publicarReporte(AVISO, IDENTIDAD)).ok).toBe(false);
      expect(adaptador.esReintento?.(AVISO, IDENTIDAD)).toBe(true);
      expect((await adaptador.publicarReporte(AVISO, IDENTIDAD)).ok).toBe(true);
      expect(adaptador.esReintento?.(AVISO, IDENTIDAD)).toBe(false);
      await adaptador.publicarReporte(AVISO, IDENTIDAD);

      const [uno, dos, tres] = envios();
      expect(uno).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
      expect(dos).toBe(uno);
      expect(tres).not.toBe(uno);
    });

    it("dos toques seguidos son el mismo envio", async () => {
      const { adaptador, envios } = conRespuestas(PUBLICADO, PUBLICADO);
      await Promise.all([adaptador.publicarReporte(AVISO, IDENTIDAD), adaptador.publicarReporte(AVISO, IDENTIDAD)]);
      expect(new Set(envios()).size).toBe(1);
    });

    it("sigue siendo el mismo si el GPS paso a la cuadricula de al lado o si el servidor pidio esperar un momento", async () => {
      const { adaptador, envios } = conRespuestas(PERDIDA, rechazo("limite_tasa"), PUBLICADO);
      await adaptador.publicarReporte(AVISO, IDENTIDAD);
      await adaptador.publicarReporte({ ...AVISO, coordenada: { lat: -12.047, lng: -77.044 } }, IDENTIDAD);
      await adaptador.publicarReporte(AVISO, IDENTIDAD);
      expect(new Set(envios()).size).toBe(1);
    });

    it("si el servidor lo rechazo por los limites, ya no es un envio sin respuesta", async () => {
      const { adaptador } = conRespuestas(rechazo("zona_en_espera"));
      await adaptador.publicarReporte(AVISO, IDENTIDAD);
      expect(adaptador.esReintento?.(AVISO, IDENTIDAD)).toBe(false);
    });

    it.each([
      ["otro texto", { descripcion: "Bache" }],
      ["otra categoria", { categoria: "actividad_sospechosa" as const }],
      ["otro lugar, a mas de 300 m", { coordenada: { lat: -12.049, lng: -77.043 } }],
      ["otra zona elegida a mano", { zonaNombreManual: "Breña" }],
    ])("un aviso con %s lleva su propio identificador", async (_nombre, cambio) => {
      const { adaptador, envios } = conRespuestas(PERDIDA, PUBLICADO);
      await adaptador.publicarReporte(AVISO, IDENTIDAD);
      expect(adaptador.esReintento?.({ ...AVISO, ...cambio }, IDENTIDAD)).toBe(false);
      await adaptador.publicarReporte({ ...AVISO, ...cambio }, IDENTIDAD);
      expect(new Set(envios()).size).toBe(2);
    });

    it("no se reconoce con otra cuenta ni pasados los 15 minutos", async () => {
      const { adaptador, avanzar } = conRespuestas(PERDIDA);
      await adaptador.publicarReporte(AVISO, IDENTIDAD);
      expect(adaptador.esReintento?.(AVISO, { ...IDENTIDAD, direccion: `0x${"b".repeat(40)}` })).toBe(false);
      avanzar(15 * 60_000 - 1);
      expect(adaptador.esReintento?.(AVISO, IDENTIDAD)).toBe(true);
      avanzar(1);
      expect(adaptador.esReintento?.(AVISO, IDENTIDAD)).toBe(false);
    });
  });

  it("corrobora enviando la ubicacion al reporte correcto, redondeada a ~110 m (ADR-115)", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true, reporte: publico() }));
    // El GPS entrega la posicion exacta; al servidor solo llega redondeada.
    const r = await adaptador.corroborar("a/b", { lat: -12.046412, lng: -77.042838 }, IDENTIDAD);

    const { url, init } = llamada(fetchFn);
    expect(url).toBe("/api/reportes/a%2Fb/corroboraciones");
    expect(JSON.parse(String(init.body))).toEqual({ ubicacion: { lat: -12.046, lng: -77.043 } });
    expect(r.ok).toBe(true);
  });

  it("sin ubicacion manda null, no una coordenada inventada", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true, reporte: publico() }));
    await adaptador.corroborar("r1", null, IDENTIDAD);
    expect(JSON.parse(String(llamada(fetchFn).init.body))).toEqual({ ubicacion: null });
  });

  it("borra un reporte", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true }));
    const r = await adaptador.borrarReporte("r1", IDENTIDAD);
    expect(llamada(fetchFn).init.method).toBe("DELETE");
    expect(llamada(fetchFn).url).toBe("/api/reportes/r1");
    expect(r.ok).toBe(true);
  });

  it("traduce el error del servidor con su mensaje y la hora de reintento", async () => {
    const { adaptador } = crear(
      json(
        { ok: false, codigo: "zona_en_espera", mensaje: "Espera un poco.", proximoPermitidoEn: AHORA + 5000 },
        429,
      ),
    );
    const r = await adaptador.corroborar("r1", null, IDENTIDAD);
    expect(r).toEqual({ ok: false, codigo: "zona_en_espera", mensaje: "Espera un poco.", proximoPermitidoEn: AHORA + 5000 });
  });

  it("tras un cambio propio pide la lista recien leida durante 10 s, y despues ya no (ADR-155)", async () => {
    let ahora = AHORA;
    const urls: string[] = [];
    const adaptador = crearAdaptadorApi({
      ahora: () => ahora,
      fetchFn: async (url, init) => {
        if (init?.method === "GET") urls.push(String(url));
        return json(init?.method === "GET" ? { ok: true, reportes: [] } : { ok: true });
      },
    });
    await adaptador.listarReportes(null);
    await adaptador.borrarReporte("r1", IDENTIDAD);
    ahora += 9_000;
    await adaptador.listarReportes(null);
    ahora += 1_000;
    await adaptador.listarReportes(null);
    expect(urls.map((u) => u.endsWith("&reciente=1"))).toEqual([false, true, false]);
  });

  describe("no vuelve a bajar una lista que no cambió (ADR-164)", () => {
    const lista = (id: string, version?: string) => ({ ok: true, version, reportes: [publico({ id })] });
    const montar = (...cuerpos: unknown[]) => {
      const versiones: Array<string | null> = [];
      const adaptador = crearAdaptadorApi({
        ahora: () => AHORA,
        fetchFn: async (url) => {
          versiones.push(new URL(String(url), "https://x.test").searchParams.get("version"));
          return json(cuerpos.shift());
        },
      });
      const ids = async () => {
        const r = await adaptador.listarReportes(null);
        return r.ok ? r.reportes.map((x) => x.id) : r.codigo;
      };
      return { ids, versiones };
    };

    it("manda la versión que tiene y, si nada cambió, devuelve la misma lista", async () => {
      const { ids, versiones } = montar(lista("a", "v1"), { ok: true, sinCambios: true }, lista("b", "v2"), { ok: true, sinCambios: true });
      expect([await ids(), await ids(), await ids(), await ids()]).toEqual([["a"], ["a"], ["b"], ["b"]]);
      expect(versiones).toEqual([null, "v1", "v1", "v2"]);
    });

    it("sin cambios entrega otra lista con los mismos avisos: la pantalla se dibuja y «hace 5 min» no se congela", async () => {
      const cuerpos = [lista("a", "v1"), { ok: true, sinCambios: true }];
      const adaptador = crearAdaptadorApi({ ahora: () => AHORA, fetchFn: async () => json(cuerpos.shift()) });
      const [antes, despues] = [await adaptador.listarReportes(null), await adaptador.listarReportes(null)];
      if (!antes.ok || !despues.ok) throw new Error("no se leyó la lista");
      expect(despues.reportes).toEqual(antes.reportes);
      expect(despues.reportes).not.toBe(antes.reportes);
      expect(despues.reportes[0]).toBe(antes.reportes[0]);
    });

    it("dice desde cuándo está completa, también sin cambios; un servidor anterior no lo dice (ADR-170)", async () => {
      const cuerpos = [{ ...lista("a", "v1"), completaDesde: 7 }, { ok: true, sinCambios: true }, { ...lista("b", "v2"), completaDesde: null }, lista("c")];
      const adaptador = crearAdaptadorApi({ ahora: () => AHORA, fetchFn: async () => json(cuerpos.shift()) });
      const desde = async () => {
        const r = await adaptador.listarReportes(null);
        return r.ok ? r.completaDesde : r.codigo;
      };
      expect([await desde(), await desde(), await desde(), await desde()]).toEqual([7, 7, null, undefined]);
    });

    it("trae el corte de cada categoría, también sin cambios; sin él, o si llega mal, no lo inventa (ADR-170)", async () => {
      const cuerpos = [
        { ...lista("a", "v1"), completaDesde: 7, completaDesdePorCategoria: { infraestructura: 7 } },
        { ok: true, sinCambios: true },
        { ...lista("b", "v2"), completaDesde: 7 },
        { ...lista("c", "v3"), completaDesde: 7, completaDesdePorCategoria: { infraestructura: "7" } },
      ];
      const adaptador = crearAdaptadorApi({ ahora: () => AHORA, fetchFn: async () => json(cuerpos.shift()) });
      const cortes = async () => {
        const r = await adaptador.listarReportes(null);
        return r.ok ? r.completaDesdePorCategoria : r.codigo;
      };
      expect([await cortes(), await cortes(), await cortes(), await cortes()]).toEqual([
        { infraestructura: 7 },
        { infraestructura: 7 },
        undefined,
        undefined,
      ]);
    });

    it("con un servidor anterior, que no manda versión, sigue pidiendo la lista entera", async () => {
      const { ids, versiones } = montar(lista("a"), lista("b"));
      expect([await ids(), await ids()]).toEqual([["a"], ["b"]]);
      expect(versiones).toEqual([null, null]);
    });

    it("si se cruzan dos lecturas, «sin cambios» vale para la lista por la que se preguntó", async () => {
      const espera: Array<(r: Response) => void> = [];
      const adaptador = crearAdaptadorApi({ ahora: () => AHORA, fetchFn: () => new Promise((r) => espera.push(r)) });
      const leer = () => adaptador.listarReportes(null).then((r) => r.ok && r.reportes.map((x) => x.id));
      const primera = leer();
      espera[0]?.(json(lista("a", "v1")));
      await primera;
      const [lenta, rapida] = [leer(), leer()];
      espera[2]?.(json(lista("b", "v2")));
      expect(await rapida).toEqual(["b"]);
      espera[1]?.(json({ ok: true, sinCambios: true }));
      expect(await lenta).toEqual(["a"]);
    });

    it("un «sin cambios» que nadie pidió es una respuesta incompleta", async () => {
      expect(await montar({ ok: true, sinCambios: true }).ids()).toBe("sin_conexion");
    });
  });

  it("si no hay red, dice sin_conexion en lugar de lanzar", async () => {
    const { adaptador } = crear(new TypeError("fetch failed"));
    const r = await adaptador.listarReportes(null);
    expect(!r.ok && r.codigo).toBe("sin_conexion");
  });

  it("si el servidor tarda demasiado, no culpa a la conexion del vecino (ADR-153)", async () => {
    const { adaptador } = crear(new DOMException("tiempo agotado", "TimeoutError"));
    const r = await adaptador.listarReportes(null);
    expect(r).toMatchObject({ ok: false, codigo: "sin_conexion" });
    expect(!r.ok && r.mensaje).toContain("tardando en responder");
  });

  it("distingue «no se sabe si salió» de «no salió» (ADR-157)", async () => {
    const publicar = async (respuesta: Response | Error) => {
      const r = await crear(respuesta).adaptador.publicarReporte(
        { categoria: "infraestructura", descripcion: "", coordenada: { lat: -12.046, lng: -77.043 }, zonaNombreManual: null, evidencia: null },
        IDENTIDAD,
      );
      return !r.ok && r.sinRespuesta === true;
    };
    expect(await publicar(new TypeError("fetch failed"))).toBe(true);
    expect(await publicar(new DOMException("tiempo agotado", "TimeoutError"))).toBe(true);
    expect(await publicar(new Response("Gateway Timeout", { status: 504 }))).toBe(true);
    expect(await publicar(json({ ok: true, reporte: null }))).toBe(true);
    for (const codigo of ["zona_en_espera", "limite_horario", "servicio_ocupado", "error_interno"]) {
      expect(await publicar(json({ ok: false, codigo, mensaje: "x", proximoPermitidoEn: null }, 503))).toBe(false);
    }
    expect(await publicar(new Response("Rate exceeded.", { status: 429 }))).toBe(false);
  });

  it("con el servicio lleno dice que hay muchos vecinos, lo diga el backend o Cloud Run (ADR-153)", async () => {
    const mensaje = "Hay muchos vecinos conectados a la vez. Intenta de nuevo en un momento.";
    const backend = json({ ok: false, codigo: "servicio_ocupado", mensaje, proximoPermitidoEn: null }, 503);
    for (const respuesta of [backend, new Response("Rate exceeded.", { status: 429 })]) {
      const r = await crear(respuesta).adaptador.listarReportes(null);
      expect(!r.ok && r.mensaje).toBe(mensaje);
    }
  });

  it("una pagina que no es JSON (sin backend) no rompe: sin_conexion con 404", async () => {
    const { adaptador } = crear(new Response("<html>404</html>", { status: 404 }));
    const r = await adaptador.listarReportes(null);
    expect(!r.ok && r.codigo).toBe("sin_conexion");
  });

  it("un 401 sin cuerpo conocido pide entrar con la cuenta", async () => {
    const { adaptador } = crear(new Response("", { status: 401 }));
    const r = await adaptador.borrarReporte("r1", IDENTIDAD);
    expect(!r.ok && r.codigo).toBe("no_autenticado");
  });

  it("una respuesta ok pero incompleta se trata como fallo, no como exito", async () => {
    const { adaptador } = crear(json({ ok: true, reportes: "no es lista" }));
    const r = await adaptador.listarReportes(null);
    expect(r.ok).toBe(false);
  });

  it("descarga mis datos", async () => {
    const datos = {
      ok: true,
      autorSeudonimo: "vecino-0000-0001",
      reportes: [publico()],
      corroboraciones: [],
      denuncias: [],
      consentimiento: null,
    };
    const { adaptador, fetchFn } = crear(json(datos));
    const r = await adaptador.misDatos(IDENTIDAD);
    expect(llamada(fetchFn).url).toBe("/api/mis-datos");
    expect(r.ok && r.datos.autorSeudonimo).toBe("vecino-0000-0001");
  });

  it("borra la cuenta y devuelve los conteos", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true, reportesBorrados: 3, corroboracionesBorradas: 1 }));
    const r = await adaptador.borrarMisDatos(IDENTIDAD);
    expect(llamada(fetchFn).init.method).toBe("DELETE");
    expect(llamada(fetchFn).url).toBe("/api/mis-datos");
    expect(r.ok && [r.reportesBorrados, r.corroboracionesBorradas]).toEqual([3, 1]);
  });

  it("denuncia un aviso con motivo y detalle, sin mandar la identidad", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true, oculto: true }, 201));
    const r = await adaptador.denunciar("a/b", { motivo: "spam", detalle: null }, IDENTIDAD);

    const { url, init } = llamada(fetchFn);
    expect(url).toBe("/api/reportes/a%2Fb/denuncias");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ motivo: "spam", detalle: null });
    expect(r).toEqual({ ok: true, oculto: true });
  });

  it("consulta el consentimiento, tambien cuando no hay ninguno", async () => {
    const { adaptador, fetchFn } = crear(
      json({ ok: true, consentimiento: null, versionVigente: VERSION_TERMINOS }),
    );
    const r = await adaptador.consentimiento(IDENTIDAD);
    expect(llamada(fetchFn).url).toBe("/api/consentimiento");
    expect(r).toEqual({ ok: true, consentimiento: null });
  });

  it("guarda el consentimiento con PUT y devuelve la fecha del servidor", async () => {
    const solicitud = {
      versionTerminos: VERSION_TERMINOS,
      notificaciones: false,
      correoNovedades: true,
    };
    const consentimiento = { ...solicitud, aceptadoEn: AHORA };
    const { adaptador, fetchFn } = crear(
      json({ ok: true, consentimiento, versionVigente: VERSION_TERMINOS }),
    );
    const r = await adaptador.guardarConsentimiento(solicitud, IDENTIDAD);

    const { init } = llamada(fetchFn);
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual(solicitud);
    expect(r).toEqual({ ok: true, consentimiento });
  });

  it("un consentimiento sin forma no se da por bueno", async () => {
    const { adaptador } = crear(json({ ok: true, consentimiento: { versionTerminos: 1 } }));
    const r = await adaptador.consentimiento(IDENTIDAD);
    expect(r.ok).toBe(false);
  });
});
