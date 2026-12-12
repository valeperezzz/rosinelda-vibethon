"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Package,
  AlertTriangle,
  Plus,
  ArrowDownCircle,
  ArrowUpCircle,
  RotateCcw,
  ChefHat,
  History,
  Trash2,
  X,
  CheckCircle2,
} from "lucide-react";

interface Insumo {
  id: number;
  nombre: string;
  unidad: string;
  stock_actual: number;
  stock_minimo: number;
}

interface Movimiento {
  id: number;
  insumo_id: number;
  insumo_nombre: string;
  unidad: string;
  tipo: "entrada" | "salida_venta" | "reversion_anulacion";
  cantidad: number;
  motivo: string;
  usuario_nombre: string;
  fecha: string;
}

interface Producto {
  id: number;
  nombre: string;
  categoria: string;
  imagen_url: string;
  activo: boolean;
}

interface RecetaItem {
  id: number;
  producto_id: number;
  insumo_id: number;
  cantidad_requerida: number;
  insumo_nombre: string;
  insumo_unidad: string;
  stock_actual: number;
}

export default function InventarioPage() {
  const router = useRouter();
  const [pestana, setPestana] = useState<"insumos" | "recetas" | "kardex">("insumos");
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [recetas, setRecetas] = useState<RecetaItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  // Modal Ingreso de Mercadería
  const [modalIngreso, setModalIngreso] = useState<Insumo | null>(null);
  const [cantIngreso, setCantIngreso] = useState("");
  const [motivoIngreso, setMotivoIngreso] = useState("Compra de reposición a proveedor");
  const [guardandoIngreso, setGuardandoIngreso] = useState(false);

  // Modal Nuevo Insumo
  const [modalNuevoInsumo, setModalNuevoInsumo] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevaUnidad, setNuevaUnidad] = useState("g");
  const [nuevoStock, setNuevoStock] = useState("");
  const [nuevoMinimo, setNuevoMinimo] = useState("");
  const [guardandoInsumo, setGuardandoInsumo] = useState(false);

  // Editor de Recetas
  const [productoSeleccionado, setProductoSeleccionado] = useState<number>(0);
  const [insumoRecetaId, setInsumoRecetaId] = useState<number>(0);
  const [cantReceta, setCantReceta] = useState("");
  const [guardandoReceta, setGuardandoReceta] = useState(false);

  const cargarTodo = async () => {
    setCargando(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();
      if (!meData.usuario || meData.usuario.rol !== "admin") {
        router.push("/gestion/pos");
        return;
      }

      const [invRes, prodRes, recRes] = await Promise.all([
        fetch("/api/insumos"),
        fetch("/api/productos"),
        fetch("/api/recetas"),
      ]);

      const invData = await invRes.json();
      const prodData = await prodRes.json();
      const recData = await recRes.json();

      if (!invRes.ok) throw new Error(invData.error || "Error cargando insumos.");

      const listaInsumos: Insumo[] = invData.insumos || [];
      const listaProds: Producto[] = prodData.productos || [];

      setInsumos(listaInsumos);
      setMovimientos(invData.movimientos || []);
      setProductos(listaProds);
      setRecetas(recData.recetas || []);

      if (listaProds.length > 0 && productoSeleccionado === 0) {
        setProductoSeleccionado(listaProds[0].id);
      }
      if (listaInsumos.length > 0 && insumoRecetaId === 0) {
        setInsumoRecetaId(listaInsumos[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de conexión.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  const mostrarAviso = (texto: string) => {
    setMensaje(texto);
    setTimeout(() => setMensaje(""), 3500);
  };

  const registrarIngreso = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalIngreso) return;
    setGuardandoIngreso(true);
    setError("");

    try {
      const res = await fetch("/api/insumos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          insumo_id: modalIngreso.id,
          cantidad: parseFloat(cantIngreso),
          motivo: motivoIngreso,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo registrar el ingreso.");

      setModalIngreso(null);
      setCantIngreso("");
      mostrarAviso(`Ingreso registrado para ${modalIngreso.nombre}.`);
      await cargarTodo();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error registrando ingreso.");
    } finally {
      setGuardandoIngreso(false);
    }
  };

  const crearInsumo = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardandoInsumo(true);
    setError("");

    try {
      const res = await fetch("/api/insumos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nuevoNombre,
          unidad: nuevaUnidad,
          stock_actual: parseFloat(nuevoStock) || 0,
          stock_minimo: parseFloat(nuevoMinimo) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo crear el insumo.");

      setModalNuevoInsumo(false);
      setNuevoNombre("");
      setNuevoStock("");
      setNuevoMinimo("");
      mostrarAviso("Nuevo insumo agregado al inventario.");
      await cargarTodo();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando insumo.");
    } finally {
      setGuardandoInsumo(false);
    }
  };

  const guardarIngredienteReceta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productoSeleccionado || !insumoRecetaId) return;
    setGuardandoReceta(true);
    setError("");

    try {
      const res = await fetch("/api/recetas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          producto_id: productoSeleccionado,
          insumo_id: insumoRecetaId,
          cantidad_requerida: parseFloat(cantReceta),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar en la receta.");

      setCantReceta("");
      mostrarAviso("Receta actualizada correctamente.");
      await cargarTodo();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando receta.");
    } finally {
      setGuardandoReceta(false);
    }
  };

  const quitarIngredienteReceta = async (recetaId: number) => {
    try {
      const res = await fetch("/api/recetas", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: recetaId }),
      });
      if (!res.ok) throw new Error("No se pudo eliminar el ingrediente.");
      await cargarTodo();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error eliminando ingrediente.");
    }
  };

  const insumosBajos = insumos.filter((i) => i.stock_actual <= i.stock_minimo);
  const prodActual = productos.find((p) => p.id === productoSeleccionado);
  const recetasProdActual = recetas.filter((r) => r.producto_id === productoSeleccionado);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-sm">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold uppercase">
            <Package className="w-3.5 h-3.5" /> Módulo 5 • Inventario & Recetas
          </span>
          <h1 className="font-marca text-2xl md:text-3xl text-[#61340E] mt-1">
            Control de Insumos y Recetas
          </h1>
          <p className="text-sm text-[#875C38]">
            Cada venta descuenta automáticamente los insumos configurados en la receta del producto.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError("");
            setModalNuevoInsumo(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold shadow-md transition-colors cursor-pointer text-sm"
        >
          <Plus className="w-5 h-5" />
          Nuevo Insumo
        </button>
      </div>

      {/* Alerta visual de stock bajo */}
      {insumosBajos.length > 0 && (
        <div className="p-4 rounded-2xl bg-[#BB1F34]/10 border-2 border-[#BB1F34] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-[#BB1F34] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#BB1F34] text-sm">
                Alerta de Stock Bajo ({insumosBajos.length}{" "}
                {insumosBajos.length === 1 ? "insumo requiere reposición" : "insumos requieren reposición"})
              </p>
              <p className="text-xs text-[#61340E] mt-0.5">
                {insumosBajos
                  .map((i) => `${i.nombre} (${i.stock_actual} / mín. ${i.stock_minimo} ${i.unidad})`)
                  .join(" • ")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setModalIngreso(insumosBajos[0]);
              setCantIngreso("");
            }}
            className="px-4 py-2 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] text-xs font-bold shrink-0 cursor-pointer"
          >
            Reponer Ahora
          </button>
        </div>
      )}

      {mensaje && (
        <div className="p-4 rounded-2xl bg-[#7DCBE3]/30 border border-[#7DCBE3] text-[#61340E] font-semibold text-sm">
          {mensaje}
        </div>
      )}

      {error && !modalIngreso && !modalNuevoInsumo && (
        <div className="p-4 rounded-2xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] font-semibold text-sm">
          {error}
        </div>
      )}

      {/* Navegación por pestañas */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setPestana("insumos")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
            pestana === "insumos"
              ? "bg-[#61340E] text-[#FBD356]"
              : "bg-[#FFFFFF] text-[#61340E] border border-[#D9C090] hover:bg-[#D9C090]/40"
          }`}
        >
          <Package className="w-4 h-4" />
          Stock e Insumos ({insumos.length})
        </button>

        <button
          type="button"
          onClick={() => setPestana("recetas")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
            pestana === "recetas"
              ? "bg-[#61340E] text-[#FBD356]"
              : "bg-[#FFFFFF] text-[#61340E] border border-[#D9C090] hover:bg-[#D9C090]/40"
          }`}
        >
          <ChefHat className="w-4 h-4" />
          Recetas por Producto
        </button>

        <button
          type="button"
          onClick={() => setPestana("kardex")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
            pestana === "kardex"
              ? "bg-[#61340E] text-[#FBD356]"
              : "bg-[#FFFFFF] text-[#61340E] border border-[#D9C090] hover:bg-[#D9C090]/40"
          }`}
        >
          <History className="w-4 h-4" />
          Historial de Movimientos ({movimientos.length})
        </button>
      </div>

      {cargando ? (
        <div className="h-64 rounded-3xl bg-[#FFFFFF] border border-[#D9C090] animate-pulse" />
      ) : pestana === "insumos" ? (
        /* PESTAÑA 1: STOCK E INSUMOS */
        <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#61340E] text-[#FBD356] text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-5">Insumo / Materia Prima</th>
                  <th className="py-3.5 px-4">Stock Actual</th>
                  <th className="py-3.5 px-4">Stock Mínimo</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9C090]/50 text-sm">
                {insumos.map((item) => {
                  const bajo = item.stock_actual <= item.stock_minimo;
                  return (
                    <tr
                      key={item.id}
                      className={bajo ? "bg-[#BB1F34]/5" : "hover:bg-[#D9C090]/15"}
                    >
                      <td className="py-3.5 px-5 font-bold text-[#61340E]">{item.nombre}</td>
                      <td className="py-3.5 px-4 font-marca text-base text-[#61340E]">
                        {item.stock_actual} <span className="text-xs font-sans text-[#875C38]">{item.unidad}</span>
                      </td>
                      <td className="py-3.5 px-4 text-[#875C38]">
                        {item.stock_minimo} {item.unidad}
                      </td>
                      <td className="py-3.5 px-4">
                        {bajo ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold">
                            <AlertTriangle className="w-3.5 h-3.5" /> Stock Bajo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7DCBE3]/40 text-[#61340E] text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Óptimo
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setError("");
                            setModalIngreso(item);
                            setCantIngreso("");
                            setMotivoIngreso("Compra de reposición a proveedor");
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FBD356] hover:bg-[#FBD356]/80 text-[#61340E] text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Ingresar Mercadería
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : pestana === "recetas" ? (
        /* PESTAÑA 2: RECETAS POR PRODUCTO */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Selector de producto */}
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-sm space-y-4">
            <h2 className="font-marca text-lg text-[#61340E]">1. Elige un Producto</h2>
            <select
              value={productoSeleccionado}
              onChange={(e) => setProductoSeleccionado(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm font-semibold text-[#61340E] bg-[#FFFFFF]"
            >
              {productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({p.categoria}) {!p.activo ? "[Inactivo]" : ""}
                </option>
              ))}
            </select>

            {prodActual && (
              <div className="p-3.5 rounded-2xl bg-[#D9C090]/20 border border-[#D9C090] flex items-center gap-3">
                <img
                  src={prodActual.imagen_url}
                  alt={prodActual.nombre}
                  className="w-16 h-16 rounded-xl object-cover bg-[#FFFFFF] border border-[#D9C090] shrink-0"
                />
                <div>
                  <span className="text-[11px] font-bold uppercase text-[#BB1F34]">
                    {prodActual.categoria}
                  </span>
                  <p className="font-marca text-base text-[#61340E] leading-tight">
                    {prodActual.nombre}
                  </p>
                  <p className="text-xs text-[#875C38] mt-0.5">
                    {recetasProdActual.length} insumos configurados
                  </p>
                </div>
              </div>
            )}

            {/* Formulario agregar ingrediente */}
            <form onSubmit={guardarIngredienteReceta} className="pt-3 border-t border-[#D9C090] space-y-3">
              <h3 className="font-marca text-base text-[#61340E]">2. Agregar / Actualizar Insumo</h3>

              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Insumo
                </label>
                <select
                  value={insumoRecetaId}
                  onChange={(e) => setInsumoRecetaId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border-2 border-[#D9C090] text-sm bg-[#FFFFFF]"
                >
                  {insumos.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre} ({i.unidad})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Cantidad que consume por unidad vendida
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={cantReceta}
                  onChange={(e) => setCantReceta(e.target.value)}
                  placeholder="Ej. 100"
                  className="w-full px-3 py-2 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={guardandoReceta}
                className="w-full py-2.5 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold text-sm cursor-pointer transition-colors"
              >
                {guardandoReceta ? "Guardando..." : "Guardar en Receta"}
              </button>
            </form>
          </div>

          {/* Lista de ingredientes de la receta seleccionada */}
          <div className="lg:col-span-2 bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-sm">
            <h2 className="font-marca text-xl text-[#61340E] mb-1">
              Insumos consumidos por: {prodActual?.nombre}
            </h2>
            <p className="text-xs text-[#875C38] mb-4">
              Al vender 1 unidad de este producto en caja, el sistema descontará exactamente estas cantidades.
            </p>

            {recetasProdActual.length === 0 ? (
              <div className="p-8 rounded-2xl border-2 border-dashed border-[#D9C090] text-center text-[#875C38] text-sm">
                Este producto aún no tiene insumos asignados en su receta. Agrégalos desde el panel izquierdo.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-[#D9C090] text-xs uppercase text-[#875C38]">
                      <th className="py-2.5 px-3">Insumo</th>
                      <th className="py-2.5 px-3">Consumo por venta</th>
                      <th className="py-2.5 px-3">Stock disponible</th>
                      <th className="py-2.5 px-3 text-right">Quitar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9C090]/50 text-sm">
                    {recetasProdActual.map((rec) => {
                      const alcanza = Math.floor(rec.stock_actual / rec.cantidad_requerida);
                      return (
                        <tr key={rec.id}>
                          <td className="py-3 px-3 font-bold text-[#61340E]">{rec.insumo_nombre}</td>
                          <td className="py-3 px-3 font-semibold text-[#BB1F34]">
                            {rec.cantidad_requerida} {rec.insumo_unidad}
                          </td>
                          <td className="py-3 px-3 text-xs text-[#875C38]">
                            {rec.stock_actual} {rec.insumo_unidad} (alcanza para{" "}
                            <strong className="text-[#61340E]">{alcanza}</strong> unid.)
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => quitarIngredienteReceta(rec.id)}
                              className="p-1.5 rounded-lg text-[#BB1F34] hover:bg-[#BB1F34]/10 cursor-pointer"
                              title="Eliminar de la receta"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* PESTAÑA 3: HISTORIAL DE MOVIMIENTOS (KARDEX) */
        <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#61340E] text-[#FBD356] text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4">Fecha</th>
                  <th className="py-3.5 px-4">Insumo</th>
                  <th className="py-3.5 px-4">Tipo</th>
                  <th className="py-3.5 px-4">Cantidad</th>
                  <th className="py-3.5 px-4">Motivo</th>
                  <th className="py-3.5 px-4">Responsable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9C090]/50 text-sm">
                {movimientos.map((mov) => (
                  <tr key={mov.id} className="hover:bg-[#D9C090]/15">
                    <td className="py-3 px-4 text-xs text-[#875C38] whitespace-nowrap">
                      {mov.fecha}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#61340E]">{mov.insumo_nombre}</td>
                    <td className="py-3 px-4">
                      {mov.tipo === "entrada" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#7DCBE3]/40 text-[#61340E] text-xs font-bold">
                          <ArrowUpCircle className="w-3.5 h-3.5" /> Entrada
                        </span>
                      ) : mov.tipo === "salida_venta" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#BB1F34]/15 text-[#BB1F34] text-xs font-bold">
                          <ArrowDownCircle className="w-3.5 h-3.5" /> Venta
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold">
                          <RotateCcw className="w-3.5 h-3.5" /> Devolución
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#61340E]">
                      {mov.tipo === "salida_venta" ? "-" : "+"}
                      {mov.cantidad} {mov.unidad}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#61340E]">{mov.motivo}</td>
                    <td className="py-3 px-4 text-xs text-[#875C38]">{mov.usuario_nombre}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: INGRESO DE MERCADERÍA */}
      {modalIngreso && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-marca text-xl text-[#61340E]">Ingreso de Mercadería</h2>
              <button
                type="button"
                onClick={() => setModalIngreso(null)}
                className="p-1.5 rounded-lg hover:bg-[#D9C090]/40 text-[#61340E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#D9C090]/25 mb-4 text-sm">
              <p className="font-bold text-[#61340E]">{modalIngreso.nombre}</p>
              <p className="text-xs text-[#875C38]">
                Stock actual: <strong>{modalIngreso.stock_actual} {modalIngreso.unidad}</strong> (Mínimo: {modalIngreso.stock_minimo} {modalIngreso.unidad})
              </p>
            </div>

            <form onSubmit={registrarIngreso} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Cantidad que ingresa ({modalIngreso.unidad})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={cantIngreso}
                  onChange={(e) => setCantIngreso(e.target.value)}
                  placeholder="Ej. 1000"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Motivo / Referencia de compra
                </label>
                <input
                  type="text"
                  required
                  value={motivoIngreso}
                  onChange={(e) => setMotivoIngreso(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] text-xs font-semibold">
                  {error}
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalIngreso(null)}
                  className="flex-1 py-2.5 rounded-xl border-2 border-[#D9C090] text-[#61340E] font-bold text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoIngreso}
                  className="flex-1 py-2.5 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold text-sm cursor-pointer"
                >
                  {guardandoIngreso ? "Registrando..." : "Confirmar Ingreso"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NUEVO INSUMO */}
      {modalNuevoInsumo && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-marca text-xl text-[#61340E]">Crear Nuevo Insumo</h2>
              <button
                type="button"
                onClick={() => setModalNuevoInsumo(false)}
                className="p-1.5 rounded-lg hover:bg-[#D9C090]/40 text-[#61340E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={crearInsumo} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Nombre del insumo
                </label>
                <input
                  type="text"
                  required
                  value={nuevoNombre}
                  onChange={(e) => setNuevoNombre(e.target.value)}
                  placeholder="Ej. Salsa de Mora Artesanal"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Unidad de medida
                </label>
                <select
                  value={nuevaUnidad}
                  onChange={(e) => setNuevaUnidad(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] text-sm bg-[#FFFFFF]"
                >
                  <option value="g">Gramos (g)</option>
                  <option value="ml">Mililitros (ml)</option>
                  <option value="unidades">Unidades</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                    Stock inicial
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={nuevoStock}
                    onChange={(e) => setNuevoStock(e.target.value)}
                    placeholder="1000"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                    Stock mínimo (alerta)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={nuevoMinimo}
                    onChange={(e) => setNuevoMinimo(e.target.value)}
                    placeholder="250"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] text-sm"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] text-xs font-semibold">
                  {error}
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalNuevoInsumo(false)}
                  className="flex-1 py-2.5 rounded-xl border-2 border-[#D9C090] text-[#61340E] font-bold text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoInsumo}
                  className="flex-1 py-2.5 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold text-sm cursor-pointer"
                >
                  {guardandoInsumo ? "Creando..." : "Guardar Insumo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}