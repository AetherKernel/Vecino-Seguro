import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FRESCURA_UBICACION_MS } from "./circulo";
import {
  REINTENTO_DE_CORTE,
  crearCortes,
  textoCorteSinConfirmar,
  type CortePendiente,
} from "./circulo-corte";
import type { OtorgamientoCirculo } from "./circulo-vinculos";

const AHORA = 1_754_500_000_000;
const { esperaMs, duracionMs } = REINTENTO_DE_CORTE;

const permiso = (vinculoId: string, aliasObservador: string): OtorgamientoCirculo => ({
  vinculoId,
  aliasObservador,
  clave: "MTIzNDU2Nzg5MDEyMzQ1Ng",
  otorgadoEn: AHORA,
  expiraEn: null,
  revocadoEn: null,
});
const ROSA = permiso("rosa", "vecina-1");
const LUIS = permiso("luis", "vecino-2");

function montar(responde: (vinculoId: string) => boolean) {
  let vistos: readonly CortePendiente[] = [];
  let aceptados: string[] = [];
  const cortar = vi.fn(async (o: OtorgamientoCirculo, dudoso: boolean) => responde(o.vinculoId) && !dudoso);
  const pedir = crearCortes({
    cortar,
    aceptadoDeNuevo: (o) => aceptados.includes(o.vinculoId),
    alCambiar: (p) => (vistos = p),
  });
  return {
    cortar,
    pedir,
    alias: () => vistos.map((p) => p.alias),
    volverAAceptar: (id: string) => (aceptados = [...aceptados, id]),
  };
}

describe("dejar de compartir", () => {
  beforeEach(() => void vi.useFakeTimers({ now: AHORA }));
  afterEach(() => void vi.useRealTimers());

  it("si el canal lo confirma, no avisa ni insiste", async () => {
    const m = montar(() => true);
    await m.pedir(ROSA);
    await vi.advanceTimersByTimeAsync(duracionMs);
    expect(m.cortar).toHaveBeenCalledTimes(1);
    expect(m.alias()).toEqual([]);
  });

  it("si no, avisa e insiste hasta que lo confirme, y entonces quita el aviso", async () => {
    let hayRed = false;
    const m = montar(() => hayRed);
    void m.pedir(ROSA);
    await vi.advanceTimersByTimeAsync(2 * esperaMs);
    expect(m.alias()).toEqual(["vecina-1"]);
    expect(m.cortar).toHaveBeenCalledTimes(3);
    hayRed = true;
    await vi.advanceTimersByTimeAsync(duracionMs);
    expect(m.alias()).toEqual([]);
    expect(m.cortar).toHaveBeenCalledTimes(4);
  });

  it("no insiste para siempre: para cuando el último punto ya no puede verse", async () => {
    expect(duracionMs).toBe(FRESCURA_UBICACION_MS);
    const m = montar(() => false);
    void m.pedir(ROSA);
    await vi.advanceTimersByTimeAsync(duracionMs - 1);
    expect(m.alias()).toEqual(["vecina-1"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(m.alias()).toEqual([]);
    const total = m.cortar.mock.calls.length;
    await vi.advanceTimersByTimeAsync(duracionMs);
    expect(m.cortar).toHaveBeenCalledTimes(total);
  });

  it("el corte de una persona no tapa el de otra", async () => {
    let luisListo = false;
    const m = montar((id) => id === "luis" && luisListo);
    void m.pedir(ROSA);
    void m.pedir(LUIS);
    await vi.advanceTimersByTimeAsync(0);
    expect(m.alias()).toEqual(["vecina-1", "vecino-2"]);
    luisListo = true;
    await vi.advanceTimersByTimeAsync(esperaMs);
    expect(m.alias()).toEqual(["vecina-1"]);
  });

  it("pedir dos veces el mismo corte deja un solo reintento y un solo aviso", async () => {
    const m = montar(() => false);
    void m.pedir(ROSA);
    void m.pedir(ROSA);
    await vi.advanceTimersByTimeAsync(3 * esperaMs);
    expect(m.alias()).toEqual(["vecina-1"]);
    expect(m.cortar).toHaveBeenCalledTimes(2 + 3);
  });

  it("espera un minuto a un envío perdido; después, que el servidor no conozca el vínculo ya vale", async () => {
    // `montar` da por malo el corte mientras haya duda, como el 404 de un vínculo sin envíos.
    const m = montar(() => true);
    void m.pedir(ROSA, true);
    await vi.advanceTimersByTimeAsync(59_999);
    expect(m.alias()).toEqual(["vecina-1"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(m.alias()).toEqual([]);
    expect(m.cortar.mock.calls.map(([, dudoso]) => dudoso)).toEqual([true, true, true, false]);
  });

  it("volver a aceptar lo cancela, sin pedir otro corte que apagaría lo nuevo", async () => {
    const m = montar(() => false);
    void m.pedir(ROSA);
    await vi.advanceTimersByTimeAsync(0);
    m.volverAAceptar("rosa");
    await vi.advanceTimersByTimeAsync(duracionMs);
    expect(m.cortar).toHaveBeenCalledTimes(1);
    expect(m.alias()).toEqual([]);
  });

  it("el aviso dice a quién, el plazo, y no afirma que le llegó un punto", () => {
    expect(textoCorteSinConfirmar("vecina-1")).toMatch(
      /ya no le envía tu ubicación a vecina-1.*si ya le había llegado tu ubicación.*unos 15 minutos/,
    );
  });

  it("el aviso trae el foco o se anuncia como `alert`, nunca las dos cosas (V2-070)", () => {
    const leer = (n: string) =>
      readFileSync(new URL(`../components/circulo/${n}.tsx`, import.meta.url), "utf8");
    const aviso = leer("AvisosDeCorte");
    expect(aviso).toContain('role={conFoco ? "group" : "alert"}');
    // Solo por algo que la persona acaba de tocar: cortar a una o vaciar.
    expect(aviso).toContain("fueUnToque(tocadoEn.current, Date.now()) && focoLibre(document)");
    expect(leer("VincularCirculo")).toMatch(/tocadoEn\.current = Date\.now\(\);\s*revocarOtorgamiento/);
    expect(leer("PanelCirculo")).toMatch(/tocadoEn\.current = Date\.now\(\);\s*reiniciarCirculo/);
  });

  it("al vaciar, la vista y el foco van a «Mi círculo», donde se ve el resultado", () => {
    const panel = readFileSync(
      new URL("../components/circulo/PanelCirculo.tsx", import.meta.url),
      "utf8",
    );
    expect(panel).toContain("llevarA(miCirculo.current)");
    expect(panel).toMatch(/ref=\{miCirculo\}\s*id=\{ID_MI_CIRCULO\}\s*tabIndex=\{-1\}/);
  });

  it("el aviso no sale si el vínculo volvió a estar activo", () => {
    const pantalla = readFileSync(
      new URL("../components/circulo/AvisosDeCorte.tsx", import.meta.url),
      "utf8",
    );
    expect(pantalla).toMatch(/cortesPendientes\.filter\(\s*\(c\) => !activos\.some/);
    expect(pantalla).toContain("sinConfirmar.map(");
  });

  it("todo lo que corta pasa por aquí, y vaciar el Círculo no lo cancela", () => {
    const proveedor = readFileSync(
      new URL("../components/proveedores/CirculoProvider.tsx", import.meta.url),
      "utf8",
    );
    // Solo cuenta un permiso NUEVO: que la lista quede vacía no es volver a aceptar.
    expect(proveedor).toMatch(/x\.revocadoEn === null && x\.otorgadoEn > o\.otorgadoEn/);
    expect(proveedor).toContain("cortar: (o, dudoso) => void pedirCorte(o, dudoso),");
    expect(proveedor).toMatch(/if \(objetivo\) void pedirCorte\(objetivo, envioPerdido\(objetivo\)\)/);
  });

  it("vaciar el Círculo también corta a cada persona activa, y la pregunta lo dice", () => {
    const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");
    const vaciar = /const reiniciarCirculo = useCallback\([\s\S]*?\n  \}, \[/.exec(
      leer("../components/proveedores/CirculoProvider.tsx"),
    )?.[0];
    expect(vaciar).toMatch(/vigenciaDe\(o, ahora\) === "activo"/);
    expect(vaciar).toContain("for (const o of activos) void pedirCorte(o, envioPerdido(o));");
    expect(leer("../components/circulo/PanelCirculo.tsx")).toContain(
      "También dejas de compartir tu ubicación.",
    );
  });
});
