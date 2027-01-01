"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AvisoMasReciente } from "@/components/inicio/AvisoMasReciente";
import { PropuestaDeDistrito } from "@/components/inicio/PropuestaDeDistrito";
import { useApp } from "@/components/proveedores/AppProvider";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { BotonReintento } from "@/components/ui/BotonReintento";
import { CampoLista } from "@/components/ui/Campo";
import { EtiquetaSimulado, Tarjeta } from "@/components/ui/primitivos";
import { CONFIG } from "@/lib/config";
import { enCientos } from "@/lib/mapa/orden";
import { fraseDeMargen, puntoDemasiadoImpreciso } from "@/lib/margen-ubicacion";
import { ESPERA_PUNTO_MS, distritoPropuesto, esperandoAlGps, respuestaDelGps } from "@/lib/pedido-de-zona";
import { alCambiarZonaElegida, guardarZonaElegida, leerZonaElegida } from "@/lib/zona-elegida";
import { frasesDelResumen, resumirZona } from "@/lib/zona-resumen";
import { describirZona, listaDistritos } from "@/lib/zonas";

/**
 * "Tu zona": los avisos de tu distrito en los últimos 7 días.
 *
 * El distrito se elige de una lista, sin pedir el GPS; el GPS es la segunda opción y solo
 * se pide después de un toque. Si el permiso ya estaba dado, se propone el distrito y la persona
 * confirma o elige otro: puede estar de paso. La elección se queda en el teléfono. Los datos son los de
 * este teléfono: mientras no haya red compartida, un "cero" no significa que no pase nada,
 * y la tarjeta lo dice. Si la lista nunca llegó, no se afirma nada de la zona (V2-092).
 */
export function MiZona() {
  const { reportes, completaDesde, cargando, sinLista, recargarReportes } = useApp();
  const { coordenada, precisionM, sinLecturaDesde, estado, solicitar } = useUbicacion();
  const [distrito, setDistrito] = useState<string | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [quiereGps, setQuiereGps] = useState(false);
  /** En qué terminó el pedido al GPS, cuando no dio un distrito. */
  const [sinDistrito, setSinDistrito] = useState<"denegada" | "error" | "fuera" | "imprecisa" | null>(null);
  /** Se esperó un punto mejor y no llegó. */
  const [sinEsperarMas, setSinEsperarMas] = useState(false);
  /** El distrito salió de un punto con este margen (ADR-159). */
  const [margenDelDistrito, setMargenDelDistrito] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  /** Solo se funde el resumen que llega después que la pantalla. «Reintentar» nunca. */
  const [esperaba] = useState(cargando);
  const entra = esperaba ? "aparecer " : "";
  const distritos = useMemo(() => listaDistritos(), []);
  /** A dónde va el foco al cambiar la tarjeta: lo que se tocó desaparece (V2-164). */
  const focoPendiente = useRef<"titulo" | "titulo_quieto" | "cambiar" | null>(null);
  /** Está guardando esta tarjeta: así distingue su propio aviso del de otra. */
  const guardandoAqui = useRef(false);
  const guardarAqui = (valor: string) => {
    guardandoAqui.current = true;
    guardarZonaElegida(valor);
    guardandoAqui.current = false;
  };

  useEffect(() => {
    setDistrito(leerZonaElegida());
    setListo(true);
    // El distrito también se elige en «Hospitales y clínicas cerca» (ADR-175).
    return alCambiarZonaElegida((nuevo) => {
      setDistrito(nuevo);
      setMargenDelDistrito(null);
      if (guardandoAqui.current || nuevo === null) return;
      // Lo eligió la persona en otra tarjeta y eso gana: se deja de esperar al GPS y se cierra la pregunta,
      // sin llevarse el foco ni mover la pantalla.
      focoPendiente.current = null;
      setQuiereGps(false);
      setSinDistrito(null);
      setCambiando(false);
    });
  }, []);

  const [reintentando, setReintentando] = useState(false);
  /** Cuántas veces se reintentó: al fallar otra vez, el mensaje se vuelve a leer en voz alta. */
  const [reintentos, setReintentos] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  const botonCambiar = useRef<HTMLButtonElement>(null);
  /** Lo último sobre la lista de distritos fue una tecla, no un toque ni el ratón. */
  const conTeclado = useRef(false);
  /** Ya se guardó un distrito recorriendo la lista con el teclado: la tarjeta sigue abierta y se cierra con «Listo». */
  const [guardadoConTeclado, setGuardadoConTeclado] = useState(false);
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
  const impreciso = puntoDemasiadoImpreciso(precisionM);
  // El pedido se apaga al responder, bien o mal: una lectura que llegue después no cambia nada (V2-117).
  useEffect(() => {
    const respuesta = quiereGps
      ? respuestaDelGps(estado, zonaDelGps, sinLecturaDesde, precisionM, sinEsperarMas)
      : null;
    if (!respuesta) return;
    setQuiereGps(false);
    // El botón se apaga mientras se busca y el foco queda suelto: se recoge, salvo que la persona ya esté en otra
    // parte. La pantalla solo se mueve si la tarjeta sigue a la vista.
    const tarjeta = titulo.current?.closest(".tarjeta");
    const activo = document.activeElement;
    const libre = activo === document.body || (tarjeta?.contains(activo) ?? false);
    if ("sinDistrito" in respuesta) {
      setSinDistrito(respuesta.sinDistrito);
      if (libre) titulo.current?.focus({ preventScroll: true });
      return;
    }
    if (libre) {
      const caja = tarjeta?.getBoundingClientRect();
      focoPendiente.current = caja && caja.bottom > 0 && caja.top < window.innerHeight ? "titulo" : "titulo_quieto";
    }
    guardarAqui(respuesta.distrito);
    setDistrito(respuesta.distrito);
    setMargenDelDistrito(fraseDeMargen(precisionM));
    setCambiando(false);
  }, [quiereGps, estado, zonaDelGps, sinLecturaDesde, precisionM, sinEsperarMas]);

  // El tope corre desde que hay un punto y es demasiado impreciso; si llega uno bueno, se cancela.
  const afinando = quiereGps && impreciso && zonaDelGps !== null && estado !== "denegada";
  useEffect(() => {
    if (!afinando) return;
    const espera = window.setTimeout(() => setSinEsperarMas(true), ESPERA_PUNTO_MS);
    return () => window.clearTimeout(espera);
  }, [afinando]);

  /** La persona decide por su cuenta: se deja de esperar al GPS. */
  const dejarElGps = () => {
    setQuiereGps(false);
    setSinDistrito(null);
  };

  useEffect(() => {
    const destino = focoPendiente.current;
    if (!destino) return;
    focoPendiente.current = null;
    const elemento = destino === "cambiar" ? botonCambiar.current : titulo.current;
    elemento?.focus({ preventScroll: true });
    // Con letra grande puede quedar fuera de la pantalla.
    if (destino !== "titulo_quieto") elemento?.scrollIntoView({ block: "nearest" });
  }, [distrito, cambiando]);
  const esperando = esperandoAlGps(quiereGps, estado);
  const propuesta = quiereGps ? null : distritoPropuesto(zonaDelGps, sinLecturaDesde, precisionM);

  const resumen = useMemo(
    // `ahora` se fija al calcular: la tarjeta se actualiza cuando cambian los avisos.
    () => (distrito ? resumirZona(reportes, distrito, Date.now(), completaDesde) : null),
    [reportes, distrito, completaDesde],
  );

  // El alto de la pregunta por el distrito, que es lo que ve quien entra por primera vez.
  if (!listo) return <Tarjeta como="div" relleno="ninguno" className="min-h-56" aria-hidden />;

  const elegir = distrito === null || cambiando;
  if (distrito === null && !cambiando && propuesta !== null) {
    return (
      <PropuestaDeDistrito
        distrito={propuesta}
        margen={fraseDeMargen(precisionM)}
        onConfirmar={() => {
          focoPendiente.current = "titulo";
          guardarAqui(propuesta);
          setDistrito(propuesta);
        }}
        onElegirOtro={() => {
          focoPendiente.current = "titulo";
          setCambiando(true);
        }}
      />
    );
  }
  if (elegir) {
    return (
      // Quien ya está en la lista no la ve cambiar por una propuesta que llega tarde.
      <Tarjeta como="div" className="space-y-3" onFocus={() => setCambiando(true)}>
        <div>
          <h3 ref={titulo} tabIndex={-1} className="scroll-mt-4 text-base font-semibold text-texto outline-none">
            ¿En qué distrito vives?
          </h3>
          <p className="mt-0.5 text-base leading-relaxed text-suave">
            Así te mostramos los avisos de tu zona. Se guarda solo en tu teléfono.
          </p>
        </div>
        <CampoLista
          etiqueta="Distrito"
          etiquetaOculta
          value={distrito ?? ""}
          // Con la lista cerrada, algunos navegadores cambian el valor con cada flecha o letra.
          onKeyDown={() => {
            conTeclado.current = true;
          }}
          onPointerDown={() => {
            conTeclado.current = false;
          }}
          onChange={(e) => {
            const valor = e.target.value;
            if (!valor) return;
            dejarElGps();
            setMargenDelDistrito(null);
            guardarAqui(valor);
            setDistrito(valor);
            // Con el teclado no se cierra: la primera tecla no es la elección. No se espera a Enter porque con la
            // lista abierta el navegador puede no avisar de esa tecla.
            setGuardadoConTeclado(conTeclado.current);
            setCambiando(conTeclado.current);
            if (!conTeclado.current) focoPendiente.current = "titulo";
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
            setSinDistrito(null);
            setSinEsperarMas(false);
            setQuiereGps(true);
            solicitar();
          }}
          disabled={esperando || estado === "buscando" || estado === "no_soportada"}
          className="toque w-full rounded-xl border border-borde text-sm font-medium text-suave disabled:opacity-60"
        >
          {!esperando ? "Usar mi ubicación" : afinando ? "Buscando un punto más exacto…" : "Buscando tu ubicación…"}
        </button>
        {/* Si luego llega un punto bueno, la frase deja de ser cierta y se quita. */}
        {sinDistrito === "imprecisa" && impreciso ? (
          <p role="status" className="text-base leading-relaxed text-ambar">
            Tu ubicación falla por unos {enCientos(precisionM ?? 0)}. Elige tu distrito de la lista.
          </p>
        ) : null}
        {sinDistrito === "denegada" ? (
          <p className="text-base leading-relaxed text-tenue">
            Tu navegador no nos dejó usar la ubicación. Elige tu distrito de la lista.
          </p>
        ) : null}
        {sinDistrito === "error" || estado === "no_soportada" ? (
          <p role="status" className="text-base leading-relaxed text-tenue">
            {sinDistrito === "error" ? "No pudimos saber dónde estás." : "Este navegador no puede dar tu ubicación."}{" "}
            Elige tu distrito de la lista.
          </p>
        ) : null}
        {sinDistrito === "fuera" ? (
          <p className="text-base leading-relaxed text-tenue">
            Todavía no cubrimos tu ciudad. {CONFIG.haySismos ? "Los sismos y los" : "Los"} teléfonos de
            emergencia sí funcionan.
          </p>
        ) : null}
        {distrito !== null ? (
          <button
            type="button"
            onClick={() => {
              focoPendiente.current = guardadoConTeclado ? "titulo" : "cambiar";
              dejarElGps();
              setCambiando(false);
            }}
            className="toque w-full text-xs text-tenue underline"
          >
            {guardadoConTeclado ? "Listo" : "Cancelar"}
          </button>
        ) : null}
      </Tarjeta>
    );
  }

  const frases = resumen && !cargando ? frasesDelResumen(resumen) : [];

  return (
    <Tarjeta como="div" className="space-y-2">
      {/* Con letra grande, «Cambiar zona» baja de renglón en vez de partir el nombre del distrito (V2-093). */}
      <div className="flex flex-wrap items-start justify-between gap-x-3">
        <div className="min-w-[min(100%,10rem)] flex-1">
          <h3 ref={titulo} tabIndex={-1} className="scroll-mt-4 text-base font-semibold text-texto outline-none">
            Tu zona: {distrito}
          </h3>
          <p className="text-xs text-tenue">
            Últimos 7 días ·{" "}
            {CONFIG.modoRegistro === "api" ? "avisos de la red de vecinos" : "datos de este teléfono"}
          </p>
        </div>
        <button
          ref={botonCambiar}
          type="button"
          onClick={() => {
            focoPendiente.current = "titulo";
            setGuardadoConTeclado(false);
            setCambiando(true);
          }}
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
          {resumen?.masReciente ? <AvisoMasReciente aviso={resumen.masReciente} ahora={Date.now()} /> : null}
        </div>
      )}

      {resumen && resumen.total === 0 && !resumen.semanaIncompleta && !cargando && !sinLista ? (
        <p className={`${entra}text-base leading-relaxed text-suave`}>
          {CONFIG.modoRegistro === "api"
            ? "No hay avisos de vecinos en tu zona en los últimos 7 días."
            : "Hoy solo vemos los avisos guardados en tu teléfono."}{" "}
          Que no haya avisos no significa que no pase nada. El primero puede ser el tuyo.
        </p>
      ) : null}

      <p className="text-base leading-relaxed text-tenue">
        {margenDelDistrito
          ? `Tomamos el distrito de una ubicación aproximada: ${margenDelDistrito}. Si no es el tuyo, cámbialo arriba.`
          : "Mostramos tu distrito. No sabemos en qué cuadra estás."}
      </p>

      {CONFIG.datosDemo ? (
        <EtiquetaSimulado titulo="Los avisos de demostración no se cuentan en este resumen." />
      ) : null}
    </Tarjeta>
  );
}
