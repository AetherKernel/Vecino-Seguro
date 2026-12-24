import localFont from "next/font/local";

/**
 * Las tres letras del núcleo de marca, servidas desde la propia app (ADR-133). Licencia OFL al lado
 * de cada archivo. Ninguna frena la pantalla: mientras llegan se lee con las de respaldo de
 * `globals.css`, que miden casi igual. Tampoco se adelanta ninguna (`preload: false`): con 4G lenta,
 * adelantar la del texto le quitaba el turno al CSS y la primera pantalla salía 0,2 s o más tarde.
 */
const texto = localFont({
  src: "./letras/public-sans-latin-wght-normal.woff2",
  variable: "--letra-texto",
  weight: "100 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

const titulo = localFont({
  src: "./letras/archivo-latin-wdth-normal.woff2",
  variable: "--letra-titulo",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

const datos = localFont({
  src: "./letras/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--letra-datos",
  weight: "100 800",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

export const CLASES_DE_LETRA = `${texto.variable} ${titulo.variable} ${datos.variable}`;
