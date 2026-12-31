import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { altoDeCreditos, CREDITOS_A_LA_VISTA_MS, lugarDeLaI, pasarCreditos } from "./creditos";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");

describe("cuándo se pliegan los créditos del mapa (ADR-174)", () => {
  it("al abrir se ven 5 s, o hasta que la persona mueve, acerca o toca el mapa", () => {
    expect(CREDITOS_A_LA_VISTA_MS).toBe(5_000);
    expect(pasarCreditos("al-abrir", "tiempo")).toBe("plegados");
    expect(pasarCreditos("al-abrir", "mapa")).toBe("plegados");
  });

  it("la «i» los abre y los cierra; abiertos por la persona, el tiempo no los cierra", () => {
    expect(pasarCreditos("plegados", "boton")).toBe("pedidos");
    expect(pasarCreditos("pedidos", "boton")).toBe("plegados");
    expect(pasarCreditos("al-abrir", "boton")).toBe("plegados");
    expect(pasarCreditos("pedidos", "tiempo")).toBe("pedidos");
    expect(pasarCreditos("pedidos", "mapa")).toBe("plegados");
  });

  it("con el foco dentro no se pliegan; los que ya debían, al salir", () => {
    expect(pasarCreditos("al-abrir", "tiempo", true)).toBe("esperan");
    expect(pasarCreditos("al-abrir", "mapa", true)).toBe("esperan");
    expect(pasarCreditos("esperan", "mapa", true)).toBe("esperan");
    expect(pasarCreditos("esperan", "sale-el-foco")).toBe("plegados");
    expect(pasarCreditos("pedidos", "mapa", true)).toBe("pedidos");
    // Salir antes de los 5 s, o de los que abrió la persona, no los pliega.
    expect(pasarCreditos("al-abrir", "sale-el-foco")).toBe("al-abrir");
    expect(pasarCreditos("pedidos", "sale-el-foco")).toBe("pedidos");
  });

  it("plegados, solo los abre la «i»", () => {
    for (const hecho of ["tiempo", "mapa", "sale-el-foco"] as const) {
      expect(pasarCreditos("plegados", hecho)).toBe("plegados");
    }
  });
});

describe("la «i» no tapa a un familiar (ADR-174)", () => {
  const caja = { ancho: 360, alto: 320 };
  /** Si el área de toque de la «i» (44 px) pisa la de algún familiar (otros 44). */
  const pisa = (gente: { x: number; y: number }[]) => {
    const { x, abajo } = lugarDeLaI(gente, caja);
    return gente.some((p) => Math.abs(p.x - (x + 22)) < 44 && Math.abs(p.y - (caja.alto - abajo - 22)) < 44);
  };

  it("sin nadie cerca va en la esquina", () => {
    for (const gente of [[], [{ x: 180, y: 160 }], [{ x: 22, y: 254 }], [{ x: 66, y: 308 }]]) {
      expect(lugarDeLaI(gente, caja)).toEqual({ x: 0, abajo: 0 });
    }
  });

  it("con uno debajo, a 12 y a 40 px del borde, se corre a su lado", () => {
    for (const y of [308, 280]) {
      expect(lugarDeLaI([{ x: 22, y }], caja)).toEqual({ x: 44, abajo: 0 });
      expect(lugarDeLaI([{ x: 30.4, y }], caja)).toEqual({ x: 53, abajo: 0 });
    }
  });

  it("salta a todos los que estén seguidos, en cualquier orden", () => {
    const gente = [{ x: 120, y: 300 }, { x: 20, y: 300 }, { x: 70, y: 310 }];
    expect(lugarDeLaI(gente, caja)).toEqual({ x: 142, abajo: 0 });
    expect(pisa(gente)).toBe(false);
  });

  it("no llega al botón de ubicación: si abajo no cabe, sube un renglón", () => {
    const fila = [30, 90, 150, 210, 270].map((x) => ({ x, y: 318 }));
    const { x, abajo } = lugarDeLaI(fila, caja);
    expect([x, abajo]).toEqual([0, 44]);
    expect(pisa(fila)).toBe(false);
  });
});

describe("lo que ocupan de verdad (ADR-174)", () => {
  const caja = (ancho: number, creditos: { estado: string; alto: number } | null) =>
    ({
      clientWidth: ancho,
      querySelector: () => creditos && { dataset: { creditos: creditos.estado }, offsetHeight: creditos.alto },
    }) as unknown as HTMLElement;

  it("abiertos, su alto; plegados, nada; antes de dibujarse, lo que van a ocupar", () => {
    expect(altoDeCreditos(caja(360, { estado: "abiertos", alto: 44 }))).toBe(44);
    expect(altoDeCreditos(caja(320, { estado: "abiertos", alto: 88 }))).toBe(88);
    expect(altoDeCreditos(caja(360, { estado: "plegados", alto: 44 }))).toBe(0);
    expect(altoDeCreditos(caja(360, null))).toBe(44);
    expect(altoDeCreditos(caja(320, null))).toBe(88);
  });

  it("el encuadre los mide en vez de suponerlos", () => {
    const f = leer("src/components/mapa/MapaReportes.tsx");
    expect(f.match(/- altoDeCreditos\(caja\)/g)).toHaveLength(2);
  });
});

describe("los créditos son la misma pieza en los dos mapas (ADR-174)", () => {
  const pieza = leer("src/components/mapa/Creditos.tsx");

  it("cada mapa apaga los de su biblioteca y pone los suyos en `Creditos`", () => {
    expect(leer("src/components/mapa/mapcn/mapa.tsx")).toContain("attributionControl: false");
    expect(leer("src/components/mapa/MapaMapLibre.tsx")).toContain("new lib!.AttributionControl({ compact: false })");
    const ligero = leer("src/components/mapa/MapaLeaflet.tsx");
    expect(ligero).toContain("attributionControl={false}");
    expect(ligero).toContain("L.control.attribution().addTo(map)");
    for (const f of ["MapaMapLibre", "MapaLeaflet"]) expect(leer(`src/components/mapa/${f}.tsx`)).toContain("<Creditos\n");
  });

  it("la «i» mide 44 px, dice qué abre y si está abierto", () => {
    expect(pieza).toContain('aria-label="Créditos del mapa"');
    expect(pieza).toContain("aria-expanded={!plegados}");
    expect(pieza).toContain("aria-controls={id}");
    expect(pieza).toContain('className="toque ');
    expect(pieza).toContain("hidden={plegados}");
  });

  it("solo se mueven con la animación que se apaga con movimiento reducido", () => {
    expect(pieza).toContain('className="desplegado min-w-0"');
    expect(pieza).not.toMatch(/transition|animate-/);
  });

  it("plegarlos no rehace el marcador que la persona está tocando", () => {
    const ligero = leer("src/components/mapa/MapaLeaflet.tsx");
    expect(ligero).toContain("icon={iconosDeContacto.get(contacto.id)}");
    expect(ligero).toMatch(/const iconosDeContacto = useMemo\([\s\S]{0,140}\[contactos\],/);
  });

  it("las pastillas y las tarjetas de abajo dejan libre la «i»", () => {
    const f = leer("src/components/mapa/MapaReportes.tsx");
    expect(f.match(/bottom-12 left-3/g)).toHaveLength(3);
    expect(leer("src/components/mapa/AvisoUbicacion.tsx")).toContain("bottom-12 left-3");
    expect(leer("src/components/mapa/ListaDeEsquina.tsx")).toContain("inset-x-3 bottom-12");
  });
});
