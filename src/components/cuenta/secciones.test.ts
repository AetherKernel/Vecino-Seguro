import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const f = readFileSync(new URL("./PanelCuenta.tsx", import.meta.url), "utf8");
/** Lo que hay dentro de una sección, hasta que empieza la siguiente. */
const seccion = (id: string) => {
  const desde = f.indexOf(`hidden={seccion !== "${id}"}`);
  expect(desde, id).toBeGreaterThan(-1);
  const resto = f.slice(desde + 10);
  const fin = resto.search(/hidden=\{seccion|<HojaDetalle/);
  return resto.slice(0, fin);
};

describe("Cuenta en secciones (V2-059)", () => {
  it("«Tus datos» está a un toque y reúne la descarga, el borrado y lo que se aceptó", () => {
    expect(f).toContain('{ valor: "datos", texto: "Tus datos" }');
    const datos = seccion("datos");
    expect(datos).toContain("Descargar mis datos");
    expect(datos).toContain("<BorrarCuenta");
    expect(datos).toContain("<PreferenciasAvisos />");
  });

  it("cada cosa está en una sola sección, y no se desmonta al cambiar", () => {
    expect(f.match(/hidden=\{seccion !== /g)).toHaveLength(4);
    expect(seccion("identidad")).toContain("<AccesoGoogle />");
    expect(seccion("estilos")).toContain("<SelectorEstilos />");
    expect(seccion("reportes")).toContain("misReportes.map");
    expect(f).not.toMatch(/seccion === .* \?/);
  });
});
