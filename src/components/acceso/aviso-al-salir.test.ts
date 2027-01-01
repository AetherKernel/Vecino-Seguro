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

  it("se anuncia en una región que existe antes que el texto, solo sin sesión y mientras no se cambie de pantalla", () => {
    const puerta = leer("src/components/acceso/PuertaAcceso.tsx");
    expect(puerta).toMatch(/<div role="status">\s*\{salioEn === pathname && status === "unauthenticated" \? \(/);
    expect(puerta).toContain("Cerraste tu sesión.");
    expect(puerta).toContain("setSalioEn((antes) => (antes === pathname ? antes : null));");
    // `children` sigue en el mismo lugar con sesión y sin ella: si no, React rehace la app.
    expect(puerta).toContain("{null}{children}</ErrorDeAcceso>");
    expect(puerta).toMatch(/<\/div>\s*<\/>\s*\{children\}\s*<\/ErrorDeAcceso>/);
  });
});
