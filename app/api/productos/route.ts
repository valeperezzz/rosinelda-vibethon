import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

export async function GET() {
  try {
    await initSchema();
    const db = getDb();
    const res = await db.execute(
      "SELECT id, nombre, descripcion, categoria, precio_centavos, imagen_url, activo FROM productos ORDER BY categoria ASC, nombre ASC"
    );

    const productos = res.rows.map((r) => ({
      id: Number(r.id),
      nombre: String(r.nombre),
      descripcion: String(r.descripcion),
      categoria: String(r.categoria),
      precio_centavos: Number(r.precio_centavos),
      imagen_url: String(r.imagen_url),
      activo: Number(r.activo) === 1,
    }));

    return NextResponse.json({ productos });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando productos." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || sesion.rol !== "admin") {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    await initSchema();
    const body = await request.json();
    const { nombre, descripcion, categoria, precio_centavos, imagen_url } = body;

    if (!nombre || !categoria || typeof precio_centavos !== "number" || precio_centavos <= 0) {
      return NextResponse.json(
        { error: "Completa nombre, categoría y un precio mayor a $0.00." },
        { status: 400 }
      );
    }

    const db = getDb();
    const res = await db.execute({
      sql: "INSERT INTO productos (nombre, descripcion, categoria, precio_centavos, imagen_url, activo) VALUES (?, ?, ?, ?, ?, 1)",
      args: [
        String(nombre).trim(),
        String(descripcion || "").trim(),
        String(categoria).trim(),
        Math.round(precio_centavos),
        String(imagen_url || "/rosinelda-logo.svg").trim(),
      ],
    });

    return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error creando producto." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || sesion.rol !== "admin") {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    const body = await request.json();
    const { id, nombre, descripcion, categoria, precio_centavos, imagen_url, activo } = body;

    if (!id || !nombre || !categoria || typeof precio_centavos !== "number" || precio_centavos <= 0) {
      return NextResponse.json(
        { error: "Datos incompletos para actualizar el producto." },
        { status: 400 }
      );
    }

    const db = getDb();
    await db.execute({
      sql: `UPDATE productos
            SET nombre = ?, descripcion = ?, categoria = ?, precio_centavos = ?, imagen_url = ?, activo = ?
            WHERE id = ?`,
      args: [
        String(nombre).trim(),
        String(descripcion || "").trim(),
        String(categoria).trim(),
        Math.round(precio_centavos),
        String(imagen_url || "/rosinelda-logo.svg").trim(),
        activo ? 1 : 0,
        Number(id),
      ],
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error actualizando producto." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || sesion.rol !== "admin") {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    const { id, activo } = await request.json();
    const db = getDb();
    await db.execute({
      sql: "UPDATE productos SET activo = ? WHERE id = ?",
      args: [activo ? 1 : 0, Number(id)],
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cambiando estado." },
      { status: 500 }
    );
  }
}