import { Suspense } from "react";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth";
import SidebarGestion from "@/components/SidebarGestion";

async function ContenedorProtegido({ children }: { children: React.ReactNode }) {
  const sesion = await obtenerSesionActual();

  if (!sesion) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#D9C090]/20">
      <SidebarGestion usuario={sesion} />
      <main className="flex-1 p-4 md:p-8 overflow-x-hidden">{children}</main>
    </div>
  );
}

export default function GestionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#D9C090]/20 text-[#61340E] font-marca text-lg">
          Cargando panel de La Rosinelda...
        </div>
      }
    >
      <ContenedorProtegido>{children}</ContenedorProtegido>
    </Suspense>
  );
}