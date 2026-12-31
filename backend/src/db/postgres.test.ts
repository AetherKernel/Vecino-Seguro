import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CABECERA_ENVIO, MODERACION_API, MOTIVOS_DENUNCIA, VERSION_TERMINOS } from "../../../src/lib/api/contrato";
import { crearApp } from "../app";
import { MEMORIA_AVISOS_MS } from "../config";
import { CONFIG_BASE, esperarAQueLleguen, pedir, reporteValido, type Montaje } from "../pruebas/ayudas";
import { grupoDe, ponerAlDia } from "../lista";
import type { NuevoReporte, PoliticaAlGuardar, ReportePrevio, Repositorio } from "../puertos";
import { sembrarDemo } from "./demo";
import { crearRepositorioPostgres } from "./postgres";
import { URL_PRUEBAS, crearEsquemaDePrueba, type EsquemaDePrueba } from "./pruebas-bd";
import { HASH_GENESIS, calcularCompromiso, contenidoCorroboracion, verificarCadena } from "./registro";

const T0 = 1_760_000_000_000;
const MIN = 60_000;

const ANA = `0x${"a1".repeat(20)}`;
const BETO = `0x${"b2".repeat(20)}`;
const CARO = `0x${"c3".repeat(20)}`;

function hashDe(n: number): string {
  return `0x${n.toString(16).padStart(64, "0")}`;
}

/** Como si la politica hubiera elegido esos avisos. */
const confirmando = (...ids: string[]): PoliticaAlGuardar => ({ desde: 0, decidir: () => ids });

function reporte(id: string, extra: Partial<NuevoReporte> = {}): NuevoReporte {
  return {
    id,
    categoria: "actividad_sospechosa",
    descripcion: `descripcion de ${id}`,
    coordenada: { lat: -12.046, lng: -77.043 },
    zonaId: "z-2409_-15409",
    zonaNombre: "Cercado de Lima",
    creadoEn: T0,
    autorDireccion: ANA,
    autorSeudonimo: "vecino-0001",
    contentHash: hashDe(id.length * 7919 + id.charCodeAt(id.length - 1)),
    evidenciaCid: null,
    evidenciaBytes: null,
    ...extra,
  };
}

describe.skipIf(!URL_PRUEBAS)("Repositorio Postgres (integracion)", () => {
  let esquema: EsquemaDePrueba;
  const abiertos: Repositorio[] = [];

  function abrir(maxConexiones = 10): Repositorio {
    const repo = crearRepositorioPostgres({ urlConexion: esquema.url, maxConexiones });
    abiertos.push(repo);
    return repo;
  }

  let repo: Repositorio;

  beforeEach(async () => {
    esquema = await crearEsquemaDePrueba();
    repo = abrir();
  });

  afterEach(async () => {
    await Promise.all(abiertos.splice(0).map((r) => r.cerrar()));
    await esquema.eliminar();
  });

  /** Lee TODO el registro y comprueba que la cadena sea contigua y verificable. */
  async function verificarRegistro(r: Repositorio = repo) {
    const cabeza = await r.cabezaRegistro();
    const entradas = await r.listarRegistro({ desde: 1, limite: 100_000 });
    expect(entradas.length).toBe(cabeza);
    const resultado = verificarCadena(entradas);
    expect(resultado).toEqual({ valida: true, revisadas: cabeza });
    return entradas;
  }

  describe("reportes y registro", () => {
    it("salud responde y el registro arranca vacio", async () => {
      expect(await repo.salud()).toBe(true);
      expect(await repo.cabezaRegistro()).toBe(0);
      expect(await repo.listarRegistro({ desde: 1, limite: 10 })).toEqual([]);
    });

    it("inserta un reporte con su entrada del registro, a partir de la genesis", async () => {
      const guardado = await repo.insertarReporte(
        reporte("r1", { evidenciaCid: "bafyx", evidenciaBytes: 1234, categoria: "infraestructura" }),
        T0 + 5,
      );

      expect(guardado).toMatchObject({
        id: "r1",
        categoria: "infraestructura",
        coordenada: { lat: -12.046, lng: -77.043 },
        creadoEn: T0,
        autorDireccion: ANA,
        evidenciaCid: "bafyx",
        evidenciaBytes: 1234,
        corroboradores: [],
      });
      expect(guardado.registro).toMatchObject({ secuencia: 1, hashAnterior: HASH_GENESIS, registradoEn: T0 + 5, simulado: false });

      const entradas = await verificarRegistro();
      expect(entradas[0]).toMatchObject({ tipo: "reporte", hashEntrada: guardado.registro.hashEntrada });
      const { corroboro, ...fila } = guardado;
      expect(corroboro).toEqual([]);
      expect(await repo.obtenerReporte("r1")).toEqual(fila);
      expect(await repo.obtenerReporte("no-existe")).toBeNull();
    });

    it("la cadena sigue integra tras insertar, corroborar y borrar", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      await repo.insertarReporte(reporte("r2", { autorDireccion: BETO }), T0 + MIN);
      await repo.agregarCorroboracion("r1", BETO, T0 + 2 * MIN);
      await repo.agregarCorroboracion("r1", CARO, T0 + 3 * MIN);
      await repo.borrarReporte("r2", BETO, T0 + 4 * MIN);

      const entradas = await verificarRegistro();
      expect(entradas.map((e) => e.tipo)).toEqual(["reporte", "reporte", "corroboracion", "corroboracion", "supresion"]);
      expect(entradas.map((e) => e.secuencia)).toEqual([1, 2, 3, 4, 5]);
    });

    it("corroborar: no duplica, devuelve null si el reporte no existe y conserva el orden", async () => {
      await repo.insertarReporte(reporte("r1"), T0);

      const primera = await repo.agregarCorroboracion("r1", BETO, T0 + MIN);
      expect(primera?.insertada).toBe(true);
      expect(primera?.reporte.corroboradores).toEqual([BETO]);

      const repetida = await repo.agregarCorroboracion("r1", BETO, T0 + 2 * MIN);
      expect(repetida?.insertada).toBe(false);
      expect(repetida?.reporte.corroboradores).toEqual([BETO]);

      const otra = await repo.agregarCorroboracion("r1", CARO, T0 + 3 * MIN);
      expect(otra?.reporte.corroboradores).toEqual([BETO, CARO]);

      expect(await repo.agregarCorroboracion("fantasma", BETO, T0)).toBeNull();
      // La repetida y la fantasma no anexan nada: reporte + 2 corroboraciones.
      expect(await repo.cabezaRegistro()).toBe(3);
      await verificarRegistro();
    });

    it("un fallo a mitad de la escritura no deja una entrada huerfana en la cadena", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      const antes = await repo.cabezaRegistro();

      await expect(repo.insertarReporte(reporte("r1"), T0 + MIN)).rejects.toThrow(); // id repetido
      await expect(repo.insertarReporte(reporte("r2", { contentHash: "0xno-es-hash" }), T0 + MIN)).rejects.toThrow();
      await expect(
        repo.insertarReporte(reporte("r3", { categoria: "otra" as never }), T0 + MIN),
      ).rejects.toThrow();

      expect(await repo.cabezaRegistro()).toBe(antes);
      await verificarRegistro();
      // Y la cadena sigue aceptando escrituras con la secuencia correcta.
      const siguiente = await repo.insertarReporte(reporte("r4"), T0 + 2 * MIN);
      expect(siguiente.registro.secuencia).toBe(antes + 1);
      await verificarRegistro();
    });

    it("rechaza coordenadas mas precisas que 3 decimales, ~110 m (CHECK en la base, ADR-115)", async () => {
      // 5 decimales, y tambien los 4 (~11 m) que aceptaba la migracion 0002.
      for (const [id, coordenada] of [
        ["exacta", { lat: -12.04641, lng: -77.043 }],
        ["exacta2", { lat: -12.046, lng: -77.04301 }],
        ["once-metros", { lat: -12.0464, lng: -77.043 }],
        ["once-metros2", { lat: -12.046, lng: -77.0428 }],
      ] as const) {
        await expect(repo.insertarReporte(reporte(id, { coordenada }), T0)).rejects.toThrow(/check/i);
      }
      expect(await repo.cabezaRegistro()).toBe(0);

      // La base misma lo rechaza aunque alguien escriba SQL a mano.
      const sql = (lat: number, lng: number) =>
        esquema.consultar(
          `INSERT INTO reportes (id, categoria, descripcion, lat_micro, lng_micro, zona_id, zona_nombre, creado_en,
             autor_direccion, autor_seudonimo, content_hash, sal, secuencia)
           VALUES ('x', 'infraestructura', 'x', $1, $2, 'z', 'z', 0, 'a', 'a', $3, $4, 1)`,
          [lat, lng, hashDe(1), Buffer.alloc(32)],
        );
      await expect(sql(-12046412, -77043000)).rejects.toThrow(/reportes_lat_micro/);
      await expect(sql(-12046400, -77043000)).rejects.toThrow(/reportes_lat_micro_110m/);
      await expect(sql(-12046000, -77042800)).rejects.toThrow(/reportes_lng_micro_110m/);
    });

    it("guarda coordenadas como microgrados enteros y las devuelve identicas", async () => {
      await repo.insertarReporte(reporte("sur", { coordenada: { lat: -12.121, lng: -77.03 } }), T0);
      const { rows } = await esquema.consultar<{ lat_micro: number; lng_micro: number }>(
        "SELECT lat_micro, lng_micro FROM reportes WHERE id = 'sur'",
      );
      expect(rows[0]).toEqual({ lat_micro: -12121000, lng_micro: -77030000 });
      expect((await repo.obtenerReporte("sur"))?.coordenada).toEqual({ lat: -12.121, lng: -77.03 });
    });

    it("listarReportes: mas nuevos primero, con desde y limite; la politica: cronologico", async () => {
      await repo.insertarReporte(reporte("a", { creadoEn: T0 }), T0);
      await repo.insertarReporte(reporte("b", { creadoEn: T0 + MIN }), T0 + MIN);
      await repo.insertarReporte(reporte("c", { creadoEn: T0 + 2 * MIN }), T0 + 2 * MIN);

      expect((await repo.listarReportes({ desde: 0, limite: 10 })).map((r) => r.id)).toEqual(["c", "b", "a"]);
      expect((await repo.listarReportes({ desde: 0, limite: 2 })).map((r) => r.id)).toEqual(["c", "b"]);
      expect((await repo.listarReportes({ desde: T0 + MIN, limite: 10 })).map((r) => r.id)).toEqual(["c", "b"]);
      const previos = async (desde: number) => {
        let vistos: readonly ReportePrevio[] = [];
        const decidir = (p: readonly ReportePrevio[]) => ((vistos = p), []);
        await repo.insertarReporte(reporte(`x${desde}`, { creadoEn: 0 }), T0 + 20 * MIN, { desde, decidir });
        return vistos;
      };
      expect((await previos(T0 + MIN)).map((r) => r.id)).toEqual(["b", "c"]);
      expect(await previos(T0 + 10 * MIN)).toEqual([]);
    });

    it("la lista y su version toman los mas nuevos de cada categoria, sin los hashes del comprobante (ADR-170)", async () => {
      const guardar = (id: string, minuto: number, categoria: NuevoReporte["categoria"]) =>
        repo.insertarReporte(reporte(id, { categoria, creadoEn: T0 + minuto * MIN }), T0 + minuto * MIN);
      await guardar("robo", 0, "actividad_sospechosa");
      await guardar("poste", 1, "infraestructura");
      for (const n of [2, 3, 4, 5]) await guardar(`sismo${n}`, n, "sismo_sentido");

      const DOS = { desde: 0, limite: 2 };
      const lista = await repo.listarReportes(DOS);
      expect(lista.map((r) => r.id)).toEqual(["sismo5", "sismo4", "poste", "robo"]);
      expect(lista[3]?.registro).toEqual({ secuencia: 1, registradoEn: T0, simulado: false });

      const antes = await repo.versionDeReportes(DOS);
      await esquema.consultar("UPDATE reportes SET oculto = true WHERE id = 'sismo2'");
      expect(await repo.versionDeReportes(DOS)).toBe(antes);
      await esquema.consultar("UPDATE reportes SET oculto = true WHERE id = 'robo'");
      expect(await repo.versionDeReportes(DOS)).not.toBe(antes);
    });

    it("listarRegistro: desde es inclusivo y respeta el limite", async () => {
      for (const id of ["a", "b", "c", "d"]) await repo.insertarReporte(reporte(id), T0);
      expect((await repo.listarRegistro({ desde: 3, limite: 10 })).map((e) => e.secuencia)).toEqual([3, 4]);
      expect((await repo.listarRegistro({ desde: 1, limite: 2 })).map((e) => e.secuencia)).toEqual([1, 2]);
      expect((await repo.listarRegistro({ desde: 0, limite: 1 })).map((e) => e.secuencia)).toEqual([1]);
    });

    it("el registro es de solo anexar: la base rechaza UPDATE, DELETE y TRUNCATE", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      await expect(esquema.consultar("UPDATE registro_hashes SET registrado_en = 1")).rejects.toThrow(/solo anexar/);
      await expect(esquema.consultar("DELETE FROM registro_hashes")).rejects.toThrow(/solo anexar/);
      // Con reportes que lo referencian, la llave foranea ya lo impide; el disparador cubre el resto.
      await expect(esquema.consultar("TRUNCATE registro_hashes")).rejects.toThrow();
      await verificarRegistro();
    });
  });

  it("de una lista larga relee solo los grupos que cambiaron, y no importa cual aviso sea (ADR-164)", async () => {
    const TRES = { desde: 0, limite: 3 };
    for (let i = 0; i < 5; i += 1) await repo.insertarReporte(reporte(`n${i}`, { creadoEn: T0 + i }), T0 + i);
    const leidos: string[][] = [];
    const contado: Repositorio = {
      ...repo,
      listarReportes: async (o) => {
        const filas = await repo.listarReportes(o);
        leidos.push(filas.map((f) => f.id));
        return filas;
      },
    };
    let lista = await ponerAlDia(contado, null, TRES);
    const sigue = async (hacer: () => Promise<unknown>) => {
      await hacer();
      lista = await ponerAlDia(contado, lista, TRES);
      expect(lista).toEqual(await ponerAlDia(repo, null, TRES));
      return lista.filas.map((f) => f.id);
    };
    expect(await sigue(() => repo.agregarCorroboracion("n2", BETO, T0))).toEqual(["n4", "n3", "n2"]);
    expect(await sigue(() => repo.borrarReporte("n3", ANA, T0))).toEqual(["n4", "n2", "n1"]);
    expect(await sigue(() => repo.insertarReporte(reporte("n9", { creadoEn: T0 + 9 }), T0))).toEqual(["n9", "n4", "n2"]);
    expect(leidos).toEqual([["n4", "n3", "n2"], ["n2"], ["n1"], ["n9"]]);
    // Todos caen en grupos distintos: si no, la prueba no diria nada.
    expect(new Set(["n1", "n2", "n3", "n4", "n9"].map(grupoDe)).size).toBe(5);
  });

  it("un aviso publicado y borrado entre las huellas y la lectura no se queda a la vista (ADR-164)", async () => {
    const TODO = { desde: 0, limite: 500 };
    await repo.insertarReporte(reporte("a"), T0);
    // Del mismo grupo que "a": si no, su huella no volveria a ser la de antes.
    expect(grupoDe("n206")).toBe(grupoDe("a"));
    const interrumpido: Repositorio = {
      ...repo,
      listarReportes: async (o) => {
        await repo.insertarReporte(reporte("n206"), T0 + 1);
        return repo.listarReportes(o);
      },
    };
    const primera = await ponerAlDia(interrumpido, null, TODO);
    expect(primera.filas.map((fila) => fila.id).sort()).toEqual(["a", "n206"]);
    await repo.borrarReporte("n206", ANA, T0 + 2);
    expect((await ponerAlDia(repo, primera, TODO)).filas.map((fila) => fila.id)).toEqual(["a"]);
  });

  it("con dos instancias y todos cambiando avisos a la vez, nadie ve de mas ni de menos (ADR-164)", async () => {
    let t = T0;
    const instancia = (r: Repositorio) =>
      ({ app: crearApp({ repo: r, ahora: () => t, config: CONFIG_BASE, log: () => {} }) }) as Montaje;
    // Pocas conexiones: en el CI otras pruebas usan la misma base a la vez.
    const instancias = [instancia(abrir(4)), instancia(abrir(4))];
    const VECINOS = Array.from({ length: 10 }, (_, i) => `vecino${i}`);
    /** Cada peticion cae en la otra instancia que la anterior, como si las repartiera el balanceador. */
    let turno = 0;
    const hacer = async (i: number, metodo: string, ruta: string, cuerpo?: unknown) => {
      const m = instancias[(turno += 1) % 2] as Montaje;
      const r = await pedir(m, metodo, ruta, { como: VECINOS[i], ip: `10.0.0.${i}`, cuerpo });
      expect(r.status, `${metodo} ${ruta} ${r.texto}`).toBeLessThan(300);
      return r.json;
    };
    const aceptar = (i: number) =>
      hacer(i, "PUT", "/api/consentimiento", { versionTerminos: VERSION_TERMINOS, notificaciones: false, correoNovedades: false });
    // De dos en dos en la misma cuadra: tambien se confirman solos.
    const donde = (i: number) => ({ lat: Number((-12.05 - Math.floor(i / 2) * 0.02).toFixed(3)), lng: -77.05 });
    const leer = async (m: Montaje, i: number | null, extra = "") => {
      const quien = i === null ? { ip: "10.0.1.1" } : { como: VECINOS[i], ip: `10.0.0.${i}` };
      return (await pedir(m, "GET", `/api/reportes?limite=500${extra}`, quien)).json;
    };
    const ids = (json: Record<string, unknown>) => (json.reportes as Array<{ id: string }>).map((r) => r.id).sort();

    await Promise.all(VECINOS.map((_, i) => aceptar(i)));
    /** Los que siguen a la vista, por autor. */
    const vigentes = new Map<string, number>();
    for (let ronda = 0; ronda < 6; ronda += 1) {
      const deAntes = (autor: number) => [...vigentes].reverse().find(([, de]) => de === autor)?.[0] ?? "";
      const [aOcultar, aConfirmar, aBorrar] = [deAntes(7), deAntes(5), deAntes(3)];
      const publicar = async (i: number) => {
        const json = await hacer(i, "POST", "/api/reportes", reporteValido({ coordenada: donde(i) }));
        const id = (json.reporte as { id: string }).id;
        if (i < 3) await hacer(i, "DELETE", `/api/reportes/${id}`);
        else vigentes.set(id, i);
      };
      await Promise.all([
        ...VECINOS.map((_, i) => publicar(i)),
        ...(ronda === 0
          ? []
          : [
              hacer(3, "DELETE", `/api/reportes/${aBorrar}`),
              ...[4, 5, 6].map((i) => hacer(i, "POST", `/api/reportes/${aOcultar}/denuncias`, { motivo: "spam", detalle: null })),
              ...[8, 9].map((i) => hacer(i, "POST", `/api/reportes/${aConfirmar}/corroboraciones`, { ubicacion: donde(5) })),
            ]),
        // Lecturas en medio de todo, recientes y de la memoria.
        ...instancias.flatMap((m) => [0, 1, 2, 3].flatMap((i) => [leer(m, i, "&reciente=1"), leer(m, i), leer(m, null)])),
      ]);
      vigentes.delete(aBorrar);
      vigentes.delete(aOcultar);
      if (ronda === 3) {
        await hacer(6, "DELETE", "/api/mis-datos");
        for (const [id, de] of vigentes) if (de === 6) vigentes.delete(id);
        await aceptar(6);
      }

      // Quien acaba de cambiar algo lo ve en cualquier instancia; los demas, pasado el plazo de la memoria.
      const [una, otra] = instancias as [Montaje, Montaje];
      expect(ids(await leer(una, 0, "&reciente=1")), `ronda ${ronda}`).toEqual([...vigentes.keys()].sort());
      t += MEMORIA_AVISOS_MS;
      expect(ids(await leer(otra, null)), `ronda ${ronda}`).toEqual([...vigentes.keys()].sort());
      // Y con sus confirmaciones y lo de cada quien, igual que una instancia que lee todo por primera vez.
      const nueva = instancia(repo);
      for (const quien of [null, 7, 8]) {
        const completa = await leer(nueva, quien);
        for (const m of instancias) expect(await leer(m, quien), `ronda ${ronda}`).toEqual(completa);
      }
      t += 21 * MIN;
    }
    await verificarRegistro();
  });

  it("la politica recibe lo propio de todas partes y lo ajeno solo si esta cerca (ADR-166)", async () => {
    const aMilesimas = (n: number) => ({ coordenada: { lat: Number((-12.046 - n / 1000).toFixed(3)), lng: -77.043 } });
    await repo.insertarReporte(reporte("lejosMio", aMilesimas(80)), T0);
    await repo.insertarReporte(reporte("lejosAjeno", { ...aMilesimas(80), autorDireccion: BETO }), T0);
    await repo.insertarReporte(reporte("cercaAjeno", { ...aMilesimas(2), autorDireccion: BETO }), T0);
    let vistos: string[] = [];
    const decidir = (previos: readonly ReportePrevio[]) => ((vistos = previos.map((p) => p.id)), []);
    await repo.insertarReporte(reporte("nuevo"), T0 + 1, { desde: 0, radioM: 300, decidir });
    expect(vistos.sort()).toEqual(["cercaAjeno", "lejosMio"]);
  });

  it("la version cambia con todo lo que cambia la lista, y con nada mas (ADR-164)", async () => {
    const TODO = { desde: 0, limite: 500 };
    let antes = await repo.versionDeReportes(TODO);
    // Una instancia que nunca relee la lista entera tiene que verla igual que otra que la lee por primera vez.
    let enMemoria = await ponerAlDia(repo, null, TODO);
    const cambia = async (que: string, hacer: () => Promise<unknown>, esperado = true) => {
      await hacer();
      const ahora = await repo.versionDeReportes(TODO);
      expect(ahora !== antes, que).toBe(esperado);
      antes = ahora;
      enMemoria = await ponerAlDia(repo, enMemoria, TODO);
      expect(enMemoria, que).toEqual(await ponerAlDia(repo, null, TODO));
    };
    const denunciar = (quien: string) => repo.registrarDenuncia("r1", quien, "falso_o_enganoso", null, 2, T0);

    await cambia("nada", async () => {}, false);
    await cambia("publicar", () => repo.insertarReporte(reporte("r1"), T0));
    await cambia("confirmar", () => repo.agregarCorroboracion("r1", BETO, T0));
    await cambia("una denuncia que no oculta", () => denunciar(BETO), false);
    await cambia("la que oculta", () => denunciar(CARO));
    await cambia("volver a mostrarlo a mano", () => esquema.consultar("UPDATE reportes SET oculto = false WHERE id = 'r1'"));
    await cambia("quien confirmo borra sus datos", () => repo.borrarDatosDeAutor(BETO, T0));
    await cambia("aceptar los terminos", () => repo.guardarConsentimiento(ANA, {
      versionTerminos: VERSION_TERMINOS, aceptadoEn: T0, notificaciones: false, correoNovedades: false,
    }), false);
    await cambia("gastar un cupo", () => repo.consumirCuota("x", 1000, 5, T0), false);
    await cambia("borrar", () => repo.borrarReporte("r1", ANA, T0));
    await cambia("borrar a mano", async () => {
      await repo.insertarReporte(reporte("r2"), T0);
      antes = await repo.versionDeReportes(TODO);
      await esquema.consultar("DELETE FROM reportes WHERE id = 'r2'");
    });
  });

  describe("confirmaciones junto con el aviso (ADR-163)", () => {
    const vecino = (i: number) => `0x${i.toString(16).padStart(40, "0")}`;

    it("el nuevo confirma a los que coinciden y sus autores lo confirman, con la cadena entera", async () => {
      for (let i = 1; i <= 60; i++) await repo.insertarReporte(reporte(`p${i}`, { autorDireccion: vecino(i) }), T0 + i);
      const ids = Array.from({ length: 60 }, (_, i) => `p${i + 1}`);

      const nuevo = await repo.insertarReporte(reporte("nuevo"), T0 + MIN, confirmando(...ids));

      expect(nuevo.corroboro).toEqual(ids);
      expect(nuevo.corroboradores).toEqual(ids.map((_, i) => vecino(i + 1)));
      expect((await repo.obtenerReporte("p60"))?.corroboradores).toEqual([ANA]);
      const entradas = await verificarRegistro();
      expect(entradas.slice(60).map((e) => e.tipo)).toEqual(["reporte", ...Array<string>(120).fill("corroboracion")]);
    });

    it("cada compromiso se puede comprobar con la sal de su fila", async () => {
      const previo = await repo.insertarReporte(reporte("previo", { autorDireccion: BETO }), T0);
      const nuevo = await repo.insertarReporte(reporte("nuevo"), T0 + MIN, confirmando("previo"));
      const { rows } = await esquema.consultar(
        "SELECT c.reporte_id, c.corroborador, c.sal, h.compromiso FROM corroboraciones c JOIN registro_hashes h USING (secuencia)",
      );
      expect(rows).toHaveLength(2);
      for (const f of rows as Array<{ reporte_id: string; corroborador: string; sal: Buffer; compromiso: string }>) {
        const contentHash = f.reporte_id === "nuevo" ? nuevo.contentHash : previo.contentHash;
        expect(f.compromiso).toBe(calcularCompromiso(f.sal, contenidoCorroboracion(contentHash, f.corroborador, T0 + MIN)));
      }
    });

    it("se salta el borrado y el oculto, y no repite lo ya confirmado ni a un mismo autor", async () => {
      await repo.insertarReporte(reporte("beto1", { autorDireccion: BETO }), T0);
      await repo.insertarReporte(reporte("beto2", { autorDireccion: BETO }), T0 + 1);
      await repo.insertarReporte(reporte("oculto", { autorDireccion: CARO }), T0 + 2);
      await esquema.consultar("UPDATE reportes SET oculto = true WHERE id = 'oculto'");
      await repo.agregarCorroboracion("beto1", ANA, T0 + 3);

      const nuevo = await repo.insertarReporte(reporte("nuevo"), T0 + MIN, confirmando("beto1", "beto2", "oculto", "borrado", "beto2"));

      expect(nuevo.corroboro).toEqual(["beto2"]);
      expect(nuevo.corroboradores).toEqual([BETO]);
      expect((await repo.obtenerReporte("oculto"))?.corroboradores).toEqual([]);
      expect((await verificarRegistro()).length).toBe(3 + 1 + 1 + 2);
    });

    it("la cadena sigue valida con confirmaciones guardadas una por una, antes y despues", async () => {
      const unaPorUna = async (id: string, autor: string, previos: Array<[string, string]>, t: number) => {
        await repo.insertarReporte(reporte(id, { autorDireccion: autor }), t);
        for (const [previo, autorPrevio] of previos) {
          await repo.agregarCorroboracion(previo, autor, t);
          await repo.agregarCorroboracion(id, autorPrevio, t);
        }
      };
      await unaPorUna("a1", ANA, [], T0);
      await unaPorUna("b1", BETO, [["a1", ANA]], T0 + 1);
      const junto = await repo.insertarReporte(reporte("c1", { autorDireccion: CARO }), T0 + 2, confirmando("a1", "b1"));
      await unaPorUna("d1", vecino(4), [["c1", CARO]], T0 + 3);

      expect(junto.corroboradores).toEqual([ANA, BETO]);
      expect((await repo.obtenerReporte("a1"))?.corroboradores).toEqual([BETO, CARO]);
      expect((await verificarRegistro()).length).toBe(1 + 3 + 5 + 3);
    });

    describe("publicaciones a la vez, cada una por su instancia (ADR-166)", () => {
      /** Todas revisadas y a punto de guardar antes de que entre la primera, con relojes que no coinciden. */
      const publicarALaVez = async (envios: Array<{ como: string; extra?: Record<string, unknown>; reloj?: number }>) => {
        const instancias = [repo, abrir(5)];
        const montada = (r: Repositorio, reloj: number) =>
          ({ app: crearApp({ repo: r, ahora: () => T0 + reloj, config: CONFIG_BASE, log: () => {} }) }) as Montaje;
        for (const como of new Set(envios.map((e) => e.como))) {
          await pedir(montada(repo, 0), "PUT", "/api/consentimiento", {
            como,
            cuerpo: { versionTerminos: VERSION_TERMINOS, notificaciones: false, correoNovedades: false },
          });
        }
        esperarAQueLleguen(instancias, envios.length);
        return Promise.all(
          envios.map(({ como, extra, reloj = 0 }, i) =>
            pedir(montada(instancias[i % 2] as Repositorio, reloj), "POST", "/api/reportes", {
              como,
              cuerpo: reporteValido(extra),
              ip: `10.0.0.${i}`,
            }),
          ),
        );
      };

      it.each([2, 20])("%i vecinos en la misma cuadra: todos se confirman entre si, una sola vez", async (cuantos) => {
        const envios = Array.from({ length: cuantos }, (_, i) => ({ como: `vecino${i}`, reloj: (i * 7) % 40 }));
        const respuestas = await publicarALaVez(envios);

        expect(respuestas.map((r) => r.status)).toEqual(envios.map(() => 201));
        const guardados = await repo.listarReportes({ desde: 0, limite: 500 });
        const autores = guardados.map((r) => r.autorDireccion).sort();
        for (const r of guardados) {
          expect([...r.corroboradores].sort()).toEqual(autores.filter((a) => a !== r.autorDireccion));
        }
        expect((await verificarRegistro()).length).toBe(cuantos + cuantos * (cuantos - 1));
      });

      it("los limites por cuenta cuentan todo lo que ya se guardo", async () => {
        const zonas = [0, 1, 2, 3, 4].map((i) => ({ coordenada: { lat: -12.05 - i * 0.03, lng: -77.05 } }));
        const respuestas = await publicarALaVez([
          ...zonas.map((extra, i) => ({ como: "ana", extra, reloj: 10 - i })),
          ...[0, 1, 2].map((i) => ({ como: "beto", reloj: i })),
        ]);

        const codigos = (de: number, a: number) => respuestas.slice(de, a).map((r) => r.json.codigo ?? "ok").sort();
        expect(codigos(0, 5)).toEqual(["limite_horario", "limite_horario", "ok", "ok", "ok"]);
        expect(codigos(5, 8)).toEqual(["ok", "zona_en_espera", "zona_en_espera"]);
        expect(await repo.listarReportes({ desde: 0, limite: 500 })).toHaveLength(4);
        await verificarRegistro();
      });
    });

    it("muchos a la vez desde dos instancias no se estorban ni rompen la cadena", async () => {
      const otra = abrir(5);
      await repo.insertarReporte(reporte("base", { autorDireccion: BETO }), T0);
      await Promise.all(
        Array.from({ length: 30 }, (_, i) =>
          (i % 2 ? repo : otra).insertarReporte(reporte(`n${i}`, { autorDireccion: vecino(i + 1) }), T0 + i, confirmando("base")),
        ),
      );
      expect((await repo.obtenerReporte("base"))?.corroboradores).toHaveLength(30);
      expect((await verificarRegistro()).length).toBe(1 + 30 * 3);
    });
  });

  describe("concurrencia del registro", () => {
    it("escrituras simultaneas desde una instancia no rompen la cadena", async () => {
      await repo.insertarReporte(reporte("base"), T0);
      const trabajos: Array<Promise<unknown>> = [];
      for (let i = 0; i < 25; i++) trabajos.push(repo.insertarReporte(reporte(`p${i}`, { autorDireccion: BETO }), T0 + i));
      for (let i = 0; i < 15; i++) trabajos.push(repo.agregarCorroboracion("base", `0x${i.toString(16).padStart(40, "0")}`, T0 + i));
      await Promise.all(trabajos);

      const entradas = await verificarRegistro();
      expect(entradas.length).toBe(1 + 25 + 15);
      expect(new Set(entradas.map((e) => e.secuencia)).size).toBe(entradas.length);
      expect((await repo.obtenerReporte("base"))?.corroboradores.length).toBe(15);
    });

    it("dos instancias (dos pools, como dos contenedores de Cloud Run) anexan sin bifurcar la cadena", async () => {
      const otra = abrir(5);
      const trabajos: Array<Promise<unknown>> = [];
      for (let i = 0; i < 20; i++) {
        trabajos.push(repo.insertarReporte(reporte(`a${i}`), T0 + i));
        trabajos.push(otra.insertarReporte(reporte(`b${i}`, { autorDireccion: BETO }), T0 + i));
      }
      // Mezcla borrados con altas para que compitan por el mismo candado.
      await Promise.all(trabajos);
      await Promise.all([
        repo.borrarReporte("a0", ANA, T0 + 100),
        otra.borrarReporte("b0", BETO, T0 + 100),
        repo.insertarReporte(reporte("c1"), T0 + 101),
        otra.agregarCorroboracion("a1", CARO, T0 + 102),
      ]);

      const entradas = await verificarRegistro(otra);
      expect(entradas.length).toBe(40 + 4);
      expect(await repo.cabezaRegistro()).toBe(await otra.cabezaRegistro());
    });
  });

  describe("derechos ARCO", () => {
    it("borrarReporte: solo el autor; borra fila, corroboraciones y sal; la cadena sigue verificable", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      await repo.agregarCorroboracion("r1", BETO, T0 + MIN);
      const antes = await verificarRegistro();
      expect((await esquema.consultar("SELECT 1 FROM reportes WHERE sal IS NOT NULL")).rowCount).toBe(1);

      expect(await repo.borrarReporte("r1", BETO, T0 + 2 * MIN)).toBe(false); // no es el autor
      expect(await repo.borrarReporte("fantasma", ANA, T0 + 2 * MIN)).toBe(false);
      expect(await repo.cabezaRegistro()).toBe(antes.length);

      expect(await repo.borrarReporte("r1", ANA, T0 + 3 * MIN)).toBe(true);
      expect(await repo.obtenerReporte("r1")).toBeNull();
      expect((await esquema.consultar("SELECT 1 FROM reportes")).rowCount).toBe(0);
      expect((await esquema.consultar("SELECT 1 FROM corroboraciones")).rowCount).toBe(0);
      expect(await repo.exportarDatosDeAutor(ANA)).toEqual({ reportes: [], corroboraciones: [], denuncias: [], consentimiento: null });

      // Las entradas originales siguen intactas, mas una constancia de supresion; la cadena verifica.
      const despues = await verificarRegistro();
      expect(despues.slice(0, antes.length)).toEqual(antes);
      expect(despues.at(-1)?.tipo).toBe("supresion");
      expect(despues.at(-1)?.registradoEn).toBe(T0 + 3 * MIN);
    });

    it("tras borrar, el registro no contiene nada que apunte a la persona ni al lugar", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      await repo.agregarCorroboracion("r1", BETO, T0 + MIN);
      await repo.borrarReporte("r1", ANA, T0 + 2 * MIN);

      // Ninguna tabla conserva la sal ni el contenido; solo queda la cadena de hashes.
      for (const tabla of ["reportes", "corroboraciones"]) {
        expect((await esquema.consultar(`SELECT 1 FROM ${tabla}`)).rowCount).toBe(0);
      }
      const { rows } = await esquema.consultar("SELECT * FROM registro_hashes");
      const volcado = JSON.stringify(rows).toLowerCase();
      for (const secreto of [ANA, BETO, "-12.0464", "-12046400", "77.0428", "77042800", "r1", "descripcion"]) {
        expect(volcado).not.toContain(secreto.toLowerCase());
      }
      expect(Object.keys(rows[0] ?? {}).sort()).toEqual(
        ["compromiso", "hash_anterior", "hash_entrada", "registrado_en", "secuencia", "tipo"],
      );
    });

    it("exportarDatosDeAutor devuelve sus reportes y lo que corroboro", async () => {
      await repo.insertarReporte(reporte("mio1", { creadoEn: T0 }), T0);
      await repo.insertarReporte(reporte("mio2", { creadoEn: T0 + MIN }), T0 + MIN);
      await repo.insertarReporte(reporte("ajeno", { autorDireccion: BETO }), T0 + 2 * MIN);
      await repo.agregarCorroboracion("ajeno", ANA, T0 + 3 * MIN);
      await repo.agregarCorroboracion("mio1", BETO, T0 + 4 * MIN);

      const datos = await repo.exportarDatosDeAutor(ANA);
      expect(datos.reportes.map((r) => r.id)).toEqual(["mio1", "mio2"]);
      expect(datos.reportes[0]?.corroboradores).toEqual([BETO]);
      expect(datos.corroboraciones).toEqual([{ reporteId: "ajeno", creadoEn: T0 + 3 * MIN }]);
    });

    it("borrarDatosDeAutor borra reportes y corroboraciones ajenas; la cadena sigue verificable", async () => {
      await repo.insertarReporte(reporte("ana1"), T0);
      await repo.insertarReporte(reporte("ana2"), T0 + MIN);
      await repo.insertarReporte(reporte("beto1", { autorDireccion: BETO }), T0 + 2 * MIN);
      await repo.agregarCorroboracion("beto1", ANA, T0 + 3 * MIN); // Ana corrobora a Beto
      await repo.agregarCorroboracion("beto1", CARO, T0 + 4 * MIN);
      await repo.agregarCorroboracion("ana1", BETO, T0 + 5 * MIN); // Beto corrobora a Ana
      const antes = await verificarRegistro();

      expect(await repo.borrarDatosDeAutor(ANA, T0 + 6 * MIN)).toEqual({ reportes: 2, corroboraciones: 1 });

      expect(await repo.exportarDatosDeAutor(ANA)).toEqual({ reportes: [], corroboraciones: [], denuncias: [], consentimiento: null });
      expect(await repo.obtenerReporte("ana1")).toBeNull();
      const beto = await repo.obtenerReporte("beto1");
      expect(beto?.corroboradores).toEqual([CARO]); // la de Ana desaparecio, la de Caro no
      expect((await esquema.consultar("SELECT 1 FROM corroboraciones WHERE reporte_id LIKE 'ana%'")).rowCount).toBe(0);
      expect((await esquema.consultar("SELECT 1 FROM corroboraciones WHERE corroborador = $1", [ANA])).rowCount).toBe(0);

      const despues = await verificarRegistro();
      expect(despues.slice(0, antes.length)).toEqual(antes);
      expect(despues.length).toBe(antes.length + 1); // una sola constancia de supresion por solicitud
      expect(despues.at(-1)?.tipo).toBe("supresion");

      // Repetirlo no hace nada ni agrega constancias.
      expect(await repo.borrarDatosDeAutor(ANA, T0 + 7 * MIN)).toEqual({ reportes: 0, corroboraciones: 0 });
      expect(await repo.cabezaRegistro()).toBe(despues.length);
    });
  });

  describe("cuotas", () => {
    it("permite hasta el maximo por ventana, informa cuando se libera y vuelve a permitir despues", async () => {
      const ventana = 10 * MIN;
      for (let i = 0; i < 3; i++) {
        expect(await repo.consumirCuota("rep:ana", ventana, 3, T0 + i * 1000)).toEqual({ permitido: true, reintentarEn: null });
      }
      expect(await repo.consumirCuota("rep:ana", ventana, 3, T0 + 5000)).toEqual({ permitido: false, reintentarEn: T0 + ventana });
      expect(await repo.consumirCuota("rep:ana", ventana, 3, T0 + ventana - 1)).toEqual({ permitido: false, reintentarEn: T0 + ventana });

      // Otra clave no se ve afectada.
      expect((await repo.consumirCuota("rep:beto", ventana, 3, T0 + 5000)).permitido).toBe(true);

      // Al vencer la ventana, empieza otra.
      expect(await repo.consumirCuota("rep:ana", ventana, 3, T0 + ventana)).toEqual({ permitido: true, reintentarEn: null });
    });

    it("maximo 0 siempre niega", async () => {
      expect((await repo.consumirCuota("cerrada", MIN, 0, T0)).permitido).toBe(false);
    });

    it("es atomica y global: 40 intentos simultaneos desde dos instancias dejan pasar exactamente el maximo", async () => {
      const otra = abrir(5);
      const intentos = Array.from({ length: 40 }, (_, i) =>
        (i % 2 === 0 ? repo : otra).consumirCuota("global", 10 * MIN, 7, T0),
      );
      const resultados = await Promise.all(intentos);
      expect(resultados.filter((r) => r.permitido).length).toBe(7);
      expect(resultados.filter((r) => !r.permitido).every((r) => r.reintentarEn === T0 + 10 * MIN)).toBe(true);
    });

    it("limpia las cuotas vencidas", async () => {
      await repo.consumirCuota("vieja", MIN, 5, T0);
      await repo.consumirCuota("nueva", MIN, 5, T0 + 10 * MIN); // la limpieza corre en esta llamada
      const { rows } = await esquema.consultar<{ clave: string }>("SELECT clave FROM limites_tasa ORDER BY clave");
      expect(rows.map((fila) => fila.clave)).toEqual(["nueva"]);
    });
  });

  describe("buzon del circulo (ADR-107)", () => {
    const DIA = 24 * 60 * MIN;
    const TOKEN_A = "a".repeat(64);
    const TOKEN_B = "b".repeat(64);
    const sobre = (publicadoEn: number, expiraEn: number, datos = "cifrado-1") => ({ iv: "iv-1", datos, publicadoEn, expiraEn });

    it("registrarInvitacion: true la primera vez, false si el vinculo ya existe", async () => {
      expect(await repo.registrarInvitacion("v1", T0 + DIA, T0)).toBe(true);
      expect(await repo.registrarInvitacion("v1", T0 + 2 * DIA, T0 + MIN)).toBe(false);
      expect(await repo.registrarInvitacion("v2", T0 + DIA, T0)).toBe(true);
      expect(await repo.leerSobre("v1", T0)).toEqual({ sobre: null, revocado: false });
      expect(await repo.leerSobre("desconocido", T0)).toEqual({ sobre: null, revocado: false });
    });

    it("sin invitacion no se puede escribir", async () => {
      expect(await repo.guardarSobre("v1", sobre(T0, T0 + 5 * MIN), TOKEN_A, T0)).toBe("sin_invitacion");
      expect(await repo.leerSobre("v1", T0)).toEqual({ sobre: null, revocado: false });
    });

    it("la primera escritura reclama el buzon; despues se lee, se reemplaza y se exige el mismo token", async () => {
      await repo.registrarInvitacion("v1", T0 + DIA, T0);

      expect(await repo.guardarSobre("v1", sobre(T0 + MIN, T0 + 5 * MIN), TOKEN_A, T0 + MIN)).toBe("ok");
      expect(await repo.leerSobre("v1", T0 + 2 * MIN)).toEqual({ sobre: sobre(T0 + MIN, T0 + 5 * MIN), revocado: false });

      expect(await repo.guardarSobre("v1", sobre(T0 + 3 * MIN, T0 + 9 * MIN, "cifrado-2"), TOKEN_A, T0 + 3 * MIN)).toBe("ok");
      expect(await repo.leerSobre("v1", T0 + 4 * MIN)).toEqual({ sobre: sobre(T0 + 3 * MIN, T0 + 9 * MIN, "cifrado-2"), revocado: false });

      // Un token ajeno ni escribe ni deja huella.
      expect(await repo.guardarSobre("v1", sobre(T0 + 5 * MIN, T0 + 9 * MIN, "intruso"), TOKEN_B, T0 + 5 * MIN)).toBe("token_invalido");
      expect((await repo.leerSobre("v1", T0 + 6 * MIN)).sobre?.datos).toBe("cifrado-2");
    });

    it("solo se guarda el hash del token, y una vez reclamado la invitacion vencida ya no importa", async () => {
      await repo.registrarInvitacion("v1", T0 + 10 * MIN, T0);
      await repo.guardarSobre("v1", sobre(T0, T0 + 5 * MIN), TOKEN_A, T0 + MIN);
      const { rows } = await esquema.consultar<{ token_hash: string }>("SELECT token_hash FROM buzon_circulo");
      expect(rows).toEqual([{ token_hash: TOKEN_A }]);

      // Pasado el plazo de la invitacion, quien ya reclamo el buzon sigue pudiendo escribir.
      expect(await repo.guardarSobre("v1", sobre(T0 + DIA, T0 + DIA + 5 * MIN), TOKEN_A, T0 + DIA)).toBe("ok");
    });

    it("invitacion vencida: la primera escritura llega tarde", async () => {
      await repo.registrarInvitacion("v1", T0 + 10 * MIN, T0);
      expect(await repo.guardarSobre("v1", sobre(T0 + 10 * MIN, T0 + 20 * MIN), TOKEN_A, T0 + 10 * MIN - 1)).toBe("ok");

      await repo.registrarInvitacion("v2", T0 + 10 * MIN, T0);
      expect(await repo.guardarSobre("v2", sobre(T0, T0 + 20 * MIN), TOKEN_A, T0 + 10 * MIN)).toBe("invitacion_vencida");
      expect(await repo.leerSobre("v2", T0 + 11 * MIN)).toEqual({ sobre: null, revocado: false });
      // Un buzon vencido sin reclamar sigue sin reclamar: nadie queda con el token.
      const { rows } = await esquema.consultar<{ token_hash: string | null }>("SELECT token_hash FROM buzon_circulo WHERE vinculo_id = 'v2'");
      expect(rows).toEqual([{ token_hash: null }]);
    });

    it("dos escrituras simultaneas con tokens distintos: solo una reclama el buzon", async () => {
      const otra = abrir(5);
      await repo.registrarInvitacion("v1", T0 + DIA, T0);
      const intentos = Array.from({ length: 20 }, (_, i) =>
        (i % 2 === 0 ? repo : otra).guardarSobre("v1", sobre(T0, T0 + 5 * MIN, `datos-${i}`), i % 2 === 0 ? TOKEN_A : TOKEN_B, T0 + MIN),
      );
      const resultados = await Promise.all(intentos);

      const ganador = resultados[0] === "ok" ? TOKEN_A : TOKEN_B;
      const pares = resultados.filter((_, i) => (i % 2 === 0) === (ganador === TOKEN_A));
      const ajenos = resultados.filter((_, i) => (i % 2 === 0) !== (ganador === TOKEN_A));
      expect(pares.every((r) => r === "ok")).toBe(true);
      expect(ajenos.every((r) => r === "token_invalido")).toBe(true);
      const { rows } = await esquema.consultar<{ token_hash: string }>("SELECT token_hash FROM buzon_circulo");
      expect(rows).toEqual([{ token_hash: ganador }]);
    });

    it("leerSobre ignora los sobres vencidos y su contenido se purga", async () => {
      await repo.registrarInvitacion("v1", T0 + DIA, T0);
      await repo.guardarSobre("v1", sobre(T0, T0 + 5 * MIN), TOKEN_A, T0);
      expect((await repo.leerSobre("v1", T0 + 5 * MIN - 1)).sobre).not.toBeNull();
      expect(await repo.leerSobre("v1", T0 + 5 * MIN)).toEqual({ sobre: null, revocado: false }); // vence exactamente en expiraEn

      // La limpieza periodica borra el contenido vencido (no el reclamo): se dispara con otra operacion mas tarde.
      await repo.registrarInvitacion("v2", T0 + DIA, T0 + 10 * MIN);
      const { rows } = await esquema.consultar<{ datos: string | null; token_hash: string }>(
        "SELECT datos, token_hash FROM buzon_circulo WHERE vinculo_id = 'v1'",
      );
      expect(rows).toEqual([{ datos: null, token_hash: TOKEN_A }]);
    });

    it("revocar: exige el token, borra el sobre y la revocacion persiste aunque el sobre hubiera caducado", async () => {
      await repo.registrarInvitacion("v1", T0 + DIA, T0);
      expect(await repo.revocarBuzon("v1", TOKEN_A, T0)).toBe("no_existe"); // sin reclamar no hay nada que revocar
      expect(await repo.revocarBuzon("fantasma", TOKEN_A, T0)).toBe("no_existe");

      await repo.guardarSobre("v1", sobre(T0, T0 + 5 * MIN), TOKEN_A, T0);
      expect(await repo.revocarBuzon("v1", TOKEN_B, T0 + MIN)).toBe("token_invalido");
      expect((await repo.leerSobre("v1", T0 + MIN)).sobre).not.toBeNull();

      expect(await repo.revocarBuzon("v1", TOKEN_A, T0 + 2 * MIN)).toBe("ok");
      expect(await repo.revocarBuzon("v1", TOKEN_A, T0 + 3 * MIN)).toBe("ok"); // idempotente
      expect(await repo.revocarBuzon("v1", TOKEN_B, T0 + 3 * MIN)).toBe("token_invalido");

      // Se ve "dejo de compartir" justo despues y mucho despues de lo que habria durado el sobre.
      expect(await repo.leerSobre("v1", T0 + 3 * MIN)).toEqual({ sobre: null, revocado: true });
      expect(await repo.leerSobre("v1", T0 + 3 * DIA)).toEqual({ sobre: null, revocado: true });

      // Un vinculo revocado no se reabre, ni con el mismo token ni con otro, ni re-invitando.
      expect(await repo.guardarSobre("v1", sobre(T0 + 4 * MIN, T0 + 9 * MIN), TOKEN_A, T0 + 4 * MIN)).toBe("revocado");
      expect(await repo.guardarSobre("v1", sobre(T0 + 4 * MIN, T0 + 9 * MIN), TOKEN_B, T0 + 4 * MIN)).toBe("revocado");
      expect(await repo.registrarInvitacion("v1", T0 + 5 * DIA, T0 + 5 * MIN)).toBe(false);
      const { rows } = await esquema.consultar("SELECT 1 FROM buzon_circulo WHERE vinculo_id = 'v1' AND (datos IS NOT NULL OR iv IS NOT NULL)");
      expect(rows).toEqual([]);
    });

    it("las filas se borran a los 30 dias sin actividad; la actividad reciente las mantiene", async () => {
      await repo.registrarInvitacion("inactivo", T0 + DIA, T0);
      await repo.guardarSobre("inactivo", sobre(T0, T0 + 5 * MIN), TOKEN_A, T0);
      await repo.registrarInvitacion("activo", T0 + DIA, T0);
      await repo.guardarSobre("activo", sobre(T0, T0 + 5 * MIN), TOKEN_A, T0);
      await repo.registrarInvitacion("revocado", T0 + DIA, T0);
      await repo.guardarSobre("revocado", sobre(T0, T0 + 5 * MIN), TOKEN_A, T0);
      await repo.revocarBuzon("revocado", TOKEN_A, T0 + MIN);

      const dia29 = T0 + 29 * DIA;
      await repo.guardarSobre("activo", sobre(dia29, dia29 + 5 * MIN), TOKEN_A, dia29); // actividad: reinicia los 30 dias
      const ids = async () => (await esquema.consultar<{ vinculo_id: string }>("SELECT vinculo_id FROM buzon_circulo ORDER BY 1")).rows.map((f) => f.vinculo_id);
      expect(await ids()).toEqual(["activo", "inactivo", "revocado"]);

      const dia31 = T0 + 31 * DIA; // cualquier operacion de buzon dispara la limpieza
      expect(await repo.registrarInvitacion("nuevo", dia31 + DIA, dia31)).toBe(true);
      expect(await ids()).toEqual(["activo", "nuevo"]);

      // Y un vinculo borrado por inactividad vuelve a ser invitable y deja de figurar como revocado.
      expect(await repo.leerSobre("revocado", dia31)).toEqual({ sobre: null, revocado: false });
      expect(await repo.registrarInvitacion("revocado", dia31 + DIA, dia31)).toBe(true);
    });

    it("una fila inactiva mas de 30 dias se trata como inexistente aunque la limpieza no haya pasado", async () => {
      await repo.registrarInvitacion("v1", T0 + DIA, T0);
      await repo.guardarSobre("v1", sobre(T0, T0 + 5 * MIN), TOKEN_A, T0);
      const dia31 = T0 + 31 * DIA;
      // `aparte` no ha limpiado nunca; por eso lo consulta tal cual esta la tabla.
      const aparte = abrir(2);
      expect(await aparte.leerSobre("v1", dia31)).toEqual({ sobre: null, revocado: false });
      expect(await aparte.guardarSobre("v1", sobre(dia31, dia31 + MIN), TOKEN_B, dia31)).toBe("sin_invitacion");
      expect(await aparte.revocarBuzon("v1", TOKEN_A, dia31)).toBe("no_existe");
    });

    it("rechaza un hash de token que no es SHA-256 hex", async () => {
      await repo.registrarInvitacion("v1", T0 + DIA, T0);
      await expect(repo.guardarSobre("v1", sobre(T0, T0 + MIN), "token-en-claro", T0)).rejects.toThrow(/check/i);
      expect((await repo.leerSobre("v1", T0)).sobre).toBeNull();
    });
  });

  describe("denuncias (ADR-108)", () => {
    const DANI = `0x${"d4".repeat(20)}`;
    const EVA = `0x${"e5".repeat(20)}`;
    const UMBRAL = MODERACION_API.umbralOcultar;

    const denunciar = (id: string, quien: string, r: Repositorio = repo) =>
      r.registrarDenuncia(id, quien, "spam", null, UMBRAL, T0 + MIN);

    it("oculta el reporte al tercer denunciante distinto, y no antes", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      expect((await repo.obtenerReporte("r1"))?.oculto).toBe(false);

      expect(await denunciar("r1", BETO)).toEqual({ estado: "ok", oculto: false });
      expect(await denunciar("r1", CARO)).toEqual({ estado: "ok", oculto: false });
      expect((await repo.obtenerReporte("r1"))?.oculto).toBe(false);

      expect(await denunciar("r1", DANI)).toEqual({ estado: "ok", oculto: true });
      expect((await repo.obtenerReporte("r1"))?.oculto).toBe(true);
      expect(await denunciar("r1", EVA)).toEqual({ estado: "ok", oculto: true });

      // El repositorio no filtra: la capa HTTP decide quien ve un reporte oculto (y anti-Sybil lo sigue contando).
      expect((await repo.listarReportes({ desde: 0, limite: 10 })).map((r) => [r.id, r.oculto])).toEqual([["r1", true]]);
      expect((await repo.listarReportes({ desde: 0, limite: 1 }))[0]?.oculto).toBe(true);
    });

    it("repetida, propia o de un reporte inexistente no cuenta", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      expect(await denunciar("r1", BETO)).toEqual({ estado: "ok", oculto: false });
      expect(await denunciar("r1", BETO)).toEqual({ estado: "repetida" });
      expect(await denunciar("r1", BETO)).toEqual({ estado: "repetida" });
      expect(await denunciar("r1", ANA)).toEqual({ estado: "repetida" }); // es suyo
      expect(await denunciar("fantasma", BETO)).toEqual({ estado: "no_existe" });
      expect((await repo.obtenerReporte("r1"))?.oculto).toBe(false);
      expect((await esquema.consultar("SELECT 1 FROM denuncias")).rowCount).toBe(1);
    });

    it("tres denuncias simultaneas desde dos instancias ocultan el reporte", async () => {
      const otra = abrir(5);
      for (let vuelta = 0; vuelta < 5; vuelta++) {
        const id = `s${vuelta}`;
        await repo.insertarReporte(reporte(id), T0);
        const resultados = await Promise.all([denunciar(id, BETO), denunciar(id, CARO, otra), denunciar(id, DANI)]);
        expect(resultados.filter((r) => r.estado === "ok" && r.oculto).length).toBe(1);
        expect((await repo.obtenerReporte(id))?.oculto).toBe(true);
      }
    });

    it("la base acepta exactamente los motivos del contrato y limita el detalle a 280 caracteres", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      for (const [i, motivo] of MOTIVOS_DENUNCIA.entries()) {
        const quien = `0x${i.toString(16).padStart(40, "0")}`;
        const resultado = await repo.registrarDenuncia("r1", quien, motivo, "x".repeat(MODERACION_API.detalleMax), 100, T0);
        expect(resultado.estado).toBe("ok");
      }
      await expect(repo.registrarDenuncia("r1", BETO, "inventado" as never, null, 100, T0)).rejects.toThrow(/check/i);
      await expect(
        repo.registrarDenuncia("r1", BETO, "otro", "x".repeat(MODERACION_API.detalleMax + 1), 100, T0),
      ).rejects.toThrow(/check/i);
    });

    it("las denuncias no entran en el registro encadenado", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      await denunciar("r1", BETO);
      await denunciar("r1", CARO);
      await denunciar("r1", DANI);
      expect(await repo.cabezaRegistro()).toBe(1);
      await verificarRegistro();
    });

    it("borrar el reporte borra sus denuncias", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      await denunciar("r1", BETO);
      await repo.borrarReporte("r1", ANA, T0 + 2 * MIN);
      expect((await esquema.consultar("SELECT 1 FROM denuncias")).rowCount).toBe(0);
    });
  });

  describe("consentimiento y cuenta (ADR-108)", () => {
    const consentimiento = { versionTerminos: "v1", aceptadoEn: T0, notificaciones: false, correoNovedades: false };

    it("guarda una fila por persona y la reemplaza", async () => {
      expect(await repo.obtenerConsentimiento(ANA)).toBeNull();
      await repo.guardarConsentimiento(ANA, consentimiento);
      expect(await repo.obtenerConsentimiento(ANA)).toEqual(consentimiento);

      const nuevo = { versionTerminos: "v2", aceptadoEn: T0 + MIN, notificaciones: true, correoNovedades: true };
      await repo.guardarConsentimiento(ANA, nuevo);
      expect(await repo.obtenerConsentimiento(ANA)).toEqual(nuevo);
      expect(await repo.obtenerConsentimiento(BETO)).toBeNull();
      expect((await esquema.consultar("SELECT 1 FROM consentimientos")).rowCount).toBe(1);
      expect(await repo.cabezaRegistro()).toBe(0);
    });

    it("exportar y borrar la cuenta incluyen denuncias hechas y consentimiento", async () => {
      await repo.insertarReporte(reporte("beto1", { autorDireccion: BETO }), T0);
      await repo.guardarConsentimiento(ANA, consentimiento);
      await repo.guardarConsentimiento(BETO, consentimiento);
      await repo.registrarDenuncia("beto1", ANA, "datos_personales", "sale mi puerta", 3, T0 + MIN);
      await repo.registrarDenuncia("beto1", CARO, "spam", null, 3, T0 + 2 * MIN);
      await repo.insertarReporte(reporte("beto2", { autorDireccion: BETO }), T0);
      await repo.registrarDenuncia("beto2", ANA, "spam", null, 3, T0 + 2 * MIN);

      const datos = await repo.exportarDatosDeAutor(ANA);
      // El detalle es texto de la persona: el derecho de acceso lo incluye (null si no escribio nada).
      expect(datos.denuncias).toEqual([
        { reporteId: "beto1", motivo: "datos_personales", detalle: "sale mi puerta", creadoEn: T0 + MIN },
        { reporteId: "beto2", motivo: "spam", detalle: null, creadoEn: T0 + 2 * MIN },
      ]);
      expect(datos.consentimiento).toEqual(consentimiento);

      // Sin reportes ni corroboraciones que borrar: no se agrega constancia al registro.
      const cabeza = await repo.cabezaRegistro();
      expect(await repo.borrarDatosDeAutor(ANA, T0 + 3 * MIN)).toEqual({ reportes: 0, corroboraciones: 0 });
      expect(await repo.cabezaRegistro()).toBe(cabeza);

      expect(await repo.exportarDatosDeAutor(ANA)).toEqual({ reportes: [], corroboraciones: [], denuncias: [], consentimiento: null });
      expect(await repo.obtenerConsentimiento(BETO)).toEqual(consentimiento); // lo ajeno no se toca
      const { rows } = await esquema.consultar<{ denunciante: string }>("SELECT denunciante FROM denuncias");
      expect(rows).toEqual([{ denunciante: CARO }]);
    });

    it("al borrar la cuenta, un reporte ajeno ya oculto sigue oculto", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      for (const quien of [BETO, CARO, `0x${"d4".repeat(20)}`]) {
        await repo.registrarDenuncia("r1", quien, "spam", null, 3, T0);
      }
      await repo.borrarDatosDeAutor(BETO, T0 + MIN);
      expect((await repo.obtenerReporte("r1"))?.oculto).toBe(true);
    });
  });

  describe("publicar sin texto (ADR-011)", () => {
    it("la API lo guarda vacio en Postgres y lo anota en la cadena", async () => {
      const m = { app: crearApp({ repo, ahora: () => T0, config: CONFIG_BASE, log: () => {} }) } as Montaje;
      await pedir(m, "PUT", "/api/consentimiento", {
        como: "ana",
        cuerpo: { versionTerminos: VERSION_TERMINOS, notificaciones: false, correoNovedades: false },
      });

      const r = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido({ descripcion: "" }) });
      expect(r.status).toBe(201);

      const lista = await pedir(m, "GET", "/api/reportes");
      expect(lista.json.reportes).toMatchObject([{ descripcion: "" }]);
      const entradas = await verificarRegistro();
      expect(entradas.map((e) => e.tipo)).toEqual(["reporte"]);
    });
  });

  describe("el mismo envio otra vez (ADR-157)", () => {
    const CUANTOS = 5;

    it("un id guardado se rechaza con su aviso; borrado, no queda rastro y se puede guardar otra vez", async () => {
      await repo.insertarReporte(reporte("r1"), T0);
      await expect(repo.insertarReporte(reporte("r1"), T0)).rejects.toMatchObject({ publicado: { id: "r1" } });
      expect(await repo.borrarReporte("r1", ANA, T0 + MIN)).toBe(true);

      expect((await repo.insertarReporte(reporte("r1"), T0 + MIN)).id).toBe("r1");
      expect((await verificarRegistro()).map((e) => e.tipo)).toEqual(["reporte", "supresion", "reporte"]);
    });

    it("varios a la vez y uno mas tarde: una sola fila, una sola entrada en la cadena y el mismo aviso", async () => {
      // Cada uno por su instancia, con su propia conexion.
      const instancias = Array.from({ length: CUANTOS }, () => abrir(2));
      const montada = (r: Repositorio) =>
        ({ app: crearApp({ repo: r, ahora: () => T0, config: CONFIG_BASE, log: () => {} }) }) as Montaje;
      await pedir(montada(repo), "PUT", "/api/consentimiento", {
        como: "ana",
        cuerpo: { versionTerminos: VERSION_TERMINOS, notificaciones: false, correoNovedades: false },
      });

      esperarAQueLleguen(instancias, CUANTOS);
      const publicar = (r: Repositorio) =>
        pedir(montada(r), "POST", "/api/reportes", {
          como: "ana",
          cuerpo: reporteValido(),
          cabeceras: { [CABECERA_ENVIO]: "envio-de-prueba-0001" },
        });

      const respuestas = await Promise.all(instancias.map(publicar));
      respuestas.push(await publicar(repo));

      expect(respuestas.map((r) => r.status).sort()).toEqual([...Array<number>(CUANTOS).fill(200), 201]);
      expect(new Set(respuestas.map((r) => (r.json.reporte as { id: string }).id)).size).toBe(1);
      expect(await repo.listarReportes({ desde: 0, limite: 500 })).toHaveLength(1);
      expect((await verificarRegistro()).map((e) => e.tipo)).toEqual(["reporte"]);
    });
  });

  describe("demo", () => {
    it("siembra datos sinteticos con cadena verificable y es idempotente", async () => {
      const resumen = await sembrarDemo(repo, T0);
      expect(resumen.reportes).toBe(12);
      expect(resumen.corroboraciones).toBeGreaterThan(5);

      const entradas = await verificarRegistro();
      expect(entradas.length).toBe(resumen.reportes + resumen.corroboraciones);

      const reportes = await repo.listarReportes({ desde: 0, limite: 500 });
      expect(reportes.length).toBe(12);
      for (const r of reportes) {
        expect(r.id).toMatch(/^demo-/);
        expect(r.autorDireccion).toMatch(/^0x[0-9a-f]{40}$/);
        expect(r.creadoEn).toBeLessThanOrEqual(T0);
        // Coordenadas truncadas a 4 decimales.
        expect(Math.round(r.coordenada.lat * 1e4) / 1e4).toBe(r.coordenada.lat);
        expect(Math.round(r.coordenada.lng * 1e4) / 1e4).toBe(r.coordenada.lng);
      }

      expect(await sembrarDemo(repo, T0)).toEqual({ reportes: 0, corroboraciones: 0 });
      expect(await repo.cabezaRegistro()).toBe(entradas.length);
    });
  });

  it("cerrar libera el pool", async () => {
    const aparte = crearRepositorioPostgres({ urlConexion: esquema.url, maxConexiones: 2 });
    expect(await aparte.salud()).toBe(true);
    await aparte.cerrar();
    expect(await aparte.salud()).toBe(false);
  });
});
