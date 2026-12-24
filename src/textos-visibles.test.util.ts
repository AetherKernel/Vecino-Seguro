import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

/*
 * Los textos que ve el vecino, sacados del árbol de TypeScript: literales con espacios y texto de
 * JSX, también el que va pegado a una expresión `{…}`. Lo comparten las pruebas de textos.
 */

export function* archivos(dir: string): Generator<string> {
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

export function textosDelArchivo(ruta: string): { linea: number; texto: string }[] {
  return textosVisibles(readFileSync(ruta, "utf8"), ruta);
}

export function textosVisibles(
  fuente: string,
  ruta = "ejemplo.tsx",
): { linea: number; texto: string }[] {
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
