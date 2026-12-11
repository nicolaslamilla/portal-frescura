import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: "Control de Frescura | Frigoríficos y Logística Cárnica del Sur",
  description:
    "Portal de seguimiento de frescura de lotes de carne para Operaciones y Comercial.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${archivo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-rule mt-16">
          <div className="shell py-6 text-sm muted">
            Portal generado con IA generativa (Claude Code) a partir de instrucciones en
            lenguaje natural.
          </div>
        </footer>
      </body>
    </html>
  );
}
