"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileText,
  Printer,
  Ban,
  Eye,
  X,
  CheckCircle2,
  XCircle,
  CreditCard,
  ArrowRight,
  Filter,
  ArrowUpDown,
} from "lucide-react";

interface Factura {
  id: number;
  numero_secuencial: string;
  venta_id: number;
  cliente_nombre: string;
  cliente_identificacion: string;
  cliente_direccion: string;
  estado: "emitida" | "anulada";
  motivo_anulacion: string | null;
  fecha: string;
  subtotal_centavos: number;
  descuento_centavos: number;
  iva_porcentaje: number;
  iva_centavos: number;
  total_centavos: number;
  cajero_nombre: string;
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

export default function FacturasPage() {
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [totalPagosRegistrados, setTotalPagosRegistrados] = useState(0);
  const [rolUsuario, setRolUsuario] = useState<"admin" | "cajero">("cajero");
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  // Filtros y ordenamiento
  const [filtroFecha, setFiltroFecha] = useState("");
  const [filtroPago, setFiltroPago] = useState("todos");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [ordenPor, setOrdenPor] = useState<"fecha_desc" | "fecha_asc" | "pago" | "estado">("fecha_desc");

  // Modal de comprobante / impresión
  const [facturaVista, setFacturaVista] = useState<Factura | null>(null);

  // Modal de anulación
  const [facturaAnular, setFacturaAnular] = useState<Factura | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [anulando, setAnulando] = useState(false);

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const [meRes, facRes, pagosRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/facturas"),
        fetch("/api/ventas"),
      ]);
      const meData = await meRes.json();
      const facData = await facRes.json();
      const pagosData = await pagosRes.json();

      if (meData.usuario?.rol) setRolUsuario(meData.usuario.rol);
      setFacturas(facData.facturas || []);
      setTotalPagosRegistrados((pagosData.pagos || []).length);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const confirmarAnulacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facturaAnular) return;
    setAnulando(true);
    setError("");

    try {
      const res = await fetch(`/api/facturas/${facturaAnular.id}/anular`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo: motivoAnulacion }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo anular la factura.");

      setFacturaAnular(null);
      setMotivoAnulacion("");
      setMensaje(data.mensaje);
      setTimeout(() => setMensaje(""), 4500);
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error anulando factura.");
    } finally {
      setAnulando(false);
    }
  };

  const facturasFiltradas = facturas
    .filter((f) => {
      const okFecha = !filtroFecha || f.fecha.startsWith(filtroFecha);
      const okPago = filtroPago === "todos" || f.metodo_pago.toLowerCase() === filtroPago;
      const okEstado = filtroEstado === "todos" || f.estado === filtroEstado;
      return okFecha && okPago && okEstado;
    })
    .sort((a, b) => {
      if (ordenPor === "fecha_asc") return a.id - b.id;
      if (ordenPor === "pago") return a.metodo_pago.localeCompare(b.metodo_pago);
      if (ordenPor === "estado") return a.estado.localeCompare(b.estado);
      return b.id - a.id;
    });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Encabezado + Bloque de acceso a Registro de Pagos */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-sm flex flex-col justify-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D9C090]/60 text-[#61340E] text-xs font-bold uppercase w-fit">
            <FileText className="w-3.5 h-3.5" /> Módulo 4 • Facturación
          </span>
          <h1 className="font-marca text-2xl md:text-3xl text-[#61340E] mt-1">
            Comprobantes y Facturación
          </h1>
          <p className="text-sm text-[#875C38] mt-0.5">
            Anular una factura emitida devuelve los insumos al inventario y refleja el estado en el registro de pagos.
          </p>
        </div>

        <Link
          href="/gestion/facturas/pagos"
          className="group bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] rounded-3xl p-6 shadow-sm transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-[#FBD356] text-[#61340E] flex items-center justify-center">
              <CreditCard className="w-6 h-6" />
            </div>
            <span className="px-3 py-1 rounded-full bg-[#FFFFFF]/15 text-[#FBD356] text-xs font-bold">
              {totalPagosRegistrados} movimientos
            </span>
          </div>
          <div className="mt-4">
            <h2 className="font-marca text-xl text-[#FBD356]">Registro de Pagos</h2>
            <p className="text-xs text-[#FFFFFF]/85 mt-1">
              Auditar cobros aprobados, tarjetas rechazadas y pagos anulados.
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FBD356] mt-3">
              Abrir historial de pagos{" "}
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </span>
          </div>
        </Link>
      </div>

      {mensaje && (
        <div className="no-print p-4 rounded-2xl bg-[#7DCBE3]/30 border border-[#7DCBE3] text-[#61340E] font-semibold text-sm">
          {mensaje}
        </div>
      )}

      {/* Barra de Filtros y Ordenamiento */}
      <div className="no-print bg-[#FFFFFF] border-2 border-[#D9C090] rounded-2xl p-4 shadow-xs flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#61340E] mr-2 self-center">
          <Filter className="w-4 h-4 text-[#BB1F34]" /> Filtros:
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-[#875C38] mb-1">
            Fecha
          </label>
          <input
            type="date"
            value={filtroFecha}
            onChange={(e) => setFiltroFecha(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#D9C090] text-xs text-[#61340E] bg-[#FFFFFF]"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-[#875C38] mb-1">
            Forma de Pago
          </label>
          <select
            value={filtroPago}
            onChange={(e) => setFiltroPago(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#D9C090] text-xs font-semibold text-[#61340E] bg-[#FFFFFF]"
          >
            <option value="todos">Todos los pagos</option>
            <option value="efectivo">Efectivo</option>
            <option value="tarjeta">Tarjeta</option>
            <option value="transferencia">Transferencia</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-[#875C38] mb-1">
            Estado
          </label>
          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#D9C090] text-xs font-semibold text-[#61340E] bg-[#FFFFFF]"
          >
            <option value="todos">Todos los estados</option>
            <option value="emitida">Emitida</option>
            <option value="anulada">Anulada</option>
          </select>
        </div>

        <div className="ml-auto flex items-end gap-2">
          <div>
            <label className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#875C38] mb-1">
              <ArrowUpDown className="w-3 h-3" /> Ordenar por
            </label>
            <select
              value={ordenPor}
              onChange={(e) =>
                setOrdenPor(e.target.value as "fecha_desc" | "fecha_asc" | "pago" | "estado")
              }
              className="px-3 py-1.5 rounded-xl border border-[#D9C090] text-xs font-semibold text-[#61340E] bg-[#FFFFFF]"
            >
              <option value="fecha_desc">Fecha (Más recientes)</option>
              <option value="fecha_asc">Fecha (Más antiguas)</option>
              <option value="pago">Forma de pago (A–Z)</option>
              <option value="estado">Estado (Emitida / Anulada)</option>
            </select>
          </div>

          {(filtroFecha || filtroPago !== "todos" || filtroEstado !== "todos") && (
            <button
              type="button"
              onClick={() => {
                setFiltroFecha("");
                setFiltroPago("todos");
                setFiltroEstado("todos");
              }}
              className="px-3 py-1.5 rounded-xl bg-[#D9C090]/40 hover:bg-[#D9C090] text-[#61340E] text-xs font-bold cursor-pointer"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Tabla de Facturas */}
      <div className="no-print bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl overflow-hidden shadow-sm">
        {cargando ? (
          <div className="p-8 text-center text-[#875C38] font-semibold">Cargando facturas...</div>
        ) : facturasFiltradas.length === 0 ? (
          <div className="p-10 text-center text-[#875C38] text-sm">
            No se encontraron facturas con los filtros seleccionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#61340E] text-[#FBD356] text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4">N.º Factura</th>
                  <th className="py-3.5 px-4">Fecha</th>
                  <th className="py-3.5 px-4">Cliente</th>
                  <th className="py-3.5 px-4">Pago</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9C090]/50 text-sm">
                {facturasFiltradas.map((fac) => (
                  <tr
                    key={fac.id}
                    className={
                      fac.estado === "anulada" ? "bg-[#BB1F34]/5 opacity-85" : "hover:bg-[#D9C090]/15"
                    }
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-[#61340E]">
                      {fac.numero_secuencial}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#875C38] whitespace-nowrap">
                      {fac.fecha}
                    </td>
                    <td className="py-3.5 px-4">
                        <p className="font-bold text-[#61340E]">{fac.cliente_nombre}</p>
                        {fac.cliente_identificacion &&
                        fac.cliente_identificacion !== "9999999999999" &&
                        fac.cliente_nombre.toLowerCase() !== "consumidor final" && (
                       <p className="text-xs text-[#875C38]">{fac.cliente_identificacion}</p>
                     )}
                    </td>
                    <td className="py-3.5 px-4 text-xs uppercase font-semibold text-[#61340E]">
                      {fac.metodo_pago}
                    </td>
                    <td className="py-3.5 px-4 font-marca text-base text-[#BB1F34]">
                      ${(fac.total_centavos / 100).toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4">
                      {fac.estado === "emitida" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7DCBE3]/40 text-[#61340E] text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Emitida
                        </span>
                      ) : (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold">
                            <XCircle className="w-3.5 h-3.5" /> Anulada
                          </span>
                          {fac.motivo_anulacion && (
                            <p className="text-[11px] text-[#BB1F34] mt-0.5 max-w-[190px]">
                              Motivo: {fac.motivo_anulacion}
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setFacturaVista(fac)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FBD356] hover:bg-[#FBD356]/80 text-[#61340E] text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Ver / Imprimir
                      </button>

                      {fac.estado === "emitida" && rolUsuario === "admin" && (
                        <button
                          type="button"
                          onClick={() => {
                            setError("");
                            setMotivoAnulacion("");
                            setFacturaAnular(fac);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] text-xs font-bold cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" /> Anular
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: VISTA DE FACTURA E IMPRESIÓN */}
      {facturaVista && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border-2 border-[#61340E] rounded-3xl w-full max-w-lg p-6 md:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="no-print flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase text-[#875C38]">
                Comprobante Interno de Demostración
              </span>
              <button
                type="button"
                onClick={() => setFacturaVista(null)}
                className="p-1.5 rounded-lg hover:bg-[#D9C090]/40 text-[#61340E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="border-2 border-[#D9C090] rounded-2xl p-5 space-y-4 text-sm">
              <div className="flex items-center justify-between border-b border-[#D9C090] pb-4">
                <div className="flex items-center gap-3">
                  <img src="/rosinelda-logo.svg" alt="La Rosinelda" className="h-12 w-auto" />
                  <div>
                    <h2 className="font-marca text-lg text-[#61340E]">Heladería La Rosinelda</h2>
                    <p className="text-xs text-[#875C38]">Ibarra, Imbabura • Tradición desde 1988</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase text-[#875C38]">Factura N.º</p>
                  <p className="font-mono font-bold text-xs text-[#BB1F34]">
                    {facturaVista.numero_secuencial}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-[#D9C090]/20 p-3 rounded-xl">
                <p>
               <strong>Cliente:</strong> {facturaVista.cliente_nombre}
             </p>
             {facturaVista.cliente_identificacion &&
               facturaVista.cliente_identificacion !== "9999999999999" &&
               facturaVista.cliente_nombre.toLowerCase() !== "consumidor final" && (
                 <p>
                   <strong>RUC/CI:</strong> {facturaVista.cliente_identificacion}
                 </p>
               )}
                <p>
                  <strong>Fecha:</strong> {facturaVista.fecha}
                </p>
                <p>
                  <strong>Atendido por:</strong> {facturaVista.cajero_nombre}
                </p>
              </div>

              {facturaVista.estado === "anulada" && (
                <div className="p-2.5 rounded-xl bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold text-center">
                  FACTURA ANULADA — Motivo: {facturaVista.motivo_anulacion}
                </div>
              )}

              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#D9C090] text-[#875C38]">
                    <th className="py-1.5">Cant.</th>
                    <th className="py-1.5">Producto</th>
                    <th className="py-1.5 text-right">P. Unit.</th>
                    <th className="py-1.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9C090]/40">
                  {facturaVista.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 font-bold">{it.cantidad}</td>
                      <td className="py-2">{it.producto_nombre}</td>
                      <td className="py-2 text-right">
                        ${(it.precio_unitario_centavos / 100).toFixed(2)}
                      </td>
                      <td className="py-2 text-right font-semibold">
                        ${(it.subtotal_centavos / 100).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-t border-[#D9C090] pt-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>${(facturaVista.subtotal_centavos / 100).toFixed(2)}</span>
                </div>
                {facturaVista.descuento_centavos > 0 && (
                  <div className="flex justify-between text-[#BB1F34]">
                    <span>Descuento:</span>
                    <span>-${(facturaVista.descuento_centavos / 100).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>IVA ({facturaVista.iva_porcentaje}%):</span>
                  <span>${(facturaVista.iva_centavos / 100).toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-marca text-base text-[#61340E] pt-1 border-t border-[#61340E]">
                  <span>TOTAL PAGADO ({facturaVista.metodo_pago.toUpperCase()}):</span>
                  <span className="text-[#BB1F34]">
                    ${(facturaVista.total_centavos / 100).toFixed(2)}
                  </span>
                </div>
                {facturaVista.metodo_pago === "efectivo" && (
                  <p className="text-[11px] text-[#875C38] text-right">
                    Recibido: ${(facturaVista.monto_recibido_centavos / 100).toFixed(2)} • Vuelto: $
                    {(facturaVista.vuelto_centavos / 100).toFixed(2)}
                  </p>
                )}
              </div>
            </div>

            <div className="no-print flex gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setFacturaVista(null)}
                className="flex-1 py-2.5 rounded-xl border-2 border-[#D9C090] text-[#61340E] font-bold text-sm cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold text-sm cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimir Comprobante
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ANULAR FACTURA */}
      {facturaAnular && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border-2 border-[#BB1F34] rounded-3xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="font-marca text-xl text-[#BB1F34]">
              Anular Factura {facturaAnular.numero_secuencial}
            </h2>
            <p className="text-xs text-[#61340E] mt-1 mb-4">
              Esta acción marcará el comprobante y su pago como anulados, y devolverá al inventario
              los insumos descontados en esta venta.
            </p>

            <form onSubmit={confirmarAnulacion} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Motivo obligatorio de anulación
                </label>
                <textarea
                  rows={2}
                  required
                  value={motivoAnulacion}
                  onChange={(e) => setMotivoAnulacion(e.target.value)}
                  placeholder="Ej. Error en digitación de pedido del cliente..."
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] text-xs font-semibold">
                  {error}
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setFacturaAnular(null)}
                  className="flex-1 py-2.5 rounded-xl border-2 border-[#D9C090] text-[#61340E] font-bold text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={anulando}
                  className="flex-1 py-2.5 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold text-sm cursor-pointer"
                >
                  {anulando ? "Anulando..." : "Confirmar Anulación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}