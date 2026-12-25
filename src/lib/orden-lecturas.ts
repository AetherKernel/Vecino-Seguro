/**
 * En qué orden cuentan las lecturas de la lista de avisos (V2-088, V2-089).
 *
 * Con red lenta las respuestas llegan en otro orden que el de los pedidos, y una lectura pedida
 * antes de publicar, borrar o confirmar trae la lista de antes. Aquí se decide qué hacer con cada
 * una al llegar, sin tocar React ni la red: el orden de llegada entra como dato.
 *
 * Lecturas y cambios toman número de la misma cuenta, así se sabe cuál fue primero.
 */
export interface OrdenLecturas {
  /** De quién es la lista: al cambiar, lo pedido para la cuenta anterior deja de contar. */
  readonly cuenta: string | null;
  /** El último número entregado. */
  readonly ultimo: number;
  /** La lectura más nueva que llegó bien y se mostró; 0 si ninguna. */
  readonly mostrada: number;
  /** El último cambio hecho por la persona; 0 si ninguno. */
  readonly cambio: number;
  /** Las pedidas para esta cuenta que aún no llegan. */
  readonly enCamino: readonly number[];
  /** Se descartó una que llegó bien porque venía otra: si esa falla, se pide de nuevo. */
  readonly debeOtra: boolean;
}

/**
 * - `mostrar`: es lo más nuevo que se sabe.
 * - `avisar`: falló, nada más nuevo llegó bien y no viene otra más nueva.
 * - `repetir`: es de antes de un cambio y no hay otra en camino que lo incluya, o falló la que venía.
 * - `ignorar`: ya se mostró algo más nuevo, viene otra, o es de otra cuenta.
 */
export type QueHacer = "mostrar" | "avisar" | "repetir" | "ignorar";

export const SIN_LECTURAS: OrdenLecturas = {
  cuenta: null,
  ultimo: 0,
  mostrada: 0,
  cambio: 0,
  enCamino: [],
  debeOtra: false,
};

/** Con otra cuenta se empieza de cero, pero los números siguen: ninguno se repite. */
function paraCuenta(orden: OrdenLecturas, cuenta: string | null): OrdenLecturas {
  return orden.cuenta === cuenta ? orden : { ...SIN_LECTURAS, cuenta, ultimo: orden.ultimo };
}

/** Se pide la lista. El número de esta lectura es `ultimo`. */
export function pedirLectura(orden: OrdenLecturas, cuenta: string | null): OrdenLecturas {
  const previo = paraCuenta(orden, cuenta);
  const turno = previo.ultimo + 1;
  return { ...previo, ultimo: turno, enCamino: [...previo.enCamino, turno] };
}

/** El servidor aceptó algo que hizo la persona: lo pedido hasta ahora puede no incluirlo. */
export function anotarCambio(orden: OrdenLecturas, cuenta: string | null): OrdenLecturas {
  const previo = paraCuenta(orden, cuenta);
  return { ...previo, ultimo: previo.ultimo + 1, cambio: previo.ultimo + 1 };
}

/** Llegó la lectura `turno`, bien o mal. `cuenta` es la que está en pantalla ahora. */
export function recibirLectura(
  orden: OrdenLecturas,
  cuenta: string | null,
  turno: number,
  bien: boolean,
): { orden: OrdenLecturas; hacer: QueHacer } {
  const previo = paraCuenta(orden, cuenta);
  if (!previo.enCamino.includes(turno)) return { orden: previo, hacer: "ignorar" };

  const enCamino = previo.enCamino.filter((n) => n !== turno);
  const sigue = { ...previo, enCamino };
  if (turno < previo.mostrada) return { orden: sigue, hacer: "ignorar" };
  if (bien && turno > previo.cambio) {
    return { orden: { ...sigue, mostrada: turno, debeOtra: false }, hacer: "mostrar" };
  }

  // Si falla con otra más nueva en camino, decide esa: avisar ya quitaría «Cargando» antes de tiempo.
  if (!bien && enCamino.some((n) => n > turno)) return { orden: sigue, hacer: "ignorar" };

  const vieneOtra = enCamino.some((n) => n > previo.cambio);
  if (bien && vieneOtra) return { orden: { ...sigue, debeOtra: true }, hacer: "ignorar" };
  if (bien || (previo.debeOtra && !vieneOtra)) {
    return { orden: { ...sigue, debeOtra: false }, hacer: "repetir" };
  }
  return { orden: sigue, hacer: "avisar" };
}
