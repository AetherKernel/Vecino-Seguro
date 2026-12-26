// Filtros y lista del Mapa en la app real. Uso: node filtros.mjs [ancho] [alto] [--reducido] [--n=30]
import { abrirNavegador, pagina, tira, sembrar, muestreo } from "./cine.mjs";
const ancho = +(process.argv[2] ?? 375), alto = +(process.argv[3] ?? 812), movil = ancho < 768, reducido = process.argv.includes("--reducido");
const n = +(process.argv.find((a) => a.startsWith("--n="))?.slice(4) ?? 30); const r = reducido ? "-red" : "";
const nav = await abrirNavegador({ webgl: !process.argv.includes("--leaflet") });
const GRUPO = (e) => `document.querySelector('[role="group"][aria-label="${e}"]')`;
// Marca elegida: dónde está y cuánto se estira; filas a la vista y su opacidad; el número del grupo.
const M = `(() => { const g = ${GRUPO("Qué se muestra")}; const marca = g.querySelector('button > span[aria-hidden="true"].absolute'); const b = marca?.getBoundingClientRect(); const filas = [...document.querySelectorAll("#lista-avisos li")]; const o = (e) => +getComputedStyle(e).opacity; return { marca: b ? Math.round(b.left) + "+" + Math.round(b.width) : "-", filas: filas.length, salen: filas.filter((f) => f.inert || getComputedStyle(f).position === "absolute").length, op: filas.slice(0, 4).map((f) => o(f).toFixed(2)).join(" "), y: filas.slice(0, 4).map((f) => Math.round(new DOMMatrix(getComputedStyle(f).transform).m42)).join(" "), activo: g.querySelector('[aria-pressed="true"]')?.textContent.trim(), desborda: document.documentElement.scrollWidth - innerWidth }; })()`;
const ver = (s) => { let a = ""; return s.filter((q) => { const c = JSON.stringify({ ...q, t: 0 }); const d = c !== a; a = c; return d; }).map((q) => `  ${q.t}: marca ${q.marca} [${q.activo}] filas ${q.filas} (salen ${q.salen}) op ${q.op} y ${q.y}${q.desborda > 0 ? " DESBORDA " + q.desborda : ""}`).join("\n"); };
try {
  const p = await pagina(nav, { ancho, alto, movil, reducido, escala: 1 });
  await sembrar(p, n); await p.ir("/mapa", 2500); await p.hasta(`document.querySelectorAll("#lista-avisos li").length >= 5`, 90000); await p.espera(4000);
  console.log(await p.foto(`filtros-${ancho}${r}-1`));
  const borde = await p.js(`(() => { const b = [...${GRUPO("Qué se muestra")}.querySelectorAll("button")].find((x) => x.textContent.includes("Infraestructura")).getBoundingClientRect(); return { x: Math.min(b.x + b.width / 2, innerWidth - 24), y: b.y + b.height / 2 }; })()`);
  let m = p.js(muestreo(M, 700)); await p.tocar(borde); console.log("Todo → Infraestructura\n" + ver(await m)); await p.espera(400); await p.foto(`filtros-${ancho}${r}-2`);
  await tira(await p.grabar(() => p.tocar("texto:Actividad"), 600), `filtros-${ancho}${r}-tira`, { alto: 420, max: 9 });
  if (movil) { await p.js(`document.querySelector("#lista-avisos").scrollIntoView({ block: "start" })`); await p.espera(300); }
  await p.foto(`filtros-${ancho}${r}-3`);
  // Con la lista a la vista: otro filtro (se toca por código: los chips quedan arriba) y el cambio a Sismos.
  const chip = (t) => `[...${GRUPO("Qué se muestra")}.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith("${t}")).click()`;
  await tira(await p.grabar(() => p.js(chip("Todo")), 700), `filtros-${ancho}${r}-lista`, { alto: 420, max: 9 });
  await tira(await p.grabar(() => p.js(`[...${GRUPO("Qué lista ver")}.querySelectorAll("button")][1].click()`), 700), `filtros-${ancho}${r}-sismos`, { alto: 420, max: 9 });
  await p.foto(`filtros-${ancho}${r}-4`);
  const nombres = await p.cdp("Accessibility.getFullAXTree"); console.log("nombres:", nombres.nodes.filter((x) => x.role?.value === "button" && !x.ignored).map((x) => x.name?.value).slice(0, 24).join(" | "));
  console.log("errores", p.errores.filter((e) => !/sismos|_vercel/.test(e)));
} finally { await nav.cerrar(); }
