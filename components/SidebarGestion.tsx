"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  IceCream,
  Package,
  FileText,
  Tag,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

interface UsuarioProps {
  id: number;
  nombre: string;
  usuario: string;
  rol: "admin" | "cajero";
}

export default function SidebarGestion({ usuario }: { usuario: UsuarioProps }) {
  const pathname = usePathname();
  const router = useRouter();
  const [colapsado, setColapsado] = useState(false);
  const [abiertoMovil, setAbiertoMovil] = useState(false);

  const enlaces = [
    { href: "/gestion", label: "Panel de Gestión", icon: LayoutDashboard, soloAdmin: true },
    { href: "/gestion/pos", label: "Punto de Venta", icon: ShoppingCart, soloAdmin: false },
    { href: "/gestion/facturas", label: "Facturas", icon: FileText, soloAdmin: false },
    { href: "/gestion/catalogo", label: "Catálogo", icon: IceCream, soloAdmin: true },
    { href: "/gestion/inventario", label: "Inventario y Recetas", icon: Package, soloAdmin: true },
    { href: "/gestion/promociones", label: "Promociones", icon: Tag, soloAdmin: true },
  ].filter((item) => !item.soloAdmin || usuario.rol === "admin");

  const cerrarSesion = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <>
      {/* Barra superior móvil */}
      <div className="no-print md:hidden flex items-center justify-between bg-[#61340E] text-[#FFFFFF] px-4 py-3 sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-3">
          <img src="/rosinelda-logo.svg" alt="La Rosinelda" className="h-9 w-auto bg-[#FFFFFF] rounded-lg p-1" />
          <span className="font-marca text-lg tracking-wide">La Rosinelda</span>
        </div>
        <button
          type="button"
          onClick={() => setAbiertoMovil(!abiertoMovil)}
          className="p-2 rounded-lg bg-[#875C38] hover:bg-[#BB1F34] transition-colors cursor-pointer"
          aria-label="Abrir menú"
        >
          {abiertoMovil ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Fondo oscuro animado en móvil */}
      {abiertoMovil && (
        <div
          onClick={() => setAbiertoMovil(false)}
          className="no-print md:hidden fixed inset-0 bg-black/50 z-30 backdrop-blur-xs transition-opacity"
        />
      )}

      {/* Menú lateral animado (Vibe Pack) */}
      <aside
        className={`no-print fixed md:sticky top-0 left-0 z-40 h-screen bg-[#61340E] text-[#FFFFFF] flex flex-col justify-between shadow-xl transition-all duration-300 ease-in-out ${
          abiertoMovil ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        } ${colapsado ? "md:w-20" : "md:w-68"} w-68`}
      >
        <div>
          {/* Cabecera del menú */}
          <div className="flex items-center justify-between p-4 border-b border-[#875C38]/50">
            <div className="flex items-center gap-3 overflow-hidden">
              <img
                src="/rosinelda-logo.svg"
                alt="La Rosinelda"
                className="h-10 w-10 object-contain bg-[#FFFFFF] rounded-xl p-1 shrink-0 transition-transform duration-300 hover:scale-105"
              />
              {!colapsado && (
                <div className="truncate">
                  <p className="font-marca text-lg leading-tight text-[#FBD356]">La Rosinelda</p>
                  <p className="text-xs text-[#D9C090]">Ibarra • Desde 1988</p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setColapsado(!colapsado)}
              className="hidden md:flex p-1.5 rounded-lg bg-[#875C38]/60 hover:bg-[#BB1F34] text-[#FFFFFF] transition-colors cursor-pointer"
              title={colapsado ? "Expandir menú" : "Colapsar menú"}
            >
              {colapsado ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Tarjeta de usuario y rol */}
          {!colapsado && (
            <div className="mx-3 mt-4 p-3 rounded-xl bg-[#875C38]/40 border border-[#D9C090]/30">
              <p className="text-sm font-semibold truncate">{usuario.nombre}</p>
              <span
                className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                  usuario.rol === "admin"
                    ? "bg-[#FBD356] text-[#61340E]"
                    : "bg-[#7DCBE3] text-[#61340E]"
                }`}
              >
                Rol: {usuario.rol}
              </span>
            </div>
          )}

          {/* Navegación con transición suave */}
          <nav className="mt-4 px-3 space-y-1.5">
            {enlaces.map((item) => {
              const Icono = item.icon;
              const activo = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setAbiertoMovil(false)}
                  className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-all duration-200 ${
                    activo
                      ? "bg-[#BB1F34] text-[#FFFFFF] shadow-md translate-x-1"
                      : "text-[#D9C090] hover:bg-[#875C38]/60 hover:text-[#FFFFFF] hover:translate-x-1"
                  }`}
                >
                  <Icono
                    className={`w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      activo ? "text-[#FBD356]" : ""
                    }`}
                  />
                  {!colapsado && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Acciones inferiores */}
        <div className="p-3 border-t border-[#875C38]/50 space-y-2">
          <Link
            href="/"
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-[#7DCBE3] hover:bg-[#875C38]/50 transition-colors"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            {!colapsado && <span>Ver Sitio Público</span>}
          </Link>

          <button
            type="button"
            onClick={cerrarSesion}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold bg-[#875C38]/50 hover:bg-[#BB1F34] text-[#FFFFFF] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!colapsado && <span>Cerrar Sesión</span>}
          </button>
        </div>
      </aside>
    </>
  );
}