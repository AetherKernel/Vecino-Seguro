import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IndicadorRed } from "./IndicadorRed";

let sinConexion = false;
let app = { registro: { simulado: false, explicacion: "Los ven los demás." }, errorRed: null as string | null };
vi.mock("./useSinConexion", () => ({ useSinConexion: () => sinConexion }));
vi.mock("@/components/proveedores/AppProvider", () => ({ useApp: () => app }));
const pintar = () => renderToStaticMarkup(createElement(IndicadorRed));

describe("la etiqueta de la red no dice «conectado» cuando no lo está (V2-196)", () => {
  beforeEach(() => {
    sinConexion = false;
    app = { registro: { simulado: false, explicacion: "Los ven los demás." }, errorRed: null };
  });

  it("con red, verde y «Red de vecinos»", () => {
    expect(pintar()).toMatch(/text-exito.*Red de vecinos/);
  });

  it("sin conexión, gris y «Sin conexión», aunque también haya fallado la lectura", () => {
    sinConexion = true;
    app.errorRed = "No pudimos comunicarnos";
    expect(pintar()).toContain("Sin conexión");
    expect(pintar()).not.toMatch(/exito|Red de vecinos|title=/);
  });

  it("con red pero sin respuesta del servidor, tampoco es verde", () => {
    app.errorRed = "No pudimos comunicarnos";
    expect(pintar()).toContain("Sin respuesta");
    expect(pintar()).not.toContain("exito");
  });

  it("si los avisos quedan en el teléfono, la red no cambia lo que dice", () => {
    sinConexion = true;
    app.registro.simulado = true;
    expect(pintar()).toContain("Solo en tu teléfono");
  });
});
