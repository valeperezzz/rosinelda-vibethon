import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

function obtenerHoraEcuadorISO(): string {
  const ahora = new Date(Date.now() - 5 * 60 * 60 * 1000);
  return ahora.toISOString().replace("T", " ").slice(0, 19);
}

function limpiarIdentificacionConsumidor(rawId: unknown): string {
  const val = String(rawId || "").trim();
  if (!val || /^9+$/.test(val)) return "";
  return val;
}

function evaluarRechazoTarjeta(
  body: Record<string, unknown>,
  pagoObj: Record<string, unknown>,
  metodoPago: string,
  referenciaPago: string
): { rechazada: boolean; motivo: string; ultimos4: string } {
  if (metodoPago !== "tarjeta") {
    return { rechazada: false, motivo: "", ultimos4: "" };
  }

  const tarjetaObj =
    pagoObj.tarjeta && typeof pagoObj.tarjeta === "object"
      ? (pagoObj.tarjeta as Record<string, unknown>)
      : body.tarjeta && typeof body.tarjeta === "object"
        ? (body.tarjeta as Record<string, unknown>)
        : {};

  const numeroRaw = String(
    pagoObj.numero_tarjeta ??
      pagoObj.tarjeta_numero ??
      pagoObj.num_tarjeta ??
      pagoObj.card_number ??
      pagoObj.cardNumber ??
      pagoObj.numeroTarjeta ??
      (typeof pagoObj.tarjeta === "string" ? pagoObj.tarjeta : "") ??
      tarjetaObj.numero ??
      tarjetaObj.numero_tarjeta ??
      tarjetaObj.number ??
      body.numero_tarjeta ??
      body.tarjeta_numero ??
      body.num_tarjeta ??
      body.card_number ??
      body.cardNumber ??
      body.numeroTarjeta ??
      (typeof body.tarjeta === "string" ? body.tarjeta : "") ??
      referenciaPago ??
      ""
  ).trim();

  const digits = numeroRaw.replace(/\D/g, "");
  const ultimos4 = digits.length >= 4 ? digits.slice(-4) : "";

  // 1. Verificar longitud válida del número de tarjeta (13 a 19 dígitos)
  if (digits.length < 13 || digits.length > 19) {
    return {
      rechazada: true,
      motivo: "Número de tarjeta incorrecto: debe tener entre 13 y 19 dígitos.",
      ultimos4,
    };
  }

  // 2. Rechazar tarjetas con dígitos repetidos o terminaciones de prueba declinadas
  if (
    /^(\d)\1+$/.test(digits) ||
    digits.endsWith("0000") ||
    digits.endsWith("9999") ||
    digits.endsWith("0002") ||
    digits.endsWith("0004") ||
    digits.endsWith("0341") ||
    digits.endsWith("9995") ||
    digits.endsWith("6666")
  ) {
    return {
      rechazada: true,
      motivo: `Tarjeta terminada en ${ultimos4} rechazada por la entidad emisora.`,
      ultimos4,
    };
  }

  return { rechazada: false, motivo: "", ultimos4 };
}

// GET: Historial de ventas facturadas y registro completo de pagos
export async function GET() {
  try {
    await initSchema();
    const db = getDb();

    const ventasRes = await db.execute(
      `SELECT
         v.*,
         u.nombre AS usuario_nombre,
         f.id AS factura_id,
         f.numero_secuencial,
         f.cliente_nombre,
         f.cliente_identificacion,
         f.cliente_direccion,
         f.estado AS factura_estado,
         f.motivo_anulacion,
         p.metodo AS pago_metodo,
         p.monto_recibido_centavos,
         p.vuelto_centavos,
         p.referencia AS pago_referencia,
         p.estado AS pago_estado,
         p.detalle_estado AS pago_detalle_estado
       FROM ventas v
       LEFT JOIN usuarios u ON v.usuario_id = u.id
       INNER JOIN facturas f ON f.venta_id = v.id
       LEFT JOIN pagos p ON p.venta_id = v.id
       ORDER BY v.id DESC
       LIMIT 100`
    );

    const detallesRes = await db.execute(
      "SELECT * FROM venta_detalles ORDER BY id ASC"
    );

    const detallesPorVenta = new Map<number, Record<string, unknown>[]>();
    for (const d of detallesRes.rows) {
      const vId = Number(d.venta_id);
      const lista = detallesPorVenta.get(vId) || [];
      lista.push({
        id: Number(d.id),
        producto_id: Number(d.producto_id),
        producto_nombre: String(d.producto_nombre),
        cantidad: Number(d.cantidad),
        precio_unitario_centavos: Number(d.precio_unitario_centavos),
        subtotal_centavos: Number(d.subtotal_centavos),
      });
      detallesPorVenta.set(vId, lista);
    }

    const ventas = ventasRes.rows.map((v) => {
      const id = Number(v.id);
      const metodoPago = String(v.pago_metodo || "efectivo").toLowerCase();
      const referenciaPago = String(v.pago_referencia || "");
      const detalles = detallesPorVenta.get(id) || [];
      const clienteIdentificacion = limpiarIdentificacionConsumidor(
        v.cliente_identificacion
      );

      return {
        id,
        usuario_id: Number(v.usuario_id),
        usuario_nombre: String(v.usuario_nombre || "Personal"),
        subtotal_centavos: Number(v.subtotal_centavos),
        descuento_centavos: Number(v.descuento_centavos),
        iva_porcentaje: Number(v.iva_porcentaje),
        iva_centavos: Number(v.iva_centavos),
        total_centavos: Number(v.total_centavos),
        estado: String(v.estado),
        fecha: String(v.fecha),
        factura: v.factura_id
          ? {
              id: Number(v.factura_id),
              venta_id: id,
              numero_secuencial: String(v.numero_secuencial),
              cliente_nombre: String(v.cliente_nombre || "Consumidor Final"),
              cliente_identificacion: clienteIdentificacion,
              cliente_direccion: String(v.cliente_direccion || "Ibarra"),
              estado: String(v.factura_estado || "emitida"),
              motivo_anulacion: String(v.motivo_anulacion || ""),
              metodo_pago: metodoPago,
              referencia: referenciaPago,
              subtotal_centavos: Number(v.subtotal_centavos),
              descuento_centavos: Number(v.descuento_centavos),
              iva_porcentaje: Number(v.iva_porcentaje),
              iva_centavos: Number(v.iva_centavos),
              total_centavos: Number(v.total_centavos),
              monto_recibido_centavos: Number(
                v.monto_recibido_centavos || v.total_centavos
              ),
              vuelto_centavos: Number(v.vuelto_centavos || 0),
              fecha: String(v.fecha),
              detalles,
            }
          : null,
        pago: {
          metodo: metodoPago,
          monto_recibido_centavos: Number(v.monto_recibido_centavos || v.total_centavos),
          vuelto_centavos: Number(v.vuelto_centavos || 0),
          referencia: referenciaPago,
          estado: String(v.pago_estado || "aprobado"),
          detalle_estado: String(v.pago_detalle_estado || ""),
        },
        detalles,
      };
    });

    // Consulta completa de pagos (aprobados, rechazados y anulados)
    const pagosRes = await db.execute(
      `SELECT
         p.*,
         v.estado AS venta_estado,
         u.nombre AS usuario_nombre,
         f.id AS factura_id,
         f.numero_secuencial,
         f.cliente_nombre,
         f.cliente_identificacion,
         f.estado AS factura_estado,
         f.motivo_anulacion
       FROM pagos p
       LEFT JOIN ventas v ON p.venta_id = v.id
       LEFT JOIN usuarios u ON v.usuario_id = u.id
       LEFT JOIN facturas f ON f.venta_id = p.venta_id
       ORDER BY p.id DESC
       LIMIT 200`
    );

    const pagos = pagosRes.rows.map((p) => {
      const estadoOriginal = String(p.estado || "aprobado").toLowerCase();
      const estaAnulada =
        String(p.factura_estado || "") === "anulada" ||
        String(p.venta_estado || "") === "anulada";
      const estadoFinal =
        estaAnulada && estadoOriginal === "aprobado" ? "anulado" : estadoOriginal;
      const numeroFactura = p.numero_secuencial ? String(p.numero_secuencial) : null;

      return {
        id: Number(p.id),
        venta_id: Number(p.venta_id),
        factura_id: p.factura_id ? Number(p.factura_id) : null,
        factura_numero: numeroFactura,
        numero_secuencial: numeroFactura,
        factura_estado: p.factura_estado ? String(p.factura_estado) : null,
        factura: p.factura_id
          ? {
              id: Number(p.factura_id),
              numero_secuencial: numeroFactura,
              estado: String(p.factura_estado || "emitida"),
            }
          : null,
        cliente_nombre: String(p.cliente_nombre || "Consumidor Final"),
        cliente_identificacion: limpiarIdentificacionConsumidor(p.cliente_identificacion),
        usuario_nombre: String(p.usuario_nombre || "Personal"),
        metodo: String(p.metodo || "efectivo").toLowerCase(),
        monto_centavos: Number(p.monto_centavos || 0),
        monto_recibido_centavos: Number(p.monto_recibido_centavos || 0),
        vuelto_centavos: Number(p.vuelto_centavos || 0),
        referencia: String(p.referencia || ""),
        estado: estadoFinal,
        detalle_estado:
          estadoFinal === "anulado"
            ? `Transacción anulada${
                p.motivo_anulacion ? `: ${String(p.motivo_anulacion)}` : ""
              }`
            : String(p.detalle_estado || "Pago procesado correctamente"),
        fecha: String(p.fecha || ""),
      };
    });

    return NextResponse.json({ ventas, pagos });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando ventas y pagos." },
      { status: 500 }
    );
  }
}

// POST: Registrar venta, pago (aprobado o rechazado), factura y descontar insumos
export async function POST(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    await initSchema();
    const db = getDb();
    const body = (await request.json()) as Record<string, unknown>;

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return NextResponse.json(
        { error: "Agrega al menos un producto a la orden antes de facturar." },
        { status: 400 }
      );
    }

    // 1. Validar existencia, disponibilidad y precio real de cada ítem
    const itemsValidados: {
      producto_id: number;
      producto_nombre: string;
      categoria: string;
      cantidad: number;
      precio_unitario_centavos: number;
      subtotal_centavos: number;
    }[] = [];

    for (const rawItem of rawItems) {
      const raw = rawItem as Record<string, unknown>;
      const productoId = Number(raw.producto_id ?? raw.id);
      const cantidad = Math.max(1, Math.round(Number(raw.cantidad || 1)));
      const nombreSolicitado = String(raw.nombre || raw.producto_nombre || "").trim();

      const prodRes = await db.execute({
        sql: "SELECT id, nombre, categoria, precio_centavos, activo FROM productos WHERE id = ?",
        args: [productoId],
      });

      const prod = prodRes.rows[0];
      if (!prod) {
        return NextResponse.json(
          {
            error: `El producto "${
              nombreSolicitado || "seleccionado"
            }" ya no se encuentra registrado en el catálogo.`,
          },
          { status: 400 }
        );
      }

      const categoria = String(prod.categoria || "");
      let nombreFinal = nombreSolicitado || String(prod.nombre);
      const estaActivo = Number(prod.activo) === 1 || categoria === "Sistema";

      if (!estaActivo) {
        return NextResponse.json(
          {
            error: `El producto "${nombreFinal}" está marcado como inactivo y no se puede vender en este momento.`,
          },
          { status: 400 }
        );
      }

      let precioUnitario = 0;
      if (raw.precio_unitario_centavos !== undefined && Number(raw.precio_unitario_centavos) > 0) {
        precioUnitario = Math.round(Number(raw.precio_unitario_centavos));
      } else if (raw.precio_centavos !== undefined && Number(raw.precio_centavos) > 0) {
        precioUnitario = Math.round(Number(raw.precio_centavos));
      } else if (raw.subtotal_centavos !== undefined && Number(raw.subtotal_centavos) > 0) {
        precioUnitario = Math.round(Number(raw.subtotal_centavos) / cantidad);
      } else if (raw.precio !== undefined && Number(raw.precio) > 0) {
        precioUnitario = Math.round(Number(raw.precio) * 100);
      } else {
        precioUnitario = Number(prod.precio_centavos || 0);
      }

      if (categoria === "Sistema" && (precioUnitario <= 0 || nombreFinal.startsWith("[SISTEMA]"))) {
        const tRes = await db.execute({
          sql: `SELECT codigo, cliente_nombre, descripcion_completa, total_centavos
                FROM tickets_web
                WHERE producto_pos_id = ? AND estado = 'pendiente'
                ORDER BY id DESC
                LIMIT 1`,
          args: [productoId],
        });
        if (tRes.rows.length > 0) {
          const tRow = tRes.rows[0];
          const cNombre = String(tRow.cliente_nombre || "").trim();
          const descBase = String(tRow.descripcion_completa || "");
          nombreFinal =
            cNombre && cNombre.toLowerCase() !== "cliente web"
              ? `${descBase} (Pedido de ${cNombre})`
              : descBase;
          if (precioUnitario <= 0) {
            precioUnitario = Number(tRow.total_centavos || 0);
          }
        }
      }

      itemsValidados.push({
        producto_id: productoId,
        producto_nombre: nombreFinal,
        categoria,
        cantidad,
        precio_unitario_centavos: precioUnitario,
        subtotal_centavos: precioUnitario * cantidad,
      });
    }

    // 2. Calcular requerimientos totales de insumos
    const consumoPorInsumo = new Map<
      number,
      {
        insumo_id: number;
        nombre: string;
        unidad: string;
        stock_actual: number;
        cantidad_total: number;
      }
    >();

    for (const item of itemsValidados) {
      const recetasRes = await db.execute({
        sql: `SELECT r.insumo_id, r.cantidad_requerida, i.nombre, i.unidad, i.stock_actual
              FROM recetas r
              JOIN insumos i ON r.insumo_id = i.id
              WHERE r.producto_id = ?`,
        args: [item.producto_id],
      });

      for (const r of recetasRes.rows) {
        const insumoId = Number(r.insumo_id);
        const reqPorUnidad = Number(r.cantidad_requerida || 0);
        const requeridoItem = Number((reqPorUnidad * item.cantidad).toFixed(3));

        const existente = consumoPorInsumo.get(insumoId);
        if (existente) {
          existente.cantidad_total = Number(
            (existente.cantidad_total + requeridoItem).toFixed(3)
          );
        } else {
          consumoPorInsumo.set(insumoId, {
            insumo_id: insumoId,
            nombre: String(r.nombre),
            unidad: String(r.unidad || "unidad"),
            stock_actual: Number(r.stock_actual || 0),
            cantidad_total: requeridoItem,
          });
        }
      }
    }

    for (const insumo of consumoPorInsumo.values()) {
      if (insumo.stock_actual + 1e-6 < insumo.cantidad_total) {
        return NextResponse.json(
          {
            error: `Stock insuficiente del ingrediente "${insumo.nombre}" (disponible: ${insumo.stock_actual} ${insumo.unidad}, requerido: ${insumo.cantidad_total} ${insumo.unidad}).`,
          },
          { status: 400 }
        );
      }
    }

    // 3. Calcular totales, IVA y datos de pago
    const subtotalCentavos = itemsValidados.reduce(
      (acc, it) => acc + it.subtotal_centavos,
      0
    );
    const descuentoCentavos = Math.max(
      0,
      Math.min(subtotalCentavos, Math.round(Number(body.descuento_centavos || 0)))
    );

    let ivaPorcentaje = 15;
    if (body.iva_porcentaje !== undefined) {
      ivaPorcentaje = Number(body.iva_porcentaje);
    } else {
      const cfgRes = await db.execute({
        sql: "SELECT valor FROM configuracion WHERE clave = 'iva_porcentaje' LIMIT 1",
        args: [],
      });
      if (cfgRes.rows.length > 0) {
        const parsed = Number(cfgRes.rows[0].valor);
        if (!Number.isNaN(parsed)) ivaPorcentaje = parsed;
      }
    }

    const baseImponible = Math.max(0, subtotalCentavos - descuentoCentavos);
    const ivaCentavos = Math.round((baseImponible * ivaPorcentaje) / 100);
    const totalCentavos = baseImponible + ivaCentavos;

    const pagoObj =
      body.pago && typeof body.pago === "object"
        ? (body.pago as Record<string, unknown>)
        : body;
    const metodoPago = String(
      pagoObj.metodo || body.metodo_pago || body.metodo || "efectivo"
    ).toLowerCase();
    const referenciaPago = String(
      pagoObj.referencia ??
        pagoObj.referencia_pago ??
        pagoObj.numero_referencia ??
        pagoObj.voucher ??
        pagoObj.comprobante ??
        body.referencia ??
        body.referencia_pago ??
        body.numero_referencia ??
        body.voucher ??
        body.comprobante ??
        ""
    ).trim();

    const fechaEcuador = obtenerHoraEcuadorISO();

    // Evaluar número de tarjeta
    const evaluacionTarjeta = evaluarRechazoTarjeta(
      body,
      pagoObj,
      metodoPago,
      referenciaPago
    );

    if (evaluacionTarjeta.rechazada) {
      // Usar 'anulada' en ventas para cumplir CHECK (estado IN ('completada', 'anulada'))
      const ventaRechazadaRes = await db.execute({
        sql: `INSERT INTO ventas (
                usuario_id, subtotal_centavos, descuento_centavos,
                iva_porcentaje, iva_centavos, total_centavos, estado, fecha
              ) VALUES (?, ?, ?, ?, ?, ?, 'anulada', ?)`,
        args: [
          sesion.id,
          subtotalCentavos,
          descuentoCentavos,
          ivaPorcentaje,
          ivaCentavos,
          totalCentavos,
          fechaEcuador,
        ],
      });
      const ventaRechazadaId = Number(ventaRechazadaRes.lastInsertRowid);

      const refRechazo =
        referenciaPago ||
        (evaluacionTarjeta.ultimos4 ? `****${evaluacionTarjeta.ultimos4}` : "RECHAZO");

      await db.execute({
        sql: `INSERT INTO pagos (
                venta_id, metodo, monto_centavos, monto_recibido_centavos,
                vuelto_centavos, referencia, estado, detalle_estado, fecha
              ) VALUES (?, ?, ?, 0, 0, ?, 'rechazado', ?, ?)`,
        args: [
          ventaRechazadaId,
          metodoPago,
          totalCentavos,
          refRechazo,
          evaluacionTarjeta.motivo,
          fechaEcuador,
        ],
      });

      return NextResponse.json(
        {
          error: `${evaluacionTarjeta.motivo} El intento quedó registrado en el historial de pagos.`,
        },
        { status: 400 }
      );
    }

    const montoRecibidoCentavos =
      pagoObj.monto_recibido_centavos !== undefined
        ? Math.round(Number(pagoObj.monto_recibido_centavos))
        : totalCentavos;

    if (metodoPago === "efectivo" && montoRecibidoCentavos < totalCentavos) {
      return NextResponse.json(
        {
          error: `El monto recibido ($${(montoRecibidoCentavos / 100).toFixed(
            2
          )}) es menor al total a pagar ($${(totalCentavos / 100).toFixed(2)}).`,
        },
        { status: 400 }
      );
    }

    const vueltoCentavos = Math.max(0, montoRecibidoCentavos - totalCentavos);

    // 4. Insertar cabecera de venta aprobada
    const ventaRes = await db.execute({
      sql: `INSERT INTO ventas (
              usuario_id, subtotal_centavos, descuento_centavos,
              iva_porcentaje, iva_centavos, total_centavos, estado, fecha
            ) VALUES (?, ?, ?, ?, ?, ?, 'completada', ?)`,
      args: [
        sesion.id,
        subtotalCentavos,
        descuentoCentavos,
        ivaPorcentaje,
        ivaCentavos,
        totalCentavos,
        fechaEcuador,
      ],
    });
    const ventaId = Number(ventaRes.lastInsertRowid);

    const referenciaFinal =
      referenciaPago ||
      (metodoPago === "tarjeta"
        ? evaluacionTarjeta.ultimos4
          ? `AUTH-${evaluacionTarjeta.ultimos4}-${String(ventaId).padStart(4, "0")}`
          : `AUTH-${String(ventaId).padStart(6, "0")}`
        : "");

    // 5. Insertar líneas de detalle
    for (const item of itemsValidados) {
      await db.execute({
        sql: `INSERT INTO venta_detalles (
                venta_id, producto_id, producto_nombre, cantidad,
                precio_unitario_centavos, subtotal_centavos
              ) VALUES (?, ?, ?, ?, ?, ?)`,
        args: [
          ventaId,
          item.producto_id,
          item.producto_nombre,
          item.cantidad,
          item.precio_unitario_centavos,
          item.subtotal_centavos,
        ],
      });
    }

    // 6. Registrar pago aprobado
    await db.execute({
      sql: `INSERT INTO pagos (
              venta_id, metodo, monto_centavos, monto_recibido_centavos,
              vuelto_centavos, referencia, estado, detalle_estado, fecha
            ) VALUES (?, ?, ?, ?, ?, ?, 'aprobado', 'Pago procesado correctamente', ?)`,
      args: [
        ventaId,
        metodoPago,
        totalCentavos,
        montoRecibidoCentavos,
        vueltoCentavos,
        referenciaFinal,
        fechaEcuador,
      ],
    });

    // 7. Generar factura secuencial
    const numeroSecuencial = `001-001-${String(ventaId).padStart(9, "0")}`;
    const clienteObj =
      body.cliente && typeof body.cliente === "object"
        ? (body.cliente as Record<string, unknown>)
        : body;
    const clienteNombre =
      String(clienteObj.cliente_nombre || clienteObj.nombre || "").trim() ||
      "Consumidor Final";
    const clienteIdentificacion = limpiarIdentificacionConsumidor(
      clienteObj.cliente_identificacion || clienteObj.identificacion
    );
    const clienteDireccion =
      String(clienteObj.cliente_direccion || clienteObj.direccion || "").trim() ||
      "Ibarra, Ecuador";

    const facturaRes = await db.execute({
      sql: `INSERT INTO facturas (
              numero_secuencial, venta_id, cliente_nombre,
              cliente_identificacion, cliente_direccion, estado, motivo_anulacion, fecha
            ) VALUES (?, ?, ?, ?, ?, 'emitida', '', ?)`,
      args: [
        numeroSecuencial,
        ventaId,
        clienteNombre,
        clienteIdentificacion,
        clienteDireccion,
        fechaEcuador,
      ],
    });
    const facturaId = Number(facturaRes.lastInsertRowid);

    // 8. Descontar stock de insumos y registrar movimientos de inventario
    for (const insumo of consumoPorInsumo.values()) {
      const nuevoStock = Math.max(
        0,
        Number((insumo.stock_actual - insumo.cantidad_total).toFixed(3))
      );

      await db.execute({
        sql: "UPDATE insumos SET stock_actual = ? WHERE id = ?",
        args: [nuevoStock, insumo.insumo_id],
      });

      await db.execute({
        sql: `INSERT INTO movimientos_inventario (
                insumo_id, tipo, cantidad, motivo, usuario_nombre, fecha
              ) VALUES (?, 'salida_venta', ?, ?, ?, ?)`,
        args: [
          insumo.insumo_id,
          insumo.cantidad_total,
          `Venta Factura ${numeroSecuencial}`,
          sesion.nombre,
          fechaEcuador,
        ],
      });
    }

    // 9. Marcar ticket web como facturado y resetear el producto puente
    const ticketId = Number(body.ticket_id || 0);
    if (ticketId > 0) {
      await db.execute({
        sql: "UPDATE tickets_web SET estado = 'facturado' WHERE id = ?",
        args: [ticketId],
      });
    }

    for (const item of itemsValidados) {
      const matchCodigo = item.producto_nombre.match(/Ticket\s+(ROS-\d+)/i);
      if (matchCodigo) {
        await db.execute({
          sql: "UPDATE tickets_web SET estado = 'facturado' WHERE codigo = ?",
          args: [matchCodigo[1].toUpperCase()],
        });
      }
      if (item.categoria === "Sistema") {
        await db.execute({
          sql: "DELETE FROM recetas WHERE producto_id = ?",
          args: [item.producto_id],
        });
        await db.execute({
          sql: `UPDATE productos
                SET nombre = '[SISTEMA] Helado Personalizado Ticket Web',
                    descripcion = 'Registro interno para vincular recetas y facturar tickets web sin ensuciar el catálogo',
                    precio_centavos = 0
                WHERE id = ?`,
          args: [item.producto_id],
        });
      }
    }

    return NextResponse.json({
      ok: true,
      venta: {
        id: ventaId,
        subtotal_centavos: subtotalCentavos,
        descuento_centavos: descuentoCentavos,
        iva_porcentaje: ivaPorcentaje,
        iva_centavos: ivaCentavos,
        total_centavos: totalCentavos,
        estado: "completada",
        fecha: fechaEcuador,
      },
      factura: {
        id: facturaId,
        venta_id: ventaId,
        numero_secuencial: numeroSecuencial,
        cliente_nombre: clienteNombre,
        cliente_identificacion: clienteIdentificacion,
        cliente_direccion: clienteDireccion,
        estado: "emitida",
        metodo_pago: metodoPago,
        referencia: referenciaFinal,
        subtotal_centavos: subtotalCentavos,
        descuento_centavos: descuentoCentavos,
        iva_porcentaje: ivaPorcentaje,
        iva_centavos: ivaCentavos,
        total_centavos: totalCentavos,
        monto_recibido_centavos: montoRecibidoCentavos,
        vuelto_centavos: vueltoCentavos,
        usuario_nombre: sesion.nombre,
        fecha: fechaEcuador,
        detalles: itemsValidados,
        items: itemsValidados,
      },
      pago: {
        metodo: metodoPago,
        monto_centavos: totalCentavos,
        monto_recibido_centavos: montoRecibidoCentavos,
        vuelto_centavos: vueltoCentavos,
        referencia: referenciaFinal,
        estado: "aprobado",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al procesar la factura." },
      { status: 500 }
    );
  }
}

// PATCH: Anular factura emitida, marcar pago anulado y reintegrar stock
export async function PATCH(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    await initSchema();
    const db = getDb();
    const body = await request.json();

    const facturaId = Number(body.factura_id || body.id);
    const motivo = String(body.motivo_anulacion || body.motivo || "").trim();

    if (!facturaId || !motivo) {
      return NextResponse.json(
        { error: "Indica el motivo de anulación de la factura." },
        { status: 400 }
      );
    }

    const factRes = await db.execute({
      sql: "SELECT * FROM facturas WHERE id = ?",
      args: [facturaId],
    });
    const factura = factRes.rows[0];
    if (!factura) {
      return NextResponse.json({ error: "Factura no encontrada." }, { status: 404 });
    }
    if (String(factura.estado) === "anulada") {
      return NextResponse.json(
        { error: "Esta factura ya se encuentra anulada." },
        { status: 400 }
      );
    }

    const ventaId = Number(factura.venta_id);
    const fechaEcuador = obtenerHoraEcuadorISO();

    await db.execute({
      sql: "UPDATE facturas SET estado = 'anulada', motivo_anulacion = ? WHERE id = ?",
      args: [motivo, facturaId],
    });

    await db.execute({
      sql: "UPDATE ventas SET estado = 'anulada' WHERE id = ?",
      args: [ventaId],
    });

    await db.execute({
      sql: "UPDATE pagos SET estado = 'anulado', detalle_estado = ? WHERE venta_id = ?",
      args: [`Transacción anulada: ${motivo}`, ventaId],
    });

    const detallesRes = await db.execute({
      sql: "SELECT producto_id, cantidad FROM venta_detalles WHERE venta_id = ?",
      args: [ventaId],
    });

    for (const det of detallesRes.rows) {
      const recetasRes = await db.execute({
        sql: `SELECT r.insumo_id, r.cantidad_requerida, i.stock_actual
              FROM recetas r
              JOIN insumos i ON r.insumo_id = i.id
              WHERE r.producto_id = ?`,
        args: [Number(det.producto_id)],
      });

      for (const r of recetasRes.rows) {
        const devolver = Number(
          (Number(r.cantidad_requerida) * Number(det.cantidad)).toFixed(3)
        );
        const nuevoStock = Number((Number(r.stock_actual) + devolver).toFixed(3));

        await db.execute({
          sql: "UPDATE insumos SET stock_actual = ? WHERE id = ?",
          args: [nuevoStock, Number(r.insumo_id)],
        });

        await db.execute({
          sql: `INSERT INTO movimientos_inventario (
                  insumo_id, tipo, cantidad, motivo, usuario_nombre, fecha
                ) VALUES (?, 'reversion_anulacion', ?, ?, ?, ?)`,
          args: [
            Number(r.insumo_id),
            devolver,
            `Anulación Factura ${String(factura.numero_secuencial)}`,
            sesion.nombre,
            fechaEcuador,
          ],
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error anulando la factura." },
      { status: 500 }
    );
  }
}