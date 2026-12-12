import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";
import { CATALOGO_OFICIAL, INSUMOS_OFICIALES } from "@/lib/catalogo-oficial";

export async function POST() {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || sesion.rol !== "admin") {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    await initSchema();
    const db = getDb();

    // 1. Asegurar insumos base sin duplicar
    const insumosExistentes = await db.execute("SELECT id, nombre FROM insumos");
    const insumoIds: Record<string, number> = {};
    for (const row of insumosExistentes.rows) {
      insumoIds[String(row.nombre)] = Number(row.id);
    }

    for (const ins of INSUMOS_OFICIALES) {
      if (!insumoIds[ins.nombre]) {
        const res = await db.execute({
          sql: "INSERT INTO insumos (nombre, unidad, stock_actual, stock_minimo) VALUES (?, ?, ?, ?)",
          args: [ins.nombre, ins.unidad, ins.stock, ins.min],
        });
        insumoIds[ins.nombre] = Number(res.lastInsertRowid);
      }
    }

    // 2. Obtener productos actuales para conservar sus fotos reales
    const prodExistentes = await db.execute("SELECT id, nombre, imagen_url FROM productos");
    const mapaProductos: Record<string, { id: number; imagen_url: string }> = {};
    for (const row of prodExistentes.rows) {
      mapaProductos[String(row.nombre).toLowerCase()] = {
        id: Number(row.id),
        imagen_url: String(row.imagen_url),
      };
    }

    let actualizados = 0;
    let creados = 0;

    for (const item of CATALOGO_OFICIAL) {
      const existente = mapaProductos[item.nombre.toLowerCase()];

      if (existente) {
        // Corrige categoría, descripción y precio SIN tocar la imagen_url ya subida
        await db.execute({
          sql: "UPDATE productos SET categoria = ?, descripcion = ?, precio_centavos = ? WHERE id = ?",
          args: [item.categoria, item.descripcion, item.precio_centavos, existente.id],
        });
        actualizados++;
      } else {
        // Crea el producto faltante listo para subirle su foto
        const res = await db.execute({
          sql: "INSERT INTO productos (nombre, descripcion, categoria, precio_centavos, imagen_url, activo) VALUES (?, ?, ?, ?, '/rosinelda-logo.svg', 1)",
          args: [item.nombre, item.descripcion, item.categoria, item.precio_centavos],
        });
        const nuevoId = Number(res.lastInsertRowid);
        creados++;

        for (const r of item.receta) {
          const insumoId = insumoIds[r.insumo];
          if (insumoId) {
            await db.execute({
              sql: "INSERT OR IGNORE INTO recetas (producto_id, insumo_id, cantidad_requerida) VALUES (?, ?, ?)",
              args: [nuevoId, insumoId, r.cant],
            });
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      mensaje: `Catálogo sincronizado: ${actualizados} productos corregidos (conservando tus fotos) y ${creados} productos agregados.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error sincronizando catálogo." },
      { status: 500 }
    );
  }
}