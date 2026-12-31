import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { idDeEnlace, rutaDeAviso } from "@/lib/mapa/enlace";
import type { Reporte } from "@/lib/tipos";

const caso = { status: "unauthenticated", google: true, simulado: false };
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: caso.status }), signIn: vi.fn() }));
vi.mock("@/components/proveedores/SesionProvider", () => ({ useGoogleDisponible: () => caso.google }));
vi.mock("@/components/proveedores/AppProvider", () => ({
  useApp: () => ({ reportes: [], registro: { simulado: caso.simulado } }),
}));
const { useFaltaCuenta } = await import("./EntrarParaSeguir");
const { Contenido } = await import("@/components/reportes/HojaDetalle");

const aviso = {
  id: "aviso-1",
  categoria: "infraestructura",
  descripcion: "Poste sin luz",
  coordenada: { lat: -12.1, lng: -77 },
  zonaNombre: "Lince",
  creadoEn: Date.now(),
  corroboraciones: 0,
  contentHash: "0xabc",
  registro: { secuencia: 1, simulado: false },
} as unknown as Reporte;
const ficha = (cambio: Partial<typeof caso>, r: Partial<Reporte> = {}) => {
  Object.assign(caso, { status: "unauthenticated", google: true, simulado: false }, cambio);
  return renderToStaticMarkup(createElement(Contenido, { reporte: { ...aviso, ...r }, onCerrar: () => undefined }));
};
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("sin cuenta, la ficha ofrece entrar y volver al mismo aviso (V2-152, ADR-168)", () => {
  it("en vez de «Yo también lo vi», que pediría la ubicación para nada", () => {
    const html = ficha({});
    expect(html).toContain("Entrar con Google");
    expect(html).toContain("Al volver se abre este mismo aviso");
    expect(html).not.toContain("Yo también lo vi");
  });

  it("con cuenta, sin Google configurado y en modo simulado sigue como siempre", () => {
    for (const cambio of [{ status: "authenticated" }, { google: false }, { simulado: true }]) {
      const html = ficha(cambio);
      expect(html, JSON.stringify(cambio)).toContain("Yo también lo vi");
      expect(html, JSON.stringify(cambio)).not.toContain("Entrar con Google");
    }
  });

  it("mientras no se sabe si hay sesión, el botón espera", () => {
    expect(ficha({ status: "loading" })).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Yo también lo vi/);
  });

  it("en el aviso propio no pide entrar", () => {
    expect(ficha({}, { esMio: true })).not.toContain("Entrar con Google");
  });

  it("vuelve al aviso, y el destino es siempre el Mapa de esta app", () => {
    expect(leer("./EntrarParaSeguir.tsx")).toContain('signIn("google", { redirectTo: rutaDeAviso(idReporte) })');
    expect(leer("./EntrarParaSeguir.tsx")).not.toMatch(/window\.location|usePathname|useSearchParams/);
    for (const id of ["aviso-1", "a&b=c#d", "https://otro.example/x", "//otro.example"]) {
      const destino = new URL(rutaDeAviso(id), "https://vecino.example");
      expect(destino.origin + destino.pathname).toBe("https://vecino.example/mapa");
      expect(idDeEnlace(destino.search)).toBe(id);
    }
  });

  it("si el servidor dice que no hay sesión, se ofrece entrar aunque la app crea que sí la hay (VS-57)", () => {
    const falta = (cambio: Partial<typeof caso>) => {
      Object.assign(caso, { status: "authenticated", google: true, simulado: false }, cambio);
      const Prueba = () => useFaltaCuenta(true);
      return renderToStaticMarkup(createElement(Prueba));
    };
    expect(falta({})).toBe("si");
    // Sin con qué entrar, queda el mensaje del servidor.
    expect(falta({ google: false })).toBe("no");
    expect(leer("../proveedores/AppProvider.tsx")).toContain('sinSesion: codigo === "no_autenticado"');
    const f = leer("../reportes/HojaDetalle.tsx");
    for (const que of ["confirmar", "borrar", "denunciar"]) expect(f).toContain(`setSinSesion("${que}")`);
  });

  it("al cancelar la denuncia el foco vuelve al botón que la abrió (VS-57)", () => {
    const f = leer("../reportes/ReportarAviso.tsx");
    expect(f.match(/onClick=\{cancelar\}/g)).toHaveLength(2);
    expect(f).toMatch(/<Boton\s*ref=\{denuncia\}/);
    expect(f).toContain("denuncia.current?.focus({ preventScroll: true });");
  });

  it("«Denunciar» lo dice antes de mostrar el formulario", () => {
    const f = leer("../reportes/ReportarAviso.tsx");
    expect(f).toMatch(/\{abierto && faltaCuenta === "si" \? \([\s\S]*Para denunciar, entra con tu cuenta[\s\S]*\) : abierto \? \([\s\S]*<fieldset>/);
  });
});
