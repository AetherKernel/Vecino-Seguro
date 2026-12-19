import type { ResultadoEscrituraBuzon } from "../puertos";
import { ErrorHttp } from "./errores";

/** Cada escritura rechazada del buzon, traducida a `ErrorApi` con su status (ADR-107). */
export function errorDeBuzon(resultado: Exclude<ResultadoEscrituraBuzon, "ok">): ErrorHttp {
  switch (resultado) {
    case "sin_invitacion":
      return new ErrorHttp("no_encontrado", "Esa invitacion no existe. Pide una nueva.");
    case "invitacion_vencida":
      return new ErrorHttp("prohibido", "La invitacion vencio. Pide una nueva.", { status: 410 });
    case "token_invalido":
      return new ErrorHttp("prohibido", "Ese vinculo ya lo esta usando otro telefono.");
    case "revocado":
      return new ErrorHttp("prohibido", "Dejaron de compartir en este vinculo. Pide una invitacion nueva.");
  }
}
