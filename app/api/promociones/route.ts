import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

async function asegurarTablaPromociones() {
  await initSchema();
  const db = getDb();

  await db.execute(
    `CREATE TABLE IF NOT EXISTS promociones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      descripcion TEXT NOT NULL,
      etiqueta TEXT NOT NULL DEFAULT 'Promoción Especial',
      vigencia TEXT NOT NULL DEFAULT '',
      activa INTEGER NOT NULL DEFAULT 1
    )`
  );

  // Asegurar columnas adicionales si la tabla ya existía con esquema básico
  const infoRes = await db.execute("PRAGMA table_info(promociones)");
  const columnas = new Set(infoRes.rows.map((r) => String(r.name)));

  if (!columnas.has("etiqueta")) {
    await db.execute(
      "ALTER TABLE promociones ADD COLUMN etiqueta TEXT NOT NULL DEFAULT 'Promoción Especial'"
    );
  }
  if (!columnas.has("vigencia")) {
    await db.execute(
      "ALTER TABLE promociones ADD COLUMN vigencia TEXT NOT NULL DEFAULT ''"
    );
  }

  return db;
}

export async function GET() {
  try {
    const db = await asegurarTablaPromociones();
    const res = await db.execute(
      `SELECT id, titulo, descripcion, etiqueta, vigencia, activa
       FROM promociones
       ORDER BY activa DESC, id DESC`
    );

    const promociones = res.rows.map((r) => ({
      id: Number(r.id),
      titulo: String(r.titulo),
      descripcion: String(r.descripcion),
      etiqueta: String(r.etiqueta || "Promoción Especial"),
      vigencia: String(r.vigencia || ""),
      activa: Number(r.activa) === 1,
    }));

    return NextResponse.json({ promociones });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando promociones." },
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

    const body = await request.json();
    const titulo = String(body.titulo || "").trim();
    const descripcion = String(body.descripcion || "").trim();
    const etiqueta = String(body.etiqueta || "Promoción Especial").trim();
    const vigencia = String(body.vigencia || "").trim();
    const activa = body.activa === false ? 0 : 1;

    if (!titulo || !descripcion) {
      return NextResponse.json(
        { error: "Completa el título y la descripción de la promoción." },
        { status: 400 }
      );
    }

    const db = await asegurarTablaPromociones();
    const res = await db.execute({
      sql: `INSERT INTO promociones (titulo, descripcion, etiqueta, vigencia, activa)
            VALUES (?, ?, ?, ?, ?)`,
      args: [titulo, descripcion, etiqueta, vigencia, activa],
    });

    return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error creando promoción." },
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

    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "ID de promoción inválido." }, { status: 400 });
    }

    const db = await asegurarTablaPromociones();

    // Cambio rápido solo de estado activa/pausada
    if (typeof body.solo_estado === "boolean") {
      await db.execute({
        sql: "UPDATE promociones SET activa = ? WHERE id = ?",
        args: [body.activa ? 1 : 0, id],
      });
      return NextResponse.json({ ok: true });
    }

    const titulo = String(body.titulo || "").trim();
    const descripcion = String(body.descripcion || "").trim();
    const etiqueta = String(body.etiqueta || "Promoción Especial").trim();
    const vigencia = String(body.vigencia || "").trim();
    const activa = body.activa ? 1 : 0;

    if (!titulo || !descripcion) {
      return NextResponse.json(
        { error: "Completa el título y la descripción de la promoción." },
        { status: 400 }
      );
    }

    await db.execute({
      sql: `UPDATE promociones
            SET titulo = ?, descripcion = ?, etiqueta = ?, vigencia = ?, activa = ?
            WHERE id = ?`,
      args: [titulo, descripcion, etiqueta, vigencia, activa, id],
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error actualizando promoción." },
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
    const promoId = Number(id);
    if (!promoId) {
      return NextResponse.json({ error: "ID de promoción inválido." }, { status: 400 });
    }

    const db = await asegurarTablaPromociones();
    await db.execute({
      sql: "DELETE FROM promociones WHERE id = ?",
      args: [promoId],
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error eliminando promoción." },
      { status: 500 }
    );
  }
}