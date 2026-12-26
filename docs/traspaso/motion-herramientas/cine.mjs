// Navegador de prueba con movimiento encendido: el Windows de esta PC lo tiene apagado y el panel de la app lo hereda.
// Abre Edge sin ventana con un perfil propio, emula el teléfono y `prefers-reduced-motion`, toca, arrastra y graba cuadros.
import { spawn } from "node:child_process";
import os from "node:os";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { setTimeout as espera } from "node:timers/promises";
import { createRequire } from "node:module";
const raiz = process.env.REPO; // carpeta del repositorio, con node_modules
const sharp = createRequire(raiz + "/package.json")("sharp");
const SC = import.meta.dirname; // aquí quedan las fotos y las tiras
const EDGE = process.env.NAVEGADOR; // ejecutable de Chrome, Chromium o Edge
export const BASE = process.env.BASE ?? "http://localhost:3000";

export async function abrirNavegador({ webgl = true } = {}) {
  const puerto = 9300 + Math.floor(Math.random() * 500);
  const perfil = `${SC}/perfil-${puerto}`;
  mkdirSync(perfil, { recursive: true });
  const proc = spawn(EDGE, [
    "--headless=new", `--remote-debugging-port=${puerto}`, `--user-data-dir=${perfil}`, "--no-first-run", "--no-default-browser-check",
    "--disable-features=msEdgeFirstRunExperience,Translate", "--hide-scrollbars", "--mute-audio", ...(webgl ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--disable-gpu", "--disable-software-rasterizer", "--disable-3d-apis"]), "about:blank",
  ], { stdio: "ignore" });
  // Con prioridad baja, para no frenar el resto de la PC.
  try { os.setPriority(proc.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
  let version;
  for (let i = 0; i < 400; i++) {
    try { version = await (await fetch(`http://127.0.0.1:${puerto}/json/version`)).json(); break; } catch { await espera(150); }
  }
  if (!version) { proc.kill(); throw new Error("Edge no respondió"); }
  const cerrar = async () => {
    try { const w = new WebSocket(version.webSocketDebuggerUrl); await new Promise((r) => (w.onopen = r)); w.send(JSON.stringify({ id: 1, method: "Browser.close" })); await espera(400); } catch {}
    proc.kill();
    // Edge tarda en soltar sus archivos: se insiste hasta 8 s, o el disco se llena de perfiles.
    for (let i = 0; i < 16; i++) { await espera(500); try { rmSync(perfil, { recursive: true, force: true }); break; } catch {} }
  };
  return { puerto, cerrar };
}

export async function pagina(nav, { ancho = 375, alto = 812, movil = true, reducido = false, escala = 1, oscuro = true, red = null, cpu = 1, permisos = false } = {}) {
  const t = await (await fetch(`http://127.0.0.1:${nav.puerto}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });
  let n = 0; const espera_ = new Map(); const oyentes = new Set();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const p = espera_.get(m.id); espera_.delete(m.id); m.error ? p?.no(new Error(m.error.message)) : p?.si(m.result); } else for (const o of oyentes) o(m); };
  const cdp = (method, params = {}) => new Promise((si, no) => { const id = ++n; espera_.set(id, { si, no }); ws.send(JSON.stringify({ id, method, params })); });
  const errores = [];
  oyentes.add((m) => {
    if (m.method === "Runtime.exceptionThrown") errores.push("EXCEPCIÓN " + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 400));
    if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) errores.push(m.params.type + ": " + m.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 400));
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errores.push("log: " + m.params.entry.text.slice(0, 300) + " " + (m.params.entry.url ?? ""));
  });
  await Promise.all([cdp("Page.enable"), cdp("Runtime.enable"), cdp("Log.enable"), cdp("Network.enable")]);
  await cdp("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: escala, mobile: movil });
  if (movil) await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const medios = (r) => cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: r ? "reduce" : "no-preference" }, { name: "prefers-color-scheme", value: oscuro ? "dark" : "light" }] });
  await medios(reducido);
  if (cpu > 1) await cdp("Emulation.setCPUThrottlingRate", { rate: cpu });
  if (red) await cdp("Network.emulateNetworkConditions", { offline: false, latency: red.latencia, downloadThroughput: red.bajada / 8, uploadThroughput: red.subida / 8 });
  await cdp("Page.setBypassCSP", { enabled: false });
  // El botón de desarrollo de Next tapa «Inicio».
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.documentElement.append(s); })` });
  const js = async (expr, esperar = true) => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: esperar, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const p = {
    cdp, js, errores, oyentes, medios, espera,
    async ir(ruta, ms = 0) {
      const listo = new Promise((r) => { const o = (m) => { if (m.method === "Page.loadEventFired") { oyentes.delete(o); r(); } }; oyentes.add(o); });
      await cdp("Page.navigate", { url: ruta.startsWith("http") ? ruta : BASE + ruta });
      await Promise.race([listo, espera(60000)]);
      if (ms) await espera(ms);
    },
    async hasta(expr, ms = 15000) {
      const fin = Date.now() + ms;
      while (Date.now() < fin) { try { if (await js(expr)) return true; } catch {} await espera(60); }
      throw new Error("no se cumplió: " + expr);
    },
    centro: (sel) => js(`(() => { const e = typeof ${JSON.stringify(sel)} === "string" && ${JSON.stringify(sel)}.startsWith("texto:") ? [...document.querySelectorAll("button,a,summary,label,[role=tab]")].find((b) => b.textContent.trim().startsWith(${JSON.stringify(sel.replace(/^texto:/, ""))}) && b.getClientRects().length) : document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; })()`),
    async tocar(sel, arriba = 0) {
      const c = typeof sel === "string" ? await p.centro(sel) : sel;
      if (!c) throw new Error("no está: " + sel);
      if (movil) {
        await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: c.x, y: c.y + arriba }] });
        await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } else {
        await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: c.x, y: c.y });
        await cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: c.x, y: c.y, button: "left", clickCount: 1 });
        await cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: c.x, y: c.y, button: "left", clickCount: 1 });
      }
    },
    /** Arrastra con el dedo por puntos [{x,y,ms}], y suelta. */
    async dedo(puntos, alPaso) {
      await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: puntos[0].x, y: puntos[0].y }] });
      for (const q of puntos.slice(1)) { await espera(q.ms ?? 16); await cdp("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: q.x, y: q.y }] }); await alPaso?.(q); }
      await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    },
    async tecla(key, code = key, vk = 0, mods = 0) {
      const text = key === "Enter" ? "\r" : key.length === 1 ? key : undefined; // sin `text`, Enter no toca el botón
      await cdp("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: vk, modifiers: mods, ...(text ? { text } : {}) });
      await cdp("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, modifiers: mods });
    },
    /** Graba los cuadros que el navegador va pintando mientras corre `accion`, y `ms` más. */
    async grabar(accion, ms = 700) {
      const cuadros = []; const o = (m) => {
        if (m.method !== "Page.screencastFrame") return;
        cuadros.push({ t: m.params.metadata.timestamp * 1000, b: Buffer.from(m.params.data, "base64") });
        void cdp("Page.screencastFrameAck", { sessionId: m.params.sessionId });
      };
      oyentes.add(o);
      await cdp("Page.startScreencast", { format: "jpeg", quality: 70, everyNthFrame: 1 });
      await espera(120);
      const t0 = Date.now(); await accion(); await espera(ms);
      await cdp("Page.stopScreencast"); oyentes.delete(o);
      return { t0, cuadros };
    },
    async foto(nombre) { const r = await cdp("Page.captureScreenshot", { format: "png" }); writeFileSync(`${SC}/${nombre}.png`, Buffer.from(r.data, "base64")); return `${SC}/${nombre}.png`; },
    cerrar: async () => { try { await fetch(`http://127.0.0.1:${nav.puerto}/json/close/${t.id}`); } catch {} ws.close(); },
  };
  return p;
}

/** Junta los cuadros en una tira, con el tiempo de cada uno. */
export async function tira({ t0, cuadros }, nombre, { alto = 420, max = 10, desde = -60, hasta = 5000 } = {}) {
  const utiles = cuadros.filter((c) => c.t - t0 >= desde && c.t - t0 <= hasta);
  if (!utiles.length) return console.log(nombre, "sin cuadros");
  const paso = Math.max(1, utiles.length / max);
  const elegidos = []; for (let i = 0; i < utiles.length && elegidos.length < max; i += paso) elegidos.push(utiles[Math.floor(i)]);
  if (elegidos.at(-1) !== utiles.at(-1)) elegidos.push(utiles.at(-1));
  const partes = await Promise.all(elegidos.map(async (c) => { const b = await sharp(c.b).resize({ height: alto }).toBuffer({ resolveWithObject: true }); return { ...b, t: Math.round(c.t - t0) }; }));
  const w = partes[0].info.width;
  const svg = (t) => Buffer.from(`<svg width="${w}" height="22"><rect width="${w}" height="22" fill="#fff"/><text x="4" y="16" font-size="14" font-family="Arial" fill="#000">${t} ms</text></svg>`);
  await sharp({ create: { width: (w + 6) * partes.length, height: alto + 24, channels: 3, background: "#888" } })
    .composite(partes.flatMap((q, i) => [{ input: q.data, left: i * (w + 6), top: 24 }, { input: svg(q.t), left: i * (w + 6), top: 0 }]))
    .jpeg({ quality: 82 }).toFile(`${SC}/${nombre}.jpg`);
  console.log(`${nombre}: ${utiles.length} cuadros → ${SC}/${nombre}.jpg`);
}

/** Mide en cada cuadro del navegador: devuelve [{t, ...}] durante `ms`. `expr` es una expresión que devuelve un objeto. */
export const muestreo = (expr, ms) => `new Promise((r) => { const s = []; const t0 = performance.now(); const f = () => { const t = performance.now() - t0; let v; try { v = ${expr}; } catch (e) { v = { e: String(e) }; } s.push({ t: Math.round(t), ...v }); t < ${ms} ? requestAnimationFrame(f) : r(s); }; f(); })`;

const CLAVE_V2 = "vecino-seguro:registro-local:v2";
/** Deja `n` avisos de mentira en el teléfono de prueba, repartidos por Lima, antes de abrir la página. */
export async function sembrar(p, n, { fijo = false } = {}) {
  const { readFileSync } = await import("node:fs");
  const base = JSON.parse(readFileSync(`${SC}/semilla.json`, "utf8"));
  const distritos = base.reportes; const ahora = Date.now(); let s = 7;
  const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const reportes = Array.from({ length: n }, (_, i) => {
    const b = distritos[i % distritos.length];
    return { ...b, id: `prueba-${i}`, contentHash: "0x" + i.toString(16).padStart(64, "0"), creadoEn: ahora - Math.round((i < n * 0.3 ? azar() * 20 : i < n * 0.7 ? 24 + azar() * 140 : 170 + azar() * 500) * 3600e3),
      descripcion: `${b.descripcion} (${i + 1})`, categoria: ["actividad_sospechosa", "infraestructura", "sismo_sentido"][i % 3], esSemilla: false,
      coordenada: { lat: +(-12.05 + (azar() - 0.5) * 0.22).toFixed(3), lng: +(-77.02 + (azar() - 0.5) * 0.18).toFixed(3) }, registro: { ...b.registro, secuencia: i + 1 } };
  });
  const estado = JSON.stringify({ ...base, reportes, cabeza: { ...base.cabeza, secuencia: n } });
  await p.cdp("Page.addScriptToEvaluateOnNewDocument", { source: `try { if (${fijo ? "true" : `!sessionStorage.getItem("sembrado")`}) { localStorage.setItem(${JSON.stringify(CLAVE_V2)}, ${JSON.stringify(estado)}); sessionStorage.setItem("sembrado", "1"); } } catch {}` });
}

/** Muestra `expr` en cada cuadro desde que la ruta pasa a `ruta` (espera hasta 40 s) y durante `ms` más. */
export const muestreoRuta = (expr, ruta, ms) => `new Promise((ok) => { const s = []; let t0 = 0; const lim = performance.now() + 40000; const paso = () => { const t = performance.now(); if (!t0 && location.pathname === ${JSON.stringify(ruta)}) t0 = t; if (t0) s.push({ t: Math.round(t - t0), ...(${expr}) }); if ((t0 && t - t0 > ${ms}) || t > lim) return ok(s); requestAnimationFrame(paso); }; requestAnimationFrame(paso); })`;
