import type { MouseEvent, ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ID_HOSPITALES } from "@/components/emergencia/HospitalesCercanos";
import { AccesoHospitales } from "./AccesoHospitales";

/** Lo justo para pintar el componente sin navegador y correr sus efectos, si los tuviera. */
const react = vi.hoisted(() => ({ refs: [] as { current: unknown }[], turno: 0, efectos: [] as (() => unknown)[] }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: (inicial: unknown) => (react.refs[react.turno++] ??= { current: inicial }),
  useEffect: (efecto: () => unknown) => void react.efectos.push(efecto),
}));

const telefono = vi.hoisted(() => ({
  coordenada: null as { lat: number; lng: number } | null,
  estado: "inactiva",
  solicitar: vi.fn(),
}));
vi.mock("@/components/proveedores/UbicacionProvider", () => ({ useUbicacion: () => telefono }));
vi.mock("@/components/movimiento/ProveedorMovimiento", () => ({ useMovimiento: () => true }));

const titulo = { id: ID_HOSPITALES, scrollIntoView: vi.fn(), focus: vi.fn() };

function pintar() {
  react.turno = 0;
  react.efectos = [];
  const enlace = AccesoHospitales() as ReactElement<{ onClick: (e: MouseEvent) => void }>;
  for (const efecto of react.efectos) efecto();
  return { tocar: () => enlace.props.onClick({ preventDefault: () => undefined } as MouseEvent) };
}

beforeEach(() => {
  react.refs = [];
  Object.assign(telefono, { coordenada: null, estado: "inactiva" });
  vi.clearAllMocks();
  // El foco se queda en el título: deslizar la página no lo mueve.
  vi.stubGlobal("document", { activeElement: titulo, getElementById: (id: string) => (id === ID_HOSPITALES ? titulo : null) });
});
afterEach(() => vi.unstubAllGlobals());

describe("«Hospitales cerca» de Inicio (V2-202)", () => {
  it("al tocarlo lleva a la tarjeta y pide la ubicación", () => {
    pintar().tocar();
    expect(titulo.scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "start", behavior: "smooth" });
    expect(titulo.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(telefono.solicitar).toHaveBeenCalledOnce();
  });

  it("cuando la ubicación llega, la página no se mueve", () => {
    pintar().tocar();
    telefono.estado = "buscando";
    pintar();
    Object.assign(telefono, { coordenada: { lat: -12.1, lng: -77 }, estado: "lista" });
    pintar();
    expect(titulo.scrollIntoView).toHaveBeenCalledOnce();
  });

  it("tampoco si primero falló y el permiso se dio después", () => {
    pintar().tocar();
    telefono.estado = "error";
    pintar();
    Object.assign(telefono, { coordenada: { lat: -12.1, lng: -77 }, estado: "lista" });
    pintar();
    expect(titulo.scrollIntoView).toHaveBeenCalledOnce();
  });

  it("con el permiso bloqueado no vuelve a pedirla, pero lleva a la tarjeta, que explica cómo activarla", () => {
    telefono.estado = "denegada";
    pintar().tocar();
    expect(telefono.solicitar).not.toHaveBeenCalled();
    expect(titulo.scrollIntoView).toHaveBeenCalledOnce();
  });
});
