"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CreditCard,
  ArrowLeft,
  Filter,
  ArrowUpDown,
  CheckCircle2,
  XCircle,
  Ban,
} from "lucide-react";

interface IntentoPago {
  id: number;
  venta_id: number | null;
  factura_numero: string | null;
  metodo: string;
  monto_centavos: number;
  referencia: string | null;
  estado: "aprobado" | "rechazado" | "anulado";
  detalle_estado: string;
  fecha: string;
}

export default function RegistroPagosPage() {
  const [pagos, setPagos] = useState<IntentoPago[]>([]);
  const [cargando, setCargando] = useState(true);

  // Filtros y ordenamiento
  const [filtroFecha, setFiltroFecha] = useState("");
  const [filtroMetodo, setFiltroMetodo] = useState("todos");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [ordenPor, setOrdenPor] = useState<"fecha_desc" | "fecha_asc" | "metodo" | "estado">("fecha_desc");

  useEffect(() => {
    const cargarPagos = async () => {
      setCargando(true);
      try {
        const res = await fetch("/api/ventas");
        const data = await res.json();
        setPagos(data.pagos || []);
      } finally {
        setCargando(false);
      }
    };
    cargarPagos();
  }, []);

  const pagosFiltrados = pagos
    .filter((p) => {
      const okFecha = !filtroFecha || p.fecha.startsWith(filtroFecha);
      const okMetodo = filtroMetodo === "todos" || p.metodo.toLowerCase() === filtroMetodo;
      const okEstado = filtroEstado === "todos" || p.estado === filtroEstado;
      return okFecha && okMetodo && okEstado;
    })
    .sort((a, b) => {
      if (ordenPor === "fecha_asc") return a.id - b.id;
      if (ordenPor === "metodo") return a.metodo.localeCompare(b.metodo);
      if (ordenPor === "estado") return a.estado.localeCompare(b.estado);
      return b.id - a.id;
    });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Encabezado con botón de regreso */}
      <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold uppercase">
            <CreditCard className="w-3.5 h-3.5" /> Submódulo • Auditoría de Cobros
          </span>
          <h1 className="font-marca text-2xl md:text-3xl text-[#61340E] mt-1">
            Registro de Pagos
          </h1>
          <p className="text-sm text-[#875C38]">
            Historial completo de cobros aprobados, tarjetas rechazadas y transacciones anuladas.
          </p>
        </div>

        <Link
          href="/gestion/facturas"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a Facturación
        </Link>
      </div>

      {/* Barra de Filtros y Ordenamiento */}
      <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-2xl p-4 shadow-xs flex flex-wrap items-end gap-3">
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
            Método
          </label>
          <select
            value={filtroMetodo}
            onChange={(e) => setFiltroMetodo(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#D9C090] text-xs font-semibold text-[#61340E] bg-[#FFFFFF]"
          >
            <option value="todos">Todos los métodos</option>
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
            <option value="aprobado">Aprobado</option>
            <option value="rechazado">Rechazado</option>
            <option value="anulado">Anulado</option>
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
                setOrdenPor(e.target.value as "fecha_desc" | "fecha_asc" | "metodo" | "estado")
              }
              className="px-3 py-1.5 rounded-xl border border-[#D9C090] text-xs font-semibold text-[#61340E] bg-[#FFFFFF]"
            >
              <option value="fecha_desc">Fecha (Más recientes)</option>
              <option value="fecha_asc">Fecha (Más antiguas)</option>
              <option value="metodo">Método (A–Z)</option>
              <option value="estado">Estado (A–Z)</option>
            </select>
          </div>

          {(filtroFecha || filtroMetodo !== "todos" || filtroEstado !== "todos") && (
            <button
              type="button"
              onClick={() => {
                setFiltroFecha("");
                setFiltroMetodo("todos");
                setFiltroEstado("todos");
              }}
              className="px-3 py-1.5 rounded-xl bg-[#D9C090]/40 hover:bg-[#D9C090] text-[#61340E] text-xs font-bold cursor-pointer"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Tabla de Registro de Pagos */}
      <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl overflow-hidden shadow-sm">
        {cargando ? (
          <div className="p-8 text-center text-[#875C38] font-semibold">Cargando pagos...</div>
        ) : pagosFiltrados.length === 0 ? (
          <div className="p-10 text-center text-[#875C38] text-sm">
            No hay registros de pago que coincidan con los filtros aplicados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#61340E] text-[#FBD356] text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4">Fecha</th>
                  <th className="py-3.5 px-4">Factura</th>
                  <th className="py-3.5 px-4">Método</th>
                  <th className="py-3.5 px-4">Referencia</th>
                  <th className="py-3.5 px-4">Monto</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9C090]/50">
                {pagosFiltrados.map((p) => (
                  <tr
                    key={p.id}
                    className={
                      p.estado === "anulado"
                        ? "bg-[#875C38]/10 opacity-85"
                        : p.estado === "rechazado"
                        ? "bg-[#BB1F34]/5"
                        : "hover:bg-[#D9C090]/15"
                    }
                  >
                    <td className="py-3 px-4 text-xs text-[#875C38] whitespace-nowrap">{p.fecha}</td>
                    <td className="py-3 px-4 font-mono text-xs font-bold text-[#61340E]">
                      {p.factura_numero || "Sin factura"}
                    </td>
                    <td className="py-3 px-4 text-xs font-bold uppercase text-[#61340E]">
                      {p.metodo}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#61340E]">
                      {p.referencia || "—"}
                    </td>
                    <td className="py-3 px-4 font-marca text-base text-[#61340E]">
                      ${(p.monto_centavos / 100).toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      {p.estado === "aprobado" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#7DCBE3]/40 text-[#61340E] text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Aprobado
                        </span>
                      ) : p.estado === "rechazado" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold">
                          <XCircle className="w-3.5 h-3.5" /> Rechazado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#61340E] text-[#FBD356] text-xs font-bold">
                          <Ban className="w-3.5 h-3.5" /> Anulado
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#875C38]">{p.detalle_estado}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}