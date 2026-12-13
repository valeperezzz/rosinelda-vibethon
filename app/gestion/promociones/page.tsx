"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Tag,
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  X,
  Sparkles,
  CalendarClock,
} from "lucide-react";

interface Promocion {
  id: number;
  titulo: string;
  descripcion: string;
  etiqueta: string;
  vigencia: string;
  activa: boolean;
}

const ETIQUETAS_SUGERIDAS = [
  "2x1 Especial",
  "Combo Familiar",
  "Promoción del Día",
  "Temporada",
  "Descuento Especial",
];

export default function PromocionesGestionPage() {
  const router = useRouter();
  const [promociones, setPromociones] = useState<Promocion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<Promocion | null>(null);
  const [titulo, setTitulo] = useState("");
  const [etiqueta, setEtiqueta] = useState("2x1 Especial");
  const [descripcion, setDescripcion] = useState("");
  const [vigencia, setVigencia] = useState("");
  const [activa, setActiva] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const cargarPromociones = async () => {
    setCargando(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();
      if (!meData.usuario || meData.usuario.rol !== "admin") {
        router.push("/gestion/pos");
        return;
      }

      const res = await fetch("/api/promociones");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error cargando promociones.");
      setPromociones(data.promociones || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de conexión.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarPromociones();
  }, []);

  const mostrarAviso = (texto: string) => {
    setMensaje(texto);
    setTimeout(() => setMensaje(""), 3500);
  };

  const abrirCrear = () => {
    setEditando(null);
    setTitulo("");
    setEtiqueta("2x1 Especial");
    setDescripcion("");
    setVigencia("");
    setActiva(true);
    setError("");
    setModalAbierto(true);
  };

  const abrirEditar = (promo: Promocion) => {
    setEditando(promo);
    setTitulo(promo.titulo);
    setEtiqueta(promo.etiqueta || "Promoción Especial");
    setDescripcion(promo.descripcion);
    setVigencia(promo.vigencia || "");
    setActiva(promo.activa);
    setError("");
    setModalAbierto(true);
  };

  const guardarPromocion = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError("");

    try {
      const metodo = editando ? "PATCH" : "POST";
      const payload = editando
        ? { id: editando.id, titulo, etiqueta, descripcion, vigencia, activa }
        : { titulo, etiqueta, descripcion, vigencia, activa };

      const res = await fetch("/api/promociones", {
        method: metodo,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar la promoción.");

      setModalAbierto(false);
      mostrarAviso(
        editando
          ? "Promoción actualizada correctamente."
          : "Nueva promoción creada y publicada."
      );
      await cargarPromociones();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando promoción.");
    } finally {
      setGuardando(false);
    }
  };

  const alternarEstado = async (promo: Promocion) => {
    try {
      const res = await fetch("/api/promociones", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: promo.id,
          solo_estado: true,
          activa: !promo.activa,
        }),
      });
      if (!res.ok) throw new Error("No se pudo cambiar el estado.");
      mostrarAviso(
        !promo.activa
          ? `"${promo.titulo}" ahora está visible en el sitio público.`
          : `"${promo.titulo}" fue pausada y ocultada del sitio público.`
      );
      await cargarPromociones();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cambiando estado.");
    }
  };

  const eliminarPromocion = async (promo: Promocion) => {
    if (!window.confirm(`¿Seguro que deseas eliminar la promoción "${promo.titulo}"?`)) {
      return;
    }
    try {
      const res = await fetch("/api/promociones", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: promo.id }),
      });
      if (!res.ok) throw new Error("No se pudo eliminar la promoción.");
      mostrarAviso("Promoción eliminada.");
      await cargarPromociones();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error eliminando promoción.");
    }
  };

  const activasCount = promociones.filter((p) => p.activa).length;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-6 shadow-sm">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold uppercase">
            <Tag className="w-3.5 h-3.5" /> Módulo 7 • Promociones ({activasCount} activas)
          </span>
          <h1 className="font-marca text-2xl md:text-3xl text-[#61340E] mt-1">
            Gestión de Promociones
          </h1>
          <p className="text-sm text-[#875C38]">
            Las promociones activas se muestran automáticamente en el sitio promocional público de La Rosinelda.
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold shadow-md transition-colors cursor-pointer text-sm"
        >
          <Plus className="w-5 h-5" />
          Nueva Promoción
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

      {cargando ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-44 rounded-3xl bg-[#FFFFFF] border border-[#D9C090] animate-pulse" />
          ))}
        </div>
      ) : promociones.length === 0 ? (
        <div className="p-12 rounded-3xl bg-[#FFFFFF] border-2 border-dashed border-[#D9C090] text-center space-y-3">
          <Sparkles className="w-8 h-8 text-[#BB1F34] mx-auto" />
          <p className="font-marca text-lg text-[#61340E]">Aún no hay promociones creadas</p>
          <p className="text-xs text-[#875C38] max-w-md mx-auto">
            Crea combos, descuentos de temporada o promociones especiales para atraer clientes en la portada pública.
          </p>
          <button
            type="button"
            onClick={abrirCrear}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#BB1F34] text-[#FFFFFF] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Crear Primera Promoción
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {promociones.map((promo) => (
            <div
              key={promo.id}
              className={`bg-[#FFFFFF] border-2 rounded-3xl p-6 shadow-xs flex flex-col justify-between transition-all ${
                promo.activa ? "border-[#D9C090]" : "border-[#D9C090]/60 opacity-75"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FBD356] text-[#61340E] text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" /> {promo.etiqueta}
                  </span>

                  {promo.activa ? (
                    <span className="px-2.5 py-1 rounded-full bg-[#7DCBE3]/40 text-[#61340E] text-xs font-bold">
                      Activa en web
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-[#D9C090]/50 text-[#875C38] text-xs font-bold">
                      Pausada
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="font-marca text-xl text-[#61340E]">{promo.titulo}</h2>
                  <p className="text-sm text-[#875C38] mt-1 leading-relaxed">{promo.descripcion}</p>
                </div>

                {promo.vigencia && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#61340E] bg-[#FAF6EE] px-3 py-1.5 rounded-xl border border-[#D9C090]/60">
                    <CalendarClock className="w-3.5 h-3.5 text-[#BB1F34]" />
                    {promo.vigencia}
                  </p>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-[#D9C090]/50 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => alternarEstado(promo)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    promo.activa
                      ? "bg-[#D9C090]/40 hover:bg-[#D9C090] text-[#61340E]"
                      : "bg-[#7DCBE3] hover:bg-[#7DCBE3]/80 text-[#61340E]"
                  }`}
                >
                  {promo.activa ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" /> Pausar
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
                    onClick={() => abrirEditar(promo)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FBD356]/70 hover:bg-[#FBD356] text-[#61340E] text-xs font-bold cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Editar
                  </button>

                  <button
                    type="button"
                    onClick={() => eliminarPromocion(promo)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#BB1F34]/10 hover:bg-[#BB1F34] text-[#BB1F34] hover:text-[#FFFFFF] text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Eliminar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalAbierto && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-marca text-xl text-[#61340E]">
                {editando ? "Editar Promoción" : "Nueva Promoción"}
              </h2>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="p-1.5 rounded-lg hover:bg-[#D9C090]/40 text-[#61340E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={guardarPromocion} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Título de la promoción
                </label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ej. Martes de 2x1 en Conos de Paila"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Etiqueta destacada
                </label>
                <input
                  type="text"
                  required
                  value={etiqueta}
                  onChange={(e) => setEtiqueta(e.target.value)}
                  placeholder="Ej. 2x1 Especial"
                  className="w-full px-3.5 py-2 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {ETIQUETAS_SUGERIDAS.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setEtiqueta(sug)}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF6EE] hover:bg-[#FBD356] border border-[#D9C090] text-[11px] font-bold text-[#61340E] cursor-pointer"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Descripción / Detalle de la oferta
                </label>
                <textarea
                  rows={3}
                  required
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ej. Compra un cono doble de cualquier sabor tradicional y lleva el segundo gratis."
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#875C38] mb-1">
                  Vigencia o condiciones (opcional)
                </label>
                <input
                  type="text"
                  value={vigencia}
                  onChange={(e) => setVigencia(e.target.value)}
                  placeholder="Ej. Válido todos los martes de 14h00 a 18h00"
                  className="w-full px-3.5 py-2 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-sm"
                />
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={activa}
                  onChange={(e) => setActiva(e.target.checked)}
                  className="w-4 h-4 accent-[#BB1F34]"
                />
                <span className="text-xs font-bold text-[#61340E]">
                  Publicar inmediatamente en la página web de La Rosinelda
                </span>
              </label>

              {error && (
                <div className="p-3 rounded-xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] text-xs font-semibold">
                  {error}
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="flex-1 py-2.5 rounded-xl border-2 border-[#D9C090] text-[#61340E] font-bold text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 py-2.5 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] text-[#FFFFFF] font-bold text-sm cursor-pointer"
                >
                  {guardando ? "Guardando..." : "Guardar Promoción"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}