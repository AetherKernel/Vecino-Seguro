"use client";

import { useState } from "react";

/**
 * Un número que, al cambiar, llega con un paso corto. El anterior se quita en el acto: nunca hay dos que
 * leer. La primera vez no se mueve. Es CSS (`.aparecer`): son muchos a la vez y así no le cuestan a Motion.
 */
export function Contador({ valor }: { valor: number }) {
  const [visto, setVisto] = useState({ valor, cambio: false });
  if (visto.valor !== valor) setVisto({ valor, cambio: true });
  return (
    <span key={visto.valor} className={`inline-block tabular-nums ${visto.cambio ? "aparecer" : ""}`}>
      {visto.valor}
    </span>
  );
}
