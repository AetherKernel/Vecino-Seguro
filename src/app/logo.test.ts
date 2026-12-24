import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "./manifest";

/** El logotipo oficial, Hexágono Farola (V), en lugar del escudo (ADR-129). */

const raiz = process.cwd();
const leer = (ruta: string) => readFileSync(join(raiz, ruta), "utf8").replaceAll("\r\n", "\n");
const sha = (ruta: string) => createHash("sha256").update(leer(ruta)).digest("hex");

/** Huellas de marca/logo/simbolo-*.svg del núcleo de marca. Si el núcleo cambia el logotipo, se copian los dos. */
const OFICIAL = {
  negativo: "08983eb3bc2cd206a00fb10b65baead4aaf9527eab34fd6cb17ad99752d2ba63",
  positivo: "61b16773271104c01b557528dcab87b9d31f31035d2821e892565046c95c168e",
} as const;

const pantallas = readdirSync(join(raiz, "src"), { recursive: true, encoding: "utf8" })
  .map((r) => `src/${r.replaceAll("\\", "/")}`)
  .filter((r) => r.endsWith(".tsx"));

const ladoPng = (ruta: string) => {
  const b = readFileSync(join(raiz, ruta));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe("logotipo oficial (ADR-129)", () => {
  it("los SVG de la app son idénticos a los oficiales", () => {
    expect(sha("public/marca/simbolo-negativo.svg")).toBe(OFICIAL.negativo);
    expect(sha("public/marca/simbolo-positivo.svg")).toBe(OFICIAL.positivo);
  });

  it("los iconos son el dibujo oficial sobre el fondo de la app: en una pestaña clara no se pierden", () => {
    const FONDO = '<rect width="64" height="64" rx="12" fill="#0f1729"/>';
    for (const ruta of ["public/icono.svg", "src/app/icon.svg"]) {
      const partes = leer(ruta).split(FONDO);
      expect(partes, ruta).toHaveLength(2);
      expect(createHash("sha256").update(partes.join("")).digest("hex"), ruta).toBe(OFICIAL.negativo);
    }
  });

  it("ninguna pantalla usa el escudo como marca", () => {
    expect(pantallas.filter((r) => /nombre=(\{?["'])escudo/.test(leer(r)))).toEqual([]);
  });

  it("las cuatro pantallas con marca y la imagen para compartir usan el isotipo, de 24 px o más", () => {
    const conLogo = pantallas.filter((r) => /<img[^>]*\/marca\//.test(leer(r))).sort();
    expect(conLogo).toEqual([
      "src/app/landing/page.tsx",
      "src/app/page.tsx",
      "src/components/acceso/PuertaAcceso.tsx",
      "src/components/navegacion/BarraPestanas.tsx",
    ]);
    for (const r of conLogo) {
      const img = /<img[^>]*\/marca\/[^>]*>/.exec(leer(r))![0];
      expect(img, r).toContain("/marca/simbolo-negativo.svg");
      const [, ancho, alto] = /width=\{(\d+)\} height=\{(\d+)\}/.exec(img)!;
      expect(ancho, r).toBe(alto);
      expect(Number(alto), r).toBeGreaterThanOrEqual(24);
    }
    expect(leer("src/app/opengraph-image.tsx")).toContain("public/marca/simbolo-negativo.svg");
  });

  it("nadie carga el logotipo con texto como imagen: saldría con otra letra", () => {
    expect(pantallas.filter((r) => /logo-(bn-)?(negativo|positivo)\.svg/.test(leer(r)))).toEqual([]);
  });

  it("el manifest declara iconos que existen, con su tamaño real y uno recortable", () => {
    const iconos = manifest().icons ?? [];
    for (const i of iconos.filter((x) => x.type === "image/png")) {
      const [ancho, alto] = ladoPng(`public${i.src}`);
      expect(i.sizes, i.src).toBe(`${ancho}x${alto}`);
    }
    expect(iconos.map((i) => i.purpose)).toEqual(["any", "any", "any", "maskable"]);
  });
});
