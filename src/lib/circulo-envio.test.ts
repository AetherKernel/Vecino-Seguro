import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FRESCURA_UBICACION_MS, perdioFrescura, type ContactoCirculo } from "./circulo";
import {
  ENVIO_RECIENTE_MS,
  anotarEnvio,
  estadoDeEnvio,
} from "./circulo-compartir";

const AHORA = 1_754_500_000_000;
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("solo se dice «Compartes» si el envío salió", () => {
  it("sin ningún envío todavía, se está enviando", () => {
    expect(estadoDeEnvio(undefined, AHORA, AHORA)).toBe("enviando");
  });

  it("un envío bueno y reciente cuenta; uno viejo, no", () => {
    const envio = { resultado: "ok", en: AHORA } as const;
    expect(estadoDeEnvio(envio, AHORA, AHORA)).toBe("enviada");
    expect(estadoDeEnvio(envio, AHORA, AHORA + ENVIO_RECIENTE_MS)).toBe("enviada");
    expect(estadoDeEnvio(envio, AHORA, AHORA + ENVIO_RECIENTE_MS + 1)).toBe("falla");
  });

  it("si falla, o el canal no lo asegura, nunca es «enviada»", () => {
    expect(estadoDeEnvio({ resultado: "fallo", en: AHORA }, AHORA, AHORA)).toBe("falla");
    const efimero = { resultado: "efimero", en: AHORA } as const;
    expect(estadoDeEnvio(efimero, AHORA, AHORA)).toBe("efimero");
    expect(estadoDeEnvio(efimero, AHORA, AHORA + ENVIO_RECIENTE_MS + 1)).toBe("falla");
  });

  it("un envío de un permiso anterior al mismo vínculo no cuenta para el nuevo", () => {
    for (const resultado of ["ok", "fallo"] as const) {
      expect(estadoDeEnvio({ resultado, en: AHORA - 1 }, AHORA, AHORA)).toBe("enviando");
    }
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

describe("el último punto deja de verse a los 15 minutos", () => {
  const contacto = {
    compartiendo: true,
    coordenada: { lat: -12.0464, lng: -77.0428 },
    actualizadoEn: AHORA,
    origen: "vinculo",
  } as ContactoCirculo;
  const borde = AHORA + FRESCURA_UBICACION_MS;

  it("avisa una sola vez, al pasar el plazo, para que el mapa lo quite", () => {
    expect(perdioFrescura([contacto], borde - 20_000, borde)).toBe(false);
    expect(perdioFrescura([contacto], borde, borde + 20_000)).toBe(true);
    expect(perdioFrescura([contacto], borde + 20_000, borde + 40_000)).toBe(false);
  });
});

describe("canal en la memoria de una sola instancia (producción sin Upstash)", () => {
  it("un corte ahí no se da por confirmado, ni se borra el aviso que sí llegó", () => {
    expect(leer("../components/proveedores/CirculoProvider.tsx")).toContain("if (r.ok) return !r.efimero;");
  });

  it("dice a quién puede no llegarle, que no es su conexión, y qué hacer", () => {
    const pantalla = leer("../components/circulo/VincularCirculo.tsx").replace(/\s+/g, " ");
    expect(pantalla).toContain("Puede que tu ubicación no le llegue a");
    expect(pantalla).toMatch(/No es tu conexión: .* llama o escríbele\./);
  });
});
