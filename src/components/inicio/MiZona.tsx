"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { BotonReintento } from "@/components/ui/BotonReintento";
import { CampoLista } from "@/components/ui/Campo";
import { EtiquetaSimulado, Tarjeta } from "@/components/ui/primitivos";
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
 * y la tarjeta lo dice. Si la lista nunca llegó, no se afirma nada de la zona (V2-092).
 */
export function MiZona() {
  const { reportes, cargando, sinLista, recargarReportes } = useApp();
  const { coordenada, estado, solicitar } = useUbicacion();
  const [distrito, setDistrito] = useState<string | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [quiereGps, setQuiereGps] = useState(false);
  const [listo, setListo] = useState(false);
  /** Solo se funde el resumen que llega después que la pantalla. «Reintentar» nunca. */
  const [esperaba] = useState(cargando);
  const entra = esperaba ? "aparecer " : "";
  const distritos = useMemo(() => listaDistritos(), []);

  useEffect(() => {
    setDistrito(leerZonaElegida());
    setListo(true);
  }, []);

  const [reintentando, setReintentando] = useState(false);
  /** Cuántas veces se reintentó: al fallar otra vez, el mensaje se vuelve a leer en voz alta. */
  const [reintentos, setReintentos] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  const esperaRespuesta = useRef(false);
  const reintentar = async () => {
    if (reintentando) return;
    esperaRespuesta.current = true;
    setReintentando(true);
    await recargarReportes();
    setReintentando(false);
    setReintentos((n) => n + 1);
  };
  // Al llegar la lista, el botón desaparece: el foco pasa al título en vez de perderse.
  useEffect(() => {
    if (!esperaRespuesta.current) return;
    esperaRespuesta.current = false;
    if (!sinLista && document.activeElement === document.body) {
      titulo.current?.focus({ preventScroll: true });
    }
  }, [sinLista, reintentos]);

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

  // El alto de la pregunta por el distrito, que es lo que ve quien entra por primera vez.
  if (!listo) return <Tarjeta como="div" relleno="ninguno" className="min-h-56" aria-hidden />;

  const elegir = distrito === null || cambiando;
  const fueraDeLima = quiereGps && zonaDelGps !== null && zonaDelGps.distrito === null;

  if (elegir) {
    return (
      <Tarjeta como="div" className="space-y-3">
        <div>
          <h3 className="text-base font-semibold text-texto">¿En qué distrito vives?</h3>
          <p className="mt-0.5 text-base leading-relaxed text-suave">
            Así te mostramos los avisos de tu zona. Se guarda solo en tu teléfono.
          </p>
        </div>
        <CampoLista
          etiqueta="Distrito"
          etiquetaOculta
          value={distrito ?? ""}
          onChange={(e) => {
            const valor = e.target.value;
            if (!valor) return;
            guardarZonaElegida(valor);
            setDistrito(valor);
            setCambiando(false);
          }}
        >
          <option value="">Elige tu distrito</option>
          {distritos.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </CampoLista>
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
          <p className="text-base leading-relaxed text-tenue">
            Tu navegador no nos dejó usar la ubicación. Elige tu distrito de la lista.
          </p>
        ) : null}
        {(estado === "error" && quiereGps) || estado === "no_soportada" ? (
          <p role="status" className="text-base leading-relaxed text-tenue">
            {estado === "error" ? "No pudimos saber dónde estás." : "Este navegador no puede dar tu ubicación."}{" "}
            Elige tu distrito de la lista.
          </p>
        ) : null}
        {fueraDeLima ? (
          <p className="text-base leading-relaxed text-tenue">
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
      </Tarjeta>
    );
  }

  const frases = resumen && !cargando ? frasesDelResumen(resumen, Date.now()) : [];

  return (
    <Tarjeta como="div" className="space-y-2">
      {/* Con letra grande, «Cambiar zona» baja de renglón en vez de partir el nombre del distrito (V2-093). */}
      <div className="flex flex-wrap items-start justify-between gap-x-3">
        <div className="min-w-[min(100%,10rem)] flex-1">
          <h3 ref={titulo} tabIndex={-1} className="text-base font-semibold text-texto outline-none">
            Tu zona: {distrito}
          </h3>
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
        // Un alto intermedio entre un aviso y ninguno: al llegar, lo de abajo casi no se mueve.
        <p className="min-h-28 text-sm text-tenue">Cargando…</p>
      ) : sinLista ? (
        <>
          <p key={reintentos} role="alert" className="text-base leading-relaxed text-texto">
            No pudimos cargar los avisos. Por ahora no sabemos si hay alguno en tu zona.
          </p>
          <BotonReintento
            fallos={1}
            reintentar={() => void reintentar()}
            variante="secundario"
            textoReintentar={reintentando ? "Cargando…" : "Reintentar"}
          />
        </>
      ) : (
        <div className={`${entra}space-y-1`}>
          {frases.map((frase) => (
            <p key={frase} className="text-base leading-relaxed text-texto">
              {frase}
            </p>
          ))}
        </div>
      )}

      {resumen && resumen.total === 0 && !cargando && !sinLista ? (
        <p className={`${entra}text-base leading-relaxed text-suave`}>
          {CONFIG.modoRegistro === "api"
            ? "No hay avisos de vecinos en tu zona en los últimos 7 días."
            : "Hoy solo vemos los avisos guardados en tu teléfono."}{" "}
          Que no haya avisos no significa que no pase nada. El primero puede ser el tuyo.
        </p>
      ) : null}

      <p className="text-base leading-relaxed text-tenue">
        Mostramos tu distrito. No sabemos en qué cuadra estás.
      </p>

      {CONFIG.datosDemo ? (
        <EtiquetaSimulado titulo="Los avisos de demostración no se cuentan en este resumen." />
      ) : null}
    </Tarjeta>
  );
}
