import { useId, type ComponentProps, type ReactNode } from "react";

/**
 * Campos de formulario nativos con su etiqueta, su ayuda y su error ya conectados para lectores de
 * pantalla. La lista usa el selector del teléfono, que funciona mejor que uno propio.
 */
interface Comun {
  etiqueta: ReactNode;
  /** La etiqueta existe pero no se ve: solo cuando un título justo encima ya lo dice. */
  etiquetaOculta?: boolean;
  ayuda?: ReactNode;
  error?: ReactNode;
}

/** Letra de 16 px: con menos, el iPhone agranda la página al enfocar el campo. */
const CAJA =
  "toque w-full rounded-xl border bg-superficie-alta px-3 text-base text-texto placeholder:text-tenue disabled:opacity-50";

function useCampo({ etiqueta, etiquetaOculta, ayuda, error }: Comun, idPropio?: string) {
  const idAuto = useId();
  const id = idPropio ?? idAuto;
  const describe = [error ? `${id}-error` : "", ayuda ? `${id}-ayuda` : ""].filter(Boolean).join(" ");
  return {
    control: {
      id,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": describe || undefined,
      className: `${CAJA} ${error ? "border-alerta" : "border-tenue"}`,
    } as const,
    envolver: (control: ReactNode) => (
      <div>
        <label
          htmlFor={id}
          className={etiquetaOculta ? "sr-only" : "mb-1 block text-xs font-semibold text-texto"}
        >
          {etiqueta}
        </label>
        {control}
        {error ? (
          <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-alerta">
            {error}
          </p>
        ) : null}
        {ayuda ? (
          <p id={`${id}-ayuda`} className="mt-1 text-xs leading-relaxed text-tenue">
            {ayuda}
          </p>
        ) : null}
      </div>
    ),
  };
}

type Propio<T extends "input" | "select" | "textarea"> = Comun &
  Omit<ComponentProps<T>, "className" | "aria-invalid" | "aria-describedby">;

export function CampoTexto({ etiqueta, etiquetaOculta, ayuda, error, id, ...resto }: Propio<"input">) {
  const { control, envolver } = useCampo({ etiqueta, etiquetaOculta, ayuda, error }, id);
  return envolver(<input {...resto} {...control} />);
}

export function CampoLista({ etiqueta, etiquetaOculta, ayuda, error, id, ...resto }: Propio<"select">) {
  const { control, envolver } = useCampo({ etiqueta, etiquetaOculta, ayuda, error }, id);
  return envolver(<select {...resto} {...control} />);
}

export function CampoArea({ etiqueta, etiquetaOculta, ayuda, error, id, onFocus, ...resto }: Propio<"textarea">) {
  const { control, envolver } = useCampo({ etiqueta, etiquetaOculta, ayuda, error }, id);
  return envolver(
    <textarea
      {...resto}
      {...control}
      onFocus={(e) => {
        // El navegador solo deja a la vista el renglón del cursor: el resto quedaba debajo de «Publicar» (V2-080).
        e.currentTarget.scrollIntoView({ block: "nearest" });
        onFocus?.(e);
      }}
      className={`${control.className} py-2`}
    />,
  );
}
