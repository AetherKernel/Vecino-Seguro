import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { LIMITES_API, type ReporteDeLista, type RespuestaListarReportes } from "../../src/lib/api/contrato";
import { crearAdaptadorApi } from "../../src/lib/registro/api";
import type { IdCategoria } from "../../src/lib/tipos";
import { crearApp } from "./app";
import { MEMORIA_AVISOS_MS } from "./config";
import { CONFIG_BASE, montar, pedir, reporteValido, T0, type Montaje } from "./pruebas/ayudas";

/** La lista de avisos solo viaja entera cuando cambio para quien la pide (ADR-164). */

async function leer(m: Montaje, como?: string, version?: string) {
  const { json } = await pedir(m, "GET", `/api/reportes${version ? `?version=${version}` : ""}`, { como });
  return json as { version: string; sinCambios?: true; reportes: ReporteDeLista[] };
}

async function publicar(m: Montaje, como: string): Promise<string> {
  const r = await pedir(m, "POST", "/api/reportes", { como, cuerpo: reporteValido() });
  return (r.json.reporte as { id: string }).id;
}

describe("version de la lista de avisos", () => {
  it("si nada cambio lo dice sin mandar la lista; sin version, como una app anterior, la manda entera", async () => {
    const m = montar();
    await publicar(m, "ana");
    const { version, reportes } = await leer(m, "beto");
    expect(reportes).toHaveLength(1);
    expect(await leer(m, "beto", version)).toEqual({ ok: true, sinCambios: true });
    m.avanzar(MEMORIA_AVISOS_MS * 10);
    expect(await leer(m, "beto", version)).toEqual({ ok: true, sinCambios: true });
    expect((await leer(m, "beto")).reportes).toHaveLength(1);
    expect((await leer(m, "beto", "inventada")).reportes).toHaveLength(1);
  });

  it("la version de una cuenta no da por buena la lista de otra", async () => {
    const m = montar();
    await publicar(m, "ana");
    const ana = await leer(m, "ana");
    expect(ana.reportes[0]?.esMio).toBe(true);
    for (const otra of ["beto", undefined]) {
      expect((await leer(m, otra, ana.version)).reportes[0]?.esMio).toBe(false);
    }
  });

  it("una confirmacion nueva en un aviso viejo llega a todos, y a quien la hizo con su marca", async () => {
    const m = montar();
    const id = await publicar(m, "ana");
    const antes = await leer(m, "caro");
    await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, {
      como: "beto",
      cuerpo: { ubicacion: reporteValido().coordenada },
    });
    expect((await leer(m, "caro", antes.version)).reportes[0]).toMatchObject({ corroboraciones: 1, corroboradoPorMi: false });
    expect((await leer(m, "beto", antes.version)).reportes[0]).toMatchObject({ corroboraciones: 1, corroboradoPorMi: true });
  });

  it.each(["borrado", "oculto"])("un aviso %s en otra instancia desaparece a los 2 s, como antes", async (caso) => {
    const m = montar();
    const id = await publicar(m, "ana");
    const { version } = await leer(m, "beto");
    const autor = (await m.repo.obtenerReporte(id))?.autorDireccion ?? "";
    if (caso === "borrado") await m.repo.borrarReporte(id, autor, T0);
    else for (const quien of ["0x1", "0x2", "0x3"]) await m.repo.registrarDenuncia(id, quien, "falso_o_enganoso", null, 3, T0);

    m.avanzar(MEMORIA_AVISOS_MS);
    expect((await leer(m, "beto", version)).reportes).toEqual([]);
    // Su autor si sigue viendo el oculto, con la marca.
    expect((await leer(m, "ana")).reportes.map((r) => r.oculto)).toEqual(caso === "oculto" ? [true] : []);
  });

  it("la app contra el servidor: baja la lista una vez y despues solo cuando cambia", async () => {
    const m = montar();
    await publicar(m, "ana");
    const pesos: number[] = [];
    const app = crearAdaptadorApi({
      ahora: () => T0,
      fetchFn: async (url, init) => {
        const r = await m.app.request(String(url), init);
        pesos.push((await r.clone().text()).length);
        return r;
      },
    });
    const cuantos = async () => {
      const r = await app.listarReportes(null);
      return r.ok ? r.reportes.length : r.codigo;
    };
    expect([await cuantos(), await cuantos()]).toEqual([1, 1]);
    m.avanzar(60_000);
    await pedir(m, "POST", "/api/reportes", { como: "beto", cuerpo: reporteValido({ coordenada: { lat: -12.05, lng: -77.1 } }) });
    expect([await cuantos(), await cuantos()]).toEqual([2, 2]);
    expect(pesos.map((p) => p < 50)).toEqual([false, true, false, true]);
  });
});

describe("tope por categoria (ADR-170)", () => {
  /** Un aviso por minuto, del mas viejo al mas nuevo. */
  const llenar = async (m: Montaje, categorias: readonly IdCategoria[]) => {
    for (const [i, categoria] of categorias.entries()) {
      const creadoEn = T0 - (categorias.length - i) * 60_000;
      await m.repo.insertarReporte(
        {
          id: `r${i}`, categoria, descripcion: "", coordenada: { lat: -12.12, lng: -77.03 }, zonaId: "z", zonaNombre: "Miraflores",
          creadoEn, autorDireccion: `0x${i}`, autorSeudonimo: "vecino-0001", contentHash: "0x1", evidenciaCid: null, evidenciaBytes: null,
        },
        creadoEn,
      );
    }
  };
  const listar = async (m: Montaje, consulta: string) => {
    const { json } = await pedir(m, "GET", `/api/reportes?${consulta}`);
    return json as unknown as RespuestaListarReportes;
  };

  it("cientos de sismos no sacan los demas avisos, y dice desde cuando no falta ninguno", async () => {
    const m = montar();
    const tope = LIMITES_API.listadoMax;
    await llenar(m, ["actividad_sospechosa", "infraestructura", ...Array<IdCategoria>(tope + 3).fill("sismo_sentido")]);

    // Lo que pide la app, tambien la que ya estaba abierta.
    const r = await listar(m, `limite=${tope}`);
    expect(r.reportes).toHaveLength(tope + 2);
    expect(r.reportes.slice(-3).map((x) => x.id)).toEqual(["r5", "r1", "r0"]);
    expect(r.completaDesde).toBe(T0 - (tope + 1) * 60_000 + 1);
    // Solo la que se recorto: las otras dos estan enteras.
    expect(r.completaDesdePorCategoria).toEqual({ sismo_sentido: r.completaDesde });
    const app = crearAdaptadorApi({ ahora: () => T0, fetchFn: async (url, init) => m.app.request(String(url), init) });
    const enLaApp = await app.listarReportes(null);
    expect(enLaApp.ok && enLaApp.completaDesdePorCategoria).toEqual(r.completaDesdePorCategoria);
    expect(r.reportes[0]?.registro).toEqual({ secuencia: expect.any(Number), registradoEn: expect.any(Number), simulado: false });
  });

  it("si caben justos estan todos, y solo cuenta lo que se pidio", async () => {
    const m = montar();
    await llenar(m, ["infraestructura", "infraestructura", "actividad_sospechosa"]);
    expect((await listar(m, "limite=2")).completaDesde).toBeNull();
    expect((await listar(m, "limite=1")).completaDesde).toBe(T0 - 3 * 60_000 + 1);
    expect((await listar(m, `limite=1&desde=${T0 - 2 * 60_000}`)).completaDesde).toBeNull();
  });

  it("cada categoria recortada dice desde cuando esta completa ella, y la general es la mas nueva", async () => {
    const m = montar();
    await llenar(m, ["infraestructura", "infraestructura", "actividad_sospechosa", "actividad_sospechosa"]);
    const r = await listar(m, "limite=1");
    expect(r.completaDesdePorCategoria).toEqual({
      infraestructura: T0 - 4 * 60_000 + 1,
      actividad_sospechosa: T0 - 2 * 60_000 + 1,
    });
    expect(r.completaDesde).toBe(T0 - 2 * 60_000 + 1);
    expect((await listar(m, "limite=2")).completaDesdePorCategoria).toEqual({});
  });

  it("si solo cambia una categoria recortada, sin cambiar la lista ni la fecha general, la version cambia", async () => {
    const m = montar();
    await llenar(m, ["infraestructura", "infraestructura", "actividad_sospechosa", "actividad_sospechosa"]);
    const antes = await listar(m, "limite=1");
    await m.repo.borrarReporte("r0", "0x0", T0);
    m.avanzar(MEMORIA_AVISOS_MS);
    const despues = await listar(m, `limite=1&version=${antes.version}`);
    expect([despues.reportes, despues.completaDesde]).toEqual([antes.reportes, antes.completaDesde]);
    expect(despues.completaDesdePorCategoria).toEqual({ actividad_sospechosa: T0 - 2 * 60_000 + 1 });
  });

  it("si solo cambia desde cuando esta completa, la version cambia", async () => {
    const m = montar();
    await llenar(m, ["infraestructura", "infraestructura"]);
    const antes = await listar(m, "limite=1");
    await m.repo.borrarReporte("r0", "0x0", T0);
    m.avanzar(MEMORIA_AVISOS_MS);
    const despues = await listar(m, `limite=1&version=${antes.version}`);
    expect(despues.reportes).toEqual(antes.reportes);
    expect([antes.completaDesde, despues.completaDesde]).toEqual([T0 - 2 * 60_000 + 1, null]);
  });
});

describe("compresion de la lista", () => {
  const pedirLista = async (comprimirLista: boolean, acepta?: string) => {
    const m = montar();
    await publicar(m, "ana");
    const app = crearApp({ repo: m.repo, ahora: () => T0, config: CONFIG_BASE, log: () => {}, comprimirLista });
    return app.request("/api/reportes", { headers: acepta ? { "accept-encoding": acepta } : {} });
  };

  it("comprime para quien lo acepta, sin dejar de prohibir que se guarde", async () => {
    const r = await pedirLista(true, "gzip, deflate, br");
    expect(r.headers.get("content-encoding")).toBe("gzip");
    expect(r.headers.get("cache-control")).toBe("no-store");
    const cuerpo = JSON.parse(gunzipSync(Buffer.from(await r.arrayBuffer())).toString("utf8")) as { reportes: unknown[] };
    expect(cuerpo.reportes).toHaveLength(1);
  });

  it.each([
    [true, undefined],
    [false, "gzip"],
  ])("no comprime si no lo aceptan o si no se pidio (%s, %s)", async (comprimir, acepta) => {
    const r = await pedirLista(comprimir, acepta);
    expect(r.headers.get("content-encoding")).toBeNull();
    expect(((await r.json()) as { reportes: unknown[] }).reportes).toHaveLength(1);
  });
});
