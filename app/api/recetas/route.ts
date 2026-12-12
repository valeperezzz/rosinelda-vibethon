import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

export async function GET() {
  try {
    await initSchema();
    const db = getDb();

    const res = await db.execute(
      `SELECT r.id, r.producto_id, r.insumo_id, r.cantidad_requerida,
              i.nombre AS insumo_nombre, i.unidad AS insumo_unidad, i.stock_actual
       FROM recetas r
       INNER JOIN insumos i ON i.id = r.insumo_id
       ORDER BY i.nombre ASC`
    );

    const recetas = res.rows.map((r) => ({
      id: Number(r.id),
      producto_id: Number(r.producto_id),
      insumo_id: Number(r.insumo_id),
      cantidad_requerida: Number(r.cantidad_requerida),
      insumo_nombre: String(r.insumo_nombre),
      insumo_unidad: String(r.insumo_unidad),
      stock_actual: Number(r.stock_actual),
    }));

    return NextResponse.json({ recetas });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando recetas." },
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

    const { producto_id, insumo_id, cantidad_requerida } = await request.json();
    const prodId = Number(producto_id);
    const insId = Number(insumo_id);
    const cant = Number(cantidad_requerida);

    if (!prodId || !insId || isNaN(cant) || cant <= 0) {
      return NextResponse.json(
        { error: "Selecciona un insumo e indica una cantidad requerida mayor a 0." },
        { status: 400 }
      );
    }

    const db = getDb();
    await db.execute({
      sql: `INSERT INTO recetas (producto_id, insumo_id, cantidad_requerida)
            VALUES (?, ?, ?)
            ON CONFLICT(producto_id, insumo_id)
            DO UPDATE SET cantidad_requerida = excluded.cantidad_requerida`,
      args: [prodId, insId, cant],
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error guardando ingrediente en receta." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || sesion.rol !== "admin") {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    const { id } = await request.json();
    const recetaId = Number(id);
    if (!recetaId) {
      return NextResponse.json({ error: "ID de receta inválido." }, { status: 400 });
    }

    const db = getDb();
    await db.execute({
      sql: "DELETE FROM recetas WHERE id = ?",
      args: [recetaId],
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error eliminando ingrediente de receta." },
      { status: 500 }
    );
  }
}