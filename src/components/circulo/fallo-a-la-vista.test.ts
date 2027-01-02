import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const f = readFileSync(new URL("./VincularCirculo.tsx", import.meta.url), "utf8").replace(/\r\n/g, "\n");

const compartida = readFileSync(new URL("../ui/useFalloALaVista.ts", import.meta.url), "utf8");

describe("un botón del Círculo que se apaga mientras espera y falla (V2-167)", () => {
  it("todos traen su aviso a la vista y recuperan el foco", () => {
    const seApagan = [...f.matchAll(/<Boton\s+(ref=\{(\w+)\}\s+)?disabled=\{[^}]*\bocupado\b[^}]*\}/g)];
    expect(seApagan.map((m) => m[2])).toEqual(["botonGenerar", "botonCompartir"]);
    for (const [, , boton] of seApagan) {
      expect(f).toContain(`const { aviso: avisoDeError, boton: ${boton} } = useFalloALaVista(error, ocupado);`);
    }
    expect(f.match(/<div ref=\{avisoDeError\} role="alert"/g)).toHaveLength(3);
  });

  it("lo que la cámara no sabe leer no mueve la pantalla: solo «Continuar»", () => {
    expect(f).toContain("if (pegadoAMano) setFalloAlPegar({ texto: motivo });");
    expect(f).toContain("useFalloALaVista(falloAlPegar, false)");
    expect(f).toContain("void procesar(pegado, true);");
    expect(f).toContain("(await procesar(valor))");
  });

  it("si la cámara no se abre, se dice junto a «Escanear QR» y se trae a la vista", () => {
    const escanear = f.slice(f.indexOf("const escanear = async"), f.indexOf("useEffect(() => () => pararRef.current(), []);"));
    expect(escanear.match(/setFalloDeCamara\(\{ texto: /g)).toHaveLength(4);
    expect(escanear).not.toMatch(/setError\((?!null)/);
    expect(f).toContain("useFalloALaVista(falloDeCamara, false)");
    expect(f).toMatch(/ref=\{botonEscanear\}[\s\S]{0,250}<div ref=\{avisoDeCamara\} role="alert"/);
  });

  it("espera a que el botón se encienda: apagado no recibe el foco", () => {
    expect(compartida).toMatch(/if \(error && !ocupado && aviso\.current && boton\.current\) mostrarFallo\(aviso\.current, boton\.current, document, !error\.seFue\);/);
  });
});
