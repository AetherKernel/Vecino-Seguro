import type { RefObject } from "react";
import type { Coordenada, Reporte } from "@/lib/tipos";

/** Contacto del círculo de cuidado dibujado en el mapa. */
export interface ContactoEnMapa {
  id: string;
  nombre: string;
  coordenada: Coordenada;
  /** Hay un reporte reciente dentro de su radio de aviso. */
  enRiesgo: boolean;
  radioAvisoM: number;
  /** Cuánto puede fallar su ubicación, solo si es amplio: se dibuja en lugar del radio de aviso (V2-161). */
  margenM: number | null;
}

/**
 * Lo que recibe cada implementación del mapa (MapLibre y el de respaldo con Leaflet): la
 * pantalla las intercambia sin que ninguna lo note.
 */
export interface PropsMapa {
  reportes: Reporte[];
  centro: Coordenada;
  zoom: number;
  /** El aviso abierto. */
  seleccionado: string | null;
  /** El que se ve más grande: el abierto o, al cerrarlo, el último que se abrió. */
  marcado: string | null;
  /** El de la fila que se señala con el ratón o el teclado. */
  senalado: string | null;
  /** Los filtros que van encima del mapa: la cámara no cuenta la parte que tapan. */
  filtros: RefObject<HTMLElement | null>;
  posicionUsuario: Coordenada | null;
  contactos?: ContactoEnMapa[];
  /** Radio de incertidumbre del GPS, para dibujarlo en vez de fingir precisión. */
  precisionUsuarioM?: number | null;
  /** Cambia para forzar un nuevo vuelo aunque el destino sea el mismo. */
  intento: number;
  /** `porUsuario`: el movimiento lo hizo la persona (gesto o botones), no un vuelo de la pantalla. */
  onMover: (centro: Coordenada, zoom: number, porUsuario?: boolean) => void;
  onSeleccionar: (id: string) => void;
  /** Se tocó un grupo con estos avisos. Devuelve si la pantalla los muestra: si no, el mapa se acerca. */
  onGrupo: (ids: string[]) => boolean;
  /** El punto bajo el ratón; `null` al salir. */
  onApuntar: (id: string | null) => void;
  /**
   * Tras cada movimiento o cambio de avisos o familiares: si no queda ningún aviso en la parte del mapa que se ve,
   * y si algún familiar está abajo, donde van las pastillas.
   */
  onVista: (sinAvisos: boolean, familiarAbajo: boolean) => void;
  /** Solo MapLibre: el mapa base no se pudo cargar. */
  onFallo?: (motivo: string) => void;
  /** Cuando el mapa base ya dibujó (también si llega tarde, después de un fallo). */
  onListo?: () => void;
}
