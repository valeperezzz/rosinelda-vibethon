import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "La Rosinelda | Heladería Artesanal & Gestión",
  description: "Sistema de gestión y sitio promocional oficial de Heladería La Rosinelda - Ibarra, desde 1988.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className="min-h-screen bg-[#FFFFFF] text-[#61340E] antialiased selection:bg-[#FBD356] selection:text-[#61340E]"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}