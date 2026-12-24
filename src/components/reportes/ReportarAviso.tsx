"use client";

import { useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { Aviso } from "@/components/ui/primitivos";
import { MODERACION_API, MOTIVOS_DENUNCIA, type MotivoDenuncia } from "@/lib/api/contrato";

const ETIQUETAS: Record<MotivoDenuncia, string> = {
  falso_o_enganoso: "Es falso o engañoso",
  datos_personales: "Muestra datos personales",
  ofensivo_o_violento: "Es ofensivo o violento",
  spam: "Es spam o publicidad",
  otro: "Otro motivo",
};

/** "Reportar este aviso" en el aviso de otro vecino (ADR-108). */
export function ReportarAviso({ idReporte }: { idReporte: string }) {
  const { denunciar } = useApp();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState<MotivoDenuncia | null>(null);
  const [detalle, setDetalle] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [respuesta, setRespuesta] = useState<{ ok: boolean; mensaje: string } | null>(null);

  const enviar = async () => {
    if (!motivo) return;
    setEnviando(true);
    setRespuesta(null);
    const resultado = await denunciar(idReporte, motivo, detalle);
    setEnviando(false);
    setRespuesta(resultado);
    if (resultado.ok) setAbierto(false);
  };

  return (
    <div className="space-y-3">
      {abierto ? (
        <div className="tarjeta space-y-3 p-4">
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
          <label className="block text-xs text-suave">
            Detalle (opcional)
            <textarea
              value={detalle}
              onChange={(e) => setDetalle(e.target.value)}
              maxLength={MODERACION_API.detalleMax}
              rows={3}
              className="mt-1 w-full rounded-xl border border-borde bg-superficie-alta p-3 text-sm text-texto"
            />
            <span className="block text-right text-[11px] text-tenue">
              {detalle.length}/{MODERACION_API.detalleMax}
            </span>
          </label>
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
        </div>
      ) : respuesta?.ok ? null : (
        <Boton
          onClick={() => setAbierto(true)}
          variante="secundario"
          className="w-full"
        >
          Reportar este aviso
        </Boton>
      )}

      {respuesta ? (
        <div role={respuesta.ok ? "status" : "alert"}>
          <Aviso tono={respuesta.ok ? "exito" : "alerta"} icono={respuesta.ok ? "check" : "alerta"}>
            {respuesta.mensaje}
          </Aviso>
        </div>
      ) : null}
    </div>
  );
}
