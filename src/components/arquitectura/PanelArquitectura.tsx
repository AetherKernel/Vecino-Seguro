"use client";

import { useState } from "react";
import { Icono } from "@/components/ui/Icono";
import { EtiquetaEstado, Tarjeta } from "@/components/ui/primitivos";
import {
  ARQUITECTURA,
  DECISIONES,
  DECISIONES_PENDIENTES,
  NOMBRE_CRITERIO,
  type Decision,
} from "@/lib/arquitectura";

/**
 * Pestana Arquitectura: como esta construido el programa, en el programa mismo.
 *
 * Todo lo que se ve aqui sale de src/data/arquitectura.json y src/data/decisiones.json,
 * los mismos archivos que generan docs/ARQUITECTURA.md y docs/DECISIONES.md (ADR-006).
 * No hay un diagrama que se pueda quedar desactualizado: si el codigo cambia de estado,
 * cambia el JSON, y cambian a la vez la app y la documentacion.
 */

type Seccion = "sistema" | "flujo" | "registro" | "decisiones" | "entrega";

const SECCIONES: { id: Seccion; etiqueta: string }[] = [
  { id: "sistema", etiqueta: "Sistema" },
  { id: "flujo", etiqueta: "Flujo" },
  { id: "registro", etiqueta: "Registro" },
  { id: "decisiones", etiqueta: "Decisiones" },
  { id: "entrega", etiqueta: "Entrega" },
];

export function PanelArquitectura() {
  const [seccion, setSeccion] = useState<Seccion>("sistema");
  const { meta, principios, capas, flujo, backend, registro, limites, seguimiento, rubrica } =
    ARQUITECTURA;

  const conteo = {
    listo: capas.filter((c) => c.estado === "listo").length,
    simulado: capas.filter((c) => c.estado === "simulado").length,
    pendiente: capas.filter((c) => c.estado === "pendiente-equipo").length,
  };

  return (
    <div className="px-4">
      <div className="sin-barra-scroll -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 py-1">
        {SECCIONES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSeccion(s.id)}
            className={`toque flex shrink-0 items-center rounded-full border px-4 text-xs font-medium transition ${
              seccion === s.id
                ? "border-marca/50 bg-marca/15 text-marca"
                : "border-borde bg-superficie text-suave"
            }`}
          >
            {s.etiqueta}
          </button>
        ))}
      </div>

      {seccion === "sistema" ? (
        <div className="space-y-5">
          <Tarjeta>
            <p className="text-sm leading-relaxed text-suave">{meta.resumen}</p>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-borde pt-3 text-xs text-tenue">
              <span>v{meta.version}</span>
              <span aria-hidden>·</span>
              <span>actualizado {meta.actualizado}</span>
              <span aria-hidden>·</span>
              <span>{capas.length} capas</span>
            </div>
          </Tarjeta>

          <div className="grid grid-cols-3 gap-2">
            {[
              { n: conteo.listo, t: "listas", clase: "text-marca" },
              { n: conteo.simulado, t: "simuladas", clase: "text-ambar" },
              { n: conteo.pendiente, t: "pendientes", clase: "text-info" },
            ].map((x) => (
              <div key={x.t} className="tarjeta px-2 py-3 text-center">
                <p className={`text-2xl font-semibold tabular-nums ${x.clase}`}>{x.n}</p>
                <p className="mt-0.5 text-xs text-tenue">{x.t}</p>
              </div>
            ))}
          </div>

          <section>
            <h2 className="etiqueta-seccion mb-2">Principios</h2>
            <ul className="tarjeta space-y-2 p-4">
              {principios.map((p) => (
                <li key={p} className="flex gap-2 text-xs leading-relaxed text-suave">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-marca" />
                  {p}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="etiqueta-seccion mb-2">Capas del sistema</h2>
            <div className="space-y-2">
              {capas.map((capa) => (
                <Tarjeta key={capa.id} className="p-3.5">
                  {/* flex-wrap: sin el, la pildora de estado se sale de la tarjeta a 360 px. */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-texto">{capa.nombre}</h3>
                    <EtiquetaEstado estado={capa.estado} />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-suave">{capa.rol}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {capa.tecnologias.map((t) => (
                      <span
                        key={t}
                        className="rounded-md bg-superficie-alta px-1.5 py-0.5 text-xs text-tenue"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 break-all font-mono text-xs leading-relaxed text-tenue">
                    {capa.archivos.join("  ·  ")}
                  </p>
                </Tarjeta>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {seccion === "flujo" ? (
        <div className="space-y-5">
          <section>
            <h2 className="etiqueta-seccion mb-2">De la calle al registro</h2>
            <ol className="space-y-1.5">
              {flujo.map((paso) => (
                <li key={paso.n} className="tarjeta flex gap-3 p-3.5">
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                      paso.enRegistro ? "bg-marca text-sobre-marca" : "bg-superficie-alta text-suave"
                    }`}
                  >
                    {paso.n}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-medium text-texto">{paso.titulo}</h3>
                      {paso.enRegistro ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-marca/12 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-marca">
                          <Icono nombre="registro" className="h-2.5 w-2.5" />
                          registro
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-suave">{paso.detalle}</p>
                    <p className="mt-1 font-mono text-xs text-tenue">capa: {paso.capa}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h2 className="etiqueta-seccion mb-2">Backend</h2>
            <div className="space-y-2">
              {backend.map((c) => (
                <Tarjeta key={c.nombre} className="p-3.5">
                  {/* flex-wrap: sin el, la pildora de estado se sale de la tarjeta a 360 px. */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-texto">{c.nombre}</h3>
                    <EtiquetaEstado estado={c.estado} />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-suave">{c.responsabilidad}</p>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-tenue">{c.despliegue}</p>
                  <div className="mt-2.5 space-y-1.5 border-t border-borde pt-2.5">
                    {c.rutas.map((r) => (
                      <div key={r.ruta}>
                        <p className="break-all font-mono text-xs leading-relaxed text-info">
                          {r.ruta}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-tenue">{r.nota}</p>
                      </div>
                    ))}
                  </div>
                </Tarjeta>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {seccion === "registro" ? <SeccionRegistro datos={registro} /> : null}

      {seccion === "decisiones" ? <SeccionDecisiones /> : null}

      {seccion === "entrega" ? (
        <div className="space-y-5">
          <section>
            <h2 className="etiqueta-seccion mb-2">Límites honestos de esta beta</h2>
            <div className="space-y-2">
              {limites.map((l) => (
                <Tarjeta key={l.tema} className="p-3.5">
                  <h3 className="text-sm font-medium text-texto">{l.tema}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-marca/90">
                    Hoy: {l.queHacemos}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ambar/90">
                    Falta: {l.queFaltaria}
                  </p>
                </Tarjeta>
              ))}
            </div>
          </section>

          <section>
            <h2 className="etiqueta-seccion mb-2">Seguimiento</h2>
            <Tarjeta className="p-3.5">
              <p className="text-xs leading-relaxed text-suave">{seguimiento.texto}</p>
              <a
                href={seguimiento.enlace}
                target="_blank"
                rel="noreferrer noopener"
                className="toque mt-2 inline-flex items-center gap-1.5 text-xs text-info"
              >
                {seguimiento.etiqueta}
                <Icono nombre="enlace" className="h-3.5 w-3.5" />
              </a>
            </Tarjeta>
          </section>

          <section>
            <h2 className="etiqueta-seccion mb-2">Como responde a la rubrica</h2>
            <div className="space-y-2">
              {rubrica.map((c) => (
                <Tarjeta key={c.criterio} className="p-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-medium text-texto">{c.criterio}</h3>
                    <span className="text-sm font-semibold tabular-nums text-marca">{c.peso}%</span>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {c.evidencia.map((e) => (
                      <li key={e} className="flex gap-2 text-xs leading-relaxed text-suave">
                        <Icono nombre="check" className="mt-0.5 h-3 w-3 shrink-0 text-marca" />
                        {e}
                      </li>
                    ))}
                  </ul>
                </Tarjeta>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

// --- Registro ---------------------------------------------------------------

function SeccionRegistro({ datos }: { datos: (typeof ARQUITECTURA)["registro"] }) {
  return (
    <div className="space-y-5">
      <Tarjeta>
        <p className="text-sm leading-relaxed text-texto">{datos.porQue}</p>
      </Tarjeta>

      <section>
        <h2 className="etiqueta-seccion mb-2">Que da y que no</h2>
        <div className="space-y-2">
          {datos.usos.map((u) => (
            <Tarjeta key={u.titulo} className="p-3.5">
              <h3 className="text-sm font-medium text-texto">{u.titulo}</h3>
              <p className="mt-1 text-xs leading-relaxed text-suave">{u.detalle}</p>
            </Tarjeta>
          ))}
        </div>
      </section>
    </div>
  );
}

// --- Decisiones -------------------------------------------------------------

function SeccionDecisiones() {
  const [abierta, setAbierta] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <Tarjeta>
        <p className="text-xs leading-relaxed text-suave">
          Este proyecto se construye con asistencia de IA. Cada decisión no trivial queda registrada
          con sus alternativas descartadas y su costo de revertir, antes de escribir el código.{" "}
          <span className="text-texto">{DECISIONES.length} decisiones</span> registradas,{" "}
          <span className="text-ambar">{DECISIONES_PENDIENTES.length} esperan</span> que una persona
          del equipo las apruebe.
        </p>
        <p className="mt-2 font-mono text-xs text-tenue">
          src/data/decisiones.json → docs/DECISIONES.md
        </p>
      </Tarjeta>

      {DECISIONES_PENDIENTES.length > 0 ? (
        <section>
          <h2 className="etiqueta-seccion mb-2">Esperan decisión humana</h2>
          <div className="space-y-2">
            {DECISIONES_PENDIENTES.map((d) => (
              <div key={d.id} className="rounded-xl border border-ambar/35 bg-ambar/8 p-3.5">
                <p className="text-xs font-semibold text-ambar">
                  {d.id} · {d.titulo}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-texto/90">{d.nota_para_humano}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <h2 className="etiqueta-seccion mb-2">Bitacora completa</h2>
        <div className="space-y-2">
          {DECISIONES.map((d) => (
            <FichaDecision
              key={d.id}
              decision={d}
              abierta={abierta === d.id}
              onAlternar={() => setAbierta(abierta === d.id ? null : d.id)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function FichaDecision({
  decision,
  abierta,
  onAlternar,
}: {
  decision: Decision;
  abierta: boolean;
  onAlternar: () => void;
}) {
  return (
    <div className="tarjeta overflow-hidden">
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierta}
        className="flex w-full items-start gap-3 p-3.5 text-left"
      >
        <span className="mt-0.5 shrink-0 rounded-md bg-superficie-alta px-1.5 py-0.5 font-mono text-xs text-tenue">
          {decision.id}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm leading-snug text-texto">{decision.titulo}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-tenue">
            <span>{decision.autor}</span>
            <span aria-hidden>·</span>
            <span>revertir: {decision.reversibilidad}</span>
            {decision.estado === "reemplazada" ? (
              <span className="rounded-full bg-superficie-alta px-1.5 py-0.5 font-semibold text-suave">
                {decision.reemplazada_por
                  ? `reemplazada por ${decision.reemplazada_por}`
                  : "reemplazada"}
              </span>
            ) : decision.requiere_validacion_humana ? (
              <span className="rounded-full bg-ambar/15 px-1.5 py-0.5 font-semibold text-ambar">
                requiere humano
              </span>
            ) : null}
          </span>
        </span>
        <Icono
          nombre="flecha"
          className={`mt-1 h-4 w-4 shrink-0 text-tenue transition ${abierta ? "rotate-90" : ""}`}
        />
      </button>

      {abierta ? (
        <div className="desplegado space-y-3 border-t border-borde px-3.5 py-3.5 text-xs leading-relaxed">
          <Bloque titulo="Contexto">{decision.contexto}</Bloque>

          <div>
            <p className="etiqueta-seccion mb-1">Alternativas descartadas</p>
            <ul className="space-y-1.5">
              {decision.opciones.map((o) => (
                <li key={o.nombre} className="text-suave">
                  <span className="text-texto">{o.nombre}</span> — {o.descartada_porque}
                </li>
              ))}
            </ul>
          </div>

          <Bloque titulo="Decision">{decision.decision}</Bloque>

          <div>
            <p className="etiqueta-seccion mb-1">Consecuencias</p>
            <ul className="space-y-1">
              {decision.consecuencias.map((c) => (
                <li key={c} className="flex gap-2 text-suave">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-tenue" />
                  {c}
                </li>
              ))}
            </ul>
          </div>

          <Bloque titulo="Costo de revertir">{decision.costo_de_revertir}</Bloque>

          <div className="flex flex-wrap gap-1">
            {decision.criterios_rubrica.map((c) => (
              <span
                key={c}
                className="rounded-full bg-superficie-alta px-2 py-0.5 text-xs text-tenue"
              >
                {NOMBRE_CRITERIO[c] ?? c}
              </span>
            ))}
          </div>

          <p className="break-all font-mono text-xs text-tenue">
            {decision.evidencia.join("  ·  ")}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="etiqueta-seccion mb-1">{titulo}</p>
      <p className="text-suave">{children}</p>
    </div>
  );
}
