#!/usr/bin/env node
/**
 * Prueba de humo del backend sobre el `docker compose` real (R-12).
 *
 * Levanta lo mismo que se usa en local (db, migrar, sembrar y api), comprueba que la API
 * se mantiene en pie y hace un recorrido corto que toca Postgres de verdad: salud,
 * lectura publica, consentimiento, publicar un aviso y verlo en el listado y en el
 * registro encadenado. Al terminar baja todo y borra el volumen, tambien si falla.
 *
 * Es la prueba que habria visto el fallo de la PR 5: el contenedor `api` reiniciandose
 * porque la imagen fija NODE_ENV=production y el compose pide SESION_DEMO=1.
 *
 *   node backend/scripts/humo.mjs
 *
 * Sin dependencias: Node 22 (fetch) y Docker con Compose v2. Los valores son los de
 * relleno del compose local; no usa ningun secreto. Variables opcionales:
 *   HUMO_API       URL de la API (por defecto http://127.0.0.1:8080)
 *   HUMO_ESPERA_S  segundos maximos de espera a que la API este sana (por defecto 150)
 *   HUMO_CONSERVAR=1  no baja los contenedores al terminar (para depurar)
 *
 * Usa el nombre de proyecto "vecino-humo" para no pisar un `vecino-seguro` que ya tengas
 * levantado, pero comparte los puertos 8080 y 55432 del compose: si estan ocupados, falla.
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const API = process.env.HUMO_API ?? "http://127.0.0.1:8080";
const ESPERA_S = Number(process.env.HUMO_ESPERA_S ?? 150);
const PROYECTO = "vecino-humo";
const SESION_DEMO = "humo-ci";
const MIRAFLORES = { lat: -12.1219, lng: -77.0297 };

const compose = (args, opciones = {}) =>
  spawnSync("docker", ["compose", "-p", PROYECTO, "-f", join(RAIZ, "docker-compose.yml"), "--profile", "demo", ...args], {
    cwd: RAIZ,
    encoding: "utf8",
    stdio: opciones.silencioso ? ["ignore", "pipe", "pipe"] : "inherit",
  });

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let pasos = 0;
const paso = (texto) => console.log(`\n[${(pasos += 1)}] ${texto}`);
const ok = (texto) => console.log(`    ok  ${texto}`);

class Fallo extends Error {}
function exigir(condicion, mensaje) {
  if (!condicion) throw new Fallo(mensaje);
}

async function pedir(metodo, ruta, { cuerpo, sesion } = {}) {
  const cabeceras = {};
  if (cuerpo !== undefined) cabeceras["content-type"] = "application/json";
  if (sesion) cabeceras["x-vecino-demo"] = sesion;
  // Temporizador propio y no AbortSignal.timeout: aquel no mantiene vivo a Node. Si la conexion se cae
  // mientras el contenedor arranca y fetch queda pendiente sin nada abierto, Node salia con codigo 13
  // («unsettled top-level await») antes de llegar al finally que baja los contenedores.
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(new Error("sin respuesta en 10 s")), 10_000);
  let r;
  let texto;
  try {
    r = await fetch(`${API}${ruta}`, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal: control.signal,
    });
    texto = await r.text();
  } finally {
    clearTimeout(reloj);
  }
  let json = null;
  try {
    json = JSON.parse(texto);
  } catch {
    // Cuerpo que no es JSON: lo comprueba quien llama con `texto`.
  }
  return { status: r.status, json, texto };
}

function idContenedor(servicio) {
  const r = compose(["ps", "-a", "-q", servicio], { silencioso: true });
  return r.stdout.trim().split("\n")[0] ?? "";
}

function inspeccionar(servicio, plantilla) {
  const id = idContenedor(servicio);
  exigir(id, `no hay contenedor del servicio ${servicio}`);
  const r = spawnSync("docker", ["inspect", "-f", plantilla, id], { encoding: "utf8" });
  return r.stdout.trim();
}

async function esperarApi() {
  const limite = Date.now() + ESPERA_S * 1000;
  let ultimo = "sin respuesta";
  while (Date.now() < limite) {
    try {
      const r = await pedir("GET", "/api/salud");
      if (r.status === 200 && r.json?.ok === true && r.json?.baseDeDatos === true) return;
      ultimo = `HTTP ${r.status} ${r.texto.slice(0, 120)}`;
    } catch (e) {
      ultimo = e instanceof Error ? e.message : String(e);
    }
    // Un contenedor que ya se reinicio no se arregla esperando: se corta antes.
    const reinicios = Number(inspeccionar("api", "{{.RestartCount}}"));
    if (reinicios >= 2) throw new Fallo(`el contenedor api se reinicia sin parar (${reinicios} reinicios)`);
    await dormir(2000);
  }
  throw new Fallo(`la API no llego a estar sana en ${ESPERA_S} s (ultimo intento: ${ultimo})`);
}

/** Espera a que un contenedor de una sola vez termine: mientras corre, Docker ya informa ExitCode 0. */
async function esperarFin(servicio) {
  const limite = Date.now() + ESPERA_S * 1000;
  let estado = "";
  while (Date.now() < limite) {
    estado = inspeccionar(servicio, "{{.State.Status}}");
    if (estado === "exited") {
      const codigo = inspeccionar(servicio, "{{.State.ExitCode}}");
      exigir(codigo === "0", `${servicio} termino con codigo ${codigo}`);
      return;
    }
    await dormir(500);
  }
  throw new Fallo(`${servicio} no termino en ${ESPERA_S} s (estado: ${estado})`);
}

async function recorrido() {
  paso("Levantar db, migrar, sembrar y api (docker compose, perfil demo)");
  const subida = compose(["up", "-d", "--build"]);
  exigir(subida.status === 0, "docker compose up fallo");

  paso("Esperar a que la API este sana");
  await esperarApi();
  ok("/api/salud responde 200 con la base de datos conectada");

  paso("El contenedor api esta en pie y las migraciones y la siembra terminaron bien");
  exigir(inspeccionar("api", "{{.State.Status}}") === "running", "el contenedor api no esta en running");
  exigir(inspeccionar("api", "{{.RestartCount}}") === "0", "el contenedor api se reinicio");
  await esperarFin("migrar");
  await esperarFin("sembrar");
  ok("api running sin reinicios; migrar y sembrar terminaron con codigo 0");

  paso("Lectura publica desde Postgres");
  const lista = await pedir("GET", "/api/reportes");
  exigir(lista.status === 200 && lista.json?.ok === true, `GET /api/reportes dio ${lista.status}`);
  const antes = lista.json.reportes.length;
  exigir(antes > 0, "el listado vino vacio: la siembra de demo no dejo reportes");
  ok(`/api/reportes devuelve ${antes} reportes sembrados`);
  const registro = await pedir("GET", "/api/registro");
  exigir(registro.status === 200 && registro.json?.ok === true, `GET /api/registro dio ${registro.status}`);
  const cabezaAntes = registro.json.cabeza;
  exigir(Number.isInteger(cabezaAntes) && cabezaAntes >= 1, "el registro encadenado esta vacio");
  ok(`/api/registro tiene cabeza ${cabezaAntes}`);

  paso("Sin sesion no se publica");
  const sinSesion = await pedir("POST", "/api/reportes", { cuerpo: {} });
  exigir(sinSesion.status === 401, `POST sin sesion deberia dar 401 y dio ${sinSesion.status}`);
  ok("401 sin sesion");

  paso("Aceptar los terminos y publicar un aviso con la sesion de demo");
  const vigente = await pedir("GET", "/api/consentimiento", { sesion: SESION_DEMO });
  exigir(vigente.status === 200 && typeof vigente.json?.versionVigente === "string", "no hay version vigente de terminos");
  const acepta = await pedir("PUT", "/api/consentimiento", {
    sesion: SESION_DEMO,
    cuerpo: { versionTerminos: vigente.json.versionVigente, notificaciones: false, correoNovedades: false },
  });
  exigir(acepta.status === 200, `PUT /api/consentimiento dio ${acepta.status}: ${acepta.texto.slice(0, 200)}`);
  const publicado = await pedir("POST", "/api/reportes", {
    sesion: SESION_DEMO,
    cuerpo: {
      categoria: "infraestructura",
      descripcion: "Prueba de humo del CI: un poste caido.",
      coordenada: MIRAFLORES,
      zonaNombreManual: null,
      evidencia: null,
    },
  });
  exigir(publicado.status === 201 && publicado.json?.ok === true, `POST /api/reportes dio ${publicado.status}: ${publicado.texto.slice(0, 200)}`);
  const idNuevo = publicado.json.reporte.id;
  ok(`aviso publicado (${idNuevo})`);

  paso("El aviso aparece en el listado y el registro encadenado crece");
  const despues = await pedir("GET", "/api/reportes");
  exigir(despues.json.reportes.some((r) => r.id === idNuevo), "el aviso publicado no aparece en el listado");
  const registro2 = await pedir("GET", "/api/registro");
  exigir(registro2.json.cabeza > cabezaAntes, `el registro no crecio (${cabezaAntes} -> ${registro2.json.cabeza})`);
  ok(`listado con ${despues.json.reportes.length} reportes; registro ${cabezaAntes} -> ${registro2.json.cabeza}`);

  paso("Los datos sobreviven a un reinicio de la API");
  exigir(compose(["restart", "api"]).status === 0, "docker compose restart api fallo");
  await esperarApi();
  const trasReinicio = await pedir("GET", "/api/reportes");
  exigir(trasReinicio.json.reportes.some((r) => r.id === idNuevo), "el aviso se perdio tras reiniciar la API");
  ok("el aviso sigue ahi");
}

let codigo = 0;
try {
  await recorrido();
  console.log("\nPrueba de humo: todo en orden.");
} catch (e) {
  codigo = 1;
  console.error(`\nPrueba de humo FALLIDA: ${e instanceof Error ? e.message : String(e)}`);
  console.error("\n--- Estado y registros de los contenedores ---");
  compose(["ps", "-a"]);
  compose(["logs", "--no-color", "--tail", "80"]);
} finally {
  if (process.env.HUMO_CONSERVAR === "1") {
    console.log(`\nHUMO_CONSERVAR=1: los contenedores siguen arriba (docker compose -p ${PROYECTO} down -v para bajarlos).`);
  } else {
    console.log("\nBajando todo y borrando el volumen de la prueba…");
    compose(["down", "-v", "--remove-orphans"]);
  }
}
process.exit(codigo);
