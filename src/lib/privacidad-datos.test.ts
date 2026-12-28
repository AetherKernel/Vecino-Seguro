import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PaginaPrivacidad from "@/app/privacidad/page";
import PaginaTerminos from "@/app/terminos/page";
import {
  hechosDePrivacidad,
  hechosTerminos,
  LO_ANTERIOR_A_ESTA_VERSION,
  textoConfirmarBorrado,
  textoConfirmarBorradoTelefono,
  loQueNoSeBorra,
  quienInterviene,
} from "./privacidad-datos";
import { resumenDePrivacidad } from "./privacidad-resumen";

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");
const MODOS = [false, true] as const;

describe("privacidad-datos: hechos según el modo de registro", () => {
  it("lo anterior a esta versión se dice en /privacidad y en /borrar-cuenta, en los dos modos", () => {
    const privacidad = renderToStaticMarkup(createElement(PaginaPrivacidad));
    expect(privacidad).toContain("Lo que pasó antes de esta versión");
    expect(privacidad).toContain("Arbitrum Sepolia");
    expect(privacidad).toContain("Serenazgo, Policía y Ambulancia");
    expect(privacidad).toContain("Borrador en revisión legal");
    // /borrar-cuenta es async y pide el AppProvider: se comprueba que lista lo que no se borra.
    expect(leer("../app/borrar-cuenta/page.tsx")).toContain("loQueNoSeBorra(modoApi)");
    for (const modoApi of MODOS) {
      for (const linea of LO_ANTERIOR_A_ESTA_VERSION) {
        expect(loQueNoSeBorra(modoApi)).toContain(linea);
      }
    }
  });

  it("lo que viajaba a /api/escalamiento incluye el código de la foto y el reenvío iba a un servicio externo (V2-033)", () => {
    const anterior = LO_ANTERIOR_A_ESTA_VERSION.join(" ");
    expect(anterior).toMatch(/si había foto, su código/);
    expect(anterior).toMatch(/servicio externo conectado/);
    expect(anterior).not.toMatch(/en su poder|canal con una autoridad/);
  });

  it("la confirmación de borrar cambia con el modo y en los dos nombra el Círculo y el alias (V2-031)", () => {
    const sinBackend = textoConfirmarBorrado(false);
    const conBackend = textoConfirmarBorrado(true);
    expect(sinBackend).not.toBe(conBackend);
    for (const texto of [sinBackend, conBackend]) {
      expect(texto).toMatch(/Círculo/);
      expect(texto).toMatch(/alias/);
      // También se van, y la persona los hizo o los eligió (V2-126).
      expect(texto).toMatch(/tu distrito, los estilos que creaste y lo demás que la app recuerda/);
      expect(texto).toMatch(/No se pueden recuperar/);
      expect(texto).toMatch(/cuenta de Google no se toca/);
    }
    // Sin backend no hay nada en un servidor que borrar.
    expect(sinBackend).not.toMatch(/servidor|denuncias/);
    expect(conBackend).toMatch(/las denuncias que hiciste sobre avisos de otros/);
  });

  it("sin entrar se puede borrar lo del teléfono, y se dice qué alcanza y qué no", () => {
    expect(textoConfirmarBorradoTelefono(false)).toMatch(/los avisos guardados aquí, el Círculo.*No se puede recuperar/);
    expect(textoConfirmarBorradoTelefono(false)).not.toContain("servidor");
    expect(textoConfirmarBorradoTelefono(true)).toMatch(/en nuestro servidor siguen ahí: para borrarlos, entra con Google/);
    for (const modo of [true, false]) {
      expect(textoConfirmarBorradoTelefono(modo)).toContain("también si lo usó otra persona");
      expect(textoConfirmarBorradoTelefono(modo)).toContain("el distrito, los estilos creados");
    }
    const acceso = leer("../components/cuenta/AccesoBorrarCuenta.tsx");
    const sinSesion = acceso.slice(acceso.indexOf('disponible && status !== "authenticated"'));
    expect(sinSesion.slice(0, sinSesion.indexOf("sinNadaQueBorrar"))).toMatch(
      /Continuar con Google[\s\S]*hayDatos !== false \? <BorrarSoloTelefono \/>/,
    );
    // Sin sesión el servidor respondería 401: solo se toca el teléfono.
    expect(leer("../components/cuenta/BorrarSoloTelefono.tsx")).not.toContain("borrarMisDatos");
  });

  it("la foto puede mostrar caras, placas y fachadas, y se dice en /privacidad y en /acerca", () => {
    for (const modo of [true, false]) {
      for (const lista of [hechosDePrivacidad(modo), resumenDePrivacidad(modo)]) {
        expect(lista.find((l) => l.startsWith("La foto"))).toContain("caras, placas y fachadas");
      }
    }
  });

  it("/borrar-cuenta no repite el aviso del modo: lo dice un solo párrafo (V2-031)", () => {
    const acceso = leer("../components/cuenta/AccesoBorrarCuenta.tsx");
    expect(acceso).not.toMatch(/En esta versión tus avisos viven solo en este teléfono/);
    expect(leer("../app/borrar-cuenta/page.tsx")).toMatch(/En esta versión tus avisos viven solo/);
  });

  it("sin backend dice que todo queda en el teléfono; con backend dice que va al servidor", () => {
    const simulado = hechosDePrivacidad(false).join(" ");
    const api = hechosDePrivacidad(true).join(" ");
    expect(simulado).toContain("no llegan a un servidor nuestro");
    expect(simulado).not.toContain("se guardan en nuestro servidor");
    expect(api).toContain("se guardan en nuestro servidor");
    expect(api).not.toContain("no llegan a un servidor nuestro");
  });

  it("solo con backend nombra al servidor y al IGP como intervinientes", () => {
    expect(quienInterviene(false).join(" ")).not.toMatch(/IGP|Postgres/);
    expect(quienInterviene(true).join(" ")).toMatch(/IGP/);
    expect(quienInterviene(true).join(" ")).toMatch(/Postgres/);
    for (const modoApi of MODOS) {
      expect(quienInterviene(modoApi).join(" ")).toMatch(/Google/);
      expect(quienInterviene(modoApi).join(" ")).toMatch(/Vercel/);
      expect(quienInterviene(modoApi).join(" ")).toMatch(/OpenFreeMap/);
      expect(quienInterviene(modoApi).join(" ")).not.toMatch(/Upstash/);
    }
  });

  it("dice la ubicación que se guarda hoy (~100 m) y que nada va a una autoridad", () => {
    for (const modoApi of MODOS) {
      const hechos = hechosDePrivacidad(modoApi).join(" ");
      expect(hechos).toMatch(/redondea la ubicación de un aviso a unos 100 m/);
      expect(hechos).toMatch(/no envía tus avisos a la policía, al serenazgo ni a ninguna autoridad/);
      // Deja de entregarse a los 15 minutos; se elimina cuando el servidor vuelve a limpiar.
      expect(hechos).toMatch(/en menos de 15 minutos deja de entregarse/);
      expect(hechos).toContain("se elimina en la siguiente limpieza");
      expect(hechos).toContain("tras 30 días sin actividad");
      expect(hechos).not.toMatch(/se borra solo/);
      expect(hechos).not.toMatch(/11 m antes de salir|tocas Serenazgo/);
    }
  });

  it("los términos muestran las fuentes y licencias de los hospitales y que no se avisa a la policía", () => {
    const html = renderToStaticMarkup(createElement(PaginaTerminos));
    expect(html).toContain("Borrador en revisión legal");
    expect(html).toContain("RENIPRESS");
    expect(html).toContain("ODC-By");
    expect(html).toContain("OpenStreetMap");
    expect(html).toContain("ODbL");
    expect(hechosTerminos().join(" ")).toContain("todavía no avisa a la policía ni al serenazgo");
  });
});
