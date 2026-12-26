// La hoja de detalle en el teléfono y el panel en escritorio, en la app real.
import { abrirNavegador, pagina, tira, sembrar, muestreo } from "./cine.mjs";
const que = process.argv[2] ?? "todo"; const reducido = process.argv.includes("--reducido");
const nav = await abrirNavegador();
const HOJA = `(() => { const h = document.querySelector(".hoja-popup"); const f = document.querySelector(".hoja-fondo"); return h ? { y: Math.round(h.getBoundingClientRect().top * 10) / 10, f: f ? +(+getComputedStyle(f).opacity).toFixed(2) : null } : { y: null }; })()`;
const PANEL = `(() => { const s = document.querySelector('section[aria-label="Detalle del reporte"]'); const l = document.querySelector("#lista-avisos"); return { x: s ? Math.round(s.getBoundingClientRect().left) : null, inerte: !!l.closest("[inert]"), foco: document.activeElement.tagName + ":" + (document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent.trim().slice(0, 18)), ancho: document.documentElement.scrollWidth - innerWidth }; })()`;
const serie = (m, f) => { let previo = null; return m.filter((q) => { const s = JSON.stringify({ ...q, t: 0 }); const c = s !== previo; previo = s; return c; }).map(f).join(" "); };
try {
  if (que !== "panel") {
    const p = await pagina(nav, { ancho: 375, alto: 812, reducido });
    await sembrar(p, 30); await p.ir("/mapa", 6000);
    await p.js(`document.querySelector("#lista-avisos").scrollIntoView({ block: "start" })`); await p.espera(400);
    const fila = "#lista-avisos li:nth-child(2) button";
    await p.tocar(fila); await p.espera(1800); await p.tocar('.hoja-popup button[aria-label="Cerrar"]'); await p.espera(900);
    let m = p.js(muestreo(HOJA, 1000)); await p.tocar(fila); console.log("abrir:", serie(await m, (q) => `${q.t}:${q.y}/${q.f}`));
    // Arrastre corto que vuelve
    m = p.js(muestreo(HOJA, 1500)); await p.dedo([{ x: 180, y: 260 }, ...Array.from({ length: 12 }, (_, i) => ({ x: 180, y: 260 + i * 10, ms: 25 })), { x: 180, y: 370, ms: 200 }]); console.log("arrastre corto:", serie(await m, (q) => `${q.t}:${q.y}/${q.f}`));
    // Lanzada
    m = p.js(muestreo(HOJA, 900)); await p.dedo([{ x: 180, y: 260 }, ...Array.from({ length: 7 }, (_, i) => ({ x: 180, y: 260 + i * 26, ms: 14 }))]); console.log("lanzada:", serie(await m, (q) => `${q.t}:${q.y}/${q.f}`));
    await p.espera(500); console.log("foco tras cerrar:", await p.js(`document.activeElement.textContent.trim().slice(0, 40)`), "| se fue:", await p.js(`!document.querySelector(".hoja-popup")`));
    await tira(await p.grabar(() => p.tocar(fila), 900), "hoja-abrir", { max: 9 });
    await p.foto("hoja-abierta");
    await tira(await p.grabar(() => p.tocar('.hoja-popup button[aria-label="Cerrar"]'), 500), "hoja-cerrar", { max: 8 });
    console.log("errores", p.errores.filter((e) => !/sismos|_vercel/.test(e))); await p.cerrar();
  }
  if (que !== "hoja") {
    const p = await pagina(nav, { ancho: 1280, alto: 800, movil: false, reducido });
    await sembrar(p, 30); await p.ir("/mapa", 6000);
    const fila = "#lista-avisos li:nth-child(2) button";
    let m = p.js(muestreo(PANEL, 900)); await p.tocar(fila); console.log("panel, primera vez:", serie(await m, (q) => `${q.t}:${q.x}${q.inerte ? "" : " libre"}${q.ancho > 0 ? " DESBORDA" + q.ancho : ""}`));
    await p.hasta(`!!document.querySelector('button[aria-label="Volver a la lista"]')`, 60000); await p.espera(600); m = p.js(muestreo(PANEL, 700)); await p.tocar('button[aria-label="Volver a la lista"]'); console.log("panel, cerrar:", serie(await m, (q) => `${q.t}:${q.x}${q.inerte ? "" : " libre"} ${q.foco}${q.ancho > 0 ? " DESBORDA" + q.ancho : ""}`));
    m = p.js(muestreo(PANEL, 900)); await p.tocar(fila); console.log("panel, segunda:", serie(await m, (q) => `${q.t}:${q.x}${q.ancho > 0 ? " DESBORDA" + q.ancho : ""}`));
    await p.tecla("Escape", "Escape", 27); await p.espera(60); await p.tocar("#lista-avisos li:nth-child(1) button"); await p.espera(700); console.log("reabrir mientras sale:", await p.js(PANEL), await p.js(`document.querySelectorAll('section[aria-label="Detalle del reporte"]').length`));
    await tira(await p.grabar(() => p.tocar('button[aria-label="Volver a la lista"]'), 450), "panel-cerrar", { alto: 330, max: 6 });
    await tira(await p.grabar(() => p.tocar(fila), 700), "panel-abrir", { alto: 330, max: 7 });
    console.log("errores", p.errores.filter((e) => !/sismos|_vercel/.test(e)));
  }
} finally { await nav.cerrar(); }
