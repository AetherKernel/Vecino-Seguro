"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { useAvisoBreve } from "@/components/ui/AvisosBreves";
import { Boton, FilaBotones, clasesDeBoton } from "@/components/ui/Boton";
import { BotonConfirmar } from "@/components/ui/BotonConfirmar";
import { CampoLista, CampoTexto } from "@/components/ui/Campo";
import { Tarjeta } from "@/components/ui/primitivos";
import { estiloPorDefecto } from "@/lib/estilos/catalogo";
import {
  MAXIMO_ESTILOS_PROPIOS,
  borrarEstiloPropio,
  guardarEstiloPropio,
  idPropioNuevo,
  problemaConElNombre,
  problemasSencillos,
  revisarEstiloPropio,
  sugerenciasDeColor,
} from "@/lib/estilos/propios";
import { estiloSencillo } from "@/lib/estilos/sencillo";
import {
  MAPAS_BASE,
  RADIOS,
  TOKENS_COLOR,
  type Esquema,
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
  liberty: "Calles con color",
  bright: "Calles brillantes",
  positron: "Claro y limpio",
  dark: "Oscuro",
  fiord: "Azul oscuro",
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
/** Con letra grande, menos columnas en vez de textos encimados. */
const OPCIONES = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,5.5rem),1fr))] gap-2";
/** El radio va oculto: su foco se dibuja en la etiqueta. */
const OPCION =
  "toque flex cursor-pointer items-center justify-center rounded-xl border border-borde bg-superficie px-2 text-sm text-texto has-[:checked]:border-marca has-[:checked]:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-marca";
const NOMBRE_ESQUEMA: Record<Esquema, string> = { oscuro: "Oscuro", claro: "Claro" };

function Editando({
  inicial,
  nuevo,
  onCerrar,
}: {
  inicial: EstiloApp;
  nuevo: boolean;
  /** `guardado` dice si el estilo quedó guardado o se canceló. */
  onCerrar: (guardado: boolean) => void;
}) {
  const { actualizarPropios } = useEstilo();
  const avisar = useAvisoBreve();
  const [borrador, setBorrador] = useState<EstiloApp>(inicial);
  /** El color que la persona eligió, sin ajustar: el selector de color no debe «saltar» solo. */
  const [marcaElegida, setMarcaElegida] = useState(inicial.colores.marca);
  const [ajustada, setAjustada] = useState(false);
  const [errorAlGuardar, setErrorAlGuardar] = useState<string | null>(null);
  const titulo = useRef<HTMLHeadingElement | null>(null);
  const campoNombre = useRef<HTMLInputElement | null>(null);
  // El botón que abrió el editor ya no existe. Al crear, el foco va al nombre, seleccionado para
  // escribir encima; al editar va al título, para no abrir el teclado sobre la vista previa.
  useEffect(() => {
    if (nuevo) {
      campoNombre.current?.focus();
      campoNombre.current?.select();
    } else titulo.current?.focus();
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const revision = useMemo(() => revisarEstiloPropio(borrador), [borrador]);
  const sencillos = useMemo(() => problemasSencillos(borrador), [borrador]);
  const sugerencias = useMemo(
    () => (revision.valido ? [] : sugerenciasDeColor(borrador)),
    [revision.valido, borrador],
  );
  const problemaNombre = problemaConElNombre(borrador.nombre);

  /** Las tres decisiones de la vista sencilla: el resto de los colores se vuelve a calcular. */
  const rehacer = (cambio: Partial<{ esquema: Esquema; marca: string; radio: RadioBordes }>) => {
    setErrorAlGuardar(null);
    const marca = cambio.marca ?? marcaElegida;
    if (cambio.marca) setMarcaElegida(cambio.marca);
    const r = estiloSencillo(
      { esquema: cambio.esquema ?? borrador.esquema, marca, radio: cambio.radio ?? borrador.radio },
      borrador.id,
      borrador.nombre,
    );
    setAjustada(r.marcaAjustada);
    setBorrador(r.estilo);
  };

  const cambiarColor = (token: TokenColor, valor: string) => {
    setErrorAlGuardar(null);
    setBorrador((b) => ({ ...b, colores: { ...b.colores, [token]: valor.toLowerCase() } }));
  };

  const guardar = () => {
    const r = guardarEstiloPropio(borrador);
    if (!r.ok) {
      setErrorAlGuardar(r.motivo);
      return;
    }
    actualizarPropios(r.estilos, borrador);
    avisar(`Estilo «${borrador.nombre}» guardado en este teléfono.`);
    onCerrar(true);
  };

  // Los números («da 1.5 y hace falta 4.5») solo se ven en Ajustes avanzados.
  const conNumeros = [
    ...revision.errores.filter((e) => e.campo.startsWith("colores.")).map((e) => e.mensaje),
    ...revision.errores
      .filter((e) => e.campo !== "nombre" && !e.campo.startsWith("colores."))
      .map((e) => e.mensaje),
    ...revision.problemasMapa,
  ];

  return (
    <Tarjeta como="div" relleno="ninguno" className="space-y-4 p-3">
      <h3 ref={titulo} tabIndex={-1} className="text-sm font-semibold text-texto outline-none">
        {nuevo ? "Crear mi estilo" : "Editar mi estilo"}
      </h3>
      <VistaPrevia estilo={borrador} />

      <CampoTexto
        ref={campoNombre}
        etiqueta="Nombre de tu estilo"
        value={borrador.nombre}
        maxLength={24}
        autoComplete="off"
        onChange={(e) => setBorrador((b) => ({ ...b, nombre: e.target.value }))}
        error={problemaNombre ? `El nombre ${problemaNombre}.` : null}
      />

      <fieldset>
        <legend className="mb-1 text-xs font-semibold text-texto">¿Claro u oscuro?</legend>
        <div className={OPCIONES}>
          {ESQUEMAS_EDITOR.map((e) => (
            <label
              key={e}
              className={OPCION}
            >
              <input
                type="radio"
                name="esquema-estilo"
                checked={borrador.esquema === e}
                onChange={() => rehacer({ esquema: e })}
                className="sr-only"
              />
              {NOMBRE_ESQUEMA[e]}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="color-principal" className="mb-1 block text-xs font-semibold text-texto">
          Color principal
        </label>
        <div className="flex items-center gap-3">
          <input
            id="color-principal"
            type="color"
            value={marcaElegida}
            onChange={(e) => rehacer({ marca: e.target.value.toLowerCase() })}
            className="toque h-11 w-16 cursor-pointer rounded-lg border border-borde bg-superficie p-1"
          />
          <p className="min-w-0 flex-1 text-xs leading-snug text-suave">
            Es el de los botones y los detalles.
            {ajustada ? " Lo ajustamos un poco para que todo se lea bien." : ""}
          </p>
        </div>
      </div>

      <fieldset>
        <legend className="mb-1 text-xs font-semibold text-texto">Bordes</legend>
        <div className={OPCIONES}>
          {RADIOS.map((r) => (
            <label
              key={r}
              className={OPCION}
            >
              <input
                type="radio"
                name="radio-estilo"
                checked={borrador.radio === r}
                onChange={() => rehacer({ radio: r })}
                className="sr-only"
              />
              {NOMBRE_RADIO[r]}
            </label>
          ))}
        </div>
      </fieldset>

      <details className="rounded-xl border border-borde">
        <summary className="toque flex cursor-pointer items-center px-3 text-sm font-semibold text-texto">
          Ajustes avanzados
        </summary>
        <div className="space-y-4 border-t border-borde p-3">
          <p className="text-xs leading-relaxed text-suave">
            Aquí se cambian los 13 colores uno por uno. Si vuelves a tocar las tres decisiones de
            arriba, estos colores se calculan de nuevo.
          </p>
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
                      <Boton
                        onClick={() => cambiarColor(token, sug.sugerido)}
                        variante="secundario"
                        tamano="chico"
                        className="w-full"
                      >
                        <span
                          aria-hidden="true"
                          className="h-4 w-4 rounded border border-borde"
                          style={{ background: sug.sugerido }}
                        />
                        Usar el color más cercano que sí se lee ({sug.sugerido})
                      </Boton>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <CampoLista
              etiqueta="Mapa de fondo"
              value={borrador.mapaBase}
              onChange={(e) => setBorrador((b) => ({ ...b, mapaBase: e.target.value as MapaBase }))}
            >
              {MAPAS_BASE.map((m) => (
                <option key={m} value={m}>
                  {NOMBRE_MAPA[m]}
                </option>
              ))}
            </CampoLista>
            <CampoLista
              etiqueta="Contraste"
              value={borrador.contraste}
              onChange={(e) =>
                setBorrador((b) => ({ ...b, contraste: e.target.value as NivelContraste }))
              }
            >
              {(["normal", "alto"] as const).map((n) => (
                <option key={n} value={n}>
                  {NOMBRE_CONTRASTE[n]}
                </option>
              ))}
            </CampoLista>
          </div>

          {conNumeros.length > 0 ? (
            <ul className="list-disc space-y-1 pl-4 text-xs text-suave">
              {conNumeros.map((m) => (
                <li key={m}>{m}.</li>
              ))}
            </ul>
          ) : null}
        </div>
      </details>

      <div aria-live="polite" className="space-y-1.5 text-xs">
        {revision.valido ? (
          <p className="font-semibold text-exito">
            Todo se lee bien, en la app y en el mapa. Puedes guardarlo.
          </p>
        ) : (
          <>
            <p className="font-semibold text-texto">Todavía no se puede guardar:</p>
            <ul className="list-disc space-y-1 pl-4 text-suave">
              {sencillos.slice(0, 4).map((m) => (
                <li key={m}>{m}.</li>
              ))}
              {sencillos.length > 4 ? <li>…y {sencillos.length - 4} más.</li> : null}
            </ul>
            <p className="text-suave">Abre «Ajustes avanzados» para ver cuál color cambiar.</p>
          </>
        )}
        {errorAlGuardar ? <p className="text-alerta">{errorAlGuardar}</p> : null}
      </div>

      <FilaBotones>
        <Boton
          onClick={guardar}
          disabled={!revision.valido || problemaNombre !== null}
        >
          Guardar en este teléfono
        </Boton>
        <Boton
          onClick={() => onCerrar(false)}
          variante="secundario"
        >
          Cancelar
        </Boton>
      </FilaBotones>
    </Tarjeta>
  );
}

const ESQUEMAS_EDITOR: readonly Esquema[] = ["oscuro", "claro"];

/** Crear, editar y borrar estilos propios, debajo de los cinco incluidos. */
export function EditorEstilo() {
  const { propios, actualizarPropios } = useEstilo();
  const avisar = useAvisoBreve();
  const [editando, setEditando] = useState<EstiloApp | null>(null);
  const botonCrear = useRef<HTMLButtonElement | null>(null);
  const botonesEditar = useRef(new Map<string, HTMLButtonElement>());
  /** El estilo cuyo editor se acaba de cerrar: su botón recupera el foco. */
  const recienCerrado = useRef<{ id: string; guardado: boolean } | null>(null);

  useEffect(() => {
    if (editando || recienCerrado.current === null) return;
    const { id, guardado } = recienCerrado.current;
    recienCerrado.current = null;
    // Guardado: ya está en uso y su tarjeta quedó arriba, fuera de la vista. Se lleva ahí.
    const tarjeta = guardado
      ? document.querySelector<HTMLInputElement>(`input[name="estilo-app"][value="${CSS.escape(id)}"]`)
      : null;
    if (tarjeta) {
      tarjeta.focus({ preventScroll: true });
      tarjeta.closest("label")?.scrollIntoView({ block: "center" });
      return;
    }
    // Un estilo que no se guardó no tiene «Editar»: ahí el foco vuelve a «Crear mi estilo».
    (botonesEditar.current.get(id) ?? botonCrear.current)?.focus();
  }, [editando]);

  const lleno = propios.length >= MAXIMO_ESTILOS_PROPIOS;

  if (editando) {
    return (
      <Editando
        inicial={editando}
        nuevo={!propios.some((p) => p.id === editando.id)}
        onCerrar={(guardado) => {
          recienCerrado.current = { id: editando.id, guardado };
          setEditando(null);
        }}
      />
    );
  }

  const empezar = () => {
    // Se empieza por el esquema oscuro con el color principal del estilo de fábrica: lo primero que se ve ya es un estilo válido.
    const marca = estiloPorDefecto().colores.marca;
    setEditando(
      estiloSencillo({ esquema: "oscuro", marca, radio: "suave" }, idPropioNuevo(), "Mi estilo")
        .estilo,
    );
  };

  return (
    <div className="mt-4 space-y-3">
      <h3 className="text-sm font-semibold text-texto">Tus estilos</h3>
      {propios.length === 0 ? (
        <p className="text-xs leading-relaxed text-suave">
          Elige si lo quieres claro u oscuro, un color y la forma de los bordes. Se guarda solo en
          este teléfono y no se comparte con nadie.
        </p>
      ) : (
        <ul className="space-y-2">
          {propios.map((p) => (
            <Tarjeta como="li" key={p.id} relleno="ninguno" className="flex flex-wrap items-center gap-2 p-2">
              <span className="min-w-[min(100%,8rem)] flex-1 truncate text-sm font-semibold text-texto">
                {p.nombre}
              </span>
              <Boton
                ref={(el) => {
                  if (el) botonesEditar.current.set(p.id, el);
                  else botonesEditar.current.delete(p.id);
                }}
                onClick={() => setEditando({ ...p })}
                variante="secundario"
                tamano="chico"
              >
                Editar
              </Boton>
              <BotonConfirmar
                etiqueta="Borrar"
                nombre={`Borrar el estilo ${p.nombre}`}
                pregunta={`¿Borrar el estilo «${p.nombre}»? No se puede deshacer.`}
                etiquetaConfirmar="Sí, borrar"
                onConfirmar={() => {
                  actualizarPropios(borrarEstiloPropio(p.id));
                  avisar(`Estilo «${p.nombre}» borrado.`);
                }}
                className={clasesDeBoton("peligro", "chico")}
              />
            </Tarjeta>
          ))}
        </ul>
      )}
      <Boton
        ref={botonCrear}
        onClick={empezar}
        disabled={lleno}
        className="w-full"
      >
        Crear mi estilo
      </Boton>
      {lleno ? (
        <p className="text-xs text-suave">
          Ya tienes {MAXIMO_ESTILOS_PROPIOS} estilos propios. Borra uno para crear otro.
        </p>
      ) : null}
    </div>
  );
}
