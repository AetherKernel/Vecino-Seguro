"use client";

import { useMemo, useState } from "react";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { useAvisoBreve } from "@/components/ui/AvisosBreves";
import {
  MAXIMO_ESTILOS_PROPIOS,
  estiloNuevoDesde,
  idPropioNuevo,
  problemaConElNombre,
  revisarEstiloPropio,
  sugerenciasDeColor,
} from "@/lib/estilos/propios";
import {
  MAPAS_BASE,
  RADIOS,
  TOKENS_COLOR,
  type EstiloApp,
  type MapaBase,
  type NivelContraste,
  type RadioBordes,
  type TokenColor,
} from "@/lib/estilos/tipos";
import { nombreDeToken } from "@/lib/estilos/validar";
import { VistaPrevia } from "./VistaPrevia";

/**
 * Editor de estilos propios (ADR-121): se parte de uno de los incluidos, se cambian colores,
 * bordes y mapa, y se guarda SOLO en este teléfono. Todo lo que no se lee —en la app o en el
 * mapa— se dice con palabras simples y con el color válido más cercano; mientras haya un
 * problema, «Guardar» está apagado.
 */

const NOMBRE_MAPA: Record<MapaBase, string> = {
  liberty: "Calles con color (Liberty)",
  bright: "Calles brillantes (Bright)",
  positron: "Claro y limpio (Positron)",
  dark: "Oscuro (Dark)",
  fiord: "Azul oscuro (Fiord)",
};
const NOMBRE_RADIO: Record<RadioBordes, string> = {
  recto: "Rectos",
  suave: "Suaves",
  redondo: "Redondos",
};
const NOMBRE_CONTRASTE: Record<NivelContraste, string> = {
  normal: "Normal",
  alto: "Alto (más fácil de leer)",
};

function Editando({ inicial, onCerrar }: { inicial: EstiloApp; onCerrar: () => void }) {
  const { guardarPropio } = useEstilo();
  const avisar = useAvisoBreve();
  const [borrador, setBorrador] = useState<EstiloApp>(inicial);
  const [errorAlGuardar, setErrorAlGuardar] = useState<string | null>(null);

  const revision = useMemo(() => revisarEstiloPropio(borrador), [borrador]);
  const sugerencias = useMemo(
    () => (revision.valido ? [] : sugerenciasDeColor(borrador)),
    [revision.valido, borrador],
  );
  const problemaNombre = problemaConElNombre(borrador.nombre);
  // Los problemas de contraste y de mapa se muestran en su sitio; aquí quedan los demás.
  const otros = revision.errores.filter(
    (e) => e.campo !== "nombre" && !e.campo.startsWith("colores."),
  );

  // Colores de la app primero, luego lo demás y al final el mapa; así lo más importante va arriba.
  const problemas = [
    ...revision.errores.filter((e) => e.campo.startsWith("colores.")).map((e) => e.mensaje),
    ...otros.map((e) => e.mensaje),
    ...revision.problemasMapa,
  ];

  const cambiarColor = (token: TokenColor, valor: string) => {
    setErrorAlGuardar(null);
    setBorrador((b) => ({ ...b, colores: { ...b.colores, [token]: valor.toLowerCase() } }));
  };

  const guardar = () => {
    const r = guardarPropio(borrador);
    if (!r.ok) {
      setErrorAlGuardar(r.motivo);
      return;
    }
    avisar(`Estilo «${borrador.nombre}» guardado en este teléfono.`);
    onCerrar();
  };

  return (
    <div className="tarjeta space-y-4 p-3">
      <VistaPrevia estilo={borrador} />

      <div>
        <label htmlFor="nombre-estilo" className="mb-1 block text-xs font-semibold text-texto">
          Nombre de tu estilo
        </label>
        <input
          id="nombre-estilo"
          value={borrador.nombre}
          maxLength={24}
          autoComplete="off"
          onChange={(e) => setBorrador((b) => ({ ...b, nombre: e.target.value }))}
          aria-invalid={problemaNombre ? true : undefined}
          aria-describedby={problemaNombre ? "error-nombre-estilo" : undefined}
          className="toque w-full rounded-xl border border-borde bg-superficie px-3 text-sm text-texto focus-visible:outline focus-visible:outline-2 focus-visible:outline-marca"
        />
        {problemaNombre ? (
          <p id="error-nombre-estilo" className="mt-1 text-xs text-alerta">
            El nombre {problemaNombre}.
          </p>
        ) : null}
      </div>

      <fieldset>
        <legend className="mb-1 text-xs font-semibold text-texto">Colores</legend>
        <div className="grid gap-1.5">
          {TOKENS_COLOR.map((token) => {
            const sug = sugerencias.find((s) => s.token === token);
            const id = `color-${token}`;
            return (
              <div key={token} className="flex flex-wrap items-center gap-2">
                <label htmlFor={id} className="min-w-0 flex-1 text-xs text-suave">
                  {nombreDeToken(token).replace(/^./, (c) => c.toUpperCase())}
                </label>
                <input
                  id={id}
                  type="color"
                  value={borrador.colores[token]}
                  onChange={(e) => cambiarColor(token, e.target.value)}
                  className="toque h-11 w-14 cursor-pointer rounded-lg border border-borde bg-superficie p-1"
                />
                <code className="w-16 text-xs text-tenue">{borrador.colores[token]}</code>
                {sug ? (
                  <button
                    type="button"
                    onClick={() => cambiarColor(token, sug.sugerido)}
                    className="toque flex w-full items-center gap-2 rounded-lg border border-borde bg-superficie-alta px-3 text-xs font-semibold text-texto"
                  >
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 rounded border border-borde"
                      style={{ background: sug.sugerido }}
                    />
                    Usar el color más cercano que sí se lee ({sug.sugerido})
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-xs font-semibold text-texto">Bordes</legend>
        <div className="flex gap-2">
          {RADIOS.map((r) => (
            <label key={r} className="toque flex flex-1 cursor-pointer items-center gap-2 text-xs">
              <input
                type="radio"
                name="radio-estilo"
                checked={borrador.radio === r}
                onChange={() => setBorrador((b) => ({ ...b, radio: r }))}
              />
              {NOMBRE_RADIO[r]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="mapa-estilo" className="mb-1 block text-xs font-semibold text-texto">
            Mapa de fondo
          </label>
          <select
            id="mapa-estilo"
            value={borrador.mapaBase}
            onChange={(e) => setBorrador((b) => ({ ...b, mapaBase: e.target.value as MapaBase }))}
            className="toque w-full rounded-xl border border-borde bg-superficie px-3 text-sm text-texto"
          >
            {MAPAS_BASE.map((m) => (
              <option key={m} value={m}>
                {NOMBRE_MAPA[m]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="contraste-estilo" className="mb-1 block text-xs font-semibold text-texto">
            Contraste
          </label>
          <select
            id="contraste-estilo"
            value={borrador.contraste}
            onChange={(e) =>
              setBorrador((b) => ({ ...b, contraste: e.target.value as NivelContraste }))
            }
            className="toque w-full rounded-xl border border-borde bg-superficie px-3 text-sm text-texto"
          >
            {(["normal", "alto"] as const).map((n) => (
              <option key={n} value={n}>
                {NOMBRE_CONTRASTE[n]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div aria-live="polite" className="space-y-1.5 text-xs">
        {revision.valido ? (
          <p className="font-semibold text-marca">
            Todo se lee bien, en la app y en el mapa. Puedes guardarlo.
          </p>
        ) : (
          <>
            <p className="font-semibold text-texto">Todavía no se puede guardar:</p>
            <ul className="list-disc space-y-1 pl-4 text-suave">
              {problemas.slice(0, 4).map((m) => (
                <li key={m}>{m}.</li>
              ))}
              {problemas.length > 4 ? <li>…y {problemas.length - 4} más.</li> : null}
            </ul>
          </>
        )}
        {errorAlGuardar ? <p className="text-alerta">{errorAlGuardar}</p> : null}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={guardar}
          disabled={!revision.valido || problemaNombre !== null}
          className="toque flex-1 rounded-xl bg-marca px-4 text-sm font-semibold text-sobre-marca disabled:cursor-not-allowed disabled:opacity-40"
        >
          Guardar en este teléfono
        </button>
        <button
          type="button"
          onClick={onCerrar}
          className="toque rounded-xl border border-borde px-4 text-sm font-semibold text-texto"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

/** Crear, editar y borrar estilos propios, debajo de los cinco incluidos. */
export function EditorEstilo() {
  const { estilo: activo, estilos, propios, borrarPropio } = useEstilo();
  const [editando, setEditando] = useState<EstiloApp | null>(null);
  const [baseId, setBaseId] = useState(activo.id);

  const lleno = propios.length >= MAXIMO_ESTILOS_PROPIOS;

  if (editando) {
    return <Editando inicial={editando} onCerrar={() => setEditando(null)} />;
  }

  const empezar = () => {
    const base = estilos.find((e) => e.id === baseId) ?? activo;
    setEditando(estiloNuevoDesde(base, idPropioNuevo()));
  };

  return (
    <div className="mt-4 space-y-3">
      <h3 className="text-sm font-semibold text-texto">Tus estilos</h3>
      {propios.length === 0 ? (
        <p className="text-xs leading-relaxed text-suave">
          Crea el tuyo a partir de uno de los de arriba. Se guarda solo en este teléfono y no se
          comparte con nadie.
        </p>
      ) : (
        <ul className="space-y-2">
          {propios.map((p) => (
            <li key={p.id} className="tarjeta flex items-center gap-2 p-2">
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-texto">
                {p.nombre}
              </span>
              <button
                type="button"
                onClick={() => setEditando({ ...p })}
                className="toque rounded-lg border border-borde px-3 text-xs font-semibold text-texto"
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => borrarPropio(p.id)}
                aria-label={`Borrar el estilo ${p.nombre}`}
                className="toque rounded-lg border border-borde px-3 text-xs font-semibold text-alerta"
              >
                Borrar
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="base-estilo" className="mb-1 block text-xs text-suave">
            Partir de
          </label>
          <select
            id="base-estilo"
            value={baseId}
            onChange={(e) => setBaseId(e.target.value)}
            className="toque w-full rounded-xl border border-borde bg-superficie px-3 text-sm text-texto"
          >
            {estilos.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={empezar}
          disabled={lleno}
          className="toque rounded-xl bg-marca px-4 text-sm font-semibold text-sobre-marca disabled:cursor-not-allowed disabled:opacity-40"
        >
          Crear mi estilo
        </button>
      </div>
      {lleno ? (
        <p className="text-xs text-suave">
          Ya tienes {MAXIMO_ESTILOS_PROPIOS} estilos propios. Borra uno para crear otro.
        </p>
      ) : null}
    </div>
  );
}
