import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { publicasDeclaradas, revisarPublicas } from "../../scripts/reglas-env.mjs";

const EJEMPLO = [
  "# NEXT_PUBLIC_COMENTADA=1",
  "NEXT_PUBLIC_DATOS_DEMO=",
  "NEXT_PUBLIC_SITE_URL=",
  "NEXT_PUBLIC_API_TOKEN=",
  "AUTH_SECRET=",
].join("\r\n");

const declaradas = publicasDeclaradas(EJEMPLO);

describe("preflight: variables NEXT_PUBLIC_*", () => {
  it("una variable documentada no da aviso", () => {
    expect(revisarPublicas(["NEXT_PUBLIC_DATOS_DEMO", "NEXT_PUBLIC_SITE_URL"], declaradas)).toEqual({
      errores: [],
      avisos: [],
    });
  });

  it("una NEXT_PUBLIC_* no documentada si da aviso", () => {
    const r = revisarPublicas(["NEXT_PUBLIC_COMENTADA", "NEXT_PUBLIC_NUEVA"], declaradas);
    expect(r.errores).toEqual([]);
    expect(r.avisos).toHaveLength(2);
    expect(r.avisos[1]).toContain("NEXT_PUBLIC_NUEVA");
  });

  it("una con nombre de secreto falla aunque este documentada", () => {
    expect(declaradas.has("NEXT_PUBLIC_API_TOKEN")).toBe(true);
    const r = revisarPublicas(["NEXT_PUBLIC_API_TOKEN"], declaradas);
    expect(r.errores).toHaveLength(1);
    expect(r.errores[0]).toContain("NEXT_PUBLIC_API_TOKEN");
  });

  it("«CLAVE» y «CONTRASENA» fallan igual que SECRET y PASSWORD, también en español", () => {
    for (const nombre of [
      "NEXT_PUBLIC_TRAFICO_CLAVE",
      "NEXT_PUBLIC_CLAVE_MAPAS",
      "NEXT_PUBLIC_CONTRASENA_DEMO",
      "NEXT_PUBLIC_clave_api",
    ]) {
      const r = revisarPublicas([nombre], new Set([nombre]));
      expect(r.errores, nombre).toHaveLength(1);
      expect(r.errores[0]).toContain(nombre);
    }
    // Lo que no es un secreto sigue pasando.
    expect(revisarPublicas(["NEXT_PUBLIC_DATOS_DEMO"], declaradas).errores).toEqual([]);
  });

  it("las publicas de Vercel pasan y las variables sin prefijo no se miran", () => {
    expect(
      revisarPublicas(["NEXT_PUBLIC_VERCEL_ENV", "AUTH_SECRET", "PATH"], declaradas),
    ).toEqual({ errores: [], avisos: [] });
  });

  it("el .env.example del repo no declara ningun nombre que parezca secreto", () => {
    const real = publicasDeclaradas(readFileSync(new URL("../../.env.example", import.meta.url), "utf8"));
    expect(real.size).toBeGreaterThan(0);
    expect(revisarPublicas(real, real)).toEqual({ errores: [], avisos: [] });
  });
});
