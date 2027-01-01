"use client";

import { Boton } from "@/components/ui/Boton";

/** Dice por qué el mapa es el ligero y ofrece el completo. Corto: con letra grande, cada renglón le quita alto al mapa. */
export function FranjaMapaLigero({ onAbrir, className }: { onAbrir: () => void; className: string }) {
  return (
    <div
      className={`flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-borde px-4 py-2 lg:border-b-0 lg:border-t ${className}`}
    >
      <p className="min-w-[min(100%,9rem)] flex-1 text-base leading-snug text-suave">
        Mapa ligero por tu conexión o ahorro de datos.
      </p>
      <Boton onClick={onAbrir} variante="secundario" tamano="chico">
        Abrir mapa completo
      </Boton>
    </div>
  );
}
