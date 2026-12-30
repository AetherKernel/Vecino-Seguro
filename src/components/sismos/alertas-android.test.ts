import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const leer = (ruta: string) => readFileSync(fileURLToPath(new URL(ruta, import.meta.url)), "utf8");

describe("Aviso de las alertas de sismo de Android", () => {
  const aviso = leer("./AlertasDeAndroid.tsx");

  it("solo sale en Android: en el servidor y en otros aparatos no se dibuja", () => {
    expect(aviso).toContain('=== "android"');
    expect(aviso).toContain("useSyncExternalStore(sinCambios, enAndroid, () => false)");
    expect(aviso).toContain("if (!android) return null;");
  });

  it("dice dónde activarlas, quién las envía y que pueden no llegar", () => {
    expect(aviso).toContain("Ajustes → Seguridad y emergencia");
    expect(aviso).toContain("(o «de sismos»)");
    expect(aviso).toContain("mira en Ubicación o busca «terremotos» o «sismos»");
    expect(aviso).toContain("No las envía Vecino Seguro y pueden no llegar");
  });

  it("está en Inicio y en la lista «Sismos IGP» del Mapa", () => {
    expect(leer("../../app/page.tsx")).toContain("<AlertasDeAndroid />");
    expect(leer("../mapa/MapaReportes.tsx")).toContain("<AlertasDeAndroid />");
  });
});
