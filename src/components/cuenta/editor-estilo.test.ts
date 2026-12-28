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

  it("la vista inicial son tres decisiones; los 13 colores y los números quedan en Ajustes avanzados", () => {
    const e = leer("src/components/cuenta/EditorEstilo.tsx");
    for (const texto of ["¿Claro u oscuro?", "Color principal", "Bordes", "Ajustes avanzados"]) {
      expect(e).toContain(texto);
    }
    // Los colores uno por uno están dentro del <details> de ajustes avanzados.
    const antes = e.slice(0, e.indexOf("<details"));
    expect(antes).not.toContain("TOKENS_COLOR.map");
    expect(e.slice(e.indexOf("<details"))).toContain("TOKENS_COLOR.map");
    // Fuera de los ajustes avanzados el mensaje es el sencillo, sin números.
    expect(e).toContain("problemasSencillos");
  });

  it("el proveedor de estilo, que está en toda la app, no trae el validador de estilos propios", () => {
    const p = leer("src/components/proveedores/EstiloProvider.tsx");
    expect(p).not.toMatch(/^import .* from "@\/lib\/estilos\/propios"/m);
    expect(p).toContain('import("@/lib/estilos/propios")');
    expect(p).toContain("hayEstilosPropios()");
  });

  it("con letra grande, el nombre del estilo pasa a su propio renglón en vez de desaparecer", () => {
    const e = leer("src/components/cuenta/EditorEstilo.tsx");
    expect(e).toContain("flex flex-wrap items-center gap-2 p-2");
    // Entero, en dos renglones si hace falta (V2-111).
    expect(e).toContain("min-w-[min(100%,8rem)] flex-1 text-sm font-semibold text-texto [overflow-wrap:break-word]");
  });

  it("con letra grande, «Rectos / Suaves / Redondos» pasan a menos columnas; el radio oculto muestra su foco", () => {
    const e = leer("src/components/cuenta/EditorEstilo.tsx");
    expect(e).not.toMatch(/"grid grid-cols-[23]\b/);
    expect(e).toContain("repeat(auto-fit,minmax(min(100%,5.5rem),1fr))");
    expect(e).toContain("has-[:focus-visible]:outline-2");
  });
});
