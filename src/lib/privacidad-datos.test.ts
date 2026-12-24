import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  HECHOS_DE_PRIVACIDAD,
  HECHOS_TERMINOS,
  LO_ANTERIOR_A_ESTA_VERSION,
  LO_QUE_NO_SE_BORRA,
  PRIVACIDAD_RESUMIDA,
  QUIEN_INTERVIENE,
} from "./privacidad-datos";

const leer = (ruta: string) => readFileSync(ruta, "utf8");

describe("privacidad-datos", () => {
  const todas = [
    ...HECHOS_DE_PRIVACIDAD,
    ...PRIVACIDAD_RESUMIDA,
    ...LO_QUE_NO_SE_BORRA,
    ...LO_ANTERIOR_A_ESTA_VERSION,
    ...QUIEN_INTERVIENE,
    ...HECHOS_TERMINOS,
  ];

  it("no promete que todo vive solo en el teléfono: el Círculo pasa por el servidor", () => {
    const privacidad = HECHOS_DE_PRIVACIDAD.join(" ");
    expect(privacidad).toMatch(/mensaje cifrado/);
    expect(privacidad).toMatch(/menos de 15 minutos/);
    for (const linea of todas) {
      expect(linea).not.toMatch(/no en un servidor nuestro|no hay un servidor|sirve para evitar avisos falsos/i);
    }
  });

  it("dice la ubicación que guarda hoy (~100 m) y que nada va a una autoridad", () => {
    expect(HECHOS_DE_PRIVACIDAD.join(" ")).toMatch(/redondeada a unos 100 m/);
    expect(PRIVACIDAD_RESUMIDA.join(" ")).toMatch(/redondeada a unos 100 m/);
    expect(HECHOS_DE_PRIVACIDAD.join(" ")).toMatch(/no envía tus avisos a la policía/);
    for (const linea of [...HECHOS_DE_PRIVACIDAD, ...PRIVACIDAD_RESUMIDA]) {
      expect(linea).not.toMatch(/tocas Serenazgo/);
    }
  });

  it("lo enviado antes de esta versión se dice en /privacidad y en /borrar-cuenta, sin fecha fija", () => {
    const anterior = LO_ANTERIOR_A_ESTA_VERSION.join(" ");
    expect(anterior).toMatch(/Arbitrum Sepolia/);
    expect(anterior).toMatch(/no se puede borrar/);
    expect(anterior).toMatch(/Antes de esta versión/);
    expect(anterior).toMatch(/firma digital o usó una billetera/);
    expect(anterior).not.toMatch(/\d{4}/);
    expect(anterior).toMatch(/Serenazgo, Policía y Ambulancia/);
    // Lo que viajaba de verdad (V2-033): también el código de la foto, y el reenvío iba a un servicio externo, no a una autoridad.
    expect(anterior).toMatch(/si había foto, su código/);
    expect(anterior).toMatch(/servicio externo conectado/);
    expect(anterior).not.toMatch(/en su poder|canal con una autoridad/);
    for (const linea of LO_ANTERIOR_A_ESTA_VERSION) expect(LO_QUE_NO_SE_BORRA).toContain(linea);
    expect(leer("src/app/privacidad/page.tsx")).toContain("LO_ANTERIOR_A_ESTA_VERSION");
    expect(leer("src/app/borrar-cuenta/page.tsx")).toContain("LO_QUE_NO_SE_BORRA");
  });

  it("las tres pantallas leen sus textos de este módulo", () => {
    for (const ruta of [
      "src/app/privacidad/page.tsx",
      "src/app/acerca/page.tsx",
      "src/app/borrar-cuenta/page.tsx",
    ]) {
      expect(leer(ruta), ruta).toContain("@/lib/privacidad-datos");
    }
  });

  it("la pantalla de acceso y la de Cuenta no afirman cosas que main no tiene", () => {
    for (const ruta of ["src/components/cuenta/AccesoGoogle.tsx", "src/components/cuenta/PanelCuenta.tsx"]) {
      const fuente = leer(ruta);
      expect(fuente, ruta).not.toMatch(
        /único que llega a la cadena|2 de 3 firmas|revelacion selectiva|reaparecen cuando vuelvas|seed phrase|comprobante en cadena|<FirmaDigital|<RevelacionSelectiva/,
      );
    }
  });
});
