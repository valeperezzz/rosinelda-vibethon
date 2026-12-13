"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  DollarSign,
  Receipt,
  TrendingUp,
  AlertTriangle,
  Settings,
  Award,
  CreditCard,
  ArrowRight,
  RefreshCw,
} from "lucide-react";

interface DashboardData {
  kpis: {
    total_ventas: number;
    ingresos_centavos: number;
    iva_recaudado_centavos: number;
    descuentos_centavos: number;
    ventas_anuladas: number;
    ticket_promedio_centavos: number;
    productos_activos: number;
  };
  metodos_pago: {
    metodo: string;
    cantidad: number;
    total_centavos: number;
  }[];
  top_productos: {
    producto_nombre: string;
    unidades_vendidas: number;
    recaudado_centavos: number;
  }[];
  ultimas_ventas: {
    numero_secuencial: string;
    cliente_nombre: string;
    estado: string;
    fecha: string;
    total_centavos: number;
    cajero_nombre: string;
    metodo_pago: string;
  }[];
  insumos_bajos: {
    id: number;
    nombre: string;
    unidad: string;
    stock_actual: number;
    stock_minimo: number;
  }[];
  iva_porcentaje: number;
}

export default function PanelGerencialPage() {
  const router = useRouter();
  const [datos, setDatos] = useState<DashboardData | null>(null);
  const [cargando, setCargando] = useState(true);
  const [ivaInput, setIvaInput] = useState("15");
  const [guardandoIva, setGuardandoIva] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const cargarDashboard = async () => {
    setCargando(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();
      if (!meData.usuario || meData.usuario.rol !== "admin") {
        router.push("/gestion/pos");
        return;
      }

      const res = await fetch("/api/dashboard");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error cargando dashboard.");

      setDatos(data);
      setIvaInput(String(data.iva_porcentaje));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando métricas.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDashboard();
  }, []);

  const actualizarIva = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardandoIva(true);
    setError("");
    try {
      const res = await fetch("/api/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ iva_porcentaje: parseFloat(ivaInput) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo actualizar el IVA.");

      setMensaje(`IVA actualizado al ${data.iva_porcentaje}%. Se aplicará en las próximas ventas en caja.`);
      setTimeout(() => setMensaje(""), 4000);
      await cargarDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando IVA.");
    } finally {
      setGuardandoIva(false);
    }
  };

  if (cargando || !datos) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="h-28 rounded-3xl bg-[#FFFFFF] border border-[#D9C090] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 rounded-3xl bg-[#FFFFFF] border border-[#D9C090] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const totalMetodosCentavos = datos.metodos_pago.reduce((acc, m) => acc + m.total_centavos, 0);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Encabezado */}
      <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold uppercase">
            <BarChart3 className="w-3.5 h-3.5" /> Módulo 6 • Inteligencia de Negocio
          </span>
          <h1 className="font-marca text-2xl md:text-3xl text-[#61340E] mt-1">
            Panel Gerencial La Rosinelda
          </h1>
          <p className="text-sm text-[#875C38]">
            Indicadores consolidados en tiempo real directamente desde Turso.
          </p>
        </div>

        <button
          type="button"
          onClick={cargarDashboard}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Actualizar Métricas
        </button>
      </div>

      {mensaje && (
        <div className="p-4 rounded-2xl bg-[#7DCBE3]/30 border border-[#7DCBE3] text-[#61340E] font-semibold text-sm">
          {mensaje}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] font-semibold text-sm">
          {error}
        </div>
      )}

      {/* 4 Tarjetas KPI principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-[#875C38]">Ingresos Netos</span>
            <div className="w-9 h-9 rounded-xl bg-[#BB1F34]/10 text-[#BB1F34] flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <p className="font-marca text-3xl text-[#BB1F34] mt-3">
            ${(datos.kpis.ingresos_centavos / 100).toFixed(2)}
          </p>
          <p className="text-xs text-[#875C38] mt-1">
            Incluye ${(datos.kpis.iva_recaudado_centavos / 100).toFixed(2)} de IVA
          </p>
        </div>

        <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-[#875C38]">Ventas Válidas</span>
            <div className="w-9 h-9 rounded-xl bg-[#7DCBE3]/35 text-[#61340E] flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
          </div>
          <p className="font-marca text-3xl text-[#61340E] mt-3">{datos.kpis.total_ventas}</p>
          <p className="text-xs text-[#875C38] mt-1">
            {datos.kpis.ventas_anuladas} facturas anuladas
          </p>
        </div>

        <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-[#875C38]">Ticket Promedio</span>
            <div className="w-9 h-9 rounded-xl bg-[#FBD356]/60 text-[#61340E] flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <p className="font-marca text-3xl text-[#61340E] mt-3">
            ${(datos.kpis.ticket_promedio_centavos / 100).toFixed(2)}
          </p>
          <p className="text-xs text-[#875C38] mt-1">
            {datos.kpis.productos_activos} productos activos en carta
          </p>
        </div>

        <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-[#875C38]">Alertas Inventario</span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                datos.insumos_bajos.length > 0
                  ? "bg-[#BB1F34] text-[#FFFFFF]"
                  : "bg-[#7DCBE3]/35 text-[#61340E]"
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <p className="font-marca text-3xl text-[#61340E] mt-3">{datos.insumos_bajos.length}</p>
          <Link
            href="/gestion/inventario"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#BB1F34] hover:underline mt-1"
          >
            Revisar stock e insumos <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Fila intermedia: Top Productos + Desglose por Método de Pago */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top 5 Productos Más Vendidos */}
        <div className="lg:col-span-7 bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-marca text-xl text-[#61340E] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#BB1F34]" />
              Productos Estrella Más Vendidos
            </h2>
          </div>

          {datos.top_productos.length === 0 ? (
            <p className="text-sm text-[#875C38] py-6 text-center">
              Aún no hay ventas completadas registradas.
            </p>
          ) : (
            <div className="space-y-3">
              {datos.top_productos.map((prod, idx) => {
                const maxUnid = datos.top_productos[0].unidades_vendidas || 1;
                const pct = Math.round((prod.unidades_vendidas / maxUnid) * 100);
                return (
                  <div key={prod.producto_nombre} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#61340E]">
                        #{idx + 1} {prod.producto_nombre}
                      </span>
                      <span className="text-[#875C38] font-semibold">
                        <strong className="text-[#61340E]">{prod.unidades_vendidas}</strong> unid. •{" "}
                        <strong className="text-[#BB1F34]">
                          ${(prod.recaudado_centavos / 100).toFixed(2)}
                        </strong>
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[#D9C090]/35 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#BB1F34]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recaudo por Método de Pago + Configuración de IVA */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-xs space-y-4">
            <h2 className="font-marca text-lg text-[#61340E] flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#BB1F34]" />
              Ingresos por Método de Pago
            </h2>

            {datos.metodos_pago.length === 0 ? (
              <p className="text-xs text-[#875C38]">Sin cobros aprobados todavía.</p>
            ) : (
              <div className="space-y-3">
                {datos.metodos_pago.map((m) => {
                  const pct =
                    totalMetodosCentavos > 0
                      ? Math.round((m.total_centavos / totalMetodosCentavos) * 100)
                      : 0;
                  return (
                    <div key={m.metodo} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold text-[#61340E]">
                        <span className="uppercase">
                          {m.metodo} ({m.cantidad})
                        </span>
                        <span>
                          ${(m.total_centavos / 100).toFixed(2)} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#D9C090]/35 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#61340E]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Parámetro Configurable: IVA */}
          <div className="bg-[#61340E] text-[#FFFFFF] rounded-3xl p-6 shadow-sm space-y-3">
            <h2 className="font-marca text-lg text-[#FBD356] flex items-center gap-2">
              <Settings className="w-5 h-5" />
              Configuración Tributaria (IVA)
            </h2>
            <p className="text-xs text-[#FFFFFF]/80">
              Ajusta el porcentaje de IVA que el Punto de Venta calcula automáticamente en cada factura.
            </p>
            <form onSubmit={actualizarIva} className="flex items-center gap-2.5 pt-1">
              <input
                type="number"
                step="0.5"
                min="0"
                max="30"
                required
                value={ivaInput}
                onChange={(e) => setIvaInput(e.target.value)}
                className="w-24 px-3 py-2 rounded-xl bg-[#FFFFFF] text-[#61340E] font-marca text-base text-center"
              />
              <span className="font-bold text-[#FBD356]">%</span>
              <button
                type="submit"
                disabled={guardandoIva}
                className="ml-auto px-4 py-2 rounded-xl bg-[#FBD356] hover:bg-[#BB1F34] text-[#61340E] hover:text-[#FFFFFF] font-bold text-xs transition-colors cursor-pointer"
              >
                {guardandoIva ? "Guardando..." : "Guardar IVA"}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Últimas Facturas Emitidas */}
      <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-[#D9C090] flex items-center justify-between">
          <h2 className="font-marca text-lg text-[#61340E]">Últimos Comprobantes Registrados</h2>
          <Link
            href="/gestion/facturas"
            className="text-xs font-bold text-[#BB1F34] hover:underline"
          >
            Ver todas las facturas →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#D9C090]/30 text-[#61340E] uppercase">
                <th className="py-3 px-4">Factura</th>
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Cajero</th>
                <th className="py-3 px-4">Método</th>
                <th className="py-3 px-4">Total</th>
                <th className="py-3 px-4">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9C090]/50">
              {datos.ultimas_ventas.map((v) => (
                <tr key={v.numero_secuencial}>
                  <td className="py-3 px-4 font-mono font-bold text-[#61340E]">
                    {v.numero_secuencial}
                  </td>
                  <td className="py-3 px-4 text-[#61340E]">{v.cliente_nombre}</td>
                  <td className="py-3 px-4 text-[#875C38]">{v.cajero_nombre}</td>
                  <td className="py-3 px-4 uppercase font-semibold text-[#61340E]">
                    {v.metodo_pago}
                  </td>
                  <td className="py-3 px-4 font-bold text-[#BB1F34]">
                    ${(v.total_centavos / 100).toFixed(2)}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        v.estado === "emitida"
                          ? "bg-[#7DCBE3]/40 text-[#61340E]"
                          : "bg-[#BB1F34] text-[#FFFFFF]"
                      }`}
                    >
                      {v.estado === "emitida" ? "Emitida" : "Anulada"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}