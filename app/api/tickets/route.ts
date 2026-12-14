import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const PALABRAS_IGNORAR = new Set([
  "de",
  "del",
  "la",
  "el",
  "y",
  "en",
  "con",
  "sin",
  "artesanal",
  "especial",
  "clasico",
  "tradicional",
  "natural",
  "fresca",
  "fresco",
  "silvestre",
  "ibarena",
  "ibarrena",
  "andino",
  "tierno",
  "crujiente",
  "picada",
  "doble",
  "helado",
  "paila",
  "rosinelda",
]);

function extraerPalabrasClave(nombreItem: string): string[] {
  const norm = normalizarTexto(nombreItem);
  return norm
    .split(" ")
    .filter((p) => p.length >= 3 && !PALABRAS_IGNORAR.has(p));
}

function calcularCantidadPorUnidad(
  unidad: string,
  tipoElemento: "base" | "sabor" | "topping",
  repeticiones: number
): number {
  const u = normalizarTexto(unidad);

  if (u === "g" || u === "gr" || u === "gramo" || u === "gramos" || u === "ml" || u === "cc") {
    if (tipoElemento === "sabor") return 100 * repeticiones;
    if (tipoElemento === "topping") return 25 * repeticiones;
    return 1 * repeticiones;
  }

  if (u === "kg" || u === "kilogramo" || u === "l" || u === "lt" || u === "litro" || u === "litros") {
    if (tipoElemento === "sabor") return Number((0.1 * repeticiones).toFixed(3));
    if (tipoElemento === "topping") return Number((0.025 * repeticiones).toFixed(3));
    return 1 * repeticiones;
  }

  return 1 * repeticiones;
}

async function obtenerOcrearProductoSistema(db: ReturnType<typeof getDb>): Promise<number> {
  const existente = await db.execute(
    "SELECT id, activo FROM productos WHERE categoria = 'Sistema' LIMIT 1"
  );

  if (existente.rows.length > 0) {
    const id = Number(existente.rows[0].id);
    if (Number(existente.rows[0].activo) !== 1) {
      await db.execute({
        sql: "UPDATE productos SET activo = 1 WHERE id = ?",
        args: [id],
      });
    }
    return id;
  }

  const insertado = await db.execute({
    sql: `INSERT INTO productos (nombre, descripcion, categoria, precio_centavos, imagen_url, activo)
          VALUES (?, ?, 'Sistema', 0, '', 1)`,
    args: [
      "[SISTEMA] Helado Personalizado Ticket Web",
      "Registro interno para vincular recetas y facturar tickets web sin ensuciar el catálogo",
    ],
  });

  return Number(insertado.lastInsertRowid);
}

async function limpiarTicketsGuardadosComoProductos(
  db: ReturnType<typeof getDb>
): Promise<number> {
  const sistemaId = await obtenerOcrearProductoSistema(db);

  const antiguosRes = await db.execute({
    sql: "SELECT id FROM productos WHERE nombre LIKE 'Ticket ROS-%' AND categoria != 'Sistema' AND id != ?",
    args: [sistemaId],
  });

  if (antiguosRes.rows.length > 0) {
    const idsAntiguos = antiguosRes.rows.map((r) => Number(r.id));
    const placeholders = idsAntiguos.map(() => "?").join(", ");

    await db.execute({
      sql: `UPDATE venta_detalles SET producto_id = ? WHERE producto_id IN (${placeholders})`,
      args: [sistemaId, ...idsAntiguos],
    });

    await db.execute({
      sql: `UPDATE tickets_web SET producto_pos_id = ? WHERE producto_pos_id IN (${placeholders})`,
      args: [sistemaId, ...idsAntiguos],
    });

    await db.execute({
      sql: `DELETE FROM recetas WHERE producto_id IN (${placeholders})`,
      args: [...idsAntiguos],
    });

    await db.execute({
      sql: `DELETE FROM productos WHERE id IN (${placeholders})`,
      args: [...idsAntiguos],
    });
  }

  return sistemaId;
}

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

  const sistemaId = await limpiarTicketsGuardadosComoProductos(db);
  return { db, sistemaId };
}

function obtenerHoraEcuadorISO(): string {
  const ahora = new Date(Date.now() - 5 * 60 * 60 * 1000);
  return ahora.toISOString().replace("T", " ").slice(0, 19);
}

// GET: Lista tickets ordenados del más reciente al menos reciente
export async function GET(request: Request) {
  try {
    const { db } = await asegurarTablaTickets();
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

    const { db } = await asegurarTablaTickets();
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

// PATCH: Cargar ticket en caja (POS) actualizando el puente con el detalle y precio real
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

    const { db, sistemaId } = await asegurarTablaTickets();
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

      const codigo = String(row.codigo || "");
      const clienteNombre = String(row.cliente_nombre || "Cliente Web").trim();
      const baseNombre = String(row.base_nombre || "");
      const descripcionCompleta = String(row.descripcion_completa || "");
      const totalCentavos = Number(row.total_centavos || 0);

      let sabores: string[] = [];
      let toppings: string[] = [];
      try {
        sabores = JSON.parse(String(row.sabores_json || "[]"));
      } catch {
        sabores = [];
      }
      try {
        toppings = JSON.parse(String(row.toppings_json || "[]"));
      } catch {
        toppings = [];
      }

      const detalleConCliente =
        clienteNombre && clienteNombre.toLowerCase() !== "cliente web"
          ? `${descripcionCompleta} (Pedido de ${clienteNombre})`
          : descripcionCompleta;

      // Actualizar temporalmente el registro puente con el pedido y precio reales del ticket
      await db.execute({
        sql: `UPDATE productos
              SET nombre = ?, descripcion = ?, precio_centavos = ?, activo = 1
              WHERE id = ?`,
        args: [
          detalleConCliente,
          `Pedido web ${codigo} de ${clienteNombre}`,
          totalCentavos,
          sistemaId,
        ],
      });

      await db.execute({
        sql: "UPDATE tickets_web SET producto_pos_id = ? WHERE id = ?",
        args: [sistemaId, ticketId],
      });

      const insumosRes = await db.execute(
        "SELECT id, nombre, unidad, stock_actual FROM insumos"
      );
      const catalogoInsumos = insumosRes.rows.map((ins) => ({
        id: Number(ins.id),
        nombre: String(ins.nombre || ""),
        nombreNorm: normalizarTexto(String(ins.nombre || "")),
        unidad: String(ins.unidad || "unidad"),
        stock_actual: Number(ins.stock_actual || 0),
      }));

      const buscarInsumoCoincidente = (
        nombreComponente: string,
        tipo: "base" | "sabor" | "topping"
      ) => {
        const claves = extraerPalabrasClave(nombreComponente);
        if (claves.length === 0) return null;

        let mejorMatch = null;
        let mejorPuntaje = 0;

        for (const ins of catalogoInsumos) {
          let puntaje = 0;
          for (const clave of claves) {
            if (ins.nombreNorm.includes(clave)) {
              puntaje += 10;
            }
          }
          if (puntaje === 0) continue;

          if (tipo === "sabor" && ins.nombreNorm.includes("helado")) {
            puntaje += 5;
          }
          if (tipo === "topping" && ins.nombreNorm.includes("helado")) {
            puntaje -= 3;
          }

          if (puntaje > mejorPuntaje) {
            mejorPuntaje = puntaje;
            mejorMatch = ins;
          }
        }

        return mejorMatch;
      };

      const componentes: {
        nombre: string;
        tipo: "base" | "sabor" | "topping";
        cantidad: number;
      }[] = [{ nombre: baseNombre, tipo: "base", cantidad: 1 }];

      const conteoSabores = new Map<string, number>();
      for (const s of sabores) {
        conteoSabores.set(s, (conteoSabores.get(s) || 0) + 1);
      }
      for (const [sabor, cant] of conteoSabores.entries()) {
        componentes.push({ nombre: sabor, tipo: "sabor", cantidad: cant });
      }

      for (const top of toppings) {
        componentes.push({ nombre: top, tipo: "topping", cantidad: 1 });
      }

      const recetaAcumulada = new Map<
        number,
        { cantidad_requerida: number; stock_actual: number }
      >();

      for (const comp of componentes) {
        const insumoMatch = buscarInsumoCoincidente(comp.nombre, comp.tipo);
        if (!insumoMatch) continue;

        const req = calcularCantidadPorUnidad(
          insumoMatch.unidad,
          comp.tipo,
          comp.cantidad
        );
        const previo = recetaAcumulada.get(insumoMatch.id);
        if (previo) {
          previo.cantidad_requerida = Number(
            (previo.cantidad_requerida + req).toFixed(3)
          );
        } else {
          recetaAcumulada.set(insumoMatch.id, {
            cantidad_requerida: req,
            stock_actual: insumoMatch.stock_actual,
          });
        }
      }

      await db.execute({
        sql: "DELETE FROM recetas WHERE producto_id = ?",
        args: [sistemaId],
      });

      let disponibleCalculado: number | null = null;
      if (recetaAcumulada.size > 0) {
        const limites: number[] = [];
        for (const [insumoId, info] of recetaAcumulada.entries()) {
          await db.execute({
            sql: `INSERT INTO recetas (producto_id, insumo_id, cantidad_requerida)
                  VALUES (?, ?, ?)`,
            args: [sistemaId, insumoId, info.cantidad_requerida],
          });
          limites.push(
            info.cantidad_requerida > 0
              ? Math.floor(info.stock_actual / info.cantidad_requerida)
              : 0
          );
        }
        disponibleCalculado = Math.max(0, Math.min(...limites));
      }

      return NextResponse.json({
        ok: true,
        producto_pos: {
          id: sistemaId,
          nombre: detalleConCliente,
          descripcion: `Cliente: ${clienteNombre}`,
          categoria: "Helados",
          precio_centavos: totalCentavos,
          imagen_url: "",
          activo: true,
          disponible: disponibleCalculado,
        },
        ticket: {
          id: ticketId,
          codigo,
          cliente_nombre: clienteNombre,
        },
      });
    }

    if (accion === "marcar_facturado") {
      await db.execute({
        sql: "UPDATE tickets_web SET estado = 'facturado' WHERE id = ?",
        args: [ticketId],
      });

      await db.execute({
        sql: "DELETE FROM recetas WHERE producto_id = ?",
        args: [sistemaId],
      });

      await db.execute({
        sql: `UPDATE productos
              SET nombre = '[SISTEMA] Helado Personalizado Ticket Web',
                  descripcion = 'Registro interno para vincular recetas y facturar tickets web sin ensuciar el catálogo',
                  precio_centavos = 0
              WHERE id = ?`,
        args: [sistemaId],
      });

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