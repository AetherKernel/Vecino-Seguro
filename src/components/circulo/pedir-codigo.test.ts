import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TEXTO_PEDIR_CODIGO } from "@/lib/circulo-compartir";

/** VS-93: quien quiere que lo vean no tiene código; tiene que pedírselo a la otra persona. */
const f = readFileSync("src/components/circulo/VincularCirculo.tsx", "utf8").replace(/\r\n/g, "\n");
const leer = f.slice(f.indexOf("function LeerCodigo("), f.indexOf("function Consentimiento("));
const pedir = f.slice(f.indexOf("function PedirCodigo()"), f.indexOf("function LeerCodigo("));

describe("pedir el código (VS-93)", () => {
  it("lo primero del panel dice a quién pedirlo y ofrece el mensaje; escanear y pegar siguen después", () => {
    const orden = ["Pídele un código a la persona que quieres que te vea", "<PedirCodigo />", "¿Ya te mandó su código?", "Escanear QR", "o pega el enlace"];
    const dibujo = leer.slice(leer.indexOf('<Tarjeta como="div"'));
    const lugares = orden.map((t) => dibujo.indexOf(t));
    expect(lugares.every((l) => l > 0)).toBe(true);
    expect([...lugares].sort((a, b) => a - b)).toEqual(lugares);
  });

  it("con la cámara abierta queda un título corto y lo demás se quita, para que «Cancelar» se vea (V2-199)", () => {
    expect(leer).toContain('{escaneando ? "Escanea su código" : "Pídele un código a la persona que quieres que te vea"}');
    expect(leer).toMatch(/\{escaneando \? null : \(\s*<>[\s\S]*?<PedirCodigo \/>[\s\S]*?¿Ya te mandó su código\?<\/p>\s*<\/>\s*\)\}/);
  });

  it("al abrirse la cámara el panel sube, y una cámara vertical no empuja «Cancelar» fuera (V2-199)", () => {
    expect(leer).toMatch(/if \(!escaneando\) return;[\s\S]{0,140}scrollIntoView\(\{ block: "start" \}\);\s*\}, \[escaneando\]\);/);
    expect(leer).toContain('className={escaneando ? "max-h-[45dvh] w-full rounded-xl object-cover" : "hidden"}');
  });

  it("el mensaje dice dónde tocar y lleva la dirección del Círculo de esta app", () => {
    expect(TEXTO_PEDIR_CODIGO).toContain("«Quiero ver a alguien»");
    // Quien no conoce la app puede desconfiar de un enlace que le pide su cuenta sin aviso.
    expect(TEXTO_PEDIR_CODIGO).toContain("Te pedirá entrar con Google. Aquí está la app:");
    expect(f).toContain("Quiero ver a alguien\n");
    expect(pedir).toContain("const url = `${window.location.origin}/circulo`;");
  });

  it("lo que salga se trae a la vista y se anuncia, copiado o para copiar a mano (V2-200)", () => {
    expect(pedir).toContain("useFalloALaVista(copia, false)");
    const region = pedir.slice(pedir.indexOf('<div ref={resultado} role="status"'), pedir.lastIndexOf("</div>"));
    expect(region).toContain("Mensaje copiado");
    expect(region).toContain("No pudimos copiarlo solos");
  });

  it("solo se comparte o se copia al tocar: la app no envía nada", () => {
    expect(pedir).toContain("<Boton ref={boton} onClick={() => void pedir()}");
    expect(pedir).not.toMatch(/useEffect|fetch\(|wa\.me/);
    expect(pedir).toContain('error.name === "AbortError") return;');
  });
});
