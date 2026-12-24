import { randomBytes } from "node:crypto";
import { truncarCoordenada, zonaIdDe } from "../../../src/lib/geo";
import { calcularContentHash } from "../../../src/lib/hash";
import { seudonimoDeDireccion } from "../../../src/lib/identidad";
import type { Coordenada, IdCategoria } from "../../../src/lib/tipos";
import { nombreDeZona } from "../../../src/lib/zonas";
import type { Repositorio } from "../puertos";

/**
 * Datos de demostracion para staging local (docker compose) y pruebas manuales.
 *
 * Todo es inventado: los hechos, las descripciones y las direcciones pseudonimas (aleatorias en cada
 * llamada, no derivadas de ninguna cuenta real). Las coordenadas son puntos de referencia de distritos de
 * Lima, ya redondeados a ~110 m. Nunca se siembra contra una base con datos reales: `cli-sembrar.ts` se
 * niega si la base ya tiene registro.
 *
 * Los ids son fijos (`demo-01`...): sembrar dos veces no duplica nada, solo completa lo que falte.
 */

interface Semilla {
  id: string;
  categoria: IdCategoria;
  descripcion: string;
  coordenada: Coordenada;
  /** Hace cuantos minutos ocurrio, respecto de `ahora`. */
  minutosAtras: number;
  /** Indice (0-7) del vecino de demo que lo reporta. */
  autor: number;
  /** Indices de vecinos de demo que lo corroboran, y a los cuantos minutos de publicado. */
  corroboran?: Array<{ vecino: number; minutosDespues: number }>;
  evidenciaBytes?: number;
}

const SEMILLAS: readonly Semilla[] = [
  {
    id: "demo-01",
    categoria: "actividad_sospechosa",
    descripcion: "Dos personas probando las manijas de los autos estacionados frente al parque (dato de demostracion).",
    coordenada: { lat: -12.1211, lng: -77.0297 },
    minutosAtras: 3 * 24 * 60,
    autor: 0,
    corroboran: [
      { vecino: 1, minutosDespues: 6 },
      { vecino: 2, minutosDespues: 14 },
    ],
  },
  {
    id: "demo-02",
    categoria: "infraestructura",
    descripcion: "Poste de alumbrado apagado en la cuadra 4; la esquina queda a oscuras (dato de demostracion).",
    coordenada: { lat: -12.0464, lng: -77.0428 },
    minutosAtras: 2 * 24 * 60 + 300,
    autor: 3,
    corroboran: [{ vecino: 4, minutosDespues: 90 }],
    evidenciaBytes: 184_320,
  },
  {
    id: "demo-03",
    categoria: "actividad_sospechosa",
    descripcion: "Moto sin placa dando vueltas cerca del paradero hace rato (dato de demostracion).",
    coordenada: { lat: -11.975, lng: -76.995 },
    minutosAtras: 2 * 24 * 60,
    autor: 5,
  },
  {
    id: "demo-04",
    categoria: "infraestructura",
    descripcion: "Buzon de desague desbordado en la pista, olor fuerte y agua en la vereda (dato de demostracion).",
    coordenada: { lat: -12.026, lng: -76.918 },
    minutosAtras: 30 * 60,
    autor: 6,
    corroboran: [
      { vecino: 7, minutosDespues: 25 },
      { vecino: 0, minutosDespues: 70 },
      { vecino: 1, minutosDespues: 130 },
    ],
  },
  {
    id: "demo-05",
    categoria: "actividad_sospechosa",
    descripcion: "Intento de robo de celular en la salida del colegio; el serenazgo ya paso (dato de demostracion).",
    coordenada: { lat: -12.009, lng: -77.085 },
    minutosAtras: 26 * 60,
    autor: 2,
    corroboran: [{ vecino: 3, minutosDespues: 18 }],
  },
  {
    id: "demo-06",
    categoria: "infraestructura",
    descripcion: "Semaforo en rojo permanente en el cruce; los autos pasan igual (dato de demostracion).",
    coordenada: { lat: -12.067, lng: -77.015 },
    minutosAtras: 20 * 60,
    autor: 4,
  },
  {
    id: "demo-07",
    categoria: "sismo_sentido",
    descripcion: "Moderado: se movieron las lamparas y se escucho crujir el techo (dato de demostracion).",
    coordenada: { lat: -12.0464, lng: -77.0428 },
    minutosAtras: 11 * 60,
    autor: 1,
    corroboran: [
      { vecino: 5, minutosDespues: 2 },
      { vecino: 6, minutosDespues: 3 },
      { vecino: 7, minutosDespues: 5 },
    ],
  },
  {
    id: "demo-08",
    categoria: "sismo_sentido",
    descripcion: "Leve: lo senti sentado, se movio la mesa un momento (dato de demostracion).",
    coordenada: { lat: -12.0631, lng: -77.1089 },
    minutosAtras: 11 * 60 - 2,
    autor: 7,
  },
  {
    id: "demo-09",
    categoria: "actividad_sospechosa",
    descripcion: "Grupo desconocido tomando licor en la loza deportiva despues de medianoche (dato de demostracion).",
    coordenada: { lat: -11.949, lng: -77.062 },
    minutosAtras: 7 * 60,
    autor: 0,
    corroboran: [{ vecino: 2, minutosDespues: 40 }],
  },
  {
    id: "demo-10",
    categoria: "infraestructura",
    descripcion: "Hueco grande en la pista frente al mercado, ya se malogro una llanta (dato de demostracion).",
    coordenada: { lat: -12.1, lng: -77.0 },
    minutosAtras: 4 * 60,
    autor: 3,
    evidenciaBytes: 96_512,
  },
  {
    id: "demo-11",
    categoria: "actividad_sospechosa",
    descripcion: "Persona forzando una cochera en la madrugada; llamen al serenazgo (dato de demostracion).",
    coordenada: { lat: -12.074, lng: -77.063 },
    minutosAtras: 95,
    autor: 5,
    corroboran: [
      { vecino: 4, minutosDespues: 8 },
      { vecino: 6, minutosDespues: 12 },
    ],
  },
  {
    id: "demo-12",
    categoria: "infraestructura",
    descripcion: "Cable colgando de un poste en el pasaje; los ninos juegan debajo (dato de demostracion).",
    coordenada: { lat: -12.0795, lng: -76.9443 },
    minutosAtras: 25,
    autor: 7,
  },
];

const MINUTO = 60_000;

/** Direccion pseudonima aleatoria con el formato de `derivarIdentidadDeCuenta`: 0x + 40 hex. */
function direccionAleatoria(): string {
  return `0x${randomBytes(20).toString("hex")}`;
}

export interface ResumenDemo {
  reportes: number;
  corroboraciones: number;
}

/**
 * Inserta los reportes y corroboraciones de demostracion con `ahora` como referencia. Los instantes
 * de cada hecho quedan en el pasado y en orden cronologico, asi el registro se ve como uno real.
 */
export async function sembrarDemo(repo: Repositorio, ahora: number): Promise<ResumenDemo> {
  const vecinos = Array.from({ length: 8 }, () => {
    const direccion = direccionAleatoria();
    return { direccion, seudonimo: seudonimoDeDireccion(direccion) };
  });

  // El registro es una cadena: los hechos se anexan en orden cronologico.
  const hechos: Array<{ en: number; ejecutar: () => Promise<void> }> = [];
  const resumen: ResumenDemo = { reportes: 0, corroboraciones: 0 };

  for (const semilla of SEMILLAS) {
    if (await repo.obtenerReporte(semilla.id)) continue;

    const autor = vecinos[semilla.autor];
    if (!autor) throw new Error(`Semilla ${semilla.id}: autor ${semilla.autor} fuera de rango`);
    const creadoEn = ahora - semilla.minutosAtras * MINUTO;
    const coordenada = truncarCoordenada(semilla.coordenada);

    hechos.push({
      en: creadoEn,
      ejecutar: async () => {
        const contentHash = await calcularContentHash({
          cid: null,
          coordenada,
          categoria: semilla.categoria,
          creadoEnSegundos: Math.floor(creadoEn / 1000),
          autor: autor.direccion,
        });
        await repo.insertarReporte(
          {
            id: semilla.id,
            categoria: semilla.categoria,
            descripcion: semilla.descripcion,
            coordenada,
            zonaId: zonaIdDe(coordenada),
            zonaNombre: nombreDeZona(coordenada),
            creadoEn,
            autorDireccion: autor.direccion,
            autorSeudonimo: autor.seudonimo,
            contentHash,
            evidenciaCid: semilla.evidenciaBytes ? `bafydemo${semilla.id.replace("-", "")}` : null,
            evidenciaBytes: semilla.evidenciaBytes ?? null,
          },
          creadoEn,
        );
        resumen.reportes += 1;
      },
    });

    for (const corroboracion of semilla.corroboran ?? []) {
      const vecino = vecinos[corroboracion.vecino];
      if (!vecino) throw new Error(`Semilla ${semilla.id}: vecino ${corroboracion.vecino} fuera de rango`);
      const cuando = Math.min(creadoEn + corroboracion.minutosDespues * MINUTO, ahora);
      hechos.push({
        en: cuando,
        ejecutar: async () => {
          const resultado = await repo.agregarCorroboracion(semilla.id, vecino.direccion, cuando);
          if (resultado?.insertada) resumen.corroboraciones += 1;
        },
      });
    }
  }

  // sort es estable: a igual instante se conserva el orden de la lista (reporte antes que sus corroboraciones).
  hechos.sort((a, b) => a.en - b.en);
  for (const hecho of hechos) await hecho.ejecutar();
  return resumen;
}
