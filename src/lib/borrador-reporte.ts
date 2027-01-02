import { diceLoMismo, dudaTrasEnviar, type AvisoAEnviar, type EnvioEnDuda, type ResultadoFlujo } from "./flujo-reporte";
import type { IdCategoria, Reporte } from "./tipos";

/**
 * El aviso a medio llenar, fuera de la pantalla que lo escribe: al cambiar de pestaña, con «Atrás» o si la sesión
 * se cae un momento al volver de la cámara, el texto y la foto siguen ahí (ADR-178).
 *
 * Solo en memoria, nunca en el teléfono: puede llevar una foto y es de una cuenta concreta. Se olvida al publicar,
 * empezar de nuevo, cambiar de cuenta, cerrar sesión, recargar o cerrar la app, y cuando pasa `DURA_FUERA_MS` desde
 * que se salió de Reportar. La ubicación no se guarda aquí, salvo la de un envío en duda, redondeada y solo mientras se
 * puede repetir tal cual (ADR-157): al volver se lee la de ese momento.
 */
export interface BorradorReporte {
  categoria: IdCategoria | null;
  descripcion: string;
  archivo: File | null;
  /** El envío que quedó sin respuesta, tal cual salió. Lo escrito puede haber cambiado desde entonces. */
  enDuda: EnvioEnDuda | null;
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
  enDuda: null,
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
let relojDelLugar: ReturnType<typeof setTimeout> | undefined;
const oyentes = new Set<() => void>();

const poner = (nuevo: Guardado | null) => {
  if (nuevo === guardado) return;
  guardado = nuevo;
  if (!nuevo) clearTimeout(reloj);
  clearTimeout(relojDelLugar);
  const duda = nuevo?.borrador.enDuda;
  if (duda?.lugar) relojDelLugar = setTimeout(soltarLugar, Math.max(0, duda.hasta - Date.now()));
  for (const avisar of oyentes) avisar();
};

/** Ya no se puede repetir ese envío: dónde se mandó no se guarda más. */
function soltarLugar(): void {
  if (!guardado?.borrador.enDuda) return;
  const { borrador } = guardado;
  poner({ ...guardado, borrador: { ...borrador, enDuda: { ...guardado.borrador.enDuda, lugar: null } } });
}

/** El temporizador se atrasa con el teléfono dormido: la hora se vuelve a mirar en cada lectura. */
const vencido = ({ vence }: Guardado) => vence !== null && Date.now() >= vence;

const tieneAlgo = ({ descripcion, archivo, enDuda, envio }: BorradorReporte) =>
  descripcion.trim() !== "" || archivo !== null || enDuda !== null || envio !== null;

/**
 * Nadie está mirando Reportar y el envío en duda sí salió: de ese aviso no queda nada escrito, solo la respuesta. Si la
 * persona ya lo había cambiado, lo suyo es otro aviso y sigue ahí.
 */
function sinLoQueSalio(borrador: BorradorReporte): BorradorReporte {
  const { enDuda } = borrador;
  if (!enDuda?.salio) return borrador;
  if (!diceLoMismo(enDuda, borrador)) return { ...borrador, enDuda: null };
  return { ...VACIO, envio: Promise.resolve({ ok: true, reporte: enDuda.salio, corroboro: [], yaHabiaSalido: true }) };
}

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
  const { cuenta } = guardado;
  const borrador = sinLoQueSalio(guardado.borrador);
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
export function anotarEnvio(
  cuenta: string | null,
  envio: Promise<ResultadoFlujo>,
  enviado: AvisoAEnviar,
  enviadoEn: number,
): void {
  escribirBorrador(cuenta, { envio });
  void envio.then((res) => {
    if (guardado?.borrador.envio !== envio) return;
    const { borrador } = guardado;
    poner({
      ...guardado,
      borrador: res.ok
        ? { ...VACIO, envio }
        : { ...borrador, envio: null, enDuda: dudaTrasEnviar(borrador.enDuda, res, enviado, enviadoEn) },
    });
  });
}

/** La lista que acaba de llegar puede traer el aviso en duda. */
export function anotarSiSalio(reportes: readonly Reporte[]): void {
  if (!guardado) return;
  const { borrador, vence } = guardado;
  const { enDuda, envio } = borrador;
  if (!enDuda || enDuda.salio || envio) return;
  const salio = reportes.find((r) => r.id === enDuda.idAviso);
  if (!salio) return;
  const conEl = { ...borrador, enDuda: { ...enDuda, salio } };
  poner({ ...guardado, borrador: vence === null ? conEl : sinLoQueSalio(conEl) });
}

/** Lo menos que pasa entre dos lecturas de la lista pedidas por la misma duda. */
export const ESPERA_ENTRE_MIRADAS_MS = 10_000;

/** Dónde se busca un aviso que quizá salió. */
const DONDE_SE_BUSCA = ["/reportar", "/mapa", "/cuenta"];

export interface Mirada {
  /** El intento por el que se leyó. */
  duda: string;
  en: number;
}

/**
 * Con un envío en duda, entrar en una de esas pantallas lee la lista en el momento, sin esperar el minuto: quien lo
 * busca y no lo ve cree que no salió. Devuelve lo que hay que anotar si toca leer, o null. Se lee una vez por entrada.
 */
export function mirarPorLaDuda(pantalla: string, anterior: Mirada | null, ahora: number): Mirada | null {
  if (!guardado || vencido(guardado) || !DONDE_SE_BUSCA.includes(pantalla)) return null;
  const { enDuda, envio } = guardado.borrador;
  if (!enDuda || enDuda.salio || envio) return null;
  const duda = `${enDuda.clave} ${enDuda.hasta}`;
  return anterior?.duda === duda && ahora - anterior.en < ESPERA_ENTRE_MIRADAS_MS ? null : { duda, en: ahora };
}

/** La persona ya vio que se publicó. */
export function olvidarEnvio(envio: Promise<ResultadoFlujo>): void {
  if (guardado?.borrador.envio === envio) poner(null);
}

/**
 * La persona borró un aviso suyo. Si era el que quedó a medio enviar, también se olvida aquí: «Publicar aviso» lo
 * volvería a publicar.
 */
export function olvidarSiSeBorro(aviso: Pick<Reporte, "id" | "categoria" | "descripcion">): void {
  if (!guardado) return;
  const { borrador } = guardado;
  const { categoria, descripcion, envio, enDuda } = borrador;
  if (envio) {
    const esEse = categoria === null || (categoria === aviso.categoria && descripcion.trim() === aviso.descripcion);
    if (esEse) poner(null);
  } else if (enDuda?.idAviso === aviso.id) {
    poner(diceLoMismo(enDuda, borrador) ? null : { ...guardado, borrador: { ...borrador, enDuda: null } });
  }
}
