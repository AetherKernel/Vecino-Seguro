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

  it("«Denunciar» lo dice antes de mostrar el formulario", () => {
    const f = leer("../reportes/ReportarAviso.tsx");
    expect(f).toMatch(/\{abierto && faltaCuenta === "si" \? \([\s\S]*Para denunciar, entra con tu cuenta[\s\S]*\) : abierto \? \([\s\S]*<fieldset>/);
  });
});
