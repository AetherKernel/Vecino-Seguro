"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { usePasosDeUbicacion } from "@/components/ubicacion/usePasosDeUbicacion";
import { Boton } from "@/components/ui/Boton";
import { GrupoChips } from "@/components/ui/GrupoChips";
import { Icono } from "@/components/ui/Icono";
import { Tarjeta } from "@/components/ui/primitivos";
import { tiempoRelativo } from "@/lib/formato";
import { olvidarSismos, sismosPedidos } from "@/lib/mapa/sismos-pedidos";
import { NIVELES_INTENSIDAD, type MapaIntensidad, type ResultadoAlerta } from "@/lib/sismos-oficiales";
import type { SismoConContexto } from "./useSismosOficiales";

/**
 * Lista de sismos oficiales del IGP (ADR-042).
 *
 * Cada tarjeta responde, en este orden, las preguntas que uno se hace tras un remezon:
 * donde fue, que tan fuerte, cuando, y a que distancia estoy. Debajo va como lo sintio
 * quien usa este telefono: esa respuesta no se envia a ningun servidor.
 *
 * La magnitud manda el color. No es decoracion: es la primera lectura de la tarjeta.
 */

function colorMagnitud(magnitud: number): { texto: string; barra: string } {
  if (magnitud >= 5.5) return { texto: "text-alerta", barra: "bg-alerta" };
  if (magnitud >= 4) return { texto: "text-ambar", barra: "bg-ambar" };
  return { texto: "text-info", barra: "bg-info" };
}

/** Hora local del sismo, en formato de Lima. */
function horaLocal(epoch: number): string {
  return new Intl.DateTimeFormat("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    day: "2-digit",
    month: "short",
    hour12: false,
  }).format(new Date(epoch));
}

function BarraIntensidad({ mapa }: { mapa: MapaIntensidad }) {
  const maximo = 5;

  return (
    <div className="space-y-1.5">
      <p className="etiqueta-seccion">
        Tu respuesta, guardada en este teléfono
      </p>
      {mapa.zonas.map((z) => (
        <div key={z.zonaId} className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="w-28 max-w-full shrink-0 truncate text-xs text-suave" title={z.zonaNombre}>
            {z.zonaNombre}
          </span>
          <span className="h-2 min-w-8 flex-1 overflow-hidden rounded-full bg-superficie-alta">
            <span
              className="block h-full rounded-full bg-ambar"
              style={{ width: `${(z.gradoPromedio / maximo) * 100}%` }}
            />
          </span>
          <span className="ml-auto w-16 shrink-0 text-right text-xs tabular-nums text-tenue">
            {z.gradoPromedio} de {maximo}
          </span>
        </div>
      ))}
      <p className="text-base leading-relaxed text-tenue">
        De 1 (no se sintió) a 5 (muy fuerte). Es lo que sentiste tú, no mide el suelo, y no se
        comparte con otros vecinos.
      </p>
    </div>
  );
}

/**
 * El título de la lista. Si se llegó tocando «Último sismo en el Perú» en Inicio, la página baja hasta él, con
 * «Avisos» y «Sismos IGP» a la vista encima: en el teléfono la lista va debajo del mapa.
 */
export function TituloSismos() {
  const [pedidos] = useState(sismosPedidos);
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    olvidarSismos();
    if (!pedidos) return;
    // En el siguiente cuadro: al cambiar de pantalla la app sube la página.
    const cuadro = requestAnimationFrame(() => {
      titulo.current?.scrollIntoView({ block: "start", behavior: "instant" });
      titulo.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(cuadro);
  }, [pedidos]);

  return (
    <h2
      ref={titulo}
      tabIndex={-1}
      className="etiqueta-seccion scroll-mt-[calc(env(safe-area-inset-top,0px)+5.5rem)] outline-none"
    >
      Sismos recientes · IGP
    </h2>
  );
}

const PIDE_UBICACION = "Activa tu ubicación para saber a qué distancia quedó";
const SIN_LECTURA = "No pudimos saber dónde estás. Activa la ubicación y vuelve a tocar.";

/**
 * A qué distancia quedó. Sin ubicación, la frase es un botón que la pide (V2-194). La ubicación puede llegar cuando
 * la persona ya está en otra parte: ni la tarjeta cambia de alto ni la página se mueve (VS-99).
 */
function Distancia({ alerta }: { alerta: ResultadoAlerta }) {
  const { estado, solicitar } = useUbicacion();
  const pasos = usePasosDeUbicacion();
  /** La pidió desde esta tarjeta: lo que pase se dice aquí y no en todas. */
  const [pedida, setPedida] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const dato = useRef<HTMLDivElement>(null);
  const sinDistancia = alerta.distanciaKm === null;
  /** Se abrió con el botón: su sitio se guarda aunque luego llegue la distancia, que es más baja. */
  const [guardaSitio] = useState(sinDistancia);
  const bloqueada = pedida && sinDistancia && estado === "denegada";
  /** Ya se explicó cómo activarla: al permitirla, ese sitio también se guarda. */
  const [explicada, setExplicada] = useState(false);
  useEffect(() => {
    if (bloqueada) setExplicada(true);
  }, [bloqueada]);

  // El botón se oculta al llegar la distancia. Si tenía el foco y sigue a la vista, el foco pasa a la distancia, que
  // así se lee en voz alta. Si la persona ya está en otra parte no se le quita: la lee la línea de estado.
  useLayoutEffect(() => {
    if (sinDistancia || boton.current === null || document.activeElement !== boton.current) return;
    const caja = boton.current.getBoundingClientRect();
    if (caja.bottom <= 0 || caja.top >= window.innerHeight) return;
    dato.current?.focus({ preventScroll: true });
    setPedida(false);
  }, [sinDistancia]);

  const frase = sinDistancia ? null : `A ${alerta.distanciaKm} km de ti, hacia el ${alerta.rumbo}`;
  const buscando = pedida && estado === "buscando";
  const fallo = pedida && estado === "error";
  const enElBoton = buscando ? "Buscando tu ubicación…" : fallo ? SIN_LECTURA : PIDE_UBICACION;
  return (
    <div>
      <dt className="sr-only">Distancia</dt>
      <dd>
        <div className="grid items-start *:col-start-1 *:row-start-1">
          {guardaSitio ? (
            <button
              ref={boton}
              type="button"
              onClick={() => {
                setPedida(true);
                // Bloqueada, el navegador no vuelve a preguntar: se explica cómo activarla.
                if (estado !== "denegada") solicitar();
              }}
              className={`toque flex w-full items-center gap-2 text-left text-base text-suave ${sinDistancia ? "" : "invisible"}`}
            >
              <Icono nombre="ubicacion" className="h-3.5 w-3.5 shrink-0" />
              {/* Los textos ocupan el mismo sitio: al tocar, o si falla, no se mueve nada. */}
              <span className="grid *:col-start-1 *:row-start-1">
                {[PIDE_UBICACION, "Buscando tu ubicación…", SIN_LECTURA].map((texto) => (
                  <span key={texto} className={texto !== enElBoton ? "invisible" : buscando ? undefined : "underline"}>
                    {texto}
                  </span>
                ))}
              </span>
            </button>
          ) : null}
          {frase ? (
            <div ref={dato} tabIndex={-1} className="flex items-center gap-2 text-xs text-suave outline-none">
              <Icono nombre="ubicacion" className="h-3.5 w-3.5 shrink-0 text-tenue" />
              {frase}
            </div>
          ) : null}
        </div>
        {/* Lo que llega después del toque, para quien no lo ve. */}
        {pedida ? (
          <p role="status" className="sr-only">
            {frase ?? (fallo ? SIN_LECTURA : null)}
          </p>
        ) : null}
        {bloqueada || explicada ? (
          <p
            role={bloqueada ? "status" : undefined}
            className={`text-base leading-relaxed text-tenue ${bloqueada ? "" : "invisible"}`}
          >
            El permiso de ubicación está bloqueado. {pasos} Luego vuelve aquí.
          </p>
        ) : null}
        {pedida && estado === "no_soportada" ? (
          <p role="status" className="text-base leading-relaxed text-tenue">
            Este navegador no puede dar tu ubicación.
          </p>
        ) : null}
      </dd>
    </div>
  );
}

export function TarjetaSismo({
  entrada,
  mapa,
  onResponder,
}: {
  entrada: SismoConContexto;
  mapa: MapaIntensidad;
  onResponder: (intensidad: (typeof NIVELES_INTENSIDAD)[number]["id"]) => void;
}) {
  const { sismo, alerta, miIntensidad } = entrada;
  const color = colorMagnitud(sismo.magnitud);
  const [verMapa, setVerMapa] = useState(false);

  return (
    <Tarjeta relleno="ninguno" className="overflow-hidden">
      {/* Franja de color: la magnitud se lee antes que el texto. */}
      <span className={`block h-1 w-full ${color.barra}`} aria-hidden />

      <div className="p-4">
        <p className="text-base font-medium leading-snug text-texto">{sismo.referencia}</p>

        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2">
          <span className={`font-mono text-3xl font-semibold ${color.texto}`}>
            {sismo.magnitud.toFixed(1)}
          </span>
          <span className={`text-xs font-semibold ${color.texto}`}>{sismo.tipoMagnitud}</span>
          <span className="text-xs text-suave">
            {sismo.profundidadKm} km de profundidad
          </span>
        </div>

        <dl className="mt-3 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-suave">
            <Icono nombre="reloj" className="h-3.5 w-3.5 shrink-0 text-tenue" />
            <dt className="sr-only">Cuándo</dt>
            <dd>
              {horaLocal(sismo.ocurridoEn)} · {tiempoRelativo(sismo.ocurridoEn)}
            </dd>
          </div>

          <Distancia alerta={alerta} />

          {sismo.intensidadMaxima ? (
            <div className="flex items-center gap-2 text-xs text-suave">
              <Icono nombre="sismo" className="h-3.5 w-3.5 shrink-0 text-tenue" />
              <dt className="sr-only">Intensidad reportada por el IGP</dt>
              <dd>Intensidad {sismo.intensidadMaxima}</dd>
            </div>
          ) : null}
        </dl>

        <p className="mt-2.5 text-right text-xs text-tenue">Fuente: {sismo.fuente}</p>

        {/* --- Tu respuesta (solo en este teléfono) ------------------------ */}
        <div className="mt-3 border-t border-borde pt-3">
          {/*
            La pregunta y las cinco respuestas ocupan el mismo sitio y se ve una: al responder, los
            niveles no se mueven bajo el dedo y un doble toque no cambia la respuesta.
          */}
          <div className="grid *:col-start-1 *:row-start-1">
            <p className={`text-base font-medium text-texto ${miIntensidad ? "invisible" : ""}`}>
              ¿Cómo lo sentiste tú?
            </p>
            {NIVELES_INTENSIDAD.map((n) => (
              <div
                key={n.id}
                className={`flex flex-wrap items-center gap-x-2 ${n.id === miIntensidad ? "" : "invisible"}`}
              >
                <Icono nombre="check" className="h-4 w-4 shrink-0 text-exito" />
                <p className="text-base text-suave">
                  Respondiste: <strong className="font-medium text-texto">{n.etiqueta}</strong>
                </p>
              </div>
            ))}
          </div>

          <GrupoChips
            etiqueta="Cómo lo sentiste"
            opciones={NIVELES_INTENSIDAD.map((n) => ({
              valor: n.id,
              texto: n.etiqueta,
              titulo: n.detalle,
            }))}
            valor={miIntensidad}
            onCambio={onResponder}
            className="mt-2"
          />

          {/* Sin respuesta no hay nada que ver: antes abría «Todavía no respondiste» (V2-064). */}
          {mapa.totalRespuestas > 0 ? (
            <>
              <Boton
                onClick={() => setVerMapa((v) => !v)}
                aria-expanded={verMapa}
                variante="secundario"
                tamano="chico"
                className="mt-2.5 w-full"
              >
                <Icono nombre="mapa" className="h-3.5 w-3.5" />
                {verMapa ? "Ocultar" : "Ver"} tu respuesta
              </Boton>

              {verMapa ? (
                <div className="desplegado mt-3">
                  <BarraIntensidad mapa={mapa} />
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </Tarjeta>
  );
}
