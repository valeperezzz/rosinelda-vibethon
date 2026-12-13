"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShoppingCart,
  Search,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Banknote,
  ArrowRightLeft,
  CheckCircle2,
  AlertCircle,
  X,
  FileText,
  User,
} from "lucide-react";

interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  categoria: string;
  precio_centavos: number;
  imagen_url: string;
  activo: boolean;
}

interface RecetaItem {
  producto_id: number;
  insumo_id: number;
  cantidad_requerida: number;
  stock_actual: number;
}

interface ItemCarrito {
  producto: Producto;
  cantidad: number;
}

interface FacturaGenerada {
  id: number;
  numero_secuencial: string;
  cliente_nombre: string;
  cliente_identificacion: string;
  subtotal_centavos: number;
  descuento_centavos: number;
  iva_porcentaje: number;
  iva_centavos: number;
  total_centavos: number;
  metodo_pago: string;
  referencia: string | null;
  monto_recibido_centavos: number;
  vuelto_centavos: number;
  items: {
    producto_nombre: string;
    cantidad: number;
    precio_unitario_centavos: number;
    subtotal_centavos: number;
  }[];
}

export default function PuntoDeVentaPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [recetas, setRecetas] = useState<RecetaItem[]>([]);
  const [ivaPorcentaje, setIvaPorcentaje] = useState(15);
  const [cargando, setCargando] = useState(true);

  const [categoriaActiva, setCategoriaActiva] = useState("Todas");
  const [busqueda, setBusqueda] = useState("");
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [descuentoDolares, setDescuentoDolares] = useState("");

  // Tipo de facturación: Consumidor Final vs Datos para Facturación
  const [tipoCliente, setTipoCliente] = useState<"consumidor_final" | "datos">("consumidor_final");
  const [clienteNombre, setClienteNombre] = useState("");
  const [clienteIdentificacion, setClienteIdentificacion] = useState("");
  const [errorCliente, setErrorCliente] = useState("");

  // Modal de cobro simulado
  const [modalPago, setModalPago] = useState(false);
  const [metodoPago, setMetodoPago] = useState<"efectivo" | "tarjeta" | "transferencia">("efectivo");
  const [efectivoRecibido, setEfectivoRecibido] = useState("");
  const [numeroTarjeta, setNumeroTarjeta] = useState("");
  const [referenciaTransf, setReferenciaTransf] = useState("");
  const [procesando, setProcesando] = useState(false);
  const [errorPago, setErrorPago] = useState("");

  // Comprobante exitoso
  const [facturaEmitida, setFacturaEmitida] = useState<FacturaGenerada | null>(null);

  const cargarDatosPOS = async () => {
    setCargando(true);
    try {
      const [prodRes, recRes, ventaCfgRes] = await Promise.all([
        fetch("/api/productos"),
        fetch("/api/recetas"),
        fetch("/api/ventas"),
      ]);
      const prodData = await prodRes.json();
      const recData = await recRes.json();
      const cfgData = await ventaCfgRes.json();

      setProductos((prodData.productos || []).filter((p: Producto) => p.activo));
      setRecetas(recData.recetas || []);
      if (typeof cfgData.iva_porcentaje === "number") {
        setIvaPorcentaje(cfgData.iva_porcentaje);
      }
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatosPOS();
  }, []);

  // Calcular cuántas unidades máximas alcanza el stock actual para un producto
  const calcularDisponibles = (productoId: number): number | null => {
    const reqs = recetas.filter((r) => r.producto_id === productoId);
    if (reqs.length === 0) return null;
    let minUnidades = Infinity;
    for (const r of reqs) {
      const posibles = Math.floor(r.stock_actual / r.cantidad_requerida);
      if (posibles < minUnidades) minUnidades = posibles;
    }
    return minUnidades === Infinity ? null : Math.max(0, minUnidades);
  };

  const agregarAlCarrito = (prod: Producto) => {
    const maxDisp = calcularDisponibles(prod.id);
    if (maxDisp !== null && maxDisp <= 0) return;

    setCarrito((prev) => {
      const idx = prev.findIndex((i) => i.producto.id === prod.id);
      if (idx >= 0) {
        if (maxDisp !== null && prev[idx].cantidad >= maxDisp) return prev;
        const copia = [...prev];
        copia[idx] = { ...copia[idx], cantidad: copia[idx].cantidad + 1 };
        return copia;
      }
      return [...prev, { producto: prod, cantidad: 1 }];
    });
  };

  const cambiarCantidad = (productoId: number, delta: number) => {
    const maxDisp = calcularDisponibles(productoId);
    setCarrito((prev) =>
      prev
        .map((item) => {
          if (item.producto.id !== productoId) return item;
          const tope = maxDisp === null ? 999 : maxDisp;
          const nuevaCant = Math.min(tope, item.cantidad + delta);
          return nuevaCant > 0 ? { ...item, cantidad: nuevaCant } : null;
        })
        .filter(Boolean) as ItemCarrito[]
    );
  };

  // Cálculos financieros exactos en centavos
  const subtotalCentavos = carrito.reduce(
    (acc, item) => acc + item.producto.precio_centavos * item.cantidad,
    0
  );
  const descuentoCentavos = Math.min(
    subtotalCentavos,
    Math.max(0, Math.round((parseFloat(descuentoDolares) || 0) * 100))
  );
  const baseImponible = subtotalCentavos - descuentoCentavos;
  const ivaCentavos = Math.round((baseImponible * ivaPorcentaje) / 100);
  const totalCentavos = baseImponible + ivaCentavos;

  const efectivoCentavos = Math.max(0, Math.round((parseFloat(efectivoRecibido) || 0) * 100));
  const vueltoCentavos = Math.max(0, efectivoCentavos - totalCentavos);

  const validarCedula10Digitos = (cedula: string): boolean => {
    if (!/^\d{10}$/.test(cedula)) return false;
    if (/^(\d)\1{9}$/.test(cedula)) return false;
    return true;
  };

  const abrirModalCobro = () => {
    if (carrito.length === 0) return;
    setErrorCliente("");

    if (tipoCliente === "datos") {
      if (!clienteNombre.trim()) {
        setErrorCliente("Ingresa el nombre del cliente para facturar con datos.");
        return;
      }
      if (!validarCedula10Digitos(clienteIdentificacion.trim())) {
        setErrorCliente("Ingresa una cédula válida de 10 dígitos numéricos.");
        return;
      }
    }

    setErrorPago("");
    if (metodoPago === "transferencia") {
   const refLimpia = referenciaTransf.trim().toUpperCase();
   if (!/^(?:TRF-)?\d{6,12}$/.test(refLimpia) || /^(?:TRF-)?0+$/.test(refLimpia)) {
     setErrorPago(
       "Formato de transferencia inválido. Usa de 6 a 12 dígitos o el prefijo TRF- (ej. 984512 o TRF-984512)."
     );
     setProcesando(false);
     return;
   }
 }
    setEfectivoRecibido((totalCentavos / 100).toFixed(2));
    setNumeroTarjeta("");
    setReferenciaTransf("");
    setModalPago(true);
  };

  const procesarCobro = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcesando(true);
    setErrorPago("");

    try {
      const res = await fetch("/api/ventas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: carrito.map((i) => ({
            producto_id: i.producto.id,
            cantidad: i.cantidad,
          })),
          descuento_centavos: descuentoCentavos,
          metodo_pago: metodoPago,
          monto_recibido_centavos: efectivoCentavos,
          numero_tarjeta: numeroTarjeta,
          referencia: referenciaTransf,
          tipo_cliente: tipoCliente,
          cliente_nombre: tipoCliente === "datos" ? clienteNombre : "Consumidor final",
          cliente_identificacion: tipoCliente === "datos" ? clienteIdentificacion : "",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo completar el cobro.");
      }

      setModalPago(false);
      setFacturaEmitida(data.factura);
      setCarrito([]);
      setDescuentoDolares("");
      setTipoCliente("consumidor_final");
      setClienteNombre("");
      setClienteIdentificacion("");
      setErrorCliente("");
      await cargarDatosPOS();
    } catch (err) {
      setErrorPago(err instanceof Error ? err.message : "Error procesando pago.");
    } finally {
      setProcesando(false);
    }
  };

  const categorias = ["Todas", ...Array.from(new Set(productos.map((p) => p.categoria)))];

  const productosFiltrados = productos.filter((p) => {
    const okCat = categoriaActiva === "Todas" || p.categoria === categoriaActiva;
    const okBusq = p.nombre.toLowerCase().includes(busqueda.toLowerCase());
    return okCat && okBusq;
  });

  return (
    <div className="max-w-7xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLUMNA IZQUIERDA: CATÁLOGO PARA CAJA */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7DCBE3]/40 text-[#61340E] text-xs font-bold uppercase">
                <ShoppingCart className="w-3.5 h-3.5" /> Módulos 2 & 3 • Punto de Venta
              </span>
              <h1 className="font-marca text-2xl text-[#61340E] mt-1">Caja La Rosinelda</h1>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#875C38] absolute left-3.5 top-3" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar sabor o copa..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
              />
            </div>
          </div>

          {/* Pestañas de categoría */}
          <div className="flex flex-wrap gap-2">
            {categorias.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoriaActiva(cat)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  categoriaActiva === cat
                    ? "bg-[#61340E] text-[#FBD356]"
                    : "bg-[#FFFFFF] text-[#61340E] border border-[#D9C090] hover:bg-[#D9C090]/40"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Tarjetas táctiles de productos */}
          {cargando ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-48 rounded-2xl bg-[#FFFFFF] border border-[#D9C090] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {productosFiltrados.map((prod) => {
                const disponibles = calcularDisponibles(prod.id);
                const sinStock = disponibles !== null && disponibles <= 0;
                const enCarrito = carrito.find((i) => i.producto.id === prod.id)?.cantidad || 0;

                return (
                  <button
                    key={prod.id}
                    type="button"
                    disabled={sinStock}
                    onClick={() => agregarAlCarrito(prod)}
                    className={`text-left bg-[#FFFFFF] border-2 rounded-2xl overflow-hidden shadow-xs transition-all flex flex-col justify-between ${
                      sinStock
                        ? "border-[#BB1F34]/40 opacity-60 cursor-not-allowed"
                        : "border-[#D9C090] hover:border-[#BB1F34] hover:-translate-y-0.5 active:scale-98 cursor-pointer"
                    }`}
                  >
                    <div>
                      <div className="relative h-28 bg-[#D9C090]/25">
                        <img
                          src={prod.imagen_url}
                          alt={prod.nombre}
                          className="w-full h-full object-cover"
                        />
                        {sinStock ? (
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#BB1F34] text-[#FFFFFF] text-[10px] font-bold shadow-xs">
                            Sin Stock
                          </span>
                        ) : (
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#FBD356] text-[#61340E] text-[10px] font-bold shadow-xs">
                            Disp: {disponibles !== null ? disponibles : "∞"}
                          </span>
                        )}
                        {enCarrito > 0 && (
                          <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-[#BB1F34] text-[#FFFFFF] font-bold text-xs flex items-center justify-center shadow-md">
                            {enCarrito}
                          </span>
                        )}
                      </div>
                      <div className="p-3">
                        <p className="text-[10px] font-bold uppercase text-[#875C38]">
                          {prod.categoria}
                        </p>
                        <p className="font-marca text-sm text-[#61340E] line-clamp-2 leading-tight mt-0.5">
                          {prod.nombre}
                        </p>
                      </div>
                    </div>

                    <div className="px-3 pb-3 flex items-center justify-between">
                      <span className="font-marca text-base text-[#BB1F34]">
                        ${(prod.precio_centavos / 100).toFixed(2)}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[#FBD356]/70 text-[#61340E]">
                        + Agregar
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* COLUMNA DERECHA: PEDIDO ACTUAL Y TOTALES */}
        <div className="lg:col-span-5 xl:col-span-4">
          <div className="bg-[#FFFFFF] border-2 border-[#61340E] rounded-3xl p-5 shadow-md sticky top-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D9C090] pb-3">
              <h2 className="font-marca text-xl text-[#61340E] flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#BB1F34]" />
                Pedido Actual
              </h2>
              {carrito.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCarrito([])}
                  className="text-xs font-bold text-[#BB1F34] hover:underline cursor-pointer"
                >
                  Vaciar
                </button>
              )}
            </div>

            {/* Lista de ítems en el carrito */}
            {carrito.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#875C38]">
                Toca los productos de la izquierda para armar el pedido.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {carrito.map((item) => (
                  <div
                    key={item.producto.id}
                    className="p-2.5 rounded-2xl bg-[#D9C090]/20 border border-[#D9C090] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-xs text-[#61340E] truncate">
                        {item.producto.nombre}
                      </p>
                      <p className="text-xs text-[#875C38]">
                        ${(item.producto.precio_centavos / 100).toFixed(2)} c/u
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(item.producto.id, -1)}
                        className="w-7 h-7 rounded-lg bg-[#FFFFFF] border border-[#D9C090] flex items-center justify-center text-[#61340E] hover:bg-[#BB1F34] hover:text-[#FFFFFF] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center font-bold text-sm text-[#61340E]">
                        {item.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(item.producto.id, 1)}
                        className="w-7 h-7 rounded-lg bg-[#FFFFFF] border border-[#D9C090] flex items-center justify-center text-[#61340E] hover:bg-[#61340E] hover:text-[#FFFFFF] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCarrito((prev) =>
                            prev.filter((i) => i.producto.id !== item.producto.id)
                          )
                        }
                        className="p-1 text-[#BB1F34] hover:bg-[#BB1F34]/10 rounded-lg cursor-pointer ml-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Selector: Consumidor Final vs Datos para Facturación */}
            <div className="pt-2 border-t border-[#D9C090] space-y-2.5">
              <p className="text-xs font-bold uppercase text-[#875C38] flex items-center gap-1">
                <User className="w-3.5 h-3.5" /> Tipo de Comprobante
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTipoCliente("consumidor_final");
                    setErrorCliente("");
                  }}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold border-2 transition-colors cursor-pointer ${
                    tipoCliente === "consumidor_final"
                      ? "bg-[#61340E] text-[#FBD356] border-[#61340E]"
                      : "bg-[#FFFFFF] text-[#61340E] border-[#D9C090] hover:bg-[#D9C090]/30"
                  }`}
                >
                  Consumidor Final
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTipoCliente("datos");
                    setErrorCliente("");
                  }}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold border-2 transition-colors cursor-pointer ${
                    tipoCliente === "datos"
                      ? "bg-[#61340E] text-[#FBD356] border-[#61340E]"
                      : "bg-[#FFFFFF] text-[#61340E] border-[#D9C090] hover:bg-[#D9C090]/30"
                  }`}
                >
                  Datos para Facturación
                </button>
              </div>

              {tipoCliente === "datos" && (
                <div className="p-3 rounded-2xl bg-[#D9C090]/20 border border-[#D9C090] space-y-2">
                  <input
                    type="text"
                    value={clienteNombre}
                    onChange={(e) => {
                      setClienteNombre(e.target.value);
                      setErrorCliente("");
                    }}
                    placeholder="Nombre completo del cliente"
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#D9C090] text-xs focus:border-[#BB1F34] focus:outline-none"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={clienteIdentificacion}
                    onChange={(e) => {
                      const soloDigitos = e.target.value.replace(/\D/g, "").slice(0, 10);
                      setClienteIdentificacion(soloDigitos);
                      setErrorCliente("");
                    }}
                    placeholder="Cédula válida (10 dígitos)"
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#D9C090] text-xs font-mono focus:border-[#BB1F34] focus:outline-none"
                  />
                  {errorCliente && (
                    <p className="text-[11px] font-bold text-[#BB1F34]">{errorCliente}</p>
                  )}
                </div>
              )}
            </div>

            {/* Descuento y desglose exacto al centavo */}
            <div className="pt-2 border-t border-[#D9C090] space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#875C38] text-xs font-semibold">Descuento (USD $):</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={descuentoDolares}
                  onChange={(e) => setDescuentoDolares(e.target.value)}
                  placeholder="0.00"
                  className="w-24 text-right px-2.5 py-1 rounded-lg border border-[#D9C090] text-xs font-bold text-[#61340E]"
                />
              </div>

              <div className="flex justify-between text-[#61340E]">
                <span>Subtotal:</span>
                <span className="font-semibold">${(subtotalCentavos / 100).toFixed(2)}</span>
              </div>

              {descuentoCentavos > 0 && (
                <div className="flex justify-between text-[#BB1F34] text-xs">
                  <span>Descuento aplicado:</span>
                  <span>-${(descuentoCentavos / 100).toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-[#61340E]">
                <span>IVA ({ivaPorcentaje}%):</span>
                <span className="font-semibold">${(ivaCentavos / 100).toFixed(2)}</span>
              </div>

              <div className="flex justify-between items-center pt-2 border-t-2 border-[#61340E] font-marca text-xl text-[#61340E]">
                <span>TOTAL:</span>
                <span className="text-[#BB1F34]">${(totalCentavos / 100).toFixed(2)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={carrito.length === 0}
              onClick={abrirModalCobro}
              className="w-full py-3.5 rounded-2xl bg-[#BB1F34] hover:bg-[#61340E] disabled:opacity-50 text-[#FFFFFF] font-bold text-base shadow-md transition-colors cursor-pointer"
            >
              Cobrar ${(totalCentavos / 100).toFixed(2)}
            </button>
          </div>
        </div>
      </div>

      {/* MODAL DE PAGO SIMULADO (MÓDULO 3) */}
      {modalPago && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-marca text-xl text-[#61340E]">Procesar Pago</h2>
                <p className="text-xs text-[#875C38]">
                  Total a cobrar:{" "}
                  <strong className="text-[#BB1F34] text-sm">
                    ${(totalCentavos / 100).toFixed(2)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalPago(false)}
                className="p-1.5 rounded-lg hover:bg-[#D9C090]/40 text-[#61340E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selector de 3 métodos de pago */}
            <div className="grid grid-cols-3 gap-2 mb-5">
              <button
                type="button"
                onClick={() => {
                  setMetodoPago("efectivo");
                  setErrorPago("");
                }}
                className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1 text-xs font-bold cursor-pointer transition-colors ${
                  metodoPago === "efectivo"
                    ? "border-[#BB1F34] bg-[#FBD356]/30 text-[#61340E]"
                    : "border-[#D9C090] text-[#875C38]"
                }`}
              >
                <Banknote className="w-5 h-5" />
                Efectivo
              </button>

              <button
                type="button"
                onClick={() => {
                  setMetodoPago("tarjeta");
                  setErrorPago("");
                }}
                className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1 text-xs font-bold cursor-pointer transition-colors ${
                  metodoPago === "tarjeta"
                    ? "border-[#BB1F34] bg-[#FBD356]/30 text-[#61340E]"
                    : "border-[#D9C090] text-[#875C38]"
                }`}
              >
                <CreditCard className="w-5 h-5" />
                Tarjeta
              </button>

              <button
                type="button"
                onClick={() => {
                  setMetodoPago("transferencia");
                  setErrorPago("");
                }}
                className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1 text-xs font-bold cursor-pointer transition-colors ${
                  metodoPago === "transferencia"
                    ? "border-[#BB1F34] bg-[#FBD356]/30 text-[#61340E]"
                    : "border-[#D9C090] text-[#875C38]"
                }`}
              >
                <ArrowRightLeft className="w-5 h-5" />
                Transferencia
              </button>
            </div>

            <form onSubmit={procesarCobro} className="space-y-4">
              {metodoPago === "efectivo" && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                      Efectivo recibido (USD $)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={(totalCentavos / 100).toFixed(2)}
                      required
                      value={efectivoRecibido}
                      onChange={(e) => setEfectivoRecibido(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none font-marca text-lg text-[#61340E]"
                    />
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#7DCBE3]/30 border border-[#7DCBE3] flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-[#61340E]">Vuelto a entregar:</span>
                    <span className="font-marca text-xl text-[#61340E]">
                      ${(vueltoCentavos / 100).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {metodoPago === "tarjeta" && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                      Número de tarjeta
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={19}
                      value={numeroTarjeta}
                      onChange={(e) => setNumeroTarjeta(e.target.value)}
                      placeholder="Ej. 4532015112838899"
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm font-mono"
                    />
                  </div>
                  <div className="p-3 rounded-xl bg-[#D9C090]/25 text-xs space-y-2">
                    <p className="text-[#61340E]">
                      Tarjetas terminadas en <code className="text-[#BB1F34] font-bold">0000</code>{" "}
                      simulan rechazo bancario.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setNumeroTarjeta("4532015112838899")}
                        className="px-2.5 py-1 rounded-lg bg-[#7DCBE3] text-[#61340E] font-bold cursor-pointer"
                      >
                        Tarjeta Válida
                      </button>
                      <button
                        type="button"
                        onClick={() => setNumeroTarjeta("4532015112830000")}
                        className="px-2.5 py-1 rounded-lg bg-[#BB1F34] text-[#FFFFFF] font-bold cursor-pointer"
                      >
                        Tarjeta Inválida (0000)
                      </button>
                    </div>
                  </div>
                </div>
              )}

            {metodoPago === "transferencia" && (
             <div className="space-y-2">
               <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                 Número de referencia / comprobante bancario
               </label>
               <input
                 type="text"
                 required
                 maxLength={16}
                 value={referenciaTransf}
                 onChange={(e) => {
                   setReferenciaTransf(e.target.value.toUpperCase());
                   setErrorPago("");
                 }}
                 placeholder="Ej. TRF-984512 o 984512"
                 className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm font-mono uppercase"
               />
               <p className="text-[11px] text-[#875C38]">
                 Formato válido: <strong>6 a 12 dígitos</strong> o prefijo{" "}
                 <strong>TRF-</strong> seguido de 6 a 12 dígitos (ej. <code>984512</code> o{" "}
                 <code>TRF-984512</code>).
               </p>
             </div>
           )}

              {errorPago && (
                <div className="p-3 rounded-xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorPago}</span>
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalPago(false)}
                  className="flex-1 py-2.5 rounded-xl border-2 border-[#D9C090] text-[#61340E] font-bold text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={procesando}
                  className="flex-1 py-2.5 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold text-sm cursor-pointer"
                >
                  {procesando ? "Procesando..." : "Confirmar Pago"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE FACTURA EMITIDA CON ÉXITO */}
      {facturaEmitida && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border-2 border-[#61340E] rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-[#7DCBE3] text-[#61340E] flex items-center justify-center mx-auto mb-2">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="font-marca text-xl text-[#61340E]">¡Venta y Factura Registradas!</h2>
              <p className="text-xs text-[#875C38]">
                Factura <strong>{facturaEmitida.numero_secuencial}</strong> emitida correctamente
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#D9C090]/20 border border-[#D9C090] text-xs space-y-1.5">
              <p>
             <strong>Cliente:</strong> {facturaEmitida.cliente_nombre}
             {facturaEmitida.cliente_identificacion &&
             facturaEmitida.cliente_identificacion !== "9999999999999" &&
             facturaEmitida.cliente_nombre.toLowerCase() !== "consumidor final"
               ? ` (${facturaEmitida.cliente_identificacion})`
               : ""}
           </p>
              <p>
                <strong>Forma de pago:</strong> {facturaEmitida.metodo_pago.toUpperCase()} (
                {facturaEmitida.referencia})
              </p>
              {facturaEmitida.metodo_pago === "efectivo" && (
                <p>
                  <strong>Vuelto entregado:</strong> $
                  {(facturaEmitida.vuelto_centavos / 100).toFixed(2)}
                </p>
              )}
              <div className="pt-2 border-t border-[#D9C090] flex justify-between font-bold text-sm text-[#BB1F34]">
                <span>Total Facturado:</span>
                <span>${(facturaEmitida.total_centavos / 100).toFixed(2)}</span>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setFacturaEmitida(null)}
                className="flex-1 py-2.5 rounded-xl border-2 border-[#D9C090] text-[#61340E] font-bold text-sm cursor-pointer"
              >
                Nueva Venta
              </button>
              <Link
                href="/gestion/facturas"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] font-bold text-sm"
              >
                <FileText className="w-4 h-4" />
                Ver / Imprimir Factura
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}