import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { archivos, textosDelArchivo, textosVisibles } from "./textos-visibles.test.util";

/**
 * Los textos que ve el vecino van en español correcto, con tildes y eñes. Esta prueba lee los
 * textos visibles del código (literales con espacios y texto JSX, no identificadores) y falla
 * si vuelve alguna de las palabras más comunes sin su tilde (V1-001, V1-007, V1-012).
 *
 * La lista solo lleva palabras que sin tilde no son otra palabra válida; las ambiguas («esta»,
 * «solo», «quien»…) las revisa una persona. Una palabra nueva mal escrita se agrega aquí.
 */
const SIN_TILDE = [
  "revision", "ubicacion", "posicion", "aproximacion", "tambien", "aqui",
  "camion", "pestana", "pestanas", "lamparas", "dificil", "panico", "senti", "ningun",
  "todavia", "corrigelo", "revisalo", "muestraselo", "mandale", "muestrale", "numero",
  "numeros", "telefono", "telefonos", "codigo", "codigos", "invalida", "invalido", "relacion",
  "descripcion", "informacion", "direccion", "notificacion", "navegacion",
  "configuracion", "sesion", "seccion", "version", "decision", "despues",
  "ademas", "podra", "podran", "viajara", "llegaran", "volvera", "senal", "senales",
  "contrasena", "limite", "limites", "segun", "ultimo", "ultima", "ultimos", "minimo",
  "maximo", "rapido", "facil", "tecnica", "tecnico", "clinica", "policia", "confirmacion",
   "invitacion", "aceptacion", "conexion", "atencion", "accion", "opcion",
   "funcion", "situacion", "pagina", "paginas", "camara", "categoria", "categorias",
  "trafico", "intensidad de la", "mama", "papa", "tia", "indefinido", "lampara",
  "sentiste tu", "esta a menos", "estas entre", "solo lo ves tu", "a quien quieres",
  "por cuanto", "politica", "terminos", "circulo", "confirmacion\\(es\\)", "autorizo", "aun no", "aun asi", "que tan", "que viste", "que vista", "donde esta",
  "demostracion", "ninos", "buzon", "desague", "semaforo", "malogro", "movio", "escucho crujir", "ya paso",
  "salio", "valido", "valida", "vinculo", "vinculos", "vencio", "borralo", "tamano", "no esta disponible", "ya lo esta", "quien publico",
] as const;

const RAIZ = join(import.meta.dirname, ".");
// Leer todo el código tarda en frío: va aquí y no dentro del límite de tiempo de una prueba.
const TEXTOS = [...archivos(RAIZ)].map((ruta) => ({ ruta, textos: textosDelArchivo(ruta) }));
/** Avisos inventados que se siembran en Ensayo y se ven en la app. */
const DEMO = join(RAIZ, "../backend/src/db/demo.ts");
/** Los mensajes de error del backend llegan tal cual a la pantalla. */
const MENSAJES_BACKEND = [
  "app.ts", "http/validacion.ts", "http/circulo.ts", "http/cuerpo.ts", "serverless.ts",
].map((ruta) => join(RAIZ, "../backend/src", ruta));

describe("textos visibles con tildes y eñes", () => {
  const rx = new RegExp(
    `(?<![\\p{L}\\d_-])(${SIN_TILDE.join("|")})(?![\\p{L}\\d_-])`,
    "iu",
  );

  it("ningún texto visible lleva las palabras comunes sin su tilde", () => {
    const fallos: string[] = [];
    const delBackend = [DEMO, ...MENSAJES_BACKEND].map((ruta) => ({ ruta, textos: textosDelArchivo(ruta) }));
    for (const { ruta, textos } of [...TEXTOS, ...delBackend]) {
      for (const { linea, texto } of textos) {
        const m = rx.exec(texto);
        if (m) fallos.push(`${relative(RAIZ, ruta)}:${linea} «${m[1]}» en «${texto.trim().slice(0, 70)}»`);
      }
    }
    expect(fallos).toEqual([]);
  });

  it("la prueba detecta una palabra sin tilde (que no se pase de largo)", () => {
    const marca = (jsx: string) => textosVisibles(jsx).some(({ texto }) => rx.test(texto));
    expect(marca("<p>Activa tu ubicacion para ver el trafico</p>")).toBe(true);
    expect(marca("<p>Tu telefono dice {n}</p>")).toBe(true);
    expect(marca("<p>Activa tu ubicación para ver el tráfico</p>")).toBe(false);
  });
});

describe("jerga del equipo", () => {
  it("ningún texto fuera de /arquitectura nombra un ADR (V1-012)", () => {
    const fallos: string[] = [];
    for (const { ruta, textos } of TEXTOS) {
      const rel = relative(RAIZ, ruta);
      if (!/^(app|components)[\\/]/.test(rel) || /[\\/]arquitectura[\\/]/.test(rel)) continue;
      for (const { linea, texto } of textos) {
        if (/ADR-\d/.test(texto)) fallos.push(`${rel}:${linea}`);
      }
    }
    expect(fallos).toEqual([]);
  });

  it("el cuadro de Reportar da un ejemplo de su categoría y los sismos se dicen sin jerga", () => {
    const leer = (ruta: string) => readFileSync(join(RAIZ, ruta), "utf8");
    expect(leer("components/reportar/FlujoReporte.tsx")).toContain("EJEMPLO_DE_TEXTO[cat.id]");
    for (const ruta of ["components/sismos/ListaSismos.tsx", "components/sismos/AlarmaSismo.tsx"]) {
      const textos = textosDelArchivo(join(RAIZ, ruta)).map((t) => t.texto).join(" ");
      // Las respuestas no salen del teléfono: no se habla de lo que sintieron otros.
      expect(textos).toMatch(/tu respuesta/i);
      expect(textos).toMatch(/en este teléfono/i);
      expect(textos).not.toMatch(/sintieron los vecinos/i);
      expect(textos).not.toMatch(/mapa de intensidad/i);
    }
  });
});

describe("hospitales.json (lo que lee el vecino al pedir hospitales cerca)", () => {
  it("los nombres y distritos llevan su tilde (V1-001)", () => {
    const datos = JSON.parse(
      readFileSync(join(RAIZ, "data/hospitales.json"), "utf8"),
    ) as { establecimientos: { nombre: string; distrito: string | null; direccion: string | null }[] };
    const sinTilde =
      /(?<![\p{L}\d])(rimac|ancon|lurin|jesus|pachacamac|pachacutec|martin|atencion|clinica|clinicas|republica|bolivar)(?![\p{L}\d])/iu;
    const fallos = datos.establecimientos
      .filter((e) => sinTilde.test(`${e.nombre} ${e.distrito ?? ""} ${e.direccion ?? ""}`))
      .map((e) => e.nombre);
    expect(fallos).toEqual([]);
  });
});
