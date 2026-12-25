import { describe, expect, it } from "vitest";
import { anotarCambio, pedirLectura, recibirLectura, SIN_LECTURAS, type QueHacer } from "./orden-lecturas";

/**
 * Una historia en orden de llegada. `pide:x` pide la lectura x; `bien:x` y `mal:x` son su respuesta;
 * `cambio` es publicar, borrar, confirmar u ocultar; `entra:B` cambia de cuenta (empieza en A).
 * Devuelve qué se hizo con cada respuesta y cómo queda la pantalla, igual que en AppProvider.
 */
function contar(historia: string) {
  let orden = SIN_LECTURAS;
  let cuenta = "A";
  const turnos = new Map<string, number>();
  const hecho: Record<string, QueHacer> = {};
  const pantalla = { lista: "vacía", error: false, cargando: true };
  let repeticiones = 0;
  const pedir = (nombre: string) => {
    orden = pedirLectura(orden, cuenta);
    turnos.set(nombre, orden.ultimo);
  };
  for (const paso of historia.split(" ")) {
    const [que, nombre = ""] = paso.split(":");
    if (que === "pide") pedir(nombre);
    else if (que === "cambio") orden = anotarCambio(orden, cuenta);
    else if (que === "entra") cuenta = nombre;
    else {
      const llegada = recibirLectura(orden, cuenta, turnos.get(nombre)!, que === "bien");
      orden = llegada.orden;
      hecho[nombre] = llegada.hacer;
      if (llegada.hacer === "mostrar") Object.assign(pantalla, { lista: nombre, error: false, cargando: false });
      if (llegada.hacer === "avisar") Object.assign(pantalla, { error: true, cargando: false });
      if (llegada.hacer === "repetir") pedir(`otra${++repeticiones}`);
    }
  }
  return { hecho, pantalla, repeticiones, enCamino: orden.enCamino.length };
}

describe("orden de las lecturas de la lista", () => {
  it("la vieja llega bien después de que la nueva falló: se muestra y se quita el error (V2-089)", () => {
    expect(contar("pide:1 pide:2 mal:2").pantalla).toEqual({ lista: "vacía", error: true, cargando: false });
    expect(contar("pide:1 pide:2 mal:2 bien:1").pantalla).toEqual({ lista: "1", error: false, cargando: false });
  });

  it("la nueva llegó bien: la vieja no la pisa, ni bien ni mal", () => {
    for (const vieja of ["bien:1", "mal:1"]) {
      const r = contar(`pide:1 pide:2 bien:2 ${vieja}`);
      expect(r.hecho[1]).toBe("ignorar");
      expect(r.pantalla).toEqual({ lista: "2", error: false, cargando: false });
      expect(r.repeticiones).toBe(0);
    }
  });

  it("en orden, cada una reemplaza a la anterior, y un fallo nuevo sí se dice", () => {
    expect(contar("pide:1 pide:2 bien:1 bien:2").pantalla.lista).toBe("2");
    expect(contar("pide:1 pide:2 bien:1 mal:2").pantalla).toEqual({ lista: "1", error: true, cargando: false });
    expect(contar("pide:1 pide:2 mal:1 bien:2").pantalla).toEqual({ lista: "2", error: false, cargando: false });
  });

  it("si falla con otra más nueva en camino, sigue cargando y decide la que viene", () => {
    const r = contar("pide:1 pide:2 mal:1");
    expect(r.hecho[1]).toBe("ignorar");
    expect(r.pantalla).toEqual({ lista: "vacía", error: false, cargando: true });
    expect(contar("pide:1 pide:2 mal:1 bien:2").pantalla).toEqual({ lista: "2", error: false, cargando: false });
    expect(contar("pide:1 pide:2 mal:1 mal:2").pantalla).toEqual({ lista: "vacía", error: true, cargando: false });
  });

  it("si las dos fallan, queda el error y nada cargando, en cualquier orden", () => {
    for (const fin of ["mal:1 mal:2", "mal:2 mal:1"]) {
      expect(contar(`pide:1 pide:2 ${fin}`).pantalla).toEqual({ lista: "vacía", error: true, cargando: false });
    }
  });

  it("lo pedido antes de un cambio no lo deshace, y se pide otra (V2-088)", () => {
    const r = contar("pide:0 bien:0 pide:1 cambio bien:1");
    expect(r.hecho[1]).toBe("repetir");
    expect(r.pantalla.lista).toBe("0");
    expect(contar("pide:0 bien:0 pide:1 cambio bien:1 bien:otra1").pantalla.lista).toBe("otra1");
  });

  it("si ya viene una pedida después del cambio, no se pide otra", () => {
    const r = contar("pide:1 cambio pide:2 bien:1");
    expect(r.hecho[1]).toBe("ignorar");
    expect(r.repeticiones).toBe(0);
    // Esa llega siempre, bien o mal: nada queda cargando.
    expect(contar("pide:1 cambio pide:2 bien:1 bien:2").pantalla).toEqual({ lista: "2", error: false, cargando: false });
  });

  it("si la de después del cambio falla primero, la de antes tampoco lo deshace: se pide otra", () => {
    const r = contar("pide:1 cambio pide:2 mal:2 bien:1 bien:otra1");
    expect(r.hecho[1]).toBe("repetir");
    expect(r.pantalla).toEqual({ lista: "otra1", error: false, cargando: false });
  });

  it("y si falla después de descartar la de antes, se pide otra una sola vez", () => {
    const r = contar("pide:1 cambio pide:2 bien:1 mal:2");
    expect(r.hecho[2]).toBe("repetir");
    expect(contar("pide:1 cambio pide:2 bien:1 mal:2 bien:otra1").pantalla).toEqual({ lista: "otra1", error: false, cargando: false });
    const mal = contar("pide:1 cambio pide:2 bien:1 mal:2 mal:otra1");
    expect(mal).toMatchObject({ repeticiones: 1, enCamino: 0, pantalla: { error: true, cargando: false } });
  });

  it("varias pedidas antes del cambio piden una sola más; otro cambio en medio pide otra", () => {
    expect(contar("pide:1 pide:2 cambio bien:1 bien:2").repeticiones).toBe(1);
    const r = contar("pide:1 cambio bien:1 cambio bien:otra1 bien:otra2");
    expect(r.repeticiones).toBe(2);
    expect(r.pantalla.lista).toBe("otra2");
  });

  it("una que falla no se repite sola: lo hace el sondeo", () => {
    expect(contar("pide:1 cambio mal:1")).toMatchObject({ repeticiones: 0, pantalla: { error: true, cargando: false } });
  });

  it("lo de la cuenta anterior nunca se muestra, ni su error, aunque sea lo único que llega bien", () => {
    const r = contar("pide:1 entra:B pide:2 mal:2 bien:1");
    expect(r.hecho[1]).toBe("ignorar");
    expect(r.pantalla).toEqual({ lista: "vacía", error: true, cargando: false });
    expect(contar("pide:1 entra:B mal:1").hecho[1]).toBe("ignorar");
    // Un cambio de antes de entrar no cuenta para la cuenta nueva.
    expect(contar("pide:1 cambio entra:B pide:2 bien:1 bien:2")).toMatchObject({ repeticiones: 0, pantalla: { lista: "2" } });
  });

  it("al volver a la primera cuenta tampoco cuenta lo que se pidió antes de salir", () => {
    const r = contar("pide:1 entra:B pide:2 entra:A pide:3 bien:1 bien:2");
    expect(r.hecho).toEqual({ 1: "ignorar", 2: "ignorar" });
    expect(contar("pide:1 entra:B pide:2 entra:A pide:3 bien:1 bien:2 bien:3").pantalla.lista).toBe("3");
  });

  it("en todos los órdenes posibles de dos lecturas, un cambio y sus respuestas, nada queda cargando ni se deshace el cambio", () => {
    const partir = (pasos: string[]): string[][] =>
      pasos.length === 0 ? [[]] : pasos.flatMap((p, i) => partir(pasos.filter((_, j) => j !== i)).map((r) => [p, ...r]));
    let vistos = 0;
    for (const r1 of ["bien:1", "mal:1"]) {
      for (const r2 of ["bien:2", "mal:2"]) {
        for (const pasos of partir(["pide:1", "pide:2", "cambio", r1, r2])) {
          const en = (p: string) => pasos.indexOf(p);
          if (en("pide:1") > en(r1) || en("pide:2") > en(r2) || en("pide:1") > en("pide:2")) continue;
          vistos++;
          const historia = pasos.join(" ");
          const r = contar(historia);
          // Lo que siga en camino termina bien.
          const fin = r.enCamino > 0 ? contar(`${historia} bien:otra1`) : r;
          expect(fin.enCamino, historia).toBe(0);
          expect(fin.pantalla.cargando, historia).toBe(false);
          // Nunca se avisa de un fallo con otra más nueva en camino.
          if (en("pide:2") < en("mal:1") && en("mal:1") < en(r2)) expect(r.hecho[1], historia).toBe("ignorar");
          // Si alguna llegó bien, la lista no se queda vacía ni con el error.
          if (/bien/.test(historia)) expect(fin.pantalla.lista, historia).not.toBe("vacía");
          for (const n of ["1", "2"]) {
            const deshace = en(`pide:${n}`) < en("cambio") && en("cambio") < en(`bien:${n}`);
            if (deshace) expect(r.hecho[n], historia).not.toBe("mostrar");
          }
        }
      }
    }
    expect(vistos).toBeGreaterThan(50);
  });
});
