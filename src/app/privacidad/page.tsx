import type { Metadata } from "next";
import { DocumentoEnRevision } from "@/components/legal/DocumentoEnRevision";
import { CONFIG } from "@/lib/config";
import { hechosDePrivacidad, QUIEN_INTERVIENE } from "@/lib/privacidad-datos";

export const metadata: Metadata = {
  title: "Política de privacidad",
  alternates: { canonical: "/privacidad" },
};

export default function PaginaPrivacidad() {
  return (
    <DocumentoEnRevision
      titulo="Política de privacidad"
      secciones={[
        { titulo: "Qué hacemos con tus datos", lineas: hechosDePrivacidad(CONFIG.modoCadena) },
        { titulo: "Quién más interviene", lineas: QUIEN_INTERVIENE },
      ]}
    />
  );
}
