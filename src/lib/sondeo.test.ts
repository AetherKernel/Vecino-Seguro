import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hayQuienComparte, type ContactoCirculo } from "./circulo";
import { INTERVALO_OCULTO_MS, sondearALaVista, type DocumentoVisible } from "./sondeo";

const MINUTO = 60_000;
const AHORA = 1_754_500_000_000;

function documentoFalso(estado: DocumentVisibilityState) {
  const destino = new EventTarget();
  const documento = {
    visibilityState: estado,
    addEventListener: destino.addEventListener.bind(destino),
    removeEventListener: destino.removeEventListener.bind(destino),
  };
  return {
    documento: documento as DocumentoVisible,
    pasarA(nuevo: DocumentVisibilityState) {
      documento.visibilityState = nuevo;
      destino.dispatchEvent(new Event("visibilitychange"));
    },
  };
}

describe("consultas solo con la app a la vista", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("a la vista consulta al empezar y en cada intervalo", () => {
    const consultar = vi.fn();
    sondearALaVista(consultar, MINUTO, null, documentoFalso("visible").documento);
    expect(consultar).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3 * MINUTO);
    expect(consultar).toHaveBeenCalledTimes(4);
  });

  it("oculta no consulta; al volver consulta en el momento y retoma el intervalo", () => {
    const consultar = vi.fn();
    const { documento, pasarA } = documentoFalso("visible");
    sondearALaVista(consultar, MINUTO, null, documento);
    pasarA("hidden");
    vi.advanceTimersByTime(60 * MINUTO);
    expect(consultar).toHaveBeenCalledTimes(1);
    pasarA("visible");
    expect(consultar).toHaveBeenCalledTimes(2);
    // Un segundo aviso de «visible» no duplica ni la consulta ni el temporizador.
    pasarA("visible");
    vi.advanceTimersByTime(MINUTO);
    expect(consultar).toHaveBeenCalledTimes(3);
  });

  it("si la app se abre oculta, espera a que la miren", () => {
    const consultar = vi.fn();
    const { documento, pasarA } = documentoFalso("hidden");
    sondearALaVista(consultar, MINUTO, null, documento);
    vi.advanceTimersByTime(5 * MINUTO);
    expect(consultar).not.toHaveBeenCalled();
    pasarA("visible");
    expect(consultar).toHaveBeenCalledTimes(1);
  });

  it("al detenerlo no vuelve a consultar ni al volver a la app", () => {
    const consultar = vi.fn();
    const { documento, pasarA } = documentoFalso("visible");
    sondearALaVista(consultar, MINUTO, null, documento)();
    pasarA("hidden");
    pasarA("visible");
    vi.advanceTimersByTime(5 * MINUTO);
    expect(consultar).toHaveBeenCalledTimes(1);
  });

  it("oculta y con de quién avisar: consulta cada 60 s, y al volver retoma el ritmo normal", () => {
    const consultar = vi.fn();
    const oculto = { intervaloMs: INTERVALO_OCULTO_MS, haceFalta: () => true, consultar: vi.fn() };
    const { documento, pasarA } = documentoFalso("visible");
    sondearALaVista(consultar, 20_000, oculto, documento);
    pasarA("hidden");
    // Un segundo aviso de «hidden» no reinicia la cuenta.
    vi.advanceTimersByTime(30_000);
    pasarA("hidden");
    vi.advanceTimersByTime(4 * MINUTO + 30_000);
    expect(oculto.consultar).toHaveBeenCalledTimes(5);
    expect(consultar).toHaveBeenCalledTimes(1);
    pasarA("visible");
    vi.advanceTimersByTime(MINUTO);
    expect(consultar).toHaveBeenCalledTimes(1 + 1 + 3);
    expect(oculto.consultar).toHaveBeenCalledTimes(5);
  });

  it("oculta y sin permiso o sin contactos: pausa; si dejan de compartir, también", () => {
    let haceFalta = false;
    const oculto = {
      intervaloMs: INTERVALO_OCULTO_MS,
      haceFalta: () => haceFalta,
      consultar: vi.fn(),
    };
    const { documento, pasarA } = documentoFalso("visible");
    sondearALaVista(vi.fn(), 20_000, oculto, documento);
    pasarA("hidden");
    vi.advanceTimersByTime(10 * MINUTO);
    expect(oculto.consultar).not.toHaveBeenCalled();
    haceFalta = true;
    vi.advanceTimersByTime(MINUTO);
    haceFalta = false;
    vi.advanceTimersByTime(10 * MINUTO);
    expect(oculto.consultar).toHaveBeenCalledTimes(1);
  });

  it("solo cuenta quien comparte ahora por un vínculo que sirve", () => {
    const c = {
      origen: "vinculo",
      compartiendo: true,
      invitacionExpiraEn: 1,
    } as ContactoCirculo;
    const hay = (cambio: Partial<ContactoCirculo>) => hayQuienComparte([{ ...c, ...cambio }], AHORA);
    expect(hay({})).toBe(true);
    expect(hayQuienComparte([], AHORA)).toBe(false);
    expect(hay({ compartiendo: false })).toBe(false);
    expect(hay({ dejoDeCompartir: true })).toBe(false);
    expect(hay({ origen: "manual" })).toBe(false);
    expect(hay({ invitacionExpiraEn: undefined })).toBe(false);
    // Un plazo que ya venció no cuenta; «hasta que lo detenga» y uno en curso, sí.
    expect(hay({ comparteHasta: AHORA })).toBe(false);
    expect(hay({ comparteHasta: AHORA + 1 })).toBe(true);
    expect(hay({ comparteHasta: null })).toBe(true);
  });

  it("una invitación vigente cuenta: la pueden aceptar, o renovar, con esta app oculta", () => {
    const c = {
      origen: "vinculo",
      compartiendo: false,
      invitacionExpiraEn: AHORA + 1,
    } as ContactoCirculo;
    expect(hayQuienComparte([c], AHORA)).toBe(true);
    expect(hayQuienComparte([c], AHORA + 1)).toBe(false);
    expect(hayQuienComparte([{ ...c, compartiendo: true, comparteHasta: AHORA - 1 }], AHORA)).toBe(true);
    expect(hayQuienComparte([{ ...c, dejoDeCompartir: true }], AHORA)).toBe(false);
  });

  it("oculta, el Círculo pide permiso y contactos, y lee también los reportes", () => {
    const circulo = readFileSync(
      new URL("../components/proveedores/CirculoProvider.tsx", import.meta.url),
      "utf8",
    );
    expect(circulo).toMatch(
      /permisoNotificaciones\(\) === "granted" && hayQuienComparte\(contactosRef\.current, Date\.now\(\)\)/,
    );
    expect(circulo).toMatch(
      /consultar: \(\) => \{\s*void recargarReportesRef\.current\(\);\s*void consultar\(\);/,
    );
  });

  it("los avisos se leen una sola vez al volver y, sin servidor, no se repiten nunca", () => {
    const app = readFileSync(
      new URL("../components/proveedores/AppProvider.tsx", import.meta.url),
      "utf8",
    );
    // La primera lectura es la del sondeo: otra suelta al montar la duplicaría.
    expect(app).toMatch(
      /if \(registro\.simulado\) \{\s*void recargar\(\);\s*return;\s*\}\s*return sondearALaVista\(\(\) => void recargar\(\), INTERVALO_REFRESCO_MS\);/,
    );
    expect(app).not.toMatch(/setInterval|visibilitychange/);
  });

  it("los contactos y los sismos se pausan; enviar la posición propia, nunca", () => {
    const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");
    const circulo = leer("../components/proveedores/CirculoProvider.tsx");
    expect(circulo).toMatch(/sondearALaVista\(\(\) => void consultar\(\), INTERVALO_SIMULACION_MS, \{/);
    expect(circulo).toMatch(/setInterval\(\s*\(\) => void publicar\(otorgamientosRef\.current\),/);
    expect(circulo).not.toContain("visibilityState");
    expect(leer("./sismos-compartidos.ts")).toMatch(
      /sondearALaVista\(\(\) => void consultar\(miTurno\), INTERVALO_REFRESCO_MS\)/,
    );
  });
});
