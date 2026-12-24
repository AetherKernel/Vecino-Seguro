import type { Coordenada, Reporte } from "@/lib/tipos";

/** Contacto del círculo de cuidado dibujado en el mapa. */
export interface ContactoEnMapa {
  id: string;
  nombre: string;
  coordenada: Coordenada;
  /** Hay un reporte reciente dentro de su radio de aviso. */
  enRiesgo: boolean;
  radioAvisoM: number;
}

/**
 * Lo que recibe cada implementación del mapa (MapLibre y el de respaldo con Leaflet): la
 * pantalla las intercambia sin que ninguna lo note.
 */
export interface PropsMapa {
  reportes: Reporte[];
  centro: Coordenada;
  zoom: number;
  seleccionado: string | null;
  posicionUsuario: Coordenada | null;
  contactos?: ContactoEnMapa[];
  /** Radio de incertidumbre del GPS, para dibujarlo en vez de fingir precisión. */
  precisionUsuarioM?: number | null;
  /** Cambia para forzar un nuevo vuelo aunque el destino sea el mismo. */
  intento: number;
  /** `porUsuario`: el movimiento lo hizo la persona (gesto o botones), no un vuelo de la pantalla. */
  onMover: (centro: Coordenada, zoom: number, porUsuario?: boolean) => void;
  onSeleccionar: (id: string) => void;
  /** Solo MapLibre: el mapa base no se pudo cargar. */
  onFallo?: (motivo: string) => void;
  /** Cuando el mapa base ya dibujó (también si llega tarde, después de un fallo). */
  onListo?: () => void;
}
