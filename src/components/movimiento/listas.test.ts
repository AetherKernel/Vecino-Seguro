import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PresenceContext } from "motion/react";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UltimoSismo } from "@/components/inicio/UltimoSismo";
import { ListaViva } from "./ListaViva";
import { ProveedorMovimiento } from "./ProveedorMovimiento";
import { useAlSalir } from "./useAlSalir";

const igp = vi.hoisted(() => ({ estado: {} as Record<string, unknown> }));
vi.mock("@/components/sismos/useSismosOficiales", () => ({ useSismosOficiales: () => igp.estado }));

const leer = (ruta: string) => readFileSync(join(process.cwd(), "src", ruta), "utf8");
const pintar = (hijo: ReactNode) => renderToStaticMarkup(createElement(ProveedorMovimiento, null, hijo));
/** Lo que va entre dos textos del archivo: falla si no están, para que la prueba no pase vacía. */
function entre(texto: string, desde: string, hasta: string): string {
  const i = texto.indexOf(desde);
  const j = texto.indexOf(hasta, i);
  expect(i, desde).toBeGreaterThan(-1);
  expect(j, hasta).toBeGreaterThan(i);
  return texto.slice(i, j);
}

describe("ListaViva (ADR-143)", () => {
  it("del servidor salen todas las filas, en orden, a la vista y en su sitio", () => {
    const filas = { cuando: 0, children: [null, ...["a", "b"].map((t) => createElement("p", { key: t }, t))] };
    expect(pintar(createElement(ListaViva, filas))).toBe(
      '<div class="relative flex flex-col gap-2">' +
        '<div style="opacity:1;transform:none"><p>a</p></div><div style="opacity:1;transform:none"><p>b</p></div></div>',
    );
  });

  it("lo que se está yendo deja su sitio y no se lee ni se enfoca", () => {
    const Fila = () => createElement("p", useAlSalir<HTMLParagraphElement>());
    const pinta = (isPresent: boolean) => {
      const value = { id: "a", isPresent, register: () => () => {} };
      return renderToStaticMarkup(createElement(PresenceContext.Provider, { value }, createElement(Fila)));
    };
    expect(pinta(false)).toBe('<p style="position:absolute;left:0;right:0" inert=""></p>');
    expect(pinta(true)).toBe("<p></p>");
  });

  it("solo se funde lo que quitó la persona; lo demás que se va se oculta en ese mismo cambio", () => {
    const lista = leer("components/movimiento/ListaViva.tsx");
    expect(lista).toContain("<AnimatePresence initial={false} custom={cuando}>");
    expect(lista).toContain("const seFunde = seMueve && deLaLista !== cuando;");
    expect(lista).toContain("hidden={!sigue && !seFunde}");
    expect(lista).toContain("{...useAlSalir<HTMLDivElement>()}");
    // Con `space-y-*`, el margen de lo que se está yendo daría un salto al terminar.
    expect(lista).not.toMatch(/className=[^\n]*space-y-/);
  });
});

describe("Mi círculo", () => {
  const panel = leer("components/circulo/PanelCirculo.tsx");

  it("lo de abajo se desliza cuando la persona descarta, quita o abre algo", () => {
    expect(panel).toMatch(/correr\(\);\s*descartarAviso\(aviso\.clave\);/);
    expect(panel).toMatch(/correr\(\);\s*eliminarContacto\(contacto\.id\);/);
    expect(panel).toMatch(/correr\(\);\s*setAbierto\(!abierto\);/);
  });

  it("al entrar en la pantalla la alerta se ve entera desde el primer cuadro: dentro está «Llamar»", () => {
    // `tarjeta` la deja fuera de la entrada de lado (globals.css); con `aparecer` el botón se fundía cada vez.
    expect(panel).toMatch(/data-grupo=\{grupo\.contactoId\}\s*className="tarjeta [^"]*"\s*>\s*<div key=\{aviso\.clave\} role="alert">/);
    expect(panel).not.toMatch(/\baparecer\b/);
  });

  it("al vaciar nada se desliza: la vista va al título en ese momento", () => {
    expect(entre(panel, "const vaciar = () => {", "if (!habilitado)")).not.toContain("correr");
  });
});

describe("Tu cuenta", () => {
  const cuenta = leer("components/cuenta/PanelCuenta.tsx");

  it("la parte que se toca entra por el lado de su botón", () => {
    expect(entre(cuenta, "onCambio={(p) => {", "}}")).toMatch(
      /setLado\(Math\.sign\(lugarDe\(p\) - lugarDe\(parte\)\) as Lado\);/,
    );
    expect(cuenta).toContain('{ className: "paso-entra space-y-6", style: { "--lado": lado } as CSSProperties }');
    expect(cuenta.match(/<div hidden=\{parte !== "\w+"\} \{\.\.\.entrada\}>/g)).toHaveLength(4);
  });

  it("al abrir la pantalla o llegar con un enlace no entra otra vez", () => {
    expect(cuenta).toContain("useState<Lado>(0);");
    expect(cuenta).toMatch(/lado === 0\s*\? \{ className: "space-y-6" \}/);
    expect(entre(cuenta, "const leer = () => {", "};")).toContain("setLado(0);");
  });
});

describe("de «cargando» al contenido sin salto", () => {
  const sismo = { id: "1", ocurridoEn: 0, magnitud: 5.1, referencia: "10 km al O de Ica, Ica - Ica" };
  beforeEach(() => {
    igp.estado = { sismos: [], cargando: false, degradado: false, noDisponible: false, ahora: 3600e3 };
  });

  it("mientras se consulta al IGP se guarda el alto de un sismo, sin mostrarlo ni leerlo", () => {
    igp.estado.cargando = true;
    const html = pintar(createElement(UltimoSismo));
    expect(html).toContain("Consultando al IGP…");
    const [visible, hueco] = html.split('<div aria-hidden="true" class="invisible">');
    expect(visible).not.toContain("Magnitud");
    expect(hueco).toContain("Magnitud 0.0");
  });

  it("si el sismo ya estaba al abrir, se ve sin fundido y sin hueco", () => {
    igp.estado.sismos = [{ sismo, alerta: { distanciaKm: null } }];
    const html = pintar(createElement(UltimoSismo));
    expect(html).toContain("Magnitud 5.1");
    expect(html).toContain("Puede estar lejos de Lima y Callao");
    expect(html).not.toMatch(/aparecer|invisible/);
  });

  it("con ubicación dice a cuántos kilómetros, sin cambiar el alto al saberlo", () => {
    igp.estado.sismos = [{ sismo, alerta: { distanciaKm: 28 } }];
    const html = pintar(createElement(UltimoSismo));
    expect(html).toContain("<span>Dato del IGP. A 28 km de ti.</span>");
    expect(html).toContain('<span class="invisible">Dato del IGP. Puede estar lejos de Lima y Callao.</span>');
  });

  it("sin sismos no queda un hueco vacío", () => {
    expect(pintar(createElement(UltimoSismo))).not.toMatch(/invisible|Magnitud/);
  });

  it("con un sismo, la tarjeta entera abre el Mapa; consultando o sin ninguno no es un enlace (VS-92)", () => {
    for (const cargando of [true, false]) {
      igp.estado.cargando = cargando;
      expect(pintar(createElement(UltimoSismo))).not.toContain("<a ");
    }
    igp.estado.sismos = [{ sismo, alerta: { distanciaKm: null } }];
    const html = pintar(createElement(UltimoSismo));
    expect(html).toMatch(/<a [^>]*class="after:absolute after:inset-0 after:z-1"[^>]*href="\/mapa"[^>]*>Último sismo en el Perú<\/a>/);
    expect(html).toMatch(/^<div class="tarjeta [^"]*relative[^"]*border-tenue/);
  });

  it("«Reintentar» y su mensaje nunca se funden", () => {
    const fallo = entre(leer("components/inicio/MiZona.tsx"), ") : sinLista ? (", "      ) : (\n");
    expect(fallo).toContain("<BotonReintento");
    expect(fallo).not.toMatch(/entra|aparecer/);
  });
});

describe("lo que se despliega", () => {
  const css = leer("app/globals.css");

  it("baja desde su botón solo con opacidad y transform, y se apaga con movimiento reducido", () => {
    const pasos = entre(css, "@keyframes desplegar {", "\n}\n");
    expect([...pasos.matchAll(/^\s*([a-z-]+):\s/gm)].map((m) => m[1])).toEqual(["opacity", "transform"]);
    const permitido = css.slice(css.indexOf("@media (prefers-reduced-motion: no-preference) {"));
    expect(permitido.slice(0, permitido.indexOf("\n}\n"))).toMatch(
      /details\[open\] > :not\(summary\),\s*\.desplegado \{\s*animation: desplegar var\(--dur-media\) var\(--curva\);/,
    );
  });
});
