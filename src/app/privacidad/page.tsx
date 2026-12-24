import type { Metadata } from "next";
import { DocumentoEnRevision } from "@/components/legal/DocumentoEnRevision";
import {
  HECHOS_DE_PRIVACIDAD,
  LO_ANTERIOR_A_ESTA_VERSION,
  QUIEN_INTERVIENE,
} from "@/lib/privacidad-datos";

export const metadata: Metadata = {
  title: "Política de privacidad",
  alternates: { canonical: "/privacidad" },
};

export default function PaginaPrivacidad() {
  return (
    <DocumentoEnRevision
      titulo="Política de privacidad"
      secciones={[
        { titulo: "Qué hacemos con tus datos", lineas: HECHOS_DE_PRIVACIDAD },
        { titulo: "Lo que pasó antes de esta versión", lineas: LO_ANTERIOR_A_ESTA_VERSION },
        { titulo: "Quién más interviene", lineas: QUIEN_INTERVIENE },
      ]}
    />
  );
}
