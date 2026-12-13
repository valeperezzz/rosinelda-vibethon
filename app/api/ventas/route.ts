import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

interface ItemVentaInput {
  producto_id: number;
  cantidad: number;
}

export async function GET() {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    await initSchema();
    const db = getDb();

    const res = await db.execute(
      `SELECT
         p.id,
         p.venta_id,
         p.metodo,
         p.monto_centavos,
         p.monto_recibido_centavos,
         p.vuelto_centavos,
         p.referencia,
         p.estado,
         p.detalle_estado,
         p.fecha,
         f.numero_secuencial AS factura_numero,
         f.cliente_nombre,
         u.nombre AS cajero_nombre
       FROM pagos p
       LEFT JOIN facturas f ON f.venta_id = p.venta_id
       LEFT JOIN ventas v ON v.id = p.venta_id
       LEFT JOIN usuarios u ON u.id = v.usuario_id
       ORDER BY p.id DESC`
    );

    const pagos = res.rows.map((r) => ({
      id: Number(r.id),
      venta_id: r.venta_id !== null ? Number(r.venta_id) : null,
      metodo: String(r.metodo),
      monto_centavos: Number(r.monto_centavos),
      monto_recibido_centavos: Number(r.monto_recibido_centavos || 0),
      vuelto_centavos: Number(r.vuelto_centavos || 0),
      referencia: String(r.referencia || ""),
      estado: String(r.estado),
      detalle_estado: String(r.detalle_estado || ""),
      fecha: String(r.fecha),
      factura_numero: r.factura_numero ? String(r.factura_numero) : null,
      cliente_nombre: r.cliente_nombre ? String(r.cliente_nombre) : "Cliente en caja",
      cajero_nombre: r.cajero_nombre ? String(r.cajero_nombre) : "Caja",
    }));

    return NextResponse.json({ pagos });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando registro de pagos." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = await request.json();
    const items: ItemVentaInput[] = Array.isArray(body.items) ? body.items : [];
    const metodoPago = String(body.metodo_pago || "efectivo");
    const descuentoPorcentaje = Number(body.descuento_porcentaje || 0);
    const montoRecibidoCentavos = Math.round(Number(body.monto_recibido_centavos || 0));
    const referenciaTransferencia = String(body.referencia_transferencia || "").trim();
    const numeroTarjeta = String(body.numero_tarjeta || "").replace(/\s+/g, "");

    const tipoCliente = body.tipo_cliente === "datos" ? "datos" : "consumidor_final";
    let clienteNombre = "Consumidor final";
    let clienteIdentificacion = "";
    const clienteDireccion = "Ibarra, Ecuador";

    if (tipoCliente === "datos") {
      clienteNombre = String(body.cliente_nombre || "").trim();
      clienteIdentificacion = String(body.cliente_identificacion || "").trim();
      const tipoIdentificacion = body.tipo_identificacion === "ruc" ? "ruc" : "cedula";

      if (!clienteNombre) {
        return NextResponse.json(
          { error: "Ingresa el nombre o razón social del cliente para facturar con datos." },
          { status: 400 }
        );
      }

      if (tipoIdentificacion === "cedula" && !/^\d{10}$/.test(clienteIdentificacion)) {
        return NextResponse.json(
          { error: "La cédula debe tener exactamente 10 dígitos numéricos." },
          { status: 400 }
        );
      }

      if (tipoIdentificacion === "ruc" && !/^\d{13}$/.test(clienteIdentificacion)) {
        return NextResponse.json(
          { error: "El RUC debe tener exactamente 13 dígitos numéricos." },
          { status: 400 }
        );
      }
    }

    if (items.length === 0) {
      return NextResponse.json(
        { error: "El carrito está vacío. Agrega al menos un producto." },
        { status: 400 }
      );
    }

    if (isNaN(descuentoPorcentaje) || descuentoPorcentaje < 0 || descuentoPorcentaje > 100) {
      return NextResponse.json(
        { error: "El porcentaje de descuento debe estar entre 0% y 100%." },
        { status: 400 }
      );
    }

    await initSchema();
    const db = getDb();

    const configRes = await db.execute({
      sql: "SELECT valor FROM configuracion WHERE clave = 'iva_porcentaje'",
      args: [],
    });
    const ivaPorcentaje = Number(configRes.rows[0]?.valor ?? 15);

    let subtotalCentavos = 0;
    const detallesProcesados: {
      producto_id: number;
      producto_nombre: string;
      cantidad: number;
      precio_unitario_centavos: number;
      subtotal_centavos: number;
    }[] = [];

    for (const item of items) {
      const cantidad = Math.floor(Number(item.cantidad));
      if (cantidad <= 0) continue;

      const prodRes = await db.execute({
        sql: "SELECT id, nombre, precio_centavos, activo FROM productos WHERE id = ?",
        args: [item.producto_id],
      });
      const prod = prodRes.rows[0];
      if (!prod || Number(prod.activo) !== 1) {
        return NextResponse.json(
          { error: `El producto ID ${item.producto_id} no está disponible.` },
          { status: 400 }
        );
      }

      const precioUnit = Number(prod.precio_centavos);
      const subItem = precioUnit * cantidad;
      subtotalCentavos += subItem;

      detallesProcesados.push({
        producto_id: Number(prod.id),
        producto_nombre: String(prod.nombre),
        cantidad,
        precio_unitario_centavos: precioUnit,
        subtotal_centavos: subItem,
      });
    }

    const descuentoCentavos = Math.round(subtotalCentavos * (descuentoPorcentaje / 100));
    const baseImponible = Math.max(0, subtotalCentavos - descuentoCentavos);
    const ivaCentavos = Math.round(baseImponible * (ivaPorcentaje / 100));
    const totalCentavos = baseImponible + ivaCentavos;

    const consumoPorInsumo = new Map<
      number,
      { nombre: string; unidad: string; stock_actual: number; requerido: number }
    >();

    for (const det of detallesProcesados) {
      const recRes = await db.execute({
        sql: `SELECT r.insumo_id, r.cantidad_requerida, i.nombre, i.unidad, i.stock_actual
              FROM recetas r
              INNER JOIN insumos i ON i.id = r.insumo_id
              WHERE r.producto_id = ?`,
        args: [det.producto_id],
      });

      for (const row of recRes.rows) {
        const insumoId = Number(row.insumo_id);
        const reqTotal = Number(row.cantidad_requerida) * det.cantidad;
        const actual = consumoPorInsumo.get(insumoId);
        if (actual) {
          actual.requerido += reqTotal;
        } else {
          consumoPorInsumo.set(insumoId, {
            nombre: String(row.nombre),
            unidad: String(row.unidad),
            stock_actual: Number(row.stock_actual),
            requerido: reqTotal,
          });
        }
      }
    }

    for (const [, info] of consumoPorInsumo.entries()) {
      if (info.stock_actual < info.requerido) {
        return NextResponse.json(
          {
            error: `Stock insuficiente de "${info.nombre}". Disponible: ${info.stock_actual} ${info.unidad}, requerido: ${info.requerido} ${info.unidad}.`,
          },
          { status: 400 }
        );
      }
    }

    let vueltoCentavos = 0;
    let recibidoFinalCentavos = totalCentavos;
    let referenciaFinal = "";

    if (metodoPago === "efectivo") {
      if (montoRecibidoCentavos < totalCentavos) {
        return NextResponse.json(
          { error: "El monto recibido en efectivo es menor al total a pagar." },
          { status: 400 }
        );
      }
      recibidoFinalCentavos = montoRecibidoCentavos;
      vueltoCentavos = montoRecibidoCentavos - totalCentavos;
      referenciaFinal = "EFECTIVO-CAJA";
    } else if (metodoPago === "tarjeta") {
      if (!/^\d{13,19}$/.test(numeroTarjeta)) {
        return NextResponse.json(
          { error: "Ingresa un número de tarjeta válido (13 a 19 dígitos)." },
          { status: 400 }
        );
      }

      const ultimos4 = numeroTarjeta.slice(-4);
      if (ultimos4 === "0000") {
        await db.execute({
          sql: `INSERT INTO pagos (venta_id, metodo, monto_centavos, monto_recibido_centavos, vuelto_centavos, referencia, estado, detalle_estado)
                VALUES (NULL, 'tarjeta', ?, 0, 0, ?, 'rechazado', 'Transacción declinada por la entidad emisora')`,
          args: [totalCentavos, `**** **** **** ${ultimos4}`],
        });

        return NextResponse.json(
          {
            error:
              "Pago con tarjeta rechazado por el banco emisor. El pedido sigue abierto para intentar con otro medio de pago.",
            rechazado: true,
          },
          { status: 402 }
        );
      }

      referenciaFinal = `AUTH-${Math.floor(100000 + Math.random() * 900000)} (****${ultimos4})`;
    } else if (metodoPago === "transferencia") {
      const refNormalizada = referenciaTransferencia.toUpperCase();
      if (!/^(?:TRF-)?\d{6,12}$/.test(refNormalizada) || /^(?:TRF-)?0+$/.test(refNormalizada)) {
        return NextResponse.json(
          {
            error:
              "Formato de transferencia inválido. Ingresa de 6 a 12 dígitos o el formato TRF-XXXXXX (ej. 984512 o TRF-984512).",
          },
          { status: 400 }
        );
      }
      referenciaFinal = refNormalizada.startsWith("TRF-")
        ? refNormalizada
        : `TRF-${refNormalizada}`;
    } else {
      return NextResponse.json({ error: "Método de pago no válido." }, { status: 400 });
    }

    const ventaInsert = await db.execute({
      sql: `INSERT INTO ventas (usuario_id, subtotal_centavos, descuento_centavos, iva_porcentaje, iva_centavos, total_centavos, estado)
            VALUES (?, ?, ?, ?, ?, ?, 'completada')`,
      args: [
        sesion.id,
        subtotalCentavos,
        descuentoCentavos,
        ivaPorcentaje,
        ivaCentavos,
        totalCentavos,
      ],
    });
    const ventaId = Number(ventaInsert.lastInsertRowid);

    const countFacRes = await db.execute("SELECT COUNT(*) AS total FROM facturas");
    const siguienteNum = Number(countFacRes.rows[0]?.total || 0) + 1;
    const numeroSecuencial = `001-001-${String(siguienteNum).padStart(7, "0")}`;

    const statements = [];

    for (const det of detallesProcesados) {
      statements.push({
        sql: `INSERT INTO venta_detalles (venta_id, producto_id, producto_nombre, cantidad, precio_unitario_centavos, subtotal_centavos)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [
          ventaId,
          det.producto_id,
          det.producto_nombre,
          det.cantidad,
          det.precio_unitario_centavos,
          det.subtotal_centavos,
        ],
      });
    }

    statements.push({
      sql: `INSERT INTO pagos (venta_id, metodo, monto_centavos, monto_recibido_centavos, vuelto_centavos, referencia, estado, detalle_estado)
            VALUES (?, ?, ?, ?, ?, ?, 'aprobado', 'Pago aprobado')`,
      args: [
        ventaId,
        metodoPago,
        totalCentavos,
        recibidoFinalCentavos,
        vueltoCentavos,
        referenciaFinal,
      ],
    });

    statements.push({
      sql: `INSERT INTO facturas (numero_secuencial, venta_id, cliente_nombre, cliente_identificacion, cliente_direccion, estado)
            VALUES (?, ?, ?, ?, ?, 'emitida')`,
      args: [
        numeroSecuencial,
        ventaId,
        clienteNombre,
        clienteIdentificacion,
        clienteDireccion,
      ],
    });

    for (const [insumoId, info] of consumoPorInsumo.entries()) {
      statements.push({
        sql: "UPDATE insumos SET stock_actual = ROUND(stock_actual - ?, 2) WHERE id = ?",
        args: [info.requerido, insumoId],
      });
      statements.push({
        sql: `INSERT INTO movimientos_inventario (insumo_id, tipo, cantidad, motivo, usuario_nombre)
              VALUES (?, 'salida_venta', ?, ?, ?)`,
        args: [
          insumoId,
          info.requerido,
          `Venta facturada ${numeroSecuencial}`,
          sesion.nombre,
        ],
      });
    }

    await db.batch(statements, "write");

    return NextResponse.json({
      ok: true,
      factura: {
        numero_secuencial: numeroSecuencial,
        venta_id: ventaId,
        cliente_nombre: clienteNombre,
        cliente_identificacion: clienteIdentificacion,
        subtotal_centavos: subtotalCentavos,
        descuento_porcentaje: descuentoPorcentaje,
        descuento_centavos: descuentoCentavos,
        iva_porcentaje: ivaPorcentaje,
        iva_centavos: ivaCentavos,
        total_centavos: totalCentavos,
        metodo_pago: metodoPago,
        monto_recibido_centavos: recibidoFinalCentavos,
        vuelto_centavos: vueltoCentavos,
        referencia: referenciaFinal,
        items: detallesProcesados,
        cajero: sesion.nombre,
        fecha: new Date().toLocaleString("es-EC"),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error procesando venta." },
      { status: 500 }
    );
  }
}