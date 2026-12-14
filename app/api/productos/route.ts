import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

interface RecetaInput {
  insumo_id: number;
  cantidad_requerida: number;
}

export async function GET() {
  try {
    await initSchema();
    const db = getDb();

    const [prodRes, recRes] = await Promise.all([
      db.execute(
        `SELECT id, nombre, descripcion, categoria, precio_centavos, imagen_url, activo
         FROM productos
         ORDER BY nombre ASC`
      ),
      db.execute(
        `SELECT r.producto_id,
                r.insumo_id,
                r.cantidad_requerida,
                i.nombre AS insumo_nombre,
                i.unidad,
                i.stock_actual
         FROM recetas r
         INNER JOIN insumos i ON i.id = r.insumo_id`
      ),
    ]);

    const recetasPorProducto = new Map<
      number,
      {
        insumo_id: number;
        insumo_nombre: string;
        unidad: string;
        cantidad_requerida: number;
        stock_actual: number;
      }[]
    >();

    for (const row of recRes.rows) {
      const prodId = Number(row.producto_id);
      const lista = recetasPorProducto.get(prodId) || [];
      lista.push({
        insumo_id: Number(row.insumo_id),
        insumo_nombre: String(row.insumo_nombre),
        unidad: String(row.unidad),
        cantidad_requerida: Number(row.cantidad_requerida),
        stock_actual: Number(row.stock_actual),
      });
      recetasPorProducto.set(prodId, lista);
    }

    const productos = prodRes.rows.map((p) => {
      const id = Number(p.id);
      const precioCentavos = Number(p.precio_centavos || 0);
      const receta = recetasPorProducto.get(id) || [];

      let disponible: number | null = null;
      if (receta.length > 0) {
        const limites = receta.map((r) =>
          r.cantidad_requerida > 0
            ? Math.floor(r.stock_actual / r.cantidad_requerida)
            : 0
        );
        disponible = Math.max(0, Math.min(...limites));
      }

      return {
        id,
        nombre: String(p.nombre),
        descripcion: String(p.descripcion || ""),
        categoria: String(p.categoria || "Helados"),
        precio_centavos: precioCentavos,
        precio: Number((precioCentavos / 100).toFixed(2)),
        imagen_url: String(p.imagen_url || ""),
        activo: Number(p.activo) === 1,
        disponible,
        stock_disponible: disponible,
        receta: receta.map((r) => ({
          insumo_id: r.insumo_id,
          insumo_nombre: r.insumo_nombre,
          unidad: r.unidad,
          cantidad_requerida: r.cantidad_requerida,
        })),
      };
    });
      const productosVisibles = productos.filter(
      (p) => p.categoria !== "Sistema" && !String(p.nombre || "").startsWith("Ticket ROS-")
    );

    return NextResponse.json({ productos: productosVisibles });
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

    const body = await request.json();
    const nombre = String(body.nombre || "").trim();
    const descripcion = String(body.descripcion || "").trim();
    const categoria = String(body.categoria || "Helados").trim();
    const imagenUrl = String(body.imagen_url || "").trim();
    const activo = body.activo === 0 || body.activo === false ? 0 : 1;

    const precioCentavos =
      typeof body.precio_centavos === "number"
        ? Math.round(body.precio_centavos)
        : Math.round(Number(body.precio || 0) * 100);

    if (!nombre || isNaN(precioCentavos) || precioCentavos < 0) {
      return NextResponse.json(
        { error: "Completa el nombre y un precio válido." },
        { status: 400 }
      );
    }

    await initSchema();
    const db = getDb();

    const insertRes = await db.execute({
      sql: `INSERT INTO productos (nombre, descripcion, categoria, precio_centavos, imagen_url, activo)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [nombre, descripcion, categoria, precioCentavos, imagenUrl, activo],
    });
    const productoId = Number(insertRes.lastInsertRowid);

    const receta: RecetaInput[] = Array.isArray(body.receta) ? body.receta : [];
    for (const item of receta) {
      const insumoId = Number(item.insumo_id);
      const cantidad = Number(item.cantidad_requerida);
      if (insumoId > 0 && cantidad > 0) {
        await db.execute({
          sql: `INSERT INTO recetas (producto_id, insumo_id, cantidad_requerida)
                VALUES (?, ?, ?)`,
          args: [productoId, insumoId, cantidad],
        });
      }
    }

    return NextResponse.json({ ok: true, id: productoId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error creando producto." },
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
      return NextResponse.json({ error: "ID de producto inválido." }, { status: 400 });
    }

    await initSchema();
    const db = getDb();

    if (body.solo_estado === true) {
      const activo = body.activo === 1 || body.activo === true ? 1 : 0;
      await db.execute({
        sql: "UPDATE productos SET activo = ? WHERE id = ?",
        args: [activo, id],
      });
      return NextResponse.json({ ok: true });
    }

    const nombre = String(body.nombre || "").trim();
    const descripcion = String(body.descripcion || "").trim();
    const categoria = String(body.categoria || "Helados").trim();
    const imagenUrl = String(body.imagen_url || "").trim();
    const activo = body.activo === 0 || body.activo === false ? 0 : 1;

    const precioCentavos =
      typeof body.precio_centavos === "number"
        ? Math.round(body.precio_centavos)
        : Math.round(Number(body.precio || 0) * 100);

    if (!nombre || isNaN(precioCentavos) || precioCentavos < 0) {
      return NextResponse.json(
        { error: "Completa el nombre y un precio válido." },
        { status: 400 }
      );
    }

    await db.execute({
      sql: `UPDATE productos
            SET nombre = ?, descripcion = ?, categoria = ?, precio_centavos = ?, imagen_url = ?, activo = ?
            WHERE id = ?`,
      args: [nombre, descripcion, categoria, precioCentavos, imagenUrl, activo, id],
    });

    if (Array.isArray(body.receta)) {
      await db.execute({
        sql: "DELETE FROM recetas WHERE producto_id = ?",
        args: [id],
      });

      for (const item of body.receta as RecetaInput[]) {
        const insumoId = Number(item.insumo_id);
        const cantidad = Number(item.cantidad_requerida);
        if (insumoId > 0 && cantidad > 0) {
          await db.execute({
            sql: `INSERT INTO recetas (producto_id, insumo_id, cantidad_requerida)
                  VALUES (?, ?, ?)`,
            args: [id, insumoId, cantidad],
          });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error actualizando producto." },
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

    const { searchParams } = new URL(request.url);
    let id = Number(searchParams.get("id") || 0);

    if (!id) {
      try {
        const body = await request.json();
        id = Number(body.id || 0);
      } catch {
        id = 0;
      }
    }

    if (!id) {
      return NextResponse.json({ error: "ID de producto inválido." }, { status: 400 });
    }

    await initSchema();
    const db = getDb();

    await db.execute({
      sql: "DELETE FROM recetas WHERE producto_id = ?",
      args: [id],
    });

    try {
      await db.execute({
        sql: "DELETE FROM productos WHERE id = ?",
        args: [id],
      });
    } catch {
      await db.execute({
        sql: "UPDATE productos SET activo = 0 WHERE id = ?",
        args: [id],
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error eliminando producto." },
      { status: 500 }
    );
  }
}