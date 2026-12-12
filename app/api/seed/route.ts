import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getDb, initSchema } from "@/lib/db";
import { CATALOGO_OFICIAL, INSUMOS_OFICIALES } from "@/lib/catalogo-oficial";

function generarArteProductoSVG(titulo: string, subtitulo: string, fondoHex: string, acentoHex: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <rect width="600" height="400" rx="28" fill="${fondoHex}"/>
    <circle cx="300" cy="155" r="82" fill="${acentoHex}"/>
    <polygon points="262,210 338,210 300,305" fill="#875C38"/>
    <text x="300" y="345" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#61340E" text-anchor="middle">${titulo}</text>
    <text x="300" y="372" font-family="Arial, sans-serif" font-size="14" fill="#61340E" text-anchor="middle">${subtitulo} • La Rosinelda 1988</text>
  </svg>`;
}

async function subirImagenBlob(nombreArchivo: string, svgContenido: string): Promise<string> {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return "/rosinelda-logo.svg";
    }
    const blob = await put(`rosinelda/${nombreArchivo}`, svgContenido, {
      access: "private",
      contentType: "image/svg+xml",
      addRandomSuffix: true,
    });
    return `/api/imagen?url=${encodeURIComponent(blob.url)}`;
  } catch {
    return "/rosinelda-logo.svg";
  }
}

export async function POST(request: Request) {
  try {
    await initSchema();
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const force = searchParams.get("force") === "true";

    const existente = await db.execute("SELECT COUNT(*) as total FROM usuarios");
    const totalUsuarios = Number(existente.rows[0]?.total || 0);

    if (totalUsuarios > 0 && !force) {
      return NextResponse.json({
        ok: true,
        mensaje: "La base de datos ya contiene datos iniciales.",
      });
    }

    if (force) {
      await db.batch(
        [
          "DELETE FROM facturas",
          "DELETE FROM pagos",
          "DELETE FROM venta_detalles",
          "DELETE FROM ventas",
          "DELETE FROM movimientos_inventario",
          "DELETE FROM recetas",
          "DELETE FROM productos",
          "DELETE FROM insumos",
          "DELETE FROM promociones",
          "DELETE FROM usuarios",
          "DELETE FROM configuracion",
        ],
        "write"
      );
    }

    await db.execute({
      sql: "INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('iva_porcentaje', '15')",
      args: [],
    });

    await db.batch(
      [
        {
          sql: "INSERT INTO usuarios (nombre, usuario, password, rol) VALUES (?, ?, ?, ?)",
          args: ["Administrador La Rosinelda", "admin", "rosinelda2026", "admin"],
        },
        {
          sql: "INSERT INTO usuarios (nombre, usuario, password, rol) VALUES (?, ?, ?, ?)",
          args: ["Cajero Principal", "cajero", "caja2026", "cajero"],
        },
      ],
      "write"
    );

    const insumoIds: Record<string, number> = {};
    for (const item of INSUMOS_OFICIALES) {
      const res = await db.execute({
        sql: "INSERT INTO insumos (nombre, unidad, stock_actual, stock_minimo) VALUES (?, ?, ?, ?)",
        args: [item.nombre, item.unidad, item.stock, item.min],
      });
      const id = Number(res.lastInsertRowid);
      insumoIds[item.nombre] = id;

      await db.execute({
        sql: "INSERT INTO movimientos_inventario (insumo_id, tipo, cantidad, motivo, usuario_nombre) VALUES (?, 'entrada', ?, 'Inventario inicial de apertura', 'Administrador La Rosinelda')",
        args: [id, item.stock],
      });
    }

    for (const prod of CATALOGO_OFICIAL) {
      const prodRes = await db.execute({
        sql: "INSERT INTO productos (nombre, descripcion, categoria, precio_centavos, imagen_url, activo) VALUES (?, ?, ?, ?, '/rosinelda-logo.svg', 1)",
        args: [prod.nombre, prod.descripcion, prod.categoria, prod.precio_centavos],
      });
      const productoId = Number(prodRes.lastInsertRowid);

      for (const r of prod.receta) {
        const insumoId = insumoIds[r.insumo];
        if (insumoId) {
          await db.execute({
            sql: "INSERT INTO recetas (producto_id, insumo_id, cantidad_requerida) VALUES (?, ?, ?)",
            args: [productoId, insumoId, r.cant],
          });
        }
      }
    }

    const promo1Url = await subirImagenBlob(
      "promo-frisky.svg",
      generarArteProductoSVG("2x1 en Helados de Paila", "Promoción de inauguración VibeThon", "#BB1F34", "#FBD356")
    );
    const promo2Url = await subirImagenBlob(
      "promo-tradicion.svg",
      generarArteProductoSVG("Tradición Ibarreña 1988", "15% OFF en Copa Frisky Especial", "#7DCBE3", "#FBD356")
    );

    await db.batch(
      [
        {
          sql: "INSERT INTO promociones (titulo, descripcion, descuento_porcentaje, imagen_url, activa) VALUES (?, ?, ?, ?, 1)",
          args: [
            "Festival del Helado de Paila",
            "Disfruta nuestros sabores 100% naturales batidos al estilo tradicional de Ibarra.",
            10,
            promo1Url,
          ],
        },
        {
          sql: "INSERT INTO promociones (titulo, descripcion, descuento_porcentaje, imagen_url, activa) VALUES (?, ?, ?, ?, 1)",
          args: [
            "Tarde de Copa Frisky",
            "Llévate nuestra icónica Copa Frisky con 15% de descuento aplicable directo en caja.",
            15,
            promo2Url,
          ],
        },
      ],
      "write"
    );

    return NextResponse.json({
      ok: true,
      mensaje: "Base de datos de La Rosinelda inicializada con los 23 productos oficiales.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error ejecutando seed." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return POST(request);
}