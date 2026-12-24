import type { RespuestaMisDatos } from "./api/contrato";
import type { OtorgamientoCirculo } from "./circulo-vinculos";
import type { ReporteLocal } from "./registro/local";

/**
 * Avisos que quedaron en el teléfono al pasar al servidor. No dice que los demás no los ven: los de
 * quien usó la firma digital dejaron su huella y su zona en una red pública (ADR-104). Tampoco que son
 * de quien entró: los hechos sin cuenta pudo escribirlos otra persona del mismo teléfono.
 */
export const avisosQueQuedaronAqui = (cuantos: number): string =>
  cuantos === 1
    ? "En este teléfono hay 1 aviso de antes, hecho con tu cuenta o sin entrar con Google, que no pasó a la red de vecinos."
    : `En este teléfono hay ${cuantos} avisos de antes, hechos con tu cuenta o sin entrar con Google, que no pasaron a la red de vecinos.`;

/** Para la pantalla que ofrece la descarga: qué va del Círculo y qué no. */
export const CIRCULO_EN_MIS_DATOS =
  "Tu lista del Círculo no va en el archivo, porque tiene datos de otras personas: la ves en Círculo, en este teléfono. Sí van las fechas en que se compartió la ubicación desde este teléfono, si las hay.";

/**
 * Derecho de acceso (Ley 29733): todo lo que se guarda de la persona, listo para
 * guardarlo como archivo. Pura: recibe `ahora`, no lee el reloj.
 *
 * Del Círculo solo va lo que es de la persona: cuándo compartió su ubicación. Quedan fuera los
 * contactos (nombre, teléfono y posición son de otros), el alias de quien mira y las claves del
 * vínculo, que en un archivo descargado dejarían leer la posición a quien lo encuentre.
 */
export function archivoDeMisDatos(
  datos: RespuestaMisDatos,
  ahora: number,
  otorgamientos?: readonly OtorgamientoCirculo[],
  delTelefono: readonly ReporteLocal[] = [],
): { nombre: string; contenido: string; tipo: string } {
  const dia = new Date(ahora).toISOString().slice(0, 10);
  // `ok` es parte de la respuesta HTTP, no un dato de la persona.
  const { autorSeudonimo, reportes, corroboraciones, denuncias, consentimiento } = datos;
  const contenido = JSON.stringify(
    {
      descargadoEn: new Date(ahora).toISOString(),
      autorSeudonimo,
      reportes,
      // Sin direcciones: ni la de quien descarga ni las de quienes confirmaron.
      avisosSoloEnEsteTelefono: delTelefono.length
        ? delTelefono.map((r) => ({
            id: r.id,
            categoria: r.categoria,
            descripcion: r.descripcion,
            coordenada: r.coordenada,
            zonaNombre: r.zonaNombre,
            creadoEn: r.creadoEn,
            contentHash: r.contentHash,
            foto: r.evidencia?.miniatura ?? null,
          }))
        : undefined,
      corroboraciones,
      denuncias,
      consentimiento,
      circulo: {
        // Vacía o sin leer no se escribe: diría que nunca compartió, y pudo hacerlo desde otro teléfono.
        ubicacionCompartida: otorgamientos?.length
          ? otorgamientos.map(({ otorgadoEn, expiraEn, revocadoEn }) => ({
              otorgadoEn,
              expiraEn,
              revocadoEn,
            }))
          : undefined,
        noIncluido:
          "Tu lista de contactos del Círculo no va aquí porque tiene nombres, teléfonos y ubicaciones de otras personas. Está solo en tu teléfono, en la pestaña Círculo. Las fechas en que se compartió la ubicación son solo las guardadas en el teléfono de esta descarga: si se compartió desde otro, no aparecen aquí.",
      },
    },
    null,
    2,
  );
  return { nombre: `mis-datos-vecino-seguro-${dia}.json`, contenido, tipo: "application/json" };
}
