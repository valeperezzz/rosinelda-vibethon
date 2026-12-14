"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  IceCream,
  Sparkles,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
  Check,
  Ticket,
  Copy,
  Award,
  Leaf,
  Heart,
  Tag,
  Calendar,
  ExternalLink,
  LogIn,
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

interface TicketGenerado {
  id: number;
  codigo: string;
  cliente_nombre: string;
  base_nombre: string;
  sabores: string[];
  toppings: string[];
  descripcion_completa: string;
  total_centavos: number;
  creado_en: string;
}

const BASES_HELADO = [
  {
    id: "cono",
    nombre: "Cono Artesanal",
    detalle: "Galleta crujiente • 1 bolita",
    bolitas: 1,
    precioCentavos: 150,
  },
  {
    id: "vaso",
    nombre: "Vaso Clásico",
    detalle: "Ideal para combinar • 2 bolitas",
    bolitas: 2,
    precioCentavos: 250,
  },
  {
    id: "tulipan",
    nombre: "Tulipán Crujiente",
    detalle: "Canasta de barquillo • 2 bolitas",
    bolitas: 2,
    precioCentavos: 275,
  },
  {
    id: "copa",
    nombre: "Copa Especial Rosinelda",
    detalle: "Experiencia completa • 3 bolitas",
    bolitas: 3,
    precioCentavos: 350,
  },
];

const SABORES_PAILA = [
  { id: "mora", nombre: "Mora Silvestre", nota: "Intenso y refrescante", color: "#BB1F34" },
  { id: "taxo", nombre: "Taxo Andino", nota: "Aromático y cítrico", color: "#FBD356" },
  { id: "naranjilla", nombre: "Naranjilla Ibarreña", nota: "Clásico de la tierra", color: "#E88B28" },
  { id: "guanabana", nombre: "Guanábana Natural", nota: "Cremoso en paila", color: "#7DCBE3" },
  { id: "fresa", nombre: "Fresa Fresca", nota: "Dulce y natural", color: "#D94A64" },
  { id: "crema", nombre: "Crema Tradicional", nota: "Receta de 1988", color: "#D9C090" },
  { id: "chocolate", nombre: "Chocolate Artesanal", nota: "Cacao fino de aroma", color: "#61340E" },
  { id: "coco", nombre: "Coco Tierno", nota: "Suave y tropical", color: "#875C38" },
];

const TOPPINGS_EXTRAS = [
  { id: "chispas", nombre: "Chispas de Chocolate & Maní", precioCentavos: 50 },
  { id: "fruta", nombre: "Fruta Picada Fresca", precioCentavos: 60 },
  { id: "crema_batida", nombre: "Crema Batida Artesanal", precioCentavos: 50 },
  { id: "salsa_mora", nombre: "Salsa de Mora de Paila", precioCentavos: 45 },
  { id: "barquillo", nombre: "Doble Barquillo Crujiente", precioCentavos: 40 },
  { id: "leche_condensada", nombre: "Leche Condensada", precioCentavos: 45 },
];

const GOOGLE_MAPS_URL = "https://maps.app.goo.gl/kfYnfoKdhmZSg8jk8";

const REDES_SOCIALES = [
  {
    nombre: "Instagram",
    usuario: "@rosinelda_ec",
    href: "https://www.instagram.com/rosinelda_ec?bqrl=MW54aWJpMmhhYmJneA==",
  },
  {
    nombre: "Facebook",
    usuario: "La Rosinelda",
    href: "https://www.facebook.com/share/1SJPu6xpKu/",
  },
  {
    nombre: "TripAdvisor",
    usuario: "Rosinelda • Ibarra",
    href: "https://www.tripadvisor.es/Restaurant_Review-g312858-d10116301-Reviews-Rosinelda-Ibarra_Imbabura_Province.html",
  },
];

function verificarEstadoAbiertoEcuador(): { abierto: boolean; texto: string } {
  const ahoraEcuador = new Date(Date.now() - 5 * 60 * 60 * 1000);
  const hora = ahoraEcuador.getUTCHours();
  const abierto = hora >= 9 && hora < 19;
  return abierto
    ? { abierto: true, texto: "Abierto ahora • Cierra a las 19:00" }
    : { abierto: false, texto: "Cerrado ahora • Abre de 09:00 a 19:00" };
}

export default function SitioPublicoPage() {
  const [productos, setProductos] = useState<ProductoPublico[]>([]);
  const [promociones, setPromociones] = useState<PromocionPublica[]>([]);
  const [cargando, setCargando] = useState(true);

  const [estadoHorario, setEstadoHorario] = useState<{
    abierto: boolean;
    texto: string;
  } | null>(null);

  const [indicePromo, setIndicePromo] = useState(0);

  const [categoriaRevista, setCategoriaRevista] = useState("Todas");
  const [indicePliego, setIndicePliego] = useState(0);
  const [animandoGiro, setAnimandoGiro] = useState<"adelante" | "atras" | null>(null);
  const [imagenesFallidas, setImagenesFallidas] = useState<Record<number, boolean>>({});

  const [pasoConstructor, setPasoConstructor] = useState<1 | 2 | 3>(1);
  const [baseSeleccionadaId, setBaseSeleccionadaId] = useState("vaso");
  const [saboresElegidos, setSaboresElegidos] = useState<string[]>([
    "Mora Silvestre",
    "Naranjilla Ibarreña",
  ]);
  const [toppingsElegidos, setToppingsElegidos] = useState<string[]>([
    "Chispas de Chocolate & Maní",
  ]);
  const [nombreClienteHelado, setNombreClienteHelado] = useState("");
  const [generandoTicket, setGenerandoTicket] = useState(false);
  const [errorConstructor, setErrorConstructor] = useState("");
  const [ticketGenerado, setTicketGenerado] = useState<TicketGenerado | null>(null);
  const [codigoCopiado, setCodigoCopiado] = useState(false);

  useEffect(() => {
    setEstadoHorario(verificarEstadoAbiertoEcuador());

    const cargarContenido = async () => {
      try {
        const [prodRes, promoRes] = await Promise.all([
          fetch("/api/productos"),
          fetch("/api/promociones"),
        ]);

        if (prodRes.ok) {
          const prodData = await prodRes.json();
          const activos = (prodData.productos || []).filter(
            (p: ProductoPublico) => p.activo && !p.nombre.startsWith("Ticket ROS-")
          );
          setProductos(activos);
        }

        if (promoRes.ok) {
          const promoData = await promoRes.json();
          const activas = (promoData.promociones || []).filter(
            (pr: PromocionPublica) => pr.activa
          );
          setPromociones(activas);
        }
      } catch {
        // Mantiene estado inicial si falla la red
      } finally {
        setCargando(false);
      }
    };

    cargarContenido();
  }, []);

  const promoSeguraIdx =
    promociones.length > 0 ? Math.min(indicePromo, promociones.length - 1) : 0;
  const promoActual = promociones[promoSeguraIdx] || null;

  const categoriasRevista = useMemo(() => {
    const unicas = Array.from(new Set(productos.map((p) => p.categoria)));
    return ["Todas", ...unicas];
  }, [productos]);

  const productosRevista = useMemo(() => {
    if (categoriaRevista === "Todas") return productos;
    return productos.filter((p) => p.categoria === categoriaRevista);
  }, [productos, categoriaRevista]);

  const totalPliegos = Math.max(1, Math.ceil(productosRevista.length / 2));
  const pliegoActual = Math.min(indicePliego, totalPliegos - 1);
  const productoIzquierda = productosRevista[pliegoActual * 2] || null;
  const productoDerecha = productosRevista[pliegoActual * 2 + 1] || null;

  const cambiarPliego = (direccion: "adelante" | "atras") => {
    if (animandoGiro) return;
    if (direccion === "adelante" && pliegoActual >= totalPliegos - 1) return;
    if (direccion === "atras" && pliegoActual <= 0) return;

    setAnimandoGiro(direccion);
    setTimeout(() => {
      setIndicePliego((prev) =>
        direccion === "adelante"
          ? Math.min(totalPliegos - 1, prev + 1)
          : Math.max(0, prev - 1)
      );
      setAnimandoGiro(null);
    }, 260);
  };

  const baseActual =
    BASES_HELADO.find((b) => b.id === baseSeleccionadaId) || BASES_HELADO[1];

  const seleccionarBase = (nuevaBaseId: string) => {
    setBaseSeleccionadaId(nuevaBaseId);
    const nuevaBase = BASES_HELADO.find((b) => b.id === nuevaBaseId);
    if (nuevaBase && saboresElegidos.length > nuevaBase.bolitas) {
      setSaboresElegidos((prev) => prev.slice(0, nuevaBase.bolitas));
    }
    setErrorConstructor("");
  };

  const toggleSabor = (nombreSabor: string) => {
    setErrorConstructor("");
    setSaboresElegidos((prev) => {
      if (prev.includes(nombreSabor)) {
        return prev.filter((s) => s !== nombreSabor);
      }
      if (prev.length >= baseActual.bolitas) {
        return [...prev.slice(1), nombreSabor];
      }
      return [...prev, nombreSabor];
    });
  };

  const toggleTopping = (nombreTopping: string) => {
    setToppingsElegidos((prev) =>
      prev.includes(nombreTopping)
        ? prev.filter((t) => t !== nombreTopping)
        : [...prev, nombreTopping]
    );
  };

  const totalHeladoCentavos = useMemo(() => {
    const sumaToppings = toppingsElegidos.reduce((acc, nombreTop) => {
      const encontrado = TOPPINGS_EXTRAS.find((t) => t.nombre === nombreTop);
      return acc + (encontrado ? encontrado.precioCentavos : 0);
    }, 0);
    return baseActual.precioCentavos + sumaToppings;
  }, [baseActual, toppingsElegidos]);

  const avanzarPasoConstructor = () => {
    setErrorConstructor("");
    if (pasoConstructor === 1) {
      setPasoConstructor(2);
    } else if (pasoConstructor === 2) {
      if (saboresElegidos.length === 0) {
        setErrorConstructor("Elige al menos un sabor de paila antes de continuar.");
        return;
      }
      setPasoConstructor(3);
    }
  };

  const retrocederPasoConstructor = () => {
    setErrorConstructor("");
    if (pasoConstructor === 3) setPasoConstructor(2);
    else if (pasoConstructor === 2) setPasoConstructor(1);
  };

  const generarTicketParaCaja = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saboresElegidos.length === 0) {
      setErrorConstructor("Elige al menos un sabor de paila para tu helado.");
      return;
    }

    setGenerandoTicket(true);
    setErrorConstructor("");
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente_nombre: nombreClienteHelado.trim() || "Cliente Web",
          base_nombre: baseActual.nombre,
          sabores: saboresElegidos,
          toppings: toppingsElegidos,
          total_centavos: totalHeladoCentavos,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo generar el ticket.");
      }
      setTicketGenerado(data.ticket);
      setCodigoCopiado(false);
    } catch (err) {
      setErrorConstructor(
        err instanceof Error ? err.message : "Error generando ticket."
      );
    } finally {
      setGenerandoTicket(false);
    }
  };

  const copiarCodigoTicket = () => {
    if (!ticketGenerado) return;
    navigator.clipboard.writeText(ticketGenerado.codigo);
    setCodigoCopiado(true);
    setTimeout(() => setCodigoCopiado(false), 2500);
  };

  const renderPaginaProductoRevista = (
    prod: ProductoPublico | null,
    numeroPagina: number
  ) => {
    if (!prod) {
      return (
        <div className="bg-[#FAF6EE] rounded-2xl border border-[#D9C090]/70 p-6 sm:p-8 flex flex-col items-center justify-center text-center min-h-[470px] min-w-0 w-full">
          <img
            src="/rosinelda-logo.svg"
            alt="La Rosinelda"
            className="w-24 h-24 object-contain opacity-80 mb-4"
          />
          <p className="font-marca text-lg text-[#61340E]">
            Tradición Artesanal Ibarreña
          </p>
          <p className="text-xs text-[#875C38] max-w-xs mt-1">
            Todos nuestros helados se baten en paila de bronce con frutas frescas seleccionadas cada mañana.
          </p>
        </div>
      );
    }

    const tieneImagenValida = Boolean(prod.imagen_url) && !imagenesFallidas[prod.id];

    return (
      <article className="bg-[#FAF6EE] rounded-2xl border border-[#D9C090] overflow-hidden shadow-sm flex flex-col justify-between min-h-[470px] min-w-0 w-full">
        {/* Foto vertical arriba */}
        <div className="relative aspect-[3/4] w-full max-h-80 bg-gradient-to-br from-[#FBD356]/35 via-[#FAF6EE] to-[#7DCBE3]/30 overflow-hidden flex items-center justify-center">
          {tieneImagenValida ? (
            <img
              src={prod.imagen_url}
              alt={prod.nombre}
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
              onError={() =>
                setImagenesFallidas((prev) => ({ ...prev, [prod.id]: true }))
              }
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-6 text-center">
              <div className="w-16 h-16 rounded-full bg-[#FFFFFF] border-2 border-[#D9C090] flex items-center justify-center shadow-xs mb-2">
                <IceCream className="w-8 h-8 text-[#BB1F34]" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#875C38]">
                {prod.categoria}
              </span>
            </div>
          )}
        </div>

        {/* Precio y descripción debajo de la foto en la misma página */}
        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between bg-[#FAF6EE] min-w-0">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1.5 min-w-0">
              <span className="px-2.5 py-0.5 rounded-full bg-[#FBD356] text-[#61340E] text-[10px] font-bold uppercase tracking-wide truncate">
                {prod.categoria === "Copas" ? "Copas Especiales" : prod.categoria}
              </span>
              <span className="text-[11px] font-semibold text-[#875C38] shrink-0">
                Pág. {numeroPagina}
              </span>
            </div>

            <div className="flex items-start justify-between gap-2 sm:gap-3 min-w-0">
              <h3 className="font-marca text-lg sm:text-xl text-[#61340E] leading-snug min-w-0 break-words">
                {prod.nombre}
              </h3>
              <span className="px-2.5 sm:px-3 py-1 rounded-xl bg-[#BB1F34] text-[#FFFFFF] font-marca text-base sm:text-lg shrink-0 shadow-xs">
                ${(prod.precio_centavos / 100).toFixed(2)}
              </span>
            </div>

            <p className="text-xs text-[#875C38] leading-relaxed mt-2 break-words">
              {prod.descripcion ||
                "Preparación artesanal elaborada al momento con fruta 100 % natural y receta tradicional de La Rosinelda."}
            </p>
          </div>

          <div className="pt-3 mt-3 border-t border-[#D9C090]/60 flex items-center justify-between gap-2 text-[11px] text-[#875C38]">
            <span>100 % Natural • Ibarra</span>
            <span className="font-bold text-[#61340E] shrink-0">La Rosinelda</span>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col bg-[#FAF6EE] text-[#61340E]">
      {/* MENÚ SUPERIOR PROLIJO Y LLAMATIVO */}
      <header className="sticky top-0 z-40 w-full bg-[#FFFFFF]/95 backdrop-blur-md border-b-2 border-[#D9C090] shadow-xs">
        <div className="h-1 w-full bg-gradient-to-r from-[#BB1F34] via-[#FBD356] to-[#7DCBE3]" />
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-18 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FAF6EE] border border-[#D9C090] p-1 flex items-center justify-center shrink-0 shadow-2xs group-hover:border-[#BB1F34] transition-colors">
              <img
                src="/rosinelda-logo.svg"
                alt="Logo La Rosinelda"
                className="h-8 sm:h-9 w-auto object-contain"
              />
            </div>
            <div className="flex flex-col justify-center min-w-0">
              <span className="font-marca text-lg sm:text-xl text-[#61340E] leading-none truncate">
                La Rosinelda
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider sm:tracking-[0.14em] text-[#BB1F34] leading-none mt-1 truncate">
                Desde 1988 • Ibarra
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1.5 bg-[#FAF6EE] px-2 py-1.5 rounded-full border border-[#D9C090]/80">
            <a
              href="#menu-revista"
              className="px-3.5 py-1.5 rounded-full text-xs font-bold text-[#61340E] hover:bg-[#FBD356] transition-colors"
            >
              Menú Revista
            </a>
            <a
              href="#construye-helado"
              className="px-3.5 py-1.5 rounded-full text-xs font-bold text-[#61340E] hover:bg-[#FBD356] transition-colors"
            >
              Construye tu Helado
            </a>
            {promociones.length > 0 && (
              <a
                href="#promociones"
                className="px-3.5 py-1.5 rounded-full text-xs font-bold text-[#61340E] hover:bg-[#FBD356] transition-colors"
              >
                Promociones
              </a>
            )}
            <a
              href="#sobre-nosotros"
              className="px-3.5 py-1.5 rounded-full text-xs font-bold text-[#61340E] hover:bg-[#FBD356] transition-colors"
            >
              Sobre Nosotros
            </a>
            <a
              href="#como-llegar"
              className="px-3.5 py-1.5 rounded-full text-xs font-bold text-[#61340E] hover:bg-[#FBD356] transition-colors"
            >
              Cómo Llegar
            </a>
          </nav>

          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-full bg-[#61340E] hover:bg-[#BB1F34] text-xs font-bold text-[#FFFFFF] shrink-0 shadow-2xs transition-colors"
          >
            <LogIn className="w-3.5 h-3.5 text-[#FBD356]" />
            <span>Personal</span>
          </Link>
        </div>
      </header>

      {/* 1. VIDEO HORIZONTAL 100 % NÍTIDO Y SIN SONIDO + BLOQUE EDITORIAL DEBAJO */}
      <section className="w-full bg-[#FAF6EE]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
          <div className="relative w-full aspect-video max-h-[540px] rounded-3xl overflow-hidden border-2 border-[#D9C090] bg-[#61340E] shadow-lg">
            <video
              src="/videos/video-horizontal.mp4"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-4">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 sm:p-9 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-3 min-w-0">
              <span className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-[11px] sm:text-xs font-bold uppercase tracking-wide">
                <Sparkles className="w-3.5 h-3.5 text-[#BB1F34] shrink-0" />
                <span>Heladería • Frutería • Cafetería</span>
              </span>

              <h1 className="font-marca text-2xl sm:text-4xl md:text-5xl leading-tight text-[#61340E] break-words">
                El sabor auténtico de Ibarra desde 1988
              </h1>

              <p className="text-sm sm:text-base text-[#875C38] leading-relaxed">
                Helado de paila batido artesanalmente con frutas 100 % naturales,
                copas especiales, granizados ibarreños y café recién pasado para
                disfrutar en familia.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
              <a
                href="#menu-revista"
                className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3.5 rounded-2xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold text-sm shadow-sm transition-colors"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                Explorar Menú Revista
              </a>

              <a
                href="#construye-helado"
                className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3.5 rounded-2xl bg-[#FAF6EE] hover:bg-[#FBD356] border-2 border-[#D9C090] text-[#61340E] font-bold text-sm transition-colors"
              >
                <IceCream className="w-4 h-4 text-[#BB1F34] shrink-0" />
                Construye tu Propio Helado
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PROMOCIONES ACTIVAS (INTERACTIVO UNA POR UNA CON FLECHAS) */}
      {promociones.length > 0 && promoActual && (
        <section id="promociones" className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#BB1F34]/10 text-[#BB1F34] text-xs font-bold uppercase">
                <Tag className="w-3.5 h-3.5" /> Antojos de Temporada
              </span>
              <h2 className="font-marca text-2xl sm:text-3xl text-[#61340E] mt-1">
                Promociones Especiales
              </h2>
            </div>
            <span className="text-xs font-bold text-[#875C38]">
              Promoción {promoSeguraIdx + 1} de {promociones.length}
            </span>
          </div>

          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-4 sm:p-8 shadow-sm min-w-0">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 min-w-0">
              {/* Flecha izquierda solo en escritorio/tablet (sm+) */}
              <button
                type="button"
                onClick={() =>
                  setIndicePromo((prev) =>
                    prev <= 0 ? promociones.length - 1 : prev - 1
                  )
                }
                aria-label="Promoción anterior"
                className="hidden sm:flex w-11 h-11 rounded-2xl bg-[#FAF6EE] hover:bg-[#FBD356] border border-[#D9C090] items-center justify-center text-[#61340E] shrink-0 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="w-full flex-1 max-w-2xl mx-auto text-center space-y-3 py-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold max-w-full">
                  <Sparkles className="w-3.5 h-3.5 text-[#BB1F34] shrink-0" />
                  <span className="truncate">{promoActual.etiqueta}</span>
                </span>

                <h3 className="font-marca text-xl sm:text-3xl text-[#61340E] leading-snug break-words">
                  {promoActual.titulo}
                </h3>

                <p className="text-xs sm:text-sm text-[#875C38] leading-relaxed break-words">
                  {promoActual.descripcion}
                </p>

                {promoActual.vigencia && (
                  <div className="pt-1 flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold text-[#BB1F34]">
                    <Calendar className="w-4 h-4 shrink-0" />
                    <span className="break-words">{promoActual.vigencia}</span>
                  </div>
                )}
              </div>

              {/* Flecha derecha solo en escritorio/tablet (sm+) */}
              <button
                type="button"
                onClick={() =>
                  setIndicePromo((prev) =>
                    prev >= promociones.length - 1 ? 0 : prev + 1
                  )
                }
                aria-label="Siguiente promoción"
                className="hidden sm:flex w-11 h-11 rounded-2xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Controles inferiores: en móvil incluye flechas + puntos; en escritorio solo puntos */}
            {promociones.length > 1 && (
              <div className="flex items-center justify-between sm:justify-center gap-3 mt-5 pt-4 border-t border-[#D9C090]/60">
                <button
                  type="button"
                  onClick={() =>
                    setIndicePromo((prev) =>
                      prev <= 0 ? promociones.length - 1 : prev - 1
                    )
                  }
                  aria-label="Promoción anterior"
                  className="flex sm:hidden w-9 h-9 rounded-xl bg-[#FAF6EE] hover:bg-[#FBD356] border border-[#D9C090] items-center justify-center text-[#61340E] shrink-0 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center justify-center gap-2">
                  {promociones.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setIndicePromo(idx)}
                      aria-label={`Ver promoción ${idx + 1}`}
                      className={`h-2.5 rounded-full transition-all cursor-pointer ${
                        idx === promoSeguraIdx
                          ? "w-8 bg-[#BB1F34]"
                          : "w-2.5 bg-[#D9C090] hover:bg-[#875C38]"
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setIndicePromo((prev) =>
                      prev >= promociones.length - 1 ? 0 : prev + 1
                    )
                  }
                  aria-label="Siguiente promoción"
                  className="flex sm:hidden w-9 h-9 rounded-xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] items-center justify-center shrink-0 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 3. MENÚ TIPO REVISTA INTERACTIVO (ANIMACIÓN PAGE-FLIP) */}
      <section id="menu-revista" className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-16">
        <div className="text-center max-w-2xl mx-auto space-y-2 mb-8">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold uppercase">
            <BookOpen className="w-3.5 h-3.5 text-[#BB1F34]" /> Carta Interactiva
          </span>
          <h2 className="font-marca text-3xl sm:text-4xl text-[#61340E]">
            Nuestro Menú Revista
          </h2>
          <p className="text-sm text-[#875C38]">
            Pasa las páginas para descubrir nuestras especialidades artesanales con precios actualizados.
          </p>
        </div>

        {/* Pestañas de categoría */}
        <div className="flex flex-wrap justify-center gap-2 mb-6">
          {categoriasRevista.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategoriaRevista(cat);
                setIndicePliego(0);
              }}
              className={`px-3.5 sm:px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                categoriaRevista === cat
                  ? "bg-[#BB1F34] text-[#FFFFFF] shadow-xs"
                  : "bg-[#FFFFFF] border border-[#D9C090] text-[#61340E] hover:bg-[#FBD356]/60"
              }`}
            >
              {cat === "Copas" ? "Copas Especiales" : cat}
            </button>
          ))}
        </div>

        {/* Contenedor Libro / Revista */}
        <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-3.5 sm:p-7 shadow-md min-w-0">
          {cargando ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="h-[470px] rounded-2xl bg-[#FAF6EE] animate-pulse" />
              <div className="h-[470px] rounded-2xl bg-[#FAF6EE] animate-pulse hidden md:block" />
            </div>
          ) : productosRevista.length === 0 ? (
            <p className="text-center text-sm text-[#875C38] py-16">
              No hay productos disponibles en esta categoría por el momento.
            </p>
          ) : (
            <div className="relative min-w-0" style={{ perspective: "1800px" }}>
              <div
                className={`grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6 transition-all duration-300 ease-out origin-center min-w-0 ${
                  animandoGiro === "adelante"
                    ? "opacity-40 scale-[0.98] -rotate-y-6"
                    : animandoGiro === "atras"
                      ? "opacity-40 scale-[0.98] rotate-y-6"
                      : "opacity-100 scale-100"
                }`}
              >
                <div className="min-w-0">
                  {renderPaginaProductoRevista(productoIzquierda, pliegoActual * 2 + 1)}
                </div>

                <div className={productoDerecha ? "block min-w-0" : "hidden md:block min-w-0"}>
                  {renderPaginaProductoRevista(productoDerecha, pliegoActual * 2 + 2)}
                </div>
              </div>

              {/* Controles de navegación de página */}
              <div className="mt-6 pt-4 border-t border-[#D9C090]/70 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4">
                <button
                  type="button"
                  disabled={pliegoActual <= 0 || Boolean(animandoGiro)}
                  onClick={() => cambiarPliego("atras")}
                  className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 rounded-2xl bg-[#FAF6EE] hover:bg-[#FBD356] border border-[#D9C090] text-xs font-bold text-[#61340E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span>Página Anterior</span>
                </button>

                <div className="flex items-center justify-center gap-1.5 order-3 sm:order-none w-full sm:w-auto pt-1 sm:pt-0">
                  {Array.from({ length: totalPliegos }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setIndicePliego(idx)}
                      aria-label={`Ir al pliego ${idx + 1}`}
                      className={`h-2.5 rounded-full transition-all cursor-pointer ${
                        idx === pliegoActual
                          ? "w-7 bg-[#BB1F34]"
                          : "w-2.5 bg-[#D9C090] hover:bg-[#875C38]"
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  disabled={pliegoActual >= totalPliegos - 1 || Boolean(animandoGiro)}
                  onClick={() => cambiarPliego("adelante")}
                  className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 rounded-2xl bg-[#61340E] hover:bg-[#BB1F34] text-xs font-bold text-[#FFFFFF] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span>Siguiente Página</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 4. CONSTRUYE TU PROPIO HELADO (SECCIÓN POR SECCIÓN CON FLECHAS) */}
      <section id="construye-helado" className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-16">
        <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-4 sm:p-8 shadow-sm min-w-0">
          <div className="max-w-2xl mb-7">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#7DCBE3]/35 text-[#61340E] text-xs font-bold uppercase">
              <IceCream className="w-3.5 h-3.5 text-[#BB1F34]" /> Experiencia Interactiva
            </span>
            <h2 className="font-marca text-2xl sm:text-3xl text-[#61340E] mt-1">
              Construye tu Propio Helado
            </h2>
            <p className="text-sm text-[#875C38] mt-1">
              Avanza paso a paso para elegir tu envase, sabores batidos en paila y toppings. Al finalizar obtendrás un{" "}
              <strong className="text-[#61340E]">código de ticket</strong> para presentarlo en caja.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Columna Izquierda: Paso activo con flechas */}
            <div className="lg:col-span-7 bg-[#FAF6EE]/60 border border-[#D9C090] rounded-3xl p-4 sm:p-6 space-y-6 min-w-0">
              {/* Indicador de pasos */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {(
                  [
                    { num: 1, titulo: "1. Envase" },
                    { num: 2, titulo: "2. Sabores" },
                    { num: 3, titulo: "3. Toppings" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.num}
                    type="button"
                    onClick={() => {
                      if (st.num === 3 && saboresElegidos.length === 0) {
                        setErrorConstructor(
                          "Elige al menos un sabor de paila antes de pasar a toppings."
                        );
                        return;
                      }
                      setErrorConstructor("");
                      setPasoConstructor(st.num);
                    }}
                    className={`py-2 px-1.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold text-center border transition-colors cursor-pointer truncate ${
                      pasoConstructor === st.num
                        ? "bg-[#BB1F34] text-[#FFFFFF] border-[#BB1F34]"
                        : pasoConstructor > st.num
                          ? "bg-[#FBD356] text-[#61340E] border-[#FBD356]"
                          : "bg-[#FFFFFF] text-[#875C38] border-[#D9C090]"
                    }`}
                  >
                    {st.titulo}
                  </button>
                ))}
              </div>

              {/* PASO 1: BASE O ENVASE */}
              {pasoConstructor === 1 && (
                <div className="space-y-3">
                  <h3 className="font-marca text-lg sm:text-xl text-[#61340E]">
                    Paso 1: Elige tu Base o Envase
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {BASES_HELADO.map((base) => {
                      const seleccionada = base.id === baseSeleccionadaId;
                      return (
                        <button
                          key={base.id}
                          type="button"
                          onClick={() => seleccionarBase(base.id)}
                          className={`p-3.5 sm:p-4 rounded-2xl border-2 text-left transition-all cursor-pointer min-w-0 ${
                            seleccionada
                              ? "bg-[#FBD356]/35 border-[#BB1F34] shadow-2xs"
                              : "bg-[#FFFFFF] border-[#D9C090] hover:border-[#61340E]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <span className="font-bold text-sm text-[#61340E] min-w-0 break-words">
                              {base.nombre}
                            </span>
                            <span className="font-marca text-base text-[#BB1F34] shrink-0">
                              ${(base.precioCentavos / 100).toFixed(2)}
                            </span>
                          </div>
                          <p className="text-xs text-[#875C38] mt-1">{base.detalle}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PASO 2: SABORES DE PAILA */}
              {pasoConstructor === 2 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-marca text-lg sm:text-xl text-[#61340E]">
                      Paso 2: Elige tus Sabores de Paila
                    </h3>
                    <span className="px-3 py-1 rounded-full bg-[#FBD356] text-xs font-bold text-[#61340E] shrink-0">
                      {saboresElegidos.length} de {baseActual.bolitas}{" "}
                      {baseActual.bolitas === 1 ? "bolita" : "bolitas"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                    {SABORES_PAILA.map((sabor) => {
                      const elegido = saboresElegidos.includes(sabor.nombre);
                      return (
                        <button
                          key={sabor.id}
                          type="button"
                          onClick={() => toggleSabor(sabor.nombre)}
                          className={`p-2.5 sm:p-3 rounded-2xl border-2 text-left transition-all cursor-pointer min-w-0 ${
                            elegido
                              ? "bg-[#61340E] text-[#FFFFFF] border-[#61340E] shadow-xs"
                              : "bg-[#FFFFFF] text-[#61340E] border-[#D9C090] hover:border-[#BB1F34]"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span
                              className="w-4 h-4 rounded-full border border-[#FFFFFF]/60 shrink-0"
                              style={{ backgroundColor: sabor.color }}
                            />
                            {elegido && <Check className="w-4 h-4 text-[#FBD356] shrink-0" />}
                          </div>
                          <p className="font-bold text-xs leading-snug break-words">
                            {sabor.nombre}
                          </p>
                          <p
                            className={`text-[10px] mt-0.5 break-words ${
                              elegido ? "text-[#FAF6EE]/80" : "text-[#875C38]"
                            }`}
                          >
                            {sabor.nota}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PASO 3: TOPPINGS Y FRUTA */}
              {pasoConstructor === 3 && (
                <div className="space-y-3">
                  <h3 className="font-marca text-lg sm:text-xl text-[#61340E]">
                    Paso 3: Agrega Toppings y Fruta (Opcional)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {TOPPINGS_EXTRAS.map((top) => {
                      const elegido = toppingsElegidos.includes(top.nombre);
                      return (
                        <button
                          key={top.id}
                          type="button"
                          onClick={() => toggleTopping(top.nombre)}
                          className={`px-3.5 py-3 rounded-2xl border-2 flex items-center justify-between gap-2 text-xs font-bold transition-all cursor-pointer min-w-0 ${
                            elegido
                              ? "bg-[#7DCBE3]/35 border-[#61340E] text-[#61340E]"
                              : "bg-[#FFFFFF] border-[#D9C090] text-[#61340E] hover:border-[#BB1F34]"
                          }`}
                        >
                          <span className="text-left min-w-0 break-words">{top.nombre}</span>
                          <span className="text-[#BB1F34] shrink-0">
                            +${(top.precioCentavos / 100).toFixed(2)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Flechas de navegación entre pasos */}
              <div className="pt-4 border-t border-[#D9C090] flex items-center justify-between gap-2 sm:gap-3">
                <button
                  type="button"
                  disabled={pasoConstructor === 1}
                  onClick={retrocederPasoConstructor}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2.5 rounded-2xl bg-[#FFFFFF] hover:bg-[#FBD356] border border-[#D9C090] text-xs font-bold text-[#61340E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span>Anterior</span>
                </button>

                <span className="text-xs font-bold text-[#875C38]">
                  Paso {pasoConstructor} de 3
                </span>

                <button
                  type="button"
                  disabled={pasoConstructor === 3}
                  onClick={avanzarPasoConstructor}
                  className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2.5 rounded-2xl bg-[#61340E] hover:bg-[#BB1F34] text-xs font-bold text-[#FFFFFF] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>

            {/* Columna Derecha: Resumen y Ticket Digital */}
            <div className="lg:col-span-5 bg-[#FAF6EE] border-2 border-[#D9C090] rounded-3xl p-4 sm:p-6 space-y-5 min-w-0">
              <div className="flex items-center justify-between gap-2 border-b border-[#D9C090] pb-3">
                <h3 className="font-marca text-xl text-[#61340E]">Tu Creación</h3>
                <span className="font-marca text-2xl text-[#BB1F34] shrink-0">
                  ${(totalHeladoCentavos / 100).toFixed(2)}
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#875C38] shrink-0">Base seleccionada:</span>
                  <span className="font-bold text-[#61340E] text-right break-words">
                    {baseActual.nombre}
                  </span>
                </div>

                <div>
                  <span className="text-[#875C38] block mb-1">Sabores de paila:</span>
                  {saboresElegidos.length === 0 ? (
                    <span className="text-[#BB1F34] font-semibold">
                      Ningún sabor elegido aún
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {saboresElegidos.map((s) => (
                        <span
                          key={s}
                          className="px-2.5 py-1 rounded-full bg-[#FBD356] text-[#61340E] font-bold"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <span className="text-[#875C38] block mb-1">Toppings:</span>
                  {toppingsElegidos.length === 0 ? (
                    <span className="text-[#875C38] italic">Sin toppings adicionales</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {toppingsElegidos.map((t) => (
                        <span
                          key={t}
                          className="px-2.5 py-1 rounded-full bg-[#FFFFFF] border border-[#D9C090] text-[#61340E] font-semibold"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {errorConstructor && (
                <div className="p-3 rounded-xl bg-[#BB1F34]/10 border border-[#BB1F34] text-xs font-bold text-[#BB1F34]">
                  {errorConstructor}
                </div>
              )}

              <form onSubmit={generarTicketParaCaja} className="space-y-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#875C38] mb-1">
                    Tu nombre (para llamarte en caja - opcional)
                  </label>
                  <input
                    type="text"
                    value={nombreClienteHelado}
                    onChange={(e) => setNombreClienteHelado(e.target.value)}
                    placeholder="Ej. Camila"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#D9C090] text-xs text-[#61340E]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={generandoTicket}
                  className="w-full py-3.5 rounded-2xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Ticket className="w-4 h-4 shrink-0" />
                  {generandoTicket ? "Generando Ticket..." : "Generar Ticket para Caja"}
                </button>
              </form>

              {ticketGenerado && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFFFF] border-2 border-dashed border-[#BB1F34] space-y-3 shadow-xs min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase text-[#875C38]">
                      Ticket Listo para Caja
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#7DCBE3]/40 text-[#61340E] text-[10px] font-bold">
                      Pendiente de cobro
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-[#FAF6EE] px-3 sm:px-4 py-3 rounded-xl border border-[#D9C090] min-w-0">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase font-bold text-[#875C38] block">
                        Código de Pedido
                      </span>
                      <span className="font-marca text-xl sm:text-2xl text-[#BB1F34] tracking-wider break-all">
                        {ticketGenerado.codigo}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={copiarCodigoTicket}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FBD356] text-[#61340E] text-xs font-bold shrink-0 cursor-pointer"
                    >
                      {codigoCopiado ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copiar
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-xs text-[#61340E] leading-relaxed break-words">
                    Muestra este código <strong>{ticketGenerado.codigo}</strong> al cajero en{" "}
                    <strong>La Rosinelda</strong> para facturar tu helado por{" "}
                    <strong>${(ticketGenerado.total_centavos / 100).toFixed(2)}</strong> (+ IVA).
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. SOBRE NOSOTROS (BREVE HISTORIA) */}
      <section id="sobre-nosotros" className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-16">
        <div className="bg-[#61340E] text-[#FFFFFF] rounded-3xl p-5 sm:p-10 shadow-md grid grid-cols-1 lg:grid-cols-12 gap-8 items-center min-w-0">
          <div className="lg:col-span-7 space-y-4 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold uppercase">
              <Heart className="w-3.5 h-3.5 text-[#BB1F34]" /> Sobre Nosotros
            </span>

            <h2 className="font-marca text-2xl sm:text-4xl text-[#FFFFFF] break-words">
              Una tradición ibarreña que endulza generaciones
            </h2>

            <p className="text-sm text-[#FAF6EE]/90 leading-relaxed">
              Desde <strong>1988</strong>, en el corazón de <strong>Ibarra</strong>, La Rosinelda nació con una convicción sencilla: honrar el auténtico helado de paila elaborado artesanalmente con frutas 100 % naturales, escogidas meticulosamente cada mañana.
            </p>

            <p className="text-sm text-[#FAF6EE]/90 leading-relaxed">
              Lo que comenzó como un rincón familiar se convirtió en un clásico punto de encuentro de la Ciudad Blanca, donde cada copa especial, granizado de naranjilla y taza de café conserva el sabor genuino de nuestra tierra.
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 gap-3.5 min-w-0">
            <div className="p-4 rounded-2xl bg-[#FFFFFF]/10 border border-[#D9C090]/30 flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#FBD356] text-[#61340E] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-marca text-base text-[#FBD356]">
                  Desde 1988 en Ibarra
                </h3>
                <p className="text-xs text-[#FAF6EE]/85 mt-0.5">
                  Más de tres décadas acompañando tardes en familia y amigos.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFFFF]/10 border border-[#D9C090]/30 flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#7DCBE3] text-[#61340E] flex items-center justify-center shrink-0">
                <Leaf className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-marca text-base text-[#7DCBE3]">
                  100 % Fruta Natural
                </h3>
                <p className="text-xs text-[#FAF6EE]/85 mt-0.5">
                  Mora, taxo, naranjilla y guanábana frescos, sin saborizantes artificiales.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFFFF]/10 border border-[#D9C090]/30 flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#BB1F34] text-[#FFFFFF] flex items-center justify-center shrink-0">
                <IceCream className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-marca text-base text-[#FFFFFF]">
                  Receta Artesanal de Paila
                </h3>
                <p className="text-xs text-[#FAF6EE]/85 mt-0.5">
                  Textura cremosa lograda con paciencia y tradición imbabureña.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. PIE DE PÁGINA (HORARIO 09:00-19:00, GOOGLE MAPS Y REDES SOCIALES) */}
      <footer
        id="como-llegar"
        className="mt-auto w-full bg-[#FFFFFF] border-t-2 border-[#D9C090] text-[#61340E]"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Columna 1: Marca */}
          <div className="space-y-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/rosinelda-logo.svg"
                alt="La Rosinelda"
                className="h-11 w-auto object-contain shrink-0"
              />
              <div className="min-w-0">
                <span className="font-marca text-xl text-[#61340E] block leading-none">
                  La Rosinelda
                </span>
                <span className="text-xs text-[#875C38] block mt-1">
                  Heladería • Frutería • Cafetería
                </span>
              </div>
            </div>
            <p className="text-xs text-[#875C38] leading-relaxed">
              El sabor auténtico de Ibarra desde 1988. Visítanos y disfruta nuestros helados de paila, copas especiales y cafetería artesanal.
            </p>
          </div>

          {/* Columna 2: Horario y Cómo Llegar */}
          <div className="space-y-3 min-w-0">
            <h3 className="font-marca text-lg text-[#61340E] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#BB1F34] shrink-0" />
              Horario y Ubicación
            </h3>

            <p className="text-xs text-[#61340E] font-semibold">
              Lunes a domingo: 09:00 – 19:00
            </p>

            {estadoHorario && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold max-w-full ${
                  estadoHorario.abierto
                    ? "bg-[#7DCBE3]/35 text-[#61340E]"
                    : "bg-[#BB1F34]/10 text-[#BB1F34]"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    estadoHorario.abierto ? "bg-[#61340E]" : "bg-[#BB1F34]"
                  }`}
                />
                <span className="truncate">{estadoHorario.texto}</span>
              </span>
            )}

            <div className="pt-1">
              <a
                href={GOOGLE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] text-xs font-bold transition-colors shadow-xs"
              >
                <MapPin className="w-4 h-4 shrink-0" />
                <span>Cómo llegar en Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>

          {/* Columna 3: Redes Sociales */}
          <div className="space-y-3 min-w-0">
            <h3 className="font-marca text-lg text-[#61340E]">Síguenos en Redes</h3>
            <p className="text-xs text-[#875C38]">
              Conoce nuestros sabores del día y comparte tu experiencia en Ibarra.
            </p>

            <div className="flex flex-col gap-2">
              {REDES_SOCIALES.map((red) => (
                <a
                  key={red.nombre}
                  href={red.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] hover:bg-[#FBD356]/60 border border-[#D9C090] flex items-center justify-between gap-2 text-xs font-bold text-[#61340E] transition-colors min-w-0"
                >
                  <span className="shrink-0">{red.nombre}</span>
                  <span className="text-[#875C38] font-normal flex items-center gap-1 min-w-0">
                    <span className="truncate">{red.usuario}</span>
                    <ExternalLink className="w-3 h-3 text-[#BB1F34] shrink-0" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-[#D9C090]/60 py-4 px-4 text-center text-[11px] text-[#875C38]">
          © 2026 Heladería y Cafetería La Rosinelda • Ibarra, Ecuador. Todos los derechos reservados.
        </div>
      </footer>
    </div>
  );
}