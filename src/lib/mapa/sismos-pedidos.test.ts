import { afterEach, expect, it } from "vitest";
import { comoAbreElMapa, leerMemoriaMapa } from "./memoria";
import { olvidarSismos, pedirSismos, sismosPedidos } from "./sismos-pedidos";

const comas = { lat: -11.93, lng: -77.05 };
afterEach(olvidarSismos);

it("«Último sismo en el Perú» abre el Mapa en los sismos, también con un distrito en Inicio, y sirve una vez", () => {
  expect(sismosPedidos()).toBe(false);
  pedirSismos();
  expect(sismosPedidos()).toBe(true);
  for (const distrito of [null, "Comas"]) {
    const abre = comoAbreElMapa(leerMemoriaMapa(), {
      conEnlace: false,
      distrito,
      centroDistrito: distrito ? comas : null,
      yo: null,
    });
    expect(abre.lista).toBe("sismos");
    expect(abre.desplazamiento).toEqual({ pagina: 0, panel: 0 });
  }
  olvidarSismos();
  expect(sismosPedidos()).toBe(false);
});
