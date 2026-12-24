"use client";

import { TELEFONOS_EMERGENCIA } from "@/lib/emergencias";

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
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#0a0c0f",
          color: "#e9eef4",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          padding: "1.5rem",
          textAlign: "center",
        }}
      >
        <div>
          <h1 style={{ fontSize: "1.125rem", fontWeight: 600, margin: 0 }}>
            Vecino Seguro no pudo iniciar
          </h1>
          <p style={{ color: "#96a1b0", fontSize: "0.875rem", marginTop: "0.5rem" }}>
            Recarga la página. Si sigue igual, cierra y vuelve a abrir el navegador.
          </p>
          {error.digest ? (
            <p style={{ color: "#8995a4", fontSize: "0.6875rem", marginTop: "0.75rem" }}>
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
              background: "#1c222a",
              color: "#e9eef4",
              fontSize: "0.875rem",
              fontWeight: 500,
            }}
          >
            Reintentar
          </button>
          <p style={{ fontSize: "0.875rem", fontWeight: 600, margin: "2rem 0 0.5rem" }}>
            Si estás en peligro, llama ahora.
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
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
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 56,
                  padding: "0.5rem",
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
        </div>
      </body>
    </html>
  );
}
