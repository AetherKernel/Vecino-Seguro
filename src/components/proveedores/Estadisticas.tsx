"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { sinAviso } from "@/lib/mapa/enlace";

/** Qué aviso mira alguien no se cuenta: la dirección sale sin él. Fuera del dibujo, para que no cambie de uno a otro. */
const alEnviar = (evento: BeforeSendEvent): BeforeSendEvent => ({ ...evento, url: sinAviso(evento.url) });

/** Métricas agregadas sin cookies; solo emite en producción sobre Vercel (ADR-052). */
export function Estadisticas() {
  return <Analytics beforeSend={alEnviar} />;
}
