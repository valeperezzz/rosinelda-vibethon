import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getDb, initSchema } from "@/lib/db";

function generarArteProductoSVG(titulo: string, subtitulo: string, fondoHex: string, acentoHex: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <rect width="600" height="400" rx="28" fill="${fondoHex}"/>
    <circle cx="300" cy="155" r="82" fill="${acentoHex}"/>
    <polygon points="262,210 338,210 300,305" fill="#875C38"/>
    <text x="300" y="345" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="#61340E" text-anchor="middle">${titulo}</text>
    <text x="300" y="372" font-family="Arial, sans-serif" font-size="14" fill="#61340E" text-anchor="middle">${subtitulo} • La Rosinelda 1988</text>
  </svg>`;
}

async function subirImagenBlob(nombreArchivo: string, svgContenido: string): Promise<string> {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return "/rosinelda-logo.svg";
    }
    const blob = await put(`rosinelda/${nombreArchivo}`, svgContenido, {
      access: "public",
      contentType: "image/svg+xml",
      addRandomSuffix: true,
    });
    return blob.url;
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

    // 1. Configuración IVA 15%
    await db.execute({
      sql: "INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('iva_porcentaje', '15')",
      args: [],
    });

    // 2. Usuarios demo (Admin y Cajero)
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

    // 3. Insumos base (incluyendo 1 insumo bajo stock para demostrar alertas)
    const insumosData = [
      { nombre: "Pulpa Natural de Mora Silvestre", unidad: "g", stock: 5000, min: 1000 },
      { nombre: "Pulpa Natural de Guanábana", unidad: "g", stock: 4500, min: 1000 },
      { nombre: "Pulpa Natural de Naranjilla", unidad: "g", stock: 3800, min: 800 },
      { nombre: "Leche Entera Fresca", unidad: "ml", stock: 12000, min: 2500 },
      { nombre: "Crema de Leche Artesanal", unidad: "ml", stock: 4000, min: 800 },
      { nombre: "Cono de Galleta Crocante", unidad: "unidades", stock: 150, min: 30 },
      { nombre: "Copa / Vaso Biodegradable", unidad: "unidades", stock: 200, min: 40 },
      { nombre: "Fruta Picada Fresca Mixta", unidad: "g", stock: 3500, min: 700 },
      { nombre: "Chispas de Chocolate & Maní", unidad: "g", stock: 450, min: 500 }, // Alerta stock bajo
      { nombre: "Café Espresso Ibarreño", unidad: "ml", stock: 3000, min: 600 },
    ];

    const insumoIds: Record<string, number> = {};
    for (const item of insumosData) {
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

    // 4. Productos reales de La Rosinelda con imágenes en Vercel Blob
    const catalogoSeed = [
      {
        nombre: "Helado de Paila Mora Silvestre",
        descripcion: "Helado artesanal batido en paila de bronce con mora fresca de Imbabura.",
        categoria: "Sabores",
        precio: 200,
        archivo: "paila-mora.svg",
        fondo: "#D9C090",
        acento: "#BB1F34",
        receta: [
          { insumo: "Pulpa Natural de Mora Silvestre", cant: 120 },
          { insumo: "Copa / Vaso Biodegradable", cant: 1 },
        ],
      },
      {
        nombre: "Helado de Paila Guanábana",
        descripcion: "Cremoso helado natural de guanábana seleccionada, 100% fruta.",
        categoria: "Sabores",
        precio: 200,
        archivo: "paila-guanabana.svg",
        fondo: "#7DCBE3",
        acento: "#FFFFFF",
        receta: [
          { insumo: "Pulpa Natural de Guanábana", cant: 120 },
          { insumo: "Leche Entera Fresca", cant: 80 },
          { insumo: "Copa / Vaso Biodegradable", cant: 1 },
        ],
      },
      {
        nombre: "Cono Sencillo Tradicional",
        descripcion: "Una bola generosa de helado artesanal en cono de galleta crocante.",
        categoria: "Conos",
        precio: 175,
        archivo: "cono-sencillo.svg",
        fondo: "#FBD356",
        acento: "#BB1F34",
        receta: [
          { insumo: "Pulpa Natural de Mora Silvestre", cant: 90 },
          { insumo: "Cono de Galleta Crocante", cant: 1 },
        ],
      },
      {
        nombre: "Cono Doble Artesanal",
        descripcion: "Combinación de dos sabores naturales de la casa en cono crocante.",
        categoria: "Conos",
        precio: 275,
        archivo: "cono-doble.svg",
        fondo: "#D9C090",
        acento: "#FBD356",
        receta: [
          { insumo: "Pulpa Natural de Mora Silvestre", cant: 80 },
          { insumo: "Pulpa Natural de Guanábana", cant: 80 },
          { insumo: "Cono de Galleta Crocante", cant: 1 },
        ],
      },
      {
        nombre: "Copa Frisky Especial",
        descripcion: "Nuestra copa insignia desde 1988: tres sabores, crema batida, fruta y salsa.",
        categoria: "Copas",
        precio: 450,
        archivo: "copa-frisky.svg",
        fondo: "#FBD356",
        acento: "#BB1F34",
        receta: [
          { insumo: "Pulpa Natural de Mora Silvestre", cant: 100 },
          { insumo: "Pulpa Natural de Guanábana", cant: 100 },
          { insumo: "Crema de Leche Artesanal", cant: 60 },
          { insumo: "Fruta Picada Fresca Mixta", cant: 80 },
          { insumo: "Copa / Vaso Biodegradable", cant: 1 },
        ],
      },
      {
        nombre: "Copa Ensalada de Frutas",
        descripcion: "Selección fresca de frutas tropicales bañadas en crema de la casa y helado.",
        categoria: "Copas",
        precio: 400,
        archivo: "ensalada-frutas.svg",
        fondo: "#7DCBE3",
        acento: "#FBD356",
        receta: [
          { insumo: "Fruta Picada Fresca Mixta", cant: 180 },
          { insumo: "Crema de Leche Artesanal", cant: 50 },
          { insumo: "Pulpa Natural de Guanábana", cant: 70 },
          { insumo: "Copa / Vaso Biodegradable", cant: 1 },
        ],
      },
      {
        nombre: "Topping Chispas de Chocolate & Maní",
        descripcion: "Porción extra crocante de chispas de cacao y maní tostado.",
        categoria: "Toppings",
        precio: 75,
        archivo: "topping-chispas.svg",
        fondo: "#D9C090",
        acento: "#61340E",
        receta: [
          { insumo: "Chispas de Chocolate & Maní", cant: 35 },
        ],
      },
      {
        nombre: "Granizado de Naranjilla Ibarreña",
        descripcion: "Refrescante bebida helada preparada al instante con naranjilla natural.",
        categoria: "Bebidas",
        precio: 225,
        archivo: "granizado-naranjilla.svg",
        fondo: "#FBD356",
        acento: "#7DCBE3",
        receta: [
          { insumo: "Pulpa Natural de Naranjilla", cant: 150 },
          { insumo: "Copa / Vaso Biodegradable", cant: 1 },
        ],
      },
      {
        nombre: "Affogato Artesanal",
        descripcion: "Bola de helado cremoso de vainilla/guanábana sumergida en espresso caliente.",
        categoria: "Bebidas",
        precio: 325,
        archivo: "affogato.svg",
        fondo: "#D9C090",
        acento: "#61340E",
        receta: [
          { insumo: "Pulpa Natural de Guanábana", cant: 90 },
          { insumo: "Café Espresso Ibarreño", cant: 60 },
          { insumo: "Copa / Vaso Biodegradable", cant: 1 },
        ],
      },
    ];

    for (const prod of catalogoSeed) {
      const svg = generarArteProductoSVG(prod.nombre, prod.categoria, prod.fondo, prod.acento);
      const urlBlob = await subirImagenBlob(prod.archivo, svg);

      const prodRes = await db.execute({
        sql: "INSERT INTO productos (nombre, descripcion, categoria, precio_centavos, imagen_url, activo) VALUES (?, ?, ?, ?, ?, 1)",
        args: [prod.nombre, prod.descripcion, prod.categoria, prod.precio, urlBlob],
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

    // 5. Promociones activas para el sitio público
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
            "Disfruta nuestros sabores 100% naturales de mora silvestre y guanábana batidos al estilo tradicional de Ibarra.",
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
      mensaje: "Base de datos de La Rosinelda inicializada con éxito (11 tablas, usuarios, insumos, productos, recetas y Vercel Blob).",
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