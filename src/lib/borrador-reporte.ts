import { dudaTrasEnviar, type ResultadoFlujo } from "./flujo-reporte";
import type { IdCategoria } from "./tipos";

/**
 * El aviso a medio llenar, fuera de la pantalla que lo escribe: al cambiar de pestaña, con «Atrás» o si la sesión
 * se cae un momento al volver de la cámara, el texto y la foto siguen ahí (ADR-178).
 *
 * Solo en memoria, nunca en el teléfono: puede llevar una foto y es de una cuenta concreta. Se olvida al publicar,
 * empezar de nuevo, cambiar de cuenta, cerrar sesión, recargar o cerrar la app, y cuando pasa `DURA_FUERA_MS` desde
 * que se salió de Reportar. La ubicación no se guarda aquí: al volver se lee la de ese momento.
 */
export interface BorradorReporte {
  categoria: IdCategoria | null;
  descripcion: string;
  archivo: File | null;
  /** Un envío quedó sin respuesta: hasta esta hora, mandarlo otra vez no publica otro. */
  enDudaHasta: number | null;
  /** El envío en camino, o el que se publicó sin que nadie viera la respuesta. */
  envio: Promise<ResultadoFlujo> | null;
  /** Se salió de Reportar y se volvió: hay que decir qué es esto que aparece escrito. */
  retomado: boolean;
}

/**
 * Cuánto dura fuera de Reportar. Alcanza para mirar el Mapa, llamar o esperar señal; más tarde, el teléfono puede
 * estar en otras manos con la app abierta.
 */
export const DURA_FUERA_MS = 30 * 60_000;

const VACIO: BorradorReporte = {
  categoria: null,
  descripcion: "",
  archivo: null,
  enDudaHasta: null,
  envio: null,
  retomado: false,
};

interface Guardado {
  cuenta: string | null;
  borrador: BorradorReporte;
  /** Cuándo se olvida; null mientras se esté en Reportar. */
  vence: number | null;
}

let guardado: Guardado | null = null;
let reloj: ReturnType<typeof setTimeout> | undefined;
const oyentes = new Set<() => void>();

const poner = (nuevo: Guardado | null) => {
  if (nuevo === guardado) return;
  guardado = nuevo;
  if (!nuevo) clearTimeout(reloj);
  for (const avisar of oyentes) avisar();
};

/** El temporizador se atrasa con el teléfono dormido: la hora se vuelve a mirar en cada lectura. */
const vencido = ({ vence }: Guardado) => vence !== null && Date.now() >= vence;

const tieneAlgo = ({ descripcion, archivo, enDudaHasta, envio }: BorradorReporte) =>
  descripcion.trim() !== "" || archivo !== null || enDudaHasta !== null || envio !== null;

/** `cuenta` es null si el login no está configurado. Lo de otra cuenta no se ve. */
export const leerBorrador = (cuenta: string | null): BorradorReporte =>
  guardado?.cuenta === cuenta && !vencido(guardado) ? guardado.borrador : VACIO;

export const borradorEnElServidor = (): BorradorReporte => VACIO;

export function suscribirBorrador(avisar: () => void): () => void {
  oyentes.add(avisar);
  return () => void oyentes.delete(avisar);
}

export function escribirBorrador(cuenta: string | null, parte: Partial<BorradorReporte>): void {
  const vence = guardado?.cuenta === cuenta ? guardado.vence : null;
  poner({ cuenta, vence, borrador: { ...leerBorrador(cuenta), ...parte } });
}

/**
 * La foto se termina de limpiar un rato después de elegirla. Si mientras tanto ese aviso ya no está
 * (se publicó, entró otra cuenta), no lo revive.
 */
export function anotarFoto(cuenta: string | null, archivo: File | null): void {
  if (guardado?.cuenta === cuenta && !vencido(guardado)) escribirBorrador(cuenta, { archivo });
}

export const olvidarBorrador = (): void => poner(null);

/** Con otra cuenta en la sesión, lo de la anterior sobra. */
export function olvidarBorradorDeOtra(cuenta: string): void {
  if (guardado && guardado.cuenta !== cuenta) poner(null);
}

/** Se salió de Reportar: lo escrito empieza a contar su tiempo. Una categoría sola no es un aviso a medias. */
export function dejarBorrador(): void {
  if (!guardado || guardado.vence !== null) return;
  const { cuenta, borrador } = guardado;
  reloj = setTimeout(olvidarBorrador, DURA_FUERA_MS);
  poner({
    cuenta,
    vence: Date.now() + DURA_FUERA_MS,
    borrador: tieneAlgo(borrador) ? { ...borrador, retomado: true } : VACIO,
  });
}

/** Se volvió a Reportar: mientras se esté ahí no vence. */
export function retomarBorrador(): void {
  if (!guardado || guardado.vence === null) return;
  clearTimeout(reloj);
  poner(vencido(guardado) ? null : { ...guardado, vence: null });
}

/**
 * Anota el envío que acaba de salir. Su resultado llega aquí aunque la pantalla ya no esté: si se publicó, del aviso
 * no queda nada escrito, solo la respuesta hasta que alguien la vea. Si mientras tanto la persona empezó otro aviso,
 * ese no se toca.
 */
export function anotarEnvio(cuenta: string | null, envio: Promise<ResultadoFlujo>, enviadoEn: number): void {
  escribirBorrador(cuenta, { envio });
  void envio.then((res) => {
    if (guardado?.borrador.envio !== envio) return;
    const { borrador } = guardado;
    poner({
      ...guardado,
      borrador: res.ok
        ? { ...VACIO, envio }
        : { ...borrador, envio: null, enDudaHasta: dudaTrasEnviar(borrador.enDudaHasta, res, enviadoEn) },
    });
  });
}

/** La persona ya vio que se publicó. */
export function olvidarEnvio(envio: Promise<ResultadoFlujo>): void {
  if (guardado?.borrador.envio === envio) poner(null);
}

/**
 * La persona borró un aviso suyo. Si era el que quedó a medio enviar, también se olvida aquí: «Publicar aviso» lo
 * volvería a publicar.
 */
export function olvidarSiSeBorro(aviso: { categoria: IdCategoria; descripcion: string }): void {
  if (!guardado) return;
  const { categoria, descripcion, envio, enDudaHasta } = guardado.borrador;
  const pudoSalir = envio !== null || enDudaHasta !== null;
  const esEse = categoria === null || (categoria === aviso.categoria && descripcion.trim() === aviso.descripcion);
  if (pudoSalir && esEse) poner(null);
}
