import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * Tarjeta que se ve cuando alguien comparte el enlace por WhatsApp, Slack o Twitter.
 * Se genera en tiempo de build con `next/og`, que ya viene con Next: cero dependencias nuevas.
 *
 * Importa mas de lo que parece para el hackathon: el enlace de la demo va a circular por
 * WhatsApp entre jurado y equipo, y una tarjeta en blanco resta antes de que abran la app.
 */

export const alt = "Vecino Seguro — red vecinal de reporte de seguridad";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** El isotipo oficial para fondo oscuro, tal cual (ADR-129). La imagen se genera en el build. */
const SIMBOLO = `data:image/svg+xml;base64,${readFileSync(join(process.cwd(), "public/marca/simbolo-negativo.svg")).toString("base64")}`;

export default function ImagenOpenGraph() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0f1729",
          padding: 72,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 44 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- next/og dibuja <img>, no next/image */}
          <img src={SIMBOLO} width={88} height={88} alt="" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 34, color: "#e6eaf2", fontWeight: 600 }}>Vecino Seguro</span>
            <span style={{ fontSize: 20, color: "#97a3bc" }}>Lima y Callao</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <span style={{ fontSize: 60, color: "#e6eaf2", lineHeight: 1.15, fontWeight: 600 }}>
            Reporta tu cuadra en tres toques.
          </span>
          <span style={{ fontSize: 34, color: "#f0a73a", lineHeight: 1.3 }}>
            Foto como evidencia. Identidad pseudónima.
          </span>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {["Alias, sin tu nombre", "Ubicación a unos 100 m", "Llama al 105, 116 o 106"].map((t) => (
            <span
              key={t}
              style={{
                border: "1px solid #2a3753",
                borderRadius: 999,
                padding: "10px 22px",
                fontSize: 22,
                color: "#c8d2e3",
              }}
            >
              {t}
            </span>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
