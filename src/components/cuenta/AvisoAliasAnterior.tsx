"use client";

import { useEffect, useRef, useState } from "react";
import { Boton } from "@/components/ui/Boton";
import { Aviso } from "@/components/ui/primitivos";
import { soltarFoco } from "@/lib/foco-aviso";
import { aliasDeAntesSinExplicar, darPorExplicadoElAlias, seudonimoAnterior } from "@/lib/identidad";

/**
 * El alias cambió de formato (ADR-109) y el nuevo no se parece al de antes: quien lo recuerda creería que
 * entró con otra cuenta (V2-072). Sale solo en los teléfonos que usaron esa versión, hasta «Entendido».
 */
export function AvisoAliasAnterior({ direccion }: { direccion: string }) {
  const [visible, setVisible] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => setVisible(aliasDeAntesSinExplicar()), []);
  if (!visible) return null;

  return (
    <div className="mt-3">
      <Aviso tono="info" icono="cuenta">
        <p>
          Tu alias cambió con la versión nueva: antes era {seudonimoAnterior(direccion)}. Ahora es más
          largo para que sea difícil que dos vecinos tengan el mismo. No cambiaste de cuenta.
        </p>
        <Boton
          ref={boton}
          onClick={() => {
            darPorExplicadoElAlias();
            if (boton.current) soltarFoco(boton.current, document);
            setVisible(false);
          }}
          variante="texto"
        >
          Entendido
        </Boton>
      </Aviso>
    </div>
  );
}
