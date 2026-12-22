import type { Metadata } from "next";
import { DocumentoEnRevision } from "@/components/legal/DocumentoEnRevision";

export const metadata: Metadata = {
  title: "Términos de uso",
  alternates: { canonical: "/terminos" },
};

export default function PaginaTerminos() {
  return <DocumentoEnRevision titulo="Términos de uso" />;
}
