import { describe, expect, it } from "vitest";
import {
  CORREGIDOS,
  EXCLUIDOS,
  INCLUIDOS,
  NO_ATIENDE_URGENCIAS,
  PUNTOS_REVISADOS,
} from "../../scripts/correcciones-hospitales.mjs";
import { TELEFONOS } from "../../scripts/telefonos-hospitales.mjs";
import {
  anexoDe,
  avisosDeFicha,
  descripcionParaVecino,
  formatearDistancia,
  HOSPITALES,
  hospitalesCercanos,
  numeroMarcable,
  textoHorario,
  urlComoLlegar,
  type Establecimiento,
} from "./hospitales";

const base = {
  clasificacion: "Hospital",
  institucion: null,
  categoria: null,
  distrito: null,
  direccion: null,
  telefono: null,
  horario: null,
  horario24h: null,
  fuentes: ["osm"],
} satisfies Partial<Establecimiento>;

const lista: Establecimiento[] = [
  { ...base, id: "lejos", nombre: "Lejos", lat: -12.2, lon: -76.9 },
  { ...base, id: "cerca", nombre: "Cerca", lat: -12.047, lon: -77.043 },
  { ...base, id: "medio", nombre: "Medio", lat: -12.07, lon: -77.05 },
];

describe("hospitalesCercanos", () => {
  it("ordena por distancia y respeta el limite", () => {
    const r = hospitalesCercanos({ lat: -12.0464, lng: -77.0428 }, lista, 2);
    expect(r.map((x) => x.establecimiento.id)).toEqual(["cerca", "medio"]);
    expect(r[0]!.distanciaM).toBeLessThan(r[1]!.distanciaM);
  });

  it("con n = 0 no devuelve nada", () => {
    expect(hospitalesCercanos({ lat: -12.05, lng: -77.04 }, lista, 0)).toEqual([]);
  });
});

describe("formatearDistancia", () => {
  it("usa metros por debajo de 1 km y kilometros despues", () => {
    expect(formatearDistancia(4)).toBe("10 m");
    expect(formatearDistancia(847)).toBe("850 m");
    expect(formatearDistancia(2431)).toBe("2.4 km");
  });
});

describe("numeroMarcable", () => {
  it("convierte los formatos del registro y no inventa numeros", () => {
    expect(numeroMarcable("2074700")).toBe("+5112074700");
    expect(numeroMarcable("01-2171818")).toBe("+51" + "12171818");
    expect(numeroMarcable("998714931")).toBe("+51998714931");
    expect(numeroMarcable("+51 1 5748989")).toBe("+5115748989");
    expect(numeroMarcable("4731100 / 3247768 / 3234538")).toBe("+5114731100");
    expect(numeroMarcable("12345")).toBeNull();
    expect(numeroMarcable("")).toBeNull();
    expect(numeroMarcable(null)).toBeNull();
  });

  it.each([
    ["(51) 6196100", "+5116196100"],
    ["(51) 330-0066", "+5113300066"],
    ["1-3242983", "+5113242983"],
    ["1-527-1686", "+5115271686"],
    ["7435835 Anexo 3094", "+5117435835"],
    ["743 9889 anexo 3760", "+5117439889"],
    ["016196000 anexo 2142", "+5116196000"],
  ])("reconoce el formato inequivoco %s", (telefono, esperado) => {
    expect(numeroMarcable(telefono)).toBe(esperado);
  });

  it.each([
    "051",
    "01-",
    "ACTUALIZAR",
    "01-52271664",
    "+511 01 2831689",
    "051-2016500",
    "01-6196000 - 3149",
    "51 6196100",
    "anexo 3094",
  ])("deja sin boton lo dudoso: %s", (telefono) => {
    expect(numeroMarcable(telefono)).toBeNull();
  });

  it("en los datos solo quedan sin boton los telefonos que no se pueden leer con seguridad", () => {
    const sinBoton = HOSPITALES.establecimientos
      .filter((h) => h.telefono && !numeroMarcable(h.telefono))
      .map((h) => h.telefono)
      .sort();
    // El «+511 01 2831689» era de María Huarhua, quitada el 24/12 hasta confirmar su emergencia.
    expect(sinBoton).toEqual(["01-", "01-52271664", "01-6196000 - 3149", "051"].sort());
  });

  it("«ACTUALIZAR» no aparece como teléfono y Ventanilla sigue sin botón de llamar", () => {
    const textos = HOSPITALES.establecimientos.flatMap((h) => [h.telefono, h.horario, h.direccion]);
    expect(textos.filter((t) => /actualizar/i.test(t ?? ""))).toEqual([]);
    const ventanilla = HOSPITALES.establecimientos.find((h) => h.id === "renipress-00007126")!;
    expect(numeroMarcable(ventanilla.telefono)).toBeNull();
  });
});

describe("anexoDe", () => {
  it("devuelve el anexo del numero que se marca, y null si no hay", () => {
    expect(anexoDe("7435835 Anexo 3094")).toBe("3094");
    expect(anexoDe("016196000 anexo 2142")).toBe("2142");
    expect(anexoDe("2074700")).toBeNull();
    expect(anexoDe("4731100 / 3247768 anexo 12")).toBeNull();
    expect(anexoDe(null)).toBeNull();
  });
});

describe("textoHorario", () => {
  it("no promete mas que el registro", () => {
    const categoria = "I-4";
    expect(textoHorario({ categoria, horario: "24 HORAS", horario24h: true })).toMatch(
      /24 horas.*registro/,
    );
    expect(textoHorario({ categoria, horario: "8:00 - 20:00", horario24h: false })).toContain(
      "8:00 - 20:00",
    );
    expect(textoHorario({ categoria: null, horario: null, horario24h: null })).toMatch(
      /llama antes/i,
    );
  });

  it.each(["II-1", "II-2", "II-E", "III-1", "III-2", "III-E"])(
    "categoría %s sin 24 horas claras: por confirmar, sin mostrar el horario ni afirmar 24 horas",
    (categoria) => {
      for (const e of [
        { categoria, horario: "8:00 - 18:00", horario24h: false },
        { categoria, horario: null, horario24h: null },
      ]) {
        expect(textoHorario(e)).toBe("Horario por confirmar");
      }
      expect(textoHorario({ categoria, horario: "24 HORAS", horario24h: true })).toMatch(/24 horas/);
    },
  );

  it("las siete fichas con un horario que no es de 24 horas dicen «Horario por confirmar»", () => {
    const porConfirmar = HOSPITALES.establecimientos
      .filter((e) => textoHorario(e).startsWith("Horario por confirmar"))
      .map((e) => e.id.replace("renipress-", ""));
    expect(porConfirmar).toEqual(
      expect.arrayContaining([
        "00009251", "00005945", "00008786", "00010743", "00008266", "00027320", "00008398",
      ]),
    );
    // «00:00 - 23:59» y «0:00 - 24:00» son 24 horas, aunque el registro no lo diga con esas palabras.
    for (const id of ["00012975", "00028777", "00005938", "00006238"]) {
      const ficha = HOSPITALES.establecimientos.find((e) => e.id === `renipress-${id}`);
      expect(textoHorario(ficha!), id).toBe("Atiende las 24 horas (según el registro)");
    }
  });
});

describe("avisosDeFicha", () => {
  const conTelefono = { categoria: "I-4", telefono: "2074700" };

  it("dice una sola vez lo que falta confirmar", () => {
    expect(avisosDeFicha({ ...conTelefono, horario: "24 HORAS", horario24h: true })).toEqual({
      horario: "Atiende las 24 horas (según el registro)",
      porConfirmar: null,
    });
    expect(
      avisosDeFicha({ ...conTelefono, telefono: null, horario: "24 HORAS", horario24h: true }),
    ).toEqual({
      horario: "Atiende las 24 horas (según el registro)",
      porConfirmar: "Teléfono por confirmar.",
    });
    const parcial = { categoria: "II-1", horario: "8:00 - 18:00", horario24h: false };
    expect(avisosDeFicha({ ...parcial, telefono: "2074700" })).toEqual({
      horario: null,
      porConfirmar: "Horario por confirmar.",
    });
    expect(avisosDeFicha({ ...parcial, telefono: "ACTUALIZAR" })).toEqual({
      horario: null,
      porConfirmar: "Horario y teléfono por confirmar.",
    });
  });

  it("sin número que marcar no pide llamar antes de ir", () => {
    const sinHorario = { categoria: null, horario: null, horario24h: null };
    expect(avisosDeFicha({ ...sinHorario, telefono: "2074700" }).horario).toMatch(/llama antes/);
    for (const e of HOSPITALES.establecimientos.filter((h) => !numeroMarcable(h.telefono))) {
      const { horario, porConfirmar } = avisosDeFicha(e);
      expect(horario ?? "", e.nombre).not.toMatch(/llama antes/i);
      expect(porConfirmar, e.nombre).toMatch(/teléfono por confirmar/i);
    }
  });
});

describe("urlComoLlegar", () => {
  it("lleva solo el destino", () => {
    expect(urlComoLlegar({ lat: -12.05, lon: -77.1 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=-12.05,-77.1",
    );
  });
});

describe("hospitales.json", () => {
  const { establecimientos: todos, fuentes } = HOSPITALES;

  it("tiene fuentes con fecha y licencia a la vista", () => {
    expect(fuentes.map((f) => f.id)).toEqual(["renipress", "osm"]);
    for (const f of fuentes) {
      expect(f.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(f.url).toMatch(/^https:\/\//);
      expect(f.licencia.length).toBeGreaterThan(0);
    }
  });

  it("cubre Lima y Callao con ids unicos y coordenadas dentro de la zona", () => {
    expect(todos.length).toBeGreaterThan(100);
    expect(new Set(todos.map((h) => h.id)).size).toBe(todos.length);
    for (const h of todos) {
      expect(h.lat).toBeGreaterThan(-12.55);
      expect(h.lat).toBeLessThan(-11.7);
      expect(h.lon).toBeGreaterThan(-77.25);
      expect(h.lon).toBeLessThan(-76.6);
      expect(h.fuentes.length).toBeGreaterThan(0);
      expect(h.nombre.trim()).not.toBe("");
    }
  });

  it("no guarda nombres de personas ni campos fuera del contrato", () => {
    const permitidos = new Set([
      "id",
      "nombre",
      "clasificacion",
      "institucion",
      "categoria",
      "distrito",
      "direccion",
      "telefono",
      "horario",
      "horario24h",
      "lat",
      "lon",
      "fuentes",
    ]);
    for (const h of todos) {
      for (const clave of Object.keys(h)) expect(permitidos.has(clave)).toBe(true);
    }
  });

  it("los puntos movidos a su entrada (24/12) están en los datos, sin fichas de más ni repetidas", () => {
    expect(todos).toHaveLength(211);
    expect(new Set(todos.map((h) => h.id)).size).toBe(211);
    expect(Object.keys(PUNTOS_REVISADOS).sort()).toEqual(["renipress-00006206", "renipress-00006218"]);
    for (const [id, punto] of Object.entries(PUNTOS_REVISADOS)) {
      expect(todos.find((h) => h.id === id)).toMatchObject(punto);
    }
    // Dos de Mayo y Carrión siguen siendo una sola ficha, unida a la de OpenStreetMap.
    for (const [patron, id] of [
      [/dos de mayo/i, "renipress-00006206"],
      // Hay un centro materno y una clínica con «Carrión» en el nombre: son otros establecimientos.
      [/hospital.*carri[oó]n/i, "renipress-00006218"],
    ] as const) {
      const fichas = todos.filter((h) => patron.test(h.nombre));
      expect(fichas.map((h) => h.id)).toEqual([id]);
      expect(fichas[0]!.fuentes).toEqual(["renipress", "osm"]);
    }
    // Ningún dato dice que el punto sea la puerta de emergencia.
    expect(JSON.stringify(todos)).not.toMatch(/puerta|ingreso de emergencia/i);
  });

  it("desde el centro de Lima siempre hay hospitales a menos de 5 km", () => {
    const r = hospitalesCercanos({ lat: -12.0464, lng: -77.0428 });
    expect(r).toHaveLength(5);
    expect(r[0]!.distanciaM).toBeLessThan(5000);
  });
});

describe("descripcionParaVecino", () => {
  const sinDatos = { nombre: "X", clasificacion: "", institucion: null, distrito: null };

  it("dice «Clínica privada · distrito» y «Hospital de EsSalud · distrito», sin siglas", () => {
    expect(
      descripcionParaVecino({
        nombre: "Auna Clínica Delgado",
        clasificacion: "Hospitales o Clinicas de Atencion General",
        institucion: "Privado",
        distrito: "Miraflores",
      }),
    ).toBe("Clínica privada · Miraflores");
    expect(
      descripcionParaVecino({
        nombre: "Hospital Rebagliati",
        clasificacion: "Hospitales o Clinicas de Atencion Especializada",
        institucion: "EsSalud",
        distrito: "Jesús María",
      }),
    ).toBe("Hospital de EsSalud · Jesús María");
    expect(
      descripcionParaVecino({
        nombre: "Ais Hospital Santa Rosa",
        clasificacion: "Hospitales o Clinicas de Atencion General",
        institucion: "MINSA",
        distrito: "Pueblo Libre",
      }),
    ).toBe("Hospital del MINSA · Pueblo Libre");
  });

  it("no deja pasar la clasificación oficial ni el nivel (II-E, III-1) en ningún establecimiento", () => {
    for (const e of HOSPITALES.establecimientos) {
      const texto = descripcionParaVecino(e);
      expect(texto, e.id).not.toMatch(
        /Atencion|Atención|\b(I|II|III)-[0-9E]\b|Centros de|Institutos de/,
      );
      expect(texto.length, e.id).toBeGreaterThan(3);
    }
  });

  it("toda institución conocida de los datos aparece en la descripción", () => {
    const conInstitucion = HOSPITALES.establecimientos.filter(
      (e) => e.institucion && e.institucion !== "Otro",
    );
    expect(conInstitucion.length).toBeGreaterThan(100);
    const calladas = conInstitucion.filter(
      (e) => descripcionParaVecino(e) === descripcionParaVecino({ ...e, institucion: null }),
    );
    expect(calladas.map((e) => `${e.nombre}: ${e.institucion}`)).toEqual([]);
    const militar = HOSPITALES.establecimientos.find((e) => /luis arias/i.test(e.nombre))!;
    expect(descripcionParaVecino(militar)).toBe("Hospital del Ejército · Jesús María");
  });

  it("ningún establecimiento de los datos queda como «Establecimiento de salud» a secas", () => {
    const genericos = HOSPITALES.establecimientos.filter((e) =>
      descripcionParaVecino(e).startsWith("Establecimiento de salud"),
    );
    expect(genericos.map((e) => `${e.nombre} (${e.clasificacion})`)).toEqual([]);
  });

  it("EsSalud con «Institutos de Salud Especializados» es «Hospital de EsSalud»", () => {
    const fichas = HOSPITALES.establecimientos.filter(
      (e) => e.institucion === "EsSalud" && /^institutos/i.test(e.clasificacion),
    );
    expect(fichas.length).toBeGreaterThanOrEqual(3);
    for (const e of fichas) {
      expect(descripcionParaVecino(e), e.nombre).toBe(`Hospital de EsSalud · ${e.distrito}`);
    }
    const ninez = HOSPITALES.establecimientos.find((e) => e.id === "renipress-00006216")!;
    expect(descripcionParaVecino(ninez)).not.toMatch(/hospital/i);
  });

  it("una clínica que el registro clasifica como instituto se llama clínica", () => {
    const inca = HOSPITALES.establecimientos.find((e) => /clínica del inca/i.test(e.nombre))!;
    expect(descripcionParaVecino(inca)).toMatch(/^Clínica/);
  });

  it("sin institución ni distrito igual dice qué es", () => {
    expect(descripcionParaVecino(sinDatos)).toBe("Establecimiento de salud");
  });
});

describe("correcciones revisadas a mano", () => {
  const { establecimientos: todos } = HOSPITALES;

  it("no vuelven las fichas que no atienden urgencias o sin punto confirmado", () => {
    expect(todos.filter((h) => h.id in EXCLUIDOS).map((h) => h.id)).toEqual([]);
    const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    expect(
      todos.filter((h) => NO_ATIENDE_URGENCIAS.test(sinTildes(h.nombre))).map((h) => h.nombre),
    ).toEqual([]);
  });

  it("los datos corregidos son los del archivo", () => {
    for (const [id, campos] of Object.entries(CORREGIDOS)) {
      expect(todos.find((h) => h.id === id), id).toMatchObject(campos);
    }
  });

  it.each([
    ["Daniel A. Carrión", "+5116147474"],
    ["Edgardo Rebagliati", "+5112654901"],
    ["Guillermo Almenara", "+5115136830"],
    ["Alberto Sabogal", "+5114297744"],
    ["Sergio E. Bernales", "+5115580186"],
    ["Arzobispo Loayza", null],
    ["Hospital Nacional Cayetano Heredia", "+5117544990"],
    ["Hipólito Unanue", null],
    ["Instituto Nacional de Enfermedades Neoplásicas", "+5112016500"],
    ["Instituto Nacional de Salud del Niño", "+5113300066"],
  ])("%s tiene telefono para llamar, distrito y horario", (nombre, numero) => {
    const fichas = todos.filter((h) => h.nombre.includes(nombre));
    expect(fichas.length, nombre).toBeGreaterThan(0);
    const [ficha] = fichas;
    const marcable = numeroMarcable(ficha!.telefono);
    expect(marcable).toMatch(/^\+51/);
    if (numero) expect(marcable).toBe(numero);
    expect(ficha!.distrito).toBeTruthy();
    // Almenara queda sin horario a propósito: el del registro no es el de su emergencia.
    if (nombre === "Guillermo Almenara") expect(ficha!.horario).toBeNull();
    else expect(ficha!.horario).toBeTruthy();
  });

  it.each([
    // Corregidos
    ["00008720", "+5112654901"],
    ["00009251", "+5115136830"],
    ["00007633", "+5117544990"],
    ["00006208", "+5117433338"],
    // Sin el anexo
    ["00027565", "+5115374552"],
    // Se quedan como estaban
    ["00008265", "+5114297744"],
    ["00006219", "+5113197830"],
    // Sin teléfono hasta confirmarlo
    ...[
      "00006206", "00006214", "00005948", "00005617", "00008489", "00008502", "00010533",
      "00008317", "00008564", "00009188", "00008353", "00010434", "00010751", "00013591",
      "00014718", "00010098", "00006217", "00008266", "00008146",
    ].map((codigo): [string, null] => [codigo, null]),
  ])("teléfono revisado con fuentes oficiales: %s -> %s", (codigo, esperado) => {
    const ficha = todos.find((h) => h.id === `renipress-${codigo}`)!;
    expect(numeroMarcable(ficha.telefono)).toBe(esperado);
    expect(anexoDe(ficha.telefono)).toBeNull();
    if (esperado === null) expect(ficha.telefono).toBeNull();
  });

  it("cada teléfono revisado dice su motivo, su fuente y su fecha", () => {
    expect(Object.keys(TELEFONOS)).toHaveLength(24);
    for (const [id, { motivo, fuente, fecha }] of Object.entries(TELEFONOS)) {
      expect(motivo.length, id).toBeGreaterThan(20);
      expect(fuente.length, id).toBeGreaterThan(10);
      expect(fecha, id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  // Dónde estaban 20 fichas quitadas el 24/12 (solo OpenStreetMap, sin emergencia confirmada).
  const QUITADAS_SIN_EMERGENCIA: readonly (readonly [string, number, number])[] = [
    ["osm-way-437642241", -12.164236, -76.969694],
    ["osm-node-1943486021", -12.06981, -77.079366],
    ["osm-node-5569642261", -12.148284, -76.94954],
    ["osm-way-450128393", -12.078054, -77.03671],
    ["osm-way-439895202", -12.020043, -77.102756],
    ["osm-way-399741679", -11.885541, -77.125793],
    ["osm-way-405698392", -11.828574, -77.119943],
    ["osm-way-1525966280", -12.163486, -76.96919],
    ["osm-node-2703608474", -12.029843, -77.089643],
    ["osm-way-428111371", -12.063255, -77.133631],
    ["osm-way-554971747", -11.975169, -77.002316],
    ["osm-way-185197319", -12.144468, -77.005495],
    ["osm-way-391969601", -12.147997, -76.983953],
    ["osm-node-5082616122", -12.060909, -77.029457],
    ["osm-way-391908588", -12.036912, -77.034891],
    ["osm-way-439055671", -11.970734, -77.077803],
    ["osm-way-1569285459", -12.034073, -77.024289],
    ["osm-node-5008524121", -12.087713, -77.0547],
    ["osm-node-6571247132", -11.958567, -76.990319],
    ["osm-way-169309866", -12.008531, -77.00396],
  ];

  it("las 20 fichas sin emergencia confirmada están excluidas por id, con motivo, fuente y fecha", () => {
    expect(QUITADAS_SIN_EMERGENCIA).toHaveLength(20);
    const ids = new Set(todos.map((h) => h.id));
    for (const [id] of QUITADAS_SIN_EMERGENCIA) {
      expect(ids.has(id), id).toBe(false);
      const motivo = EXCLUIDOS[id] ?? "";
      expect(motivo, id).toMatch(/sin emergencia confirmada/i);
      expect(motivo, id).toMatch(/https:\/\/\S+ \(2026-12-24\)\.$/);
      // Ninguna fuente dice que no atiendan emergencias: el motivo tampoco.
      expect(motivo, id).not.toMatch(/no atiende/i);
    }
  });

  it("donde estaban las fichas quitadas, el más cercano de la lista queda a menos de 2 km", () => {
    for (const [id, lat, lng] of QUITADAS_SIN_EMERGENCIA) {
      const [primero] = hospitalesCercanos({ lat, lng }, todos, 1);
      expect(primero!.distanciaM, id).toBeLessThan(2000);
    }
  });

  // Agregados el 28/12, con un punto dentro de cada centro según RENIPRESS u OpenStreetMap.
  it.each([
    ["00008146", "Centro de Atención Primaria Hna. María Donrose", "Centro de salud de EsSalud · Ventanilla", null, -11.886524, -77.124394],
    ["00008438", "Policlínico Juan José Rodríguez Lazo", "Policlínico de EsSalud · Chorrillos", "+5114671453", -12.178341, -77.004513],
    ["00016353", "Clínica Monteluz", "Clínica privada · Puente Piedra", "+5115502947", -11.843333, -77.10187],
    ["00012666", "Clínica Providencia", "Clínica privada · San Miguel", "+5116606000", -12.075037, -77.091435],
    ["00008351", "Clínica San Bernardo", "Clínica privada · Pueblo Libre", "+5114600437", -12.085126, -77.062421],
  ])("%s: %s sale una vez, con su distrito, su punto y su teléfono", (codigo, nombre, descripcion, telefono, lat, lon) => {
    const id = `renipress-${codigo}`;
    expect(todos.filter((h) => h.nombre === nombre).map((h) => h.id)).toEqual([id]);
    const ficha = todos.find((h) => h.id === id)!;
    expect(ficha).toMatchObject({ lat, lon, horario24h: true });
    expect(descripcionParaVecino(ficha)).toBe(descripcion);
    expect(numeroMarcable(ficha.telefono)).toBe(telefono);
    expect(hospitalesCercanos({ lat, lng: lon }, todos, 1)[0]!.establecimiento.id).toBe(id);
    // Ninguna otra ficha a menos de 50 m: no es el mismo lugar con otro código.
    expect(hospitalesCercanos({ lat, lng: lon }, todos, 2)[1]!.distanciaM).toBeGreaterThan(50);
  });

  it("la sede La Molina de San Felipe no se muestra, y el script dice por qué", () => {
    expect(todos.map((h) => h.id)).not.toContain("renipress-00034355");
    expect(todos.filter((h) => /san felipe/i.test(h.nombre) && h.distrito === "La Molina")).toEqual([]);
    expect(EXCLUIDOS["renipress-00034355"]).toMatch(/ambulatoria/);
  });

  it("cada centro sin camas incluido a mano está en la lista y dice su prueba y su fecha", () => {
    for (const [id, prueba] of Object.entries(INCLUIDOS)) {
      expect(todos.map((h) => h.id)).toContain(id);
      expect(prueba, id).toMatch(/https:\/\/\S+ \(\d{4}-\d{2}-\d{2}\)\.$/);
    }
  });

  it("las dos Clínica Limatambo se distinguen por la sede", () => {
    expect(
      todos.filter((h) => /limatambo/i.test(h.nombre)).map((h) => [h.id, h.nombre]),
    ).toEqual([
      ["renipress-00009437", "Clínica Limatambo"],
      ["renipress-00009090", "Clínica Limatambo San Juan de Lurigancho"],
    ]);
  });

  it("el Centro Médico Naval sale una sola vez", () => {
    expect(todos.filter((h) => /m[eé]dico naval/i.test(h.nombre)).map((h) => h.id)).toEqual([
      "renipress-00008266",
    ]);
  });

  it("el Hospital Augusto B. Leguia sale una sola vez, con los datos de RENIPRESS", () => {
    const leguia = todos.filter((h) => /augusto b\. legu/i.test(h.nombre));
    expect(leguia).toHaveLength(1);
    expect(leguia[0]).toMatchObject({ id: "renipress-00016094", fuentes: ["renipress", "osm"] });
  });
});
