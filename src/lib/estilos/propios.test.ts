import { describe, expect, it } from "vitest";
import { ESTILOS_INCLUIDOS } from "./catalogo";
import {
  CLAVE_ESTILOS_PROPIOS,
  MAXIMO_ESTILOS_PROPIOS,
  borrarEstiloPropio,
  borrarEstilosPropios,
  estiloNuevoDesde,
  guardarEstiloPropio,
  idPropioNuevo,
  leerEstilosPropios,
  problemaConElNombre,
  problemasSencillos,
  revisarEstiloPropio,
  sugerenciasDeColor,
  sugerirColor,
} from "./propios";
import { evaluarContraste } from "./validar";

function almacenFalso() {
  const datos = new Map<string, string>();
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
    datos,
  };
}

const noche = ESTILOS_INCLUIDOS[0]!;
const nuevo = (id = "propio-abc234") => estiloNuevoDesde(noche, id);

describe("estilos propios: guardado", () => {
  it("un estilo copiado de uno incluido es válido y se guarda y se lee igual", () => {
    const a = almacenFalso();
    const e = nuevo();
    expect(revisarEstiloPropio(e).valido).toBe(true);
    const r = guardarEstiloPropio(e, a);
    expect(r.ok).toBe(true);
    expect(leerEstilosPropios(a)).toEqual([e]);
  });

  it("guardar con el mismo id reemplaza; borrar quita solo ese", () => {
    const a = almacenFalso();
    guardarEstiloPropio(nuevo("propio-aaaaaa"), a);
    guardarEstiloPropio(nuevo("propio-bbbbbb"), a);
    guardarEstiloPropio({ ...nuevo("propio-aaaaaa"), nombre: "Otro nombre" }, a);
    expect(leerEstilosPropios(a).map((e) => e.nombre)).toEqual(["Otro nombre", "Mi estilo"]);
    expect(borrarEstiloPropio("propio-aaaaaa", a).map((e) => e.id)).toEqual(["propio-bbbbbb"]);
  });

  it(`no pasa de ${MAXIMO_ESTILOS_PROPIOS} estilos y lo dice`, () => {
    const a = almacenFalso();
    for (let i = 0; i < MAXIMO_ESTILOS_PROPIOS; i++)
      guardarEstiloPropio(nuevo(`propio-aaaaa${i}`), a);
    const r = guardarEstiloPropio(nuevo("propio-zzzzzz"), a);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.motivo).toMatch(/Borra uno/);
  });

  it("no guarda un estilo cuyo texto no se lee, y dice cuál es el par y los números", () => {
    const a = almacenFalso();
    const malo = { ...nuevo(), colores: { ...noche.colores, texto: noche.colores.fondo } };
    const r = guardarEstiloPropio(malo, a);
    expect(r.ok).toBe(false);
    expect(a.datos.has(CLAVE_ESTILOS_PROPIOS)).toBe(false);
    const rev = revisarEstiloPropio(malo);
    expect(
      rev.errores.some((e) => /no se lee bien: da \d\.\d y hace falta 4\.5/.test(e.mensaje)),
    ).toBe(true);
  });

  it("lo que alguien edite a mano en el almacenamiento y no pase la revisión no se carga", () => {
    const a = almacenFalso();
    guardarEstiloPropio(nuevo("propio-aaaaaa"), a);
    const copia = (): Record<string, unknown> =>
      JSON.parse(a.getItem(CLAVE_ESTILOS_PROPIOS)!)[0] as Record<string, unknown>;
    const sinContraste = copia();
    (sinContraste.colores as Record<string, string>).texto = "#0a0c0f";
    const lista = [
      copia(),
      { ...copia(), id: "propio-bbbbbb", nombre: "Hola" },
      sinContraste,
      { ...copia(), id: "noche", nombre: "Falso" }, // sin el prefijo propio
      { ...copia(), id: "propio-cccccc", extra: "<script>" }, // clave desconocida
    ];
    a.setItem(CLAVE_ESTILOS_PROPIOS, JSON.stringify(lista));
    expect(leerEstilosPropios(a).map((e) => e.id)).toEqual(["propio-aaaaaa", "propio-bbbbbb"]);
    a.setItem(CLAVE_ESTILOS_PROPIOS, "esto no es json");
    expect(leerEstilosPropios(a)).toEqual([]);
  });

  it("«Borrar mis datos» deja el teléfono sin estilos propios", () => {
    const a = almacenFalso();
    guardarEstiloPropio(nuevo(), a);
    borrarEstilosPropios(a);
    expect(a.datos.size).toBe(0);
    expect(leerEstilosPropios(a)).toEqual([]);
  });

  it("los ids propios llevan el prefijo y no chocan con los incluidos", () => {
    const id = idPropioNuevo(() => 0.5);
    expect(id).toMatch(/^propio-[a-z0-9]{6}$/);
    expect(ESTILOS_INCLUIDOS.some((e) => e.id === id)).toBe(false);
  });
});

describe("estilos propios: el nombre", () => {
  it("no admite enlaces, teléfonos, símbolos ni palabras de autoridad", () => {
    for (const malo of [
      "www.algo.com",
      "Llama al 105",
      "Mi <estilo>",
      "Serenazgo",
      "Policía amiga",
      "http://x",
      "a",
    ]) {
      expect(problemaConElNombre(malo), malo).not.toBeNull();
    }
    for (const bueno of ["Mi estilo", "Café de barrio", "Noche 2"]) {
      expect(problemaConElNombre(bueno), bueno).toBeNull();
    }
  });
});

describe("el color válido más cercano", () => {
  it("un texto apagado se acerca al blanco o al negro lo justo, y con ese color todo cumple", () => {
    const e = { ...nuevo(), colores: { ...noche.colores, suave: "#2a2a2a" } };
    expect(revisarEstiloPropio(e).valido).toBe(false);
    const sugerido = sugerirColor(e, "suave");
    expect(sugerido).not.toBeNull();
    const arreglado = { ...e, colores: { ...e.colores, suave: sugerido! } };
    expect(revisarEstiloPropio(arreglado).valido).toBe(true);
    expect(evaluarContraste(arreglado.colores, "normal").every((r) => r.cumple)).toBe(true);
  });

  it("las sugerencias señalan el color, dicen por qué y traen un color que arregla", () => {
    const e = { ...nuevo(), colores: { ...noche.colores, tenue: "#333333" } };
    const s = sugerenciasDeColor(e);
    expect(s.length).toBeGreaterThan(0);
    expect(s[0]!.motivo).toMatch(/no se lee bien/);
    const arreglado = { ...e, colores: { ...e.colores, [s[0]!.token]: s[0]!.sugerido } };
    expect(
      evaluarContraste(arreglado.colores, "normal").find(
        (r) => r.par.texto === s[0]!.token && !r.cumple,
      ),
    ).toBeUndefined();
  });

  it("un estilo válido no recibe sugerencias", () => {
    expect(sugerenciasDeColor(nuevo())).toEqual([]);
  });
});

import { estiloSencillo } from "./sencillo";

describe("editor sencillo: tres decisiones y el resto se calcula", () => {
  const aleatorio = (semilla: number) => () => {
    semilla = (semilla * 1664525 + 1013904223) % 4294967296;
    return semilla / 4294967296;
  };

  it("sea cual sea el color principal, el estilo que sale se puede guardar", () => {
    const azar = aleatorio(7);
    const hex = () =>
      `#${Math.floor(azar() * 0xffffff)
        .toString(16)
        .padStart(6, "0")}`;
    const colores = [
      "#ffffff",
      "#000000",
      "#ff0000",
      "#ffff00",
      "#00ff00",
      "#808080",
      ...Array.from({ length: 120 }, hex),
    ];
    for (const esquema of ["oscuro", "claro"] as const) {
      for (const radio of ["recto", "suave", "redondo"] as const) {
        for (const marca of colores) {
          const { estilo } = estiloSencillo(
            { esquema, marca, radio },
            "propio-abc234",
            "Mi estilo",
          );
          const rev = revisarEstiloPropio(estilo);
          expect(rev.valido, `${esquema} ${radio} ${marca}: ${JSON.stringify(rev)}`).toBe(true);
          expect(estilo.esquema).toBe(esquema);
          expect(estilo.radio).toBe(radio);
        }
      }
    }
    // 2 esquemas x 3 radios x 126 colores: con la maquina cargada pasa de los 5 s por defecto.
  }, 30_000);

  it("un color que ya sirve no se toca; uno que no, se acerca lo mínimo y lo dice", () => {
    const bueno = estiloSencillo(
      { esquema: "oscuro", marca: "#2fe6a8", radio: "suave" },
      "propio-abc234",
      "Mi estilo",
    );
    expect(bueno.marcaAjustada).toBe(false);
    expect(bueno.estilo.colores.marca).toBe("#2fe6a8");
    const malo = estiloSencillo(
      { esquema: "oscuro", marca: "#0a0c10", radio: "suave" },
      "propio-abc234",
      "Mi estilo",
    );
    expect(malo.marcaAjustada).toBe(true);
    expect(malo.estilo.colores.marca).not.toBe("#0a0c10");
  });
});

describe("los problemas en palabras de todos los días", () => {
  it("no llevan números y hablan de calles, nombres y avisos", () => {
    const e = { ...nuevo(), colores: { ...noche.colores, texto: noche.colores.fondo } };
    const frases = problemasSencillos(e);
    expect(frases.length).toBeGreaterThan(0);
    for (const f of frases) expect(f, f).not.toMatch(/\d/);
    expect(frases.join(" ")).toMatch(/calles/);
    expect(frases.join(" ")).toMatch(/nombres del mapa/);
  });
});
