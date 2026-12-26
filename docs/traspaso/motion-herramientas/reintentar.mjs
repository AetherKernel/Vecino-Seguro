// R-43: «Reintentar» conserva el foco en el buscador y en los dos mapas, mientras prueba y si vuelve a fallar.
import { abrirNavegador, pagina } from "./cine.mjs";
const casos = [
  { nombre: "buscador", parte: "BuscarDistrito", texto: "No pudimos cargar el buscador", listo: `!!document.querySelector('[role=combobox], input[placeholder*="distrito" i]')` },
  { nombre: "mapa principal", parte: "MapaMapLibre", texto: "Reintentar", listo: `!!document.querySelector('.maplibregl-canvas')` },
  { nombre: "mapa de respaldo", parte: "MapaLeaflet", texto: "Reintentar", sinWebgl: true, listo: `!!document.querySelector('.leaflet-container')` },
];
const nav = await abrirNavegador();
const foco = `(() => { const a = document.activeElement; return a ? a.tagName + ":" + (a.getAttribute("aria-label") || a.textContent || a.id || a.placeholder || "").trim().slice(0, 60) : null; })()`;
try {
  for (const c of casos) for (const exito of [false, true]) {
    const p = await pagina(nav, { ancho: 375, alto: 812 });
    let modo = "falla"; let pedidos = 0;
    p.oyentes.add(async (m) => {
      if (m.method !== "Fetch.requestPaused") return;
      pedidos++; const id = m.params.requestId; const que = modo;
      await p.espera(que === "falla-lento" || que === "bien-lento" ? 900 : 10);
      try { if (que.startsWith("falla")) await p.cdp("Fetch.failRequest", { requestId: id, errorReason: "Failed" }); else await p.cdp("Fetch.continueRequest", { requestId: id }); } catch {}
    });
    await p.cdp("Fetch.enable", { patterns: [{ urlPattern: `*${c.parte}*` }] });
    if (c.sinWebgl) await p.cdp("Page.addScriptToEvaluateOnNewDocument", { source: `const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : g.call(this, t, ...r); }; const o = window.OffscreenCanvas && OffscreenCanvas.prototype.getContext; if (o) OffscreenCanvas.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : o.call(this, t, ...r); };` });
    await p.ir("/mapa", 800);
    const boton = `[...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(${JSON.stringify(c.texto)}))`;
    try { await p.hasta(`!!${boton}`, 25000); } catch { console.log(c.nombre, "no apareció el fallo; pedidos", pedidos); await p.foto(`reint-${c.parte}`); await p.cerrar(); continue; }
    await p.js(`${boton}.focus()`);
    modo = exito ? "bien-lento" : "falla-lento";
    await p.tecla("Enter", "Enter", 13);
    await p.espera(350); const durante = await p.js(foco);
    await p.espera(1500); const despues = await p.js(foco);
    if (exito) { try { await p.hasta(c.listo, 15000); } catch { console.log("  no llegó a cargar"); } await p.espera(400); }
    console.log(`${c.nombre} | ${exito ? "carga al reintentar" : "vuelve a fallar"} | mientras prueba: ${durante} | después: ${despues}${exito ? " | cargado: " + (await p.js(c.listo)) + " | foco al final: " + (await p.js(foco)) : ""}`);
    await p.foto(`reint-${c.parte}-${exito ? "bien" : "falla"}`); await p.cerrar();
  }
} finally { await nav.cerrar(); }
