import type { Metadata } from "next";
import { DocumentoEnRevision } from "@/components/legal/DocumentoEnRevision";
import { hechosTerminos } from "@/lib/privacidad-datos";

export const metadata: Metadata = {
  title: "Términos y Condiciones",
  alternates: { canonical: "/terminos" },
};

export default function PaginaTerminos() {
  return (
    <DocumentoEnRevision
      titulo="Términos y Condiciones"
      secciones={[{ titulo: "Lo que ya podemos afirmar", lineas: hechosTerminos() }]}
    />
  );
}
