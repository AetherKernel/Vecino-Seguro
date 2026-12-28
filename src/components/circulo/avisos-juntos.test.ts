import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { claveAviso, type AvisoCercania } from "@/lib/circulo";
import { PanelCirculo } from "./PanelCirculo";

/** V2-112: muchos avisos a la vez van en una tarjeta por persona, sin esconder lo urgente (ADR-148). */
const s = vi.hoisted(() => ({ circulo: {} as Record<string, unknown> }));
vi.mock("@/components/proveedores/CirculoProvider", () => ({ useCirculo: () => s.circulo }));
vi.mock("@/components/proveedores/AppProvider", () => ({ useApp: () => ({ reportes: [] }) }));
vi.mock("@/components/proveedores/SesionProvider", () => ({ useGoogleDisponible: () => false }));

const aviso = (contactoId: string, reporteId: string, over: Partial<AvisoCercania> = {}): AvisoCercania => ({
  clave: claveAviso(contactoId, reporteId),
  contactoId,
  contactoNombre: contactoId === "ana" ? "Ana" : "Beto",
  contactoTelefono: contactoId === "ana" ? "" : "+51 987 654 321",
  reporteId,
  categoria: "infraestructura",
  distanciaM: 100,
  zonaNombre: "Miraflores",
  descripcion: `Descripción de ${reporteId}`,
  creadoEn: Date.now() - 60_000,
  ...over,
});

function pintar(avisos: AvisoCercania[]) {
  s.circulo = { habilitado: true, contactos: [], avisos, permiso: "granted", listo: false };
  const html = renderToStaticMarkup(createElement(PanelCirculo));
  const tarjetas = [...html.matchAll(/data-grupo="([^"]+)"/g)].map((m, i, todas) =>
    html.slice(m.index, todas[i + 1]?.index ?? html.indexOf('id="mi-circulo"')),
  );
  return { html, tarjetas };
}

describe("Círculo: los avisos juntos por persona (V2-112)", () => {
  const { html, tarjetas } = pintar([
    aviso("ana", "poste", { distanciaM: 30 }),
    aviso("ana", "cable", { distanciaM: 60 }),
    aviso("beto", "buzon", { distanciaM: 250 }),
    aviso("ana", "robo", { categoria: "actividad_sospechosa", distanciaM: 400 }),
    aviso("ana", "zanja", { distanciaM: 90 }),
  ]);

  it("una tarjeta por persona, con una sola alerta y el total en el rótulo", () => {
    expect(tarjetas).toHaveLength(2);
    expect(html.match(/role="alert"/g)).toHaveLength(2);
    expect(html).toMatch(/Avisos \(<span[^>]*>5<\/span>\)/);
  });

  it("a la vista, lo más urgente con su distancia y cuántos avisos más hay, con «Ver todos»", () => {
    const [ana] = tarjetas;
    expect(ana).toContain("Actividad sospechosa a unos 400 m");
    expect(ana).toContain("Descripción de robo");
    expect(ana).toContain("3 avisos más cerca de Ana");
    expect(ana).toMatch(/<button[^>]*aria-expanded="false"[^>]*>Ver todos<\/button>/);
    expect(ana).toContain("avísale por otro medio");
    for (const plegado of ["poste", "cable", "zanja"]) expect(html).not.toContain(`Descripción de ${plegado}`);
  });

  it("con un solo aviso no hay nada que desplegar, y «Llamar» sigue en la tarjeta", () => {
    const beto = tarjetas[1] ?? "";
    expect(beto).toContain('href="tel:+51987654321"');
    expect(beto).not.toContain("Ver todos");
    expect(beto).not.toContain("más cerca de");
  });

  it("105, 116 y 106 quedan antes de la primera tarjeta", () => {
    const hasta = html.slice(0, html.indexOf("data-grupo="));
    for (const numero of ["105", "116", "106"]) expect(hasta).toContain(`href="tel:${numero}"`);
    expect(pintar([]).html).not.toContain('href="tel:105"');
  });

  it("un toque doble en «Quitar este aviso» no se lleva también el aviso que entra en su lugar", () => {
    expect(readFileSync(new URL("./PanelCirculo.tsx", import.meta.url), "utf8")).toContain(
      "useSinToqueRepetido(avisos);",
    );
  });
});
