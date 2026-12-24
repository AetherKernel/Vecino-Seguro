import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  esReciente,
  leerPuntoAhora,
  NO_SABEMOS_DONDE_ESTAS,
  PUNTO_RECIENTE_MS,
  puntoParaConfirmar,
  puntoReciente,
} from "./punto-para-reportar";

const AHORA = 1_000_000_000;
const AQUI = { lat: -12.04, lng: -77.04 };
const ALLA = { lat: -12.1, lng: -77.1 };
const leido = (haceMs: number, sinLecturaDesde: number | null = null) => ({
  coordenada: AQUI,
  actualizadoEn: AHORA - haceMs,
  sinLecturaDesde,
});

describe("puntoReciente", () => {
  it("vale hasta 3 minutos, y no si se quitó el permiso o el GPS lleva un minuto fallando", () => {
    expect(puntoReciente(leido(PUNTO_RECIENTE_MS), AHORA)).toBe(AQUI);
    expect(puntoReciente(leido(PUNTO_RECIENTE_MS + 1), AHORA)).toBeNull();
    expect(puntoReciente(leido(1_000, 0), AHORA)).toBeNull();
    expect(puntoReciente(leido(90_000, AHORA - 60_000), AHORA)).toBeNull();
    expect(puntoReciente(leido(90_000, AHORA - 10_000), AHORA)).toBe(AQUI);
    expect(puntoReciente({ coordenada: null, actualizadoEn: null, sinLecturaDesde: null }, AHORA)).toBeNull();
    expect(esReciente(null, AHORA)).toBe(false);
  });
});

describe("puntoParaConfirmar", () => {
  it("con un punto reciente no pide otro", async () => {
    const leer = vi.fn(async () => ALLA);
    expect(await puntoParaConfirmar(leido(1_000), AHORA, leer)).toBe(AQUI);
    expect(leer).not.toHaveBeenCalled();
  });

  it("con uno viejo lee dónde está ahora; si no puede, no usa el viejo", async () => {
    const viejo = leido(20 * 60_000);
    expect(await puntoParaConfirmar(viejo, AHORA, async () => ALLA)).toBe(ALLA);
    expect(await puntoParaConfirmar(viejo, AHORA, () => Promise.reject(new Error("timeout")))).toBe("sin_lectura");
  });

  it("si nunca se dio la ubicación no la pide por su cuenta", async () => {
    const leer = vi.fn(async () => ALLA);
    const nada = { coordenada: null, actualizadoEn: null, sinLecturaDesde: null };
    expect(await puntoParaConfirmar(nada, AHORA, leer)).toBeNull();
    expect(leer).not.toHaveBeenCalled();
  });
});

describe("leerPuntoAhora", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("da el punto o falla, y no espera más de 10 s", async () => {
    const pedir = vi.fn((bien: (p: unknown) => void) => bien({ coords: { latitude: 1, longitude: 2 } }));
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: pedir } });
    expect(await leerPuntoAhora()).toEqual({ lat: 1, lng: 2 });
    expect(pedir.mock.calls[0]).toMatchObject([{}, {}, { timeout: 10_000 }]);
    vi.stubGlobal("navigator", {
      geolocation: { getCurrentPosition: (_bien: unknown, mal: (e: unknown) => void) => mal({ code: 3 }) },
    });
    await expect(leerPuntoAhora()).rejects.toEqual({ code: 3 });
    // Un navegador sin ubicación también cuenta como «no se pudo».
    vi.stubGlobal("navigator", {});
    await expect(leerPuntoAhora()).rejects.toThrow();
  });
});

describe("las pantallas no usan un punto viejo sin decirlo", () => {
  const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8").replaceAll("\r\n", "\n");

  it("Reportar toma el punto compartido solo si es reciente, y si falla la lectura lo dice", () => {
    const f = leer("../components/reportar/FlujoReporte.tsx");
    expect(f).toContain("const punto = puntoReciente(compartida, Date.now());");
    expect(f).not.toContain("setCoordenada(compartida.coordenada)");
    // Al fallar, el punto que quede en pantalla tiene que ser reciente y con permiso.
    expect(f).toMatch(/if \(sinPermiso \|\| !esReciente\(leidoEn\.current, Date\.now\(\)\)\) \{\s*setCoordenada\(null\);/);
    expect(f).toMatch(/\) : coordenada \? \(\s*<>\s*\{estadoGps === "error" \? \(\s*<div role="alert"/);
    expect(f).toMatch(/Si ya te moviste, toca\s+«Reintentar GPS» antes de publicar/);
  });

  it("al confirmar un aviso ajeno, sin lectura nueva no se manda nada", () => {
    const f = leer("../components/proveedores/AppProvider.tsx");
    expect(f).toMatch(
      /if \(punto === "sin_lectura"\) return \{ ok: false, mensaje: NO_SABEMOS_DONDE_ESTAS \};\s*const resultado = await registro\.corroborar\(idReporte, punto, identidad\)/,
    );
    expect(leer("../components/reportes/HojaDetalle.tsx")).toContain("Yo también lo vi");
    expect(NO_SABEMOS_DONDE_ESTAS).toContain("«Yo también lo vi»");
  });
});
