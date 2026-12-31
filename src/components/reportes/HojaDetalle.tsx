"use client";

/* eslint-disable @next/next/no-img-element */

import { Drawer } from "@base-ui/react/drawer";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { EstadoDelAviso } from "@/components/emergencia/EstadoDelAviso";
import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";
import { EntrarParaSeguir, MotivoParaEntrar, useFaltaCuenta } from "@/components/acceso/EntrarParaSeguir";
import { useApp } from "@/components/proveedores/AppProvider";
import { CodigoCopiable } from "@/components/reportes/CodigoCopiable";
import { CompartirAviso } from "@/components/reportes/CompartirAviso";
import { ReportarAviso } from "@/components/reportes/ReportarAviso";
import { focoAlCerrar } from "./foco-al-cerrar";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { Icono } from "@/components/ui/Icono";
import { Aviso, Dato, EtiquetaSimulado, Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { LIMITES_ANTISYBIL } from "@/lib/antisybil";
import { obtenerCategoria, tinte } from "@/lib/categorias";
import { formatearBytes, tiempoRelativo } from "@/lib/formato";
import { formatearCoordenada } from "@/lib/geo";
import { useSinToqueRepetido } from "@/components/ui/useSinToqueRepetido";
import { HOJA } from "@/lib/mapa/camara";
import type { Reporte } from "@/lib/tipos";

/**
 * Detalle de un reporte: qué pasó, qué quedó registrado, quién lo confirmó y a quién llamar si es urgente.
 *
 * La sección "Registro" es deliberadamente explícita — es la diferencia entre este
 * producto y un grupo de WhatsApp: cada reporte tiene un número y un código propios.
 */

export function HojaDetalle({
  reporte,
  abierta,
  onCerrar,
  alCerrarse,
  mapa,
  aMedias = false,
  pagina,
}: {
  reporte: Reporte;
  abierta: boolean;
  /** Pide cerrar: la hoja empieza a bajar. */
  onCerrar: () => void;
  /** La hoja ya terminó de bajar. */
  alCerrarse: () => void;
  /** El recuadro del mapa. Sin él no se ofrece «Ver en el mapa». */
  mapa?: RefObject<HTMLElement | null>;
  /** Se abre a media altura y sube entera al arrastrarla o con «Ver todo el aviso» (ADR-151). */
  aMedias?: boolean;
  /** A dónde vuelve la página al cerrarla, si para abrirla subió al mapa. Con «Ver en el mapa» se olvida. */
  pagina?: RefObject<number | null>;
}) {
  // Nace cerrada y se abre enseguida: montada ya abierta, Base UI no anima la entrada.
  const [montada, setMontada] = useState(false);
  useEffect(() => setMontada(true), []);
  const popup = useRef<HTMLDivElement | null>(null);
  const [parada, setParada] = useState<number>(HOJA.media);
  const enMedia = aMedias && parada !== 1;
  // Al subir, bajo el dedo queda otro botón.
  useSinToqueRepetido(parada);
  // Si se abre otro aviso mientras baja, es la misma hoja: que empiece por arriba.
  // Con llaves: en Chrome `scrollTo` devuelve una promesa y React la tomaría por la limpieza del efecto.
  useEffect(() => {
    popup.current?.scrollTo(0, 0);
    setParada(HOJA.media);
  }, [reporte.id]);
  // Al cerrar, el foco vuelve al aviso que se abrió (`focoAlCerrar`). Se guarda aquí porque, si se
  // abre otro mientras la hoja baja, Base UI sigue recordando el primero.
  const origen = useRef<HTMLElement | null>(null);
  /** Se cerró con «Ver en el mapa»: la página y el foco van al mapa, no a la fila (ADR-145). */
  const haciaElMapa = useRef(false);
  const subirAlMapa = () => {
    const recuadro = mapa?.current;
    // `nearest` no basta: con el teléfono acostado alineaba el borde de abajo y cortaba los filtros.
    if (recuadro && recuadro.getBoundingClientRect().top < 0) recuadro.scrollIntoView({ block: "start" });
  };
  useLayoutEffect(() => {
    if (!abierta) {
      // Ya, y no al terminar de bajar: lo que aparece detrás es la lista donde estaba.
      volverA(pagina);
      return;
    }
    haciaElMapa.current = false;
    const activo = document.activeElement;
    const sirve =
      activo instanceof HTMLElement && activo !== document.body && !popup.current?.contains(activo);
    origen.current = sirve ? activo : null;
  }, [abierta, pagina, reporte.id]);

  return (
    // Base UI (ADR-120): foco atrapado, Escape, fondo que no se desplaza y la hoja se arrastra
    // hacia abajo para cerrarla. El contenido y las acciones son los de siempre.
    <Drawer.Root
      open={abierta && montada}
      snapPoints={aMedias ? PARADAS : undefined}
      snapPoint={aMedias ? parada : undefined}
      // `null` es que se va a cerrar arrastrando: de eso avisa `onOpenChange`.
      onSnapPointChange={(p) => typeof p === "number" && setParada(p)}
      // De entera pasa por la media altura antes de cerrarse, aunque se lance rápido.
      snapToSequentialPoints
      onOpenChange={(abrir) => {
        if (!abrir) onCerrar();
      }}
      onOpenChangeComplete={(quedoAbierta) => {
        if (quedoAbierta || !montada || abierta) return;
        // Otra vez: donde la barra de desplazamiento ocupa sitio, Base UI devuelve la página a donde estaba.
        if (haciaElMapa.current) subirAlMapa();
        volverA(pagina);
        if (pagina) pagina.current = null;
        alCerrarse();
      }}
    >
      <Drawer.Portal>
        <Drawer.Backdrop className="hoja-fondo" />
        <Drawer.Viewport className="fixed inset-0 z-[60] flex items-end justify-center">
          <Drawer.Popup
            ref={popup}
            finalFocus={() => {
              const recuadro = haciaElMapa.current ? mapa?.current : null;
              if (!recuadro) return focoAlCerrar(origen.current, document.getElementById("contenido"));
              // Lo enfoca uno mismo por lo mismo que en `focoAlCerrar`: Base UI iría a un botón de dentro.
              queueMicrotask(() => recuadro.focus({ preventScroll: true }));
              return false;
            }}
            aria-label="Detalle del aviso"
            // Con el teclado se llega a lo que a media altura queda bajo el borde de la pantalla.
            onFocus={(e) => {
              const { target } = e;
              if (!enMedia || target === popup.current || !target.matches(":focus-visible")) return;
              if (target.getBoundingClientRect().bottom > window.innerHeight) setParada(1);
            }}
            // A media altura no se desplaza por dentro: deslizar hacia arriba la sube.
            className={`hoja-popup max-h-[85dvh] w-full max-w-lg overscroll-contain rounded-t-3xl border-t border-borde bg-superficie pb-8 outline-none ${
              aMedias ? "min-h-[50dvh]" : ""
            } ${enMedia ? "overflow-hidden" : "overflow-y-auto"}`}
          >
            {/* El asa va fuera de `Drawer.Content`, que con el ratón no arrastra. */}
            <div aria-hidden="true" className="relative z-20 -mb-2 h-5 cursor-grab pt-2">
              <div className="mx-auto h-1 w-10 rounded-full bg-borde" />
            </div>
            <Drawer.Content>
              <Contenido
                key={reporte.id}
                reporte={reporte}
                onCerrar={onCerrar}
                onVerTodo={enMedia ? () => setParada(1) : undefined}
                conMapaEncima={aMedias}
                onVerEnMapa={
                  mapa &&
                  (() => {
                    haciaElMapa.current = true;
                    if (pagina) pagina.current = null;
                    // Antes de cerrar: la cámara mira si el mapa está a la vista para animarse.
                    subirAlMapa();
                    onCerrar();
                  })
                }
              />
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

const PARADAS = [HOJA.media, 1];

function volverA(pagina: RefObject<number | null> | undefined) {
  if (typeof pagina?.current === "number") window.scrollTo({ top: pagina.current, behavior: "instant" });
}

/** Lo de dentro de la hoja, y del panel en escritorio. Con otro aviso empieza de cero: ni preguntas ni errores del anterior. */
export function Contenido({
  reporte: reporteInicial,
  onCerrar,
  onVerEnMapa,
  onVerTodo,
  conMapaEncima = false,
  enPanel = false,
}: {
  reporte: Reporte;
  onCerrar: () => void;
  /** Cierra la hoja y deja a la vista el punto del aviso. */
  onVerEnMapa?: () => void;
  /** La hoja está a media altura, con el mapa a la vista: en vez de «Ver en el mapa» se ofrece subirla. */
  onVerTodo?: () => void;
  /** La hoja se abre a media altura: el 105, 116 y 106 van arriba, para que se vean sin subirla (ADR-151). */
  conMapaEncima?: boolean;
  /** En el panel de escritorio se vuelve a la lista que quedó debajo. */
  enPanel?: boolean;
}) {
  const { reportes, corroborar, borrarReporte } = useApp();
  /** Lo que se intentaba cuando el servidor dijo que ya no hay sesión. */
  const [sinSesion, setSinSesion] = useState<"confirmar" | "denunciar" | "borrar" | null>(null);
  const faltaCuenta = useFaltaCuenta(sinSesion !== null);
  // Quien abre la hoja pasa una copia; la version viva refleja lo que cambia aqui mismo
  // (una confirmación nueva).
  const vivo = reportes.find((r) => r.id === reporteInicial.id);
  const reporte = vivo ?? reporteInicial;
  // Uno guardado solo en este teléfono, en revisión o que ya no está no le abriría a nadie más (ADR-150).
  const seComparte = vivo !== undefined && !vivo.registro.simulado && !vivo.oculto;
  const [confirmando, setConfirmando] = useState(false);
  const [corroborando, setCorroborando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [errorBorrado, setErrorBorrado] = useState<string | null>(null);
  /** Motivo por el que se rechazo la ultima corroboracion, para decirlo en pantalla. */
  const [rechazoCorroboracion, setRechazoCorroboracion] = useState<string | null>(null);
  const categoria = obtenerCategoria(reporte.categoria);
  const cabecera = useRef<HTMLDivElement>(null);

  const esMio = reporte.esMio;
  const yaCorrobore = reporte.corroboradoPorMi;

  const manejarCorroborar = async () => {
    setCorroborando(true);
    // Se quita antes de repetir: el mismo motivo dos veces seguidas no se anunciaría la segunda.
    setRechazoCorroboracion(null);
    const veredicto = await corroborar(reporte.id);
    setCorroborando(false);
    // Solo se guarda el rechazo: si sale bien, el reporte cambia y la rama de
    // "ya confirmaste" toma el relevo sola.
    setRechazoCorroboracion(veredicto.ok ? null : veredicto.mensaje);
    if (veredicto.sinSesion) setSinSesion("confirmar");
  };

  const manejarBorrar = async () => {
    setBorrando(true);
    setErrorBorrado(null);
    const resultado = await borrarReporte(reporte.id);
    setBorrando(false);
    if (resultado.ok) return onCerrar();
    setErrorBorrado(resultado.mensaje);
    if (resultado.sinSesion) setSinSesion("borrar");
  };

  // Con letra grande (V2-113 echado, V2-127 de pie) la cabecera, que es fija, lleva solo la categoría
  // en un renglón y «Cerrar» (V2-133): el nombre entero y el lugar bajan con la ficha y el 105, 116 y 106 pasan arriba. Se escriben en los dos sitios y el CSS deja uno.
  const donde = (
    <>
      {reporte.zonaNombre} · lugar aproximado · {tiempoRelativo(reporte.creadoEn)}
    </>
  );
  const nombreYDonde = (
    <>
      <span aria-hidden="true" className="block text-sm font-semibold text-texto">
        {categoria.nombre}
      </span>
      {donde}
    </>
  );
  const notaDeUrgencia = (
    <div>
      <p className="text-base leading-relaxed text-tenue">
        La app todavía no avisa a la policía ni al serenazgo por ti.
      </p>
      {/* Un aviso enviado antes de ADR-116 conserva su estado en el detalle. */}
      {reporte.escalamiento ? (
        <div className="mt-2">
          <EstadoDelAviso
            folio={reporte.escalamiento.folio}
            simulado={reporte.escalamiento.simulado}
            aceptado={reporte.escalamiento.aceptado}
            motivo={
              reporte.escalamiento.simulado ? undefined : reporte.escalamiento.mensaje
            }
          />
        </div>
      ) : null}
    </div>
  );
  const urgencia = (
    <section>
      <TituloSeccion nivel={3}>Si es urgente, llama</TituloSeccion>
      <div className="mb-2">
        <LlamarEmergencia />
      </div>
      {notaDeUrgencia}
    </section>
  );

  return (
    <>
      <div ref={cabecera} className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-borde bg-superficie px-4 pb-3 pt-3 apretado:py-1.5 ficha-entera:items-center ficha-entera:py-1.5">
        <div className="flex min-w-0 items-start gap-2.5 ficha-entera:items-center">
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg max-[14rem]:hidden"
            style={{ backgroundColor: tinte(categoria.color, 12), color: categoria.color }}
          >
            <Icono nombre={categoria.icono} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold text-texto apretado:truncate ficha-entera:truncate">
              {categoria.nombre}
            </p>
            <p className="break-words text-xs text-tenue apretado:hidden ficha-entera:hidden">{donde}</p>
          </div>
        </div>
        <Boton
          onClick={onCerrar}
          aria-label={enPanel ? "Volver a la lista" : "Cerrar"}
          variante="icono"
          className="-mr-2 -mt-1"
        >
          <Icono nombre="cerrar" className="h-5 w-5" />
        </Boton>
      </div>

      <div className={`cascada px-4 ${conMapaEncima ? "space-y-3 pt-3" : "space-y-5 pt-4"}`}>
        <div className="hidden apretado:block">
          {urgencia}
          <p className="mt-5 break-words text-xs text-tenue">{nombreYDonde}</p>
        </div>

        {/* Con letra grande la ficha se abre entera: van antes de la descripción, que puede ser larga (V2-127). */}
        {conMapaEncima ? null : (
          <section aria-label="Si es urgente, llama" className="hidden ficha-entera:block">
            <LlamarEmergencia />
            <p className="mt-3 break-words text-xs text-tenue">{nombreYDonde}</p>
          </section>
        )}

        {reporte.oculto ? (
          <Aviso tono="alerta" icono="alerta">
            En revisión: otros vecinos denunciaron este aviso y nadie más lo ve mientras el
            equipo lo revisa.
          </Aviso>
        ) : null}

        {reporte.descripcion ? (
          <p
            className={`text-base leading-relaxed text-texto ${
              onVerTodo ? "line-clamp-1 [@media(min-height:38em)]:line-clamp-2 [@media(min-height:46.25em)]:line-clamp-4" : ""
            }`}
          >
            {reporte.descripcion}
          </p>
        ) : null}

        {/* A media altura es lo primero que tiene que quedar a la vista; sigue aquí al subir la hoja, para que no salte. */}
        {conMapaEncima ? (
          <section aria-label="Si es urgente, llama">
            <LlamarEmergencia />
          </section>
        ) : null}

        {onVerEnMapa || seComparte ? (
          <div className="space-y-2">
            {onVerEnMapa ? (
              <Boton onClick={onVerTodo ?? onVerEnMapa} variante="secundario" className="w-full">
                <Icono nombre={onVerTodo ? "flecha" : "mapa"} className={`h-4 w-4 ${onVerTodo ? "-rotate-90" : ""}`} />
                {onVerTodo ? "Ver todo el aviso" : "Ver en el mapa"}
              </Boton>
            ) : null}
            {seComparte ? <CompartirAviso reporte={reporte} /> : null}
          </div>
        ) : null}

        {reporte.evidencia?.miniatura ? (
          <img
            src={reporte.evidencia.miniatura}
            alt="Evidencia del aviso"
            className="w-full rounded-xl border border-borde object-cover"
          />
        ) : null}

        <section>
          <TituloSeccion nivel={3}>
            {reporte.corroboraciones === 0
              ? "Sin confirmar todavía"
              : reporte.corroboraciones === 1
                ? "1 vecino lo confirmó"
                : `${reporte.corroboraciones} vecinos lo confirmaron`}
          </TituloSeccion>
          {esMio ? (
            <p className="text-base leading-relaxed text-tenue">
              Es tu aviso. La confirmación tiene que venir de otro vecino.
            </p>
          ) : yaCorrobore ? (
            <Aviso tono="exito" icono="check">
              Ya confirmaste este aviso.
            </Aviso>
          ) : faltaCuenta === "si" ? (
            // Antes de pedir la ubicación: sin cuenta no serviría de nada darla (V2-152).
            <div className="space-y-3">
              <MotivoParaEntrar enfocar={sinSesion === "confirmar"}>
                {sinSesion === null
                  ? "¿Tú también lo viste? Para confirmarlo, entra con tu cuenta."
                  : "Tu sesión se cerró. Para confirmar este aviso, entra otra vez con tu cuenta."}{" "}
                Al volver se abre este mismo aviso.
              </MotivoParaEntrar>
              <EntrarParaSeguir idReporte={reporte.id} />
              <p className="-mt-1 text-base leading-relaxed text-tenue">
                Tu nombre y tu correo no se publican. Solo puede confirmar quien esté a menos de{" "}
                {LIMITES_ANTISYBIL.radioCorroboracionM} m del hecho.
              </p>
            </div>
          ) : (
            <>
              <Boton
                cargando={corroborando || faltaCuenta === "mirando"}
                onClick={() => void manejarCorroborar()}
                className="w-full"
              >
                <Icono nombre="check" className="h-4 w-4" />
                {corroborando ? "Confirmando…" : "Yo también lo vi"}
              </Boton>

              {rechazoCorroboracion ? (
                <div role="alert" className="mt-2">
                  <Aviso tono="alerta" icono="ubicacion">
                    {rechazoCorroboracion}
                  </Aviso>
                </div>
              ) : (
                <p className="mt-2 text-base leading-relaxed text-tenue">
                  Solo puede confirmar quien esté a menos de{" "}
                  {LIMITES_ANTISYBIL.radioCorroboracionM} m del hecho. Así se sabe que de
                  verdad estuviste ahí.
                </p>
              )}
            </>
          )}
        </section>

        {conMapaEncima ? (
          notaDeUrgencia
        ) : (
          <>
            <div className="apretado:hidden ficha-entera:hidden">{urgencia}</div>
            <div className="hidden ficha-entera:block">{notaDeUrgencia}</div>
          </>
        )}

        <section>
          {/* Los números del registro son para quien audita; el vecino no los necesita a la vista. */}
          <Tarjeta como="details" relleno="ninguno">
            <summary className="toque flex cursor-pointer flex-wrap items-center justify-between gap-x-2 gap-y-1 px-4 py-1 text-sm font-semibold text-texto">
              <span>Datos del registro</span>
              {reporte.registro.simulado ? (
                <EtiquetaSimulado titulo="Se guardó solo en este teléfono: aún no se comparte con otros vecinos" />
              ) : null}
            </summary>
            <div className="divide-y divide-borde border-t border-borde px-4 py-1">
              <Dato etiqueta="Registro" valor={`n.° ${reporte.registro.secuencia}`} />
              <Dato
                etiqueta="Código del aviso"
                valor={<CodigoCopiable codigo={reporte.contentHash} nombre="el código del aviso" />}
              />
              <Dato
                etiqueta="Ubicación aproximada"
                valor={formatearCoordenada(reporte.coordenada)}
                mono
              />
              {reporte.evidencia ? (
                <Dato
                  etiqueta="Foto"
                  valor={
                    reporte.evidencia.bytes > 0
                      ? `Adjunta · ${formatearBytes(reporte.evidencia.bytes)}`
                      : "Adjunta"
                  }
                />
              ) : null}
            </div>
          </Tarjeta>
        </section>

        {esMio ? (
          <section>
            <TituloSeccion nivel={3}>Tu aviso</TituloSeccion>
            {confirmando && faltaCuenta === "si" ? (
              <div className="space-y-3">
                <MotivoParaEntrar enfocar={sinSesion === "borrar"}>
                  Tu sesión se cerró y el aviso no se borró. Para borrarlo, entra otra vez con tu cuenta. Al volver se
                  abre este mismo aviso.
                </MotivoParaEntrar>
                <EntrarParaSeguir idReporte={reporte.id} />
                <Boton onClick={() => setConfirmando(false)} variante="secundario" className="w-full">
                  Cancelar
                </Boton>
              </div>
            ) : confirmando ? (
              <div className="space-y-3">
                <Aviso tono="alerta" icono="alerta">
                  Vas a borrar este aviso. Desaparece de verdad y no se puede deshacer.
                </Aviso>
                <FilaBotones>
                  <Boton
                    disabled={borrando}
                    onClick={() => setConfirmando(false)}
                    variante="secundario"
                  >
                    Cancelar
                  </Boton>
                  <Boton
                    cargando={borrando}
                    onClick={() => void manejarBorrar()}
                    variante="peligro"
                  >
                    {borrando ? "Borrando…" : "Sí, borrar"}
                  </Boton>
                </FilaBotones>
                {errorBorrado ? (
                  <div role="alert">
                    <Aviso tono="alerta" icono="alerta">
                      {errorBorrado}
                    </Aviso>
                  </div>
                ) : null}
              </div>
            ) : (
              <Boton
                onClick={() => setConfirmando(true)}
                variante="secundario"
                className="w-full"
              >
                Borrar mi aviso
              </Boton>
            )}
          </section>
        ) : (
          <ReportarAviso
            key={reporte.id}
            idReporte={reporte.id}
            cabecera={cabecera}
            faltaCuenta={faltaCuenta}
            sesionCerrada={sinSesion !== null}
            alFaltarSesion={() => setSinSesion("denunciar")}
          />
        )}
      </div>
    </>
  );
}
