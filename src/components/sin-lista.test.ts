import { readFileSync } from "node:fs";
import { createElement, type EffectCallback } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIG } from "@/lib/config";
import type { Reporte } from "@/lib/tipos";
import { MiZona } from "./inicio/MiZona";
import { PortalMapa } from "./inicio/PortalMapa";
import { ResumenRed } from "./inicio/ResumenRed";

/** V2-092: si la lista de avisos nunca llegó, ninguna pantalla puede decir «no hay» ni «0». */
const s = vi.hoisted(() => ({ app: {} as Record<string, unknown>, efectos: 0 }));

// Sin DOM no hay efectos: los del primer dibujo se corren aquí, para que «Tu zona» lea el distrito guardado.
vi.mock("react", async (original) => {
  const real = await original<typeof import("react")>();
  return { ...real, useEffect: (f: EffectCallback) => void (s.efectos-- > 0 && f()) };
});
vi.mock("@/components/proveedores/AppProvider", () => ({ useApp: () => s.app }));
vi.mock("@/components/proveedores/UbicacionProvider", () => ({
  useUbicacion: () => ({ coordenada: null, estado: "inactiva", solicitar: () => {} }),
}));
vi.mock("@/lib/zona-elegida", () => ({
  leerZonaElegida: () => "Miraflores",
  guardarZonaElegida: () => {},
  alCambiarZonaElegida: () => () => {},
}));

const aviso = {
  id: "r1",
  categoria: "infraestructura",
  coordenada: { lat: -12.121, lng: -77.03 },
  creadoEn: Date.now() - 3_600_000,
  corroboraciones: 0,
  zonaId: "z",
  zonaNombre: "Miraflores",
  esSemilla: false,
} as unknown as Reporte;

const app = (cambios: Record<string, unknown>) => {
  s.app = { reportes: [], cargando: false, errorRed: null, sinLista: false, recargarReportes: async () => {}, ...cambios };
};
const SIN_LISTA = { errorRed: "No pudimos comunicarnos con la red de vecinos.", sinLista: true };

function pintar(ruta: "MiZona" | "ResumenRed" | "PortalMapa") {
  s.efectos = 3; // foco, distrito guardado y GPS
  return renderToStaticMarkup(createElement({ MiZona, ResumenRed, PortalMapa }[ruta]));
}

describe("sin la lista de avisos no se afirma nada (V2-092)", () => {
  const modo = CONFIG.modoRegistro;
  beforeEach(() => {
    (CONFIG as { modoRegistro: string }).modoRegistro = "api";
    return () => void ((CONFIG as { modoRegistro: string }).modoRegistro = modo);
  });

  it("«Tu zona» dice que no pudo cargar y ofrece «Reintentar»", () => {
    app(SIN_LISTA);
    const html = pintar("MiZona");
    expect(html).toContain("Tu zona: Miraflores");
    expect(html).not.toMatch(/no hay avisos|no haya avisos/i);
    expect(html).toMatch(/role="alert"[^>]*>No pudimos cargar los avisos\./);
    expect(html).toContain("Reintentar</button>");
  });

  it("tampoco cuenta lo que se acaba de publicar como si fuera toda la zona", () => {
    app({ ...SIN_LISTA, reportes: [aviso] });
    expect(pintar("MiZona")).not.toContain("Hay 1 aviso");
  });

  it("con la lista vacía de verdad lo sigue diciendo, también si después falla una lectura", () => {
    for (const errorRed of [null, "Sin conexión"]) {
      app({ errorRed });
      const html = pintar("MiZona");
      expect(html).toContain("No hay avisos de vecinos en tu zona en los últimos 7 días.");
      expect(html).not.toContain("Reintentar");
    }
  });

  it("con avisos los cuenta, también si después falla una lectura", () => {
    for (const errorRed of [null, "Sin conexión"]) {
      app({ errorRed, reportes: [aviso] });
      expect(pintar("MiZona")).toContain("Hay 1 aviso esta semana.");
    }
  });

  it("sin servidor queda igual", () => {
    (CONFIG as { modoRegistro: string }).modoRegistro = "simulado";
    app({});
    expect(pintar("MiZona")).toContain("Hoy solo vemos los avisos guardados en tu teléfono.");
  });

  it("los contadores y el portal del mapa no muestran ceros ni invitan a estrenar la red", () => {
    app(SIN_LISTA);
    expect(pintar("ResumenRed")).not.toMatch(/>0</);
    expect(pintar("PortalMapa")).not.toContain("Estrena la red");
    app({});
    expect(pintar("ResumenRed")).toMatch(/>0</);
    expect(pintar("PortalMapa")).toContain("Estrena la red");
  });

  it("los filtros y el título del Mapa no cuentan lo que no llegó, tampoco mientras carga (R-48)", () => {
    const mapa = readFileSync("src/components/mapa/MapaReportes.tsx", "utf8");
    expect(mapa).toContain("const conteo = (n: number) => (cargando || sinLista ? undefined : n);");
    // Lo que cuentan los chips pasa siempre por ahí; los sismos, por su propia lista.
    expect([...mapa.matchAll(/\bcuenta: ([^,}\n]+)/g)].map((m) => m[1]!.trim())).toEqual([
      "conteo(totales.todo)",
      "conteo(totales[c.id])",
      "conteo(visibles.length)",
      "sismos.sismos.length || undefined",
    ]);
    // Ningún otro número entre paréntesis sale de los avisos sin pasar por ahí.
    expect(mapa).not.toMatch(/\(\$\{(?:totales|total|visibles)\b/);
    expect(mapa).toMatch(
      /conteo\(visibles\.length\) === undefined\s*\? "Avisos"\s*: `\$\{visibles\.length\} aviso\$\{visibles\.length === 1 \? "" : "s"\}`/,
    );
  });
});
