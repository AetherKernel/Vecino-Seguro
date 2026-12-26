import { abrirNavegador, pagina, sembrar, muestreoRuta } from "./cine.mjs";
const nav = await abrirNavegador(); const enlace = (r) => `nav[aria-label="Navegación principal"] a[href="${r}"]`;
const juntar = (s) => { let a = ""; return s.filter((q) => { const c = JSON.stringify({ ...q, t: 0 }); const d = c !== a; a = c; return d; }); };
try {
  { // 1. Escritorio: el 105 se ve y se toca entero desde el primer cuadro.
    const p = await pagina(nav, { ancho: 1280, alto: 720, movil: false }); await sembrar(p, 10); await p.ir("/cuenta", 1000); await p.hasta(`!!document.querySelector('nav[aria-label="Navegación principal"] a')`, 60000); await p.espera(1500);
    await p.tocar(enlace("/")); await p.hasta('location.pathname === "/"', 90000); await p.espera(1500); await p.tocar(enlace("/cuenta")); await p.hasta('location.pathname === "/cuenta"', 90000); await p.espera(1200);
    const m = p.js(muestreoRuta(`(() => { const a = document.querySelector('main a[href="tel:105"]'); if (!a) return { hay: false }; const r = a.getBoundingClientRect(); const toca = [r.left + 3, r.left + r.width / 2, r.right - 3].map((x) => { const e = document.elementFromPoint(x, r.top + r.height / 2); return !!e?.closest('a[href="tel:105"]'); }); const h = a.closest("section").querySelector("h2, p"); const t = getComputedStyle(h); return { hay: true, izq: Math.round(r.left), toca: toca.join(), rotulo: t.opacity + "/" + t.transform, ancho: document.documentElement.scrollWidth - innerWidth }; })()`, "/", 700));
    await p.tocar(enlace("/")); console.log("1 y 3. Inicio 1280:", juntar(await m).map((q) => JSON.stringify(q)).join("\n   "));
    await p.foto("c22-1280-lateral");
  }
  { // 5. Reportar con un borrador a medias: el paso 2 no parpadea.
    const p = await pagina(nav, {}); await sembrar(p, 10); await p.ir("/reportar", 1000); await p.hasta(`!!document.querySelector("#paso-reporte button")`, 60000); await p.espera(1500);
    await p.tocar('#paso-reporte button'); await p.espera(1500); console.log("paso:", await p.js('document.querySelector("#paso-reporte")?.getAttribute("aria-label")'));
    await p.tocar(enlace("/mapa")); await p.hasta('location.pathname === "/mapa"', 90000); await p.espera(1500);
    const m = p.js(muestreoRuta(`(() => { const e = document.querySelector("#paso-reporte"); if (!e) return { paso: "" }; const h = [...e.children].map((x) => +getComputedStyle(x).opacity); return { paso: e.getAttribute("aria-label").slice(0, 7), min: Math.min(...h).toFixed(1), clase: !!document.querySelector(".pantalla-entra") }; })()`, "/reportar", 1300));
    await p.tocar(enlace("/reportar")); console.log("5. Reportar a medias:\n   " + juntar(await m).map((q) => JSON.stringify(q)).join("\n   "));
    // 2. Círculo
    const m2 = p.js(muestreoRuta(`(() => { const b = [...document.querySelectorAll(".pantalla-entra *")].filter((x) => x.getAnimations().some((a) => a.animationName === "entra-de-lado")); return { ruta: location.pathname, dentro: b.filter((x) => x.parentElement.closest(".tarjeta")).length, bloques: b.length }; })()`, "/circulo", 900));
    await p.tocar(enlace("/circulo")); console.log("2. Círculo:\n   " + juntar(await m2).map((q) => JSON.stringify(q)).join("\n   ")); await p.foto("c22-circulo");
    console.log("errores", p.errores.filter((e) => !/sismos|_vercel/.test(e)));
  }
} finally { await nav.cerrar(); }
