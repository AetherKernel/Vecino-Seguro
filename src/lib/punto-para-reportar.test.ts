import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CONFIRMAR_SIN_LECTURA,
  CONFIRMAR_SIN_PERMISO,
  esReciente,
  leerPunto,
  MARGEN_PARA_CONFIRMAR_M,
  PUNTO_RECIENTE_MS,
  puntoParaConfirmar,
  puntoReciente,
} from "./punto-para-reportar";

const AHORA = 1_000_000_000;
const AQUI = { lat: -12.04, lng: -77.04 };
const ALLA = { lat: -12.1, lng: -77.1 };
const leido = (haceMs: number, sinLecturaDesde: number | null = null) => ({
  coordenada: AQUI,
  precisionM: 12 as number | null,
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
  const lectura = (precisionM: number | null = 10) => async () => ({
    coordenada: ALLA,
    precisionM,
    leidoEn: AHORA,
  });

  it("con un punto reciente no pide otro", async () => {
    const leer = vi.fn(lectura());
    expect(await puntoParaConfirmar(leido(1_000), AHORA, leer)).toEqual({ punto: AQUI });
    expect(leer).not.toHaveBeenCalled();
  });

  it("con uno viejo lee dónde está ahora; si no puede, no usa el viejo", async () => {
    const viejo = leido(20 * 60_000);
    expect(await puntoParaConfirmar(viejo, AHORA, lectura())).toEqual({ punto: ALLA });
    expect(await puntoParaConfirmar(viejo, AHORA, () => Promise.reject("sin_lectura"))).toEqual({
      motivo: CONFIRMAR_SIN_LECTURA,
    });
  });

  it("sin permiso, el motivo habla del permiso del sitio y no de la ubicación del teléfono", async () => {
    const quitado = leido(1_000, 0);
    expect(await puntoParaConfirmar(quitado, AHORA, () => Promise.reject("sin_permiso"))).toEqual({
      motivo: CONFIRMAR_SIN_PERMISO,
    });
    expect(CONFIRMAR_SIN_PERMISO).toContain("este sitio no tiene permiso");
  });

  it("con un margen grande frente a los 300 m no confirma, y dice cuánto es", async () => {
    const impreciso = { ...leido(1_000), precisionM: 900 };
    expect(await puntoParaConfirmar(impreciso, AHORA, lectura(MARGEN_PARA_CONFIRMAR_M))).toEqual({ punto: ALLA });
    const r = await puntoParaConfirmar(impreciso, AHORA, lectura(MARGEN_PARA_CONFIRMAR_M + 1));
    expect(r).toHaveProperty("motivo", expect.stringContaining("±151 m"));
    expect(await puntoParaConfirmar(leido(20 * 60_000), AHORA, lectura(null))).toEqual({ punto: ALLA });
  });

  it("si nunca se dio la ubicación no la pide por su cuenta", async () => {
    const leer = vi.fn(lectura());
    const nada = { coordenada: null, precisionM: null, actualizadoEn: null, sinLecturaDesde: null };
    expect(await puntoParaConfirmar(nada, AHORA, leer)).toEqual({ punto: null });
    expect(leer).not.toHaveBeenCalled();
  });
});

describe("leerPunto", () => {
  afterEach(() => vi.unstubAllGlobals());

  type Pedir = (bien: (p: unknown) => void, mal: (e: unknown) => void, o: PositionOptions) => void;
  const conGps = (pedir: Pedir) => {
    const gps = vi.fn(pedir);
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: gps } });
    return gps;
  };
  const posicion = (timestamp: number) => ({ coords: { latitude: 1, longitude: 2, accuracy: 80 }, timestamp });

  it("si el GPS preciso contesta, basta con uno", async () => {
    const gps = conGps((bien) => bien(posicion(Date.now())));
    expect(await leerPunto()).toMatchObject({ coordenada: { lat: 1, lng: 2 }, precisionM: 80 });
    expect(gps).toHaveBeenCalledTimes(1);
    expect(gps.mock.calls[0]?.[2]).toMatchObject({ enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 });
  });

  it.each([2, 3])("sin señal o sin tiempo (código %i) prueba sin alta precisión, con la hora de esa lectura", async (code) => {
    const hace40s = Date.now() - 40_000;
    const gps = conGps((bien, mal, o) => (o.enableHighAccuracy ? mal({ code }) : bien(posicion(hace40s))));
    expect((await leerPunto()).leidoEn).toBe(hace40s);
    expect(gps).toHaveBeenCalledTimes(2);
  });

  it("una hora sin sentido del navegador no deja inservible una lectura recién hecha", async () => {
    conGps((bien) => bien(posicion(12_345)));
    expect(esReciente((await leerPunto()).leidoEn, Date.now())).toBe(true);
  });

  it("sin permiso no insiste; si fallan los dos, o no hay GPS, dice que no se pudo", async () => {
    const gps = conGps((_, mal) => mal({ code: 1 }));
    await expect(leerPunto()).rejects.toBe("sin_permiso");
    expect(gps).toHaveBeenCalledTimes(1);
    conGps((_, mal) => mal({ code: 3 }));
    await expect(leerPunto()).rejects.toBe("sin_lectura");
    vi.stubGlobal("navigator", {});
    await expect(leerPunto()).rejects.toBe("sin_lectura");
  });
});

describe("las pantallas no usan un punto viejo sin decirlo", () => {
  const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const flujo = leer("../components/reportar/FlujoReporte.tsx");

  it("Reportar toma el punto compartido solo si es reciente, y si falla la lectura lo dice", () => {
    expect(flujo).toContain("const punto = puntoReciente(compartida, Date.now());");
    expect(flujo).not.toContain("setCoordenada(compartida.coordenada)");
    // Al fallar, el punto que quede en pantalla tiene que ser reciente y con permiso.
    expect(flujo).toMatch(
      /if \(fallo === "sin_permiso" \|\| !esReciente\(leidoEn\.current, Date\.now\(\)\)\) \{\s*setCoordenada\(null\);/,
    );
    expect(flujo).toMatch(/\) : coordenada \? \(\s*<>\s*\{estadoGps === "error" \? \(\s*<div role="alert"/);
    expect(flujo).toMatch(/Si ya te moviste, toca «Reintentar GPS» antes de publicar/);
  });

  it("al publicar vuelve a mirar la edad: vencido, no sale, lo explica y lee otro", () => {
    expect(flujo).toMatch(
      /const enviar = async \(\) => \{\s*if \(!categoria \|\| !coordenada\) return;\s*if \(!esReciente\(leidoEn\.current, Date\.now\(\)\)\) \{\s*setPuntoVencido\(true\);\s*setPaso\("detalle"\);\s*soltarPuntoVencido\(\);\s*return;/,
    );
    expect(flujo).toContain("No se publicó porque tu ubicación era de hace más de 3 minutos.");
    // «Reintentar» pasa por `enviar`; «Volver a mi reporte» suelta el punto vencido al volver.
    expect(flujo).toMatch(/if \(esFalloTecnico\) void enviar\(\);\s*else if \(!esReciente\([^)]*\(\)\)\) soltarPuntoVencido\(\);/);
  });

  it("tras «Reintentar GPS» se espera la respuesta para publicar; en la primera búsqueda no", () => {
    expect(flujo).toContain("const listoParaEnviar = coordenada !== null && !reintentando;");
    expect(flujo.match(/onClick=\{reintentarGps\}/g)).toHaveLength(2);
    expect(flujo.match(/setReintentando\(true\)/g)).toHaveLength(1);
  });

  it("al confirmar un aviso ajeno, sin lectura que sirva no se manda nada", () => {
    expect(leer("../components/proveedores/AppProvider.tsx")).toMatch(
      /if \("motivo" in lectura\) return \{ ok: false, mensaje: lectura\.motivo \};\s*const resultado = await registro\.corroborar\(idReporte, lectura\.punto, identidad\)/,
    );
    expect(leer("../components/reportes/HojaDetalle.tsx")).toContain("Yo también lo vi");
    expect(CONFIRMAR_SIN_LECTURA).toContain("«Yo también lo vi»");
  });
});
