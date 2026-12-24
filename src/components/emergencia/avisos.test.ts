import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CabeceraResultado } from "@/components/reportar/CabeceraResultado";
import { autoridadAvisada } from "@/lib/emergencias";
import { EstadoDelAviso } from "./EstadoDelAviso";
import { LlamarEmergencia } from "./LlamarEmergencia";

const FOLIO = "VS-20261220-ABC123";
const aviso = (simulado: boolean, aceptado?: boolean) =>
  renderToStaticMarkup(createElement(EstadoDelAviso, { folio: FOLIO, simulado, aceptado }));

describe("aviso a la autoridad", () => {
  it("un envio simulado dice que la autoridad NO fue avisada y no muestra folio", () => {
    const html = aviso(true, true);
    expect(html).toContain("La autoridad NO fue avisada");
    expect(html).toContain("llama ahora");
    expect(html).not.toContain(FOLIO);
  });

  it("un envio que el destino no acepto, o sin ese dato, tampoco cuenta como aviso", () => {
    for (const html of [aviso(false, false), aviso(false)]) {
      expect(html).toContain("La autoridad NO fue avisada");
      expect(html).not.toContain(FOLIO);
    }
    expect(autoridadAvisada({ simulado: false })).toBe(false);
  });

  it("un envio real y aceptado mantiene el folio", () => {
    const html = aviso(false, true);
    expect(html).toContain(FOLIO);
    expect(html).not.toContain("NO fue avisada");
  });

  it("ofrece llamar a Policia, Bomberos y SAMU", () => {
    const html = renderToStaticMarkup(createElement(LlamarEmergencia));
    for (const numero of ["105", "116", "106"]) expect(html).toContain(`href="tel:${numero}"`);
  });
});

describe("confirmacion del reporte", () => {
  const cabecera = (soloLocal: boolean) =>
    renderToStaticMarkup(createElement(CabeceraResultado, { soloLocal, zonaNombre: "Comas" }));

  it("en modo local no promete que la red lo ve", () => {
    const html = cabecera(true);
    expect(html).toContain("solo en este teléfono");
    expect(html).not.toContain("ya lo puede ver");
  });

  it("con backend mantiene la confirmacion de la red", () => {
    expect(cabecera(false)).toContain("La red vecinal de Comas ya lo puede ver.");
  });
});
