import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

const PROMOCIONES_SUGERIDAS_IBARRA = [
  {
    titulo: "Tarde Ibarreña: Copa + Granizado a $1",
    etiqueta: "Combo Tarde",
    descripcion:
      "Por la compra de una Copa Especial o Crepes Dulces con Helado, lleva un Granizado de Naranjilla Ibarreña por solo $1.00 adicional.",
    vigencia: "Lunes a jueves de 14h30 a 17h00",
    imagen_url: "/rosinelda-logo.svg",
    activa: 1,
  },
  {
    titulo: "Combo Media Tarde Serrana (Sal + Café)",
    etiqueta: "Combo Especial",
    descripcion:
      "Disfruta nuestro Sánduche de la Casa + Affogato Artesanal por solo $4.99 (ahorro de $1.01). Ideal para las tardes frescas de Ibarra.",
    vigencia: "Todos los días de 17h00 a 19h30",
    imagen_url: "/rosinelda-logo.svg",
    activa: 1,
  },
  {
    titulo: "Jueves en Grupo: Topping Gratis en Conos Dobles",
    etiqueta: "Jueves en Grupo",
    descripcion:
      "En la compra de 2 conos o vasos dobles de helado de paila, lleva gratis una porción extra de Chispas de Chocolate & Maní o salsa artesanal en cada uno.",
    vigencia: "Todos los jueves durante todo el día",
    imagen_url: "/rosinelda-logo.svg",
    activa: 1,
  },
];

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
      imagen_url TEXT NOT NULL DEFAULT '/rosinelda-logo.svg',
      activa INTEGER NOT NULL DEFAULT 1
    )`
  );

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
  if (!columnas.has("imagen_url")) {
    await db.execute(
      "ALTER TABLE promociones ADD COLUMN imagen_url TEXT NOT NULL DEFAULT '/rosinelda-logo.svg'"
    );
  }

  // Borrar "Festival del Helado de Paila"
  await db.execute(
    "DELETE FROM promociones WHERE LOWER(titulo) LIKE '%festival%helado de paila%'"
  );

  // Verificar si ya se ejecutó la carga inicial de las 3 promociones de Ibarra
  const seedRes = await db.execute({
    sql: "SELECT valor FROM configuracion WHERE clave = 'promociones_ibarra_seed_v1'",
    args: [],
  });

  if (seedRes.rows.length === 0) {
    for (const promo of PROMOCIONES_SUGERIDAS_IBARRA) {
      const existeRes = await db.execute({
        sql: "SELECT id FROM promociones WHERE titulo = ?",
        args: [promo.titulo],
      });

      if (existeRes.rows.length === 0) {
        await db.execute({
          sql: `INSERT INTO promociones (titulo, descripcion, etiqueta, vigencia, imagen_url, activa)
                VALUES (?, ?, ?, ?, ?, ?)`,
          args: [
            promo.titulo,
            promo.descripcion,
            promo.etiqueta,
            promo.vigencia,
            promo.imagen_url,
            promo.activa,
          ],
        });
      }
    }

    await db.execute({
      sql: `INSERT INTO configuracion (clave, valor)
            VALUES ('promociones_ibarra_seed_v1', '1')
            ON CONFLICT(clave) DO UPDATE SET valor = '1'`,
      args: [],
    });
  }

  return db;
}

export async function GET() {
  try {
    const db = await asegurarTablaPromociones();
    const res = await db.execute(
      `SELECT id, titulo, descripcion, etiqueta, vigencia, imagen_url, activa
       FROM promociones
       ORDER BY activa DESC, id DESC`
    );

    const promociones = res.rows.map((r) => ({
      id: Number(r.id),
      titulo: String(r.titulo),
      descripcion: String(r.descripcion),
      etiqueta: String(r.etiqueta || "Promoción Especial"),
      vigencia: String(r.vigencia || ""),
      imagen_url: String(r.imagen_url || "/rosinelda-logo.svg"),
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
    const imagenUrl = String(body.imagen_url || "/rosinelda-logo.svg").trim();
    const activa = body.activa === false ? 0 : 1;

    if (!titulo || !descripcion) {
      return NextResponse.json(
        { error: "Completa el título y la descripción de la promoción." },
        { status: 400 }
      );
    }

    const db = await asegurarTablaPromociones();
    const res = await db.execute({
      sql: `INSERT INTO promociones (titulo, descripcion, etiqueta, vigencia, imagen_url, activa)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [titulo, descripcion, etiqueta, vigencia, imagenUrl, activa],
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