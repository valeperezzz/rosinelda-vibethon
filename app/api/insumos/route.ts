import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

export async function GET() {
  try {
    await initSchema();
    const db = getDb();

    const insumosRes = await db.execute(
      `SELECT id, nombre, unidad, stock_actual, stock_minimo
       FROM insumos
       ORDER BY (CASE WHEN stock_actual <= stock_minimo THEN 0 ELSE 1 END) ASC, nombre ASC`
    );

    const movimientosRes = await db.execute(
      `SELECT m.id, m.insumo_id, i.nombre AS insumo_nombre, i.unidad,
              m.tipo, m.cantidad, m.motivo, m.usuario_nombre, m.fecha
       FROM movimientos_inventario m
       INNER JOIN insumos i ON i.id = m.insumo_id
       ORDER BY m.id DESC
       LIMIT 60`
    );

    const insumos = insumosRes.rows.map((r) => ({
      id: Number(r.id),
      nombre: String(r.nombre),
      unidad: String(r.unidad),
      stock_actual: Number(r.stock_actual),
      stock_minimo: Number(r.stock_minimo),
    }));

    const movimientos = movimientosRes.rows.map((r) => ({
      id: Number(r.id),
      insumo_id: Number(r.insumo_id),
      insumo_nombre: String(r.insumo_nombre),
      unidad: String(r.unidad),
      tipo: String(r.tipo),
      cantidad: Number(r.cantidad),
      motivo: String(r.motivo),
      usuario_nombre: String(r.usuario_nombre),
      fecha: String(r.fecha),
    }));

    return NextResponse.json({ insumos, movimientos });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando inventario." },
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
    const { nombre, unidad, stock_actual, stock_minimo } = await request.json();

    const stockInicial = Number(stock_actual) || 0;
    const stockMin = Number(stock_minimo) || 0;

    if (!nombre || !unidad || stockInicial < 0 || stockMin < 0) {
      return NextResponse.json(
        { error: "Completa nombre, unidad y valores numéricos válidos." },
        { status: 400 }
      );
    }

    const db = getDb();
    const res = await db.execute({
      sql: "INSERT INTO insumos (nombre, unidad, stock_actual, stock_minimo) VALUES (?, ?, ?, ?)",
      args: [String(nombre).trim(), String(unidad).trim(), stockInicial, stockMin],
    });

    const nuevoId = Number(res.lastInsertRowid);

    if (stockInicial > 0) {
      await db.execute({
        sql: `INSERT INTO movimientos_inventario (insumo_id, tipo, cantidad, motivo, usuario_nombre)
              VALUES (?, 'entrada', ?, 'Registro inicial de insumo', ?)`,
        args: [nuevoId, stockInicial, sesion.nombre],
      });
    }

    return NextResponse.json({ ok: true, id: nuevoId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error creando insumo." },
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

    const { insumo_id, cantidad, motivo } = await request.json();
    const id = Number(insumo_id);
    const cant = Number(cantidad);

    if (!id || isNaN(cant) || cant <= 0) {
      return NextResponse.json(
        { error: "Ingresa una cantidad mayor a 0 para el ingreso de mercadería." },
        { status: 400 }
      );
    }

    const db = getDb();
    const motivoLimpio = String(motivo || "Ingreso de mercadería / compra").trim();

    await db.batch(
      [
        {
          sql: "UPDATE insumos SET stock_actual = stock_actual + ? WHERE id = ?",
          args: [cant, id],
        },
        {
          sql: `INSERT INTO movimientos_inventario (insumo_id, tipo, cantidad, motivo, usuario_nombre)
                VALUES (?, 'entrada', ?, ?, ?)`,
          args: [id, cant, motivoLimpio, sesion.nombre],
        },
      ],
      "write"
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error registrando ingreso de stock." },
      { status: 500 }
    );
  }
}