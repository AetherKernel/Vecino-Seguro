import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { borrarDelTelefono, haySesionAbierta, TELEFONO_SIN_BORRAR, terminarBorrado } from "./borrado-cuenta";
import { CABEZA_INICIAL } from "./registro/cadena-local";
import type { EstadoLocal, ReporteLocal } from "./registro/local";
import { crearAdaptadorSimulado } from "./registro/simulado";
import type { Identidad } from "./tipos";

function pasos(
  cerrarSesion: (() => Promise<unknown>) | null,
  revocar: () => Promise<unknown> = () => Promise.resolve(),
  sePuedeBorrar = true,
) {
  const orden: string[] = [];
  return {
    orden,
    pasos: {
      revocarVinculos: () => {
        orden.push("revocar");
        return revocar();
      },
      vaciarCirculo: () => void orden.push("circulo"),
      borrarLocales: () => {
        orden.push("locales");
        return sePuedeBorrar;
      },
      cerrarSesion: cerrarSesion
        ? () => {
            orden.push("sesion");
            return cerrarSesion();
          }
        : null,
      irAListo: () => void orden.push("listo"),
    },
  };
}

describe("terminarBorrado", () => {
  it("corta los vínculos, vacía el Círculo en memoria y borra antes de cerrar la sesión", async () => {
    const { orden, pasos: p } = pasos(() => Promise.resolve());
    expect(await terminarBorrado(p)).toBe("listo");
    expect(orden).toEqual(["revocar", "circulo", "locales", "sesion"]);
  });

  it("sin sesión borra y va a la pantalla final", async () => {
    const { orden, pasos: p } = pasos(null);
    expect(await terminarBorrado(p)).toBe("listo");
    expect(orden).toEqual(["revocar", "circulo", "locales", "listo"]);
  });

  it("si no se puede cerrar la sesión lo dice en vez de quedarse en «Borrando…»", async () => {
    const { orden, pasos: p } = pasos(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(await terminarBorrado(p)).toBe("sesion_abierta");
    expect(orden).toEqual(["revocar", "circulo", "locales", "sesion"]);
  });

  it.each([
    ["con sesión", () => Promise.resolve()],
    ["sin sesión", null],
  ])("si el navegador no deja borrar, %s no cierra nada ni llega a «Listo»", async (_caso, cerrar) => {
    const { orden, pasos: p } = pasos(cerrar, undefined, false);
    expect(await terminarBorrado(p)).toBe("sin_borrar");
    expect(orden).toEqual(["revocar", "circulo", "locales"]);
    expect(TELEFONO_SIN_BORRAR).toContain("no nos dejó borrar");
  });
});

describe("terminarBorrado: cortar los vínculos no impide borrar", () => {
  it("si el canal falla, sigue", async () => {
    const { orden, pasos: p } = pasos(null, () => Promise.reject(new TypeError("Failed to fetch")));
    expect(await terminarBorrado(p)).toBe("listo");
    expect(orden).toEqual(["revocar", "circulo", "locales", "listo"]);
  });

  it("si el canal no responde, espera unos segundos y sigue", async () => {
    vi.useFakeTimers();
    try {
      const { orden, pasos: p } = pasos(null, () => new Promise(() => undefined));
      const fin = terminarBorrado(p);
      await vi.advanceTimersByTimeAsync(4_900);
      expect(orden).toEqual(["revocar"]);
      await vi.advanceTimersByTimeAsync(200);
      expect(await fin).toBe("listo");
      expect(orden).toEqual(["revocar", "circulo", "locales", "listo"]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("haySesionAbierta: preguntar otra vez antes de borrar sin entrar", () => {
  it("solo dice que sí con una sesión; sin ella o si falla la red, se puede seguir", async () => {
    expect(await haySesionAbierta(async () => ({ user: {} }))).toBe(true);
    expect(await haySesionAbierta(async () => null)).toBe(false);
    expect(await haySesionAbierta(() => Promise.reject(new TypeError("Failed to fetch")))).toBe(false);
  });

  it("si nadie responde, no deja a la persona esperando", async () => {
    vi.useFakeTimers();
    try {
      const respuesta = haySesionAbierta(() => new Promise(() => undefined));
      await vi.advanceTimersByTimeAsync(5_000);
      expect(await respuesta).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("con sesión se recarga sin borrar, y un error no deja la pantalla en «Borrando…»", () => {
    const f = readFileSync(
      new URL("../components/cuenta/BorrarSoloTelefono.tsx", import.meta.url),
      "utf8",
    ).replaceAll("\r\n", "\n");
    expect(f).toMatch(
      /if \(await haySesionAbierta\(getSession\)\) \{[^}]*window\.location\.reload\(\);\s*return;\s*\}\s*const fin = await terminarBorrado/,
    );
    expect(f).toMatch(/\} catch \{\s*setProblema\([^)]*\);\s*\}\s*setBorrando\(false\);/);
  });
});

describe("repetir el borrado cuando no se pudo cerrar la sesión", () => {
  it("con el adaptador de verdad, los reportes del alias no vuelven al teléfono", async () => {
    const CUENTA: Identidad = { direccion: "0xaaa", seudonimo: "cuenta", creadoEn: 0, simulado: true };
    const reporte = (id: string, autorDireccion: string) =>
      ({ id, autorDireccion, corroboradores: [], esSemilla: false, contentHash: "0x1" }) as unknown as ReporteLocal;
    let guardado: EstadoLocal | null = {
      reportes: [reporte("mio", "0xaaa"), reporte("alias", "0xccc"), reporte("madre", "0xbbb")],
      cabeza: CABEZA_INICIAL,
    };
    const almacen = {
      cargar: () => guardado,
      guardar: (e: EstadoLocal) => void (guardado = e),
      limpiar: () => void (guardado = null),
    };
    const registro = crearAdaptadorSimulado({ almacen });
    const borrar = async (alias: string | undefined) => {
      await registro.borrarMisDatos(CUENTA);
      borrarDelTelefono({
        registro: almacen,
        conSesion: true,
        propias: [CUENTA.direccion, alias],
        borrarTodo: () => {
          guardado = null;
          return true;
        },
        olvidarMemoria: () => registro.olvidarMemoria?.(),
      });
      return (guardado as EstadoLocal | null)?.reportes.map((r) => r.id);
    };
    expect(await borrar("0xccc")).toEqual(["madre"]);
    // La segunda vez el alias ya no está en el teléfono: nadie sabe que ese reporte era suyo.
    expect(await borrar(undefined)).toEqual(["madre"]);
  });
});

describe("borrarDelTelefono", () => {
  const HIJO = "0xAAA";
  const MADRE = "0xBBB";
  const ALIAS_LOCAL = "0xCCC";
  const reporte = (id: string, autorDireccion: string, extra: Partial<ReporteLocal> = {}) =>
    ({ id, autorDireccion, corroboradores: [], esSemilla: false, ...extra }) as unknown as ReporteLocal;

  function telefono(reportes: ReporteLocal[]) {
    let guardado: EstadoLocal | null = {
      reportes,
      cabeza: CABEZA_INICIAL,
      consentimientos: {
        "0xaaa": { versionTerminos: "x" } as never,
        "0xbbb": { versionTerminos: "x" } as never,
      },
    };
    const borrar = (conSesion: boolean, sePuede = true) =>
      borrarDelTelefono({
        registro: { cargar: () => guardado, guardar: (e) => void (guardado = e) },
        conSesion,
        propias: [HIJO, ALIAS_LOCAL, undefined],
        borrarTodo: () => {
          if (sePuede) guardado = null;
          return sePuede;
        },
        olvidarMemoria: () => undefined,
      });
    return { borrar, leer: () => guardado };
  }

  it("en un teléfono compartido se quedan los reportes de la otra cuenta, sin rastro de quien borra", () => {
    const t = telefono([
      reporte("madre", MADRE, { corroboradores: ["0xaaa", "0xddd"] }),
      reporte("hijo", "0xaaa"),
      reporte("alias", ALIAS_LOCAL),
      reporte("demo", "0xeee", { esSemilla: true }),
    ]);
    t.borrar(true);
    expect(t.leer()?.reportes.map((r) => r.id)).toEqual(["madre"]);
    expect(t.leer()?.reportes[0]?.corroboradores).toEqual(["0xddd"]);
    expect(Object.keys(t.leer()?.consentimientos ?? {})).toEqual(["0xbbb"]);
  });

  it("dice si el navegador dejó borrar; si no, no repone nada encima", () => {
    const t = telefono([reporte("madre", MADRE), reporte("hijo", HIJO)]);
    expect(t.borrar(true, false)).toBe(false);
    expect(t.leer()?.reportes.map((r) => r.id)).toEqual(["madre", "hijo"]);
    expect(t.borrar(true)).toBe(true);
  });

  it("si no hay nada de nadie más, no queda nada (V2-001)", () => {
    const t = telefono([reporte("hijo", HIJO), reporte("demo", "0xeee", { esSemilla: true })]);
    t.borrar(true);
    expect(t.leer()).toBeNull();
  });

  it("sin sesión el teléfono es de una sola persona: se va todo", () => {
    const t = telefono([reporte("de-otro-alias", MADRE)]);
    t.borrar(false);
    expect(t.leer()).toBeNull();
  });
});
