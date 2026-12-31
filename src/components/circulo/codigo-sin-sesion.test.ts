import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8").replace(/\r\n/g, "\n");

describe("crear un código con la sesión cerrada (V2-168)", () => {
  const f = leer("./VincularCirculo.tsx");

  it("ofrece entrar con Google en vez de reintentar, y vuelve al Círculo", () => {
    expect(f).toMatch(/creada\.canal === "sin_sesion" && googleDisponible\) \{\s*setSinSesion\(true\);\s*anotar\(\);/);
    expect(f).toMatch(/\{sinSesion \? \([\s\S]{0,500}<BotonDeGoogle[\s\S]{0,200}anotar\(\);\s*entrar\("\/circulo"\);/);
    expect(f).toMatch(/\{sinSesion \? null : \(\s*<Boton\s*ref=\{botonGenerar\}/);
  });

  it("al volver abre el código con lo que se había escrito; «Cancelar» lo olvida", () => {
    expect(f).toMatch(/const datos = tomarCodigoPorCrear\(\);\s*if \(!datos\) return;\s*setRetomado\(datos\);\s*setVista\("mostrar"\);/);
    expect(f).toMatch(/const cancelar = \(\) => \{\s*tomarCodigoPorCrear\(\);\s*onCerrar\(\);/);
    // Con su cuenta: la dirección derivada, la misma con la que se guarda el Círculo.
    // Y nunca sin cuenta: al abrir, la app puede creer un instante que no hay login, y lo borraría.
    expect(leer("../proveedores/CirculoProvider.tsx")).toMatch(
      /dueno === null \|\| dueno === DUENO_SIN_LOGIN\s*\? null\s*: tomarCodigo\(\(\) => window\.sessionStorage, dueno, Date\.now\(\)\)/,
    );
  });
});
