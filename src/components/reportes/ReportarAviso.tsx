"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { EntrarParaSeguir, MotivoParaEntrar, type useFaltaCuenta } from "@/components/acceso/EntrarParaSeguir";
import { useApp } from "@/components/proveedores/AppProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { CampoArea } from "@/components/ui/Campo";
import { Aviso, Tarjeta } from "@/components/ui/primitivos";
import { MODERACION_API, MOTIVOS_DENUNCIA, type MotivoDenuncia } from "@/lib/api/contrato";

const ETIQUETAS: Record<MotivoDenuncia, string> = {
  falso_o_enganoso: "Es falso o engañoso",
  datos_personales: "Muestra datos personales",
  ofensivo_o_violento: "Es ofensivo o violento",
  spam: "Es spam o publicidad",
  otro: "Otro motivo",
};

/**
 * Lo que se está escribiendo. Fuera del componente porque, al girar una tablet, el detalle pasa de la
 * hoja al panel del mapa y se monta de nuevo. Solo vive en memoria: no se guarda en el teléfono.
 */
let borrador: { idReporte: string; motivo: MotivoDenuncia | null; detalle: string } | null = null;

/**
 * Lo deja a la vista sin quedar detrás de la cabecera fija (V2-133). Se mide: su alto cambia con la letra, y un margen
 * de más empuja el mensaje bajo el borde (V2-138).
 */
function aLaVista(caja: HTMLElement | null, cabecera: HTMLElement | null) {
  if (!caja) return;
  caja.style.scrollMarginTop = `${(cabecera?.offsetHeight ?? 0) + 8}px`;
  caja.scrollIntoView({ block: "nearest" });
}

/** "Reportar este aviso" en el aviso de otro vecino (ADR-108). */
export function ReportarAviso({
  idReporte,
  cabecera,
  faltaCuenta,
  sesionCerrada,
  alFaltarSesion,
}: {
  idReporte: string;
  /** La cabecera fija de la ficha: el mensaje no puede quedar detrás. */
  cabecera: RefObject<HTMLElement | null>;
  faltaCuenta: ReturnType<typeof useFaltaCuenta>;
  /** Había sesión y el servidor dijo que ya no. */
  sesionCerrada: boolean;
  /** El servidor no aceptó la denuncia porque ya no hay sesión: toda la ficha pasa a ofrecer entrar. */
  alFaltarSesion: () => void;
}) {
  const { denunciar } = useApp();
  const conGoogle = useGoogleDisponible();
  const [previo] = useState(() => (borrador?.idReporte === idReporte ? borrador : null));
  const [abierto, setAbierto] = useState(previo !== null);
  const [motivo, setMotivo] = useState<MotivoDenuncia | null>(previo?.motivo ?? null);
  const [detalle, setDetalle] = useState(previo?.detalle ?? "");
  useEffect(() => {
    if (abierto) borrador = { idReporte, motivo, detalle };
    // Enviado o cancelado: no vuelve a salir. El de otro aviso no se toca.
    else if (borrador?.idReporte === idReporte) borrador = null;
  }, [abierto, detalle, idReporte, motivo]);
  /** Abierto por la persona y no por un borrador: el botón tocado desaparece y el foco pasa a la explicación. */
  const [tocado, setTocado] = useState(false);
  // Al cancelar desaparece el botón tocado: el foco vuelve al que abrió esto, que sale en su lugar.
  const denuncia = useRef<HTMLButtonElement>(null);
  const cancelado = useRef(false);
  const cancelar = () => {
    cancelado.current = true;
    setAbierto(false);
  };
  useEffect(() => {
    if (abierto || !cancelado.current) return;
    cancelado.current = false;
    denuncia.current?.focus({ preventScroll: true });
    aLaVista(denuncia.current, cabecera.current);
  }, [abierto, cabecera]);
  const [enviando, setEnviando] = useState(false);
  const [respuesta, setRespuesta] = useState<{ ok: boolean; mensaje: string } | null>(null);

  // El botón «Enviar» ya no está: sin esto el foco se iría de la ficha (V2-083). Si la persona ya está
  // en otra parte, o escribiendo el detalle, no se le quita.
  const mensaje = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const caja = mensaje.current;
    if (!respuesta || !caja) return;
    const activo = document.activeElement;
    if (activo && !activo.contains(caja) && !caja.parentElement?.contains(activo)) return;
    if (!activo?.matches("textarea")) caja.focus({ preventScroll: true });
    aLaVista(caja, cabecera.current);
  }, [cabecera, respuesta]);

  const enviar = async () => {
    if (!motivo) return;
    setEnviando(true);
    setRespuesta(null);
    const resultado = await denunciar(idReporte, motivo, detalle);
    setEnviando(false);
    if (resultado.sinSesion && conGoogle) {
      setTocado(true);
      return alFaltarSesion();
    }
    setRespuesta(resultado);
    if (resultado.ok) {
      // Aquí y no solo en el efecto: si se cerró el detalle mientras se enviaba, el efecto ya no corre.
      if (borrador?.idReporte === idReporte) borrador = null;
      setAbierto(false);
    }
  };

  return (
    <div className="space-y-3">
      {abierto && faltaCuenta === "si" ? (
        // Antes de que escriba: sin cuenta la denuncia no se puede enviar (V2-152).
        <Tarjeta como="div" className="space-y-3">
          <MotivoParaEntrar enfocar={tocado}>
            {sesionCerrada
              ? "Tu sesión se cerró. Para denunciar, entra otra vez con tu cuenta. Al volver se abre este mismo aviso y eliges el motivo."
              : "Para denunciar, entra con tu cuenta. Al volver se abre este mismo aviso. Tu nombre y tu correo no se publican."}
          </MotivoParaEntrar>
          <EntrarParaSeguir idReporte={idReporte} />
          <Boton onClick={cancelar} variante="secundario" className="w-full">
            Cancelar
          </Boton>
        </Tarjeta>
      ) : abierto ? (
        <Tarjeta como="div" className="space-y-3">
          <fieldset>
            <legend className="text-sm font-medium text-texto">¿Qué pasa con este aviso?</legend>
            {MOTIVOS_DENUNCIA.map((m) => (
              <label key={m} className="toque flex items-center gap-3 text-sm text-texto">
                <input
                  type="radio"
                  name={`motivo-${idReporte}`}
                  value={m}
                  checked={motivo === m}
                  onChange={() => setMotivo(m)}
                  className="h-5 w-5 accent-[var(--color-marca)]"
                />
                {ETIQUETAS[m]}
              </label>
            ))}
          </fieldset>
          <CampoArea
            etiqueta="Detalle (opcional)"
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            maxLength={MODERACION_API.detalleMax}
            rows={3}
            ayuda={`${detalle.length} de ${MODERACION_API.detalleMax} letras`}
          />
          <FilaBotones>
            <Boton
              onClick={cancelar}
              disabled={enviando}
              variante="secundario"
            >
              Cancelar
            </Boton>
            <Boton
              onClick={() => void enviar()}
              disabled={!motivo}
              cargando={enviando}
              variante="peligro"
            >
              {enviando ? "Enviando…" : "Enviar"}
            </Boton>
          </FilaBotones>
        </Tarjeta>
      ) : respuesta?.ok ? null : (
        <Boton
          ref={denuncia}
          onClick={() => {
            setAbierto(true);
            setTocado(true);
          }}
          disabled={faltaCuenta === "mirando"}
          variante="secundario"
          className="w-full"
        >
          Denunciar este aviso
        </Boton>
      )}

      <div ref={mensaje} tabIndex={-1} className="scroll-mb-4 outline-none">
        {/* Está desde antes, vacío: un `status` que nace ya con el texto no siempre se anuncia (V2-133). */}
        <div role="status">
          {respuesta?.ok ? (
            <Aviso tono="exito" icono="check">
              {respuesta.mensaje}
            </Aviso>
          ) : null}
        </div>
        {respuesta && !respuesta.ok ? (
          <div role="alert">
            <Aviso tono="alerta" icono="alerta">
              {respuesta.mensaje}
            </Aviso>
          </div>
        ) : null}
      </div>
    </div>
  );
}
