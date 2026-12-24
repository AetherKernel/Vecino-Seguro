import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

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
] as const;

const RAIZ = join(import.meta.dirname, ".");

function* archivos(dir: string): Generator<string> {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) {
      if (nombre !== "node_modules") yield* archivos(ruta);
    } else if (/\.tsx?$/.test(nombre) && !/\.test\./.test(nombre)) {
      yield ruta;
    }
  }
}

const ATRIBUTOS_DE_CODIGO =
  /^(className|id|type|rel|href|target|role|htmlFor|name|inputMode|key|d|viewBox|fill|stroke|style|nombre|icono)$/;

function textosVisibles(ruta: string): { linea: number; texto: string }[] {
  const fuente = readFileSync(ruta, "utf8");
  const sf = ts.createSourceFile(
    ruta,
    fuente,
    ts.ScriptTarget.Latest,
    true,
    ruta.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const salida: { linea: number; texto: string }[] = [];
  const tomar = (texto: string, nodo: ts.Node, esTexto = false) => {
    // Un solo token suele ser un identificador, salvo que sea el título o la descripción de una página.
    if (!esTexto && !/\s/.test(texto.trim())) return;
    salida.push({ linea: sf.getLineAndCharacterOfPosition(nodo.getStart()).line + 1, texto });
  };
  const visitar = (n: ts.Node) => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const padre = n.parent;
      const esAtributoDeCodigo =
        ts.isJsxAttribute(padre) && ATRIBUTOS_DE_CODIGO.test(padre.name.getText());
      const esTitulo =
        ts.isPropertyAssignment(padre) && /^(title|description|alt|placeholder)$/.test(padre.name.getText());
      if (!esAtributoDeCodigo) tomar(n.text, n, esTitulo);
    } else if (
      ts.isTemplateHead(n) ||
      ts.isTemplateMiddle(n) ||
      ts.isTemplateTail(n) ||
      ts.isJsxText(n)
    ) {
      tomar(n.text, n);
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return salida;
}

describe("textos visibles con tildes y eñes", () => {
  const rx = new RegExp(
    `(?<![\\p{L}\\d_-])(${SIN_TILDE.join("|")})(?![\\p{L}\\d_-])`,
    "iu",
  );

  it("ningún texto visible lleva las palabras comunes sin su tilde", () => {
    const fallos: string[] = [];
    for (const ruta of archivos(RAIZ)) {
      for (const { linea, texto } of textosVisibles(ruta)) {
        const m = rx.exec(texto);
        if (m) fallos.push(`${relative(RAIZ, ruta)}:${linea} «${m[1]}» en «${texto.trim().slice(0, 70)}»`);
      }
    }
    expect(fallos).toEqual([]);
  });

  it("la prueba detecta una palabra sin tilde (que no se pase de largo)", () => {
    expect(rx.test("Activa tu ubicacion para ver el trafico")).toBe(true);
    expect(rx.test("Activa tu ubicación para ver el tráfico")).toBe(false);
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
