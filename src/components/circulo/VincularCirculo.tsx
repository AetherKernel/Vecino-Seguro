"use client";

/* eslint-disable @next/next/no-img-element */

import { useSession } from "next-auth/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { BotonConfirmar } from "@/components/ui/BotonConfirmar";
import { BotonDeGoogle, MotivoParaEntrar } from "@/components/acceso/EntrarParaSeguir";
import { useEntrarConGoogle } from "@/components/acceso/useEntrarConGoogle";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { useApp } from "@/components/proveedores/AppProvider";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { usePasosDeUbicacion } from "@/components/ubicacion/usePasosDeUbicacion";
import { useRedibujarA } from "@/components/reportar/useRedibujarA";
import { useHoraDelServidor } from "@/components/circulo/useHoraDelServidor";
import { AvisosDeCorte, type Tocado } from "@/components/circulo/AvisosDeCorte";
import { Boton, clasesDeBoton, FilaBotones } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { GrupoChips } from "@/components/ui/GrupoChips";
import { Icono } from "@/components/ui/Icono";
import { Aviso, Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { VERSION_TERMINOS } from "@/lib/api/contrato";
import { useFalloALaVista } from "@/components/ui/useFalloALaVista";
import {
  DURACIONES_COMPARTIR,
  leerInvitacion,
  restanteLegible,
  vigenciaDe,
  comparteConOtroDeEseNombre,
  nombresRepetidos,
  type InvitacionCirculo,
  type OtorgamientoCirculo,
} from "@/lib/circulo-vinculos";
import {
  TEXTO_PERMISOS_SIN_CUENTA,
  TEXTO_UBICACION_EXACTA,
  estadoDeCompartir,
  estadoDeEnvio,
  preguntaDeCorte,
  puntoVigente,
  terminadosHacePoco,
  textoAceptado,
  textoCodigoInservible,
  textoMismoNombre,
  textoTiempoTerminado,
  TEXTO_CODIGO_NO_COINCIDE,
  TEXTO_CODIGO_NO_CREADO,
  TEXTO_SIN_CONEXION_PARA_CODIGO,
  textoVinculoInservible,
  textoYaCompartes,
  TEXTO_PEDIR_CODIGO,
  type EstadoDeEnvio,
} from "@/lib/circulo-compartir";
import { validarTelefono, type ContactoCirculo } from "@/lib/circulo";
import { accionDeCodigo } from "@/lib/circulo-invitacion";
import { dondeEstaba, llevarA } from "@/lib/foco-aviso";
import { horaDelServidor, pedirHora } from "@/lib/hora-servidor";
import type { CodigoPorCrear } from "@/lib/codigo-por-crear";
import { consultarCanal } from "@/lib/circulo-transporte";
import {
  anotarInvitacionLeida,
  hayInvitacionGuardada,
  hayInvitacionVencida,
  puedeHaberInvitacionVencida,
  invitacionGuardada,
  olvidarInvitacion,
} from "@/lib/notas-de-salida";
import { derivarIdentidadDeCuenta } from "@/lib/identidad";
import { sondearALaVista } from "@/lib/sondeo";
import { TEXTO_UBICACION_CIRCULO } from "@/lib/textos-consentimiento";

/**
 * Vincular el circulo (ADR-046): el modelo de WhatsApp.
 *
 * Dos gestos y una lista:
 *  - "Mostrar mi codigo": generas QR + enlace. Quien lo acepte te comparte SU ubicacion.
 *  - "Leer un codigo": camara (BarcodeDetector) o pegar el enlace. Al aceptar eliges por
 *    cuanto tiempo compartes TU ubicacion — y puedes cortar cuando quieras desde la
 *    lista "Compartes tu ubicacion", sin esperar el plazo.
 *
 * El enlace lleva la invitacion en el fragmento (#): nunca llega al servidor. Si alguien
 * abre el enlace en el telefono, /circulo lo detecta al montar y abre el consentimiento.
 */

const TEXTO_VENCIDA = "Ese código ya venció: se puede aceptar durante 24 horas. Pide uno nuevo.";
const TEXTO_INVITACION_CERRADA = "La invitación se cerró tras 10 minutos. Vuelve a abrir el enlace que te enviaron.";

/** BarcodeDetector existe en Chrome/Android — el resto pega el enlace. */
interface DetectorQR {
  detect: (fuente: CanvasImageSource) => Promise<{ rawValue: string }[]>;
}

function crearDetector(): DetectorQR | null {
  const w = window as unknown as {
    BarcodeDetector?: new (opciones: { formats: string[] }) => DetectorQR;
  };
  if (!w.BarcodeDetector) return null;
  try {
    return new w.BarcodeDetector({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}

/* --- Mostrar mi codigo --------------------------------------------------------------- */

function MostrarCodigo({
  para,
  retomado,
  onCerrar,
}: {
  /** Contacto del círculo que recibe el código: el primero, otro nuevo o el que ya tiene (ADR-158). */
  para: ContactoCirculo | null;
  /** Lo que escribió antes de volver a entrar (V2-168). */
  retomado: CodigoPorCrear | null;
  onCerrar: () => void;
}) {
  const { crearInvitacion, codigoVigente, contactos, anotarCodigoPorCrear, tomarCodigoPorCrear } = useCirculo();
  const googleDisponible = useGoogleDisponible();
  const { entrar, ...salida } = useEntrarConGoogle();
  /** El servidor dijo que ya no hay sesión: reintentar no sirve. */
  const [sinSesion, setSinSesion] = useState(false);
  const [accion] = useState(() => (para ? accionDeCodigo(para, horaDelServidor()) : null));
  const [nombre, setNombre] = useState(para?.nombre ?? retomado?.nombre ?? "");
  /** La invitación que se generó, para saber cuándo la aceptan (V1-040). */
  const [vinculoCreado, setVinculoCreado] = useState<string | null>(null);
  const [telefono, setTelefono] = useState(para?.telefono ?? retomado?.telefono ?? "");
  const [enlace, setEnlace] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<{ texto: string; seFue?: boolean } | null>(null);
  const { aviso: avisoDeError, boton: botonGenerar } = useFalloALaVista(error, ocupado);
  const [sinCanal, setSinCanal] = useState(false);
  const [copiaManual, setCopiaManual] = useState(false);
  /** Si no hay canal, se dice antes de generar y no se deja un contacto «esperando» sin fin (V2-010). */
  const [canalApagado, setCanalApagado] = useState(false);
  // El botón tocado ya no está cuando sale el código: el foco pasa a su título, si nadie lo movió a otra cosa.
  const tituloCodigo = useRef<HTMLParagraphElement>(null);
  /** El servidor contestó cuando la persona ya había deslizado (VS-97). */
  const seFue = useRef(false);
  useEffect(() => {
    const titulo = tituloCodigo.current;
    const activo = document.activeElement;
    if (enlace && titulo && (activo === null || activo.contains(titulo))) llevarA(titulo, !seFue.current);
  }, [enlace]);
  useEffect(() => {
    let vigente = true;
    void consultarCanal().then((estado) => {
      if (vigente) setCanalApagado(estado === "no_disponible");
    });
    return () => {
      vigente = false;
    };
  }, []);

  const mostrar = async (nuevoEnlace: string, vinculoId: string) => {
    setVinculoCreado(vinculoId);
    setEnlace(nuevoEnlace);
    setQr(
      await QRCode.toDataURL(nuevoEnlace, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 480,
        color: { dark: "#0a0c0f", light: "#ffffff" },
      }),
    );
  };

  // «Ver el código»: se enseña el mismo, sin generar otro.
  useEffect(() => {
    if (accion !== "ver" || !para) return;
    const vigente = codigoVigente(para.id);
    if (vigente) void mostrar(vigente.enlace, vigente.vinculoId);
    // Solo al abrir: la tarjeta se monta de nuevo si cambia el contacto o su vínculo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Entrar recarga la app. Los de un contacto que ya está en el círculo no hacen falta: siguen en su ficha. */
  const anotar = () => {
    if (!para) anotarCodigoPorCrear({ nombre, telefono });
  };
  const cancelar = () => {
    tomarCodigoPorCrear();
    onCerrar();
  };

  const generar = async () => {
    if (nombre.trim() === "" || ocupado) return;
    // Un teléfono que no sirve para llamar no se guarda: se dice por qué (V1-008).
    const validado = telefono.trim() === "" ? null : validarTelefono(telefono);
    if (validado && !validado.ok) {
      setError({ texto: validado.mensaje });
      return;
    }
    setOcupado(true);
    setError(null);
    const sigueAhi = dondeEstaba();
    try {
      const creada = await crearInvitacion({
        nombre,
        telefono: validado?.ok ? validado.numero : "",
        relacion: "",
        radioAvisoM: 0,
        ...(para ? { reemplazaId: para.id } : {}),
      });
      seFue.current = !sigueAhi();
      if (creada.canal === "sin_sesion" && googleDisponible) {
        setSinSesion(true);
        anotar();
        return;
      }
      if (!("enlace" in creada)) {
        setError({ texto: TEXTO_CODIGO_NO_CREADO[creada.canal], seFue: seFue.current });
        return;
      }
      setSinCanal(creada.canal === "no_disponible");
      await mostrar(creada.enlace, creada.vinculoId);
    } finally {
      setOcupado(false);
    }
  };

  const aceptada = contactos.some(
    (c) => c.vinculoId === vinculoCreado && vinculoCreado !== null && c.actualizadoEn > 0,
  );

  const compartir = async () => {
    if (!enlace) return;
    // navigator.share abre la hoja nativa (WhatsApp incluido); si no existe, se copia.
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Vecino Seguro — círculo de cuidado",
          text: "Compárteme tu ubicación en Vecino Seguro. Tú eliges por cuánto tiempo y puedes cortarla cuando quieras:",
          url: enlace,
        });
        return;
      } catch {
        // Cancelado o sin soporte: cae a copiar.
      }
    }
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para copiar: el enlace queda a la vista para copiarlo a mano (V1-011).
      setCopiaManual(true);
    }
  };

  return (
    <Tarjeta como="div" className="space-y-3">
      {aceptada ? (
        <div role="status" className="space-y-3">
          <Aviso tono="info" icono="check">
            {nombre.trim()} aceptó: cuando esté compartiendo, verás dónde está en el mapa y en tu
            Círculo.
          </Aviso>
          <Boton onClick={onCerrar} className="w-full">
            Listo
          </Boton>
        </div>
      ) : !enlace ? (
        <>
          {canalApagado ? (
            <div role="status">
              <Aviso tono="info" icono="candado">
                En esta versión el Círculo todavía no está activo: no se puede generar un código
                porque la ubicación no llegaría. Cuando se active, vas a poder invitar desde aquí.
              </Aviso>
            </div>
          ) : null}
          <p tabIndex={-1} data-titulo-panel className="scroll-mt-4 text-base font-medium text-texto outline-none">
            {accion === "otro" ? `Otro código para ${para?.nombre}` : "¿A quién quieres cuidar?"}
          </p>
          <p className="text-base leading-relaxed text-suave">
            {accion === "otro" ? "El código anterior deja de servir. " : null}
            Genera un código y muéstraselo (o mándale el enlace). Cuando lo acepte, esa
            persona decide por cuánto tiempo te comparte su ubicación.
          </p>
          <CampoTexto
            etiqueta="Nombre (solo lo ves tú)"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Rosa (mamá)"
          />
          <CampoTexto
            etiqueta="Teléfono (opcional, para llamarla a un toque)"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            placeholder="+51 987 654 321"
            inputMode="tel"
          />
          {sinSesion ? (
            // Corto: al 200 % en 360×640 caben el motivo y el botón encima de la barra.
            <div className="scroll-mt-4 space-y-3">
              <MotivoParaEntrar enfocar seFue={seFue.current}>
                Tu sesión se cerró. Para crear el código, entra otra vez con tu cuenta.
              </MotivoParaEntrar>
              <BotonDeGoogle
                {...salida}
                alTocar={() => {
                  anotar();
                  entrar("/circulo");
                }}
              />
            </div>
          ) : null}
          {sinSesion && !para ? (
            <p className="text-base leading-relaxed text-tenue">Al volver sigues con los datos que escribiste.</p>
          ) : null}
          {error ? (
            <div ref={avisoDeError} role="alert" className="scroll-mt-4">
              <Aviso tono="alerta" icono="alerta">
                {error.texto}
              </Aviso>
            </div>
          ) : null}
          <FilaBotones>
            <Boton onClick={cancelar} variante="secundario">
              Cancelar
            </Boton>
            {sinSesion ? null : (
              <Boton
                ref={botonGenerar}
                disabled={nombre.trim() === "" || ocupado || canalApagado}
                aria-describedby={canalApagado ? "motivo-sin-canal" : undefined}
                onClick={() => void generar()}
              >
                {ocupado ? "Generando…" : "Generar código"}
              </Boton>
            )}
          </FilaBotones>
          {canalApagado ? (
            <p id="motivo-sin-canal" className="text-base leading-relaxed text-tenue">
              «Generar código» está apagado porque el Círculo todavía no funciona en esta versión.
            </p>
          ) : null}
        </>
      ) : (
        <>
          <p ref={tituloCodigo} tabIndex={-1} className="scroll-mt-4 text-base font-medium text-texto outline-none">
            Muéstrale este código a {nombre.trim()}
          </p>
          {qr ? (
            <img
              src={qr}
              alt={`Código QR del vínculo para ${nombre.trim()}`}
              className="mx-auto w-56 rounded-xl bg-white p-2"
            />
          ) : null}
          <p className="text-center text-base leading-relaxed text-tenue">
            La clave del cifrado viaja dentro del código, nunca por nuestro servidor.
            Sirve durante 24 horas desde que se generó. Quien lo acepte elige por cuánto tiempo comparte — y puede
            cortar cuando quiera.
          </p>
          {sinCanal ? (
            <Aviso tono="alerta" icono="alerta">
              En esta versión el canal del círculo todavía no está activo: el código se genera,
              pero la ubicación no va a llegar.
            </Aviso>
          ) : null}
          {copiaManual ? (
            <CampoTexto
              etiqueta="No pudimos copiarlo solos. Mantén apretado el enlace para copiarlo:"
              readOnly
              value={enlace ?? ""}
              onFocus={(e) => e.currentTarget.select()}
            />
          ) : null}
          <FilaBotones>
            <Boton onClick={() => void compartir()}>
              <Icono nombre="enlace" className="h-4 w-4" />
              {copiado ? "Enlace copiado" : "Enviar enlace"}
            </Boton>
            <Boton onClick={onCerrar} variante="secundario">
              Listo
            </Boton>
          </FilaBotones>
        </>
      )}
    </Tarjeta>
  );
}

/* --- Leer un codigo -------------------------------------------------------------------- */

/** Quien quiere que lo vean no crea el código: lo pide. Se abre el menú de compartir o se copia; nada sale solo. */
function PedirCodigo() {
  /** Otro objeto en cada toque, para volver a traerlo a la vista. */
  const [copia, setCopia] = useState<{ texto: string; hecha: boolean } | null>(null);
  // Con letra grande el resultado sale debajo de la barra y parece que el toque no hizo nada (V2-200).
  const { aviso: resultado, boton } = useFalloALaVista(copia, false);
  const pedir = async () => {
    const url = `${window.location.origin}/circulo`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Vecino Seguro", text: TEXTO_PEDIR_CODIGO, url });
        return;
      } catch (error) {
        // Cerró el menú sin elegir: no hay nada que copiar.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    const mensaje = `${TEXTO_PEDIR_CODIGO} ${url}`;
    try {
      await navigator.clipboard.writeText(mensaje);
      setCopia({ texto: mensaje, hecha: true });
    } catch {
      setCopia({ texto: mensaje, hecha: false });
    }
  };
  return (
    <>
      <Boton ref={boton} onClick={() => void pedir()} className="w-full">
        <Icono nombre="enlace" className="h-4 w-4" />
        Pedirlo por mensaje
      </Boton>
      {/* Está desde antes, vacío, para que lo que entre se anuncie. */}
      <div ref={resultado} role="status" className="scroll-mt-4 empty:mb-0">
        {copia?.hecha ? (
          <p className="text-base leading-relaxed text-suave">Mensaje copiado: pégalo en su chat y envíalo.</p>
        ) : null}
        {copia && !copia.hecha ? (
          <CampoTexto
            etiqueta="No pudimos copiarlo solos. Mantén apretado el mensaje para copiarlo:"
            readOnly
            value={copia.texto}
            onFocus={(e) => e.currentTarget.select()}
          />
        ) : null}
      </div>
    </>
  );
}

function LeerCodigo({
  onInvitacion,
  onCerrar,
}: {
  onInvitacion: (invitacion: InvitacionCirculo) => void;
  onCerrar: () => void;
}) {
  const [pegado, setPegado] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** Solo el fallo de «Continuar»: la cámara repite el suyo varias veces por segundo y movería la pantalla. */
  const [falloAlPegar, setFalloAlPegar] = useState<{ texto: string } | null>(null);
  const { aviso: avisoDeError, boton: botonContinuar } = useFalloALaVista(falloAlPegar, false);
  /** La cámara no se abrió: pasa una vez, porque se tocó «Escanear QR», y se dice junto a ese botón. */
  const [falloDeCamara, setFalloDeCamara] = useState<{ texto: string } | null>(null);
  const { aviso: avisoDeCamara, boton: botonEscanear } = useFalloALaVista(falloDeCamara, false);
  const [escaneando, setEscaneando] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pararRef = useRef<() => void>(() => {});

  const procesar = useCallback(
    async (texto: string, pegadoAMano = false) => {
      const fallar = (motivo: string) => {
        setError(motivo);
        if (pegadoAMano) setFalloAlPegar({ texto: motivo });
        return false;
      };
      const hora = await pedirHora();
      if (hora === null) return fallar(TEXTO_SIN_CONEXION_PARA_CODIGO);
      const lectura = leerInvitacion(texto, hora);
      if (lectura.estado !== "vigente") {
        return fallar(
          lectura.estado === "vencida"
            ? TEXTO_VENCIDA
            : "Ese código no es una invitación válida de Vecino Seguro.",
        );
      }
      onInvitacion(lectura.invitacion);
      return true;
    },
    [onInvitacion],
  );

  const escanear = async () => {
    setError(null);
    setFalloDeCamara(null);
    const detector = crearDetector();
    if (!detector) {
      setFalloDeCamara({ texto: "Este navegador no puede escanear. Pega el enlace de abajo." });
      return;
    }

    /*
     * OJO CON EL ORDEN (arreglo del bug "la camara no se abre"): el <video> esta SIEMPRE
     * montado (oculto cuando no se escanea), asi que videoRef.current existe aqui mismo.
     * La version anterior hacia setEscaneando(true) y leia el ref en la misma pasada —
     * React aun no habia pintado el <video>, el ref era null y la funcion retornaba en
     * silencio con el stream abierto pero sin conectar: camara encendida, pantalla negra.
     */
    const video = videoRef.current;
    if (!video) {
      setFalloDeCamara({ texto: "No se pudo preparar la cámara. Pega el enlace de abajo." });
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
    } catch {
      // Permiso denegado, sin camara, o contexto no seguro (getUserMedia exige HTTPS).
      setFalloDeCamara({ texto: "No se pudo abrir la cámara. Revisa el permiso, o pega el enlace de abajo." });
      return;
    }

    try {
      video.srcObject = stream;
      await video.play();
      setEscaneando(true);

      let activo = true;
      pararRef.current = () => {
        activo = false;
        for (const pista of stream.getTracks()) pista.stop();
        video.srcObject = null;
        setEscaneando(false);
      };

      const ciclo = async () => {
        while (activo) {
          try {
            const codigos = await detector.detect(video);
            const valor = codigos[0]?.rawValue;
            if (valor && (await procesar(valor))) {
              pararRef.current();
              return;
            }
          } catch {
            // Un frame ilegible no corta el ciclo.
          }
          await new Promise((r) => setTimeout(r, 350));
        }
      };
      void ciclo();
    } catch {
      // play() puede fallar (p. ej. pestana en segundo plano): soltar la camara siempre.
      for (const pista of stream.getTracks()) pista.stop();
      video.srcObject = null;
      setFalloDeCamara({ texto: "No se pudo mostrar la cámara. Pega el enlace de abajo." });
      setEscaneando(false);
    }
  };

  useEffect(() => () => pararRef.current(), []);

  // Al abrirse la cámara, su panel sube hasta arriba: si no, «Cancelar» quedaba bajo la barra (V2-199). El botón
  // tocado ya no está, así que el foco pasa al título.
  const titulo = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!escaneando) return;
    titulo.current?.focus({ preventScroll: true });
    titulo.current?.scrollIntoView({ block: "start" });
  }, [escaneando]);

  return (
    <Tarjeta como="div" className="space-y-3">
      <p tabIndex={-1} data-titulo-panel ref={titulo} className="scroll-mt-4 text-base font-medium text-texto outline-none">
        {escaneando ? "Escanea su código" : "Pídele un código a la persona que quieres que te vea"}
      </p>
      {/* Con la cámara abierta sobra todo esto: empujaba «Cancelar» bajo la barra (V2-199). */}
      {escaneando ? null : (
        <>
          <p className="text-base leading-relaxed text-suave">
            Lo crea esa persona en su teléfono. Cuando lo aceptes, verá tu ubicación por el tiempo que elijas.
          </p>
          <PedirCodigo />
          <p className="border-t border-borde pt-3 text-base font-medium text-texto">¿Ya te mandó su código?</p>
        </>
      )}

      {/* Siempre montado: el arreglo de la camara depende de que el ref exista ANTES
          de escanear. Oculto no ocupa sitio ni pide nada. */}
      <video
        ref={videoRef}
        // La cámara de un teléfono en vertical es más alta que ancha: se recorta a la vista, no para leer el código.
        className={escaneando ? "max-h-[45dvh] w-full rounded-xl object-cover" : "hidden"}
        muted
        playsInline
        aria-label="Vista de la cámara para escanear el código QR"
      />
      {!escaneando ? (
        <Boton ref={botonEscanear} onClick={() => void escanear()} variante="secundario" className="w-full">
          <Icono nombre="camara" className="h-4 w-4" />
          Escanear QR
        </Boton>
      ) : null}
      {falloDeCamara ? (
        <div ref={avisoDeCamara} role="alert" className="scroll-mt-4">
          <Aviso tono="alerta" icono="alerta">
            {falloDeCamara.texto}
          </Aviso>
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <span className="h-px flex-1 bg-borde" />
        <span className="text-xs uppercase tracking-wide text-tenue">o pega el enlace</span>
        <span className="h-px flex-1 bg-borde" />
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="min-w-[min(100%,9rem)] flex-1">
          <CampoTexto
            etiqueta="Enlace de la invitación"
            etiquetaOculta
            value={pegado}
            onChange={(e) => {
              setPegado(e.target.value);
              setError(null);
              setFalloDeCamara(null);
            }}
            placeholder="https://…/circulo#v=…"
          />
        </div>
        <Boton
          ref={botonContinuar}
          disabled={pegado.trim() === ""}
          onClick={() => {
            setError(null);
            setFalloDeCamara(null);
            void procesar(pegado, true);
          }}
          variante="secundario"
          className="shrink-0"
        >
          Continuar
        </Boton>
      </div>

      {error ? (
        <div ref={avisoDeError} role="alert" className="scroll-mt-4">
          <Aviso tono="alerta" icono="alerta">
            {error}
          </Aviso>
        </div>
      ) : null}

      <Boton
        onClick={() => {
          pararRef.current();
          onCerrar();
        }}
        variante="secundario"
        className="w-full"
      >
        Cancelar
      </Boton>
    </Tarjeta>
  );
}

/* --- Consentimiento: la decision es de quien comparte ---------------------------------- */

function Consentimiento({
  invitacion,
  onCerrar,
  onAceptada,
}: {
  invitacion: InvitacionCirculo;
  onCerrar: () => void;
  onAceptada: (seFue: boolean) => void;
}) {
  const { aceptarInvitacion, otorgamientos, envios } = useCirculo();
  const { solicitar } = useUbicacion();
  const [duracion, setDuracion] = useState("1h");
  const [error, setError] = useState<{ texto: string; seFue?: boolean } | null>(null);
  const [abiertoEn] = useState(() => horaDelServidor() ?? Date.now());
  const [ocupado, setOcupado] = useState(false);
  const { aviso: avisoDeError, boton: botonCompartir } = useFalloALaVista(error, ocupado);
  const mismoNombre = comparteConOtroDeEseNombre(
    otorgamientos.filter((o) => envios[o.vinculoId]?.resultado !== "sin_vinculo"),
    invitacion,
    abiertoEn,
  );

  return (
    <Tarjeta como="div" className="space-y-3 border-marca/30">
      <p tabIndex={-1} data-titulo-panel className="scroll-mt-4 text-base font-medium text-texto outline-none">
        <span className="font-mono text-marca">{invitacion.alias}</span> quiere ver tu ubicación
      </p>
      {mismoNombre ? (
        <Aviso tono="alerta" icono="alerta">
          {textoMismoNombre(invitacion.alias)}
        </Aviso>
      ) : null}
      <p className="text-base leading-relaxed text-texto">
        <span className="font-mono text-marca">{invitacion.alias}</span> {TEXTO_UBICACION_EXACTA}
      </p>
      <p className="text-base leading-relaxed text-texto">{TEXTO_UBICACION_CIRCULO}</p>
      <p className="text-base leading-relaxed text-suave">
        Si aceptas, tu posición viajará cifrada y solo esa persona podrá abrirla. Tú eliges
        por cuánto tiempo, y puedes cortar cuando quieras con &ldquo;Dejar de
        compartir&rdquo;, sin esperar el plazo: tu teléfono deja de enviar al momento. Si ambos
        tienen conexión, esa persona lo verá en menos de medio minuto con la app abierta, o al
        abrirla. Sin conexión, tu último punto puede verse unos 15 minutos más.
      </p>

      <div>
        {/* El grupo ya lleva este nombre: sin `aria-hidden` se oiría dos veces. */}
        <p aria-hidden className="mb-1.5 text-xs font-semibold text-texto">
          ¿Por cuánto tiempo?
        </p>
        <GrupoChips
          etiqueta="¿Por cuánto tiempo?"
          opciones={DURACIONES_COMPARTIR.map((d) => ({ valor: d.id, texto: d.etiqueta }))}
          valor={duracion}
          onCambio={setDuracion}
        />
      </div>

      {error ? (
        <div ref={avisoDeError} role="alert" className="scroll-mt-4">
          <Aviso tono="alerta" icono="alerta">
            {error.texto}
          </Aviso>
        </div>
      ) : null}

      <FilaBotones>
        <Boton onClick={onCerrar} variante="secundario">
          Ahora no
        </Boton>
        <Boton
          ref={botonCompartir}
          disabled={ocupado}
          onClick={async () => {
            setError(null);
            const sigueAhi = dondeEstaba();
            // El permiso de ubicación se pide en este mismo toque: sin él, el navegador no
            // entrega ninguna posición y no se compartiría nada (V1-009).
            solicitar();
            setOcupado(true);
            const resultado = await aceptarInvitacion(invitacion, duracion);
            setOcupado(false);
            const seFue = !sigueAhi();
            if (resultado === "ok") onAceptada(seFue);
            else {
              setError({
                seFue,
                texto:
                  resultado === "vencida"
                    ? TEXTO_VENCIDA
                    : resultado === "otra_clave"
                      ? TEXTO_CODIGO_NO_COINCIDE
                      : resultado === "sin_conexion"
                        ? TEXTO_SIN_CONEXION_PARA_CODIGO
                        : "Ya habías dejado de compartir con este código. Pide uno nuevo.",
              });
            }
          }}
        >
          Compartir mi ubicación
        </Boton>
      </FilaBotones>
    </Tarjeta>
  );
}

/* --- Seccion completa -------------------------------------------------------------------- */

type Vista = "cerrado" | "mostrar" | "leer";

/** Cada cuánto se vuelve a leer solo un enlace que no se pudo leer. Con la app oculta, nada. */
const RELEER_ENLACE_MS = 20_000;

const ETIQUETA_ENVIO: Record<EstadoDeEnvio, string> = {
  enviando: "Enviando tu ubicación…",
  enviada: "Tu ubicación se envió",
  no_disponible: "No le llega",
  sin_vinculo: "No le llega",
  falla: "No se está enviando",
};

/** La dirección seudónima de la sesión, como en lo demás que se guarda por cuenta (ADR-139); null sin sesión. */
const cuentaDe = (id: string | null): Promise<string | null> =>
  id === null
    ? Promise.resolve(null)
    : derivarIdentidadDeCuenta(id, 0).then(
        ({ direccion }) => direccion,
        () => null,
      );

/** Decidido el permiso, el enlace sale de la dirección y de lo guardado. */
const quitarEnlace = () => {
  olvidarInvitacion(() => window.localStorage);
  if (window.location.hash.startsWith("#v=")) window.history.replaceState({}, "", window.location.pathname);
};

export function VincularCirculo({
  tocadoEn,
  para,
  alCerrarPara,
}: {
  tocadoEn: Tocado;
  /** «Enviarle un código» desde la ficha de un contacto: abre el código con sus datos. */
  para: ContactoCirculo | null;
  alCerrarPara: () => void;
}) {
  const {
    otorgamientos,
    revocarOtorgamiento,
    olvidarInservible,
    envios,
    sinEnviarDesde,
    permisosSinCuenta,
    olvidarPermisosSinCuenta,
    tomarCodigoPorCrear,
  } = useCirculo();
  const ubicacion = useUbicacion();
  const { solicitar } = ubicacion;
  const pasos = usePasosDeUbicacion();
  const [vista, setVista] = useState<Vista>("cerrado");
  const [pendiente, setPendiente] = useState<InvitacionCirculo | null>(null);
  const hora = useHoraDelServidor();
  const ahora = hora ?? Date.now();
  const [aviso, setAviso] = useState<string | null>(null);
  /** A quiénes se acaba de cortar, para que no se sienta que no pasó nada (V1-039). */
  const [cortados, setCortados] = useState<readonly OtorgamientoCirculo[]>([]);
  const [enlaceRoto, setEnlaceRoto] = useState(false);
  const seccion = useRef<HTMLElement>(null);
  /** El permiso que se acaba de dar en esta pantalla. Otro objeto en cada aceptación, aunque sea el mismo vínculo. */
  const [aceptado, setAceptado] = useState<{ vinculoId: string; seFue: boolean } | null>(null);
  const comparto = useRef<HTMLDivElement>(null);
  // La tarjeta con el botón tocado ya no está: sin esto la persona quedaba más abajo y sin foco (V2-153).
  useEffect(() => {
    if (aceptado && comparto.current) llevarA(comparto.current, !aceptado.seFue);
  }, [aceptado]);

  // Está más arriba que el botón de cortar: que se vea sin tener que subir.
  const corte = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (cortados.length > 0) corte.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [cortados]);

  // Lo que se tocó desaparece: el foco pasa al panel que se abre o al botón que lo abrió (V2-172).
  const botonVer = useRef<HTMLButtonElement>(null);
  const botonVean = useRef<HTMLButtonElement>(null);
  /** La fila de esos dos: lleva el margen para que el botón no quede pegado al borde. */
  const filaDeAbrir = useRef<HTMLDivElement>(null);
  const focoPendiente = useRef<"panel" | "ver" | "vean" | null>(null);
  useEffect(() => {
    const destino = focoPendiente.current;
    if (!destino) return;
    focoPendiente.current = null;
    const nodo =
      destino === "panel"
        ? seccion.current?.querySelector<HTMLElement>("[data-titulo-panel]")
        : (destino === "ver" ? botonVer : botonVean).current;
    nodo?.focus({ preventScroll: true });
    // La barra de abajo la descuenta `scroll-padding-bottom`.
    (destino === "panel" ? nodo : filaDeAbrir.current)?.scrollIntoView({ block: "nearest" });
  }, [vista, pendiente]);

  // Al volver de un panel los dos botones entran como un paso atrás de Reportar (`.paso-entra`, ADR-143); al abrir
  // el Círculo no: ahí ya entra la pantalla.
  const hayPanel = vista !== "cerrado" || pendiente !== null || para !== null;
  const [huboPanel, setHuboPanel] = useState(false);
  useEffect(() => {
    if (hayPanel) setHuboPanel(true);
  }, [hayPanel]);

  // El botón está más abajo, en la ficha: se sube hasta el código.
  useEffect(() => {
    if (para !== null && seccion.current) llevarA(seccion.current);
  }, [para]);

  // Vuelve de entrar con Google a crear el código que quedó a medias (V2-168).
  const [retomado, setRetomado] = useState<CodigoPorCrear | null>(null);
  useEffect(() => {
    const datos = tomarCodigoPorCrear();
    if (!datos) return;
    setRetomado(datos);
    setVista("mostrar");
    if (seccion.current) llevarA(seccion.current);
  }, [tomarCodigoPorCrear]);

  /** El servidor no respondió: el enlace sigue donde estaba y se puede releer (V2-165). Otro objeto en cada toque. */
  const [sinLeer, setSinLeer] = useState<{ vez: number } | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const enCurso = useRef(false);
  // Al abrir, la app puede montar el Círculo un instante antes de saber que había que pedir cuenta.
  const sigue = useRef(true);
  useEffect(() => {
    sigue.current = true;
    return () => {
      sigue.current = false;
    };
  }, []);
  const { data: sesion, status } = useSession();
  const conSesion = useRef(false);
  conSesion.current = status === "authenticated";
  const idCuenta = useRef<string | null>(null);
  idCuenta.current = sesion?.user?.id ?? null;
  // Leer los Términos desmonta el Círculo: hasta que conste que los aceptó, la invitación leída no se gasta.
  const aceptoTerminos = useApp().consentimiento?.versionTerminos === VERSION_TERMINOS;
  const [leida, setLeida] = useState(false);
  useEffect(() => {
    if (leida && aceptoTerminos) olvidarInvitacion(() => window.localStorage);
  }, [leida, aceptoTerminos]);
  const pidioReleer = useRef(false);
  const sigueAlReleer = useRef<() => boolean>(() => true);

  // Si la persona llego con un enlace de invitacion (#v=...), se abre el consentimiento
  // directo: es el gesto de "el otro lo lee" hecho por WhatsApp en vez de camara.
  // Tambien se revisa la invitacion que la puerta de acceso guardo si el enlace se abrio
  // sin sesion: tras entrar y volver al circulo, el consentimiento reaparece solo.
  const leerEnlace = useCallback(() => {
    const enDireccion = window.location.hash;
    const enLaDireccion = enDireccion.startsWith("#v=");
    const pedidaEn = Date.now();

    if (enCurso.current) return;
    if (!enLaDireccion && !hayInvitacionGuardada(() => window.localStorage, pedidaEn)) return setSinLeer(null);
    enCurso.current = true;
    const leido = pedirHora().then(async (hora) => ({ hora, cuenta: await cuentaDe(idCuenta.current) }));
    void leido.then(({ hora, cuenta }) => {
      // Quitado ya el Círculo, no se gasta ni el enlace ni lo guardado: son de quien entre.
      if (!sigue.current) return;
      enCurso.current = false;
      setLeyendo(false);
      const pidio = pidioReleer.current;
      pidioReleer.current = false;
      // La que leyó otra cuenta no es de quien mira: para esta no hay nada que leer.
      const crudo = enLaDireccion ? enDireccion : invitacionGuardada(() => window.localStorage, pedidaEn, cuenta);
      if (crudo === "") return setSinLeer(null);
      // Sin conexión no se toca el enlace ni lo guardado. Solo se vuelve a anunciar a quien tocó «Reintentar».
      if (hora === null) return setSinLeer((antes) => (antes && !pidio ? antes : { vez: (antes?.vez ?? 0) + 1 }));
      setSinLeer(null);
      // El botón se va: el foco pasa a donde sale la respuesta.
      if (pidio && seccion.current) llevarA(seccion.current, sigueAlReleer.current());
      const lectura = leerInvitacion(crudo, hora);
      // Con sesión, la invitación queda guardada, no en la dirección: cerrar sesión la borra (ADR-176).
      if (conSesion.current) {
        anotarInvitacionLeida(() => window.localStorage, { fragmento: crudo, enLaDireccion, cuenta }, Date.now());
        setLeida(true);
      }
      if (lectura.estado === "invalida") {
        // Un enlace cortado al pegarlo no debe fallar en silencio (V1-010).
        if (crudo.startsWith("#v=")) {
          setEnlaceRoto(true);
          if (conSesion.current) window.history.replaceState({}, "", window.location.pathname);
        }
        return;
      }
      if (lectura.estado === "vigente") setPendiente(lectura.invitacion);
      else setAviso(TEXTO_VENCIDA);
      // Se limpia el fragmento para que recargar no re-abra el consentimiento. Sin sesión se deja hasta que se
      // decida: si resulta que había que entrar, la puerta de acceso lo guarda de ahí.
      if (conSesion.current) window.history.replaceState({}, "", window.location.pathname);
    });
  }, []);
  useEffect(leerEnlace, [leerEnlace]);

  // La invitación que venció sin decidirse se dice una vez (ADR-176). Hasta que conste que aceptó los Términos, que
  // desmontan el Círculo, la marca se queda.
  const cuentaConSesion = status === "authenticated" ? (sesion?.user?.id ?? null) : null;
  // Saberlo tarda (hay que derivar la cuenta): mientras, se le guarda el sitio para que al llegar no baje los botones.
  const [guardaSitio, setGuardaSitio] = useState(false);
  const sigueAlAbrir = useRef<() => boolean>(() => true);
  useLayoutEffect(() => {
    sigueAlAbrir.current = dondeEstaba();
    if (window.location.hash.startsWith("#v=")) return;
    setGuardaSitio(puedeHaberInvitacionVencida(() => window.localStorage, Date.now()));
  }, []);
  useEffect(() => {
    // Con el enlace en la dirección ya volvió a abrirlo: no hay nada que decirle.
    if (cuentaConSesion === null || window.location.hash.startsWith("#v=")) return;
    let sigueAbierto = true;
    void cuentaDe(cuentaConSesion).then((cuenta) => {
      if (!sigueAbierto) return;
      setGuardaSitio(false);
      if (!hayInvitacionVencida(() => window.localStorage, Date.now(), cuenta)) return;
      setAviso(TEXTO_INVITACION_CERRADA);
      if (aceptoTerminos) olvidarInvitacion(() => window.localStorage);
    });
    return () => {
      sigueAbierto = false;
    };
  }, [cuentaConSesion, aceptoTerminos]);

  // Con letra grande queda debajo de la pantalla, y se dice una sola vez: se trae a la vista.
  const dondeSeAvisa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (aviso !== TEXTO_INVITACION_CERRADA || !sigueAlAbrir.current()) return;
    dondeSeAvisa.current?.scrollIntoView({ block: "nearest" });
  }, [aviso, aceptoTerminos]);

  // Se relee solo al volver la red o la vista. Con otra cosa abierta espera: no se la empuja hacia abajo.
  const puedeReleer = sinLeer !== null && vista === "cerrado" && !para && !pendiente;
  useEffect(() => {
    if (!puedeReleer) return;
    const parar = sondearALaVista(leerEnlace, RELEER_ENLACE_MS);
    window.addEventListener("online", leerEnlace);
    return () => {
      parar();
      window.removeEventListener("online", leerEnlace);
    };
  }, [leerEnlace, puedeReleer]);

  const vigentes = otorgamientos.filter((o) => vigenciaDe(o, ahora) === "activo");
  const terminados = terminadosHacePoco(otorgamientos, hora);
  // El "caduca en X min" de la lista se refresca solo, y a la hora justa el que termina sale de ella.
  useRedibujarA(Date.now() + Math.min(30_000, ...vigentes.map((o) => (o.expiraEn ?? Infinity) - ahora)));
  const activos = vigentes.filter((o) => o.inservible === undefined);
  const recien = activos.find((o) => o.vinculoId === aceptado?.vinculoId);
  const repetidos = nombresRepetidos(vigentes);
  const compartir = estadoDeCompartir(
    ubicacion.estado,
    puntoVigente(ubicacion, Date.now()),
    sinEnviarDesde,
    Date.now(),
    ubicacion.permitida,
  );
  const envioDe = (o: OtorgamientoCirculo) => estadoDeEnvio(envios[o.vinculoId], o.otorgadoEn, hora);
  /** Los alias que están en ese estado, o "" si no hay ninguno. */
  const aliasEn = (estado: EstadoDeEnvio) =>
    compartir === "compartiendo"
      ? activos.filter((o) => envioDe(o) === estado).map((o) => o.aliasObservador).join(", ")
      : "";
  const nadieRecibe = activos.every((o) =>
    ["sin_vinculo", "no_disponible"].includes(envioDe(o)),
  );
  const recienCortados = cortados
    .filter((c) => !activos.some((o) => o.vinculoId === c.vinculoId))
    .map((c) => c.aliasObservador)
    .join(", ");
  const todoSale = compartir === "compartiendo" && activos.every((o) => envioDe(o) === "enviada");

  return (
    <section ref={seccion} tabIndex={-1} className="scroll-mt-4 space-y-2 outline-none">
      <TituloSeccion>Compartir ubicación con tu familia</TituloSeccion>

      {aviso ? (
        <div ref={dondeSeAvisa} role="alert" className="scroll-mt-4">
          <Aviso tono="alerta" icono="alerta">
            {aviso}
          </Aviso>
        </div>
      ) : guardaSitio && status !== "unauthenticated" ? (
        // Ni se ve ni se lee: ocupa lo mismo que la frase que puede venir.
        <div aria-hidden className="invisible">
          <Aviso tono="alerta" icono="alerta">
            {TEXTO_INVITACION_CERRADA}
          </Aviso>
        </div>
      ) : null}
      {sinLeer ? (
        <div className="space-y-2">
          <div key={sinLeer.vez} role="alert">
            <Aviso tono="alerta" icono="alerta">
              {TEXTO_SIN_CONEXION_PARA_CODIGO}
            </Aviso>
          </div>
          {/* No se apaga mientras espera: perdería el foco. */}
          <Boton
            onClick={() => {
              sigueAlReleer.current = dondeEstaba();
              pidioReleer.current = true;
              setLeyendo(true);
              leerEnlace();
            }}
            variante="secundario"
            className="w-full"
          >
            {leyendo ? "Reintentando…" : "Reintentar"}
          </Boton>
        </div>
      ) : null}
      {permisosSinCuenta ? (
        <div role="status">
          <Aviso tono="info" icono="ubicacion">
            {TEXTO_PERMISOS_SIN_CUENTA}
          </Aviso>
          <Boton
            onClick={() => {
              olvidarPermisosSinCuenta();
              // El botón desaparece: el foco pasa a donde se acepta el código nuevo.
              seccion.current?.focus({ preventScroll: true });
            }}
            variante="secundario"
            className="mt-2 w-full"
          >
            Entendido
          </Boton>
        </div>
      ) : null}
      <AvisosDeCorte tocadoEn={tocadoEn} />
      {recienCortados !== "" ? (
        <div ref={corte} role="status" className="scroll-mt-4">
          <Aviso tono="info" icono="check">
            Dejaste de compartir tu ubicación con {recienCortados}.
          </Aviso>
        </div>
      ) : null}
      {/* Está desde antes, vacío, para que se anuncie al terminar el tiempo (V2-133). */}
      <div role="status" className="space-y-2 empty:mb-0">
        {terminados.map((o) => (
          <Aviso key={o.vinculoId} tono="info" icono="reloj">
            {textoTiempoTerminado(o)}
          </Aviso>
        ))}
      </div>
      {enlaceRoto ? (
        <div role="alert">
          <Aviso tono="alerta" icono="alerta">
            Este enlace no sirve: está cortado o dañado. Pídele a tu familiar que genere otro código
            y te lo mande de nuevo.
          </Aviso>
        </div>
      ) : null}

      {pendiente ? (
        <div className="paso-entra">
          <Consentimiento
            invitacion={pendiente}
            onCerrar={() => {
              quitarEnlace();
              focoPendiente.current = "vean";
              setPendiente(null);
            }}
            onAceptada={(seFue) => {
              quitarEnlace();
              setPendiente(null);
              setAceptado({ vinculoId: pendiente.id, seFue });
            }}
          />
        </div>
      ) : null}

      {vista === "cerrado" && !pendiente && !para ? (
        <div ref={filaDeAbrir} className={`scroll-mt-4 ${huboPanel ? "paso-entra paso-atras" : ""}`}>
          <FilaBotones>
            <Boton
              ref={botonVer}
              onClick={() => {
                focoPendiente.current = "panel";
                setVista("mostrar");
              }}
            >
              <Icono nombre="personas" className="h-4 w-4" />
              Quiero ver a alguien
            </Boton>
            <Boton
              ref={botonVean}
              onClick={() => {
                focoPendiente.current = "panel";
                setVista("leer");
              }}
              variante="secundario"
            >
              <Icono nombre="camara" className="h-4 w-4" />
              Quiero que me vean
            </Boton>
          </FilaBotones>
        </div>
      ) : null}

      {para || vista === "mostrar" ? (
        <div className="paso-entra">
          <MostrarCodigo
            key={para ? `${para.id}:${para.vinculoId ?? ""}` : "nuevo"}
            para={para}
            retomado={retomado}
            onCerrar={() => {
              if (!para) focoPendiente.current = "ver";
              setVista("cerrado");
              setRetomado(null);
              if (para) {
                alCerrarPara();
                // Con letra grande el comienzo de la sección queda arriba: se lleva la vista junto con el foco.
                if (seccion.current) llevarA(seccion.current);
              }
            }}
          />
        </div>
      ) : null}
      {!para && vista === "leer" ? (
        <div className="paso-entra">
          <LeerCodigo
            onInvitacion={(invitacion) => {
              // Ya leyó un código por aquí: el enlace no se le vuelve a poner delante.
              setSinLeer(null);
              setAviso(null);
              focoPendiente.current = "panel";
              setPendiente(invitacion);
              setVista("cerrado");
            }}
            onCerrar={() => {
              focoPendiente.current = "vean";
              setVista("cerrado");
            }}
          />
        </div>
      ) : null}

      {/* Aquí llega quien acaba de aceptar (V2-153): qué pasa con su ubicación y con quién la comparte. */}
      <div
        ref={comparto}
        tabIndex={-1}
        role={activos.length > 0 ? "group" : undefined}
        aria-label={activos.length > 0 ? "Con quién compartes tu ubicación" : undefined}
        className={`scroll-mt-4 outline-none ${activos.length > 0 ? "space-y-2" : ""}`}
      >
        {/* Si un envío no sale, quien comparte lo VE — fingir que se comparte cuando
            nada llega seria repetir la mentira que este rediseno vino a matar. */}
        {aliasEn("falla") !== "" ? (
          <div role="alert">
            <Aviso tono="alerta" icono="alerta">
              Tu ubicación no se está enviando a {aliasEn("falla")}. Revisa tu conexión: lo volvemos a
              intentar cada 20 segundos.
            </Aviso>
          </div>
        ) : null}
        {aliasEn("no_disponible") !== "" ? (
          <Aviso tono="info" icono="alerta">
            En esta versión el canal del círculo todavía no está activo: tu ubicación no le llega a{" "}
            {nadieRecibe ? "nadie" : aliasEn("no_disponible")}.
          </Aviso>
        ) : null}

        {/* Está desde antes, vacío: un `status` que nace ya con el texto no siempre se anuncia (V2-133). */}
        <div role="status" className="empty:mb-0">
          {activos.length === 0 ? null : compartir === "esperando_permiso" ? (
            <Aviso tono="info" icono="ubicacion">
              Todavía no compartes nada: falta que permitas la ubicación de este teléfono.
            </Aviso>
          ) : compartir === "buscando" ? (
            <Aviso tono="info" icono="ubicacion">
              Buscando tu ubicación. Todavía no se envía nada; puede tardar unos segundos.
            </Aviso>
          ) : recien && compartir === "compartiendo" && envioDe(recien) === "enviando" ? (
            <Aviso tono="info" icono="ubicacion">
              Ya sabemos dónde estás. Enviando tu ubicación…
            </Aviso>
          ) : recien && compartir === "compartiendo" && envioDe(recien) === "enviada" ? (
            <Aviso tono="exito" icono="check">
              {textoYaCompartes(recien)}
            </Aviso>
          ) : null}
        </div>
        {activos.length > 0 && compartir === "esperando_permiso" ? (
          <Boton onClick={solicitar} className="w-full">
            Permitir la ubicación
          </Boton>
        ) : null}
        {activos.length > 0 && compartir === "bloqueada" ? (
          <div role="alert">
            <Aviso tono="alerta" icono="alerta">
              No se está compartiendo nada: la ubicación de este teléfono está bloqueada.{" "}
              {pasos} Luego vuelve aquí.
            </Aviso>
            <Boton onClick={solicitar} variante="secundario" className="mt-2 w-full">
              Volver a intentar
            </Boton>
          </div>
        ) : null}
        {activos.length > 0 && compartir === "no_disponible" ? (
          <div role="alert">
            <Aviso tono="alerta" icono="alerta">
              No pudimos saber dónde estás, así que no se comparte nada por ahora. Revisa que el GPS
              esté encendido.
            </Aviso>
          </div>
        ) : null}

        {activos.length > 0 ? (
          <Tarjeta como="div" relleno="ninguno" className="divide-y divide-borde">
            <p className="px-4 pb-2 pt-3 text-xs font-medium text-texto">
              {todoSale
                ? "Compartes tu ubicación con"
                : "Aceptaste compartir tu ubicación con"}
            </p>
            {activos.map((o) => (
              <div key={o.vinculoId} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-marca/15 text-marca">
                  <Icono nombre="ubicacion" className="h-4 w-4" />
                </span>
                {/* Quien recibe tu ubicación se lee entero: el alias baja de renglón y, si no cabe, el botón. */}
                <div className="min-w-[min(100%,5.5rem)] flex-1">
                  <p className="font-mono text-xs text-texto [overflow-wrap:anywhere]">{o.aliasObservador}</p>
                  <p className="text-xs text-tenue">
                    {todoSale ? "" : `${compartir === "compartiendo" ? ETIQUETA_ENVIO[envioDe(o)] : "Todavía no se comparte"} · `}
                    {restanteLegible(o.expiraEn, ahora)}
                  </p>
                  {repetidos.has(o.aliasObservador) ? (
                    <p className="text-xs text-tenue">Aceptado {textoAceptado(o.otorgadoEn, ahora)}</p>
                  ) : null}
                </div>
                <BotonConfirmar
                  etiqueta="Dejar de compartir"
                  nombre={
                    repetidos.has(o.aliasObservador)
                      ? `Dejar de compartir con ${o.aliasObservador}, aceptado ${textoAceptado(o.otorgadoEn, ahora)}`
                      : undefined
                  }
                  pregunta={preguntaDeCorte(o.aliasObservador, envioDe(o))}
                  etiquetaConfirmar="Sí, dejar"
                  onConfirmar={() => {
                    setAviso(null);
                    tocadoEn.current = Date.now();
                    revocarOtorgamiento(o.vinculoId);
                    setCortados((previos) => [...previos.filter((c) => c.vinculoId !== o.vinculoId), o]);
                  }}
                  className={clasesDeBoton("peligro", "chico")}
                />
                {compartir === "compartiendo" && envioDe(o) === "sin_vinculo" ? (
                  <p role="status" className="basis-full text-base leading-relaxed text-ambar">
                    {textoVinculoInservible(nadieRecibe ? null : o.aliasObservador)}
                  </p>
                ) : null}
              </div>
            ))}
          </Tarjeta>
        ) : null}
      </div>

      {/* Aparte de los que funcionan: con dos nombres iguales no se puede cortar el que no era (V2-140). */}
      {vigentes.map((o) =>
        o.inservible === undefined ? null : (
          <Tarjeta como="div" key={o.vinculoId} className="space-y-2">
            <p role="status" className="text-base leading-relaxed text-ambar">
              {textoCodigoInservible(o.inservible, o.aliasObservador)}
            </p>
            {repetidos.has(o.aliasObservador) ? (
              <p className="text-sm text-suave">Este lo habías aceptado {textoAceptado(o.otorgadoEn, ahora)}.</p>
            ) : null}
            <Boton
              onClick={() => {
                olvidarInservible(o.vinculoId);
                seccion.current?.focus({ preventScroll: true });
              }}
              variante="secundario"
              className="w-full"
              aria-label={`Quitar de la lista el código de ${o.aliasObservador}`}
            >
              Quitar de la lista
            </Boton>
          </Tarjeta>
        ),
      )}
    </section>
  );
}
