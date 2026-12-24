import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Vigila las tildes en los textos que ve el vecino. Lee las fuentes y busca, dentro de textos
 * con más de una palabra (literales y texto de JSX), formas sin tilde de palabras que siempre
 * la llevan. No es un corrector: cubre el vocabulario de la app. Si una palabra es legítima
 * sin tilde en un caso concreto, se escribe distinto; la lista no tiene excepciones.
 */
const PALABRAS: [RegExp, string][] = [
  [/\btelefonos?\b/i, "teléfono"],
  [/\btrafico\b/i, "tráfico"],
  [/\baun (no|esta|es|se|hay|tiene|puede)\b/i, "aún"],
  [/\bestan\b/i, "están"],
  [/\bversion\b/i, "versión"],
  [/\bpublico\b/i, "público"],
  [/\b(unico|unica)\b/i, "único"],
  [/\btambien\b/i, "también"],
  [/\bahi\b/i, "ahí"],
  [/\bubicacion\b/i, "ubicación"],
  [/\bcodigos?\b/i, "código"],
  [/\bvencio\b/i, "venció"],
  [/\b(movio|rompio)\b/i, "movió/rompió"],
  [/\besta (roto|rota)\b/i, "está roto"],
  [/\bvinculos?\b/i, "vínculo"],
  [/\brevelacion\b/i, "revelación"],
  [/\bseleccion\b/i, "selección"],
  [/\binformacion\b/i, "información"],
  [/\bdireccion\b/i, "dirección"],
  [/\bnumeros?\b/i, "número"],
  [/\bsesion\b/i, "sesión"],
  [/\bconexion\b/i, "conexión"],
  [/\bnotificacion\b/i, "notificación"],
  [/\bconfiguracion\b/i, "configuración"],
  [/\bautorizacion\b/i, "autorización"],
  [/\bverificacion\b/i, "verificación"],
  [/\bdescripcion\b/i, "descripción"],
  [/\bcategorias?\b/i, "categoría"],
  [/\bpolicia\b/i, "policía"],
  [/\bcamara\b/i, "cámara"],
  [/\bdias\b/i, "días"],
  [/\b(minimo|maximo)\b/i, "mínimo/máximo"],
  [/\b(ultimo|ultima|ultimos)\b/i, "último"],
  [/\bproximo\b/i, "próximo"],
  [/\baqui\b/i, "aquí"],
  [/\bpanico\b/i, "pánico"],
  [
    /\b(volvera|sera|estara|podra|tendra|hara|dira|habra|llegara|quedara|aparecera|viajara|recibira|pedira|dejara|mostrara|permitira|funcionara|guardara|enviara|borrara|cambiara)\b/i,
    "futuro con tilde",
  ],
  [/\bfacil\b/i, "fácil"],
  [/\bdificil\b/i, "difícil"],
  [/\brapido\b/i, "rápido"],
  [/\butil\b/i, "útil"],
  [/\benganos[oa]s?\b/i, "engañoso"],
  [
    /\b(seguiria|podria|deberia|tendria|haria|llegaria|abriria|quedaria)\b/i,
    "condicional con tilde",
  ],
  [/\bmas (tarde|de|que|cerca|lejos|rapido|informacion)\b/i, "más"],
  [/¿(que|como|donde|cuando|quien|cual|cuanto)\b/i, "pregunta con tilde"],
  [/\bSi, /, "Sí,"],
  [/\bsolo en este telefono\b/i, "teléfono"],
];

function fuentes(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    if (statSync(ruta).isDirectory()) return fuentes(ruta);
    return /\.(ts|tsx)$/.test(ruta) && !/\.test\.|\.d\.ts$/.test(ruta) ? [ruta] : [];
  });
}

/** Textos con al menos dos palabras: literales de cadena y texto de JSX. Sin comentarios. */
function textosVisibles(fuente: string): { texto: string; linea: number }[] {
  const sinComentarios = fuente
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/.*$/gm, (_, a) => a);
  const salida: { texto: string; linea: number }[] = [];
  const agregar = (crudo: string, indice: number) => {
    // Lo que va dentro de ${...} es código, no texto.
    const texto = crudo.replace(/\$\{[^}]*\}/g, " ");
    if (/=>|;|&&|===|\|\|/.test(texto)) return;
    if (!/[A-Za-zÁÉÍÓÚáéíóúñÑ]+,?\s+[A-Za-zÁÉÍÓÚáéíóúñÑ¿¡]+/.test(texto)) return;
    // Clases de Tailwind y rutas: sin letras mayúsculas ni signos, con guiones o barras.
    if (/^[\w\-:/[\]().,%#!\s]+$/.test(texto) && /[-:/[\]]/.test(texto)) return;
    salida.push({ texto, linea: sinComentarios.slice(0, indice).split("\n").length });
  };
  for (const m of sinComentarios.matchAll(
    /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`([^`]*)`/g,
  )) {
    agregar(m[1] ?? m[2] ?? m[3] ?? "", m.index ?? 0);
  }
  for (const m of sinComentarios.matchAll(/>([^<>{}]+)</g)) agregar(m[1] ?? "", m.index ?? 0);
  return salida;
}

describe("tildes en los textos visibles", () => {
  it("ningún texto que ve el vecino lleva una palabra sin su tilde", () => {
    const malas: string[] = [];
    for (const ruta of fuentes(join(process.cwd(), "src"))) {
      const rel = ruta.slice(process.cwd().length + 1).replaceAll("\\", "/");
      for (const { texto, linea } of textosVisibles(readFileSync(ruta, "utf8"))) {
        for (const [patron, correcta] of PALABRAS) {
          if (patron.test(texto))
            malas.push(`${rel}:${linea} «${texto.trim().slice(0, 60)}» → ${correcta}`);
        }
      }
    }
    expect(malas).toEqual([]);
  });

  it("el vigilante detecta los casos que se le pidieron", () => {
    const casos = [
      "Solo en tu telefono",
      "Ver el trafico",
      "aun no estan disponibles en esta version",
      "alias publico y es lo unico",
      "Yo tambien lo vi ahi",
      "Ver mi ubicacion",
      "Ese codigo ya vencio",
      "el vinculo seguiria cerrado",
      "REVELACION SELECTIVA",
      "Al configurarlo, la app volvera a pedir cuenta para entrar",
    ];
    for (const caso of casos) {
      expect(
        PALABRAS.some(([p]) => p.test(caso)),
        caso,
      ).toBe(true);
    }
  });
});
