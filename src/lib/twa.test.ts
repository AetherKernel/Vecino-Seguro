import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "../app/manifest";

/** La TWA (ADR-110) depende de archivos que ninguna otra parte del codigo importa. */

const raiz = new URL("../../", import.meta.url);
const json = <T>(ruta: string): T => JSON.parse(readFileSync(new URL(ruta, raiz), "utf8")) as T;

interface TwaManifest {
  packageId: string;
  host: string;
  iconUrl: string;
  maskableIconUrl: string;
}

interface AssetLink {
  target: { package_name: string };
}

const iconos = manifest().icons ?? [];

/** Ancho y alto de la cabecera IHDR de un PNG. */
function medidasPng(ruta: string): [number, number] {
  const bytes = readFileSync(new URL(`public${ruta}`, raiz));
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

describe("manifest para la TWA", () => {
  it("declara PNG de 192 y 512 px, y uno maskable", () => {
    const png = iconos.filter((i) => i.type === "image/png");
    expect(png.map((i) => `${i.sizes} ${i.purpose}`)).toEqual([
      "192x192 any",
      "512x512 any",
      "512x512 maskable",
    ]);
  });

  it("cada icono existe y los PNG miden lo que dicen", () => {
    for (const icono of iconos) {
      expect(existsSync(new URL(`public${icono.src}`, raiz))).toBe(true);
      if (icono.type === "image/png") {
        expect(medidasPng(icono.src).join("x")).toBe(icono.sizes);
      }
    }
  });
});

describe("enlace entre la app y la web", () => {
  const twa = json<TwaManifest>("android/twa-manifest.json");

  it("assetlinks.json y Bubblewrap usan el mismo paquete", () => {
    const enlaces = json<AssetLink[]>("public/.well-known/assetlinks.json");
    expect(enlaces.map((e) => e.target.package_name)).toEqual([twa.packageId]);
  });

  it("Bubblewrap toma los iconos del mismo dominio que abre", () => {
    for (const url of [twa.iconUrl, twa.maskableIconUrl]) {
      expect(new URL(url).host).toBe(twa.host);
      expect(iconos.map((i) => i.src)).toContain(new URL(url).pathname);
    }
  });
});
