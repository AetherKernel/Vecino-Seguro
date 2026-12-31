import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HospitalesCercanos } from "@/components/emergencia/HospitalesCercanos";
import { aplicarLectura, evaluarAvisos, type ContactoCirculo } from "@/lib/circulo";
import { estadoDeCompartir } from "@/lib/circulo-compartir";
import { avisosDelPunto, fraseDeMargen } from "@/lib/margen-ubicacion";
import { relojDelServidor } from "@/lib/hora-servidor";
import { textoBorradoListo } from "@/lib/privacidad-datos";
import { crearSeguidorDeUbicacion, type UbicacionDelTelefono } from "@/lib/seguidor-ubicacion";
import type { Reporte } from "@/lib/tipos";
import { PanelCirculo } from "./PanelCirculo";

const s = vi.hoisted(() => ({
  circulo: {} as Record<string, unknown>,
  reportes: [] as unknown[],
  ubicacion: {} as Record<string, unknown>,
}));
vi.mock("@/components/proveedores/CirculoProvider", () => ({ useCirculo: () => s.circulo }));
vi.mock("@/components/proveedores/AppProvider", () => ({ useApp: () => ({ reportes: s.reportes }) }));
vi.mock("@/components/proveedores/SesionProvider", () => ({ useGoogleDisponible: () => false }));
vi.mock("@/components/proveedores/UbicacionProvider", () => ({ useUbicacion: () => s.ubicacion }));
vi.mock("@/components/ubicacion/usePasosDeUbicacion", () => ({ usePasosDeUbicacion: () => "" }));
vi.mock("@/components/circulo/VincularCirculo", () => ({ VincularCirculo: () => null }));
vi.mock("@/components/circulo/AvisosDeAntes", () => ({ PreguntaContactosDeAntes: () => null }));

const PUNTO = { lat: -12.05, lng: -77.03 };
const beto = (cambios: Partial<ContactoCirculo> = {}): ContactoCirculo => ({
  id: "beto",
  nombre: "Beto",
  telefono: "",
  relacion: "Hermano",
  alias: "beto",
  compartiendo: true,
  coordenada: PUNTO,
  actualizadoEn: Date.now() - 1_000,
  radioAvisoM: 500,
  origen: "vinculo",
  vinculoId: "v",
  clave: "k",
  invitacionExpiraEn: Date.now() + 60_000,
  ...cambios,
});
const reporte = {
  id: "r",
  categoria: "actividad_sospechosa",
  coordenada: { lat: -12.0505, lng: -77.03 },
  creadoEn: Date.now() - 60_000,
  zonaNombre: "Cercado",
  descripcion: "Poste",
} as Reporte;

/** El servidor y este teléfono, en hora. */
const respondeElServidor = () => relojDelServidor.anotar(new Date().toUTCString(), relojDelServidor.alSalir());

function circulo(contacto: ContactoCirculo) {
  s.reportes = [reporte];
  s.circulo = { habilitado: true, contactos: [contacto], avisos: [], permiso: "granted", listo: true };
  return renderToStaticMarkup(createElement(PanelCirculo));
}

describe("Círculo: sin saber la hora del servidor (ADR-173)", () => {
  // Va primero: en este archivo todavía no respondió nadie.
  it("no enseña dónde está ni ofrece ir, y tampoco dice que haya terminado o fallado", () => {
    const html = circulo(beto({ precisionM: 5000, comparteHasta: Date.now() + 60_000 }));
    expect(html).toContain("Buscando su ubicación…");
    expect(html).not.toMatch(/Ver en el mapa|Compartiendo|Sin señal|Dejó de compartir|Ubicación aproximada|Actividad/);
    expect(circulo(beto({ coordenada: null, comparteHasta: 1 }))).toContain("terminó el tiempo que eligió");
    respondeElServidor();
    expect(circulo(beto())).toContain("Ver en el mapa");
  });
});

describe("Círculo: el margen de la ubicación que te comparten (V2-118)", () => {
  it("el margen del sobre llega al contacto y a sus avisos", () => {
    const cambio = aplicarLectura(
      beto({ actualizadoEn: 0 }),
      { revocado: false, posicion: { coordenada: PUNTO, precisionM: 5000, timestamp: 1, alias: "b", expiraEn: null } },
      2,
    );
    expect(cambio?.precisionM).toBe(5000);
    const [aviso] = evaluarAvisos([beto({ precisionM: 5000 })], [reporte], Date.now(), new Set());
    expect(aviso?.precisionM).toBe(5000);
  });

  it("con margen amplio la tarjeta lo dice con la frase del Mapa y no afirma una distancia", () => {
    const html = circulo(beto({ precisionM: 5000 }));
    expect(html).toContain("Ubicación aproximada: puede fallar por unos 5 km.");
    expect(html).not.toMatch(/a unos \d/);
  });

  it("con un punto fino sigue como antes", () => {
    const html = circulo(beto({ precisionM: 20 }));
    expect(html).not.toContain("puede fallar");
    expect(html).toMatch(/a unos \d/);
  });
});

describe("Círculo: el botón del código según el contacto (V2-132)", () => {
  const sinPunto = { compartiendo: false, coordenada: null, actualizadoEn: 0 };

  it("esperando: verlo; vencido: otro; compartiendo: ninguno", () => {
    expect(circulo(beto(sinPunto))).toContain("Ver el código");
    expect(circulo(beto({ ...sinPunto, invitacionExpiraEn: Date.now() - 5_000 }))).toContain("Enviarle otro código");
    expect(circulo(beto())).not.toMatch(/Ver el código|Enviarle (otro|un) código/);
  });
});

describe("Círculo: con el permiso ya dado no se vuelve a pedir (V2-125)", () => {
  it("mientras busca dice que busca; sin permiso, lo pide", () => {
    expect(estadoDeCompartir("buscando", false, null, 0, true)).toBe("buscando");
    expect(estadoDeCompartir("buscando", false, null, 0, false)).toBe("esperando_permiso");
  });

  it("el seguidor sabe que el permiso está dado antes de la primera lectura, y cuándo se quita", () => {
    let ahora = {} as UbicacionDelTelefono;
    const gps = { watchPosition: () => 1, clearWatch: () => {}, getCurrentPosition: () => {} };
    const seguidor = crearSeguidorDeUbicacion({ gps: () => gps, alCambiar: (u) => void (ahora = u) });
    seguidor.permisoAlAbrir("granted");
    expect(ahora).toMatchObject({ estado: "buscando", permitida: true });
    seguidor.permisoCambio("prompt");
    expect(ahora.permitida).toBe(false);
  });
});

describe("Hospitales: el margen y el último punto conocido (V2-122)", () => {
  const hospitales = (precisionM: number, sinLecturaDesde: number | null) => {
    s.ubicacion = { coordenada: PUNTO, precisionM, sinLecturaDesde, estado: "lista", solicitar: () => {} };
    return renderToStaticMarkup(createElement(HospitalesCercanos));
  };

  it("con un punto impreciso o viejo se dice antes de las distancias", () => {
    expect(hospitales(3000, null)).toContain("puede fallar por unos 3 km");
    expect(hospitales(20, 1_000)).toContain("último punto conocido");
    expect(hospitales(20, null)).not.toMatch(/puede fallar|último punto/);
  });

  it("hasta 500 m no es un margen amplio", () => {
    expect(fraseDeMargen(500)).toBeNull();
    expect(avisosDelPunto(null, null)).toEqual([]);
  });
});

describe("el mensaje final del borrado (V2-126)", () => {
  it("solo «Borrar mi cuenta» con servidor dice que se borró de él", () => {
    expect(textoBorradoListo("cuenta", true)).toContain("borramos tus avisos y tus datos de nuestro servidor");
    expect(textoBorradoListo("cuenta", false)).not.toContain("servidor");
    expect(textoBorradoListo("telefono", true)).toContain("siguen ahí");
    expect(textoBorradoListo("telefono", false)).toBe("Listo: borramos solo lo de este teléfono.");
  });
});
