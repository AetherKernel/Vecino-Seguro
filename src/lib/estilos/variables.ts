import { coloresDeCategoria, EMERGENCIA, EXITO } from "./fijos";
import type { EstiloApp, RadioBordes, TokenColor } from "./tipos";

/**
 * De un estilo ya validado a las variables CSS que lee toda la app. Es la única traducción:
 * los componentes usan `bg-fondo`, `text-marca`, etc. (Tailwind las resuelve a estas variables)
 * y no saben qué estilo hay activo.
 */

const VARIABLE_DE_TOKEN: Record<TokenColor, string> = {
  fondo: "--color-fondo",
  superficie: "--color-superficie",
  superficieAlta: "--color-superficie-alta",
  borde: "--color-borde",
  texto: "--color-texto",
  suave: "--color-suave",
  tenue: "--color-tenue",
  marca: "--color-marca",
  marcaOscura: "--color-marca-oscura",
  alerta: "--color-alerta",
  ambar: "--color-ambar",
  info: "--color-info",
  sobreMarca: "--color-sobre-marca",
};

/**
 * `lg` y `xl` son los controles; `2xl` y `tarjeta`, los paneles. «Suave» son las medidas del núcleo,
 * 6 y 10 px (ADR-135). Un estilo guarda solo el nombre: cambiar estas medidas no toca lo guardado.
 */
export const RADIOS_CSS: Record<RadioBordes, Record<string, string>> = {
  recto: {
    "--radius-lg": "0.125rem",
    "--radius-xl": "0.125rem",
    "--radius-2xl": "0.25rem",
    "--radius-tarjeta": "0.25rem",
  },
  suave: {
    "--radius-lg": "0.375rem",
    "--radius-xl": "0.375rem",
    "--radius-2xl": "0.625rem",
    "--radius-tarjeta": "0.625rem",
  },
  redondo: {
    "--radius-lg": "0.75rem",
    "--radius-xl": "1rem",
    "--radius-2xl": "1.5rem",
    "--radius-tarjeta": "1.5rem",
  },
};

/** Todas las variables que un estilo puede mover: la lista cerrada que acepta el script de arranque. */
/** Cuánto se atenúa el tinte de las categorías en Alto contraste (7:1 en vez de 4.5:1). */
export const FACTOR_TINTE_ALTO = "0.4";

export const NOMBRES_DE_VARIABLES: readonly string[] = [
  ...Object.values(VARIABLE_DE_TOKEN),
  "--factor-tinte",
  ...Object.keys(RADIOS_CSS.suave),
];

/** Variables de un estilo, más las que el sistema fija según su esquema. */
export function variablesDeEstilo(estilo: EstiloApp): Record<string, string> {
  const variables: Record<string, string> = {};
  for (const [token, variable] of Object.entries(VARIABLE_DE_TOKEN) as [TokenColor, string][]) {
    variables[variable] = estilo.colores[token];
  }
  Object.assign(variables, RADIOS_CSS[estilo.radio]);
  variables["--factor-tinte"] = estilo.contraste === "alto" ? FACTOR_TINTE_ALTO : "1";
  return variables;
}

/** Variables fijas del sistema: emergencias, categorías y éxito. */
export function variablesFijas(
  esquema: EstiloApp["esquema"],
  contraste: EstiloApp["contraste"] = "normal",
): Record<string, string> {
  const categorias = coloresDeCategoria({ esquema, contraste });
  return {
    "--color-emergencia": EMERGENCIA.fondo,
    "--color-sobre-emergencia": EMERGENCIA.texto,
    "--color-borde-emergencia":
      esquema === "oscuro" ? EMERGENCIA.bordeSobreOscuro : EMERGENCIA.bordeSobreClaro,
    "--color-exito": EXITO[esquema].color,
    "--color-sobre-exito": EXITO[esquema].sobre,
    "--color-cat-actividad": categorias.actividad_sospechosa,
    "--color-cat-infraestructura": categorias.infraestructura,
    "--color-cat-sismo": categorias.sismo_sentido,
  };
}

/** Todo lo que se escribe sobre `<html>` al aplicar un estilo. */
export function variablesCompletas(estilo: EstiloApp): Record<string, string> {
  return { ...variablesDeEstilo(estilo), ...variablesFijas(estilo.esquema, estilo.contraste) };
}
