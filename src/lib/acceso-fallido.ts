const NO_ENTRASTE = "No entraste con Google. Si cancelaste, puedes intentarlo otra vez cuando quieras.";

/**
 * Qué decir cuando el login vuelve con `?error=CODIGO`. Casi siempre es que la persona canceló, y el código no lo
 * asegura: al cancelar llega `OAuthCallbackError`, o `Configuration` si la respuesta de Google no trae `iss` (Auth.js lo
 * exige antes de mirar si se canceló) o si pasó demasiado tiempo. Por eso ninguno afirma que algo esté mal (V2-155).
 */
export function textoDeAccesoFallido(codigo: string): string {
  switch (codigo) {
    case "Configuration":
      return `${NO_ENTRASTE} Si no cancelaste, avisa al equipo.`;
    case "OAuthAccountNotLinked":
      return "Esa cuenta ya está vinculada de otra forma. Prueba con otra cuenta de Google.";
    case "Verification":
      return "El enlace de acceso caducó. Inténtalo de nuevo.";
    default:
      return NO_ENTRASTE;
  }
}
