import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rosinelda",
  description:
    "Heladería, frutería y cafetería artesanal en Ibarra desde 1988. Helado de paila 100 % natural, copas especiales y café.",
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png" },
      { url: "/rosinelda-logo.svg", type: "image/svg+xml" },
    ],
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="scroll-smooth">
      <body className="bg-[#FAF6EE] text-[#61340E] antialiased selection:bg-[#FBD356] selection:text-[#61340E]">
        {children}
      </body>
    </html>
  );
}