import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { COOKIE_NAME, firmarSesion, SesionUsuario } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await initSchema();
    const { usuario, password } = await request.json();

    if (!usuario || !password) {
      return NextResponse.json(
        { error: "Ingresa usuario y contraseña." },
        { status: 400 }
      );
    }

    const db = getDb();
    const res = await db.execute({
      sql: "SELECT id, nombre, usuario, rol FROM usuarios WHERE usuario = ? AND password = ? AND activo = 1",
      args: [String(usuario).trim(), String(password).trim()],
    });

    if (res.rows.length === 0) {
      return NextResponse.json(
        { error: "Credenciales incorrectas o usuario inactivo." },
        { status: 401 }
      );
    }

    const row = res.rows[0];
    const sesion: SesionUsuario = {
      id: Number(row.id),
      nombre: String(row.nombre),
      usuario: String(row.usuario),
      rol: String(row.rol) as "admin" | "cajero",
    };

    const response = NextResponse.json({ ok: true, usuario: sesion });
    response.cookies.set(COOKIE_NAME, firmarSesion(sesion), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al iniciar sesión." },
      { status: 500 }
    );
  }
}