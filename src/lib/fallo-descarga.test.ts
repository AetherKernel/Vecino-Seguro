import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isValidElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { esFalloDeDescarga, recargarSiHayRed } from "./fallo-descarga";

/** `ErrorApp` se llama como función: los efectos corren y se pueden tocar sus botones. */
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useEffect: (efecto: () => void) => efecto(),
}));
const recargar = vi.fn();
let estado = "quieto";
vi.mock("@/components/ui/useRecargaSegura", () => ({ useRecargaSegura: () => ({ estado, recargar }) }));
const { default: ErrorApp } = await import("../app/error");

const deDescarga = () => Object.assign(new Error("Loading chunk 123 failed."), { name: "ChunkLoadError" });

describe("una pantalla que no se pudo descargar (V2-071)", () => {
  it("reconoce el fallo de descarga de cada navegador y no lo confunde con otros", () => {
    const deWebpack = new Error("algo");
    deWebpack.name = "ChunkLoadError";
    expect(esFalloDeDescarga(deWebpack)).toBe(true);
    expect(esFalloDeDescarga(new Error("Loading chunk 123 failed.\n(error: /_next/x.js)"))).toBe(true);
    expect(esFalloDeDescarga(new Error("Loading CSS chunk 9 failed."))).toBe(true);
    expect(esFalloDeDescarga(new TypeError("Importing a module script failed."))).toBe(true);
    expect(esFalloDeDescarga(new TypeError("Cannot read properties of undefined"))).toBe(false);
    expect(esFalloDeDescarga("ChunkLoadError")).toBe(false);
  });

  it("sin red no recarga; con la red de vuelta, sí", async () => {
    const recarga = vi.fn();
    await expect(recargarSiHayRed(() => Promise.reject(new TypeError("Failed to fetch")), recarga)).resolves.toBe(
      "sin_red",
    );
    expect(recarga).not.toHaveBeenCalled();
    await expect(recargarSiHayRed(() => Promise.resolve(), recarga)).resolves.toBe("recargando");
    expect(recarga).toHaveBeenCalledOnce();
  });

  it("si la red no responde, a los pocos segundos dice que no hay conexión y ya no recarga", async () => {
    vi.useFakeTimers();
    try {
      const recarga = vi.fn();
      let responder: () => void = () => undefined;
      const resultado = recargarSiHayRed(() => new Promise<void>((r) => (responder = r)), recarga);
      await vi.advanceTimersByTimeAsync(6_000);
      await expect(resultado).resolves.toBe("sin_red");
      responder();
      await vi.advanceTimersByTimeAsync(0);
      expect(recarga).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("nada en la interfaz recarga sin comprobar antes la red", () => {
    const src = fileURLToPath(new URL("..", import.meta.url));
    const sueltas = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((ruta) => /\.tsx?$/.test(ruta) && !/\.test\.tsx?$/.test(ruta))
      .filter((ruta) => /location\.reload\(/.test(readFileSync(join(src, ruta), "utf8")))
      .map((ruta) => basename(ruta));
    expect(sueltas).toEqual(["useRecargaSegura.ts"]);
  });
});

describe("los botones de la pantalla de error", () => {
  type Props = { onClick?: (e: unknown) => void; children?: ReactNode; disabled?: boolean };
  const reset = vi.fn();
  const buscar = (nodo: ReactNode, texto: string): Props | null => {
    if (Array.isArray(nodo)) {
      for (const hijo of nodo as ReactNode[]) {
        const hallado = buscar(hijo, texto);
        if (hallado) return hallado;
      }
      return null;
    }
    if (!isValidElement<Props>(nodo)) return null;
    if (nodo.props.onClick && nodo.props.children === texto) return nodo.props;
    return buscar(nodo.props.children, texto);
  };
  const boton = (error: Error, texto: string) => {
    const props = buscar(ErrorApp({ error, reset }), texto);
    if (!props) throw new Error(`falta «${texto}»`);
    return props;
  };
  const toque = (extra = {}) => ({ preventDefault: vi.fn(), ...extra });

  beforeEach(() => {
    recargar.mockReset();
    reset.mockReset();
    estado = "quieto";
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("no recarga por su cuenta, aunque el fallo vuelva después de recargar", () => {
    for (let i = 0; i < 3; i += 1) ErrorApp({ error: deDescarga(), reset });
    expect(recargar).not.toHaveBeenCalled();
  });

  it("si faltó un archivo de la app, los dos recargan de verdad", () => {
    boton(deDescarga(), "Reintentar").onClick?.(toque());
    expect(recargar.mock.calls).toEqual([[]]);
    expect(reset).not.toHaveBeenCalled();

    const inicio = toque();
    boton(deDescarga(), "Ir al inicio").onClick?.(inicio);
    expect(inicio.preventDefault).toHaveBeenCalledOnce();
    expect(recargar.mock.calls).toEqual([[], ["/"]]);
  });

  it("con cualquier otro error siguen como antes", () => {
    const otro = new TypeError("Cannot read properties of undefined");
    boton(otro, "Reintentar").onClick?.(toque());
    expect(reset).toHaveBeenCalledOnce();
    const inicio = toque();
    boton(otro, "Ir al inicio").onClick?.(inicio);
    expect(inicio.preventDefault).not.toHaveBeenCalled();
    expect(recargar).not.toHaveBeenCalled();
  });

  it("mientras comprueba la red no se puede tocar otra vez", () => {
    estado = "probando";
    expect(boton(deDescarga(), "Probando…").disabled).toBe(true);
  });
});
