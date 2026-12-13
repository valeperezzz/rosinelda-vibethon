"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IceCream,
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Tag,
  X,
  Check,
  AlertCircle,
  Layers,
  Image as ImageIcon,
} from "lucide-react";

interface RecetaItem {
  insumo_id: number;
  insumo_nombre?: string;
  unidad?: string;
  cantidad_requerida: number;
}

interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  categoria: string;
  precio_centavos: number;
  imagen_url: string;
  activo: boolean;
  receta?: RecetaItem[];
}

interface InsumoOption {
  id: number;
  nombre: string;
  unidad: string;
  stock_actual: number;
}

const CATEGORIAS_BASE = [
  "Helados",
  "Copas",
  "Cafetería y Sal",
  "Bebidas",
  "Extras",
];

async function leerJsonSeguro(res: Response) {
  const texto = await res.text();
  if (!texto) return {};
  try {
    return JSON.parse(texto);
  } catch {
    return {};
  }
}

export default function CatalogoPage() {
  const router = useRouter();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [insumosDisponibles, setInsumosDisponibles] = useState<InsumoOption[]>([]);
  const [esAdmin, setEsAdmin] = useState(false);
  const [cargando, setCargando] = useState(true);

  const [busqueda, setBusqueda] = useState("");
  const [categoriaActiva, setCategoriaActiva] = useState("Todas");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | "activos" | "inactivos">("todos");

  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  // Estado del modal de creación / edición
  const [modalAbierto, setModalAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);

  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [categoria, setCategoria] = useState("Helados");
  const [precioDolares, setPrecioDolares] = useState("");
  const [imagenUrl, setImagenUrl] = useState("");
  const [activo, setActivo] = useState(true);
  const [recetaForm, setRecetaForm] = useState<RecetaItem[]>([]);

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const [meRes, prodRes, invRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/productos"),
        fetch("/api/inventario"),
      ]);

      const meData = await leerJsonSeguro(meRes);
      if (!meData.usuario) {
        router.push("/login");
        return;
      }
      setEsAdmin(meData.usuario.rol === "admin");

      const prodData = await leerJsonSeguro(prodRes);
      const listaCruda = Array.isArray(prodData.productos)
        ? prodData.productos
        : Array.isArray(prodData)
          ? prodData
          : [];

      const normalizados: Producto[] = listaCruda.map((p: Record<string, unknown>) => {
        const precioCent =
          typeof p.precio_centavos === "number"
            ? p.precio_centavos
            : Math.round(Number(p.precio || 0) * 100);

        return {
          id: Number(p.id),
          nombre: String(p.nombre || ""),
          descripcion: String(p.descripcion || ""),
          categoria: String(p.categoria || "Helados").trim() || "Helados",
          precio_centavos: precioCent,
          imagen_url: String(p.imagen_url || ""),
          activo: p.activo === true || Number(p.activo) === 1,
          receta: Array.isArray(p.receta) ? (p.receta as RecetaItem[]) : [],
        };
      });

      setProductos(normalizados);

      const invData = await leerJsonSeguro(invRes);
      if (Array.isArray(invData.insumos)) {
        setInsumosDisponibles(
          invData.insumos.map((i: Record<string, unknown>) => ({
            id: Number(i.id),
            nombre: String(i.nombre || ""),
            unidad: String(i.unidad || "unid"),
            stock_actual: Number(i.stock_actual || 0),
          }))
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar el catálogo.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  // Combina siempre las categorías base ("Helados", "Copas", "Cafetería y Sal", "Bebidas", "Extras")
  // más cualquier otra categoría existente en la base de datos.
  const categoriasFiltro = useMemo(() => {
    const setCategorias = new Set<string>(CATEGORIAS_BASE);
    for (const prod of productos) {
      if (prod.categoria) {
        setCategorias.add(prod.categoria);
      }
    }
    return ["Todas", ...Array.from(setCategorias)];
  }, [productos]);

  const conteoPorCategoria = useMemo(() => {
    const mapa: Record<string, number> = { Todas: productos.length };
    for (const prod of productos) {
      mapa[prod.categoria] = (mapa[prod.categoria] || 0) + 1;
    }
    return mapa;
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return productos.filter((p) => {
      const coincideCategoria =
        categoriaActiva === "Todas" ||
        p.categoria.toLowerCase() === categoriaActiva.toLowerCase();

      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "activos" && p.activo) ||
        (filtroEstado === "inactivos" && !p.activo);

      const coincideTexto =
        !q ||
        p.nombre.toLowerCase().includes(q) ||
        p.descripcion.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q);

      return coincideCategoria && coincideEstado && coincideTexto;
    });
  }, [productos, categoriaActiva, filtroEstado, busqueda]);

  const abrirModalNuevo = () => {
    setEditandoId(null);
    setNombre("");
    setDescripcion("");
    setCategoria(categoriaActiva !== "Todas" ? categoriaActiva : "Helados");
    setPrecioDolares("");
    setImagenUrl("");
    setActivo(true);
    setRecetaForm([]);
    setError("");
    setModalAbierto(true);
  };

  const abrirModalEditar = (prod: Producto) => {
    setEditandoId(prod.id);
    setNombre(prod.nombre);
    setDescripcion(prod.descripcion);
    setCategoria(prod.categoria || "Helados");
    setPrecioDolares((prod.precio_centavos / 100).toFixed(2));
    setImagenUrl(prod.imagen_url);
    setActivo(prod.activo);
    setRecetaForm(
      prod.receta
        ? prod.receta.map((r) => ({
            insumo_id: Number(r.insumo_id),
            insumo_nombre: r.insumo_nombre,
            unidad: r.unidad,
            cantidad_requerida: Number(r.cantidad_requerida),
          }))
        : []
    );
    setError("");
    setModalAbierto(true);
  };

  const agregarFilaReceta = () => {
    if (insumosDisponibles.length === 0) return;
    const primero = insumosDisponibles[0];
    setRecetaForm((prev) => [
      ...prev,
      {
        insumo_id: primero.id,
        insumo_nombre: primero.nombre,
        unidad: primero.unidad,
        cantidad_requerida: 1,
      },
    ]);
  };

  const actualizarFilaReceta = (index: number, insumoId: number, cantidad: number) => {
    const info = insumosDisponibles.find((i) => i.id === insumoId);
    setRecetaForm((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              insumo_id: insumoId,
              insumo_nombre: info?.nombre || item.insumo_nombre,
              unidad: info?.unidad || item.unidad,
              cantidad_requerida: cantidad,
            }
          : item
      )
    );
  };

  const eliminarFilaReceta = (index: number) => {
    setRecetaForm((prev) => prev.filter((_, idx) => idx !== index));
  };

  const guardarProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const precioNum = parseFloat(precioDolares);
    if (!nombre.trim()) {
      setError("Ingresa el nombre del producto.");
      return;
    }
    if (isNaN(precioNum) || precioNum < 0) {
      setError("Ingresa un precio válido en dólares.");
      return;
    }

    const precioCentavos = Math.round(precioNum * 100);
    const recetaValida = recetaForm.filter(
      (r) => Number(r.insumo_id) > 0 && Number(r.cantidad_requerida) > 0
    );

    setGuardando(true);
    try {
      const metodo = editandoId ? "PATCH" : "POST";
      const payload = {
        ...(editandoId ? { id: editandoId } : {}),
        nombre: nombre.trim(),
        descripcion: descripcion.trim(),
        categoria: categoria.trim() || "Helados",
        precio_centavos: precioCentavos,
        precio: Number((precioCentavos / 100).toFixed(2)),
        imagen_url: imagenUrl.trim(),
        activo: activo ? 1 : 0,
        receta: recetaValida,
      };

      const res = await fetch("/api/productos", {
        method: metodo,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await leerJsonSeguro(res);

      if (!res.ok) {
        throw new Error(data.error || "No se pudo guardar el producto.");
      }

      setModalAbierto(false);
      setMensaje(
        editandoId
          ? `Producto "${nombre.trim()}" actualizado correctamente.`
          : `Producto "${nombre.trim()}" agregado al catálogo.`
      );
      setTimeout(() => setMensaje(""), 4000);
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando producto.");
    } finally {
      setGuardando(false);
    }
  };

  const alternarEstado = async (prod: Producto) => {
    setError("");
    try {
      const res = await fetch("/api/productos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: prod.id,
          nombre: prod.nombre,
          descripcion: prod.descripcion,
          categoria: prod.categoria,
          precio_centavos: prod.precio_centavos,
          precio: Number((prod.precio_centavos / 100).toFixed(2)),
          imagen_url: prod.imagen_url,
          activo: prod.activo ? 0 : 1,
          solo_estado: true,
        }),
      });
      const data = await leerJsonSeguro(res);
      if (!res.ok) throw new Error(data.error || "No se pudo cambiar el estado.");

      setMensaje(
        `${prod.nombre} ahora está ${!prod.activo ? "activo en caja" : "oculto del menú"}.`
      );
      setTimeout(() => setMensaje(""), 3500);
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cambiando disponibilidad.");
    }
  };

  const eliminarProducto = async (prod: Producto) => {
    if (!window.confirm(`¿Deseas eliminar "${prod.nombre}" del catálogo?`)) return;
    setError("");
    try {
      const res = await fetch(`/api/productos?id=${prod.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: prod.id }),
      });
      const data = await leerJsonSeguro(res);
      if (!res.ok) throw new Error(data.error || "No se pudo eliminar el producto.");

      setMensaje(`Producto "${prod.nombre}" eliminado.`);
      setTimeout(() => setMensaje(""), 3500);
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error eliminando producto.");
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Encabezado */}
      <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold uppercase">
            <IceCream className="w-3.5 h-3.5" /> Menú y Recetas • La Rosinelda
          </span>
          <h1 className="font-marca text-2xl md:text-3xl text-[#61340E] mt-1">
            Catálogo de Productos
          </h1>
          <p className="text-sm text-[#875C38]">
            Administra helados de paila, copas especiales, cafetería, bebidas y extras disponibles en caja.
          </p>
        </div>

        {esAdmin && (
          <button
            type="button"
            onClick={abrirModalNuevo}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] text-sm font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Producto
          </button>
        )}
      </div>

      {mensaje && (
        <div className="p-4 rounded-2xl bg-[#7DCBE3]/30 border border-[#7DCBE3] text-[#61340E] font-semibold text-sm flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{mensaje}</span>
        </div>
      )}

      {error && !modalAbierto && (
        <div className="p-4 rounded-2xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] font-semibold text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Barra de búsqueda y pestañas de categorías */}
      <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#875C38] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto por nombre, descripción o categoría..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-sm text-[#61340E] placeholder:text-[#875C38]/70 focus:outline-none focus:border-[#BB1F34]"
            />
          </div>

          <div className="inline-flex p-1 rounded-xl bg-[#FAF6EE] border border-[#D9C090] self-start">
            {(
              [
                { id: "todos", label: "Todos" },
                { id: "activos", label: "Activos" },
                { id: "inactivos", label: "Inactivos" },
              ] as const
            ).map((est) => (
              <button
                key={est.id}
                type="button"
                onClick={() => setFiltroEstado(est.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  filtroEstado === est.id
                    ? "bg-[#61340E] text-[#FFFFFF]"
                    : "text-[#61340E] hover:bg-[#FBD356]/50"
                }`}
              >
                {est.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pestañas de categorías (incluye Copas y Extras) */}
        <div className="flex flex-wrap items-center gap-2">
          {categoriasFiltro.map((cat) => {
            const seleccionada = categoriaActiva === cat;
            const cantidad = conteoPorCategoria[cat] || 0;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoriaActiva(cat)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  seleccionada
                    ? "bg-[#BB1F34] text-[#FFFFFF] shadow-xs"
                    : "bg-[#FAF6EE] border border-[#D9C090] text-[#61340E] hover:bg-[#FBD356]/50"
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>{cat === "Copas" ? "Copas Especiales" : cat}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    seleccionada
                      ? "bg-[#FFFFFF]/20 text-[#FFFFFF]"
                      : "bg-[#D9C090]/50 text-[#61340E]"
                  }`}
                >
                  {cantidad}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grilla de productos */}
      {cargando ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-64 rounded-3xl bg-[#FFFFFF] border-2 border-[#D9C090] animate-pulse"
            />
          ))}
        </div>
      ) : productosFiltrados.length === 0 ? (
        <div className="bg-[#FFFFFF] border-2 border-dashed border-[#D9C090] rounded-3xl p-12 text-center space-y-3">
          <IceCream className="w-10 h-10 text-[#BB1F34] mx-auto" />
          <h3 className="font-marca text-lg text-[#61340E]">
            No se encontraron productos en esta vista
          </h3>
          <p className="text-xs text-[#875C38] max-w-md mx-auto">
            Prueba limpiando el buscador, seleccionando la pestaña &ldquo;Todas&rdquo; o agregando un nuevo producto a esta categoría.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {productosFiltrados.map((prod) => (
            <div
              key={prod.id}
              className={`bg-[#FFFFFF] border-2 rounded-3xl overflow-hidden shadow-xs flex flex-col justify-between transition-opacity ${
                prod.activo ? "border-[#D9C090]" : "border-[#D9C090]/60 opacity-75"
              }`}
            >
              <div>
                {/* Imagen o cabecera visual */}
                <div className="relative h-40 bg-[#FAF6EE] border-b border-[#D9C090]/60 flex items-center justify-center overflow-hidden">
                  {prod.imagen_url ? (
                    <img
                      src={prod.imagen_url}
                      alt={prod.nombre}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <IceCream className="w-12 h-12 text-[#D9C090]" />
                  )}

                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-[11px] font-bold shadow-xs">
                    {prod.categoria === "Copas" ? "Copas Especiales" : prod.categoria}
                  </span>

                  <span
                    className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      prod.activo
                        ? "bg-[#7DCBE3] text-[#61340E]"
                        : "bg-[#61340E] text-[#FFFFFF]"
                    }`}
                  >
                    {prod.activo ? "Activo" : "Inactivo"}
                  </span>
                </div>

                {/* Detalle */}
                <div className="p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-marca text-lg text-[#61340E] leading-snug">
                      {prod.nombre}
                    </h3>
                    <span className="font-marca text-xl text-[#BB1F34] shrink-0">
                      ${(prod.precio_centavos / 100).toFixed(2)}
                    </span>
                  </div>

                  <p className="text-xs text-[#875C38] line-clamp-2">
                    {prod.descripcion || "Preparación artesanal de La Rosinelda."}
                  </p>

                  {prod.receta && prod.receta.length > 0 && (
                    <div className="pt-2">
                      <p className="text-[11px] font-bold text-[#61340E] flex items-center gap-1 mb-1">
                        <Layers className="w-3 h-3 text-[#BB1F34]" /> Insumos vinculados:
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {prod.receta.map((r, i) => (
                          <span
                            key={`${prod.id}-rec-${i}`}
                            className="px-2 py-0.5 rounded-md bg-[#FAF6EE] border border-[#D9C090] text-[10px] text-[#61340E]"
                          >
                            {r.insumo_nombre || `Insumo #${r.insumo_id}`} ({r.cantidad_requerida}{" "}
                            {r.unidad || ""})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Acciones */}
              {esAdmin && (
                <div className="px-5 py-3 bg-[#FAF6EE] border-t border-[#D9C090]/60 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => alternarEstado(prod)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#61340E] hover:text-[#BB1F34] cursor-pointer"
                  >
                    {prod.activo ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Ocultar
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" /> Activar
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => abrirModalEditar(prod)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FBD356] hover:bg-[#FBD356]/80 text-[#61340E] text-xs font-bold cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Editar
                    </button>

                    <button
                      type="button"
                      onClick={() => eliminarProducto(prod)}
                      className="p-1.5 rounded-xl bg-[#BB1F34]/10 hover:bg-[#BB1F34] text-[#BB1F34] hover:text-[#FFFFFF] transition-colors cursor-pointer"
                      title="Eliminar producto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal Crear / Editar Producto */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 bg-[#61340E]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-[#D9C090] pb-3">
              <h2 className="font-marca text-xl text-[#61340E]">
                {editandoId ? "Editar Producto" : "Nuevo Producto del Catálogo"}
              </h2>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="p-1.5 rounded-xl hover:bg-[#FAF6EE] text-[#61340E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#BB1F34]/10 border border-[#BB1F34] text-xs font-bold text-[#BB1F34]">
                {error}
              </div>
            )}

            <form onSubmit={guardarProducto} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#61340E] mb-1">
                  Nombre del Producto *
                </label>
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Copa Rosinelda Especial"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-sm text-[#61340E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#61340E] mb-1">
                    Categoría *
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-sm text-[#61340E]"
                  >
                    {CATEGORIAS_BASE.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === "Copas" ? "Copas Especiales (Copas)" : cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-[#61340E] mb-1">
                    Precio Base (USD sin IVA) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={precioDolares}
                    onChange={(e) => setPrecioDolares(e.target.value)}
                    placeholder="3.75"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-sm text-[#61340E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#61340E] mb-1">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ingredientes, presentación o detalles para el cliente..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-sm text-[#61340E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#61340E] mb-1 flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5 text-[#BB1F34]" /> URL de Imagen (opcional)
                </label>
                <input
                  type="text"
                  value={imagenUrl}
                  onChange={(e) => setImagenUrl(e.target.value)}
                  placeholder="/productos/copa-rosinelda.jpg o https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-sm text-[#61340E]"
                />
              </div>

              {/* Receta / Descuento automático de insumos */}
              {insumosDisponibles.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#D9C090] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#61340E]">
                      Receta / Insumos que descuenta al vender
                    </span>
                    <button
                      type="button"
                      onClick={agregarFilaReceta}
                      className="text-xs font-bold text-[#BB1F34] hover:underline cursor-pointer"
                    >
                      + Agregar insumo
                    </button>
                  </div>

                  {recetaForm.length === 0 ? (
                    <p className="text-[11px] text-[#875C38]">
                      Sin insumos vinculados aún.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {recetaForm.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <select
                            value={item.insumo_id}
                            onChange={(e) =>
                              actualizarFilaReceta(
                                idx,
                                Number(e.target.value),
                                item.cantidad_requerida
                              )
                            }
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#D9C090] text-xs text-[#61340E]"
                          >
                            {insumosDisponibles.map((ins) => (
                              <option key={ins.id} value={ins.id}>
                                {ins.nombre} ({ins.unidad})
                              </option>
                            ))}
                          </select>

                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={item.cantidad_requerida}
                            onChange={(e) =>
                              actualizarFilaReceta(
                                idx,
                                item.insumo_id,
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="w-20 px-2 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#D9C090] text-xs text-center text-[#61340E]"
                          />

                          <button
                            type="button"
                            onClick={() => eliminarFilaReceta(idx)}
                            className="p-1.5 text-[#BB1F34] hover:bg-[#BB1F34]/10 rounded-lg cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-bold text-[#61340E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activo}
                  onChange={(e) => setActivo(e.target.checked)}
                  className="rounded accent-[#BB1F34]"
                />
                Producto disponible para la venta en Punto de Venta
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D9C090] text-xs font-bold text-[#61340E] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-5 py-2.5 rounded-xl bg-[#61340E] hover:bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer"
                >
                  {guardando
                    ? "Guardando..."
                    : editandoId
                      ? "Guardar Cambios"
                      : "Crear Producto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}