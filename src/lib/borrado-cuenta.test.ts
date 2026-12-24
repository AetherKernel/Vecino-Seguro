import { describe, expect, it } from "vitest";
import { borrarDelTelefono, terminarBorrado } from "./borrado-cuenta";
import { CABEZA_INICIAL } from "./registro/cadena-local";
import type { EstadoLocal, ReporteLocal } from "./registro/local";

function pasos(cerrarSesion: (() => Promise<unknown>) | null) {
  const orden: string[] = [];
  return {
    orden,
    pasos: {
      vaciarCirculo: () => void orden.push("circulo"),
      borrarLocales: () => void orden.push("locales"),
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
  it("vacía el Círculo en memoria antes de borrar, y borra antes de tocar la red", async () => {
    const { orden, pasos: p } = pasos(() => Promise.resolve());
    expect(await terminarBorrado(p)).toBe("listo");
    expect(orden).toEqual(["circulo", "locales", "sesion"]);
  });

  it("sin sesión borra y va a la pantalla final", async () => {
    const { orden, pasos: p } = pasos(null);
    expect(await terminarBorrado(p)).toBe("listo");
    expect(orden).toEqual(["circulo", "locales", "listo"]);
  });

  it("si no se puede cerrar la sesión lo dice en vez de quedarse en «Borrando…»", async () => {
    const { orden, pasos: p } = pasos(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(await terminarBorrado(p)).toBe("sesion_abierta");
    expect(orden).toEqual(["circulo", "locales", "sesion"]);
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
