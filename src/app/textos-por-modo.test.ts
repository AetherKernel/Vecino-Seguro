import { readFileSync } from "node:fs";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
// La primera carga, lenta en frío, va aquí y no dentro del límite de tiempo de una prueba.
import "./landing/page";
import "./acerca/page";
import "./manifest";

/**
 * Lo que la app dice de dónde viven los avisos depende del modo de registro: sin backend se
 * quedan en el teléfono y los vecinos aún no los ven; con `NEXT_PUBLIC_REGISTRO_MODO=api`
 * van al servidor y sí los ven. Un texto fijo falsearía uno de los dos modos.
 */
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

async function landing(modo: "api" | "simulado"): Promise<string> {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_REGISTRO_MODO", modo);
  const { default: Pagina } = (await import("./landing/page")) as { default: ComponentType };
  return renderToStaticMarkup(createElement(Pagina));
}

afterEach(() => vi.unstubAllEnvs());

describe("textos que dependen del modo de registro", () => {
  it("la landing sin backend dice que el aviso queda en el teléfono", async () => {
    const html = await landing("simulado");
    expect(html).toContain("en tu teléfono");
    expect(html).toContain("Cuando la red compartida esté activa");
    expect(html).not.toContain("nuestro servidor");
  });

  it("la landing con backend dice que va al servidor y que los vecinos lo ven", async () => {
    const html = await landing("api");
    expect(html).toContain("En nuestro servidor, con tu alias y sin tu nombre");
    expect(html).toContain("Tus vecinos verán tu aviso en el mapa.");
    expect(html).not.toContain("Cuando la red compartida esté activa");
    expect(html).not.toContain("En tu teléfono. Cuando");
    expect(html).not.toContain("en tu teléfono.");
  });

  it("sin backend, ningún texto promete los sismos del IGP; con él, sí", async () => {
    const textos = async (modo: "api" | "simulado") => {
      const html = await landing(modo);
      const pagina = (await import("./landing/page")) as { metadata: { description: string } };
      const { default: Acerca } = (await import("./acerca/page")) as { default: ComponentType };
      const { default: manifest } = await import("./manifest");
      return [
        html,
        pagina.metadata.description,
        renderToStaticMarkup(createElement(Acerca)),
        manifest().description ?? "",
      ];
    };
    for (const texto of await textos("simulado")) expect(texto).not.toMatch(/IGP|sismos/);
    for (const texto of await textos("api")) expect(texto).toContain("IGP");
    // Estas piden todo el proveedor de la app para montarse.
    // La frase de arriba de Inicio ya no habla de sismos (ADR-169); su acceso al mapa lo vigila qa-estreno.
    for (const ruta of ["./layout.tsx", "../components/inicio/MiZona.tsx"]) {
      expect(leer(ruta)).toMatch(/CONFIG\.haySismos\s*\? "(Mira los|Los) sismos/);
    }
  });

  it("con el servidor puesto y los avisos todavía en el teléfono, los sismos se ofrecen igual (ADR-152)", async () => {
    vi.stubEnv("HAY_BACKEND", "1");
    const html = await landing("simulado");
    expect(html).toContain("sismos del IGP");
    expect(html).toContain("en tu teléfono");
    expect(html).not.toContain("nuestro servidor");
  });

  it("next.config avisa a las pantallas si hay backend, sin darles su dirección", async () => {
    for (const [url, esperado] of [["https://api.ejemplo.test/", "1"], ["  ", ""], ["", ""]] as const) {
      vi.resetModules();
      vi.stubEnv("BACKEND_URL", url);
      const { default: configNext } = await import("../../next.config");
      expect(configNext.env).toEqual({ HAY_BACKEND: esperado });
    }
  });

  it("ninguna portada promete un aviso a la autoridad «en preparación»", () => {
    for (const ruta of ["./page.tsx", "./landing/page.tsx"]) {
      expect(leer(ruta)).not.toMatch(/en preparaci[oó]n/);
    }
    expect(leer("./page.tsx")).toContain("la app todavía no avisa a ninguna autoridad por ti");
  });

  it("«Tu zona» vacía distingue los dos modos", () => {
    const fuente = leer("../components/inicio/MiZona.tsx");
    expect(fuente).toContain('CONFIG.modoRegistro === "api"');
    expect(fuente).toContain("No hay avisos de vecinos en tu zona en los últimos 7 días.");
    expect(fuente).toContain("Hoy solo vemos los avisos guardados en tu teléfono.");
    expect(fuente).toMatch(
      /CONFIG\.modoRegistro === "api" \? "avisos de la red de vecinos" : "datos de este teléfono"/,
    );
  });

  it("el mapa vacío y «Cerrar sesión» distinguen los dos modos", () => {
    expect(leer("../components/mapa/MapaReportes.tsx")).toContain(
      'modoApi: CONFIG.modoRegistro === "api"',
    );
    const acceso = leer("../components/cuenta/AccesoGoogle.tsx");
    expect(acceso).toMatch(/CONFIG\.modoRegistro === "api"\s*\? "Tus avisos siguen en nuestro servidor/);
  });

  it("la pantalla de error no afirma dónde están guardados los reportes", () => {
    expect(leer("./error.tsx")).not.toContain("en este dispositivo");
    expect(leer("./error.tsx")).toContain("Tus avisos siguen guardados.");
  });
});
