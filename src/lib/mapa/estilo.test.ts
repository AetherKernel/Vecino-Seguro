import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ORIGEN_MAPA_POR_DEFECTO,
  origenLimpio,
  origenMapaBase,
} from "../../../scripts/mapa-origen.mjs";
import { MAPAS_BASE } from "@/lib/estilos/tipos";
import { urlEstiloMapa } from "./estilo";

describe("origen del mapa base", () => {
  it("sin valor se usa OpenFreeMap", () => {
    for (const v of [undefined, "", "   ", null])
      expect(origenMapaBase(v)).toBe(ORIGEN_MAPA_POR_DEFECTO);
    expect(ORIGEN_MAPA_POR_DEFECTO).toBe("https://tiles.openfreemap.org");
  });

  it("acepta un origen https limpio, con o sin barra final y con puerto", () => {
    expect(origenMapaBase("https://mapas.ejemplo.pe")).toBe("https://mapas.ejemplo.pe");
    expect(origenMapaBase("https://mapas.ejemplo.pe/")).toBe("https://mapas.ejemplo.pe");
    expect(origenMapaBase(" https://mapas.ejemplo.pe:8443 ")).toBe("https://mapas.ejemplo.pe:8443");
  });

  it("rechaza lo que no es un origen limpio y vuelve al de por defecto", () => {
    const malos = [
      "http://mapas.ejemplo.pe",
      "mapas.ejemplo.pe",
      "https://mapas.ejemplo.pe/styles",
      "https://mapas.ejemplo.pe/?clave=1",
      "https://mapas.ejemplo.pe#x",
      "https://usuario:clave@mapas.ejemplo.pe",
      "https://*.ejemplo.pe",
      "https://a.pe https://b.pe",
      "https://a.pe,https://b.pe",
      "https://a.pe;script-src *",
      "https://a.pe'",
      "javascript:alert(1)",
      "data:text/html,x",
    ];
    for (const m of malos) {
      expect(origenLimpio(m), m).toBeNull();
      expect(origenMapaBase(m), m).toBe(ORIGEN_MAPA_POR_DEFECTO);
    }
  });

  it("la dirección del estilo sale del origen y de la lista cerrada de mapas", () => {
    expect(urlEstiloMapa("dark", "https://x.pe")).toBe("https://x.pe/styles/dark");
    for (const m of MAPAS_BASE)
      expect(urlEstiloMapa(m)).toMatch(/^https:\/\/[a-z0-9.:-]+\/styles\/[a-z]+$/);
  });

  it("la CSP y la app leen la misma variable con la misma función", () => {
    const config = readFileSync(join(process.cwd(), "next.config.ts"), "utf8");
    expect(config).toContain("origenMapaBase(process.env.NEXT_PUBLIC_MAPA_BASE)");
    expect(config).toMatch(/connect-src 'self' \$\{ORIGEN_MAPA\}/);
    expect(config).toMatch(/img-src 'self' data: blob: \$\{ORIGEN_MAPA\}/);
    const app = readFileSync(join(process.cwd(), "src/lib/mapa/estilo.ts"), "utf8");
    expect(app).toContain("origenMapaBase(process.env.NEXT_PUBLIC_MAPA_BASE)");
  });

  it("la variable está declarada en .env.example", () => {
    expect(readFileSync(join(process.cwd(), ".env.example"), "utf8")).toMatch(
      /^NEXT_PUBLIC_MAPA_BASE=/m,
    );
  });
});
