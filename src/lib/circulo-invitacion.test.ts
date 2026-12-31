import { describe, expect, it, vi } from "vitest";
import { aplicarLectura, type ContactoCirculo } from "./circulo";
import {
  accionDeCodigo,
  aplicarCambiosDeVinculos,
  invitacionPendiente,
  registrarCodigoNuevo,
} from "./circulo-invitacion";
import type { ResultadoCanal } from "./circulo-transporte";
import type { InvitacionCirculo } from "./circulo-vinculos";

/** V2-132: a quien ya está en el círculo se le puede volver a enviar un código, sin duplicarlo. */
const AHORA = 1_754_500_000_000;
const HORA = 3_600_000;

const rosa = (cambios: Partial<ContactoCirculo> = {}): ContactoCirculo => ({
  id: "v-viejo",
  nombre: "Rosa",
  telefono: "+51 987 654 321",
  relacion: "Madre",
  alias: "esperando aceptación",
  compartiendo: false,
  coordenada: null,
  actualizadoEn: 0,
  radioAvisoM: 1000,
  origen: "vinculo",
  vinculoId: "viejo",
  clave: "clave-vieja",
  invitacionExpiraEn: AHORA + HORA,
  ...cambios,
});

const vencido = rosa({ invitacionExpiraEn: AHORA - 1 });
const dejo = rosa({ dejoDeCompartir: true, actualizadoEn: AHORA - HORA, invitacionExpiraEn: AHORA - 1 });
const compartiendo = rosa({
  compartiendo: true,
  coordenada: { lat: -12.05, lng: -77.03 },
  actualizadoEn: AHORA - 1_000,
});

const invitacion: InvitacionCirculo = { v: 2, id: "nuevo", k: "clave-nueva", alias: "yo", expiraEn: AHORA + 24 * HORA };

async function enviar(contacto: ContactoCirculo, canal: ResultadoCanal | "sin_red" | "sin_sesion" = "ok") {
  let lista = [contacto];
  const darDeBaja = vi.fn();
  const resultado = await registrarCodigoNuevo({
    datos: { nombre: contacto.nombre, telefono: contacto.telefono, relacion: "", radioAvisoM: 0, reemplazaId: contacto.id },
    invitacion,
    contactos: () => lista,
    ahora: () => AHORA,
    registrar: async () => canal,
    sigueLaCuenta: () => true,
    guardar: (siguientes) => void (lista = siguientes),
    darDeBaja,
  });
  return { resultado, lista, darDeBaja };
}

describe("qué se ofrece sobre el código de cada contacto", () => {
  it("con el código vigente y sin aceptar, volver a verlo: es el mismo", () => {
    expect(accionDeCodigo(rosa(), AHORA)).toBe("ver");
    expect(invitacionPendiente(rosa(), "yo", AHORA)).toEqual({
      v: 2,
      id: "viejo",
      k: "clave-vieja",
      alias: "yo",
      expiraEn: AHORA + HORA,
    });
  });

  it("vencido, cortado o con su tiempo acabado, otro código", () => {
    expect(accionDeCodigo(vencido, AHORA)).toBe("otro");
    expect(invitacionPendiente(vencido, "yo", AHORA)).toBeNull();
    expect(accionDeCodigo(dejo, AHORA)).toBe("otro");
    // Aunque su último punto sea reciente: a esa hora ya salió del mapa.
    expect(accionDeCodigo({ ...compartiendo, comparteHasta: AHORA }, AHORA)).toBe("otro");
  });

  it("quien comparte, o puede estar haciéndolo, no recibe la oferta", () => {
    expect(accionDeCodigo(compartiendo, AHORA)).toBeNull();
    expect(accionDeCodigo({ ...compartiendo, actualizadoEn: AHORA - HORA }, AHORA)).toBeNull();
    expect(accionDeCodigo({ ...compartiendo, comparteHasta: AHORA + 1 }, AHORA)).toBeNull();
    expect(accionDeCodigo(rosa({ origen: "demo" }), AHORA)).toBeNull();
    expect(accionDeCodigo(rosa({ origen: "manual" }), AHORA)).toBe("primero");
  });
});

describe("enviar otro código", () => {
  it.each([
    ["vencido", vencido],
    ["que dejó de compartir", dejo],
  ])("con un contacto %s queda uno solo, con sus datos y el vínculo nuevo", async (_, contacto) => {
    const { resultado, lista, darDeBaja } = await enviar(contacto);
    expect(resultado).toBe("ok");
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({
      id: "v-viejo",
      nombre: "Rosa",
      telefono: "+51 987 654 321",
      relacion: "Madre",
      radioAvisoM: 1000,
      vinculoId: "nuevo",
      clave: "clave-nueva",
      coordenada: null,
      actualizadoEn: 0,
    });
    expect(lista[0]?.dejoDeCompartir).toBeUndefined();
    expect(darDeBaja).toHaveBeenCalledExactlyOnceWith("viejo", "clave-vieja");
  });

  it.each<ResultadoCanal | "sin_red" | "sin_sesion">(["fallo", "no_disponible", "sin_vinculo", "sin_red", "sin_sesion"])(
    "si el canal responde «%s», el contacto queda como estaba y su vínculo no se da de baja",
    async (canal) => {
      const { resultado, lista, darDeBaja } = await enviar(vencido, canal);
      expect(resultado).toBe(canal === "sin_red" || canal === "sin_sesion" ? canal : "fallo");
      expect(lista).toEqual([vencido]);
      expect(darDeBaja).not.toHaveBeenCalled();
    },
  );

  it("si mientras tanto empezó a compartir, no se corta ni se duplica", async () => {
    const { resultado, lista, darDeBaja } = await enviar(compartiendo);
    expect(resultado).toBe("fallo");
    expect(lista).toEqual([compartiendo]);
    expect(darDeBaja).not.toHaveBeenCalled();
  });

  it("una lectura tardía del enlace viejo no pinta su punto en el vínculo nuevo", async () => {
    const { lista } = await enviar(dejo);
    const tardia = aplicarLectura(
      dejo,
      {
        revocado: false,
        posicion: { coordenada: { lat: -12.1, lng: -77 }, precisionM: 10, timestamp: AHORA, alias: "r", expiraEn: null },
      },
      AHORA,
    );
    expect(tardia).not.toBeNull();
    expect(aplicarCambiosDeVinculos(lista, new Map([["viejo", tardia ?? {}]]))).toEqual(lista);
    expect(aplicarCambiosDeVinculos(lista, new Map([["nuevo", tardia ?? {}]]))[0]?.coordenada).not.toBeNull();
  });
});
