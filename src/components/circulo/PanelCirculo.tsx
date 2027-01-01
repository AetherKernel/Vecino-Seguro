"use client";

import { useEffect, useId, useLayoutEffect, useReducer, useRef, useState } from "react";
import { FalloDeGoogle } from "@/components/acceso/FalloDeGoogle";
import { useEntrarConGoogle } from "@/components/acceso/useEntrarConGoogle";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { BotonConfirmar } from "@/components/ui/BotonConfirmar";
import { useApp } from "@/components/proveedores/AppProvider";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";
import { PreguntaContactosDeAntes } from "@/components/circulo/AvisosDeAntes";
import { useHoraDelServidor } from "@/components/circulo/useHoraDelServidor";
import { VincularCirculo } from "@/components/circulo/VincularCirculo";
import { Contador } from "@/components/movimiento/Contador";
import { ListaViva } from "@/components/movimiento/ListaViva";
import { focoLibre, ID_MI_CIRCULO, llevarA } from "@/lib/foco-aviso";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { CampoLista, CampoTexto } from "@/components/ui/Campo";
import { Icono } from "@/components/ui/Icono";
import { Interruptor } from "@/components/ui/Interruptor";
import { Aviso, EtiquetaSimulado, Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { useSinToqueRepetido } from "@/components/ui/useSinToqueRepetido";
import { obtenerCategoria } from "@/lib/categorias";
import {
  RADIOS_DISPONIBLES_M,
  TEXTO_CONTACTO_ANTERIOR,
  TEXTO_SOLO_TELEFONO,
  agruparAvisos,
  conUbicacionVigente,
  esVinculoAnterior,
  estadoDeContacto,
  puedeTenerUbicacion,
  reporteMasCercano,
  telefonoParaLlamar,
  validarTelefono,
  type AvisoCercania,
  type AvisosDePersona,
  type ContactoCirculo,
} from "@/lib/circulo";
import { textoPlazoTerminado } from "@/lib/circulo-compartir";
import { accionDeCodigo } from "@/lib/circulo-invitacion";
import { tiempoRelativo } from "@/lib/formato";
import { pedirFamiliar } from "@/lib/mapa/familiar";
import { distanciaAproximada } from "@/lib/mapa/orden";
import { fraseDeMargen } from "@/lib/margen-ubicacion";

/**
 * Circulo de cuidado (ADR-101).
 *
 * Un familiar comparte su ubicacion contigo; si ocurre un reporte cerca de EL, te llega
 * el aviso y su telefono esta a un toque. Quien solo guardo un telefono no tiene ubicacion (ADR-156).
 */

function BotonLlamar({ telefono }: { telefono: string }) {
  return (
    <BotonEnlace href={`tel:${telefonoParaLlamar(telefono)}`}>
      <Icono nombre="telefono" className="h-4 w-4 shrink-0" />
      Llamar
    </BotonEnlace>
  );
}

/** Lo que pasó, a qué distancia de esa persona, dónde y hace cuánto. */
function DetalleDeAviso({ aviso }: { aviso: AvisoCercania }) {
  const margen = fraseDeMargen(aviso.precisionM);
  return (
    <>
      <p className="mt-0.5 text-base leading-relaxed text-suave">
        {obtenerCategoria(aviso.categoria).nombre}
        {margen ? "" : ` ${distanciaAproximada(aviso.distanciaM)}`} · {aviso.zonaNombre} ·{" "}
        {tiempoRelativo(aviso.creadoEn)}
      </p>
      {/* Con un margen amplio, «a 60 m» sería falso (ADR-159). */}
      {margen ? (
        <p className="mt-1 text-base leading-relaxed text-ambar">La ubicación de {aviso.contactoNombre} {margen}.</p>
      ) : null}
      {aviso.descripcion ? <p className="mt-1 text-base leading-relaxed text-tenue">{aviso.descripcion}</p> : null}
    </>
  );
}

/**
 * Los avisos de una persona en una tarjeta (ADR-148): a la vista el más urgente, con su distancia, y cuántos
 * hay detrás. «Ver todos» los despliega; no se quita ni se retrasa ninguno.
 */
function TarjetaDeAvisos({
  grupo,
  correr,
  onDescartar,
}: {
  grupo: AvisosDePersona;
  correr: () => void;
  onDescartar: (aviso: AvisoCercania) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const idResto = useId();
  const tarjeta = useRef<HTMLDivElement>(null);
  const descartando = useRef(false);
  const aviso = grupo.principal;
  const mas = grupo.resto.length;

  // El botón tocado se va con su aviso. El foco queda en la tarjeta y no en el «Quitar este aviso» del siguiente:
  // otro Enter no descarta uno que no se ha leído.
  useLayoutEffect(() => {
    if (!descartando.current) return;
    descartando.current = false;
    tarjeta.current?.focus({ preventScroll: true });
  }, [aviso.clave, mas]);

  const descartar = (cual: AvisoCercania) => {
    descartando.current = true;
    onDescartar(cual);
  };

  return (
    <div
      ref={tarjeta}
      tabIndex={-1}
      data-grupo={grupo.contactoId}
      className="tarjeta rounded-2xl border border-alerta/45 bg-alerta/10 p-4 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-marca"
    >
      <div key={aviso.clave} role="alert">
        {/* Con letra grande el texto baja de renglón en vez de partir las palabras. */}
        <div className="flex flex-wrap items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-alerta/20 text-alerta">
            <Icono nombre="campana" className="h-5 w-5" />
          </span>
          <div className="min-w-[min(100%,9rem)] flex-1">
            <p className="text-base font-semibold text-texto">Aviso cerca de {aviso.contactoNombre}</p>
            <DetalleDeAviso aviso={aviso} />

            <FilaBotones className="mt-3">
              {aviso.contactoTelefono !== "" ? (
                <BotonLlamar telefono={aviso.contactoTelefono} />
              ) : (
                <p className="flex-1 self-center text-base leading-relaxed text-tenue">
                  Sin teléfono de {aviso.contactoNombre}: avísale por otro medio.
                </p>
              )}
              <Boton onClick={() => descartar(aviso)} variante="secundario">
                Quitar este aviso
              </Boton>
            </FilaBotones>
          </div>
        </div>
        {/* Dentro de la alerta: con lector de pantalla también se oye que llegó otro. */}
        {mas > 0 ? (
          <p className="mt-3 border-t border-alerta/45 pt-3 text-base font-medium text-texto">
            {mas === 1 ? "1 aviso más" : `${mas} avisos más`} cerca de {aviso.contactoNombre}
          </p>
        ) : null}
      </div>

      {mas > 0 ? (
        <>
          <Boton
            variante="secundario"
            aria-expanded={abierto}
            aria-controls={idResto}
            onClick={() => {
              correr();
              setAbierto(!abierto);
            }}
            className="mt-2 w-full"
          >
            {abierto ? "Ver menos" : "Ver todos"}
          </Boton>
          <ul id={idResto} hidden={!abierto} className="desplegado">
            {abierto
              ? grupo.resto.map((otro) => (
                  <li key={otro.clave} className="mt-3 border-t border-alerta/45 pt-3">
                    <DetalleDeAviso aviso={otro} />
                    <Boton onClick={() => descartar(otro)} variante="secundario" className="mt-2 w-full">
                      Quitar este aviso
                    </Boton>
                  </li>
                ))
              : null}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function FichaContacto({
  contacto,
  correr,
  onEnviarCodigo,
}: {
  contacto: ContactoCirculo;
  correr: () => void;
  onEnviarCodigo: () => void;
}) {
  const { reportes } = useApp();
  const { alternarCompartir, cambiarRadio, eliminarContacto } = useCirculo();
  const [abierto, setAbierto] = useState(false);

  const hora = useHoraDelServidor();
  /** Solo para decir hace cuánto; si algo vale o no se mira con `hora`, que puede no saberse. */
  const ahora = hora ?? Date.now();
  const enElMapa = conUbicacionVigente(contacto, hora);
  const soloTelefono = !puedeTenerUbicacion(contacto);
  const estado = estadoDeContacto(contacto, hora);
  const codigo = accionDeCodigo(contacto, hora);
  /** Solo cuando hay un punto suyo en el mapa: sin punto no hay margen que decir. */
  const margen = estado === "en_linea" || estado === "sin_senal" ? fraseDeMargen(contacto.precisionM) : null;
  const cercano = estado === "en_linea" ? reporteMasCercano(contacto, reportes, ahora) : null;
  const enRiesgo = cercano !== null && cercano.distanciaM <= contacto.radioAvisoM;

  const textoEstado =
    contacto.origen === "vinculo" && contacto.dejoDeCompartir
      ? "Dejó de compartir su ubicación"
      : esVinculoAnterior(contacto)
        ? TEXTO_CONTACTO_ANTERIOR
      : contacto.origen === "vinculo" && contacto.actualizadoEn === 0
        ? contacto.invitacionExpiraEn !== undefined && hora !== null && hora >= contacto.invitacionExpiraEn
          ? "El código venció sin recibir su ubicación"
          : "Esperando que acepte tu código"
        : {
            en_linea:
              contacto.origen === "vinculo"
                ? `Compartiendo · ${tiempoRelativo(contacto.actualizadoEn, ahora)}`
                : "Posición de prueba (simulada)",
            plazo_terminado: textoPlazoTerminado(contacto.comparteHasta ?? ahora, ahora),
            sin_senal: "Sin señal desde hace rato",
            sin_hora: "Buscando su ubicación…",
            sin_compartir: "No está compartiendo su ubicación",
          }[estado];

  const colorEstado =
    esVinculoAnterior(contacto) && !contacto.dejoDeCompartir
      ? "text-ambar"
      : {
          en_linea: "text-exito",
          plazo_terminado: "text-tenue",
          sin_senal: "text-ambar",
          sin_hora: "text-tenue",
          sin_compartir: "text-tenue",
        }[estado];

  return (
    <Tarjeta como="div" className={enRiesgo ? "border-alerta/50" : ""}>
      {/* Con letra grande, «Llamar» baja de renglón y el nombre se lee entero. */}
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-[min(100%,9rem)] flex-1 flex-wrap items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-superficie-alta text-sm font-semibold text-suave">
            {contacto.nombre.slice(0, 1).toUpperCase()}
          </span>

          <div className="min-w-[min(100%,5.5rem)] flex-1">
            <p className="break-words text-base font-medium text-texto">{contacto.nombre}</p>
            <p className="text-xs text-tenue">{contacto.relacion}</p>
            {soloTelefono || textoEstado === TEXTO_CONTACTO_ANTERIOR ? null : (
              <p className={`mt-1 flex items-center gap-1.5 text-xs ${colorEstado}`}>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
                {textoEstado}
              </p>
            )}
          </div>
        </div>

        {contacto.telefono !== "" ? <BotonLlamar telefono={contacto.telefono} /> : null}
      </div>

      {/* Es una explicación, no un estado corto: va a todo el ancho. */}
      {textoEstado === TEXTO_CONTACTO_ANTERIOR ? (
        <p className="mt-2.5 text-base leading-relaxed text-ambar">{TEXTO_CONTACTO_ANTERIOR}</p>
      ) : null}

      {contacto.telefono !== "" ? (
        <p className="mt-2.5 font-mono text-xs text-suave">{contacto.telefono}</p>
      ) : null}

      {margen ? (
        <p className="mt-2.5 text-base leading-relaxed text-ambar">Ubicación aproximada: {margen}.</p>
      ) : null}

      {soloTelefono ? (
        <p className="mt-2.5 text-base leading-relaxed text-suave">{TEXTO_SOLO_TELEFONO}</p>
      ) : null}
      {codigo ? (
        <Boton variante="secundario" className="mt-2 w-full" onClick={onEnviarCodigo}>
          {{ primero: "Enviarle un código", ver: "Ver el código", otro: "Enviarle otro código" }[codigo]}
        </Boton>
      ) : null}

      {enRiesgo && cercano ? (
        <div className="mt-3 rounded-xl border border-alerta/40 bg-alerta/10 p-3">
          <p className="text-base font-medium text-texto">
            {obtenerCategoria(cercano.reporte.categoria).nombre}
            {margen ? " cerca de su punto aproximado" : ` ${distanciaAproximada(cercano.distanciaM)}`}
          </p>
          <p className="mt-0.5 text-base leading-relaxed text-suave">
            {cercano.reporte.descripcion || "Sin descripción"} ·{" "}
            {tiempoRelativo(cercano.reporte.creadoEn, ahora)}
          </p>
        </div>
      ) : estado === "en_linea" && cercano && !margen ? (
        <p className="mt-2 text-base leading-relaxed text-tenue">
          Sin novedades cerca. Lo más próximo está {distanciaAproximada(cercano.distanciaM)}.
        </p>
      ) : null}

      {enElMapa ? (
        <BotonEnlace
          href="/mapa"
          variante="secundario"
          className="mt-3 w-full"
          aria-label={`Ver en el mapa a ${contacto.nombre}`}
          // Con Ctrl se abre otra pestaña, que no sabe a quién se pidió: el pedido no puede quedar para después.
          onNavigate={() => pedirFamiliar(contacto.id)}
        >
          <Icono nombre="mapa" className="h-4 w-4 shrink-0" />
          Ver en el mapa
        </BotonEnlace>
      ) : null}

      <button
        type="button"
        onClick={() => {
          correr();
          setAbierto(!abierto);
        }}
        aria-expanded={abierto}
        className="toque mt-2 flex w-full items-center justify-between gap-2 text-left text-xs text-tenue"
      >
        Ajustes del contacto
        <Icono nombre="flecha" className={`h-3.5 w-3.5 shrink-0 transition ${abierto ? "rotate-90" : ""}`} />
      </button>

      {abierto ? (
        <div className="desplegado mt-2 space-y-3 border-t border-borde pt-3">
          {contacto.origen === "vinculo" ? (
            <p className="text-base leading-relaxed text-tenue">
              Su posición llega cifrada desde su teléfono. Compartir, por cuánto tiempo y cortar es
              SU decisión: aquí no hay interruptor.
            </p>
          ) : null}
          {contacto.origen === "demo" ? (
            <Interruptor
              texto={
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  Comparte su ubicación{" "}
                  <EtiquetaSimulado titulo="Esta posición es inventada para probar la pantalla" />
                </span>
              }
              detalle="Es una prueba: la posición es inventada. Para ver la ubicación real de alguien, invítalo con su enlace o QR; allí decide él desde su teléfono."
              activo={contacto.compartiendo}
              onCambio={() => alternarCompartir(contacto.id)}
            />
          ) : null}

          {/* Sin ubicación no hay alrededor de qué avisar. */}
          {soloTelefono ? null : (
            <CampoLista
              etiqueta="Avisarme si publican algo a menos de"
              value={contacto.radioAvisoM}
              onChange={(e) => cambiarRadio(contacto.id, Number(e.target.value))}
            >
              {RADIOS_DISPONIBLES_M.map((r) => (
                <option key={r} value={r}>
                  {r >= 1000 ? `${r / 1000} km` : `${r} m`}
                </option>
              ))}
            </CampoLista>
          )}

          <BotonConfirmar
            etiqueta="Quitar del círculo"
            pregunta={`¿Quitar a ${contacto.nombre} de tu círculo? ${soloTelefono ? "Se borrará su teléfono." : "Dejarás de ver dónde está."}`}
            etiquetaConfirmar="Sí, quitar"
            onConfirmar={() => {
              correr();
              eliminarContacto(contacto.id);
            }}
            className="toque w-full rounded-xl border border-alerta text-sm font-medium text-alerta"
          />
        </div>
      ) : null}
    </Tarjeta>
  );
}

function FormularioContacto() {
  const { agregarContacto } = useCirculo();
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [relacion, setRelacion] = useState("");
  const [errorTelefono, setErrorTelefono] = useState<string | null>(null);
  const botonAbrir = useRef<HTMLButtonElement | null>(null);
  const primerCampo = useRef<HTMLInputElement | null>(null);
  const estuvoAbierto = useRef(false);

  // El botón y el formulario se reemplazan entre sí: sin esto, el foco se pierde al abrir y al cerrar.
  useEffect(() => {
    if (abierto) {
      estuvoAbierto.current = true;
      primerCampo.current?.focus();
    } else if (estuvoAbierto.current) {
      estuvoAbierto.current = false;
      botonAbrir.current?.focus();
    }
  }, [abierto]);

  const valido = nombre.trim().length > 1 && telefono.trim() !== "";

  if (!abierto) {
    return (
      <button
        ref={botonAbrir}
        type="button"
        onClick={() => setAbierto(true)}
        className="toque flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-borde bg-superficie text-sm text-suave"
      >
        <Icono nombre="personas" className="h-4 w-4 shrink-0" />
        Agregar a alguien a mi círculo
      </button>
    );
  }

  return (
    <Tarjeta como="div" className="space-y-3">
      <CampoTexto
        ref={primerCampo}
        etiqueta="Nombre"
        value={nombre}
        onChange={(e) => setNombre(e.target.value.slice(0, 40))}
        placeholder="Rosa (mamá)"
      />
      <CampoTexto
        etiqueta="Teléfono"
        type="tel"
        inputMode="tel"
        value={telefono}
        onChange={(e) => {
          setTelefono(e.target.value.slice(0, 20));
          setErrorTelefono(null);
        }}
        placeholder="+51 987 654 321"
        error={errorTelefono}
      />
      <CampoTexto
        etiqueta="Relación (opcional)"
        value={relacion}
        onChange={(e) => setRelacion(e.target.value.slice(0, 24))}
        placeholder="Madre, hijo, vecina…"
      />

      <p className="text-base leading-relaxed text-tenue">
        El teléfono se guarda solo en este dispositivo. No viaja en ningún aviso ni sale hacia
        ningún servidor.
      </p>

      <FilaBotones>
        <Boton
          disabled={!valido}
          onClick={() => {
            // Solo se guarda un número que sirva para llamar (V1-008).
            const revisado = validarTelefono(telefono);
            if (!revisado.ok) {
              setErrorTelefono(revisado.mensaje);
              return;
            }
            agregarContacto({ nombre, telefono, relacion, radioAvisoM: 500 });
            setNombre("");
            setTelefono("");
            setRelacion("");
            setAbierto(false);
          }}
        >
          Agregar
        </Boton>
        <Boton
          onClick={() => setAbierto(false)}
          variante="secundario"
        >
          Cancelar
        </Boton>
      </FilaBotones>
    </Tarjeta>
  );
}

/**
 * El circulo es la unica parte de la app que exige cuenta (ADR-102): aqui viven los
 * telefonos de tu familia y las posiciones que te comparten. Atarlo a una sesion es lo
 * que permite revocarlo y no dejarlo suelto en un telefono prestado.
 */
function AccesoRequerido() {
  const googleDisponible = useGoogleDisponible();
  const { abriendo, entrar, fallo, aviso, boton } = useEntrarConGoogle();

  return (
    <div className="px-4">
      <Tarjeta como="div" relleno="ninguno" className="p-5 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-superficie-alta text-marca">
          <Icono nombre="candado" className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-base font-semibold text-texto">El círculo necesita tu cuenta</h2>
        <p className="mt-2 text-base leading-relaxed text-suave">
          Aquí se guardan los teléfonos de tu familia y las ubicaciones que te comparten. Por eso
          pedimos que entres con tu cuenta.
        </p>
        <p className="mt-2 text-base leading-relaxed text-tenue">
          Si ves esto es que se cerró la sesión: vuelve a entrar para recuperar tu círculo.
        </p>

        {googleDisponible ? (
          <>
            <FalloDeGoogle fallo={fallo} ref={aviso} className="mt-5" />
            <button
              ref={boton}
              type="button"
              disabled={abriendo}
              onClick={() => entrar("/circulo")}
              className="toque mt-5 flex w-full items-center justify-center rounded-xl bg-white text-sm font-semibold text-[#1f1f1f] transition motion-safe:active:scale-[0.99] disabled:opacity-60"
            >
              {abriendo ? "Abriendo Google…" : "Continuar con Google"}
            </button>
          </>
        ) : (
          <p className="mt-5 rounded-xl border border-borde bg-superficie-alta p-3 text-base leading-relaxed text-tenue">
            Por ahora entrar con Google no está disponible, así que el Círculo no se puede activar
            todavía.
          </p>
        )}
      </Tarjeta>
    </div>
  );
}

export function PanelCirculo() {
  const {
    habilitado,
    contactos,
    avisos,
    permiso,
    listo,
    descartarAviso,
    solicitarPermiso,
    reiniciarCirculo,
  } = useCirculo();
  /**
   * Se llama en el mismo toque que quita o abre algo: lo de abajo se desliza en vez de saltar (ADR-143).
   * Al vaciar no: la vista va al título en ese momento y no puede estar moviéndose.
   */
  const [corrida, correr] = useReducer((n: number) => n + 1, 0);
  const tocadoEn = useRef<number | null>(null);
  const miCirculo = useRef<HTMLElement>(null);
  const [codigoPara, setCodigoPara] = useState<ContactoCirculo | null>(null);

  // Al descartar, otro aviso queda bajo el dedo: el segundo toque de un toque doble no se lo lleva sin leer.
  useSinToqueRepetido(avisos);

  const vaciar = () => {
    tocadoEn.current = Date.now();
    reiniciarCirculo();
    // El botón desaparece y la página se acorta: se va a donde se ve el resultado (V2-070). Primero termina
    // este toque, porque `BotonConfirmar` también programa mover el foco.
    queueMicrotask(() =>
      window.setTimeout(() => {
        if (miCirculo.current && focoLibre(document)) llevarA(miCirculo.current);
      }, 0),
    );
  };

  if (!habilitado) return <AccesoRequerido />;

  return (
    <ListaViva cuando={corrida} className="mx-4 gap-6">
      {avisos.length > 0 ? (
        <section>
          <TituloSeccion>
            Avisos (<Contador valor={avisos.length} />)
          </TituloSeccion>
          {/* Arriba de las tarjetas: con varios avisos, llamar no puede quedar al final (ADR-148). */}
          <div className="mb-2 space-y-1.5">
            <p className="text-sm font-semibold text-texto">Si es urgente, llama.</p>
            <LlamarEmergencia />
          </div>
          <ListaViva cuando={corrida}>
            {agruparAvisos(avisos).map((grupo) => (
              <TarjetaDeAvisos
                key={grupo.contactoId}
                grupo={grupo}
                correr={correr}
                onDescartar={(aviso) => {
                  correr();
                  descartarAviso(aviso.clave);
                }}
              />
            ))}
          </ListaViva>
        </section>
      ) : null}

      {permiso === "default" ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => void solicitarPermiso()}
            className="toque flex w-full items-center justify-center gap-2 rounded-xl border border-tenue bg-superficie text-sm font-medium text-texto"
          >
            <Icono nombre="campana" className="h-4 w-4" />
            Permitir notificaciones
          </button>
          <p className="text-base leading-relaxed text-tenue">
            Solo llegan mientras la app siga abierta; si cambias a otra, el teléfono puede detenerla.
            Si la cierras, no llegan.
          </p>
        </div>
      ) : null}

      {permiso === "denied" ? (
        <Aviso tono="info" icono="campana">
          Bloqueaste las notificaciones. Verás los avisos solo cuando abras el Círculo.
        </Aviso>
      ) : null}

      {/* Hasta saber de qué cuenta es lo guardado no se acepta ni se crea nada. */}
      {listo ? (
        <VincularCirculo tocadoEn={tocadoEn} para={codigoPara} alCerrarPara={() => setCodigoPara(null)} />
      ) : null}

      <section
        ref={miCirculo}
        id={ID_MI_CIRCULO}
        tabIndex={-1}
        aria-label="Mi círculo"
        className="scroll-mt-4 outline-none"
      >
        <TituloSeccion
          accion={
            contactos.some((c) => c.origen === "demo") ? (
              <EtiquetaSimulado titulo="Los contactos de demostración se mueven con una simulación local. Los vinculados por QR o enlace llegan cifrados de verdad." />
            ) : null
          }
        >
          Mi círculo (<Contador valor={contactos.length} />)
        </TituloSeccion>

        {listo ? <PreguntaContactosDeAntes /> : null}
        {!listo ? (
          <p className="py-6 text-center text-sm text-tenue">Cargando…</p>
        ) : (
          <ListaViva cuando={corrida}>
            {contactos.length === 0 ? (
              <Aviso tono="info" icono="personas">
                Tu círculo está vacío. Envía un código a alguien: cuando lo acepte y comparta su ubicación, verás aquí
                los avisos cerca de esa persona.
              </Aviso>
            ) : null}
            {contactos.map((c) => (
              <FichaContacto
                key={c.id}
                contacto={c}
                correr={correr}
                onEnviarCodigo={() => setCodigoPara(c)}
              />
            ))}
          </ListaViva>
        )}
      </section>

      {listo ? <FormularioContacto /> : null}

      <section>
        <TituloSeccion>Cómo funciona</TituloSeccion>
        <Tarjeta como="ul" className="space-y-2">
          {[
            "Alguien de tu círculo comparte su ubicación contigo. Es su decisión, no la tuya.",
            "Si alguien publica un aviso dentro del radio que elegiste alrededor de esa persona, te lo decimos.",
            "Ahí tienes su teléfono a un toque, porque lo primero que uno hace es llamar.",
            "Los teléfonos se quedan en tu dispositivo. Las posiciones viajan cifradas de extremo a extremo: nuestro servidor solo ve datos cerrados que no puede leer.",
            "Quien comparte elige por cuánto tiempo (15 min, 1 h, 8 h o hasta que lo detenga) y puede cortar cuando quiera con Dejar de compartir. Si ambos tienen conexión, lo ves en menos de medio minuto con la app abierta, o al abrirla. Sin conexión, su último punto puede verse unos 15 minutos más.",
            "Cada código se puede aceptar durante 24 horas.",
          ].map((linea) => (
            <li key={linea} className="flex gap-2 text-base leading-relaxed text-suave">
              <span className="mt-[0.65rem] h-1 w-1 shrink-0 rounded-full bg-marca" />
              {linea}
            </li>
          ))}
        </Tarjeta>
      </section>

      {contactos.length > 0 ? (
        <section>
          <BotonConfirmar
            etiqueta="Vaciar mi círculo"
            pregunta="¿Quitar a todas las personas de tu círculo? También dejas de compartir tu ubicación. No se puede deshacer."
            etiquetaConfirmar="Sí, vaciar"
            onConfirmar={vaciar}
            className="toque w-full rounded-xl border border-borde bg-superficie-alta text-sm font-medium text-suave"
          />
        </section>
      ) : null}
    </ListaViva>
  );
}
