"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { EtiquetaSimulado } from "@/components/ui/primitivos";
import { CONFIG } from "@/lib/config";
import { guardarZonaElegida, leerZonaElegida } from "@/lib/zona-elegida";
import { frasesDelResumen, resumirZona } from "@/lib/zona-resumen";
import { describirZona, listaDistritos } from "@/lib/zonas";

/**
 * "Tu zona": los avisos de tu distrito en los últimos 7 días.
 *
 * El distrito se elige de una lista, sin pedir el GPS; el GPS es la segunda opción y solo
 * se pide después de un toque. La elección se queda en el teléfono. Los datos son los de
 * este teléfono: mientras no haya red compartida, un "cero" no significa que no pase nada,
 * y la tarjeta lo dice.
 */
export function MiZona() {
  const { reportes, cargando } = useApp();
  const { coordenada, estado, solicitar } = useUbicacion();
  const [distrito, setDistrito] = useState<string | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [quiereGps, setQuiereGps] = useState(false);
  const [listo, setListo] = useState(false);
  const distritos = useMemo(() => listaDistritos(), []);

  useEffect(() => {
    setDistrito(leerZonaElegida());
    setListo(true);
  }, []);

  // Tras tocar "Usar mi ubicación": cuando llega la coordenada, se toma su distrito.
  const zonaDelGps = coordenada ? describirZona(coordenada) : null;
  useEffect(() => {
    if (!quiereGps || !zonaDelGps) return;
    setQuiereGps(false);
    if (zonaDelGps.distrito) {
      guardarZonaElegida(zonaDelGps.distrito);
      setDistrito(zonaDelGps.distrito);
      setCambiando(false);
    }
  }, [quiereGps, zonaDelGps]);

  const resumen = useMemo(
    // `ahora` se fija al calcular: la tarjeta se actualiza cuando cambian los avisos.
    () => (distrito ? resumirZona(reportes, distrito, Date.now()) : null),
    [reportes, distrito],
  );

  if (!listo) return <div className="tarjeta min-h-32" aria-hidden />;

  const elegir = distrito === null || cambiando;
  const fueraDeLima = quiereGps && zonaDelGps !== null && zonaDelGps.distrito === null;

  if (elegir) {
    return (
      <div className="tarjeta space-y-3 p-4">
        <div>
          <h3 className="text-sm font-semibold text-texto">¿En qué distrito vives?</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-suave">
            Así te mostramos los avisos de tu zona. Se guarda solo en tu teléfono.
          </p>
        </div>
        <label className="block">
          <span className="sr-only">Distrito</span>
          <select
            value={distrito ?? ""}
            onChange={(e) => {
              const valor = e.target.value;
              if (!valor) return;
              guardarZonaElegida(valor);
              setDistrito(valor);
              setCambiando(false);
            }}
            className="toque w-full rounded-xl border border-borde bg-superficie-alta px-3 text-sm text-texto"
          >
            <option value="">Elige tu distrito</option>
            {distritos.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            setQuiereGps(true);
            solicitar();
          }}
          disabled={estado === "buscando" || estado === "no_soportada"}
          className="toque w-full rounded-xl border border-borde text-sm font-medium text-suave disabled:opacity-60"
        >
          {estado === "buscando" && quiereGps ? "Buscando tu ubicación…" : "Usar mi ubicación"}
        </button>
        {estado === "denegada" && quiereGps ? (
          <p className="text-xs leading-relaxed text-tenue">
            Tu navegador no nos dejó usar la ubicación. Elige tu distrito de la lista.
          </p>
        ) : null}
        {fueraDeLima ? (
          <p className="text-xs leading-relaxed text-tenue">
            Todavía no cubrimos tu ciudad. {CONFIG.haySismos ? "Los sismos y los" : "Los"} teléfonos de
            emergencia sí funcionan.
          </p>
        ) : null}
        {distrito !== null ? (
          <button
            type="button"
            onClick={() => setCambiando(false)}
            className="toque w-full text-xs text-tenue underline"
          >
            Cancelar
          </button>
        ) : null}
      </div>
    );
  }

  const frases = resumen && !cargando ? frasesDelResumen(resumen, Date.now()) : [];

  return (
    <div className="tarjeta space-y-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-texto">Tu zona: {distrito}</h3>
          <p className="text-xs text-tenue">
            Últimos 7 días ·{" "}
            {CONFIG.modoRegistro === "api" ? "avisos de la red de vecinos" : "datos de este teléfono"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCambiando(true)}
          className="toque shrink-0 px-1 text-xs font-medium text-suave underline"
        >
          Cambiar zona
        </button>
      </div>

      {cargando ? (
        <p className="text-sm text-tenue">Cargando…</p>
      ) : (
        <div className="space-y-1">
          {frases.map((frase) => (
            <p key={frase} className="text-sm leading-relaxed text-texto">
              {frase}
            </p>
          ))}
        </div>
      )}

      {resumen && resumen.total === 0 && !cargando ? (
        <p className="text-xs leading-relaxed text-suave">
          {CONFIG.modoRegistro === "api"
            ? "No hay avisos de vecinos en tu zona en los últimos 7 días."
            : "Hoy solo vemos los avisos guardados en tu teléfono."}{" "}
          Que no haya avisos no significa que no pase nada. El primero puede ser el tuyo.
        </p>
      ) : null}

      <p className="text-xs leading-relaxed text-tenue">
        Mostramos tu distrito. No sabemos en qué cuadra estás.
      </p>

      {CONFIG.datosDemo ? (
        <EtiquetaSimulado titulo="Los avisos de demostración no se cuentan en este resumen." />
      ) : null}
    </div>
  );
}
