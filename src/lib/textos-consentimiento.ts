/**
 * Textos de consentimiento, literales de la Parte D de la Politica de Privacidad (ADR-108).
 * No se reescriben ni se "arreglan" aqui: cualquier cambio lo decide la revision legal y
 * va junto con un cambio de `VERSION_TERMINOS` en `src/lib/api/contrato.ts`.
 */

/** Casilla obligatoria, partida en tramos para enlazar los dos documentos. */
export const TEXTO_ACEPTACION = {
  antes: "Leí y acepto los ",
  terminos: "Términos y Condiciones",
  medio:
    ". Entiendo que mis avisos se publican con mi alias y una ubicación aproximada, como explica la ",
  privacidad: "Política de Privacidad",
  despues: ".",
} as const;

export const TEXTO_NOTIFICACIONES =
  "Quiero recibir notificaciones de sismos y de mi zona (máximo 1 al día, salvo sismos).";

export const TEXTO_CORREO = "Quiero recibir por correo novedades de Vecino Seguro.";

export const TEXTO_PROVEEDORES = "Algunos proveedores guardan datos en Brasil y en EE. UU.";

export const PROVEEDORES: readonly { nombre: string; uso: string; pais: string }[] = [
  { nombre: "Google", uso: "Inicio de sesión", pais: "EE. UU." },
  { nombre: "Google Cloud", uso: "Servidor y base de datos", pais: "Brasil (São Paulo)" },
  { nombre: "Vercel", uso: "Página web y analítica", pais: "EE. UU." },
];

/** Antes de pedir la ubicacion del Circulo. */
export const TEXTO_UBICACION_CIRCULO =
  "Para que tu Círculo vea dónde estás, Vecino Seguro usa tu ubicación solo mientras compartes. Puedes detenerlo cuando quieras.";
