import type { ResultadoEscrituraBuzon } from "../puertos";
import { ErrorHttp } from "./errores";

/** Cada escritura rechazada del buzon, traducida a `ErrorApi` con su status (ADR-107) y su motivo (ADR-162). */
export function errorDeBuzon(resultado: Exclude<ResultadoEscrituraBuzon, "ok">): ErrorHttp {
  switch (resultado) {
    case "sin_invitacion":
      return new ErrorHttp("no_encontrado", "Esa invitación no existe. Pide una nueva.");
    case "invitacion_vencida":
      return new ErrorHttp("prohibido", "La invitación venció. Pide una nueva.", { status: 410, motivo: resultado });
    case "token_invalido":
      return new ErrorHttp("prohibido", "Ese vínculo ya lo está usando otro teléfono.", { motivo: resultado });
    case "revocado":
      return new ErrorHttp("prohibido", "Dejaron de compartir en este vínculo. Pide una invitación nueva.", {
        motivo: resultado,
      });
  }
}
