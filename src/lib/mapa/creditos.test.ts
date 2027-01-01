import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  altoDeCreditos,
  CREDITOS_A_LA_VISTA_MS,
  lugarDeLaI,
  nuncaCaben,
  pasarCreditos,
  sobreLaBarra,
} from "./creditos";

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
    const { x, fila } = lugarDeLaI(gente, caja);
    return gente.some((p) => Math.abs(p.x - (x + 22)) < 44 && Math.abs(p.y - (caja.alto - fila - 22)) < 44);
  };

  it("sin nadie cerca va en la esquina", () => {
    for (const gente of [[], [{ x: 180, y: 160 }], [{ x: 22, y: 254 }], [{ x: 66, y: 308 }]]) {
      expect(lugarDeLaI(gente, caja)).toEqual({ x: 0, fila: 0 });
    }
  });

  it("con uno debajo, a 12 y a 40 px del borde, se corre a su lado", () => {
    for (const y of [308, 280]) {
      expect(lugarDeLaI([{ x: 22, y }], caja)).toEqual({ x: 44, fila: 0 });
      expect(lugarDeLaI([{ x: 30.4, y }], caja)).toEqual({ x: 53, fila: 0 });
    }
  });

  it("salta a todos los que estén seguidos, en cualquier orden", () => {
    const gente = [{ x: 120, y: 300 }, { x: 20, y: 300 }, { x: 70, y: 310 }];
    expect(lugarDeLaI(gente, caja)).toEqual({ x: 142, fila: 0 });
    expect(pisa(gente)).toBe(false);
  });

  it("no llega al botón de ubicación: si abajo no cabe, sube un renglón", () => {
    const fila = [30, 90, 150, 210, 270].map((x) => ({ x, y: 318 }));
    const lugar = lugarDeLaI(fila, caja);
    expect([lugar.x, lugar.fila]).toEqual([0, 44]);
    expect(pisa(fila)).toBe(false);
  });
});

describe("ni la barra de la app ni «Reportar» los tapan (ADR-174)", () => {
  /** Un teléfono de 640 de alto: «Reportar» empieza en 562. Los filtros ocupan 68. */
  const mapaEn = (arriba: number, alto = 320) => ({ arriba, abajo: arriba + alto, filtros: 68, tope: 562 });

  it("con el mapa entero a la vista no se suben", () => {
    expect(sobreLaBarra(mapaEn(139), 88)).toEqual({ sube: 0, entero: true });
  });

  it("si la barra tapa el borde de abajo, suben justo lo tapado", () => {
    expect(sobreLaBarra(mapaEn(267), 88)).toEqual({ sube: 25, entero: true });
    expect(sobreLaBarra(mapaEn(406), 88)).toEqual({ sube: 164, entero: true });
  });

  it("sin sitio entre los filtros y la barra no se suben, y no cuentan como leídos", () => {
    expect(sobreLaBarra(mapaEn(407), 88)).toEqual({ sube: 0, entero: false });
    expect(sobreLaBarra(mapaEn(700), 88)).toEqual({ sube: 0, entero: false });
    // La página bajó: del mapa solo queda el borde, arriba.
    expect(sobreLaBarra(mapaEn(-260), 88)).toEqual({ sube: 0, entero: false });
  });

  it("un mapa tan bajo que no los muestra nunca no los deja abiertos para siempre", () => {
    expect(nuncaCaben(mapaEn(0, 99))).toBe(true);
    expect(nuncaCaben(mapaEn(0, 247))).toBe(false);
  });

  it("la «i» subida rodea la pastilla que tiene al lado", () => {
    const caja = { ancho: 360, alto: 320 };
    const pastilla = { x0: 12, x1: 134, y0: 48, y1: 92 };
    expect(lugarDeLaI([], caja, 0, [pastilla])).toEqual({ x: 0, fila: 0 });
    expect(lugarDeLaI([], caja, 25, [pastilla])).toEqual({ x: 134, fila: 0 });
    expect(lugarDeLaI([], caja, 92, [pastilla])).toEqual({ x: 0, fila: 0 });
    // Y a un familiar que está justo encima de la barra.
    expect(lugarDeLaI([{ x: 22, y: 270 }], caja, 25)).toEqual({ x: 44, fila: 0 });
  });

  it("abiertos y subidos, esconden la pastilla que cubrirían a medias", () => {
    expect(leer("src/components/mapa/Creditos.tsx")).toContain('"data-sobre-pastilla", !plegados && (abiertos.sube > 0 || pastillas.some(pisa))');
    expect(leer("src/app/globals.css")).toMatch(
      /\.recuadro-mapa:has\(\[data-sobre-pastilla\]\) \[data-pastilla\],\s*\.recuadro-mapa:has\(\[data-sobre-brujula\]\) \[data-brujula\] \{\s*visibility: hidden;/,
    );
    // Y la brújula: tocarla no puede abrir un enlace de los créditos (V2-192).
    expect(leer("src/components/mapa/Creditos.tsx")).toContain('caja.toggleAttribute("data-sobre-brujula", b != null && ');
    expect(leer("src/components/mapa/mapcn/mapa.tsx")).toContain('<div data-brujula=""');
  });

  it("cada pastilla del Mapa, la barra y «Reportar» llevan la marca con la que se miden", () => {
    expect(leer("src/components/mapa/MapaReportes.tsx").match(/data-pastilla=""/g)).toHaveLength(3);
    const barra = leer("src/components/navegacion/BarraPestanas.tsx");
    expect(barra).toContain('data-barra=""');
    expect(barra).toContain('data-reportar={pestana.destacada ? "" : undefined}');
  });
});

it("al deslizar la página no se vuelve a dibujar el mapa: el sitio se escribe en el elemento y la cámara espera", () => {
  const p = leer("src/components/mapa/Creditos.tsx");
  expect(p).toContain("caja.style.cssText = estilo;");
  expect(p).toContain('window.addEventListener("scroll", alDeslizar, { passive: true });');
  expect(p).toContain("if (espera !== undefined) esperar();");
});

it("los enlaces de los créditos del mapa ligero se abren aparte", () => {
  const p = leer("src/components/mapa/MapaLeaflet.tsx");
  expect(p).toContain(`const APARTE = 'target="_blank" rel="noopener noreferrer"';`);
  expect(p).toContain("<a ${APARTE} href=\"https://www.openstreetmap.org/copyright\">");
  expect(p).toContain('.replace("<a ", `<a ${APARTE} `)');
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
    expect(ligero).toContain("L.control.attribution({ prefix: PREFIJO }).addTo(map)");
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

  it("las pastillas no suben hasta los filtros: si falta alto, se encoge el espacio que dejan abajo", () => {
    const f = leer("src/components/mapa/MapaReportes.tsx");
    const sitio = f.slice(f.indexOf("row-start-2 mx-3 -mt-2 flex min-h-0 flex-col items-start justify-end"));
    expect(sitio.match(/data-pastilla=""/g)).toHaveLength(3);
    expect(f).toContain("grid-rows-[auto_minmax(0,1fr)]");
    // Con letra muy grande la frase larga queda para el lector de pantalla.
    expect(f).toContain('<span className="@max-[16rem]:sr-only">: puede fallar por unos');
    // Las opciones de fecha se abren en el mismo sitio, por encima.
    expect(leer("src/components/mapa/FiltroFecha.tsx")).toContain("z-10 col-start-1 row-start-2");
  });

  it("las pastillas y las tarjetas de abajo dejan libre la «i»", () => {
    const f = leer("src/components/mapa/MapaReportes.tsx");
    expect(f).toContain("after:shrink after:basis-12");
    const aviso = leer("src/components/mapa/AvisoUbicacion.tsx");
    expect(aviso).toContain("after:shrink-[999] after:basis-12");
    // Si no entra entero sobre el mapa, va debajo y se lleva a la vista.
    expect(aviso).toContain("else if (e.scrollHeight > e.clientHeight + 1) onNoCabe();");
    expect(f).toContain("{avisoDebajo ? avisoUbicacion : null}");
    expect(leer("src/components/mapa/ListaDeEsquina.tsx")).toContain("inset-x-3 bottom-12");
  });
});
