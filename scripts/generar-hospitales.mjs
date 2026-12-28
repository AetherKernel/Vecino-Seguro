#!/usr/bin/env node
/**
 * Genera src/data/hospitales.json: establecimientos que pueden atender una urgencia en
 * Lima y Callao, para mostrar los mas cercanos sin llamar a ningun servicio desde la app.
 *
 * Fuentes (ADR-113), en este orden:
 *   1. RENIPRESS (SUSALUD) en datosabiertos.gob.pe: el conjunto "Registro Nacional de
 *      Entidades Prestadoras de Servicios de Salud - RENIPRESS" (licencia ODC-By), un CSV por
 *      mes. Se usan los establecimientos con estado ACTIVO, con internamiento o categoria
 *      I-4 o superior, y los de `INCLUIDOS` (sin camas, con urgencias revisadas una por una).
 *      Si no traen coordenadas, el punto lo pone OpenStreetMap cuando el nombre
 *      coincide (`ubicarConOsm`); si no, no entran. NO se copia nada que no se muestre.
 *   2. OpenStreetMap (Overpass): amenity=hospital, healthcare=hospital y amenity=clinic con
 *      emergency=yes. Datos de ODbL: (c) colaboradores de OpenStreetMap.
 *
 * Uso (los dos archivos se descargan a mano antes, a una carpeta fuera del repo):
 *   node scripts/generar-hospitales.mjs --renipress RENIPRESS_30-11-2026.csv --osm osm.json \
 *        --fecha-renipress 2026-11-30 --fecha-osm 2026-12-20
 *
 * `--fecha-renipress` es la fecha del archivo mensual (va en su nombre) y `--fecha-osm` la
 * marca `timestamp_osm_base` de la respuesta de Overpass.
 *
 * Las fichas que no atienden urgencias y los puntos mal cargados se corrigen en
 * `correcciones-hospitales.mjs`. `--salida <ruta>` (opcional) escribe en otro archivo.
 *
 * Formato del CSV (desde 2026): separador `;`, UTF-8 con BOM, columnas en mayusculas. NORTE
 * es la LATITUD y ESTE la LONGITUD (verificado contra Lima y Callao el 2026-12-21: 7058 de
 * 7058 filas con coordenadas caen en la caja de Lima con ese orden y ninguna al reves). El
 * archivo anterior (IPRESS.csv, 2017) los traia cruzados; no usar ese.
 * Sin dependencias. Escribe un JSON ordenado y estable, para que el diff sea revisable.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { corregirHospitales, INCLUIDOS, ubicarConOsm } from "./correcciones-hospitales.mjs";
import { restaurarTildes } from "./tildes-hospitales.mjs";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function argumento(nombre) {
  const i = process.argv.indexOf(`--${nombre}`);
  const valor = i >= 0 ? process.argv[i + 1] : undefined;
  if (!valor) {
    console.error(`Falta --${nombre}. Ver la cabecera de scripts/generar-hospitales.mjs`);
    process.exit(1);
  }
  return valor;
}

/** Lector CSV minimo: comillas dobles, separador y saltos de linea dentro de comillas. */
function leerCsv(texto, separador = ",") {
  const filas = [];
  let fila = [];
  let campo = "";
  let entrecomillado = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (entrecomillado) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') entrecomillado = false;
      else campo += c;
    } else if (c === '"') entrecomillado = true;
    else if (c === separador) {
      fila.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else campo += c;
  }
  if (campo !== "" || fila.length > 0) {
    fila.push(campo);
    filas.push(fila);
  }
  return filas;
}

const sinTildes = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const limpiar = (s) => (s ?? "").replace(/\s+/g, " ").trim();
/** "Callao Callao Callao" -> "Callao": el registro repite el distrito al final de la direccion. */
const sinRepetidas = (s) => s.replace(/\b(\S+)(?:\s+\1\b)+/gi, "$1");
const numero = (s) => {
  const n = Number.parseFloat(String(s ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

function titulo(s) {
  const minusculas = new Set(["de", "del", "la", "las", "los", "y", "e", "o", "u", "en", "el"]);
  return limpiar(s)
    .toLowerCase()
    .split(" ")
    .map((p, i) => {
      if (/^[ivx]+$/.test(p)) return p.toUpperCase();
      return i > 0 && minusculas.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1);
    })
    .join(" ");
}

const PALABRAS_GENERICAS = new Set([
  "hospital", "clinica", "centro", "salud", "medico", "nacional", "policlinico", "instituto",
  "complejo", "asistencial", "de", "del", "la", "las", "los", "san", "santa", "essalud", "minsa",
  "sanidad", "red", "cap", "posta", "puesto", "especializado", "general", "sede", "ubab",
]);

const fichas = (nombre) =>
  new Set(
    sinTildes(nombre)
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, " ")
      .split(" ")
      .filter((t) => t.length > 3 && !PALABRAS_GENERICAS.has(t)),
  );

const TIENE_TIPO = /hospital|clinica|centro|policlinico|instituto|complejo|posta|puesto/i;
const conTipo = (nombre, clasificacion) =>
  /^hospitales/i.test(sinTildes(clasificacion)) && !TIENE_TIPO.test(sinTildes(nombre))
    ? `Hospital ${nombre}`
    : nombre;

function distanciaM(a, b) {
  const rad = (g) => (g * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Caja de Lima Metropolitana y Callao: descarta coordenadas mal cargadas.
const dentroDeLima = (lat, lon) => lat > -12.55 && lat < -11.7 && lon > -77.25 && lon < -76.6;

const es24Horas = (h) =>
  /24\s*(h|hr|hrs|horas)|todos los dias.*24|\b0?0[:.]00\s*(?:h|hrs?|horas)?\s*-\s*(?:24[:.]00|23[:.]59)|24\/7|^24(?:[:.]00)?(?:\s*(?:h|hrs?|horas))?\.?$/i.test(
    sinTildes(h ?? ""),
  );

const INSTITUCIONES = {
  MINSA: "MINSA",
  ESSALUD: "EsSalud",
  PRIVADO: "Privado",
  "GOBIERNO REGIONAL": "Gobierno Regional",
  "SANIDAD DE LA POLICIA NACIONAL DEL PERU": "Sanidad PNP",
  "SANIDAD DEL EJERCITO DEL PERU": "Sanidad del Ejército",
  "SANIDAD DE LA MARINA DE GUERRA DEL PERU": "Sanidad de la Marina",
  "SANIDAD DE LA FUERZA AEREA DEL PERU": "Sanidad de la FAP",
};

// --- RENIPRESS ---------------------------------------------------------------

function leerRenipress(ruta) {
  // UTF-8 con BOM y separador `;`.
  const filas = leerCsv(readFileSync(ruta, "utf8").replace(/^\uFEFF/, ""), ";");
  const cabecera = filas[0];
  const col = (nombre) => {
    const i = cabecera.findIndex((c) => sinTildes(c).toLowerCase() === sinTildes(nombre).toLowerCase());
    if (i < 0) throw new Error(`RENIPRESS: no esta la columna ${nombre}`);
    return i;
  };
  const c = {
    institucion: col("INSTITUCION"),
    codigo: col("COD_IPRESS"),
    nombre: col("NOMBRE"),
    clasificacion: col("CLASIFICACION"),
    tipo: col("TIPO_ESTABLECIMIENTO"),
    departamento: col("DEPARTAMENTO"),
    provincia: col("PROVINCIA"),
    distrito: col("DISTRITO"),
    direccion: col("DIRECCION"),
    categoria: col("CATEGORIA"),
    telefono: col("TELEFONO"),
    horario: col("HORARIO"),
    estado: col("ESTADO"),
    // NORTE es la latitud y ESTE la longitud (ver la cabecera de este archivo).
    lat: col("NORTE"),
    lon: col("ESTE"),
  };
  const salida = [];
  for (const f of filas.slice(1)) {
    if (f.length < cabecera.length) continue;
    if (!["LIMA", "CALLAO"].includes(limpiar(f[c.departamento]))) continue;
    if (!["LIMA", "CALLAO"].includes(limpiar(f[c.provincia]))) continue;
    if (limpiar(f[c.estado]) !== "ACTIVO") continue;
    const categoria = limpiar(f[c.categoria]);
    const conInternamiento = limpiar(f[c.tipo]) === "ESTABLECIMIENTO DE SALUD CON INTERNAMIENTO";
    const incluido = `renipress-${limpiar(f[c.codigo])}` in INCLUIDOS;
    if (!incluido && !conInternamiento && !/^(I-4|II-|III-)/.test(categoria)) continue;
    // Los establecimientos especializados (II-E, III-E: cirugia plastica, oncologia...) solo
    // entran si dicen que atienden las 24 horas: no son una opcion general de urgencias.
    if (/^(II|III)-E$/.test(categoria) && !es24Horas(limpiar(f[c.horario]))) continue;
    const lat = numero(f[c.lat]);
    const lon = numero(f[c.lon]);
    const conPunto = lat !== null && lon !== null && dentroDeLima(lat, lon);
    salida.push({
      id: `renipress-${limpiar(f[c.codigo])}`,
      nombre: conTipo(titulo(f[c.nombre]), f[c.clasificacion]),
      clasificacion: titulo(f[c.clasificacion]),
      institucion: INSTITUCIONES[limpiar(f[c.institucion])] ?? titulo(f[c.institucion]),
      categoria: categoria === "Sin Categoría" || categoria === "0" ? null : categoria,
      distrito: titulo(f[c.distrito]),
      direccion: sinRepetidas(titulo(f[c.direccion])),
      telefono: limpiar(f[c.telefono]) || null,
      horario: limpiar(f[c.horario]) || null,
      lat: conPunto ? Math.round(lat * 1e6) / 1e6 : null,
      lon: conPunto ? Math.round(lon * 1e6) / 1e6 : null,
      fuentes: ["renipress"],
    });
  }
  return salida;
}

// --- OpenStreetMap -----------------------------------------------------------

function leerOsm(ruta) {
  const datos = JSON.parse(readFileSync(ruta, "utf8"));
  const salida = [];
  for (const e of datos.elements) {
    const t = e.tags ?? {};
    if (!t.name || t.emergency === "no") continue;
    // Sin `emergency=yes`, el nombre tiene que decir que es un establecimiento de salud.
    if (t.emergency !== "yes" && !/hospital|clinica|policlinico|instituto|complejo|essalud/i.test(sinTildes(t.name))) continue;
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    if (typeof lat !== "number" || typeof lon !== "number" || !dentroDeLima(lat, lon)) continue;
    const horario = limpiar(t.opening_hours);
    salida.push({
      id: `osm-${e.type}-${e.id}`,
      nombre: limpiar(t.name) === limpiar(t.name).toUpperCase() ? titulo(t.name) : limpiar(t.name),
      clasificacion: t.amenity === "clinic" ? "Clinica" : "Hospital",
      institucion: null,
      categoria: null,
      distrito: null,
      direccion: limpiar([t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" ")) || null,
      telefono: limpiar(t.phone ?? t["contact:phone"]) || null,
      horario: horario === "24/7" || /^Mo-Su 00:00-24:00$/.test(horario) ? "24 horas" : horario || null,
      lat: Math.round(lat * 1e6) / 1e6,
      lon: Math.round(lon * 1e6) / 1e6,
      fuentes: ["osm"],
    });
  }
  return salida;
}

// --- Union -------------------------------------------------------------------

function combinar(renipress, osm) {
  const resultado = renipress.map((r) => ({ ...r }));
  for (const o of osm) {
    const nombreO = fichas(o.nombre);
    const igual = resultado.find((r) => {
      const d = distanciaM(r, o);
      if (d <= 60) return true;
      if (d > 300) return false;
      for (const t of fichas(r.nombre)) if (nombreO.has(t)) return true;
      return false;
    });
    if (!igual) {
      resultado.push(o);
      continue;
    }
    igual.fuentes = [...new Set([...igual.fuentes, "osm"])];
    igual.telefono ??= o.telefono;
    igual.horario ??= o.horario;
  }
  return resultado;
}

const osm = corregirHospitales(leerOsm(resolve(argumento("osm"))));
const renipress = ubicarConOsm(
  corregirHospitales(leerRenipress(resolve(argumento("renipress")))),
  osm,
);
const lista = corregirHospitales(combinar(renipress, osm))
  .map((h) => ({
    ...h,
    // El registro viene sin tildes: se restauran antes de guardar (lo que lee el vecino).
    nombre: restaurarTildes(h.nombre),
    clasificacion: restaurarTildes(h.clasificacion),
    distrito: restaurarTildes(h.distrito),
    direccion: restaurarTildes(h.direccion),
    horario24h: h.horario ? es24Horas(h.horario) : null,
  }))
  .sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || a.id.localeCompare(b.id));

const salida = {
  generado: new Date().toISOString().slice(0, 10),
  aviso:
    "Estar en esta lista no garantiza que el establecimiento atienda urgencias a esa hora: en una emergencia se llama al 106 (SAMU).",
  fuentes: [
    {
      id: "renipress",
      nombre: "RENIPRESS (SUSALUD)",
      url: "https://www.datosabiertos.gob.pe/dataset/registro-nacional-de-entidades-prestadoras-de-servicios-de-salud-renipress",
      fecha: argumento("fecha-renipress"),
      licencia: "Open Data Commons Attribution License (ODC-By)",
    },
    {
      id: "osm",
      nombre: "OpenStreetMap (colaboradores de OpenStreetMap)",
      url: "https://www.openstreetmap.org/copyright",
      fecha: argumento("fecha-osm"),
      licencia: "ODbL 1.0",
    },
  ],
  establecimientos: lista,
};

const rutaSalida = process.argv.includes("--salida")
  ? resolve(argumento("salida"))
  : resolve(raiz, "src/data/hospitales.json");
writeFileSync(rutaSalida, `${JSON.stringify(salida, null, 2)}\n`);
console.log(
  `hospitales.json: ${lista.length} (RENIPRESS ${renipress.length}, OSM ${osm.length}, ` +
    `en ambas ${lista.filter((h) => h.fuentes.length > 1).length})`,
);
