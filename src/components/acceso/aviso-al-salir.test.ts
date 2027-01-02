import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { direccionTrasSalir, INICIO_TRAS_SALIR } from "@/lib/cerrar-sesion";

vi.mock("next-auth/react", () => ({ getCsrfToken: async () => "csrf", signOut: async () => {} }));

/** VS-93: cerrar sesión recarga la app en Inicio; al llegar se dice que se cerró. */
const leer = (ruta: string) => readFileSync(ruta, "utf8").replace(/\r\n/g, "\n");

describe("el aviso al cerrar sesión (VS-93)", () => {
  it("la marca de llegada se reconoce y se quita de la dirección sin tocar lo demás", () => {
    const url = direccionTrasSalir(`https://app.test${INICIO_TRAS_SALIR}&x=1#y`);
    expect(url?.toString()).toBe("https://app.test/?x=1#y");
    for (const otra of ["/", "/?sesion=otra", "/?error=AccessDenied"]) {
      expect(direccionTrasSalir(`https://app.test${otra}`), otra).toBeNull();
    }
  });

  it("el botón «Cerrar sesión» llega con la marca", () => {
    expect(leer("src/components/cuenta/useCerrarSesion.ts")).toContain("cerrarSesion({ redirectTo: INICIO_TRAS_SALIR })");
  });

  it("sale solo sin sesión y mientras no se cambie de pantalla, en un aviso que flota y no empuja (V2-198)", () => {
    const puerta = leer("src/components/acceso/PuertaAcceso.tsx");
    expect(puerta).toContain('{salioEn === pathname && status === "unauthenticated" ? <AvisoDeSalida /> : null}');
    // Aparte: la puerta va en todas las pantallas y Base UI no viaja con ella.
    expect(puerta).toContain('bajoDemanda<object>(() => import("./AvisoDeSalida")');
    expect(puerta).not.toContain("AvisosBreves");
    const aviso = leer("src/components/acceso/AvisoDeSalida.tsx");
    expect(aviso).toContain('avisar("Cerraste tu sesión.")');
    // El texto entra cuando la región que lo anuncia ya está.
    expect(aviso).toMatch(/setTimeout\(\(\) => avisar\(/);
    expect(leer("src/components/ui/AvisosBreves.tsx")).toMatch(/<Toast\.Viewport[^>]*className="pointer-events-none fixed/);
    expect(puerta).toContain("setSalioEn((antes) => (antes === pathname ? antes : null));");
    // `children` sigue en el mismo lugar con sesión y sin ella: si no, React rehace la app.
    expect(puerta).toContain("{null}{children}</ErrorDeAcceso>");
    expect(puerta).toMatch(/<\/>\s*\{children\}\s*<\/ErrorDeAcceso>/);
  });
});
