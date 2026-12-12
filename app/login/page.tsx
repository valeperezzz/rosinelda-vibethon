"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, User, ShieldCheck, UserCheck, ArrowLeft } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const manejarLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuario, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "No se pudo iniciar sesión.");
      }

      router.push(data.usuario.rol === "admin" ? "/gestion" : "/gestion/pos");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de conexión.");
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#D9C090]/35 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#FFFFFF] border-2 border-[#D9C090] rounded-3xl p-8 shadow-xl">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#875C38] hover:text-[#BB1F34] mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al sitio promocional
        </Link>

        <div className="flex flex-col items-center text-center mb-6">
          <img src="/rosinelda-logo.svg" alt="La Rosinelda" className="h-20 w-auto mb-3" />
          <h1 className="font-marca text-2xl text-[#61340E]">Sistema de Gestión</h1>
          <p className="text-sm text-[#875C38]">Heladería La Rosinelda • Ibarra</p>
        </div>

        <form onSubmit={manejarLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-[#61340E] mb-1">Usuario</label>
            <div className="relative">
              <User className="w-4 h-4 text-[#875C38] absolute left-3.5 top-3.5" />
              <input
                type="text"
                required
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="Ej. admin o cajero"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-[#61340E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#61340E] mb-1">Contraseña</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#875C38] absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[#D9C090] focus:border-[#BB1F34] focus:outline-none text-[#61340E]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#BB1F34]/10 border border-[#BB1F34] text-[#BB1F34] text-sm font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="w-full py-3 rounded-xl bg-[#BB1F34] hover:bg-[#61340E] disabled:opacity-60 text-[#FFFFFF] font-bold transition-colors shadow-md cursor-pointer"
          >
            {cargando ? "Verificando acceso..." : "Ingresar al Sistema"}
          </button>
        </form>

        {/* Accesos rápidos de demostración */}
        <div className="mt-6 pt-5 border-t border-[#D9C090]">
          <p className="text-xs font-bold uppercase tracking-wider text-[#875C38] mb-3 text-center">
            Credenciales de Demostración (1 clic)
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setUsuario("admin");
                setPassword("rosinelda2026");
              }}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#FBD356] hover:bg-[#FBD356]/80 text-[#61340E] text-xs font-bold transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin
            </button>
            <button
              type="button"
              onClick={() => {
                setUsuario("cajero");
                setPassword("caja2026");
              }}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#7DCBE3] hover:bg-[#7DCBE3]/80 text-[#61340E] text-xs font-bold transition-colors cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              Cajero
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}