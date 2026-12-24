import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { archivos, textosDelArchivo, textosVisibles } from "../textos-visibles.test.util";

/**
 * Vigila las tildes en los textos que ve el vecino. Lee las fuentes y busca, dentro de textos
 * con más de una palabra (literales y texto de JSX, con el extractor compartido), formas sin tilde de palabras que siempre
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
  [/\bdemas\b/i, "demás"],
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
  [/\b(no|ya|próximo|todavía|aún) esta (a|en|disponible|\w+(ando|iendo))\b/i, "está"],
  [/\brespondio\b/i, "respondió"],
  [/\bborralo\b/i, "bórralo"],
  [/\bcosto (caminar|mucho|trabajo)\b/i, "costó"],
  [/\bcomo lo (sentiste|sintio|sintió)\b/i, "cómo"],
  [/\bdetras\b/i, "detrás"],
  [/\bhabias\b/i, "habías"],
  [/\bte vera\b/i, "te verá"],
  [/\bte ubico\b/i, "te ubicó"],
  [/\ba que distancia\b/i, "a qué distancia"],
  [/\bse borro\b/i, "se borró"],
  [/\b(equipo|persona|app) revisara\b/i, "revisará"],
  [/\bmas (tarde|de|que|cerca|lejos|rapido|informacion)\b/i, "más"],
  [/¿(que|como|donde|cuando|quien|cual|cuanto)\b/i, "pregunta con tilde"],
  [/\bSi, /, "Sí,"],
  [/\bsolo en este telefono\b/i, "teléfono"],
];

// Leer todo el código tarda en frío: va aquí y no dentro del límite de tiempo de la prueba.
const TEXTOS = [...archivos(join(process.cwd(), "src"))].map((ruta) => ({ ruta, textos: textosDelArchivo(ruta) }));

describe("tildes en los textos visibles", () => {
  it("ningún texto que ve el vecino lleva una palabra sin su tilde", () => {
    const malas: string[] = [];
    for (const { ruta, textos } of TEXTOS) {
      const rel = ruta.slice(process.cwd().length + 1).replaceAll("\\", "/");
      for (const { texto, linea } of textos) {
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
      "se guardan en la red y los ven los demas",
      "Yo tambien lo vi ahi",
      "Ver mi ubicacion",
      "Ese codigo ya vencio",
      "el vinculo seguiria cerrado",
      "REVELACION SELECTIVA",
      "Al configurarlo, la app volvera a pedir cuenta para entrar",
      "No esta compartiendo su ubicación",
      "Sin novedades. Lo más próximo esta a",
      "con una cuenta detras",
      "Ya habias dejado de compartir",
      "tu contacto te vera",
      "Tu navegador te ubico con un margen",
      "para saber a que distancia quedó",
      "Tu reporte se borro.",
      "Esto ya no esta disponible.",
      "La red de vecinos respondio algo",
      "Si quieres, borralo.",
      "Se cayeron cosas, costo caminar.",
    ];
    // Por el extractor, no solo por la lista: suelto y pegado a una expresión de JSX.
    for (const caso of casos) {
      for (const jsx of [`<p>${caso}</p>`, `<p>{x} ${caso} {y}</p>`, `f("${caso}")`]) {
        const textos = textosVisibles(jsx);
        expect(
          textos.some(({ texto }) => PALABRAS.some(([p]) => p.test(texto))),
          jsx,
        ).toBe(true);
      }
    }
  });
});
