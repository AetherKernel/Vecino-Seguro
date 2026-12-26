// Cambio de pantalla y barra, en la app real.
import { abrirNavegador, pagina, tira, sembrar, muestreo } from "./cine.mjs";
const ancho = +(process.argv[2] ?? 375), alto = +(process.argv[3] ?? 812), movil = ancho < 768, reducido = process.argv.includes("--reducido");
const nav = await abrirNavegador();
const M = `(() => { const n = document.querySelector('nav[aria-label="Navegación principal"]'); const f = n.querySelector('li [aria-hidden="true"].absolute'); const r = f?.getBoundingClientRect(); const e = document.querySelector(".pantalla-entra"); const b = e ? [...e.querySelectorAll("*")].filter((x) => x.getAnimations().some((a) => a.animationName === "entra-de-lado")) : []; const tel = document.querySelector('main a[href^="tel:"]'); let o = 1; for (let k = tel; k; k = k.parentElement) o *= +getComputedStyle(k).opacity; return { ruta: location.pathname, actual: n.querySelector('[aria-current="page"]')?.textContent.trim() ?? "-", pastilla: r ? Math.round(${movil} ? r.left : r.top) : null, bloques: b.length, b0: b[0] ? getComputedStyle(b[0]).opacity.slice(0, 4) + "@" + (new DOMMatrix(getComputedStyle(b[0]).transform)).m41.toFixed(0) : "", tel: tel ? o : null, desborda: document.documentElement.scrollWidth - innerWidth }; })()`;
const ver = (s) => { let a = ""; return s.filter((q) => { const c = JSON.stringify({ ...q, t: 0 }); const d = c !== a; a = c; return d; }).map((q) => `  ${q.t}: ${q.ruta} [${q.actual}] pastilla ${q.pastilla} bloques ${q.bloques} ${q.b0}${q.tel !== null && q.tel !== 1 ? " TEL " + q.tel : ""}${q.desborda > 0 ? " DESBORDA " + q.desborda : ""}`).join("\n"); };
try {
  const p = await pagina(nav, { ancho, alto, movil, reducido });
  await sembrar(p, 30); await p.ir("/", 3000);
  const enlace = (r) => `nav[aria-label="Navegación principal"] a[href="${r}"]`;
  for (const r of ["/mapa", "/reportar", "/circulo", "/cuenta", "/"]) { await p.tocar(enlace(r)); await p.hasta(`location.pathname === "${r}"`, 60000); await p.espera(1500); }
  await p.foto(`pant-${ancho}-inicio`);
  for (const [de, a] of [["/", "/cuenta"], ["/cuenta", "/mapa"], ["/mapa", "/reportar"], ["/reportar", "/"]]) {
    const m = p.js(muestreo(M, 900)); await p.tocar(enlace(a)); console.log(`${de} → ${a}\n` + ver(await m)); await p.espera(600); await p.foto(`pant-${ancho}-${a.slice(1) || "inicio2"}`);
  }
  await tira(await p.grabar(() => p.tocar(enlace("/cuenta")), 800), `pant-${ancho}-ida`, { alto: movil ? 420 : 300, max: movil ? 9 : 6 });
  await tira(await p.grabar(() => p.js("history.back()"), 800), `pant-${ancho}-vuelta`, { alto: movil ? 420 : 300, max: movil ? 9 : 6 });
  console.log("errores", p.errores.filter((e) => !/sismos|_vercel/.test(e)));
} finally { await nav.cerrar(); }
