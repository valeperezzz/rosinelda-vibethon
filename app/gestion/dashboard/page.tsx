"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  DollarSign,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Settings,
  Award,
  CreditCard,
  ArrowRight,
  RefreshCw,
  Calendar,
  Snowflake,
  Sparkles,
} from "lucide-react";

interface DashboardData {
  fecha_hoy: string;
  fecha_seleccionada: string;
  intervalo: "dia" | "semana" | "mes";
  ingresos: {
    hoy_centavos: number;
    iva_centavos: number;
    ventas_count: number;
    ticket_promedio_centavos: number;
    ayer_centavos: number;
    semana_anterior_centavos: number;
    variacion_diaria_pct: number;
    variacion_semanal_pct: number;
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
  baja_rotacion: {
    id: number;
    nombre: string;
    categoria: string;
    precio_centavos: number;
    unidades_30d: number;
  }[];
  insumos_bajos: {
    id: number;
    nombre: string;
    unidad: string;
    stock_actual: number;
    stock_minimo: number;
  }[];
  sobrestock_fruta: {
    id: number;
    nombre: string;
    unidad: string;
    stock_actual: number;
    stock_minimo: number;
    consumo_hoy: number;
    dias_cobertura: number;
  }[];
  iva_porcentaje: number;
}

function fechaEcuadorHoy(): string {
  const ahora = new Date(Date.now() - 5 * 60 * 60 * 1000);
  return ahora.toISOString().slice(0, 10);
}

export default function PanelGerencialPage() {
  const router = useRouter();
  const [datos, setDatos] = useState<DashboardData | null>(null);
  const [cargando, setCargando] = useState(true);
  const [fechaFiltro, setFechaFiltro] = useState(fechaEcuadorHoy);
  const [intervaloTop, setIntervaloTop] = useState<"dia" | "semana" | "mes">("dia");
  const [ivaInput, setIvaInput] = useState("15");
  const [guardandoIva, setGuardandoIva] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const cargarDashboard = async (fecha = fechaFiltro, intervalo = intervaloTop) => {
    setCargando(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();
      if (!meData.usuario || meData.usuario.rol !== "admin") {
        router.push("/gestion/pos");
        return;
      }

      const params = new URLSearchParams({ fecha, intervalo });
      const res = await fetch(`/api/dashboard?${params.toString()}`);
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
    cargarDashboard(fechaFiltro, intervaloTop);
  }, [fechaFiltro, intervaloTop]);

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
      await cargarDashboard(fechaFiltro, intervaloTop);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando IVA.");
    } finally {
      setGuardandoIva(false);
    }
  };

  if (cargando && !datos) {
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

  if (!datos) return null;

  const totalMetodosCentavos = datos.metodos_pago.reduce((acc, m) => acc + m.total_centavos, 0);
  const esHoy = fechaFiltro === datos.fecha_hoy;
  const varSemanal = datos.ingresos.variacion_semanal_pct;
  const varDiaria = datos.ingresos.variacion_diaria_pct;

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Encabezado Principal */}
      <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold uppercase">
            <BarChart3 className="w-3.5 h-3.5" /> Inteligencia Financiera • La Rosinelda
          </span>
          <h1 className="font-marca text-2xl md:text-3xl text-[#61340E] mt-1">
            Panel Gerencial
          </h1>
          <p className="text-sm text-[#875C38]">
            Monitoreo financiero diario y análisis general del negocio en tiempo real.
          </p>
        </div>

        <button
          type="button"
          onClick={() => cargarDashboard(fechaFiltro, intervaloTop)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Actualizar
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

      {/* SECCIÓN 1: INFORMACIÓN DEL DÍA */}
      <section className="space-y-4">
        <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-marca text-xl text-[#61340E]">Información del día</h2>
            <p className="text-xs text-[#875C38]">
              {esHoy
                ? `Mostrando ingresos, comparativa, ticket promedio y formas de pago de hoy (${fechaFiltro}).`
                : `Mostrando métricas diarias del ${fechaFiltro}.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FAF6EE] border-2 border-[#D9C090]">
              <Calendar className="w-4 h-4 text-[#BB1F34]" />
              <input
                type="date"
                value={fechaFiltro}
                max={datos.fecha_hoy}
                onChange={(e) => setFechaFiltro(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#61340E] focus:outline-none cursor-pointer"
              />
            </div>

            {!esHoy && (
              <button
                type="button"
                onClick={() => setFechaFiltro(datos.fecha_hoy)}
                className="px-3 py-2 rounded-xl bg-[#FBD356] hover:bg-[#FBD356]/80 text-[#61340E] text-xs font-bold cursor-pointer"
              >
                Volver a Hoy
              </button>
            )}
          </div>
        </div>

        {/* 4 Tarjetas KPI del Día + Alerta de Stock */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#875C38]">
                Ingresos {esHoy ? "(Hoy)" : `(${fechaFiltro})`}
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#BB1F34]/10 text-[#BB1F34] flex items-center justify-center">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
            <p className="font-marca text-3xl text-[#BB1F34] mt-3">
              ${(datos.ingresos.hoy_centavos / 100).toFixed(2)}
            </p>
            <p className="text-xs text-[#875C38] mt-1">
              {datos.ingresos.ventas_count} ventas • IVA ${(datos.ingresos.iva_centavos / 100).toFixed(2)}
            </p>
          </div>

          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#875C38]">Crecimiento Semanal</span>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  varSemanal >= 0
                    ? "bg-[#7DCBE3]/35 text-[#61340E]"
                    : "bg-[#BB1F34]/15 text-[#BB1F34]"
                }`}
              >
                {varSemanal >= 0 ? (
                  <TrendingUp className="w-5 h-5" />
                ) : (
                  <TrendingDown className="w-5 h-5" />
                )}
              </div>
            </div>
            <p
              className={`font-marca text-3xl mt-3 ${
                varSemanal >= 0 ? "text-[#61340E]" : "text-[#BB1F34]"
              }`}
            >
              {varSemanal >= 0 ? `+${varSemanal}%` : `${varSemanal}%`}
            </p>
            <p className="text-xs text-[#875C38] mt-1">
              Vs. hace 7 días (${(datos.ingresos.semana_anterior_centavos / 100).toFixed(2)}) • Ayer:{" "}
              {varDiaria >= 0 ? `+${varDiaria}%` : `${varDiaria}%`}
            </p>
          </div>

          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#875C38]">Ticket Promedio</span>
              <div className="w-9 h-9 rounded-xl bg-[#FBD356]/60 text-[#61340E] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
            </div>
            <p className="font-marca text-3xl text-[#61340E] mt-3">
              ${(datos.ingresos.ticket_promedio_centavos / 100).toFixed(2)}
            </p>
            <p className="text-xs text-[#875C38] mt-1">
              Promedio por comprobante en la fecha elegida
            </p>
          </div>

          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#875C38]">Alertas de Stock</span>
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
              Revisar inventario e insumos <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Ingresos por Forma de Pago (del día seleccionado) */}
        <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-marca text-lg text-[#61340E] flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#BB1F34]" />
              Ingresos por Forma de Pago ({esHoy ? "Hoy" : fechaFiltro})
            </h3>
          </div>

          {datos.metodos_pago.length === 0 ? (
            <p className="text-xs text-[#875C38]">Sin cobros aprobados en la fecha seleccionada.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {datos.metodos_pago.map((m) => {
                const pct =
                  totalMetodosCentavos > 0
                    ? Math.round((m.total_centavos / totalMetodosCentavos) * 100)
                    : 0;
                return (
                  <div
                    key={m.metodo}
                    className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#D9C090] space-y-2"
                  >
                    <div className="flex justify-between text-xs font-bold text-[#61340E]">
                      <span className="uppercase">
                        {m.metodo} ({m.cantidad})
                      </span>
                      <span>
                        ${(m.total_centavos / 100).toFixed(2)} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#D9C090]/40 overflow-hidden">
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
      </section>

      {/* SECCIÓN 2: PANEL GENERAL */}
      <section className="space-y-4">
        <div className="border-b-2 border-[#D9C090] pb-2">
          <h2 className="font-marca text-xl text-[#61340E]">Panel General</h2>
          <p className="text-xs text-[#875C38]">
            Rendimiento de productos, configuración tributaria y rotación de inventario.
          </p>
        </div>

        {/* Productos Más Vendidos + Configuración Tributaria (IVA) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="font-marca text-xl text-[#61340E] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#BB1F34]" />
                Productos Más Vendidos
              </h3>

              <div className="inline-flex p-1 rounded-xl bg-[#FAF6EE] border border-[#D9C090]">
                {(
                  [
                    { id: "dia", label: "Día" },
                    { id: "semana", label: "Semana" },
                    { id: "mes", label: "Mes" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setIntervaloTop(tab.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      intervaloTop === tab.id
                        ? "bg-[#BB1F34] text-[#FFFFFF]"
                        : "text-[#61340E] hover:bg-[#FBD356]/50"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {datos.top_productos.length === 0 ? (
              <p className="text-sm text-[#875C38] py-8 text-center">
                No hay ventas registradas en este intervalo ({intervaloTop}).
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

          <div className="lg:col-span-5">
            <div className="bg-[#61340E] text-[#FFFFFF] rounded-3xl p-6 shadow-sm space-y-4 h-full flex flex-col justify-center">
              <h3 className="font-marca text-lg text-[#FBD356] flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Configuración Tributaria (IVA)
              </h3>
              <p className="text-xs text-[#FFFFFF]/85 leading-relaxed">
                Ajusta el porcentaje de IVA aplicado automáticamente en cada factura emitida en el
                Punto de Venta.
              </p>
              <form onSubmit={actualizarIva} className="flex items-center gap-2.5 pt-2">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="30"
                  required
                  value={ivaInput}
                  onChange={(e) => setIvaInput(e.target.value)}
                  className="w-24 px-3 py-2.5 rounded-xl bg-[#FFFFFF] text-[#61340E] font-marca text-base text-center"
                />
                <span className="font-bold text-[#FBD356]">%</span>
                <button
                  type="submit"
                  disabled={guardandoIva}
                  className="ml-auto px-4 py-2.5 rounded-xl bg-[#FBD356] hover:bg-[#BB1F34] text-[#61340E] hover:text-[#FFFFFF] font-bold text-xs transition-colors cursor-pointer"
                >
                  {guardandoIva ? "Guardando..." : "Guardar IVA"}
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Ranking de Baja Rotación (Últimos 30 días) + Alerta de Sobrestock de Fruta Fresca (Hoy) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-xs space-y-4">
            <div>
              <h3 className="font-marca text-lg text-[#61340E] flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-[#BB1F34]" />
                Ranking de Baja Rotación (Últimos 30 días)
              </h3>
              <p className="text-xs text-[#875C38]">
                Productos activos con menor movimiento: candidatos ideales para combos promocionales.
              </p>
            </div>

            {datos.baja_rotacion.length === 0 ? (
              <p className="text-xs text-[#875C38]">No hay productos activos para analizar.</p>
            ) : (
              <div className="divide-y divide-[#D9C090]/50">
                {datos.baja_rotacion.map((prod) => (
                  <div
                    key={prod.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#61340E]">{prod.nombre}</p>
                      <p className="text-[11px] text-[#875C38]">
                        {prod.categoria} • ${(prod.precio_centavos / 100).toFixed(2)}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold ${
                        prod.unidades_30d === 0
                          ? "bg-[#BB1F34]/15 text-[#BB1F34]"
                          : "bg-[#FBD356]/60 text-[#61340E]"
                      }`}
                    >
                      {prod.unidades_30d} vend.
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-xs space-y-4">
            <div>
              <h3 className="font-marca text-lg text-[#61340E] flex items-center gap-2">
                <Snowflake className="w-5 h-5 text-[#7DCBE3]" />
                Alerta de Sobrestock de Fruta Fresca (Hoy)
              </h3>
              <p className="text-xs text-[#875C38]">
                Insumos frutales con cobertura superior a 15 días según su consumo de hoy.
              </p>
            </div>

            {datos.sobrestock_fruta.length === 0 ? (
              <div className="p-4 rounded-2xl bg-[#7DCBE3]/20 text-xs text-[#61340E] font-medium">
                Inventario de fruta fresca equilibrado según el movimiento de hoy.
              </div>
            ) : (
              <div className="space-y-2.5">
                {datos.sobrestock_fruta.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl bg-[#FAF6EE] border border-[#D9C090] flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#61340E]">{item.nombre}</p>
                      <p className="text-[11px] text-[#875C38]">
                        Stock: <strong>{item.stock_actual} {item.unidad}</strong> • Consumo hoy:{" "}
                        <strong>{item.consumo_hoy} {item.unidad}</strong>
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#FBD356] text-[#61340E] font-bold whitespace-nowrap">
                      {item.dias_cobertura >= 999
                        ? "Sin salida hoy"
                        : `~${item.dias_cobertura} días stock`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}