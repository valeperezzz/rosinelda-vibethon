import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth";
import { IceCream, ShoppingCart, Package, FileText, Tag, ArrowRight } from "lucide-react";

async function ContenidoInicioGestion() {
  const sesion = await obtenerSesionActual();
  if (!sesion) redirect("/login");
  if (sesion.rol === "cajero") redirect("/gestion/pos");

  const accesos = [
    {
      href: "/gestion/catalogo",
      titulo: "1. Catálogo de Productos",
      desc: "Crear, editar, fijar precios y subir fotos reales a Vercel Blob.",
      icon: IceCream,
      color: "bg-[#BB1F34] text-[#FFFFFF]",
    },
    {
      href: "/gestion/inventario",
      titulo: "2. Inventario y Recetas",
      desc: "Control de insumos, alertas de stock bajo y recetas por producto.",
      icon: Package,
      color: "bg-[#FBD356] text-[#61340E]",
    },
    {
      href: "/gestion/pos",
      titulo: "3. Punto de Venta (POS)",
      desc: "Tomar pedidos, calcular IVA 15% y procesar cobros simulados.",
      icon: ShoppingCart,
      color: "bg-[#7DCBE3] text-[#61340E]",
    },
    {
      href: "/gestion/facturas",
      titulo: "4. Facturación",
      desc: "Consultar, imprimir comprobantes y anular con devolución de stock.",
      icon: FileText,
      color: "bg-[#D9C090] text-[#61340E]",
    },
    {
      href: "/gestion/promociones",
      titulo: "5. Promociones",
      desc: "Configurar ofertas visibles en el sitio promocional público.",
      icon: Tag,
      color: "bg-[#875C38] text-[#FFFFFF]",
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 md:p-8 shadow-sm">
        <span className="inline-block px-3 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold uppercase tracking-wider mb-2">
          Panel Administrativo • La Rosinelda
        </span>
        <h1 className="font-marca text-2xl md:text-3xl text-[#61340E]">
          ¡Bienvenida, {sesion.nombre}!
        </h1>
        <p className="text-[#875C38] mt-1">
          Selecciona un módulo en el menú lateral o desde los accesos directos para administrar la heladería.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {accesos.map((item) => {
          const Icono = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group bg-[#FFFFFF] border-2 border-[#D9C090] hover:border-[#BB1F34] rounded-2xl p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 flex flex-col justify-between"
            >
              <div>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${item.color}`}>
                  <Icono className="w-6 h-6" />
                </div>
                <h2 className="font-marca text-lg text-[#61340E] group-hover:text-[#BB1F34] transition-colors">
                  {item.titulo}
                </h2>
                <p className="text-sm text-[#875C38] mt-1.5">{item.desc}</p>
              </div>
              <div className="mt-4 flex items-center gap-1 text-xs font-bold text-[#BB1F34]">
                Abrir módulo <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default function GestionInicioPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto p-8 text-center text-[#875C38] font-semibold">
          Cargando accesos del panel...
        </div>
      }
    >
      <ContenidoInicioGestion />
    </Suspense>
  );
}