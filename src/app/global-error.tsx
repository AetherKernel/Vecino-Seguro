"use client";

import { AVISO_COMPLEMENTA, TELEFONOS_EMERGENCIA } from "@/lib/emergencias";

/**
 * Ultima red de seguridad: se activa cuando falla el propio layout raiz.
 * Reemplaza <html> y <body> completos, asi que no puede usar los componentes
 * de la app ni las clases del tema — de ahi los estilos en linea.
 */
export default function ErrorGlobal({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Vecino Seguro no pudo iniciar</title>
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#0f1729",
          color: "#e6eaf2",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          padding: "1rem",
          textAlign: "center",
        }}
      >
        <div>
          <h1 style={{ fontSize: "1.125rem", fontWeight: 600, margin: 0 }}>
            Vecino Seguro no pudo iniciar
          </h1>
          <p style={{ fontSize: "0.875rem", fontWeight: 600, margin: "1rem 0 0.5rem" }}>
            Si estás en peligro, llama ahora.
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 4.25rem), 1fr))",
              gap: "0.5rem",
            }}
          >
            {TELEFONOS_EMERGENCIA.map((t) => (
              <a
                key={t.numero}
                href={`tel:${t.numero}`}
                aria-label={`${t.numero} ${t.nombre}: llamar`}
                style={{
                  display: "flex",
                  minWidth: 0,
                  textAlign: "center",
                  overflowWrap: "anywhere",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 56,
                  padding: "0.5rem 0.375rem",
                  borderRadius: "0.75rem",
                  background: "#b3261e",
                  border: "2px solid #ffd0cc",
                  color: "#ffffff",
                  textDecoration: "none",
                }}
              >
                <span style={{ fontSize: "1.125rem", fontWeight: 700, lineHeight: 1 }}>
                  {t.numero}
                </span>
                <span style={{ fontSize: "0.75rem", marginTop: 4, lineHeight: 1 }}>
                  {t.nombre}
                </span>
              </a>
            ))}
          </div>
          <p style={{ color: "#c8d2e3", fontSize: "0.875rem", marginTop: "1rem" }}>
            Recarga la página. Si sigue igual, cierra y vuelve a abrir el navegador.
          </p>
          {error.digest ? (
            <p style={{ color: "#97a3bc", fontSize: "0.6875rem", marginTop: "0.75rem" }}>
              ref: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "1.5rem",
              minHeight: 44,
              padding: "0 1.5rem",
              borderRadius: "0.75rem",
              border: "none",
              background: "#1c2945",
              color: "#e6eaf2",
              fontSize: "0.875rem",
              fontWeight: 500,
            }}
          >
            Reintentar
          </button>
          <p style={{ color: "#c8d2e3", fontSize: "0.875rem", marginTop: "1rem" }}>
            {AVISO_COMPLEMENTA}
          </p>
        </div>
      </body>
    </html>
  );
}
