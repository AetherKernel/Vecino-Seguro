import { describe, expect, it } from "vitest";
import {
  cifrarSobre,
  contextoDePosicion,
  descifrarSobre,
  generarClave,
  generarVinculoId,
} from "./circulo-cifrado";
import {
  DURACIONES_COMPARTIR,
  codificarInvitacion,
  decodificarInvitacion,
  duracionPorId,
  enlaceDeInvitacion,
  esInvitacionValida,
  esPosicionCompartida,
  leerInvitacion,
  marcarInservible,
  comparteConOtroDeEseNombre,
  nombresRepetidos,
  permisosTrasAceptar,
  plazoDeInvitacion,
  restanteLegible,
  vigenciaDe,
  type InvitacionCirculo,
  type OtorgamientoCirculo,
  type PosicionCompartida,
} from "./circulo-vinculos";
import { pendientesDePrimerEnvio, textoAceptado, textoCodigoInservible } from "./circulo-compartir";
import { aBase64url } from "./codificacion";

const AHORA = 1_754_500_000_000;

const invitacion = (over: Partial<InvitacionCirculo> = {}): InvitacionCirculo => ({
  v: 2,
  id: "AbCdEfGhIjKlMnOp",
  k: "MTIzNDU2Nzg5MDEyMzQ1Ng",
  alias: "vecina-4410",
  expiraEn: AHORA + 3_600_000,
  ...over,
});

describe("invitacion — codificar y decodificar", () => {
  it("hace el viaje de ida y vuelta", () => {
    const token = codificarInvitacion(invitacion());
    expect(decodificarInvitacion(token, AHORA)).toEqual(invitacion());
  });

  it("acepta el enlace completo, no solo el token", () => {
    const enlace = enlaceDeInvitacion("https://vecino-seguro.vercel.app", invitacion());
    expect(enlace).toContain("/circulo#v=");
    expect(decodificarInvitacion(enlace, AHORA)).toEqual(invitacion());
  });

  it("sobrevive alias con caracteres no ASCII", () => {
    const conTilde = invitacion({ alias: "María José ñ" });
    expect(decodificarInvitacion(codificarInvitacion(conTilde), AHORA)).toEqual(conTilde);
  });

  it("rechaza basura: texto suelto, JSON ajeno, token corrupto", () => {
    expect(decodificarInvitacion("", AHORA)).toBeNull();
    expect(decodificarInvitacion("hola que tal", AHORA)).toBeNull();
    expect(decodificarInvitacion("eyJvdHJhIjoiY29zYSJ9", AHORA)).toBeNull();
    expect(decodificarInvitacion(codificarInvitacion(invitacion()).slice(4), AHORA)).toBeNull();
  });

  it("rechaza una invitacion con version desconocida o id corto", () => {
    const v1 = { ...invitacion(), v: 1 } as unknown as InvitacionCirculo;
    expect(decodificarInvitacion(codificarInvitacion(v1), AHORA)).toBeNull();
    const corto = invitacion({ id: "abc" });
    expect(decodificarInvitacion(codificarInvitacion(corto), AHORA)).toBeNull();
  });

  it("rechaza una clave que no mide 16 bytes: con ella no saldría ninguna posición", () => {
    const deLargo = (n: number) => aBase64url(new Uint8Array(n).fill(7));
    for (const k of ["", "A", deLargo(8), deLargo(15), deLargo(17), deLargo(24), deLargo(32), "no-es=base64"]) {
      const token = codificarInvitacion(invitacion({ k }));
      expect(leerInvitacion(token, AHORA), k).toEqual({ estado: "invalida" });
      expect(leerInvitacion(`https://vecinoseguro.tech/circulo#v=${token}`, AHORA)).toEqual({
        estado: "invalida",
      });
    }
    const buena = codificarInvitacion(invitacion({ k: deLargo(16) }));
    expect(leerInvitacion(buena, AHORA).estado).toBe("vigente");
  });

  it("la clave que genera la app siempre se acepta", async () => {
    const token = codificarInvitacion(invitacion({ k: await generarClave() }));
    expect(leerInvitacion(token, AHORA).estado).toBe("vigente");
  });

  it("rechaza textos absurdamente largos sin intentar parsearlos", () => {
    expect(decodificarInvitacion("A".repeat(5000), AHORA)).toBeNull();
  });
});

describe("caducidad de la invitacion (ADR-107)", () => {
  const DIA = 24 * 3_600_000;

  it("una invitacion nueva dura como maximo 24 h", () => {
    const plazo = plazoDeInvitacion(AHORA) - AHORA;
    expect(plazo).toBeLessThanOrEqual(DIA);
    expect(plazo).toBeGreaterThan(DIA - 3_600_000);
  });

  it("esInvitacionValida la rechaza desde el momento en que vence", () => {
    const i = invitacion({ expiraEn: AHORA + 1000 });
    expect(esInvitacionValida(i, AHORA + 999)).toBe(true);
    expect(esInvitacionValida(i, AHORA + 1000)).toBe(false);
  });

  it("distingue la vencida de la que no es una invitacion", () => {
    const token = codificarInvitacion(invitacion({ expiraEn: AHORA - 1 }));
    expect(leerInvitacion(token, AHORA)).toEqual({ estado: "vencida" });
    expect(leerInvitacion("hola", AHORA)).toEqual({ estado: "invalida" });
    expect(decodificarInvitacion(token, AHORA)).toBeNull();
  });

  it("rechaza una sin plazo o con un plazo de mas de 24 h", () => {
    const sinPlazo: Record<string, unknown> = { ...invitacion() };
    delete sinPlazo.expiraEn;
    expect(esInvitacionValida(sinPlazo, AHORA)).toBe(false);
    expect(esInvitacionValida(invitacion({ expiraEn: AHORA + 2 * DIA }), AHORA)).toBe(false);
  });
});

describe("duraciones y vigencia — la decision es de quien comparte", () => {
  it("ofrece 15 min, 1 h, 8 h e indefinida", () => {
    expect(DURACIONES_COMPARTIR.map((d) => d.id)).toEqual(["15m", "1h", "8h", "indefinida"]);
    expect(duracionPorId("indefinida")?.ms).toBeNull();
    expect(duracionPorId("no-existe")).toBeNull();
  });

  it("un otorgamiento con plazo expira solo", () => {
    const conPlazo = { expiraEn: AHORA + 60_000, revocadoEn: null };
    expect(vigenciaDe(conPlazo, AHORA)).toBe("activo");
    expect(vigenciaDe(conPlazo, AHORA + 60_000)).toBe("expirado");
  });

  it("el indefinido no expira nunca por si solo", () => {
    const indefinido = { expiraEn: null, revocadoEn: null };
    expect(vigenciaDe(indefinido, AHORA + 365 * 24 * 3_600_000)).toBe("activo");
  });

  it("la revocacion gana incluso al plazo vigente", () => {
    const revocado = { expiraEn: AHORA + 3_600_000, revocadoEn: AHORA };
    expect(vigenciaDe(revocado, AHORA + 1)).toBe("revocado");
  });

  it("describe el tiempo restante en lenguaje de persona", () => {
    expect(restanteLegible(null, AHORA)).toBe("hasta que lo detengas");
    expect(restanteLegible(AHORA + 43 * 60_000, AHORA)).toBe("43 min");
    expect(restanteLegible(AHORA + 7 * 3_600_000, AHORA)).toBe("7 h");
    expect(restanteLegible(AHORA - 1, AHORA)).toBe("expirado");
  });
});

describe("cifrado de extremo a extremo", () => {
  const posicion = (over: Partial<PosicionCompartida> = {}): PosicionCompartida => ({
    coordenada: { lat: -12.0464, lng: -77.0428 },
    precisionM: 15,
    timestamp: AHORA,
    alias: "vecino-9037",
    expiraEn: AHORA + 3_600_000,
    ...over,
  });

  it("cifra y descifra la posicion con la clave del vinculo", async () => {
    const clave = await generarClave();
    const sobre = await cifrarSobre(clave, posicion());
    const abierta = await descifrarSobre<PosicionCompartida>(clave, sobre);
    expect(abierta).toEqual(posicion());
  });

  it("con otra clave el sobre no se abre: devuelve null, no basura", async () => {
    const claveA = await generarClave();
    const claveB = await generarClave();
    const sobre = await cifrarSobre(claveA, posicion());
    expect(await descifrarSobre(claveB, sobre)).toBeNull();
  });

  it("un sobre de posicion solo abre con el vinculo con el que se cifro (R-10)", async () => {
    const clave = await generarClave();
    const vinculoA = generarVinculoId();
    const vinculoB = generarVinculoId();
    const sobre = await cifrarSobre(clave, posicion(), contextoDePosicion(vinculoA));

    const abierta = await descifrarSobre<PosicionCompartida>(clave, sobre, contextoDePosicion(vinculoA));
    expect(abierta?.alias).toBe(posicion().alias);
    // Mismo sobre y misma clave, pero otro vinculo: se descarta.
    expect(await descifrarSobre(clave, sobre, contextoDePosicion(vinculoB))).toBeNull();
    // Y sin contexto tampoco abre: no se puede quitar el atado.
    expect(await descifrarSobre(clave, sobre)).toBeNull();
  });

  it("un sobre cifrado sin contexto no abre cuando se exige uno", async () => {
    const clave = await generarClave();
    const sobre = await cifrarSobre(clave, posicion());
    expect(await descifrarSobre(clave, sobre, contextoDePosicion(generarVinculoId()))).toBeNull();
  });

  it("un sobre manipulado se descarta: GCM autentica ademas de cifrar", async () => {
    const clave = await generarClave();
    const sobre = await cifrarSobre(clave, posicion());
    const manipulado = { ...sobre, datos: `${sobre.datos.slice(0, -4)}AAAA` };
    expect(await descifrarSobre(clave, manipulado)).toBeNull();
  });

  it("cada sobre lleva IV nuevo: el mismo contenido nunca produce el mismo cifrado", async () => {
    const clave = await generarClave();
    const a = await cifrarSobre(clave, posicion());
    const b = await cifrarSobre(clave, posicion());
    expect(a.iv).not.toBe(b.iv);
    expect(a.datos).not.toBe(b.datos);
  });

  it("los ids de vinculo salen distintos y en formato base64url", async () => {
    const ids = new Set([generarVinculoId(), generarVinculoId(), generarVinculoId()]);
    expect(ids.size).toBe(3);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{16,32}$/);
  });
});

describe("esPosicionCompartida — el sobre descifrado sigue siendo dato ajeno", () => {
  it("acepta una posicion bien formada", () => {
    expect(
      esPosicionCompartida({
        coordenada: { lat: -12, lng: -77 },
        precisionM: null,
        timestamp: AHORA,
        alias: "vecina-1",
        expiraEn: null,
      }),
    ).toBe(true);
  });

  it("rechaza coordenadas fuera de rango o campos faltantes", () => {
    expect(
      esPosicionCompartida({
        coordenada: { lat: 91, lng: 0 },
        timestamp: AHORA,
        alias: "x",
      }),
    ).toBe(false);
    expect(esPosicionCompartida({ coordenada: { lat: -12, lng: -77 } })).toBe(false);
    expect(esPosicionCompartida(null)).toBe(false);
    expect(esPosicionCompartida("texto")).toBe(false);
  });
});

describe("un código que ya no sirve (V2-140)", () => {
  const permiso = (vinculoId: string, aliasObservador: string): OtorgamientoCirculo => ({
    vinculoId,
    clave: "clave",
    aliasObservador,
    otorgadoEn: 100,
    expiraEn: null,
    revocadoEn: null,
  });
  const ids = (lista: readonly OtorgamientoCirculo[]) => lista.map((o) => o.vinculoId);

  it("el rechazo se anota en el permiso con el que se envió, no en uno aceptado después", () => {
    const lista = [permiso("a", "Ana")];
    expect(marcarInservible(lista, { vinculoId: "a", otorgadoEn: 100 }, "revocado")[0]?.inservible).toBe("revocado");
    expect(marcarInservible(lista, { vinculoId: "a", otorgadoEn: 99 }, "revocado")[0]?.inservible).toBeUndefined();
  });

  it("al aceptar otro sale el viejo de la misma persona solo si ya se sabe que no sirve", () => {
    const vencido = { ...permiso("viejo", "Ana"), inservible: "invitacion_vencida" as const };
    const bueno = permiso("bueno", "Ana");
    const deOtra = { ...permiso("rosa", "Rosa"), inservible: "revocado" as const };
    const sinVinculo = permiso("anterior", "Ana");
    const lista = [vencido, bueno, deOtra, sinVinculo];

    const tras = permisosTrasAceptar(lista, permiso("nuevo", "Ana"), new Set(["anterior"])) ?? [];
    expect(ids(tras)).toEqual(["nuevo", "bueno", "rosa"]);
    // Un código con el mismo alias no quita uno que funciona: el alias lo puede copiar cualquiera.
    expect(ids(permisosTrasAceptar([bueno], permiso("falso", "Ana"), new Set()) ?? [])).toEqual(["falso", "bueno"]);
  });

  it("volver a aceptar el mismo código lo reemplaza y vuelve a intentarlo", () => {
    const muerto = { ...permiso("a", "Ana"), inservible: "token_invalido" as const };
    const tras = permisosTrasAceptar([muerto], permiso("a", "Ana"), new Set()) ?? [];
    expect(tras).toEqual([permiso("a", "Ana")]);
    expect(pendientesDePrimerEnvio(tras, new Set(), true, 200)).toHaveLength(1);
    expect(pendientesDePrimerEnvio([muerto], new Set(), true, 200)).toEqual([]);
  });

  it.each(["invitacion_vencida", "token_invalido", "revocado"] as const)(
    "con %s dice qué pasó y qué hacer, sin culpar a la conexión",
    (motivo) => {
      const texto = textoCodigoInservible(motivo, "Ana");
      expect(texto).toContain("Ana");
      expect(texto).toContain("Si ya te mandó otro, ábrelo y acéptalo; si no, pídeselo.");
      expect(texto).not.toMatch(/conexión|señal|intentar/);
    },
  );
});

describe("aceptar un código con una id que ya existe (V2-146)", () => {
  const permiso = (over: Partial<OtorgamientoCirculo> = {}): OtorgamientoCirculo => ({
    vinculoId: "a",
    clave: "clave",
    aliasObservador: "Ana",
    otorgadoEn: 100,
    expiraEn: null,
    revocadoEn: null,
    ...over,
  });
  const ninguno = new Set<string>();

  it("se compara la clave antes de reemplazar: con otra no entra y el que sirve sigue igual", () => {
    const lista = [permiso()];
    expect(permisosTrasAceptar(lista, permiso({ clave: "otra", otorgadoEn: 200 }), ninguno)).toBeNull();
    expect(lista).toEqual([permiso()]);
    // Acabado el plazo que se eligió, la clave guardada sigue siendo la del vínculo.
    expect(permisosTrasAceptar([permiso({ expiraEn: 150 })], permiso({ clave: "otra" }), ninguno)).toBeNull();
  });

  it("con la misma clave renueva el plazo", () => {
    const renovado = permiso({ otorgadoEn: 200, expiraEn: 900 });
    expect(permisosTrasAceptar([permiso()], renovado, ninguno)).toEqual([renovado]);
  });

  it("si el guardado ya se sabe que no sirve, no hay nada que proteger y se reemplaza", () => {
    const otro = permiso({ clave: "otra", otorgadoEn: 200 });
    const muerto = permiso({ inservible: "invitacion_vencida" });
    expect(permisosTrasAceptar([muerto], otro, ninguno)).toEqual([otro]);
    expect(permisosTrasAceptar([permiso()], otro, new Set(["a"]))).toEqual([otro]);
  });
});

describe("dos renglones con el mismo nombre (V2-147)", () => {
  const permiso = (vinculoId: string, over: Partial<OtorgamientoCirculo> = {}): OtorgamientoCirculo => ({
    vinculoId,
    clave: "clave",
    aliasObservador: "Ana",
    otorgadoEn: AHORA,
    expiraEn: null,
    revocadoEn: null,
    ...over,
  });

  it("antes de aceptar avisa solo si ya comparte, y funciona, con otro del mismo nombre", () => {
    const codigo = { id: "nuevo", alias: "Ana" };
    expect(comparteConOtroDeEseNombre([permiso("a")], codigo, AHORA)).toBe(true);
    expect(comparteConOtroDeEseNombre([permiso("nuevo")], codigo, AHORA)).toBe(false);
    expect(comparteConOtroDeEseNombre([permiso("a", { inservible: "revocado" })], codigo, AHORA)).toBe(false);
    expect(comparteConOtroDeEseNombre([permiso("a", { revocadoEn: AHORA })], codigo, AHORA)).toBe(false);
    expect(comparteConOtroDeEseNombre([permiso("a", { aliasObservador: "Rosa" })], codigo, AHORA)).toBe(false);
  });

  it("marca los nombres repetidos y dice cuándo se aceptó cada uno", () => {
    const lista = [permiso("a"), permiso("b"), permiso("c", { aliasObservador: "Rosa" })];
    expect([...nombresRepetidos(lista)]).toEqual(["Ana"]);
    expect(textoAceptado(AHORA, AHORA)).toMatch(/^hoy a las \d{2}:\d{2}$/);
    expect(textoAceptado(AHORA - 3 * 86_400_000, AHORA)).toMatch(/^el .+ a las \d{2}:\d{2}$/);
  });
});
