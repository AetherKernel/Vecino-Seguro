import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { archivos } from "../textos-visibles.test.util";
import { esFalloDeDescarga, recargarSiHayRed } from "./fallo-descarga";

describe("una pantalla que no se pudo descargar (V2-045)", () => {
  it("reconoce el fallo de descarga de cada navegador y no lo confunde con otros", () => {
    const deWebpack = new Error("algo");
    deWebpack.name = "ChunkLoadError";
    expect(esFalloDeDescarga(deWebpack)).toBe(true);
    expect(esFalloDeDescarga(new Error("Loading chunk 123 failed.\n(error: /_next/x.js)"))).toBe(true);
    expect(esFalloDeDescarga(new Error("Loading CSS chunk 9 failed."))).toBe(true);
    expect(esFalloDeDescarga(new TypeError("Importing a module script failed."))).toBe(true);
    expect(esFalloDeDescarga(new TypeError("Cannot read properties of undefined"))).toBe(false);
    expect(esFalloDeDescarga("ChunkLoadError")).toBe(false);
  });

  it("sin red no recarga; con la red de vuelta, sí", async () => {
    const recargar = vi.fn();
    await expect(recargarSiHayRed(() => Promise.reject(new TypeError("Failed to fetch")), recargar)).resolves.toBe(
      "sin_red",
    );
    expect(recargar).not.toHaveBeenCalled();
    await expect(recargarSiHayRed(() => Promise.resolve(), recargar)).resolves.toBe("recargando");
    expect(recargar).toHaveBeenCalledOnce();
  });

  it("nada en la interfaz recarga sin comprobar antes la red", () => {
    const sueltas = [...archivos(fileURLToPath(new URL("..", import.meta.url)))]
      .filter((ruta) => /location\.reload\(/.test(readFileSync(ruta, "utf8")))
      .map((ruta) => basename(ruta));
    expect(sueltas).toEqual(["useRecargaSegura.ts"]);
  });

  it("la hoja, el buscador y el mapa ofrecen recargar si vuelven a fallar", () => {
    const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");
    expect(leer("../components/reportes/HojaDetalleBajoDemanda.tsx")).toContain("<BotonReintento");
    expect(leer("../components/mapa/MapaReportes.tsx").match(/<BotonReintento/g)).toHaveLength(2);
    // La tarjeta que tapa el mapa cuando fallan sus teselas también cuenta sus intentos.
    expect(leer("../components/mapa/MapaReportes.tsx")).toContain("fallos={reintentosFallidos + 1}");
  });

  it("si la red no responde, a los pocos segundos dice que no hay conexión y ya no recarga", async () => {
    vi.useFakeTimers();
    try {
      const recargar = vi.fn();
      let responder: () => void = () => undefined;
      const pedir = () => new Promise<void>((r) => (responder = r));
      const resultado = recargarSiHayRed(pedir, recargar);
      await vi.advanceTimersByTimeAsync(6_000);
      await expect(resultado).resolves.toBe("sin_red");
      responder();
      await vi.advanceTimersByTimeAsync(0);
      expect(recargar).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("la pantalla de error recarga en vez de repetir el fallo guardado", () => {
    const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");
    const pantalla = leer("../app/error.tsx");
    expect(pantalla).toContain("esFalloDeDescarga(error)");
    expect(pantalla).toContain("useRecargaSegura()");
    // «Ir al inicio» tampoco navega sin comprobar la red.
    expect(pantalla).toContain('recargar("/")');
    expect(leer("../components/ui/useRecargaSegura.ts")).toContain('cache: "no-store"');
  });

  it("el layout no usa `Link` desde el servidor: un corte de red lo tumbaría fuera de error.tsx", () => {
    const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");
    const layout = leer("../app/layout.tsx");
    expect(layout).not.toContain('from "next/link"');
    expect(layout).toContain("<PieLegal />");
    expect(layout).not.toContain("BotonEnlace");
    // Tampoco a través de otra pieza de servidor (`BotonEnlace` usa `Link` por dentro): se siguen
    // los imports hasta llegar a uno de cliente.
    const deServidorConEnlace: string[] = [];
    const vistos = new Set<string>();
    const seguir = (ruta: string) => {
      if (vistos.has(ruta)) return;
      vistos.add(ruta);
      const archivo = new URL(`../components/${ruta}.tsx`, import.meta.url);
      if (!existsSync(archivo)) return;
      const fuente = readFileSync(archivo, "utf8");
      if (/^\s*"use client"/.test(fuente)) return;
      if (fuente.includes('from "next/link"')) deServidorConEnlace.push(ruta);
      const carpeta = ruta.slice(0, ruta.lastIndexOf("/") + 1);
      for (const m of fuente.matchAll(/from "(?:@\/components\/([^"]+)|\.\/([^"]+))"/g))
        seguir(m[1] ?? carpeta + m[2]);
    };
    for (const m of layout.matchAll(/from "@\/components\/([^"]+)"/g)) seguir(m[1] ?? "");
    expect(vistos.size).toBeGreaterThan(8);
    expect(deServidorConEnlace).toEqual([]);
  });
});
