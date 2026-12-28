import type { EstadoDeLaUbicacion } from "./circulo-compartir";
import type { Coordenada } from "./tipos";

/**
 * Sigue la ubicación del teléfono y dice cuánto vale lo que sabe (ADR-138). Sin React: recibe el GPS
 * del navegador y avisa de cada cambio, así que se prueba con uno de mentira.
 */
export interface UbicacionDelTelefono {
  coordenada: Coordenada | null;
  /** Radio de incertidumbre en metros que reporta el navegador. */
  precisionM: number | null;
  estado: EstadoDeLaUbicacion;
  actualizadoEn: number | null;
  /**
   * Desde cuándo el GPS falla sin dar otra lectura; null si no falla, 0 si se quitó el permiso.
   * `coordenada` se conserva para el mapa, así que por sí sola no dice dónde está el teléfono ahora.
   */
  sinLecturaDesde: number | null;
  /** El navegador dijo que el permiso está dado, o ya entregó una lectura. */
  permitida: boolean;
}

export const UBICACION_INICIAL: UbicacionDelTelefono = {
  coordenada: null,
  precisionM: null,
  estado: "inactiva",
  actualizadoEn: null,
  sinLecturaDesde: null,
  permitida: false,
};

const OPCIONES: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 12_000,
  maximumAge: 15_000,
};

/** La lectura suelta tiene que ser nueva: una guardada diría que el GPS funciona estando apagado. */
const OPCIONES_COMPROBAR: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 18_000,
  maximumAge: 0,
};

type Gps = Pick<Geolocation, "watchPosition" | "clearWatch" | "getCurrentPosition">;

export function crearSeguidorDeUbicacion({
  gps,
  alCambiar,
}: {
  /** null si el navegador no tiene GPS. Se pide al usarlo: en el servidor no existe. */
  gps: () => Gps | null;
  alCambiar: (ubicacion: UbicacionDelTelefono) => void;
}) {
  let actual = UBICACION_INICIAL;
  let vigilancia: number | null = null;
  /** Lo último que dijo el navegador sobre el permiso; null si no lo dice. */
  let permiso: PermissionState | null = null;
  /** La vigilancia ya dio una lectura: el permiso vale aunque el navegador siga diciendo «preguntar». */
  let yaLeyo = false;

  const cambiar = (cambio: Partial<UbicacionDelTelefono>) => {
    actual = { ...actual, ...cambio };
    alCambiar(actual);
  };

  const alRecibir = (pos: GeolocationPosition) => {
    // Una lectura que venía en camino cuando se quitó el permiso no lo devuelve.
    if (vigilancia === null) return;
    yaLeyo = true;
    cambiar({
      coordenada: { lat: pos.coords.latitude, lng: pos.coords.longitude },
      precisionM: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
      actualizadoEn: Date.now(),
      sinLecturaDesde: null,
      permitida: true,
      estado: "lista",
    });
  };

  const detener = () => {
    if (vigilancia !== null) gps()?.clearWatch(vigilancia);
    vigilancia = null;
    yaLeyo = false;
  };

  // Se suelta la vigilancia: si la persona activa el permiso y vuelve a tocar, `seguir` tiene que
  // poder empezar otra (V1-002, V1-009). Con ella viva se quedaba sin hacer nada.
  const sinPermiso = (estado: "denegada" | "inactiva") => {
    detener();
    cambiar({ sinLecturaDesde: 0, estado, permitida: false });
  };

  const alFallar = (error: GeolocationPositionError) => {
    // De una vigilancia ya soltada: lo que pasó con el permiso ya está dicho.
    if (vigilancia === null) return;
    if (error.code === error.PERMISSION_DENIED) {
      sinPermiso("denegada");
      return;
    }
    // Cuenta desde el primer fallo: los siguientes no renuevan el plazo.
    cambiar({ sinLecturaDesde: actual.sinLecturaDesde ?? Date.now(), estado: "error" });
  };

  /** Empieza a seguir la posición. Si falta el permiso, el navegador lo pide. */
  const seguir = () => {
    const aparato = gps();
    if (!aparato) {
      cambiar({ estado: "no_soportada" });
      return;
    }
    if (vigilancia !== null) {
      if (actual.estado !== "error") return;
      // Se pide otra vez después de un fallo: se empieza de nuevo, para que se vea que está buscando (V2-096).
      aparato.clearWatch(vigilancia);
    }
    if (actual.estado !== "lista") cambiar({ estado: "buscando" });
    // watchPosition en vez de getCurrentPosition: la posición se mantiene al día mientras la persona
    // camina, que es lo que se espera de «mi ubicación actual».
    vigilancia = aparato.watchPosition(alRecibir, alFallar, OPCIONES);
  };

  return {
    seguir,
    detener,
    /**
     * Pide una lectura suelta: si llega, el GPS funciona; si no, falla y empieza a contar. No abre la
     * ventana del permiso: sin vigilancia, o con el permiso todavía por responder, no hace nada.
     */
    comprobar: () => {
      if (vigilancia === null || (permiso !== "granted" && !yaLeyo)) return;
      gps()?.getCurrentPosition(alRecibir, alFallar, OPCIONES_COMPROBAR);
    },
    /** Lo que dice el navegador del permiso al abrir la app. */
    permisoAlAbrir: (estado: PermissionState) => {
      permiso = estado;
      if (estado === "granted") {
        cambiar({ permitida: true });
        seguir();
      }
      if (estado === "denied") cambiar({ estado: "denegada" });
    },
    /** No todos los navegadores avisan a la vigilancia cuando el permiso cambia con la app abierta. */
    permisoCambio: (estado: PermissionState) => {
      permiso = estado;
      if (estado === "granted") {
        cambiar({ permitida: true });
        seguir();
      } else if (estado === "denied") sinPermiso("denegada");
      // «Preguntar» también es haberlo quitado, si lo había. Se muestra el botón para permitirla.
      else if (vigilancia !== null || actual.estado === "denegada") sinPermiso("inactiva");
    },
  };
}
