/**
 * Pide a dónde ir para entrar con Google, sin moverse de la página si algo falla. `signIn` por sí solo, sin conexión,
 * cambia la app por la página de error del navegador, y con otros fallos no dice nada.
 */

import { conPlazo } from "./plazo";

/** `signIn` no tiene límite propio: pasado este, se dice que no se pudo y se puede volver a tocar. */
export const ESPERA_SALIDA_MS = 10_000;

/** `"servidor"`: respondió, pero sin una dirección de Google. */
export type MotivoSinGoogle = "conexion" | "servidor";

export const TEXTO_SIN_GOOGLE: Record<MotivoSinGoogle, string> = {
  conexion: "No pudimos abrir Google. Revisa tu conexión e intenta de nuevo.",
  servidor: "No pudimos abrir Google. Intenta de nuevo en unos minutos.",
};

type Respuesta = Pick<Response, "ok" | "json">;

export type PasosDeSalida = {
  /** `/api/auth/providers`. Se mira antes: si no responde, `signIn` se va a una página de error. */
  proveedores: () => Promise<Respuesta>;
  /** `signIn` con `redirect: false`: contesta la dirección en vez de abrirla. */
  iniciar: () => Promise<{ url?: string | null } | undefined>;
  /** El origen de la app: una dirección propia es un error de acceso, no Google. */
  origen: string;
};

async function motivoSinProveedor(proveedores: PasosDeSalida["proveedores"]): Promise<MotivoSinGoogle | null> {
  let respuesta: Respuesta;
  try {
    respuesta = await proveedores();
  } catch {
    return "conexion";
  }
  try {
    const lista: unknown = respuesta.ok ? await respuesta.json() : null;
    return typeof lista === "object" && lista !== null && "google" in lista ? null : "servidor";
  } catch {
    return "servidor";
  }
}

export async function pedirSalidaAGoogle({
  proveedores,
  iniciar,
  origen,
}: PasosDeSalida): Promise<{ url: string } | { motivo: MotivoSinGoogle }> {
  const antes = await motivoSinProveedor(proveedores);
  if (antes !== null) return { motivo: antes };
  try {
    const url = (await conPlazo(iniciar(), ESPERA_SALIDA_MS))?.url;
    if (url && new URL(url).origin !== origen) return { url };
    return { motivo: "servidor" };
  } catch {
    // El error no dice si fue la red o la respuesta: se vuelve a mirar si el servidor contesta.
    return { motivo: (await motivoSinProveedor(proveedores)) ?? "servidor" };
  }
}
