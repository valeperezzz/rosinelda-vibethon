"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  CreditCard,
  Banknote,
  ArrowRightLeft,
  CheckCircle2,
  Printer,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  IceCream,
  Percent,
  UserCheck,
  Ticket,
  X,
} from "lucide-react";

interface ProductoPOS {
  id: number;
  nombre: string;
  descripcion: string;
  categoria: string;
  precio_centavos: number;
  imagen_url: string;
  activo: boolean;
  disponible: number | null;
}

interface ItemCarrito {
  producto: ProductoPOS;
  cantidad: number;
}

interface TicketWebItem {
  id: number;
  codigo: string;
  cliente_nombre: string;
  base_nombre: string;
  sabores: string[];
  toppings: string[];
  descripcion_completa: string;
  total_centavos: number;
  estado: string;
  creado_en: string;
}

interface FacturaEmitida {
  numero_secuencial: string;
  venta_id: number;
  cliente_nombre: string;
  cliente_identificacion: string;
  subtotal_centavos: number;
  descuento_porcentaje: number;
  descuento_centavos: number;
  iva_porcentaje: number;
  iva_centavos: number;
  total_centavos: number;
  metodo_pago: string;
  monto_recibido_centavos: number;
  vuelto_centavos: number;
  referencia: string;
  items: {
    producto_id: number;
    producto_nombre: string;
    cantidad: number;
    precio_unitario_centavos: number;
    subtotal_centavos: number;
  }[];
  detalles?: {
    producto_id?: number;
    producto_nombre: string;
    cantidad: number;
    precio_unitario_centavos?: number;
    subtotal_centavos: number;
  }[];
  cajero: string;
  fecha: string;
}

const PRODUCTOS_POR_PAGINA = 9;
const TARJETA_APROBADA_PRUEBA = "4532015112830366";
const TARJETA_RECHAZADA_PRUEBA = "4532015112830000";

export default function PuntoDeVentaPage() {
  const router = useRouter();
  const [productos, setProductos] = useState<ProductoPOS[]>([]);
  const [ivaPorcentaje, setIvaPorcentaje] = useState(15);
  const [cargando, setCargando] = useState(true);

  const [busqueda, setBusqueda] = useState("");
  const [categoriaActiva, setCategoriaActiva] = useState("Todas");
  const [pagina, setPagina] = useState(1);

  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [descuentoPorcentaje, setDescuentoPorcentaje] = useState("0");

  // Modal de Tickets Web
  const [modalTicketsAbierto, setModalTicketsAbierto] = useState(false);
  const [ticketsPendientes, setTicketsPendientes] = useState<TicketWebItem[]>([]);
  const [cargandoTickets, setCargandoTickets] = useState(false);
  const [busquedaTicket, setBusquedaTicket] = useState("");
  const [ticketsCargadosIds, setTicketsCargadosIds] = useState<number[]>([]);

  // Datos de facturación
  const [tipoCliente, setTipoCliente] = useState<"consumidor_final" | "datos">("consumidor_final");
  const [tipoIdentificacion, setTipoIdentificacion] = useState<"cedula" | "ruc">("cedula");
  const [clienteIdentificacion, setClienteIdentificacion] = useState("");
  const [clienteNombre, setClienteNombre] = useState("");

  // Método de pago
  const [metodoPago, setMetodoPago] = useState<"efectivo" | "tarjeta" | "transferencia">("efectivo");
  const [montoRecibidoDolares, setMontoRecibidoDolares] = useState("");
  const [numeroTarjeta, setNumeroTarjeta] = useState(TARJETA_APROBADA_PRUEBA);
  const [referenciaTransferencia, setReferenciaTransferencia] = useState("");

  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const [facturaEmitida, setFacturaEmitida] = useState<FacturaEmitida | null>(null);

  const cargarCatalogo = async () => {
    setCargando(true);
    try {
      const [meRes, prodRes, cfgRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/productos"),
        fetch("/api/dashboard"),
      ]);

      const meData = await meRes.json();
      if (!meData.usuario) {
        router.push("/login");
        return;
      }

      const prodData = await prodRes.json();
      const activos: ProductoPOS[] = (prodData.productos || [])
        .filter((p: ProductoPOS) => p.activo && !p.nombre.startsWith("Ticket ROS-"))
        .map((p: ProductoPOS) => ({
          ...p,
          disponible: typeof p.disponible === "number" ? p.disponible : null,
        }));
      setProductos(activos);

      if (cfgRes.ok) {
        const cfgData = await cfgRes.json();
        if (typeof cfgData.iva_porcentaje === "number") {
          setIvaPorcentaje(cfgData.iva_porcentaje);
        }
      }
    } catch {
      setError("No se pudo cargar el catálogo de productos.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarCatalogo();
  }, []);

  const abrirModalTickets = async () => {
    setModalTicketsAbierto(true);
    setBusquedaTicket("");
    setCargandoTickets(true);
    try {
      const res = await fetch("/api/tickets?estado=pendiente");
      const data = await res.json();
      if (res.ok) {
        setTicketsPendientes(data.tickets || []);
      }
    } catch {
      setError("No se pudieron cargar los tickets web.");
    } finally {
      setCargandoTickets(false);
    }
  };

  const cargarTicketEnOrden = async (ticket: TicketWebItem) => {
    setError("");
    try {
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ticket.id, accion: "cargar_pos" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo cargar el ticket.");
      }

      const prodTicket: ProductoPOS = data.producto_pos;
      setCarrito((prev) => {
        const yaExiste = prev.some((i) => i.producto.id === prodTicket.id);
        if (yaExiste) return prev;
        return [...prev, { producto: prodTicket, cantidad: 1 }];
      });

      setTicketsCargadosIds((prev) =>
        prev.includes(ticket.id) ? prev : [...prev, ticket.id]
      );
      setModalTicketsAbierto(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando ticket en caja.");
    }
  };

  const ticketsFiltrados = useMemo(() => {
    const q = busquedaTicket.trim().toLowerCase();
    if (!q) return ticketsPendientes;
    return ticketsPendientes.filter(
      (t) =>
        t.codigo.toLowerCase().includes(q) ||
        t.cliente_nombre.toLowerCase().includes(q) ||
        t.descripcion_completa.toLowerCase().includes(q)
    );
  }, [ticketsPendientes, busquedaTicket]);

  const categorias = useMemo(() => {
    const unicas = Array.from(new Set(productos.map((p) => p.categoria))).sort();
    return ["Todas", ...unicas];
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return productos.filter((p) => {
      const okCat = categoriaActiva === "Todas" || p.categoria === categoriaActiva;
      const okBusq =
        !q ||
        p.nombre.toLowerCase().includes(q) ||
        p.descripcion.toLowerCase().includes(q);
      return okCat && okBusq;
    });
  }, [productos, categoriaActiva, busqueda]);

  const totalPaginas = Math.max(1, Math.ceil(productosFiltrados.length / PRODUCTOS_POR_PAGINA));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const productosPagina = productosFiltrados.slice(
    (paginaSegura - 1) * PRODUCTOS_POR_PAGINA,
    paginaSegura * PRODUCTOS_POR_PAGINA
  );

  useEffect(() => {
    setPagina(1);
  }, [categoriaActiva, busqueda]);

  const agregarAlCarrito = (prod: ProductoPOS) => {
    setError("");
    if (prod.disponible !== null && prod.disponible <= 0) {
      setError(`Sin stock disponible para "${prod.nombre}".`);
      return;
    }

    setCarrito((prev) => {
      const existente = prev.find((i) => i.producto.id === prod.id);
      if (existente) {
        if (prod.disponible !== null && existente.cantidad + 1 > prod.disponible) {
          setError(`Solo hay ${prod.disponible} unidades disponibles de "${prod.nombre}".`);
          return prev;
        }
        return prev.map((i) =>
          i.producto.id === prod.id ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      return [...prev, { producto: prod, cantidad: 1 }];
    });
  };

  const cambiarCantidad = (productoId: number, delta: number) => {
    setError("");
    setCarrito((prev) =>
      prev
        .map((item) => {
          if (item.producto.id !== productoId) return item;
          const nueva = item.cantidad + delta;
          if (nueva <= 0) return null;
          if (item.producto.disponible !== null && nueva > item.producto.disponible) {
            setError(
              `Máximo ${item.producto.disponible} unidades disponibles de "${item.producto.nombre}".`
            );
            return item;
          }
          return { ...item, cantidad: nueva };
        })
        .filter((x): x is ItemCarrito => x !== null)
    );
  };

  const subtotalCentavos = carrito.reduce(
    (acc, item) => acc + item.producto.precio_centavos * item.cantidad,
    0
  );
  const descPctNum = Math.min(100, Math.max(0, parseFloat(descuentoPorcentaje) || 0));
  const descuentoCentavos = Math.round(subtotalCentavos * (descPctNum / 100));
  const baseImponibleCentavos = Math.max(0, subtotalCentavos - descuentoCentavos);
  const ivaCentavos = Math.round(baseImponibleCentavos * (ivaPorcentaje / 100));
  const totalCentavos = baseImponibleCentavos + ivaCentavos;

  const recibidoCentavos = Math.round((parseFloat(montoRecibidoDolares) || 0) * 100);
  const vueltoCentavos =
    metodoPago === "efectivo" && recibidoCentavos >= totalCentavos
      ? recibidoCentavos - totalCentavos
      : 0;

  const procesarVenta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (carrito.length === 0) {
      setError("Agrega al menos un producto al pedido.");
      return;
    }

    if (tipoCliente === "datos") {
      const digitosEsperados = tipoIdentificacion === "ruc" ? 13 : 10;
      if (clienteIdentificacion.length !== digitosEsperados) {
        setError(
          `El ${tipoIdentificacion === "ruc" ? "RUC" : "número de cédula"} debe tener exactamente ${digitosEsperados} dígitos.`
        );
        return;
      }
    }

    setProcesando(true);
    setError("");
    try {
      const res = await fetch("/api/ventas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: carrito.map((i) => ({
            producto_id: i.producto.id,
            cantidad: i.cantidad,
          })),
          descuento_porcentaje: descPctNum,
          metodo_pago: metodoPago,
          monto_recibido_centavos:
            metodoPago === "efectivo" ? recibidoCentavos : totalCentavos,
          numero_tarjeta: numeroTarjeta,
          referencia_transferencia: referenciaTransferencia,
          tipo_cliente: tipoCliente,
          tipo_identificacion: tipoIdentificacion,
          cliente_identificacion: clienteIdentificacion,
          cliente_nombre: clienteNombre,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo completar el cobro.");
      }

      // Marcar como facturados los tickets web incluidos en esta orden
      if (ticketsCargadosIds.length > 0) {
        await Promise.all(
          ticketsCargadosIds.map((tId) =>
            fetch("/api/tickets", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: tId, accion: "marcar_facturado" }),
            })
          )
        );
      }

      setFacturaEmitida(data.factura);
      setCarrito([]);
      setTicketsCargadosIds([]);
      setDescuentoPorcentaje("0");
      setMontoRecibidoDolares("");
      setNumeroTarjeta(TARJETA_APROBADA_PRUEBA);
      setReferenciaTransferencia("");
      setTipoCliente("consumidor_final");
      setClienteIdentificacion("");
      setClienteNombre("");
      await cargarCatalogo();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al emitir factura.");
    } finally {
      setProcesando(false);
    }
  };

  const imprimirFacturaDirecta = () => {
    window.print();
  };

  return (
    <>
      {/* VISTA INTERACTIVA DE CAJA (oculta al imprimir) */}
      <div className="max-w-7xl mx-auto print:hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* COLUMNA IZQUIERDA: CATÁLOGO DE PRODUCTOS */}
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="font-marca text-2xl text-[#61340E]">Punto de Venta</h1>
                  <p className="text-xs text-[#875C38]">
                    Selecciona productos • Máximo 9 por vista • Disponibilidad verificada en vivo
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-[#875C38] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar sabor o producto..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-xs text-[#61340E] placeholder:text-[#875C38]/70 focus:outline-none focus:border-[#BB1F34]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {categorias.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoriaActiva(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      categoriaActiva === cat
                        ? "bg-[#BB1F34] text-[#FFFFFF]"
                        : "bg-[#FAF6EE] text-[#61340E] hover:bg-[#FBD356]/60"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {cargando ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="h-52 rounded-3xl bg-[#FFFFFF] border border-[#D9C090] animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {productosPagina.map((prod) => {
                    const agotado = prod.disponible !== null && prod.disponible <= 0;
                    return (
                      <div
                        key={prod.id}
                        className={`bg-[#FFFFFF] border-2 rounded-3xl p-3.5 shadow-xs flex flex-col justify-between transition-all ${
                          agotado
                            ? "border-[#D9C090]/60 opacity-65"
                            : "border-[#D9C090] hover:border-[#BB1F34]"
                        }`}
                      >
                        <div>
                          <div className="relative h-32 w-full rounded-2xl overflow-hidden bg-[#FAF6EE] flex items-center justify-center">
                            {prod.imagen_url ? (
                              <img
                                src={prod.imagen_url}
                                alt={prod.nombre}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <IceCream className="w-10 h-10 text-[#D9C090]" />
                            )}

                            <span
                              className={`absolute top-2 right-2 z-10 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-sm ${
                                agotado
                                  ? "bg-[#BB1F34] text-[#FFFFFF]"
                                  : "bg-[#61340E]/90 text-[#FFFFFF]"
                              }`}
                            >
                              Disp: {prod.disponible !== null ? prod.disponible : "∞"}
                            </span>
                          </div>

                          <h3 className="font-bold text-sm text-[#61340E] mt-3 leading-snug">
                            {prod.nombre}
                          </h3>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-[#D9C090]/50 flex items-center justify-between">
                          <span className="font-marca text-base text-[#BB1F34]">
                            ${(prod.precio_centavos / 100).toFixed(2)}
                          </span>

                          <button
                            type="button"
                            disabled={agotado}
                            onClick={() => agregarAlCarrito(prod)}
                            className="w-8 h-8 rounded-xl bg-[#FBD356] hover:bg-[#BB1F34] text-[#61340E] hover:text-[#FFFFFF] flex items-center justify-center font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={agotado ? "Sin stock" : "Agregar al pedido"}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {totalPaginas > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={paginaSegura <= 1}
                      onClick={() => setPagina((p) => Math.max(1, p - 1))}
                      className="p-2 rounded-xl bg-[#FFFFFF] border border-[#D9C090] text-[#61340E] disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-[#61340E]">
                      Vista {paginaSegura} de {totalPaginas}
                    </span>
                    <button
                      type="button"
                      disabled={paginaSegura >= totalPaginas}
                      onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                      className="p-2 rounded-xl bg-[#FFFFFF] border border-[#D9C090] text-[#61340E] disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* COLUMNA DERECHA: RESUMEN DE CAJA Y COBRO */}
          <div className="lg:col-span-4 bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#D9C090] pb-3">
              <h2 className="font-marca text-lg text-[#61340E] flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#BB1F34]" />
                Orden Actual
              </h2>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={abrirModalTickets}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FBD356] hover:bg-[#FBD356]/80 text-[#61340E] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Ticket className="w-3.5 h-3.5 text-[#BB1F34]" />
                  Cargar Ticket
                </button>

                {carrito.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCarrito([]);
                      setTicketsCargadosIds([]);
                    }}
                    className="text-xs font-bold text-[#BB1F34] hover:underline cursor-pointer"
                  >
                    Vaciar
                  </button>
                )}
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#BB1F34]/10 border border-[#BB1F34] text-xs font-bold text-[#BB1F34] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {carrito.length === 0 ? (
              <p className="text-xs text-[#875C38] text-center py-6">
                Selecciona productos del menú o carga un ticket web para iniciar una venta.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {carrito.map((item) => (
                  <div
                    key={item.producto.id}
                    className="p-2.5 rounded-2xl bg-[#FAF6EE] border border-[#D9C090] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#61340E] leading-snug">
                        {item.producto.nombre}
                      </p>
                      <p className="text-[#875C38]">
                        ${((item.producto.precio_centavos * item.cantidad) / 100).toFixed(2)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(item.producto.id, -1)}
                        className="w-6 h-6 rounded-lg bg-[#FFFFFF] border border-[#D9C090] flex items-center justify-center text-[#61340E] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-bold text-[#61340E] w-5 text-center">
                        {item.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(item.producto.id, 1)}
                        className="w-6 h-6 rounded-lg bg-[#FFFFFF] border border-[#D9C090] flex items-center justify-center text-[#61340E] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(item.producto.id, -item.cantidad)}
                        className="p-1 text-[#BB1F34] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={procesarVenta} className="space-y-3.5 pt-2 border-t border-[#D9C090]">
              {/* Descuento en porcentaje */}
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#61340E] flex items-center gap-1">
                  <Percent className="w-3.5 h-3.5 text-[#BB1F34]" /> Descuento (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={descuentoPorcentaje}
                  onChange={(e) => setDescuentoPorcentaje(e.target.value)}
                  className="w-20 px-2.5 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-xs font-bold text-right text-[#61340E]"
                />
              </div>

              {/* Resumen de valores */}
              <div className="p-3 rounded-2xl bg-[#FAF6EE] space-y-1 text-xs text-[#61340E]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>${(subtotalCentavos / 100).toFixed(2)}</span>
                </div>
                {descuentoCentavos > 0 && (
                  <div className="flex justify-between text-[#BB1F34] font-semibold">
                    <span>Descuento ({descPctNum}%):</span>
                    <span>-${(descuentoCentavos / 100).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>IVA ({ivaPorcentaje}%):</span>
                  <span>${(ivaCentavos / 100).toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-marca text-base text-[#BB1F34] pt-1 border-t border-[#D9C090]">
                  <span>Total a Pagar:</span>
                  <span>${(totalCentavos / 100).toFixed(2)}</span>
                </div>
              </div>

              {/* Datos de Facturación */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-[#61340E] flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5 text-[#BB1F34]" /> Datos de Factura
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipoCliente("consumidor_final")}
                    className={`py-1.5 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      tipoCliente === "consumidor_final"
                        ? "bg-[#61340E] text-[#FFFFFF] border-[#61340E]"
                        : "bg-[#FAF6EE] text-[#61340E] border-[#D9C090]"
                    }`}
                  >
                    Consumidor Final
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoCliente("datos")}
                    className={`py-1.5 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      tipoCliente === "datos"
                        ? "bg-[#61340E] text-[#FFFFFF] border-[#61340E]"
                        : "bg-[#FAF6EE] text-[#61340E] border-[#D9C090]"
                    }`}
                  >
                    Con Datos (RUC/CI)
                  </button>
                </div>

                {tipoCliente === "datos" && (
                  <div className="space-y-2 pt-1">
                    <div className="flex gap-2">
                      <select
                        value={tipoIdentificacion}
                        onChange={(e) => {
                          const nuevoTipo = e.target.value as "cedula" | "ruc";
                          setTipoIdentificacion(nuevoTipo);
                          if (nuevoTipo === "cedula" && clienteIdentificacion.length > 10) {
                            setClienteIdentificacion(clienteIdentificacion.slice(0, 10));
                          }
                        }}
                        className="px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-xs font-bold text-[#61340E]"
                      >
                        <option value="cedula">Cédula</option>
                        <option value="ruc">RUC</option>
                      </select>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={tipoIdentificacion === "ruc" ? 13 : 10}
                        required
                        value={clienteIdentificacion}
                        onChange={(e) =>
                          setClienteIdentificacion(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder={
                          tipoIdentificacion === "ruc"
                            ? "13 dígitos (ej. 1090123456001)"
                            : "10 dígitos (ej. 1002345678)"
                        }
                        className="flex-1 px-3 py-2 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-xs text-[#61340E]"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={clienteNombre}
                      onChange={(e) => setClienteNombre(e.target.value)}
                      placeholder="Nombre completo o Razón Social"
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-xs text-[#61340E]"
                    />
                  </div>
                )}
              </div>

              {/* Método de Pago */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-[#61340E]">Método de Pago</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "efectivo", label: "Efectivo", icon: Banknote },
                      { id: "tarjeta", label: "Tarjeta", icon: CreditCard },
                      { id: "transferencia", label: "Transf.", icon: ArrowRightLeft },
                    ] as const
                  ).map((m) => {
                    const Icono = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setMetodoPago(m.id);
                          if (m.id === "tarjeta" && !numeroTarjeta) {
                            setNumeroTarjeta(TARJETA_APROBADA_PRUEBA);
                          }
                        }}
                        className={`py-2 px-2 rounded-xl text-xs font-bold flex flex-col items-center gap-1 border cursor-pointer ${
                          metodoPago === m.id
                            ? "bg-[#BB1F34] text-[#FFFFFF] border-[#BB1F34]"
                            : "bg-[#FAF6EE] text-[#61340E] border-[#D9C090]"
                        }`}
                      >
                        <Icono className="w-3.5 h-3.5" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {metodoPago === "efectivo" && (
                  <div className="space-y-1 pt-1">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={montoRecibidoDolares}
                      onChange={(e) => setMontoRecibidoDolares(e.target.value)}
                      placeholder="Monto recibido ($)"
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-xs text-[#61340E]"
                    />
                    {recibidoCentavos >= totalCentavos && totalCentavos > 0 && (
                      <p className="text-xs font-bold text-[#61340E]">
                        Vuelto: ${(vueltoCentavos / 100).toFixed(2)}
                      </p>
                    )}
                  </div>
                )}

                {metodoPago === "tarjeta" && (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setNumeroTarjeta(TARJETA_APROBADA_PRUEBA)}
                        className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                          numeroTarjeta === TARJETA_APROBADA_PRUEBA
                            ? "bg-[#7DCBE3]/40 text-[#61340E] border-[#61340E]"
                            : "bg-[#FAF6EE] text-[#61340E] border-[#D9C090]"
                        }`}
                      >
                        Tarjeta Aprobada
                      </button>
                      <button
                        type="button"
                        onClick={() => setNumeroTarjeta(TARJETA_RECHAZADA_PRUEBA)}
                        className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                          numeroTarjeta === TARJETA_RECHAZADA_PRUEBA
                            ? "bg-[#BB1F34]/15 text-[#BB1F34] border-[#BB1F34]"
                            : "bg-[#FAF6EE] text-[#BB1F34] border-[#D9C090]"
                        }`}
                      >
                        Tarjeta Rechazada
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={numeroTarjeta}
                      onChange={(e) => setNumeroTarjeta(e.target.value)}
                      placeholder="Número de tarjeta (13 a 19 dígitos)"
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-xs text-[#61340E]"
                    />
                  </div>
                )}

                {metodoPago === "transferencia" && (
                  <input
                    type="text"
                    required
                    value={referenciaTransferencia}
                    onChange={(e) => setReferenciaTransferencia(e.target.value)}
                    placeholder="Comprobante (ej. 984512 o TRF-984512)"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-xs text-[#61340E]"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={procesando || carrito.length === 0}
                className="w-full py-3.5 rounded-2xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {procesando ? "Procesando Cobro..." : "Emitir Factura"}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* MODAL CARGAR TICKET WEB (ORDENADOS DE MÁS RECIENTE A MENOS RECIENTE) */}
      {modalTicketsAbierto && (
        <div className="fixed inset-0 z-50 bg-[#61340E]/45 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#D9C090] pb-3">
              <div>
                <h2 className="font-marca text-xl text-[#61340E] flex items-center gap-2">
                  <Ticket className="w-5 h-5 text-[#BB1F34]" />
                  Tickets de Helados Personalizados
                </h2>
                <p className="text-xs text-[#875C38]">
                  Ordenados del más reciente al menos reciente
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalTicketsAbierto(false)}
                className="p-1.5 rounded-xl hover:bg-[#FAF6EE] text-[#61340E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#875C38] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busquedaTicket}
                onChange={(e) => setBusquedaTicket(e.target.value)}
                placeholder="Buscar por código (ej. ROS-101) o nombre del cliente..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-xs text-[#61340E]"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {cargandoTickets ? (
                <p className="text-xs text-[#875C38] text-center py-8">
                  Cargando tickets generados...
                </p>
              ) : ticketsFiltrados.length === 0 ? (
                <p className="text-xs text-[#875C38] text-center py-8">
                  No hay tickets pendientes con ese criterio.
                </p>
              ) : (
                ticketsFiltrados.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#D9C090] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#BB1F34] text-[#FFFFFF] font-mono text-xs font-bold">
                          {t.codigo}
                        </span>
                        <span className="text-xs font-bold text-[#61340E] truncate">
                          {t.cliente_nombre}
                        </span>
                        <span className="text-[10px] text-[#875C38] ml-auto">
                          {t.creado_en}
                        </span>
                      </div>

                      <p className="text-xs text-[#61340E] leading-snug">
                        {t.base_nombre}:{" "}
                        <strong>{t.sabores.join(", ")}</strong>
                        {t.toppings.length > 0 ? ` + ${t.toppings.join(", ")}` : ""}
                      </p>

                      <p className="font-marca text-sm text-[#BB1F34]">
                        ${(t.total_centavos / 100).toFixed(2)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => cargarTicketEnOrden(t)}
                      className="px-3.5 py-2 rounded-xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold shrink-0 transition-colors cursor-pointer"
                    >
                      Cargar en Caja
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL ¡FACTURA EMITIDA! CON BOTÓN IMPRIMIR FACTURA AL LADO DE CONTINUAR EN CAJA */}
      {facturaEmitida && (
        <div className="fixed inset-0 z-50 bg-[#61340E]/45 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl max-w-md w-full p-7 shadow-2xl text-center space-y-5">
            <div className="w-14 h-14 rounded-full border-4 border-[#7DCBE3] text-[#7DCBE3] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <h2 className="font-marca text-2xl text-[#61340E]">¡Factura Emitida!</h2>
              <p className="font-mono text-xs font-bold text-[#BB1F34] mt-1">
                N.º {facturaEmitida.numero_secuencial}
              </p>
            </div>

            <div className="bg-[#FAF6EE] rounded-2xl p-4 text-left space-y-2.5 text-sm text-[#61340E] border border-[#D9C090]/70">
          <p>
            <strong>Cliente:</strong> {facturaEmitida.cliente_nombre || "Consumidor Final"}
            {facturaEmitida.cliente_identificacion &&
            !/^9+$/.test(facturaEmitida.cliente_identificacion)
              ? ` (${facturaEmitida.cliente_identificacion})`
              : ""}
          </p>

          <p>
            <strong>Método de pago:</strong>{" "}
            {(facturaEmitida.metodo_pago || "EFECTIVO").toUpperCase()}
            {facturaEmitida.referencia && facturaEmitida.referencia !== "N/A"
              ? ` (${facturaEmitida.referencia})`
              : ""}
          </p>

          {Array.isArray(facturaEmitida.detalles) && facturaEmitida.detalles.length > 0 && (
            <div className="pt-2 border-t border-[#D9C090]/70 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wide text-[#875C38]">
                Detalle Facturado
              </p>
              {facturaEmitida.detalles.map((det: {
                producto_nombre: string;
                cantidad: number;
                subtotal_centavos: number;
              }, idx: number) => (
                <div key={idx} className="flex items-start justify-between gap-2 text-xs">
                  <span>
                    <strong>{det.cantidad}x</strong> {det.producto_nombre}
                  </span>
                  <span className="font-semibold shrink-0">
                    ${((det.subtotal_centavos || 0) / 100).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-[#D9C090]/70 space-y-1 text-xs text-[#875C38]">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>${((facturaEmitida.subtotal_centavos || 0) / 100).toFixed(2)}</span>
            </div>

            {facturaEmitida.descuento_centavos > 0 && (
              <div className="flex justify-between text-[#BB1F34]">
                <span>Descuento:</span>
                <span>-${(facturaEmitida.descuento_centavos / 100).toFixed(2)}</span>
              </div>
            )}

            <div className="flex justify-between">
              <span>IVA ({facturaEmitida.iva_porcentaje ?? 15}%):</span>
              <span>${((facturaEmitida.iva_centavos || 0) / 100).toFixed(2)}</span>
            </div>
          </div>

          <p className="pt-2 border-t border-[#D9C090] text-lg font-bold text-[#BB1F34] flex items-center justify-between">
              <span>Total Facturado:</span>
              <span>${((facturaEmitida.total_centavos || 0) / 100).toFixed(2)}</span>
          </p>
        </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={imprimirFacturaDirecta}
                className="py-3.5 px-4 rounded-2xl bg-[#FBD356] hover:bg-[#FBD356]/80 text-[#61340E] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimir Factura
              </button>

              <button
                type="button"
                onClick={() => setFacturaEmitida(null)}
                className="py-3.5 px-4 rounded-2xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] font-bold text-sm transition-colors cursor-pointer"
              >
                Continuar en Caja
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COMPROBANTE LISTO PARA IMPRESIÓN DIRECTA */}
      {facturaEmitida && (
        <div className="hidden print:block max-w-md mx-auto p-6 text-[#000000] font-sans text-xs space-y-4">
          <div className="text-center border-b border-black pb-3">
            <h1 className="text-lg font-bold uppercase">Heladería y Cafetería La Rosinelda</h1>
            <p>Ibarra, Imbabura • Ecuador</p>
            <p className="font-mono font-bold mt-1">
              FACTURA N.º {facturaEmitida.numero_secuencial}
            </p>
            <p>Fecha: {facturaEmitida.fecha}</p>
          </div>

          <div className="space-y-1 border-b border-black pb-3">
            <p>
              <strong>Cliente:</strong> {facturaEmitida.cliente_nombre}
            </p>
            {facturaEmitida.cliente_identificacion && (
              <p>
                <strong>Cédula / RUC:</strong> {facturaEmitida.cliente_identificacion}
              </p>
            )}
            <p>
              <strong>Cajero:</strong> {facturaEmitida.cajero}
            </p>
            <p>
              <strong>Pago:</strong> {facturaEmitida.metodo_pago.toUpperCase()} (
              {facturaEmitida.referencia})
            </p>
          </div>

          <table className="w-full text-left border-b border-black pb-3">
            <thead>
              <tr className="border-b border-black">
                <th className="py-1">Cant.</th>
                <th className="py-1">Descripción</th>
                <th className="py-1 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {facturaEmitida.items.map((it, i) => (
                <tr key={i}>
                  <td className="py-1">{it.cantidad}</td>
                  <td className="py-1">{it.producto_nombre}</td>
                  <td className="py-1 text-right">
                    ${(it.subtotal_centavos / 100).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="space-y-1 text-right">
            <p>Subtotal: ${(facturaEmitida.subtotal_centavos / 100).toFixed(2)}</p>
            {facturaEmitida.descuento_centavos > 0 && (
              <p>
                Descuento ({facturaEmitida.descuento_porcentaje}%): -$
                {(facturaEmitida.descuento_centavos / 100).toFixed(2)}
              </p>
            )}
            <p>
              IVA ({facturaEmitida.iva_porcentaje}%): $
              {(facturaEmitida.iva_centavos / 100).toFixed(2)}
            </p>
            <p className="text-sm font-bold pt-1">
              TOTAL PAGADO: ${(facturaEmitida.total_centavos / 100).toFixed(2)}
            </p>
          </div>
        </div>
      )}
    </>
  );
}