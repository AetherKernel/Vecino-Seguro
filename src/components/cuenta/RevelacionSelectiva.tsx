"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { Icono } from "@/components/ui/Icono";
import { Aviso, EtiquetaSimulado, Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { obtenerAdaptadorDeCadena } from "@/lib/chain";
import { UMBRAL_REVELACION } from "@/lib/chain/abis";
import { CONFIG } from "@/lib/config";
import { abreviarHash } from "@/lib/formato";
import {
  cargarVinculoLocal,
  construirVinculo,
  guardarVinculoLocal,
  type VinculoIdentidad,
} from "@/lib/vinculo-identidad";

/**
 * Revelacion selectiva (IdentityEscrow.sol).
 *
 * Dos secciones con estatus muy distinto, y hay que decirlo:
 *  - Vincular identidad: bindIdentity() es de acceso abierto, cualquier wallet puede
 *    firmar la suya. Es real (ADR-052): firma con la misma wallet que ancla reportes.
 *  - El panel de guardianes de abajo sigue siendo una demostracion del umbral 2-de-3.
 *    requestDisclosure/approveDisclosure estan restringidas on-chain a 3 direcciones
 *    (sujeto, plataforma, autoridad) y solo la del sujeto vive en el navegador — las
 *    otras dos firmas no existen en este MVP, a proposito.
 */

function VincularIdentidad() {
  const { cuenta, identidad } = useApp();
  const [vinculo, setVinculo] = useState<VinculoIdentidad | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (identidad) setVinculo(cargarVinculoLocal(identidad.direccion));
  }, [identidad]);

  if (!CONFIG.direcciones.identityEscrow) return null;

  if (!cuenta) {
    return (
      <section>
        <TituloSeccion>Vincular identidad</TituloSeccion>
        <Tarjeta>
          <p className="text-xs leading-relaxed text-suave">
            Inicia sesion con Google para vincular tu identidad a IdentityEscrow.sol. Es el primer
            paso del mecanismo de revelacion selectiva: lo unico que toca la cadena es el hash de
            un sobre cifrado, nunca tu identidad en claro.
          </p>
        </Tarjeta>
      </section>
    );
  }

  const vincular = async () => {
    if (!identidad) return;
    setOcupado(true);
    setError(null);
    try {
      const { hash, sobre, claveB64 } = await construirVinculo({
        correo: cuenta.correo,
        direccionFirmante: identidad.direccion,
      });
      const recibo = await obtenerAdaptadorDeCadena().vincularIdentidad(hash);
      const nuevo: VinculoIdentidad = {
        hash,
        sobre,
        claveB64,
        creadoEn: Date.now(),
        recibo: {
          txHash: recibo.txHash,
          urlExplorador: recibo.urlExplorador,
          simulado: recibo.simulado,
          chainId: recibo.chainId,
        },
      };
      guardarVinculoLocal(identidad.direccion, nuevo);
      setVinculo(nuevo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo vincular la identidad.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section>
      <TituloSeccion>Vincular identidad</TituloSeccion>
      <Tarjeta>
        <p className="text-xs leading-relaxed text-suave">
          Cifra tu correo de Google con una clave que nace y se queda en este dispositivo, y ancla
          en IdentityEscrow.sol solo el hash de ese sobre.
        </p>

        {vinculo?.recibo ? (
          <div className="mt-3 space-y-2">
            <Aviso tono="exito" icono="candado">
              Identidad vinculada{vinculo.recibo.simulado ? "" : ", registrada en Arbitrum"}.
            </Aviso>
            {vinculo.recibo.simulado ? (
              <EtiquetaSimulado titulo="Sin wallet activa: comprobante simulado (ADR-049)" />
            ) : (
              <a
                href={vinculo.recibo.urlExplorador}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-info underline-offset-2 hover:underline"
              >
                {abreviarHash(vinculo.recibo.txHash)}
                <Icono nombre="enlace" className="h-3 w-3" />
              </a>
            )}
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void vincular()}
              className="toque w-full rounded-xl border border-borde bg-superficie-alta py-2.5 text-xs font-medium text-suave disabled:opacity-50"
            >
              {ocupado ? "Vinculando…" : "Actualizar vinculo"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void vincular()}
            className="toque mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-marca text-sm font-semibold text-fondo transition active:scale-[0.99] disabled:opacity-60"
          >
            <Icono nombre="candado" className="h-4 w-4" />
            {ocupado ? "Vinculando…" : "Vincular mi identidad"}
          </button>
        )}

        {error ? <p className="mt-2 text-xs leading-relaxed text-alerta">{error}</p> : null}

        <p className="mt-3 text-[11px] leading-relaxed text-tenue">
          La clave para descifrar el sobre vive solo en este dispositivo, no en un tercero
          acreditado — es el limite declarado de esta beta (ver pestana Arquitectura).
        </p>
      </Tarjeta>
    </section>
  );
}

interface Guardian {
  id: "usuario" | "plataforma" | "autoridad";
  nombre: string;
  detalle: string;
}

const GUARDIANES: readonly Guardian[] = [
  {
    id: "usuario",
    nombre: "El propio vecino",
    detalle: "Puede autorizar que se revele su identidad, por ejemplo para constituirse en parte.",
  },
  {
    id: "plataforma",
    nombre: "Vecino Seguro",
    detalle: "Verifica que la solicitud llegue por un canal legitimo. No puede abrir el vinculo sola.",
  },
  {
    id: "autoridad",
    nombre: "Autoridad judicial",
    detalle: "Presenta el expediente. Su firma sola tampoco alcanza.",
  },
];

function PanelGuardianes() {
  const [firmas, setFirmas] = useState<Set<string>>(new Set());

  const alternar = (id: string) => {
    setFirmas((previas) => {
      const siguiente = new Set(previas);
      if (siguiente.has(id)) siguiente.delete(id);
      else siguiente.add(id);
      return siguiente;
    });
  };

  const alcanzado = firmas.size >= UMBRAL_REVELACION.requeridas;

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="etiqueta-seccion">Como funcionaria la revelacion</h2>
        <EtiquetaSimulado titulo="Demostracion del umbral 2-de-3, sin integracion legal real" />
      </div>

      <div className="tarjeta space-y-3 p-4">
        <p className="text-xs leading-relaxed text-suave">
          Tu identidad real no esta en la cadena ni en nuestros servidores: esta cifrada y solo se
          abre con {UMBRAL_REVELACION.requeridas} de {UMBRAL_REVELACION.totales} firmas. Toca las
          firmas para ver como funciona el umbral.
        </p>

        <ul className="space-y-2">
          {GUARDIANES.map((g) => {
            const firmado = firmas.has(g.id);
            return (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => alternar(g.id)}
                  aria-pressed={firmado}
                  className={`toque flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                    firmado ? "border-marca/50 bg-marca/8" : "border-borde bg-superficie-alta"
                  }`}
                >
                  <span
                    className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                      firmado ? "border-marca bg-marca text-fondo" : "border-tenue text-transparent"
                    }`}
                  >
                    <Icono nombre="check" className="h-3 w-3" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-texto">{g.nombre}</span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-tenue">
                      {g.detalle}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {alcanzado ? (
          <Aviso tono="alerta" icono="candado">
            Umbral alcanzado ({firmas.size}/{UMBRAL_REVELACION.totales}). El vinculo se descifra
            solo para el expediente indicado, y la solicitud queda registrada en cadena — cualquiera
            puede auditar que se pidio revelar una identidad.
          </Aviso>
        ) : (
          <p className="text-[11px] text-tenue">
            {firmas.size}/{UMBRAL_REVELACION.requeridas} firmas. Con menos del umbral, el vinculo
            sigue cerrado para todos, incluida la plataforma.
          </p>
        )}
      </div>
    </section>
  );
}

export function RevelacionSelectiva() {
  return (
    <div className="space-y-5">
      <VincularIdentidad />
      <PanelGuardianes />
    </div>
  );
}
