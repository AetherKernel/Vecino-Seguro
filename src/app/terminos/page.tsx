import type { Metadata } from "next";
import { DocumentoEnRevision } from "@/components/legal/DocumentoEnRevision";
import { HECHOS_TERMINOS } from "@/lib/privacidad-datos";

export const metadata: Metadata = {
  title: "Términos de uso",
  alternates: { canonical: "/terminos" },
};

export default function PaginaTerminos() {
  return (
    <DocumentoEnRevision
      titulo="Términos de uso"
      secciones={[{ titulo: "Lo que ya podemos afirmar", lineas: HECHOS_TERMINOS }]}
    />
  );
}
