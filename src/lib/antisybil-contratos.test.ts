import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { POLITICA_RECOMPENSA } from "./antisybil";
import { REDES } from "./chain/redes";

/**
 * Duplicacion intencional (CLAUDE.md, "Contratos"): la politica anti-Sybil vive en el
 * cliente y en los contratos, porque las dos capas la aplican. Este test lee las
 * constantes del codigo Solidity y falla si una capa cambia sin la otra.
 */

const raiz = resolve(__dirname, "../..");
const leer = (ruta: string) => readFileSync(resolve(raiz, ruta), "utf8");

function constante(fuente: string, nombre: string): string {
  const coincidencia = fuente.match(new RegExp(`constant\\s+${nombre}\\s*=\\s*([^;]+);`));
  if (!coincidencia?.[1]) throw new Error(`No encontre la constante ${nombre}`);
  return coincidencia[1].trim();
}

const SEGUNDOS: Record<string, number> = { minutes: 60, hours: 3600 };

function aMs(expresion: string): number {
  const [valor, unidad] = expresion.split(/\s+/);
  const factor = unidad ? SEGUNDOS[unidad] : 1;
  if (factor === undefined) throw new Error(`Unidad desconocida en ${expresion}`);
  return Number(valor) * factor * 1000;
}

describe("politica anti-Sybil: cliente y contratos dicen lo mismo", () => {
  const registry = leer("contracts/contracts/ReportRegistry.sol");
  const reward = leer("contracts/contracts/TokenReward.sol");

  it("limite por wallet y ventana horaria", () => {
    expect(Number(constante(registry, "MAX_REPORTES_POR_VENTANA"))).toBe(
      POLITICA_RECOMPENSA.maxReportesPorVentana,
    );
    expect(aMs(constante(registry, "VENTANA_HORARIA"))).toBe(POLITICA_RECOMPENSA.ventanaMs);
  });

  it("espera en la misma zona", () => {
    expect(aMs(constante(registry, "ESPERA_MISMA_ZONA"))).toBe(
      POLITICA_RECOMPENSA.esperaMismaZonaMs,
    );
  });

  it("recompensa base, multiplicador y ventana de corroboracion", () => {
    expect(constante(reward, "RECOMPENSA_BASE")).toBe(
      `${POLITICA_RECOMPENSA.recompensaBase} * 10 ** 18`,
    );
    expect(Number(constante(reward, "MULTIPLICADOR_CORROBORADO_X100"))).toBe(
      POLITICA_RECOMPENSA.multiplicadorCorroborado * 100,
    );
    expect(aMs(constante(reward, "VENTANA_CORROBORACION"))).toBe(
      POLITICA_RECOMPENSA.ventanaCorroboracionMs,
    );
  });
});

describe("redes: cliente y Hardhat usan los mismos chainId", () => {
  const hardhat = leer("contracts/hardhat.config.ts");

  it("Arbitrum Sepolia y Arbitrum One", () => {
    expect(hardhat).toMatch(/ARBITRUM_SEPOLIA_CHAIN_ID\s*=\s*421614\b/);
    expect(hardhat).toMatch(/ARBITRUM_ONE_CHAIN_ID\s*=\s*42161\b/);
    expect(REDES[421614]?.chainId).toBe(421614);
    expect(REDES[42161]?.chainId).toBe(42161);
  });
});
