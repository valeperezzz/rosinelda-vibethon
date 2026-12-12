"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Upload,
  CheckCircle2,
  XCircle,
  IceCream,
  Search,
  X,
  Trash2,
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

const CATEGORIAS = ["Copas", "Sabores", "Conos", "Toppings", "Bebidas", "Cafetería y Sal"];

export default function CatalogoPage() {
  const router = useRouter();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtroCat, setFiltroCat] = useState("Todas");
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  // Estado del formulario (crear o editar)
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [categoria, setCategoria] = useState("Sabores");
  const [precioDolares, setPrecioDolares] = useState("");
  const [imagenUrl, setImagenUrl] = useState("/rosinelda-logo.svg");
  const [activo, setActivo] = useState(true);
  const [subiendoImg, setSubiendoImg] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();
      if (!meData.usuario || meData.usuario.rol !== "admin") {
        router.push("/gestion/pos");
        return;
      }

      const res = await fetch("/api/productos");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al cargar catálogo.");
      setProductos(data.productos || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de conexión.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const abrirCrear = () => {
    setEditandoId(null);
    setNombre("");
    setDescripcion("");
    setCategoria("Sabores");
    setPrecioDolares("");
    setImagenUrl("/rosinelda-logo.svg");
    setActivo(true);
    setError("");
    setModalAbierto(true);
  };

  const abrirEditar = (prod: Producto) => {
    setEditandoId(prod.id);
    setNombre(prod.nombre);
    setDescripcion(prod.descripcion);
    setCategoria(prod.categoria);
    setPrecioDolares((prod.precio_centavos / 100).toFixed(2));
    setImagenUrl(prod.imagen_url);
    setActivo(prod.activo);
    setError("");
    setModalAbierto(true);
  };

  const optimizarImagen = (file: File): Promise<File> => {
    return new Promise((resolve, reject) => {
      if (file.type === "image/svg+xml" || file.size <= 1.5 * 1024 * 1024) {
        resolve(file);
        return;
      }

      const img = new Image();
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const MAX_LADO = 1200;
        let { width, height } = img;

        if (width > MAX_LADO || height > MAX_LADO) {
          if (width > height) {
            height = Math.round((height * MAX_LADO) / width);
            width = MAX_LADO;
          } else {
            width = Math.round((width * MAX_LADO) / height);
            height = MAX_LADO;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            const nombreBase = file.name.replace(/\.[^/.]+$/, "");
            resolve(new File([blob], `${nombreBase}.jpg`, { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.85
        );
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("No se pudo procesar la imagen seleccionada."));
      };

      img.src = objectUrl;
    });
  };

  const manejarSubidaImagen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSubiendoImg(true);
    setError("");
    try {
      const archivoListo = await optimizarImagen(file);
      const formData = new FormData();
      formData.append("file", archivoListo);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo subir la imagen.");

      setImagenUrl(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error subiendo imagen.");
    } finally {
      setSubiendoImg(false);
    }
  };

  const guardarProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    const precioFloat = parseFloat(precioDolares);
    if (isNaN(precioFloat) || precioFloat <= 0) {
      setError("Ingresa un precio válido mayor a $0.00.");
      return;
    }

    setGuardando(true);
    setError("");
    try {
      const payload = {
        id: editandoId,
        nombre,
        descripcion,
        categoria,
        precio_centavos: Math.round(precioFloat * 100),
        imagen_url: imagenUrl,
        activo,
      };

      const res = await fetch("/api/productos", {
        method: editandoId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error guardando producto.");

      setModalAbierto(false);
      setMensaje(editandoId ? "Producto actualizado correctamente." : "Producto creado en el catálogo.");
      setTimeout(() => setMensaje(""), 3000);
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar.");
    } finally {
      setGuardando(false);
    }
  };

  const alternarActivo = async (prod: Producto) => {
    try {
      const res = await fetch("/api/productos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: prod.id, activo: !prod.activo }),
      });
      if (!res.ok) throw new Error("No se pudo cambiar el estado.");
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cambiando estado.");
    }
  };

  const eliminarProducto = async (prod: Producto) => {
    if (prod.activo) return;
    const confirmar = window.confirm(
      `¿Seguro que deseas eliminar permanentemente "${prod.nombre}" del catálogo?`
    );
    if (!confirmar) return;

    setError("");
    try {
      const res = await fetch("/api/productos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: prod.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo eliminar el producto.");

      setMensaje(`"${prod.nombre}" eliminado del catálogo.`);
      setTimeout(() => setMensaje(""), 3500);
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error eliminando producto.");
    }
  };

  const totalDesactivados = productos.filter((p) => !p.activo).length;

  const productosFiltrados = productos
    .filter((p) => {
      const coincideCat =
        filtroCat === "Desactivados"
          ? !p.activo
          : filtroCat === "Todas" || p.categoria === filtroCat;
      const coincideTexto =
        p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        p.descripcion.toLowerCase().includes(busqueda.toLowerCase());
      return coincideCat && coincideTexto;
    })
    .sort((a, b) => Number(b.activo) - Number(a.activo));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-sm">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7DCBE3]/40 text-[#61340E] text-xs font-bold uppercase">
            <IceCream className="w-3.5 h-3.5" /> Módulo 1 • Catálogo
          </span>
          <h1 className="font-marca text-2xl md:text-3xl text-[#61340E] mt-1">
            Catálogo de La Rosinelda
          </h1>
          <p className="text-sm text-[#875C38]">
            Los cambios de precio o disponibilidad se reflejan al instante en el POS y el sitio público.
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold shadow-md transition-colors cursor-pointer text-sm"
        >
          <Plus className="w-5 h-5" />
          Nuevo Producto
        </button>
      </div>

      {mensaje && (
        <div className="p-4 rounded-2xl bg-[#7DCBE3]/30 border border-[#7DCBE3] text-[#61340E] font-semibold text-sm">
          {mensaje}
        </div>
      )}

      {error && !modalAbierto && (
        <div className="p-4 rounded-2xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] font-semibold text-sm">
          {error}
        </div>
      )}

      {/* Filtros y buscador */}
      <div className="flex flex-col md:flex-row gap-3 justify-between">
        <div className="flex flex-wrap gap-2">
          {["Todas", ...CATEGORIAS, "Desactivados"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFiltroCat(cat)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                filtroCat === cat
                  ? cat === "Desactivados"
                    ? "bg-[#BB1F34] text-[#FFFFFF]"
                    : "bg-[#61340E] text-[#FBD356]"
                  : cat === "Desactivados"
                  ? "bg-[#BB1F34]/10 text-[#BB1F34] border border-[#BB1F34]/40 hover:bg-[#BB1F34]/20"
                  : "bg-[#FFFFFF] text-[#61340E] border border-[#D9C090] hover:bg-[#D9C090]/40"
              }`}
            >
              {cat === "Desactivados" ? `Desactivados (${totalDesactivados})` : cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#875C38] absolute left-3.5 top-3" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar producto..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#FFFFFF] border border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm text-[#61340E]"
          />
        </div>
      </div>

      {/* Grilla de productos */}
      {cargando ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-72 rounded-3xl bg-[#FFFFFF] border border-[#D9C090] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {productosFiltrados.map((prod) => (
            <div
              key={prod.id}
              className={`bg-[#FFFFFF] border-2 rounded-3xl overflow-hidden shadow-sm transition-all flex flex-col justify-between ${
                prod.activo ? "border-[#D9C090]" : "border-[#D9C090]/50 opacity-70"
              }`}
            >
              <div>
                <div className="relative h-44 bg-[#D9C090]/30 overflow-hidden">
                  <img
                    src={prod.imagen_url}
                    alt={prod.nombre}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#61340E]/90 text-[#FBD356] text-xs font-bold">
                    {prod.categoria}
                  </span>
                  <span
                    className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-bold ${
                      prod.activo
                        ? "bg-[#7DCBE3] text-[#61340E]"
                        : "bg-[#BB1F34] text-[#FFFFFF]"
                    }`}
                  >
                    {prod.activo ? "Activo" : "Inactivo"}
                  </span>
                </div>

                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-marca text-lg text-[#61340E] leading-snug">
                      {prod.nombre}
                    </h2>
                    <span className="font-marca text-xl text-[#BB1F34] shrink-0">
                      ${(prod.precio_centavos / 100).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-sm text-[#875C38] mt-1.5 line-clamp-2">
                    {prod.descripcion || "Producto artesanal de La Rosinelda."}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-2 flex flex-wrap items-center gap-2 border-t border-[#D9C090]/40">
                <button
                  type="button"
                  onClick={() => abrirEditar(prod)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#FBD356] hover:bg-[#FBD356]/80 text-[#61340E] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => alternarActivo(prod)}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    prod.activo
                      ? "bg-[#875C38]/15 hover:bg-[#BB1F34] text-[#61340E] hover:text-[#FFFFFF]"
                      : "bg-[#7DCBE3] hover:bg-[#7DCBE3]/80 text-[#61340E]"
                  }`}
                >
                  {prod.activo ? (
                    <>
                      <XCircle className="w-3.5 h-3.5" /> Desactivar
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Activar
                    </>
                  )}
                </button>
                {!prod.activo && (
                  <button
                    type="button"
                    onClick={() => eliminarProducto(prod)}
                    className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer"
                    title="Eliminar producto desactivado"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Crear / Editar Producto */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl w-full max-w-lg p-6 md:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-marca text-xl text-[#61340E]">
                {editandoId ? "Editar Producto" : "Nuevo Producto"}
              </h2>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="p-1.5 rounded-lg hover:bg-[#D9C090]/40 text-[#61340E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={guardarProducto} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Nombre del producto
                </label>
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Copa Frisky Especial"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                    Categoría
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm bg-[#FFFFFF]"
                  >
                    {CATEGORIAS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                    Precio (USD $)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.05"
                    required
                    value={precioDolares}
                    onChange={(e) => setPrecioDolares(e.target.value)}
                    placeholder="3.50"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ingredientes, presentación o detalles..."
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
              </div>

              {/* Subida real de imagen a Vercel Blob */}
              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Imagen del Producto (Vercel Blob)
                </label>
                <div className="flex items-center gap-4 p-3 rounded-2xl border-2 border-dashed border-[#D9C090] bg-[#D9C090]/15">
                  <img
                    src={imagenUrl}
                    alt="Vista previa"
                    className="w-16 h-16 rounded-xl object-cover bg-[#FFFFFF] border border-[#D9C090] shrink-0"
                  />
                  <div className="flex-1">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#61340E] hover:bg-[#875C38] text-[#FFFFFF] text-xs font-bold cursor-pointer transition-colors">
                      <Upload className="w-4 h-4" />
                      {subiendoImg ? "Subiendo a Vercel Blob..." : "Subir foto desde PC"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={manejarSubidaImagen}
                        disabled={subiendoImg}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[11px] text-[#875C38] mt-1 truncate max-w-[230px]">
                      {imagenUrl}
                    </p>
                  </div>
                </div>
              </div>

              {editandoId && (
                <label className="flex items-center gap-2 text-sm font-semibold text-[#61340E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activo}
                    onChange={(e) => setActivo(e.target.checked)}
                    className="w-4 h-4 accent-[#BB1F34]"
                  />
                  Producto activo (visible en POS y sitio promocional)
                </label>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] text-xs font-semibold">
                  {error}
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="flex-1 py-2.5 rounded-xl border-2 border-[#D9C090] text-[#61340E] font-bold text-sm hover:bg-[#D9C090]/30 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando || subiendoImg}
                  className="flex-1 py-2.5 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] disabled:opacity-60 text-[#FFFFFF] font-bold text-sm shadow-md cursor-pointer"
                >
                  {guardando ? "Guardando..." : "Guardar Producto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}