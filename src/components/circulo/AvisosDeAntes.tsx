"use client";

import { useEffect, useRef, useState } from "react";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Aviso } from "@/components/ui/primitivos";
import {
  TEXTO_CONTACTOS_AJENOS,
  TEXTO_CONTACTOS_SIN_CUENTA,
  TEXTO_CONTACTOS_SIN_CUENTA_CORTO,
  TEXTO_CONTACTOS_SIN_ESPACIO,
  TEXTO_CONTACTOS_UNIDOS,
  TEXTO_PERMISOS_SIN_CUENTA_CORTO,
} from "@/lib/circulo-compartir";

/**
 * Lo que quedó guardado de cuando el Círculo no era por cuenta (ADR-139). La pregunta no dice nombres ni
 * teléfonos: en un teléfono compartido pueden ser de otra persona.
 */
export function PreguntaContactosDeAntes() {
  const { contactosSinCuenta, responderContactosSinCuenta, revisarContactos } = useCirculo();
  const [respuesta, setRespuesta] = useState<"unidos" | "sin_espacio" | "no" | null>(null);
  const caja = useRef<HTMLDivElement>(null);

  // Los botones desaparecen al responder: el foco se queda aquí y no salta al inicio de la página.
  useEffect(() => {
    if (respuesta !== null) caja.current?.focus();
  }, [respuesta]);

  return (
    <div ref={caja} tabIndex={-1} className="outline-none empty:hidden">
      {contactosSinCuenta === "por_responder" ? (
        <div role="group" aria-label="Contactos guardados de antes" className="mb-2">
          <Aviso tono="info" icono="personas">
            {TEXTO_CONTACTOS_SIN_CUENTA}
          </Aviso>
          <FilaBotones className="mt-2">
            <Boton
              onClick={() => setRespuesta(responderContactosSinCuenta(true) ? "unidos" : "sin_espacio")}
            >
              Sí, son míos
            </Boton>
            <Boton
              onClick={() => {
                responderContactosSinCuenta(false);
                setRespuesta("no");
              }}
              variante="secundario"
            >
              No
            </Boton>
          </FilaBotones>
        </div>
      ) : null}
      {(respuesta === "unidos" && contactosSinCuenta === null) ||
      (respuesta === "no" && contactosSinCuenta === "ajenos") ? (
        <p role="status" className="mb-2 text-base leading-relaxed text-suave">
          {respuesta === "unidos" ? TEXTO_CONTACTOS_UNIDOS : TEXTO_CONTACTOS_AJENOS}
        </p>
      ) : null}
      {contactosSinCuenta === "ajenos" ? (
        <button
          type="button"
          onClick={() => {
            setRespuesta(null);
            revisarContactos();
            caja.current?.focus();
          }}
          className="toque mb-2 text-xs text-suave underline"
        >
          Volver a revisar los contactos de antes
        </button>
      ) : null}
      {respuesta === "sin_espacio" ? (
        <div role="alert" className="mb-2">
          <Aviso tono="alerta" icono="alerta">
            {TEXTO_CONTACTOS_SIN_ESPACIO}
          </Aviso>
        </div>
      ) : null}
    </div>
  );
}

/**
 * En Inicio, porque quien no abre el Círculo no se entera: puede creer que su familia lo sigue viendo, o
 * que le van a avisar por contactos que todavía no dijo si son suyos.
 */
export function AvisosDeAntesEnInicio() {
  const { contactosSinCuenta, permisosSinCuenta } = useCirculo();
  const faltaResponder = contactosSinCuenta === "por_responder";
  if (!permisosSinCuenta && !faltaResponder) return null;
  return (
    <div role="status" className="space-y-2">
      {permisosSinCuenta ? (
        <Aviso tono="alerta" icono="ubicacion">
          {TEXTO_PERMISOS_SIN_CUENTA_CORTO}
        </Aviso>
      ) : null}
      {faltaResponder ? (
        <Aviso tono="info" icono="personas">
          {TEXTO_CONTACTOS_SIN_CUENTA_CORTO}
        </Aviso>
      ) : null}
      <BotonEnlace href="/circulo" variante="secundario">
        Ir a mi Círculo
      </BotonEnlace>
    </div>
  );
}
