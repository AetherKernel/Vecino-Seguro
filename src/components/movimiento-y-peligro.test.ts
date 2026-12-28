import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Plantilla from "@/app/template";
import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";
import { clasesDeBoton } from "@/components/ui/Boton";
import estilos from "@/data/estilos.json";
import type { TokenColor } from "@/lib/estilos/tipos";
import { evaluarContraste } from "@/lib/estilos/validar";
import { DURACION, retrasoEscalonado } from "@/lib/movimiento";

/**
 * El rojo relleno es solo para llamar al 105, 116 y 106; lo que borra o denuncia usa la variante
 * «peligro» (borde y texto en `alerta`, sin relleno). Y nada se mueve si el vecino pidió menos
 * movimiento. Se leen las fuentes como texto, igual que accesibilidad.test.ts.
 */

/** Ninguna pantalla los usa: conservan su código viejo. Si alguien los vuelve a usar, la prueba falla. */
const SIN_USO = [
  "src/components/inicio/PortalMapa.tsx",
  "src/components/inicio/ResumenRed.tsx",
  "src/components/landing/VistaEventosPublica.tsx",
];
/** Sigue montado en layout.tsx, pero no se muestra desde el 13 de agosto (`votacionAbierta`). */
const APAGADO = "src/components/promocion/AvisoVotacion.tsx";

function fuentes(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    if (statSync(ruta).isDirectory()) return fuentes(ruta);
    return /\.tsx?$/.test(ruta) && !ruta.endsWith(".test.ts") ? [ruta] : [];
  });
}
const FUENTES = fuentes(join(process.cwd(), "src")).map((ruta) => ({
  rel: ruta.slice(process.cwd().length + 1).replaceAll("\\", "/"),
  texto: readFileSync(ruta, "utf8"),
}));
const leer = (rel: string) => {
  const f = FUENTES.find((x) => x.rel === rel);
  if (!f) throw new Error(`no existe ${rel}`);
  return f.texto;
};
const CSS = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replaceAll("\r\n", "\n");
/** El contenido de los bloques `@media (prefers-reduced-motion: …)`, que cierran en la columna 0. */
const bloques = (valor: string) =>
  new RegExp(`@media \\(prefers-reduced-motion: ${valor}\\) \\{\\n[\\s\\S]*?\\n\\}`, "g");
const REDUCIDO = [...CSS.matchAll(bloques("reduce"))].map((m) => m[0]).join("\n");
/** Cada palabra de las cadenas de clases, con sus variantes: `motion-safe:active:scale-[0.98]`. */
const palabras = (texto: string) => texto.split(/[\s"'`{}]+/);

describe("los componentes exceptuados siguen sin uso", () => {
  it.each(SIN_USO)("%s no lo importa nadie", (rel) => {
    const nombre = rel.split("/").pop()!.replace(".tsx", "");
    const usos = FUENTES.filter(
      (f) => f.rel !== rel && new RegExp(`import[^;]*\\b${nombre}\\b`).test(f.texto),
    ).map((f) => f.rel);
    expect(usos).toEqual([]);
  });
});

describe("rojo de emergencia", () => {
  it("bg-emergencia solo está en los botones 105 / 116 / 106 y en su vista previa", () => {
    const con = FUENTES.filter((f) => /\bbg-emergencia\b/.test(f.texto))
      .map((f) => f.rel)
      .filter((rel) => !SIN_USO.includes(rel));
    expect(con.sort()).toEqual([
      "src/components/cuenta/VistaPrevia.tsx",
      "src/components/ui/BotonEmergencia.tsx",
    ]);
  });

  it("los tres botones no se mueven ni se animan al tocarlos: solo cambia el brillo", () => {
    const html = renderToStaticMarkup(createElement(LlamarEmergencia));
    const enlaces = [...html.matchAll(/<a [^>]*href="tel:(\d+)"[^>]*class="([^"]*)"|<a [^>]*class="([^"]*)"[^>]*href="tel:(\d+)"/g)];
    expect(enlaces.map((m) => m[1] ?? m[4]).sort()).toEqual(["105", "106", "116"]);
    for (const m of enlaces) {
      const clases = m[2] ?? m[3] ?? "";
      expect(clases).toContain("bg-emergencia");
      expect(clases.split(" ")).toContain("accion-inmediata");
      expect(clases).not.toMatch(/scale|translate|rotate|transition|animate|marca/);
    }
    // La clase solo cambia el brillo, sin transición ni nada que se mueva.
    const reglas = [...CSS.matchAll(/^\.accion-inmediata[^{,]*\{([^}]*)\}/gm)].map((m) => m[1]!.trim());
    expect(reglas).toEqual(["transition: none;", "filter: brightness(0.85);"]);
  });
});

describe("variante «peligro»", () => {
  const etiquetaDe = (rel: string, etiqueta: string) => {
    const texto = leer(rel);
    const fin = texto.indexOf(etiqueta);
    expect(fin, `${rel}: ${etiqueta}`).toBeGreaterThan(-1);
    return texto.slice(Math.max(texto.lastIndexOf("<button", fin), texto.lastIndexOf("<Boton", fin)), fin);
  };
  const sinRelleno = (clases: string[]) => {
    expect(clases).toEqual(expect.arrayContaining(["toque", "border", "border-alerta", "text-alerta"]));
    expect(clases.filter((c) => /(^|:)bg-/.test(c))).toEqual([]);
  };

  it("lleva borde y texto en alerta, sin relleno", () => {
    sinRelleno(clasesDeBoton("peligro").split(" "));
  });

  it.each([
    ["src/components/reportes/ReportarAviso.tsx", '"Enviar"'],
    ["src/components/cuenta/BorrarCuenta.tsx", '"Sí, borrar mi cuenta"'],
    ["src/components/cuenta/BorrarCuenta.tsx", "          Borrar mi cuenta"],
    ["src/components/reportes/HojaDetalle.tsx", '"Sí, borrar"'],
    ["src/components/ui/BotonConfirmar.tsx", "{etiquetaConfirmar}"],
  ])("%s: el botón %s es de peligro", (rel, etiqueta) => {
    expect(etiquetaDe(rel, etiqueta)).toMatch(/^<Boton\b[^]*variante="peligro"/);
  });

  it("el texto en alerta se lee sobre los tres fondos en los cinco estilos", () => {
    expect(estilos).toHaveLength(5);
    for (const e of estilos) {
      const pares = evaluarContraste(
        e.colores as Record<TokenColor, string>,
        e.contraste as "normal" | "alto",
      ).filter((r) => r.par.tipo === "directo" && r.par.texto === "alerta");
      expect(pares).toHaveLength(3);
      expect(pares.filter((r) => !r.cumple)).toEqual([]);
    }
  });
});

describe("movimiento (ADR-122)", () => {
  it("las duraciones y curvas son tokens y valen 0 con movimiento reducido", () => {
    // Cuánto dura cada una lo compara con Motion `movimiento/movimiento.test.ts`.
    for (const token of ["--dur-rapida", "--dur-media", "--dur-hoja"]) {
      expect(CSS).toMatch(new RegExp(`${token}: [1-9]\\d+ms;`));
      expect(REDUCIDO).toContain(`${token}: 0ms;`);
    }
    expect(CSS).toContain("--default-transition-duration: var(--dur-rapida);");
    expect(CSS).toContain("--default-transition-timing-function: var(--curva);");
  });

  it("toda animación y toda transición de globals.css se apaga con movimiento reducido", () => {
    // Animaciones: o viven en `no-preference`, o el bloque `reduce` las quita por su nombre.
    const fuera = CSS.replace(bloques("no-preference"), "").replace(bloques("reduce"), "");
    const sueltas = [...fuera.matchAll(/([^{}]+)\{[^{}]*\b(?:animation|transition):(?! none)[^{}]*\}/g)].map(
      (m) => m[1]!.replace(/\/\*[\s\S]*?\*\//g, "").trim(),
    );
    expect(sueltas.sort()).toEqual([".aviso-breve", ".dialogo-popup", ".hoja-fondo", ".hoja-popup", ".marcador-contacto-alerta"]);
    for (const selector of sueltas) expect(REDUCIDO).toContain(selector);
  });

  it("el paso nuevo de Reportar no mueve los números de emergencia, el botón de publicar ni un error, y entra una vez", () => {
    const fijos = '.accion-inmediata, :has(.accion-inmediata), [role="alert"]';
    expect(CSS).toContain(
      `.paso-entra > :not(${fijos}, [data-quieto]) {\n    animation: entra-de-lado var(--dur-media) var(--curva) calc(var(--turno, 0) * 35ms) backwards;`,
    );
    const turnos = [...CSS.matchAll(/\.paso-entra > :nth-child\([^)]*\) \{\s*--turno: (\d);/g)].map((m) => Number(m[1]));
    expect(DURACION.media + retrasoEscalonado(Math.max(...turnos))).toBeLessThanOrEqual(0.35);
    const flujo = leer("src/components/reportar/FlujoReporte.tsx");
    const publicar = flujo.slice(flujo.indexOf("onClick={() => void enviar()}"), flujo.indexOf('"Publicar aviso"', flujo.indexOf("onClick={() => void enviar()}")));
    // `Boton inmediato` pone `accion-inmediata` y quita transición y escala (boton.test.ts).
    expect(publicar).toMatch(/^\s*inmediato$/m);
    expect(publicar).not.toMatch(/transition|scale|animate/);
    expect(flujo).not.toMatch(/className="[^"]*\baparecer\b/);
  });

  it("«Publicar» sigue pegado y hay un solo paso a la vez: el paso ni se transforma ni sale animado", () => {
    // Con un transform o una caja con scroll encima, `sticky` se despega: la clase solo dice de qué lado entra.
    expect(/\n {2}\.paso-entra \{([^}]*)\}/.exec(CSS)?.[1]?.trim()).toBe("--lado: 1;");
    const flujo = leer("src/components/reportar/FlujoReporte.tsx");
    expect(flujo.match(/id="paso-reporte"/g)).toHaveLength(5);
    expect(flujo.match(/<div\s+(?:key="\w+"\s+)?id="paso-reporte"/g)).toHaveLength(5);
    expect(flujo).not.toContain("AnimatePresence");
    // Y nada espera a que termine una animación.
    expect(flujo).not.toMatch(/setTimeout|on(?:Layout)?Animation|onTransition/);
  });

  it("la tarjeta de la categoría viaja solo de ida: al volver taparía los botones del 105, el 116 y el 106", () => {
    const flujo = leer("src/components/reportar/FlujoReporte.tsx");
    const veces = [...flujo.matchAll(/viaja\(`(caja|icono|nombre)-\$\{(c|cat)\.id\}`, (cambios(?: - 1)?)\)/g)];
    expect(veces.map((v) => v.slice(1).join(" ")).sort()).toEqual([
      "caja c cambios",
      "caja cat cambios - 1",
      "icono c cambios",
      "icono cat cambios - 1",
      "nombre c cambios",
      "nombre cat cambios - 1",
    ]);
  });
});

describe("cambio de pantalla (ADR-137, ADR-143, V2-058)", () => {
  const plantilla = leer("src/app/template.tsx");
  const regla = /\n  \.pantalla-entra > \*[^{]*\{[^}]*\}/.exec(CSS)?.[0] ?? "";
  const propiedades = (texto: string) => [...texto.matchAll(/^\s*([a-z-]+):\s/gm)].map((m) => m[1]);

  it("solo cambian la opacidad y el lugar, y vive donde el movimiento está permitido", () => {
    expect(regla).toContain("animation: entra-de-lado var(--dur-media) var(--curva) calc(var(--orden) * 35ms) backwards;");
    expect(propiedades(regla)).toEqual(["animation"]);
    expect(CSS.replace(bloques("no-preference"), "")).not.toMatch(/\.pantalla-entra[^{]*\{/);
    expect(propiedades(/@keyframes entra-de-lado \{([\s\S]*?)\n\}/.exec(CSS)?.[1] ?? "")).toEqual(["opacity", "transform"]);
    expect(/@keyframes fundido \{([^}]*)\}/.exec(CSS)?.[1]?.replace(/\s+/g, " ").trim()).toBe("from { opacity: 0;");
  });

  it("los números de emergencia, las acciones inmediatas y el mapa no se funden ni se mueven, ni lo que los contiene", () => {
    const fijos = '.accion-inmediata, [href^="tel:"], .recuadro-mapa';
    // Una tarjeta con un teléfono se queda entera: ni se mueve ni se mueve lo que tiene dentro.
    const enteros = ":is(.tarjeta, .aparecer, .recuadro-mapa)";
    // Con los números se queda también el rótulo que los presenta.
    const numeros = '[aria-label="Llamar a emergencias"]';
    // Si se toca una categoría en Reportar mientras la pantalla todavía entra, manda la entrada del paso.
    const quietos = `:not(${fijos}, :has(${fijos}), :has(+ ${numeros}), .paso-entra > *, .aparecer, .cascada > *, [class*="animate-"])`;
    // Cada selector empieza por la clase y ninguno se anida: con `:is()` el navegador evaluaría los `:has()`
    // de toda la página en cada cambio, aunque no haya ninguna pantalla entrando.
    expect(regla.replace(/\s+/g, " ").trim()).toMatch(/^\.pantalla-entra > /);
    expect(regla.replace(/\s+/g, " ")).toContain(
      `.pantalla-entra > * > ${quietos}, .pantalla-entra :has(${fijos}):not(${enteros}, ${enteros} *) > ${quietos} {`,
    );
    expect(CSS.match(/^\s*[^\n/*]*\.pantalla-entra[^\n]*:has\(/gm)).toHaveLength(2);
    expect(leer("src/components/emergencia/LlamarEmergencia.tsx")).toContain(numeros.slice(1, -1));
    expect(leer("src/components/ui/BotonEmergencia.tsx")).toContain("accion-inmediata");
    for (const f of ["src/app/error.tsx", "src/components/ui/BotonReintento.tsx"])
      expect(leer(f), f).toMatch(/<Boton [^>]*\binmediato\b/);
    expect(leer("src/components/mapa/MapaReportes.tsx")).toContain('className="recuadro-mapa ');
  });

  it("lo que entra corrido no ensancha la página, y la clase dura más que el último bloque", () => {
    // El recorte va en lo que ocupa todo el ancho: Inicio se sale de su columna y recortarla tapaba el 105.
    expect(leer("src/app/layout.tsx")).toMatch(/<div className="overflow-x-clip lateral:pl-60">\s*<div className="group\/columna /);
    const retrasos = [...CSS.matchAll(/\.pantalla-entra :nth-child\([^)]*\) \{\s*--orden: (\d);/g)].map((m) => Number(m[1]) * 35);
    expect(retrasos).toEqual([0, 1, 2, 3].map((i) => Math.round(retrasoEscalonado(i) * 1000)));
    const fin = Number(/const FIN_MS = (\d+);/.exec(plantilla)?.[1]);
    expect(fin).toBeGreaterThan(Math.max(...retrasos) + DURACION.media * 1000 + 100);
  });

  it("en el servidor nunca sale con la clase, y el envoltorio no tiene caja", () => {
    for (let i = 0; i < 2; i++)
      expect(renderToStaticMarkup(createElement(Plantilla, null, "hola"))).toBe('<div class="contents">hola</div>');
    expect(plantilla).toContain("anterior !== null && anterior !== ruta && !yaSeMovio ? ladoDeEntrada(anterior, ruta) : null");
  });

  it("si el navegador ya deslizó la pantalla al volver, no entra otra vez", () => {
    // Al cargar el módulo, no en un efecto: Next dibuja la pantalla en cuanto recibe el mismo aviso.
    expect(plantilla).toMatch(/\nif \(typeof window !== "undefined"\) \{\s*window\.addEventListener\("popstate"/);
    expect(plantilla.slice(plantilla.indexOf("useEffect("))).not.toContain("popstate");
  });
});

describe("movimiento reducido", () => {
  it("todo animate-* y todo encogido al tocar va con motion-safe:", () => {
    const malas = FUENTES.filter((f) => !SIN_USO.includes(f.rel) && f.rel !== APAGADO).flatMap((f) =>
      palabras(f.texto)
        .filter((p) => /(^|:)animate-(?!none)|active:-?scale-/.test(p) && !p.includes("motion-safe:"))
        .map((p) => `${f.rel}: ${p}`),
    );
    expect(malas).toEqual([]);
  });

  it("el interruptor se desplaza con transform, y los dos que hay son el mismo", () => {
    const texto = leer("src/components/ui/Interruptor.tsx");
    expect(texto).not.toMatch(/transition-all|justify-end/);
    expect(texto).toContain("motion-safe:transition-transform duration-(--dur-media)");
    expect(texto).toMatch(/activo \? "translate-x-5[^"]*" : "translate-x-0/);
    for (const rel of ["src/components/circulo/PanelCirculo.tsx", "src/components/cuenta/PreferenciasAvisos.tsx"])
      expect(leer(rel), rel).toContain("<Interruptor");
    // Y ninguna pantalla hace otro a mano.
    expect(FUENTES.filter((f) => /role="switch"/.test(f.texto)).map((f) => f.rel)).toEqual([
      "src/components/ui/Interruptor.tsx",
    ]);
  });
});

it("los alias de ejemplo y de demostración tienen la forma vecino-NNNN-NNNN (ADR-109)", () => {
  expect(leer("src/app/landing/page.tsx")).toContain("vecino-1234-5678");
  const malas = FUENTES.filter((f) => /vecin[oa]-\d{4}(?!-\d{4})|vecina-\d/.test(f.texto)).map((f) => f.rel);
  expect(malas).toEqual([]);
});
