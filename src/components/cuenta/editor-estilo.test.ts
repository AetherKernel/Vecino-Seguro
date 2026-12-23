import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");

describe("Editor de estilos propios (ADR-121)", () => {
  it("«Guardar» se apaga mientras haya un problema y se ofrece el color válido más cercano", () => {
    const e = leer("src/components/cuenta/EditorEstilo.tsx");
    expect(e).toMatch(/disabled=\{!revision\.valido \|\| problemaNombre !== null\}/);
    expect(e).toContain("Usar el color más cercano que sí se lee");
    expect(e).toContain("revisarEstiloPropio");
    expect(e).toContain("sugerenciasDeColor");
  });

  it("el editor no tiene compartir, subir ni vender, ni habla de tienda ni de precios", () => {
    const e = leer("src/components/cuenta/EditorEstilo.tsx").toLowerCase();
    expect(e).not.toMatch(/tienda|precio|comprar|vender|publicar|compartir|subir|fetch\(/);
  });

  it("«Borrar mis datos» también borra los estilos propios", () => {
    const p = leer("src/components/proveedores/EstiloProvider.tsx");
    expect(p).toMatch(/restablecer = useCallback\(\(\) => \{[\s\S]*borrarEstilosPropios\(\)/);
    expect(leer("src/components/proveedores/AppProvider.tsx")).toContain("restablecerEstilo();");
  });

  it("lo guardado solo viaja por el teléfono: ningún módulo de estilos propios usa la red", () => {
    expect(leer("src/lib/estilos/propios.ts")).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon/);
  });

  it("el estilo propio se guarda con el mismo validador que los incluidos", () => {
    const l = leer("src/lib/estilos/propios.ts");
    expect(l).toContain("validarEstilo");
    expect(l).toContain("fallosDePaletaMapa");
  });
});
