import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { coordenadaDeDistrito, listaDistritos } from "@/lib/zonas";
import { archivos } from "@/textos-visibles.test.util";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");

describe("Base UI (ADR-120)", () => {
  it("la hoja de detalle es un Drawer: se arrastra, atrapa el foco y cierra con Escape", () => {
    const h = leer("src/components/reportes/HojaDetalle.tsx");
    expect(h).toContain('from "@base-ui/react/drawer"');
    expect(h).toContain("<Drawer.Popup");
    expect(h).toContain('aria-label="Detalle del aviso"');
    // Las acciones de siempre siguen ahí.
    for (const texto of [
      "Yo también lo vi",
      "Borrar mi aviso",
      "Si es urgente, llama",
      "Datos del registro",
    ]) {
      expect(h.toLowerCase()).toContain(texto.toLowerCase());
    }
  });

  it("el buscador de distritos usa solo la lista local, sin ninguna petición de red", () => {
    const b = leer("src/components/mapa/BuscarDistrito.tsx");
    expect(b).toContain('from "@/lib/zonas"');
    expect(b).not.toMatch(/fetch\(|XMLHttpRequest|geocod|nominatim|googleapis/i);
  });

  it("todo distrito de la lista tiene centro, y «Jesús María» se encuentra con su nombre exacto", () => {
    for (const d of listaDistritos()) expect(coordenadaDeDistrito(d), d).not.toBeNull();
    expect(coordenadaDeDistrito("Jesús María")).not.toBeNull();
    expect(coordenadaDeDistrito("Atlantis")).toBeNull();
  });

  it("Base UI se descarga al usarse: la hoja y el buscador son imports dinámicos", () => {
    const mapa = leer("src/components/mapa/MapaReportes.tsx");
    const hoja = leer("src/components/reportes/HojaDetalleBajoDemanda.tsx");
    expect(hoja).toMatch(/bajoDemanda<.*>\(\s*\(\) => import\("@\/components\/reportes\/HojaDetalle"\)/);
    expect(mapa).toMatch(/bajoDemanda\(\s*\(\) => import\("\.\/BuscarDistrito"\)/);
    for (const ruta of [
      "src/components/mapa/MapaReportes.tsx",
      "src/components/cuenta/PanelCuenta.tsx",
      "src/components/reportes/HojaDetalleBajoDemanda.tsx",
    ]) {
      expect(leer(ruta), ruta).not.toMatch(/^import .*(reportes\/HojaDetalle|\/BuscarDistrito)"/m);
    }
  });

  it("Base UI solo está en cuatro piezas, y ninguna viaja de más con la pantalla (ADR-123)", () => {
    const raiz = process.cwd();
    const fuentes = [...archivos(join(raiz, "src"))].map((ruta) => ({
      rel: relative(raiz, ruta).replaceAll("\\", "/"),
      texto: readFileSync(ruta, "utf8"),
    }));
    const queUsan = (re: RegExp) => fuentes.filter((f) => re.test(f.texto)).map((f) => f.rel);
    expect(queUsan(/["']@base-ui\/react/).sort()).toEqual([
      "src/components/mapa/BuscarDistrito.tsx",
      "src/components/reportes/HojaDetalle.tsx",
      "src/components/ui/AvisosBreves.tsx",
      "src/components/ui/Dialogo.tsx",
    ]);
    // Dialogo pesa unos 25 kB: quien lo use, con `bajoDemanda` (`import()` sí se permite) o tras decidirlo.
    expect(queUsan(/(?:from|import)\s+["'][^"']*\/Dialogo["']/)).toEqual([]);
  });

  it("ninguna pantalla usa next/dynamic: si falla una descarga, tumba la página y no reintenta", () => {
    for (const ruta of ["src/components/mapa/MapaReportes.tsx", "src/components/cuenta/PanelCuenta.tsx"]) {
      expect(leer(ruta), ruta).not.toContain("next/dynamic");
      expect(leer(ruta), ruta).toContain('from "@/components/reportes/HojaDetalleBajoDemanda"');
    }
  });

  it("los avisos breves existen en Cuenta y en el cierre de sesión, y no cambian nada sin proveedor", () => {
    expect(leer("src/components/cuenta/PanelCuenta.tsx")).toContain("<AvisosBreves>");
    expect(leer("src/app/layout.tsx")).not.toContain("AvisosBreves");
    expect(leer("src/components/ui/AvisosBreves.tsx")).toContain("() => undefined");
  });

  it("la franja de avisos, vacía, no tapa lo que hay debajo; cada aviso sí recibe toques (V2-038)", () => {
    const f = leer("src/components/ui/AvisosBreves.tsx");
    expect(f).toMatch(/<Toast\.Viewport[^>]*className="pointer-events-none fixed/);
    expect(f).toMatch(/className="aviso-breve tarjeta pointer-events-auto/);
  });
});
