import { abrirNavegador, pagina, sembrar } from "./cine.mjs";
const nav = await abrirNavegador();
try {
  const p = await pagina(nav, { ancho: 1280, alto: 800, movil: false });
  await sembrar(p, 30); await p.ir("/mapa", 6000);
  const fila = "#lista-avisos li:nth-child(2) button";
  await p.tocar(fila); await p.hasta(`!!document.querySelector('button[aria-label="Volver a la lista"]')`, 60000); await p.espera(500);
  await p.tocar('button[aria-label="Volver a la lista"]'); await p.espera(700);
  const m = p.js(`new Promise((r) => { const v = []; const t0 = performance.now(); const f = () => { const s = document.querySelector('section[aria-label="Detalle del reporte"]'); if (s) v.push({ t: Math.round(performance.now() - t0), an: s.getAnimations().map((a) => a.constructor.name + ":" + (a.effect.getKeyframes().map((k) => k.transform).slice(0, 2).join("→"))), estilo: s.style.cssText.slice(0, 90) }); performance.now() - t0 < 900 ? requestAnimationFrame(f) : r(v); }; f(); })`);
  await p.tocar(fila); const v = await m; console.log(v.slice(0, 3), v.at(-1));
} finally { await nav.cerrar(); }
