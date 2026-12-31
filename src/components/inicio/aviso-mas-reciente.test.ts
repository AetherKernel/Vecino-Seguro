import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AvisoMasReciente } from "./AvisoMasReciente";

const AHORA = Date.UTC(2026, 11, 31, 18);
const base = {
  id: "a b",
  categoria: "infraestructura" as const,
  descripcion: "Poste inclinado sobre la vereda",
  creadoEn: AHORA - 48 * 60_000,
  corroboraciones: 0,
};
const pinta = (cambios: Partial<typeof base>) =>
  renderToStaticMarkup(createElement(AvisoMasReciente, { aviso: { ...base, ...cambios }, ahora: AHORA }));

describe("el aviso más reciente de Inicio (ADR-169)", () => {
  it("muestra su texto, se abre en el Mapa y dice que nadie lo confirmó", () => {
    const html = pinta({});
    expect(html).toContain('href="/mapa?aviso=a%20b"');
    expect(html).toContain("Poste inclinado sobre la vereda");
    expect(html).toContain("hace 48 min");
    expect(html).toContain("Sin confirmar");
    expect(html).toContain("line-clamp-2");
  });

  it("dice cuántos lo confirmaron", () => {
    expect(pinta({ corroboraciones: 1 })).toContain("1 lo confirmó");
    expect(pinta({ corroboraciones: 3 })).toContain("3 lo confirmaron");
  });

  it("sin texto dice el tipo, una sola vez", () => {
    const html = pinta({ descripcion: "" });
    expect(html).toContain("Infraestructura en riesgo");
    expect(html).not.toContain(">Infraestructura</span>");
  });
});
