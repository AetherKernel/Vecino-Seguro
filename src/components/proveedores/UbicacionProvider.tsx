"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  UBICACION_INICIAL,
  crearSeguidorDeUbicacion,
  type UbicacionDelTelefono,
} from "@/lib/seguidor-ubicacion";

/**
 * Ubicacion actual del vecino (ADR-023).
 *
 * Es DELIBERADAMENTE independiente del login: saber donde estas no tiene nada que ver
 * con tener cuenta, y el producto promete que se puede usar todo sin registrarse. Este
 * proveedor vive fuera de la sesion y nunca la consulta.
 *
 * Este proveedor no envia la posicion: solo la mantiene en memoria para que el mapa y el
 * inicio la muestren. Quien acepta compartir con su Circulo la envia exacta y cifrada
 * (CirculoProvider); lo que se envia en un reporte se captura aparte,
 * fresco, en el momento de reportar (src/components/reportar/FlujoReporte.tsx).
 *
 * Sobre el permiso: no se pide solo al abrir la app. Un navegador que recibe la peticion
 * sin que el usuario haya hecho nada suele bloquearla para siempre. Aqui se consulta
 * primero el estado del permiso —que no genera ventana— y solo si YA estaba concedido se
 * empieza a seguir la posicion. Si no, se espera a que la persona lo pida.
 */

interface EstadoUbicacionApp extends UbicacionDelTelefono {
  /** Pide una lectura suelta para saber si el GPS sigue vivo. No abre ninguna ventana. */
  comprobar: () => void;
  /** Pide el permiso y empieza a seguir la posicion. Requiere gesto del usuario. */
  solicitar: () => void;
}

const Contexto = createContext<EstadoUbicacionApp | null>(null);

const gpsDelNavegador = () =>
  typeof navigator !== "undefined" && "geolocation" in navigator ? navigator.geolocation : null;

export function UbicacionProvider({ children }: { children: ReactNode }) {
  const [ubicacion, setUbicacion] = useState<UbicacionDelTelefono>(UBICACION_INICIAL);
  const [seguidor] = useState(() =>
    crearSeguidorDeUbicacion({ gps: gpsDelNavegador, alCambiar: setUbicacion }),
  );

  // Al montar: si el permiso YA estaba concedido, se sigue la posicion sin preguntar nada.
  // Consultar el estado del permiso no abre ninguna ventana.
  useEffect(() => {
    let vigente = true;
    let permiso: PermissionStatus | null = null;
    const alCambiar = () => {
      if (permiso) seguidor.permisoCambio(permiso.state);
    };

    const revisar = async () => {
      if (!gpsDelNavegador()) {
        seguidor.seguir();
        return;
      }
      if (!("permissions" in navigator)) return;

      try {
        permiso = await navigator.permissions.query({ name: "geolocation" });
        if (!vigente) return;
        permiso.addEventListener("change", alCambiar);
        seguidor.permisoAlAbrir(permiso.state);
      } catch {
        // Navegador sin Permissions API: se queda inactiva hasta que la persona lo pida.
      }
    };

    void revisar();
    return () => {
      vigente = false;
      permiso?.removeEventListener("change", alCambiar);
      seguidor.detener();
    };
  }, [seguidor]);

  const valor = useMemo<EstadoUbicacionApp>(
    () => ({ ...ubicacion, comprobar: seguidor.comprobar, solicitar: seguidor.seguir }),
    [seguidor, ubicacion],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useUbicacion(): EstadoUbicacionApp {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error("useUbicacion debe usarse dentro de <UbicacionProvider>");
  return ctx;
}
