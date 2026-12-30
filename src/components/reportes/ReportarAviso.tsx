"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { EntrarParaSeguir, useFaltaCuenta } from "@/components/acceso/EntrarParaSeguir";
import { useApp } from "@/components/proveedores/AppProvider";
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

/** "Reportar este aviso" en el aviso de otro vecino (ADR-108). */
export function ReportarAviso({
  idReporte,
  cabecera,
}: {
  idReporte: string;
  /** La cabecera fija de la ficha: el mensaje no puede quedar detrás. */
  cabecera: RefObject<HTMLElement | null>;
}) {
  const { denunciar } = useApp();
  const faltaCuenta = useFaltaCuenta();
  const [previo] = useState(() => (borrador?.idReporte === idReporte ? borrador : null));
  const [abierto, setAbierto] = useState(previo !== null);
  const [motivo, setMotivo] = useState<MotivoDenuncia | null>(previo?.motivo ?? null);
  const [detalle, setDetalle] = useState(previo?.detalle ?? "");
  useEffect(() => {
    if (abierto) borrador = { idReporte, motivo, detalle };
    // Enviado o cancelado: no vuelve a salir. El de otro aviso no se toca.
    else if (borrador?.idReporte === idReporte) borrador = null;
  }, [abierto, detalle, idReporte, motivo]);
  // El botón tocado desaparece: el foco pasa a la explicación. Solo si lo pidió la persona.
  const tocado = useRef(false);
  const pideCuenta = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const texto = pideCuenta.current;
    if (!abierto || !texto || !tocado.current) return;
    tocado.current = false;
    texto.focus({ preventScroll: true });
    texto.parentElement?.scrollIntoView({ block: "nearest" });
  }, [abierto]);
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
    // A la vista y sin quedar detrás de la cabecera fija (V2-133). Se mide: su alto cambia con la letra, y un margen de
    // más empuja el mensaje bajo el borde (V2-138).
    caja.style.scrollMarginTop = `${(cabecera.current?.offsetHeight ?? 0) + 8}px`;
    caja.scrollIntoView({ block: "nearest" });
  }, [cabecera, respuesta]);

  const enviar = async () => {
    if (!motivo) return;
    setEnviando(true);
    setRespuesta(null);
    const resultado = await denunciar(idReporte, motivo, detalle);
    setEnviando(false);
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
          <p ref={pideCuenta} tabIndex={-1} className="text-base leading-relaxed text-texto outline-none">
            Para denunciar, entra con tu cuenta. Al volver se abre este mismo aviso. Tu nombre y tu correo no se publican.
          </p>
          <EntrarParaSeguir idReporte={idReporte} />
          <Boton onClick={() => setAbierto(false)} variante="secundario" className="w-full">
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
              onClick={() => setAbierto(false)}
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
          onClick={() => {
            setAbierto(true);
            tocado.current = true;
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
