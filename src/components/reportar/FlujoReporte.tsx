"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { LIMITES_ANTISYBIL } from "@/lib/antisybil";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { HospitalesCercanos } from "@/components/emergencia/HospitalesCercanos";
import { LlamadaUrgente } from "@/components/emergencia/LlamadaUrgente";
import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";
import { useApp } from "@/components/proveedores/AppProvider";
import { CabeceraResultado } from "@/components/reportar/CabeceraResultado";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { Icono } from "@/components/ui/Icono";
import { Aviso, Dato, EtiquetaSimulado } from "@/components/ui/primitivos";
import { CATEGORIAS, esIdCategoria, obtenerCategoria, tinte } from "@/lib/categorias";
import { CONFIG } from "@/lib/config";
import { TEXTO_ETAPA, type EtapaFlujo, type ResultadoFlujo } from "@/lib/flujo-reporte";
import { abreviarHash } from "@/lib/formato";
import { formatearCoordenada } from "@/lib/geo";
import { limpiarYComprimirImagen } from "@/lib/imagen";
import type { Coordenada, IdCategoria } from "@/lib/tipos";
import { PASOS_PARA_ACTIVAR_UBICACION } from "@/lib/circulo-compartir";
import { describirZona, listaDistritos } from "@/lib/zonas";

/**
 * Flujo de reporte en tres pasos (ADR-011).
 *
 * Regla de diseno: nada obligatorio salvo la categoria y la ubicacion. Si alguien
 * esta reportando algo que esta pasando ahora, cada campo obligatorio de mas es
 * una razon para cerrar la app.
 *
 * Las etapas que se muestran mientras se envia son las reales del pipeline
 * (validar, subir la foto, guardar en el registro), no una animacion de relleno.
 */

type Paso = "categoria" | "detalle" | "enviando" | "resultado";

/**
 * Punto de respaldo para probar la demo en un escritorio sin GPS. Solo se ofrece con los
 * datos de demo activos (NEXT_PUBLIC_DATOS_DEMO=1): sin ellos, un vecino cuyo GPS falla
 * podría publicar un aviso en un punto ficticio que la red tomaría por real.
 */
const UBICACION_DEMO: Coordenada = { lat: -11.9762, lng: -76.9941 };

/** Un ejemplo de cada categoría para el cuadro de texto: el mismo para todas confundía (V1-007). */
const EJEMPLO_DE_TEXTO: Partial<Record<IdCategoria, string>> = {
  actividad_sospechosa: "Dos personas en moto dando vueltas a la cuadra…",
  infraestructura: "Un poste caído o un hueco grande en la pista…",
  sismo_sentido: "Cuenta qué sentiste y dónde estabas…",
};

export function FlujoReporte() {
  const { enviarReporte } = useApp();
  const { coordenada: ubicacionCompartida, precisionM: precisionCompartida } = useUbicacion();

  // El panel comunitario de sismos enlaza a /reportar?categoria=sismo_sentido para que
  // "Yo tambien lo senti" sea un solo toque. Se valida contra el catalogo: un parametro
  // inventado en la URL no puede crear una categoria que no existe.
  const parametros = useSearchParams();
  const preseleccion = parametros.get("categoria");
  const categoriaPrevia =
    preseleccion !== null && esIdCategoria(preseleccion) && preseleccion !== "sismo_sentido"
      ? preseleccion
      : null;

  const [paso, setPaso] = useState<Paso>(categoriaPrevia ? "detalle" : "categoria");
  const [categoria, setCategoria] = useState<IdCategoria | null>(categoriaPrevia);
  const [descripcion, setDescripcion] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null);
  /** La foto se esta limpiando y comprimiendo (ADR-056). */
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const [coordenada, setCoordenada] = useState<Coordenada | null>(null);
  /** Radio de incertidumbre que reporta el navegador, en metros. */
  const [precisionM, setPrecisionM] = useState<number | null>(null);
  const [zonaManual, setZonaManual] = useState<string | null>(null);
  const [estadoGps, setEstadoGps] = useState<"inactivo" | "buscando" | "listo" | "error">(
    "inactivo",
  );
  const [etapa, setEtapa] = useState<EtapaFlujo>("validando");
  const [resultado, setResultado] = useState<ResultadoFlujo | null>(null);

  const inputArchivo = useRef<HTMLInputElement>(null);

  const pedirUbicacion = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setEstadoGps("error");
      return;
    }
    setEstadoGps("buscando");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoordenada({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        // La precision la reporta el navegador. En un telefono con GPS son metros;
        // en una laptop, que se ubica por wifi o IP, pueden ser kilometros — y ahi el
        // distrito detectado no va a ser el correcto por mas fina que sea nuestra lista.
        // Mostrarla es lo que permite al vecino saber si puede confiar en el resultado.
        setPrecisionM(Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null);
        setEstadoGps("listo");
      },
      () => setEstadoGps("error"),
      // maximumAge: 0 evita que el navegador reutilice una posicion vieja y ya invalida.
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }, []);

  // Al cambiar de paso el contenido anterior desaparece: el foco pasa al paso nuevo para que
  // el teclado y el lector de pantalla no vuelvan al inicio de la página (V1-028).
  const primerPaso = useRef(true);
  useEffect(() => {
    if (primerPaso.current) {
      primerPaso.current = false;
      return;
    }
    document.getElementById("paso-reporte")?.focus({ preventScroll: false });
  }, [paso]);

  useEffect(() => {
    if (paso !== "detalle" || estadoGps !== "inactivo") return;

    // Si el proveedor compartido ya tiene una posicion reciente, se muestra al instante
    // y aun asi se pide una lectura fresca: en una emergencia, esperar al GPS con la
    // pantalla en blanco es justo lo que hace que la gente cierre la app.
    if (ubicacionCompartida) {
      setCoordenada(ubicacionCompartida);
      setPrecisionM(precisionCompartida);
      setEstadoGps("listo");
    }
    pedirUbicacion();
  }, [estadoGps, paso, pedirUbicacion, precisionCompartida, ubicacionCompartida]);

  useEffect(() => {
    if (!archivo) {
      setVistaPrevia(null);
      return;
    }
    const url = URL.createObjectURL(archivo);
    setVistaPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  const reiniciar = () => {
    setPaso("categoria");
    setCategoria(null);
    setDescripcion("");
    setArchivo(null);
    setErrorFoto(null);
    setCoordenada(null);
    setPrecisionM(null);
    setZonaManual(null);
    setEstadoGps("inactivo");
    setResultado(null);
  };

  const enviar = async () => {
    if (!categoria || !coordenada) return;
    setPaso("enviando");
    setEtapa("validando");

    const res = await enviarReporte(
      {
        categoria,
        descripcion,
        coordenada,
        archivo,
        zonaNombreManual: zonaManual,
      },
      setEtapa,
    );

    // Confirmacion fisica: en la calle la persona puede haber bajado el telefono o estar
    // mirando la situacion en vez de la pantalla. Dos pulsos si salio, uno largo si no.
    // navigator.vibrate no existe en iOS Safari; por eso nunca es la unica senal.
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(res.ok ? [40, 60, 40] : 180);
    }

    setResultado(res);
    setPaso("resultado");
  };

  // --- Paso 1: categoria ----------------------------------------------------

  if (paso === "categoria") {
    return (
      <div
        id="paso-reporte"
        tabIndex={-1}
        role="group"
        aria-label="Paso 1: elige qué está pasando"
        className="space-y-3 px-4 outline-none"
      >
        <LlamadaUrgente />
        <p className="text-sm text-suave">¿Qué está pasando?</p>
        {/*
          sismo_sentido ya no se reporta a mano (ADR-042): el sismo llega del IGP y el
          vecino responde la intensidad desde la alarma. La categoria se conserva en
          categorias.ts porque el backend usa el mismo indice.
        */}
        {CATEGORIAS.filter((c) => c.id !== "sismo_sentido").map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              // Si lo escrito venia de un chip de la categoria anterior, se limpia: si no,
              // "Robo en curso" acabaria publicado como descripcion de un poste sin luz.
              // Lo que la persona escribio a mano se respeta.
              if (categoria && obtenerCategoria(categoria).sugerencias.includes(descripcion)) {
                setDescripcion("");
              }
              setCategoria(c.id);
              setPaso("detalle");
            }}
            className="tarjeta flex w-full flex-wrap items-start gap-3.5 p-4 text-left transition motion-safe:active:scale-[0.99]"
          >
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
              style={{ backgroundColor: tinte(c.color, 12), color: c.color }}
            >
              <Icono nombre={c.icono} className="h-6 w-6" />
            </span>
            <span className="min-w-[min(100%,9rem)] flex-1 [overflow-wrap:break-word]">
              <span className="block text-base font-semibold text-texto">{c.nombre}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-suave">
                {c.descripcionCorta}
              </span>
              <span className="mt-1.5 block text-xs leading-relaxed text-tenue">{c.ejemplos}</span>
            </span>
          </button>
        ))}

        <Aviso tono="info" icono="candado">
          Reportas con un nombre de usuario inventado (alias). Tu nombre y tu correo no se publican.
        </Aviso>
      </div>
    );
  }

  // --- Paso 2: detalle ------------------------------------------------------

  if (paso === "detalle" && categoria) {
    const cat = obtenerCategoria(categoria);
    const listoParaEnviar = coordenada !== null;

    return (
      <div
        key="detalle"
        id="paso-reporte"
        tabIndex={-1}
        role="group"
        aria-label="Paso 2: cuenta qué viste"
        className="paso-entra space-y-4 px-4 outline-none"
      >
        <button
          type="button"
          onClick={() => setPaso("categoria")}
          className="toque -ml-1 inline-flex items-center gap-1.5 text-xs text-tenue"
        >
          <Icono nombre="flecha" className="h-3.5 w-3.5 rotate-180" />
          Cambiar categoría
        </button>

        <div
          className="flex items-center gap-3 rounded-xl border p-3"
          style={{
            borderColor: tinte(cat.color, 33),
            backgroundColor: tinte(cat.color, 7),
          }}
        >
          <Icono nombre={cat.icono} className="h-5 w-5" />
          <span className="text-sm font-medium">{cat.nombre}</span>
        </div>

        <div>
          <label htmlFor="descripcion" className="etiqueta-seccion mb-1.5 block">
            {categoria === "sismo_sentido" ? "Qué tan fuerte lo sentiste" : "Qué viste (opcional)"}
          </label>

          {/* Un toque en vez de teclear. En sismos hacen de escala de intensidad. */}
          <div className="mb-2 flex flex-wrap gap-1.5">
            {cat.sugerencias.map((s) => {
              const activa = descripcion === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setDescripcion(activa ? "" : s)}
                  aria-pressed={activa}
                  className="toque flex items-center rounded-full border border-borde px-3.5 text-left text-xs leading-tight transition"
                  style={
                    activa
                      ? {
                          borderColor: cat.color,
                          backgroundColor: tinte(cat.color, 12),
                          color: cat.color,
                        }
                      : undefined
                  }
                >
                  <span className={activa ? "" : "text-suave"}>{s}</span>
                </button>
              );
            })}
          </div>

          <textarea
            id="descripcion"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value.slice(0, 280))}
            rows={3}
            placeholder={EJEMPLO_DE_TEXTO[cat.id] ?? "Cuenta con pocas palabras qué pasó…"}
            className="w-full resize-none rounded-xl border border-borde bg-superficie px-3.5 py-3 text-sm text-texto placeholder:text-tenue focus:border-marca/60 focus:outline-none"
          />
          <p className="mt-1 text-right text-xs text-tenue">{descripcion.length}/280</p>
        </div>

        <div>
          <span className="etiqueta-seccion mb-1.5 block">Evidencia (opcional)</span>
          <input
            ref={inputArchivo}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={async (e) => {
              const crudo = e.target.files?.[0] ?? null;
              // Se vacia el input para poder reelegir la misma foto tras un error.
              e.target.value = "";
              if (!crudo) return;

              setErrorFoto(null);
              setProcesandoFoto(true);
              try {
                // El original nunca sigue viaje (ADR-056): lo que se guarda, se
                // previsualiza y se sube es la copia sin EXIF/GPS y comprimida.
                setArchivo(await limpiarYComprimirImagen(crudo));
              } catch {
                setArchivo(null);
                setErrorFoto("No se pudo procesar esa imagen. Intenta con otra foto.");
              } finally {
                setProcesandoFoto(false);
              }
            }}
          />
          {vistaPrevia ? (
            <div className="relative">
              <img
                src={vistaPrevia}
                alt="Vista previa de la evidencia"
                className="w-full rounded-xl border border-borde object-cover"
              />
              <button
                type="button"
                onClick={() => setArchivo(null)}
                aria-label="Quitar foto"
                className="toque absolute right-2 top-2 grid place-items-center rounded-full bg-fondo/85 text-texto"
              >
                <Icono nombre="cerrar" className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={procesandoFoto}
              onClick={() => inputArchivo.current?.click()}
              className="toque flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-borde bg-superficie py-5 text-sm text-suave transition motion-safe:active:scale-[0.99] disabled:opacity-60"
            >
              <Icono nombre="camara" className="h-5 w-5" />
              {procesandoFoto ? "Procesando la foto…" : "Tomar o elegir una foto"}
            </button>
          )}
          {errorFoto ? (
            <p role="alert" className="mt-1.5 text-xs leading-relaxed text-alerta">
              {errorFoto}
            </p>
          ) : null}
          <p className="mt-1.5 text-xs leading-relaxed text-tenue">
            Antes de subirla, la foto se comprime y se le quitan los metadatos (ubicación GPS y
            datos del teléfono): lo único que viaja es la imagen.
          </p>
        </div>

        <div>
          <span className="etiqueta-seccion mb-1.5 block">Ubicación</span>
          <div className="tarjeta p-3.5">
            {estadoGps === "buscando" ? (
              <p className="text-sm text-suave">Buscando tu ubicación…</p>
            ) : coordenada ? (
              (() => {
                const zona = describirZona(coordenada);
                const etiqueta = zonaManual ?? zona.etiqueta;
                // El navegador se ubica por wifi o IP cuando no hay GPS: ahi el error puede
                // ser de kilometros y ningun catalogo de distritos lo puede arreglar.
                const precisionPobre = precisionM !== null && precisionM > 200;

                return (
                  <>
                    <div className="flex items-center gap-2">
                      <Icono
                        nombre="ubicacion"
                        className={`h-4 w-4 ${zona.confiable && !precisionPobre ? "text-marca" : "text-ambar"}`}
                      />
                      <span className="text-sm text-texto">{etiqueta}</span>
                      {zonaManual ? (
                        <span className="rounded-full bg-superficie-alta px-2 py-0.5 text-xs text-tenue">
                          corregido
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-1 font-mono text-xs text-tenue">
                      {formatearCoordenada(coordenada)}
                      {precisionM !== null ? ` · ±${Math.round(precisionM)} m` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-tenue">
                      Se redondea a unos 100 m antes de salir del teléfono.
                    </p>

                    {precisionPobre ? (
                      <p className="mt-2 text-xs leading-relaxed text-ambar">
                        Tu navegador te ubicó con un margen de ±{Math.round(precisionM)} m
                        (probablemente por wifi, no por GPS). El distrito de abajo puede estar mal:
                        revísalo antes de publicar.
                      </p>
                    ) : null}

                    {!zona.confiable && !zonaManual ? (
                      <p className="mt-2 text-xs leading-relaxed text-ambar">
                        Estás entre distritos. Lo detectado es una aproximación.
                      </p>
                    ) : null}

                    <label htmlFor="distrito" className="mt-3 block text-xs text-tenue">
                      Distrito (corrígelo si no es el tuyo)
                    </label>
                    <select
                      id="distrito"
                      value={zonaManual ?? zona.distrito ?? ""}
                      onChange={(e) => setZonaManual(e.target.value || null)}
                      className="toque mt-1 w-full rounded-lg border border-borde bg-superficie-alta px-3 text-sm text-texto focus:border-marca/60 focus:outline-none"
                    >
                      <option value="">Sin especificar</option>
                      {listaDistritos().map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    {zonaManual !== null && zonaManual !== zona.distrito ? (
                      <p className="mt-2 text-xs leading-relaxed text-tenue">
                        Tu aviso dirá «{zonaManual}», pero el punto en el mapa sigue siendo el de
                        tu ubicación real: así se evita publicar avisos desde lejos.
                      </p>
                    ) : null}
                  </>
                );
              })()
            ) : (
              <div className="space-y-2.5">
                <p className="text-sm text-suave">
                  {estadoGps === "error"
                    ? "No se pudo obtener el GPS (permiso denegado o navegador sin ubicación)."
                    : "Hace falta la ubicación para publicar el reporte."}
                </p>
                {estadoGps === "error" ? (
                  <p className="text-xs leading-relaxed text-tenue">
                    {PASOS_PARA_ACTIVAR_UBICACION} No publicamos avisos en un punto aproximado.
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={pedirUbicacion}
                    className="toque rounded-lg border border-borde bg-superficie-alta px-3 py-2 text-xs font-medium text-texto"
                  >
                    Reintentar GPS
                  </button>
                  {CONFIG.datosDemo ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCoordenada(UBICACION_DEMO);
                        setEstadoGps("listo");
                      }}
                      className="toque inline-flex items-center gap-1.5 rounded-lg border border-ambar/40 bg-ambar/10 px-3 py-2 text-xs font-medium text-ambar"
                    >
                      Usar ubicación de demo
                    </button>
                  ) : null}
                </div>
                {CONFIG.datosDemo ? null : (
                  <p className="text-xs leading-relaxed text-tenue">
                    Activa la ubicación de este sitio en los ajustes del navegador y toca
                    «Reintentar GPS». No publicamos avisos en un punto aproximado.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/*
          Pegajoso al fondo: con las sugerencias largas de actividad sospechosa, el paso 2
          pasa de 800 px y el boton quedaba ~200 px por debajo del pliegue, fuera del
          alcance del pulgar. Se ancla por encima de la barra de pestanas.
        */}
        <div className="sticky bottom-[calc(var(--alto-barra)+env(safe-area-inset-bottom,0px)+0.5rem)] z-10 -mx-4 bg-fondo px-4 pb-2 pt-3">
          <button
            type="button"
            disabled={!listoParaEnviar}
            onClick={() => void enviar()}
            className="toque flex w-full items-center justify-center gap-2 rounded-2xl bg-marca py-4 text-base font-semibold text-sobre-marca shadow-lg shadow-marca/20 accion-inmediata disabled:bg-superficie-alta disabled:text-tenue disabled:shadow-none"
          >
            <Icono nombre="reportar" className="h-5 w-5" />
            {/* El boton explica por que esta apagado, en vez de quedarse gris y mudo. */}
            {listoParaEnviar
              ? "Publicar reporte"
              : estadoGps === "buscando"
                ? "Buscando tu ubicación…"
                : "Falta la ubicación"}
          </button>
        </div>
      </div>
    );
  }

  // --- Paso 3: enviando -----------------------------------------------------

  if (paso === "enviando") {
    const etapas: EtapaFlujo[] = archivo
      ? ["validando", "subiendo_evidencia", "guardando"]
      : ["validando", "guardando"];
    const indiceActual = etapas.indexOf(etapa);

    return (
      <div
        id="paso-reporte"
        tabIndex={-1}
        role="group"
        aria-label="Enviando tu reporte"
        className="space-y-4 px-4 outline-none"
      >
        <p className="text-sm text-suave">Publicando tu reporte…</p>
        {/* Region viva: los cambios de etapa se anuncian a quien usa lector de pantalla. */}
        <ol className="space-y-2.5" role="status" aria-live="polite">
          {etapas.map((e, i) => {
            const hecha = indiceActual > i || etapa === "listo";
            const activa = indiceActual === i && etapa !== "listo";
            return (
              <li key={e} className="flex items-center gap-3">
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs ${
                    hecha
                      ? "border-marca bg-marca text-sobre-marca"
                      : activa
                        ? "border-marca text-marca"
                        : "border-borde text-tenue"
                  }`}
                >
                  {hecha ? <Icono nombre="check" className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className={`text-sm ${activa || hecha ? "text-texto" : "text-tenue"}`}>
                  {TEXTO_ETAPA[e]}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  // --- Paso 4: resultado ----------------------------------------------------

  if (paso === "resultado" && resultado) {
    if (!resultado.ok) {
      // Un fallo de red se puede reintentar; un limite anti-Sybil dura minutos, asi que
      // ahi prometer un reintento seria mentir. Lo que sirve en ambos casos es no perder
      // el borrador: volver al paso 2 conserva foto, texto y ubicacion.
      const esFalloTecnico = ["error", "error_interno", "sin_conexion"].includes(resultado.codigo);
      const esLimite = ["limite_horario", "zona_en_espera", "limite_tasa"].includes(
        resultado.codigo,
      );

      return (
        <div
          key="resultado"
          id="paso-reporte"
          tabIndex={-1}
          role="group"
          aria-label="No se publicó el reporte"
          className="paso-entra space-y-4 px-4 pt-2 outline-none"
        >
          <div role="alert">
            <Aviso tono="alerta" icono="alerta">
              {resultado.mensaje}
            </Aviso>
          </div>
          {!esFalloTecnico ? (
            <>
              {esLimite ? (
                <p className="text-xs leading-relaxed text-tenue">
                  Este límite evita que una sola cuenta inunde la red. Lo aplica el servidor, no
                  solo la app.
                </p>
              ) : null}
              {/* La espera no aplica a una llamada: quien está en peligro ve cómo pedir ayuda. */}
              <section className="space-y-2" aria-label="Si es urgente, llama">
                <h2 className="etiqueta-seccion">Si es urgente, llama ahora</h2>
                <LlamarEmergencia />
                <p className="text-xs leading-relaxed text-tenue">
                  La espera es solo para publicar avisos en la app. Una llamada no tiene espera.
                </p>
              </section>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setResultado(null);
              setPaso("detalle");
              if (esFalloTecnico) void enviar();
            }}
            className="toque w-full rounded-xl bg-marca text-sm font-semibold text-sobre-marca accion-inmediata"
          >
            {esFalloTecnico ? "Reintentar" : "Volver a mi reporte"}
          </button>
          {archivo !== null || descripcion.trim() !== "" ? (
            <p className="text-center text-xs leading-relaxed text-tenue">
              {archivo !== null && descripcion.trim() !== ""
                ? "Tu foto y lo que escribiste siguen guardados."
                : archivo !== null
                  ? "Tu foto sigue guardada."
                  : "Lo que escribiste sigue guardado."}
            </p>
          ) : null}

          <button
            type="button"
            onClick={reiniciar}
            className="toque w-full rounded-xl border border-borde py-3 text-sm font-medium text-suave"
          >
            Empezar un reporte nuevo
          </button>
        </div>
      );
    }

    const { reporte } = resultado;
    const cat = obtenerCategoria(reporte.categoria);
    const soloLocal = reporte.registro.simulado;

    return (
      <div
        key="resultado"
        id="paso-reporte"
        tabIndex={-1}
        role="group"
        aria-label="Tu reporte se guardó"
        className="paso-entra space-y-5 px-4 pt-2 outline-none"
      >
        <CabeceraResultado soloLocal={soloLocal} zonaNombre={reporte.zonaNombre} />

        {cat.urgente ? (
          <section className="space-y-2">
            <h2 className="etiqueta-seccion">¿Necesitas ayuda ahora?</h2>
            <LlamarEmergencia />
            <HospitalesCercanos />

            <p className="text-xs leading-relaxed text-tenue">
              La app todavía no avisa a la policía ni al serenazgo por ti. Si es urgente, llama al
              105, 116 o 106.
            </p>
          </section>
        ) : null}

        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="etiqueta-seccion">Tu reporte</h2>
            {reporte.registro.simulado ? (
              <EtiquetaSimulado titulo="Se guardó solo en este teléfono: aún no se comparte con otros vecinos" />
            ) : null}
          </div>
          <div className="tarjeta divide-y divide-borde px-4 py-1">
            <Dato etiqueta="Categoría" valor={cat.nombre} />
            {reporte.evidencia ? <Dato etiqueta="Foto" valor="Adjunta" /> : null}
          </div>
          {/* El número y el código son para quien audita; el vecino no los necesita a la vista (V2-007). */}
          <details className="tarjeta mt-2">
            <summary className="toque flex cursor-pointer items-center px-4 text-sm font-semibold text-texto">
              Datos del registro
            </summary>
            <div className="divide-y divide-borde border-t border-borde px-4 py-1">
              <Dato etiqueta="Registro" valor={`n.° ${reporte.registro.secuencia}`} />
              <Dato etiqueta="Código del reporte" valor={abreviarHash(reporte.contentHash)} mono />
            </div>
          </details>
        </section>

        {/* Un reporte que no salió del teléfono no lo puede confirmar nadie. */}
        {soloLocal ? null : (
          <section>
            <h2 className="etiqueta-seccion mb-2">Confirmaciones</h2>
            <div className="tarjeta p-4">
              <p className="text-sm leading-relaxed text-texto">
                {reporte.corroboraciones === 0
                  ? "Todavía nadie lo confirmó."
                  : reporte.corroboraciones === 1
                    ? "1 vecino ya lo confirmó."
                    : `${reporte.corroboraciones} vecinos ya lo confirmaron.`}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-suave">
                Otro vecino puede confirmarlo si está a menos de{" "}
                {LIMITES_ANTISYBIL.radioCorroboracionM} m del hecho.
              </p>
            </div>
          </section>
        )}

        <div className="flex gap-2">
          <Link
            href="/mapa"
            className="toque flex flex-1 items-center justify-center rounded-xl bg-superficie-alta px-3 py-3 text-center text-sm font-medium text-texto"
          >
            Ver en el mapa
          </Link>
          <button
            type="button"
            onClick={reiniciar}
            className="toque flex-1 rounded-xl border border-borde px-3 py-3 text-sm font-medium text-suave"
          >
            Otro reporte
          </button>
        </div>
      </div>
    );
  }

  return null;
}
