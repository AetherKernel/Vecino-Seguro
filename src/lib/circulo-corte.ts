import type { OtorgamientoCirculo } from "./circulo-vinculos";

/**
 * Dejar de compartir de verdad: el teléfono deja de enviar al momento, pero el último punto sigue en
 * el canal hasta que alguien lo borre. Aquí vive el único reintento, para todos los sitios que cortan.
 *
 * Sin React ni red: recibe cómo cortar, así que se prueba con tiempos falsos.
 */

/** Un corte que el canal todavía no confirmó. Se muestra con nombre mientras se insiste. */
export interface CortePendiente {
  vinculoId: string;
  alias: string;
}

/** Un envío perdido llega en segundos o no llega: después de esto ya no se le espera. */
const DUDA_MS = 60_000;

/** Se insiste lo que el último punto puede seguir viéndose (`FRESCURA_UBICACION_MS`), no más. */
export const REINTENTO_DE_CORTE = { esperaMs: 20_000, duracionMs: 15 * 60_000 } as const;

export const textoCorteSinConfirmar = (alias: string): string =>
  `Tu teléfono ya no le envía tu ubicación a ${alias}, pero no pudimos confirmar el corte: si ya le había llegado tu ubicación, puede seguir viendo el último punto unos 15 minutos. Lo seguimos intentando mientras tengas la app abierta.`;

interface Dependencias {
  /**
   * Pide el corte al canal. true = confirmado. `dudoso` avisa de que justo antes salió un envío del
   * que no se supo el final y que todavía podría llegar; se retira al pasar `DUDA_MS`. No debe lanzar.
   */
  cortar: (otorgamiento: OtorgamientoCirculo, dudoso: boolean) => Promise<boolean>;
  /** La persona volvió a aceptar ese código después: ya no hay nada que cortar. */
  aceptadoDeNuevo: (otorgamiento: OtorgamientoCirculo) => boolean;
  alCambiar: (pendientes: readonly CortePendiente[]) => void;
}

/**
 * Devuelve la función que corta un vínculo. Si el canal no lo confirma, insiste sola. Cada vínculo va
 * por su cuenta, y pedir otra vez el mismo corte reemplaza al reintento anterior en vez de sumarse.
 */
export function crearCortes({ cortar, aceptadoDeNuevo, alCambiar }: Dependencias) {
  const turnos = new Map<string, symbol>();
  let pendientes: readonly CortePendiente[] = [];

  const publicar = (siguientes: readonly CortePendiente[]) => {
    pendientes = siguientes;
    alCambiar(siguientes);
  };

  return async (o: OtorgamientoCirculo, dudoso = false): Promise<void> => {
    const turno = Symbol(o.vinculoId);
    turnos.set(o.vinculoId, turno);
    const esMio = () => turnos.get(o.vinculoId) === turno;
    const sinEste = () => pendientes.filter((p) => p.vinculoId !== o.vinculoId);
    const dudaHasta = Date.now() + DUDA_MS;
    const terminado = async () =>
      aceptadoDeNuevo(o) || (await cortar(o, dudoso && Date.now() < dudaHasta));

    if (!(await terminado()) && esMio()) {
      publicar([...sinEste(), { vinculoId: o.vinculoId, alias: o.aliasObservador }]);
      const hasta = Date.now() + REINTENTO_DE_CORTE.duracionMs;
      while (Date.now() < hasta) {
        await new Promise((listo) => setTimeout(listo, REINTENTO_DE_CORTE.esperaMs));
        if (!esMio() || (await terminado())) break;
      }
    }
    // Confirmado, aceptado de nuevo o pasado el plazo en que el punto podía verse.
    if (!esMio()) return;
    turnos.delete(o.vinculoId);
    if (sinEste().length < pendientes.length) publicar(sinEste());
  };
}
