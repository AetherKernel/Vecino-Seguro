import type { Metadata } from "next";
import { DocumentoEnRevision } from "@/components/legal/DocumentoEnRevision";
import { CONFIG } from "@/lib/config";
import {
  hechosDePrivacidad,
  LO_ANTERIOR_A_ESTA_VERSION,
  quienInterviene,
} from "@/lib/privacidad-datos";

export const metadata: Metadata = {
  title: "Política de Privacidad",
  alternates: { canonical: "/privacidad" },
};

export default function PaginaPrivacidad() {
  const modoApi = CONFIG.modoRegistro === "api";
  return (
    <DocumentoEnRevision
      titulo="Política de Privacidad"
      secciones={[
        { titulo: "Qué hacemos con tus datos", lineas: hechosDePrivacidad(modoApi) },
        { titulo: "Lo que pasó antes de esta versión", lineas: LO_ANTERIOR_A_ESTA_VERSION },
        { titulo: "Quién más interviene", lineas: quienInterviene(modoApi) },
      ]}
    />
  );
}
