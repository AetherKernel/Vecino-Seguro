import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { NIVELES_INTENSIDAD, type IdIntensidad } from "@/lib/sismos-oficiales";
import { TarjetaSismo } from "./ListaSismos";

const pintar = (miIntensidad: IdIntensidad | null) =>
  renderToStaticMarkup(
    createElement(TarjetaSismo, {
      entrada: {
        sismo: {
          id: "a",
          magnitud: 5.2,
          tipoMagnitud: "ML",
          ocurridoEn: 0,
          epicentro: { lat: -12.4, lng: -77.2 },
          profundidadKm: 40,
          referencia: "x",
          intensidadMaxima: null,
          fuente: "IGP",
        },
        alerta: { alertar: false, distanciaKm: null, rumbo: null },
        miIntensidad,
      } as unknown as Parameters<typeof TarjetaSismo>[0]["entrada"],
      mapa: { totalRespuestas: 0, zonas: [] } as unknown as Parameters<typeof TarjetaSismo>[0]["mapa"],
      onResponder: () => undefined,
    }),
  );
/** Los textos que comparten sitio, encima de los niveles. */
const sitio = (html: string) => /<div class="grid \*:col-start-1 \*:row-start-1">([\s\S]*?)<div role="group"/.exec(html.replaceAll("&gt;", ">"))?.[1] ?? "";
const sinVisibilidad = (html: string) => html.replaceAll(/ ?invisible/g, "").replaceAll(/ "/g, '"');

it("al responder, los niveles no se mueven: la pregunta y todas las respuestas ya ocupaban su sitio", () => {
  const antes = sitio(pintar(null));
  expect(antes).toContain("¿Cómo lo sentiste tú?");
  expect(antes.match(/invisible/g)).toHaveLength(NIVELES_INTENSIDAD.length);
  for (const { id, etiqueta } of NIVELES_INTENSIDAD) {
    const despues = sitio(pintar(id));
    expect(sinVisibilidad(despues), etiqueta).toBe(sinVisibilidad(antes));
    // Se ve una sola, y es la suya.
    const visibles = despues.split(/(?=<div class="flex|<p class="text-base font-medium)/).filter((t) => t && !t.includes("invisible"));
    expect(visibles, etiqueta).toHaveLength(1);
    expect(visibles[0]).toContain(etiqueta);
  }
});
