import type { Metadata } from "next";
import { DocumentoEnRevision } from "@/components/legal/DocumentoEnRevision";

export const metadata: Metadata = {
  title: "Politica de Privacidad",
  alternates: { canonical: "/privacidad" },
};

export default function PaginaPrivacidad() {
  return <DocumentoEnRevision titulo="Política de Privacidad" />;
}
