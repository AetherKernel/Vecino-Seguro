import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FRESCURA_UBICACION_MS, perdioFrescura, type ContactoCirculo } from "./circulo";
import {
  ENVIO_RECIENTE_MS,
  REINTENTOS_DE_CORTE,
  TEXTO_CORTE_SIN_CONFIRMAR,
  anotarEnvio,
  estadoDeEnvio,
  insistir,
} from "./circulo-compartir";

const AHORA = 1_754_500_000_000;
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("solo se dice «Compartes» si el envío salió", () => {
  it("sin ningún envío todavía, se está enviando", () => {
    expect(estadoDeEnvio(undefined, AHORA)).toBe("enviando");
  });

  it("un envío bueno y reciente cuenta; uno viejo, no", () => {
    const envio = { resultado: "ok", en: AHORA } as const;
    expect(estadoDeEnvio(envio, AHORA)).toBe("enviada");
    expect(estadoDeEnvio(envio, AHORA + ENVIO_RECIENTE_MS)).toBe("enviada");
    expect(estadoDeEnvio(envio, AHORA + ENVIO_RECIENTE_MS + 1)).toBe("falla");
  });

  it("si falla, o el canal no lo asegura, nunca es «enviada»", () => {
    expect(estadoDeEnvio({ resultado: "fallo", en: AHORA }, AHORA)).toBe("falla");
    expect(estadoDeEnvio({ resultado: "efimero", en: AHORA }, AHORA)).toBe("efimero");
  });

  it("un resultado viejo que llega tarde no tapa al más reciente ni al de otra persona", () => {
    const previos = { a: { resultado: "fallo", en: AHORA }, b: { resultado: "ok", en: AHORA } } as const;
    expect(anotarEnvio(previos, "a", { resultado: "ok", en: AHORA - 1 })).toEqual(previos);
    expect(anotarEnvio(previos, "a", { resultado: "ok", en: AHORA + 1 })).toEqual({
      a: { resultado: "ok", en: AHORA + 1 },
      b: previos.b,
    });
  });

  it("la pantalla exige que salga a todas las personas de la lista", () => {
    const pantalla = leer("../components/circulo/VincularCirculo.tsx");
    expect(pantalla).toMatch(/todoSale\s*\? "Compartes tu ubicación con"/);
    expect(pantalla).toMatch(/activos\.every\(\(o\) => envioDe\(o\) === "enviada"\)/);
    expect(pantalla).toContain("Tu ubicación no se está enviando a");
    // Un fallo al cifrar tambien se anota: antes cortaba el latido sin decir nada.
    expect(leer("../components/proveedores/CirculoProvider.tsx")).toMatch(/\} catch \{\s*\/\/ No se pudo ni cifrar/);
  });
});

describe("dejar de compartir sin conexión", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("insiste hasta que sale y ahí se detiene", async () => {
    const intentar = vi.fn(async () => intentar.mock.calls.length === 3);
    const fin = insistir(intentar, 1000, 10);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await fin).toBe(true);
    expect(intentar).toHaveBeenCalledTimes(3);
  });

  it("se rinde cuando el último punto ya no puede verse", async () => {
    const { esperaMs, intentos } = REINTENTOS_DE_CORTE;
    expect(esperaMs * intentos).toBe(FRESCURA_UBICACION_MS);
    const fin = insistir(async () => false, esperaMs, intentos);
    await vi.advanceTimersByTimeAsync(FRESCURA_UBICACION_MS);
    expect(await fin).toBe(false);
  });

  it("lo dice en vez de prometer que el punto se borró", () => {
    expect(TEXTO_CORTE_SIN_CONFIRMAR).toMatch(/puede seguir viéndose unos 15 minutos/);
  });
});

describe("el último punto deja de verse a los 15 minutos", () => {
  const contacto = {
    compartiendo: true,
    coordenada: { lat: -12.0464, lng: -77.0428 },
    actualizadoEn: AHORA,
  } as ContactoCirculo;
  const borde = AHORA + FRESCURA_UBICACION_MS;

  it("avisa una sola vez, al pasar el plazo, para que el mapa lo quite", () => {
    expect(perdioFrescura([contacto], borde - 20_000, borde)).toBe(false);
    expect(perdioFrescura([contacto], borde, borde + 20_000)).toBe(true);
    expect(perdioFrescura([contacto], borde + 20_000, borde + 40_000)).toBe(false);
  });
});
