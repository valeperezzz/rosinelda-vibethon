"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  IceCream,
  MapPin,
  Clock,
  Sparkles,
  Search,
  Lock,
  Award,
  Heart,
  Phone,
} from "lucide-react";

interface ProductoPublico {
  id: number;
  nombre: string;
  descripcion: string;
  categoria: string;
  precio_centavos: number;
  imagen_url: string;
  activo: boolean;
}

interface PromocionPublica {
  id: number;
  titulo: string;
  descripcion: string;
  etiqueta: string;
  vigencia: string;
  activa: boolean;
}

export default function SitioPublicoRosineldaPage() {
  const [productos, setProductos] = useState<ProductoPublico[]>([]);
  const [promociones, setPromociones] = useState<PromocionPublica[]>([]);
  const [cargando, setCargando] = useState(true);
  const [categoriaActiva, setCategoriaActiva] = useState("Todas");
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    const cargarCarta = async () => {
   setCargando(true);
   try {
     const [prodRes, promoRes] = await Promise.all([
       fetch("/api/productos"),
       fetch("/api/promociones"),
     ]);
     const prodData = await prodRes.json();
     const promoData = await promoRes.json();
     setProductos((prodData.productos || []).filter((p: ProductoPublico) => p.activo));
     setPromociones((promoData.promociones || []).filter((pr: PromocionPublica) => pr.activa));
   } finally {
     setCargando(false);
   }
  };
    cargarCarta();
  }, []);

  const categorias = ["Todas", ...Array.from(new Set(productos.map((p) => p.categoria)))];

  const productosFiltrados = productos.filter((p) => {
    const okCat = categoriaActiva === "Todas" || p.categoria === categoriaActiva;
    const okBusq =
      p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      p.descripcion.toLowerCase().includes(busqueda.toLowerCase());
    return okCat && okBusq;
  });

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#61340E] flex flex-col">
      {/* NAVBAR PÚBLICO */}
      <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-xs border-b-2 border-[#D9C090]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <img src="/rosinelda-logo.svg" alt="Heladería La Rosinelda" className="h-12 w-auto" />
            <div>
              <span className="font-marca text-xl text-[#61340E] block leading-none">
                La Rosinelda
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#BB1F34]">
                Ibarra • Desde 1988
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-bold text-[#61340E]">
            <a href="#carta" className="hover:text-[#BB1F34] transition-colors">
              Nuestra Carta
            </a>
            <a href="#tradicion" className="hover:text-[#BB1F34] transition-colors">
              Tradición Artesanal
            </a>
            <a href="#visitanos" className="hover:text-[#BB1F34] transition-colors">
              Ubicación y Horarios
            </a>
          </nav>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FBD356] hover:text-[#FFFFFF] text-xs font-bold shadow-xs transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            Portal Interno
          </Link>
        </div>
      </header>

      {/* HERO PRINCIPAL */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#61340E] via-[#61340E] to-[#BB1F34] text-[#FFFFFF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold uppercase tracking-wide">
              <Sparkles className="w-4 h-4" /> Auténticos Helados de Paila en Ibarra
            </span>

            <h1 className="font-marca text-4xl sm:text-5xl lg:text-6xl leading-tight text-[#FFFFFF]">
              El sabor de nuestra tierra batido a mano desde{" "}
              <span className="text-[#FBD356]">1988</span>.
            </h1>

            <p className="text-base sm:text-lg text-[#FFFFFF]/90 max-w-2xl leading-relaxed">
              Preparamos helados artesanales en paila de bronce con frutas frescas de Imbabura,
              copas especiales, barquillos crujientes y cafetería tradicional para compartir en
              familia.
            </p>

            <div className="flex flex-wrap gap-3.5 pt-2">
              <a
                href="#carta"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#FBD356] hover:bg-[#FFFFFF] text-[#61340E] font-bold text-sm shadow-lg transition-colors"
              >
                <IceCream className="w-5 h-5" />
                Explorar Carta en Vivo
              </a>
              <a
                href="#visitanos"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border-2 border-[#D9C090]/60 hover:border-[#FBD356] text-[#FFFFFF] font-bold text-sm transition-colors"
              >
                <MapPin className="w-5 h-5 text-[#FBD356]" />
                Cómo Llegar
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-[#FFFFFF]/10 backdrop-blur-xs border-2 border-[#FBD356]/40 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-marca text-xl text-[#FBD356]">Especialidades de la Casa</span>
                <span className="px-3 py-1 rounded-full bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold">
                  100% Natural
                </span>
              </div>
              <p className="text-sm text-[#FFFFFF]/85">
                Desde nuestros clásicos sabores de mora, taxo, ron pasas y leche hasta copas
                elaboradas al momento y cafetería de sal.
              </p>
              <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                <div className="p-3 rounded-2xl bg-[#61340E]/70 border border-[#D9C090]/30">
                  <p className="font-marca text-2xl text-[#FBD356]">+35</p>
                  <p className="text-[11px] text-[#FFFFFF]/80">Años de tradición</p>
                </div>
                <div className="p-3 rounded-2xl bg-[#61340E]/70 border border-[#D9C090]/30">
                  <p className="font-marca text-2xl text-[#7DCBE3]">{productos.length}</p>
                  <p className="text-[11px] text-[#FFFFFF]/80">Opciones en carta</p>
                </div>
                <div className="p-3 rounded-2xl bg-[#61340E]/70 border border-[#D9C090]/30">
                  <p className="font-marca text-2xl text-[#FBD356]">100%</p>
                  <p className="text-[11px] text-[#FFFFFF]/80">Fruta natural</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROMOCIONES VIGENTES */}
        {promociones.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 w-full">
            <div className="bg-[#FFFFFF] border-2 border-[#FBD356] rounded-3xl p-6 md:p-8 shadow-sm space-y-5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold uppercase">
                    <Sparkles className="w-3.5 h-3.5" /> Promociones Vigentes
                  </span>
                  <h2 className="font-marca text-2xl md:text-3xl text-[#61340E] mt-1">
                    Ofertas Especiales de la Semana
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {promociones.map((promo) => (
                  <div
                    key={promo.id}
                    className="p-5 rounded-2xl bg-[#FAF6EE] border-2 border-[#D9C090] flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <span className="inline-block px-3 py-0.5 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold">
                        {promo.etiqueta}
                      </span>
                      <h3 className="font-marca text-lg text-[#61340E]">{promo.titulo}</h3>
                      <p className="text-xs text-[#875C38] leading-relaxed">{promo.descripcion}</p>
                    </div>
                    {promo.vigencia && (
                      <p className="text-[11px] font-bold text-[#BB1F34] pt-2 border-t border-[#D9C090]/60">
                        {promo.vigencia}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
        
      {/* CATÁLOGO PÚBLICO SINCRONIZADO CON TURSO */}
      <section id="carta" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-8 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7DCBE3]/40 text-[#61340E] text-xs font-bold uppercase">
              <IceCream className="w-3.5 h-3.5" /> Carta Actualizada en Tiempo Real
            </span>
            <h2 className="font-marca text-3xl md:text-4xl text-[#61340E] mt-2">
              Nuestros Sabores, Copas y Cafetería
            </h2>
            <p className="text-sm text-[#875C38] mt-1">
              Precios referenciales antes de IVA • Productos disponibles hoy en nuestro local de Ibarra.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#875C38] absolute left-3.5 top-3" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar sabor o producto..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFFFF] border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
            />
          </div>
        </div>

        {/* Filtros de categoría */}
        <div className="flex flex-wrap gap-2">
          {categorias.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoriaActiva(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                categoriaActiva === cat
                  ? "bg-[#BB1F34] text-[#FFFFFF] shadow-xs"
                  : "bg-[#FFFFFF] text-[#61340E] border border-[#D9C090] hover:bg-[#FBD356]/50"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Grid de productos activos */}
        {cargando ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="h-72 rounded-3xl bg-[#FFFFFF] border border-[#D9C090] animate-pulse" />
            ))}
          </div>
        ) : productosFiltrados.length === 0 ? (
          <div className="p-12 rounded-3xl bg-[#FFFFFF] border-2 border-dashed border-[#D9C090] text-center text-[#875C38]">
            No encontramos productos con ese criterio de búsqueda.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {productosFiltrados.map((prod) => (
              <article
                key={prod.id}
                className="bg-[#FFFFFF] border-2 border-[#D9C090] hover:border-[#BB1F34] rounded-3xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-48 bg-[#D9C090]/25 overflow-hidden">
                    <img
                      src={prod.imagen_url}
                      alt={prod.nombre}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#61340E]/90 text-[#FBD356] text-[11px] font-bold">
                      {prod.categoria}
                    </span>
                  </div>

                  <div className="p-5">
                    <h3 className="font-marca text-lg text-[#61340E] leading-snug">
                      {prod.nombre}
                    </h3>
                    <p className="text-xs text-[#875C38] mt-1.5 line-clamp-3 leading-relaxed">
                      {prod.descripcion}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-[#D9C090]/50 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-[#875C38]">Precio</span>
                  <span className="font-marca text-2xl text-[#BB1F34]">
                    ${(prod.precio_centavos / 100).toFixed(2)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* PILARES DE TRADICIÓN */}
      <section id="tradicion" className="bg-[#FFFFFF] border-y-2 border-[#D9C090] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-3xl bg-[#FAF6EE] border border-[#D9C090] space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-[#FBD356] text-[#61340E] flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
            <h3 className="font-marca text-xl text-[#61340E]">Paila de Bronce Artesanal</h3>
            <p className="text-sm text-[#875C38] leading-relaxed">
              Conservamos el batido tradicional sobre hielo y sal en grano que logra una textura
              cremosa inconfundible.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-[#FAF6EE] border border-[#D9C090] space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-[#7DCBE3]/50 text-[#61340E] flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="font-marca text-xl text-[#61340E]">Cosecha de Imbabura</h3>
            <p className="text-sm text-[#875C38] leading-relaxed">
              Seleccionamos mora de Castilla, taxo, guanábana y naranjilla fresca de productores
              locales de la provincia.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-[#FAF6EE] border border-[#D9C090] space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-[#BB1F34]/15 text-[#BB1F34] flex items-center justify-center">
              <Heart className="w-6 h-6" />
            </div>
            <h3 className="font-marca text-xl text-[#61340E]">Punto de Encuentro Familiar</h3>
            <p className="text-sm text-[#875C38] leading-relaxed">
              Un espacio acogedor en el corazón de Ibarra para disfrutar helados, desayunos y
              cafetería de sal.
            </p>
          </div>
        </div>
      </section>

      {/* UBICACIÓN Y FOOTER */}
      <footer id="visitanos" className="bg-[#61340E] text-[#FFFFFF] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img src="/rosinelda-logo.svg" alt="La Rosinelda" className="h-12 w-auto" />
              <div>
                <h3 className="font-marca text-xl text-[#FBD356]">Heladería La Rosinelda</h3>
                <p className="text-xs text-[#D9C090]">Tradición Heladera desde 1988</p>
              </div>
            </div>
            <p className="text-xs text-[#FFFFFF]/80 leading-relaxed">
              Helados artesanales de paila, copas especiales, barquillos y cafetería tradicional en
              Ibarra, Ecuador.
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <h4 className="font-marca text-base text-[#FBD356]">Visítanos en Ibarra</h4>
            <p className="flex items-center gap-2 text-[#FFFFFF]/90">
              <MapPin className="w-4 h-4 text-[#FBD356] shrink-0" />
              Centro Histórico de Ibarra, Imbabura – Ecuador
            </p>
            <p className="flex items-center gap-2 text-[#FFFFFF]/90">
              <Clock className="w-4 h-4 text-[#FBD356] shrink-0" />
              Lunes a Domingo: 09h00 – 20h30
            </p>
            <p className="flex items-center gap-2 text-[#FFFFFF]/90">
              <Phone className="w-4 h-4 text-[#FBD356] shrink-0" />
              Pedidos y eventos: (06) 295-0000
            </p>
          </div>

          <div className="space-y-3 text-xs md:text-right flex flex-col md:items-end justify-between">
            <div>
              <h4 className="font-marca text-base text-[#FBD356]">Sistema de Gestión</h4>
              <p className="text-[#FFFFFF]/80 mt-1">
                Acceso exclusivo para personal de caja y administración.
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FBD356] hover:bg-[#BB1F34] text-[#61340E] hover:text-[#FFFFFF] font-bold transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Ingresar al Sistema
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}