import { abrirNavegador, pagina, sembrar, muestreo } from "./cine.mjs";
const nav = await abrirNavegador();
const HOJA = `(() => { const h = document.querySelector(".hoja-popup"); return { y: h ? Math.round(h.getBoundingClientRect().top) : null }; })()`;
const serie = (m) => { let a = null; return m.filter((q) => { const c = q.y !== a; a = q.y; return c; }).map((q) => `${q.t}:${q.y}`).join(" "); };
try {
  const p = await pagina(nav, { ancho: 900, alto: 700, movil: false });
  await sembrar(p, 30); await p.ir("/mapa", 5000);
  await p.js(`document.querySelector("#lista-avisos").scrollIntoView({ block: "start" })`); await p.espera(300);
  const abrir = async () => { await p.tocar("#lista-avisos li:nth-child(1) button"); await p.hasta(`!!document.querySelector(".hoja-popup")`, 60000); await p.espera(1000); };
  const raton = async (x, y, dy, pasos = 12) => { const e = (type, yy, b = 1) => p.cdp("Input.dispatchMouseEvent", { type, x, y: yy, button: "left", buttons: b, clickCount: 1 }); await p.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }); await e("mousePressed", y); for (let i = 1; i <= pasos; i++) { await e("mouseMoved", y + (dy * i) / pasos); await p.espera(16); } await e("mouseReleased", y + dy, 0); };
  await abrir(); const c = await p.js(`(() => { const r = document.querySelector(".hoja-popup").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 10, alto: r.height, bajo: document.elementFromPoint(r.left + r.width / 2, r.top + 10).className }; })()`);
  console.log("asa:", c);
  let m = p.js(muestreo(HOJA, 900)); await raton(c.x, c.y, 60); console.log("poco, por el asa:", serie(await m));
  m = p.js(muestreo(HOJA, 900)); await raton(c.x, c.y + 140, 200); console.log("por el texto (no debe moverse):", serie(await m));
  m = p.js(muestreo(HOJA, 1200)); await raton(c.x, c.y, c.alto * 0.7, 20); console.log("mucho, por el asa:", serie(await m)); console.log("cerrada:", await p.js(`!document.querySelector(".hoja-popup")`));
  // Movimiento reducido, en el mismo tamaño y en escritorio ancho
  await p.medios(true); await p.espera(200); m = p.js(muestreo(HOJA, 500)); await p.tocar("#lista-avisos li:nth-child(1) button"); console.log("reducido, abrir:", serie(await m)); m = p.js(muestreo(HOJA, 400)); await p.tocar('.hoja-popup button[aria-label="Cerrar"]'); console.log("reducido, cerrar:", serie(await m));
  await p.cerrar();
  const q = await pagina(nav, { ancho: 1280, alto: 800, movil: false, reducido: true }); await sembrar(q, 30); await q.ir("/mapa", 5000);
  const P = `(() => { const s = document.querySelector('section[aria-label="Detalle del reporte"]'); return { y: s ? Math.round(s.getBoundingClientRect().left) + "/" + getComputedStyle(s).opacity : null }; })()`;
  m = q.js(muestreo(P, 600)); await q.tocar("#lista-avisos li:nth-child(2) button"); console.log("panel reducido, abrir:", serie(await m)); await q.hasta(`!!document.querySelector('button[aria-label="Volver a la lista"]')`, 60000); m = q.js(muestreo(P, 500)); await q.tocar('button[aria-label="Volver a la lista"]'); console.log("panel reducido, cerrar:", serie(await m));
  // Permitirlo y volver a quitarlo con Motion ya descargado
  await q.medios(false); await q.espera(2500); await q.medios(true); await q.espera(200); m = q.js(muestreo(P, 600)); await q.tocar("#lista-avisos li:nth-child(2) button"); console.log("Motion cargado y luego reducido, abrir:", serie(await m)); m = q.js(muestreo(P, 500)); await q.tocar('button[aria-label="Volver a la lista"]'); console.log("…cerrar:", serie(await m));
  console.log(p.errores.concat(q.errores).filter((e) => !/sismos|_vercel/.test(e)));
} finally { await nav.cerrar(); }
