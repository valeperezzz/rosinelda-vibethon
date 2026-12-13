import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

async function asegurarTablaTickets() {
  await initSchema();
  const db = getDb();

  await db.execute(
    `CREATE TABLE IF NOT EXISTS tickets_web (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo TEXT NOT NULL UNIQUE,
      cliente_nombre TEXT NOT NULL DEFAULT 'Cliente Web',
      base_nombre TEXT NOT NULL,
      sabores_json TEXT NOT NULL DEFAULT '[]',
      toppings_json TEXT NOT NULL DEFAULT '[]',
      descripcion_completa TEXT NOT NULL,
      total_centavos INTEGER NOT NULL,
      estado TEXT NOT NULL DEFAULT 'pendiente',
      producto_pos_id INTEGER,
      creado_en TEXT NOT NULL
    )`
  );

  return db;
}

function obtenerHoraEcuadorISO(): string {
  const ahora = new Date(Date.now() - 5 * 60 * 60 * 1000);
  return ahora.toISOString().replace("T", " ").slice(0, 19);
}

// GET: Lista tickets ordenados del más reciente al menos reciente
export async function GET(request: Request) {
  try {
    const db = await asegurarTablaTickets();
    const { searchParams } = new URL(request.url);
    const estado = searchParams.get("estado") || "pendiente";

    const res =
      estado === "todos"
        ? await db.execute("SELECT * FROM tickets_web ORDER BY id DESC LIMIT 100")
        : await db.execute({
            sql: "SELECT * FROM tickets_web WHERE estado = ? ORDER BY id DESC LIMIT 100",
            args: [estado],
          });

    const tickets = res.rows.map((r) => {
      let sabores: string[] = [];
      let toppings: string[] = [];
      try {
        sabores = JSON.parse(String(r.sabores_json || "[]"));
      } catch {
        sabores = [];
      }
      try {
        toppings = JSON.parse(String(r.toppings_json || "[]"));
      } catch {
        toppings = [];
      }

      return {
        id: Number(r.id),
        codigo: String(r.codigo),
        cliente_nombre: String(r.cliente_nombre || "Cliente Web"),
        base_nombre: String(r.base_nombre),
        sabores,
        toppings,
        descripcion_completa: String(r.descripcion_completa),
        total_centavos: Number(r.total_centavos),
        estado: String(r.estado),
        producto_pos_id: r.producto_pos_id !== null ? Number(r.producto_pos_id) : null,
        creado_en: String(r.creado_en),
      };
    });

    return NextResponse.json({ tickets });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando tickets." },
      { status: 500 }
    );
  }
}

// POST: Genera un nuevo ticket desde el sitio público ("Construye tu propio helado")
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const clienteNombre = String(body.cliente_nombre || "").trim() || "Cliente Web";
    const baseNombre = String(body.base_nombre || "").trim();
    const sabores: string[] = Array.isArray(body.sabores)
      ? body.sabores.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];
    const toppings: string[] = Array.isArray(body.toppings)
      ? body.toppings.map((t: unknown) => String(t).trim()).filter(Boolean)
      : [];
    const totalCentavos = Math.round(Number(body.total_centavos || 0));

    if (!baseNombre || sabores.length === 0 || totalCentavos <= 0) {
      return NextResponse.json(
        { error: "Selecciona una base y al menos un sabor de helado." },
        { status: 400 }
      );
    }

    const db = await asegurarTablaTickets();
    const creadoEn = obtenerHoraEcuadorISO();

    const partes = [`${baseNombre} (${sabores.join(", ")})`];
    if (toppings.length > 0) {
      partes.push(`+ ${toppings.join(", ")}`);
    }
    const descripcionBase = partes.join(" ");

    const tempCodigo = `TMP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const insertRes = await db.execute({
      sql: `INSERT INTO tickets_web (
              codigo, cliente_nombre, base_nombre, sabores_json, toppings_json,
              descripcion_completa, total_centavos, estado, creado_en
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente', ?)`,
      args: [
        tempCodigo,
        clienteNombre,
        baseNombre,
        JSON.stringify(sabores),
        JSON.stringify(toppings),
        descripcionBase,
        totalCentavos,
        creadoEn,
      ],
    });

    const id = Number(insertRes.lastInsertRowid);
    const codigo = `ROS-${String(100 + id)}`;
    const descripcionCompleta = `Ticket ${codigo} • ${descripcionBase}`;

    await db.execute({
      sql: "UPDATE tickets_web SET codigo = ?, descripcion_completa = ? WHERE id = ?",
      args: [codigo, descripcionCompleta, id],
    });

    return NextResponse.json({
      ok: true,
      ticket: {
        id,
        codigo,
        cliente_nombre: clienteNombre,
        base_nombre: baseNombre,
        sabores,
        toppings,
        descripcion_completa: descripcionCompleta,
        total_centavos: totalCentavos,
        estado: "pendiente",
        creado_en: creadoEn,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "No se pudo generar el ticket." },
      { status: 500 }
    );
  }
}

// PATCH: Cargar ticket en caja (POS) o marcarlo como facturado
export async function PATCH(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = await request.json();
    const ticketId = Number(body.id);
    const accion = String(body.accion || "");

    if (!ticketId) {
      return NextResponse.json({ error: "ID de ticket inválido." }, { status: 400 });
    }

    const db = await asegurarTablaTickets();
    const ticketRes = await db.execute({
      sql: "SELECT * FROM tickets_web WHERE id = ?",
      args: [ticketId],
    });
    const row = ticketRes.rows[0];
    if (!row) {
      return NextResponse.json({ error: "Ticket no encontrado." }, { status: 404 });
    }

    if (accion === "cargar_pos") {
      if (String(row.estado) === "facturado") {
        return NextResponse.json(
          { error: "Este ticket ya fue facturado anteriormente." },
          { status: 400 }
        );
      }

      let productoPosId =
        row.producto_pos_id !== null ? Number(row.producto_pos_id) : 0;

      if (productoPosId > 0) {
        await db.execute({
          sql: "UPDATE productos SET activo = 1, precio_centavos = ?, nombre = ? WHERE id = ?",
          args: [
            Number(row.total_centavos),
            String(row.descripcion_completa),
            productoPosId,
          ],
        });
      } else {
        const prodInsert = await db.execute({
          sql: `INSERT INTO productos (nombre, descripcion, categoria, precio_centavos, imagen_url, activo)
                VALUES (?, ?, 'Helados', ?, '', 1)`,
          args: [
            String(row.descripcion_completa),
            `Helado personalizado generado en web por ${String(row.cliente_nombre)}`,
            Number(row.total_centavos),
          ],
        });
        productoPosId = Number(prodInsert.lastInsertRowid);

        await db.execute({
          sql: "UPDATE tickets_web SET producto_pos_id = ? WHERE id = ?",
          args: [productoPosId, ticketId],
        });
      }

      return NextResponse.json({
        ok: true,
        producto_pos: {
          id: productoPosId,
          nombre: String(row.descripcion_completa),
          descripcion: `Cliente: ${String(row.cliente_nombre)}`,
          categoria: "Helados",
          precio_centavos: Number(row.total_centavos),
          imagen_url: "",
          activo: true,
          disponible: 1,
        },
        ticket: {
          id: ticketId,
          codigo: String(row.codigo),
          cliente_nombre: String(row.cliente_nombre),
        },
      });
    }

    if (accion === "marcar_facturado") {
      await db.execute({
        sql: "UPDATE tickets_web SET estado = 'facturado' WHERE id = ?",
        args: [ticketId],
      });

      const prodPosId =
        row.producto_pos_id !== null ? Number(row.producto_pos_id) : 0;
      if (prodPosId > 0) {
        await db.execute({
          sql: "UPDATE productos SET activo = 0 WHERE id = ?",
          args: [prodPosId],
        });
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error procesando ticket." },
      { status: 500 }
    );
  }
}